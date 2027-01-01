// Three complementary, odd-length symmetric FIRs. Uniform overlap-save
// partitioning (128 samples); no extra block latency. Linear phase during
// active processing; neutral router bypass has no processing/delay.
const B=128,N=256;
const clamp=(x,a,b,d)=>Number.isFinite(x)?Math.max(a,Math.min(b,x)):d;
export const MULTIBAND_BANDS=['low','mid','high'];
export const multibandLatencySamples=rate=>rate>56000?2048:1024;
export function multibandParams(p={}){
 const lowCrossover=clamp(p.lowCrossover,100,1000,250),highCrossover=clamp(p.highCrossover,Math.max(1000,1.5*lowCrossover),12000,3000);
 const q={lowCrossover,highCrossover};
 for(const b of MULTIBAND_BANDS)for(const [k,min,max,d] of [['Threshold',-60,0,-18],['Ratio',1,20,1],['Attack',1,200,10],['Release',20,1000,180],['Makeup',-18,18,0]])q[b+k]=clamp(p[b+k],min,max,d);
 return q;
}
export const multibandNeutral=p=>{let q=multibandParams(p);return MULTIBAND_BANDS.every(b=>q[b+'Ratio']===1&&q[b+'Makeup']===0);};
const rev=new Uint16Array(N),cos=new Float64Array(N/2),sin=new Float64Array(N/2);
for(let i=0;i<N;i++){let k=i,j=0;for(let b=1;b<N;b*=2){j=2*j+(k&1);k>>=1;}rev[i]=j;}
for(let k=0;k<N/2;k++){cos[k]=Math.cos(2*Math.PI*k/N);sin[k]=Math.sin(2*Math.PI*k/N);}
function fft(re,im,inverse=false){
 for(let i=0;i<N;i++){const j=rev[i];if(j>i){let x=re[i];re[i]=re[j];re[j]=x;x=im[i];im[i]=im[j];im[j]=x;}}
 for(let len=2;len<=N;len*=2){let h=len/2,step=N/len;
  for(let i=0;i<N;i+=len)for(let j=0;j<h;j++){
   let k=j*step,a=i+j,b=a+h,c=cos[k],s=inverse?sin[k]:-sin[k],r=re[b]*c-im[b]*s,t=re[b]*s+im[b]*c;
   re[b]=re[a]-r;im[b]=im[a]-t;re[a]+=r;im[a]+=t;
  }
 }
 if(inverse)for(let i=0;i<N;i++){re[i]/=N;im[i]/=N;}
}
export function multibandKernel(rate,hz){
 const L=multibandLatencySamples(rate),m=new Float64Array(2*L+1),w=2*Math.PI*hz/rate;let sum=0;
 for(let k=-L;k<=L;k++){const win=.42+.5*Math.cos(Math.PI*k/L)+.08*Math.cos(2*Math.PI*k/L),v=win*(k===0?w/Math.PI:Math.sin(w*k)/(Math.PI*k));m[k+L]=v;sum+=v;}
 for(let i=0;i<m.length;i++)m[i]/=sum;return m;
}
function partitions(h){
 const out=[];
 for(let start=0;start<h.length;start+=B){const re=new Float64Array(N),im=new Float64Array(N);re.set(h.subarray(start,start+B));fft(re,im);out.push([re,im]);}return out;
}
// Prepare on main thread for crossover edits. The Worklet only receives coefficients.
export function prepareMultibandCrossovers(rate,p){
 const q=multibandParams(p);
 return [partitions(multibandKernel(rate,q.lowCrossover)),partitions(multibandKernel(rate,q.highCrossover))];
}
const complex=()=>[new Float64Array(N),new Float64Array(N)];
export class MultibandCompressor{
 constructor(rate,p,filters=prepareMultibandCrossovers(rate,p)){
  this.rate=rate;this.delay=multibandLatencySamples(rate);this.filters=filters;this.count=filters[0].length;
  this.channels=Array.from({length:2},()=>({ring:Array.from({length:this.count},complex),prior:new Float64Array(B),dry:new Float64Array(this.delay),low:complex(),upper:complex(),swapLow:complex(),swapUpper:complex()}));
  this.cursor=this.head=0;this.reductionDb=[0,0,0];
  // A linked peak envelope holds through a band half-cycle instead of
  // modulating gain at the carrier frequency. Windows are bounded and
  // preallocated; the crossover latency and audio path remain unchanged.
  this.detectors=[.025,.006,.002].map(seconds=>{const size=Math.max(1,Math.ceil(rate*seconds));return {size,level:new Float64Array(size+1),time:new Float64Array(size+1),head:0,tail:0,frame:0};});
  this.set(p);this.pendingFilters=null;this.queuedFilters=null;this.fade=0;
 }
 set(p,filters){
  const q=multibandParams(p),pole=ms=>-Math.expm1(-Math.log(10)*1000/(ms*this.rate));
  this.neutral=multibandNeutral(q);if(this.neutral){this.reductionDb.fill(0);for(const d of this.detectors??[]){d.head=d.tail=d.frame=0;}}
  this.ctrl=MULTIBAND_BANDS.map(b=>({threshold:q[b+'Threshold'],slope:1-1/q[b+'Ratio'],attack:pole(q[b+'Attack']),release:pole(q[b+'Release']),makeup:q[b+'Makeup']}));
  if(filters){if(this.pendingFilters)this.queuedFilters=filters;else {this.pendingFilters=filters;this.fade=0;}}
 }
 bandPeak(k,peak){
  const q=this.detectors[k],level=q.level,time=q.time,cap=level.length,n=q.frame++;
  let h=q.head,t=q.tail;
  while(h!==t&&n-time[h]>=q.size)h=(h+1)%cap;
  while(h!==t){const last=(t+cap-1)%cap;if(level[last]>peak)break;t=last;}
  level[t]=peak;time[t]=n;t=(t+1)%cap;if(t===h)h=(h+1)%cap;
  q.head=h;q.tail=t;return level[h];
 }
 convolve(c,filter,out){
  const [r,i]=out;r.fill(0);i.fill(0);
  for(let p=0,j=this.head;p<this.count;p++,j=j===0?this.count-1:j-1){
   const [xr,xi]=c.ring[j],[hr,hi]=filter[p];
   for(let k=0;k<=N/2;k++){r[k]+=xr[k]*hr[k]-xi[k]*hi[k];i[k]+=xr[k]*hi[k]+xi[k]*hr[k];}
  }
  for(let k=1;k<N/2;k++){r[N-k]=r[k];i[N-k]=-i[k];}
  fft(r,i,true);
 }
 process(input,output){
  if(!output.length)return;
  if(output[0].length!==B)throw Error('Multiband expects 128-sample render quantum');
  const channels=output.length,fade=this.pendingFilters?this.fade:0;
  for(let k=0;k<channels;k++){
   const c=this.channels[k],a=input[k]??input[0],slot=c.ring[this.head];
   slot[0].set(c.prior);for(let n=0;n<B;n++){const raw=a?.[n],v=Number.isFinite(raw)?raw:0;c.prior[n]=v;slot[0][B+n]=v;}slot[1].fill(0);fft(...slot);
   if(!this.neutral){
    this.convolve(c,this.filters[0],c.low);this.convolve(c,this.filters[1],c.upper);
    if(this.pendingFilters){this.convolve(c,this.pendingFilters[0],c.swapLow);this.convolve(c,this.pendingFilters[1],c.swapUpper);}
   }
  }
  // The detector sees real frequency-isolated, linked samples. No lookahead
  // beyond the aligned crossover; Attack and Release are documented T90 dB.
  for(let n=0;n<B;n++){
   const f=this.pendingFilters?Math.min(1,(fade+n)/Math.ceil(this.rate*.03)):0;
   let l0=0,m0=0,h0=0,l1=0,m1=0,h1=0,d0=0,d1=0;
   for(let k=0;k<channels;k++){
    const c=this.channels[k],d=c.dry[this.cursor];c.dry[this.cursor]=c.prior[n];
    let l=c.low[0][B+n],u=c.upper[0][B+n];
    if(f){l+=(c.swapLow[0][B+n]-l)*f;u+=(c.swapUpper[0][B+n]-u)*f;}
    if(k===0){l0=l;m0=u-l;h0=d-u;d0=d;}else {l1=l;m1=u-l;h1=d-u;d1=d;}
   }
   let out0=0,out1=0;
   if(this.neutral){out0=d0;out1=d1;}else for(let k=0;k<3;k++){
    const a=k===0?l0:k===1?m0:h0,b=k===0?l1:k===1?m1:h1,p=this.ctrl[k],peak=this.bandPeak(k,Math.max(Math.abs(a),Math.abs(b)));
    const target=p.slope?Math.max(0,20*Math.log10(Math.max(1e-12,peak))-p.threshold)*p.slope:0;
    let gr=this.reductionDb[k];gr+=(target-gr)*(target>gr?p.attack:p.release);this.reductionDb[k]=gr;
    const g=p.makeup===0&&gr===0?1:10**((p.makeup-gr)/20);out0+=a*g;out1+=b*g;
   }
   output[0][n]=out0;if(output[1])output[1][n]=out1;
   if(++this.cursor===this.delay)this.cursor=0;
  }
  this.head=(this.head+1)%this.count;
  if(this.pendingFilters&&(this.fade+=B)>=Math.ceil(this.rate*.03)){this.filters=this.pendingFilters;this.pendingFilters=this.queuedFilters;this.queuedFilters=null;this.fade=0;}
 }
}

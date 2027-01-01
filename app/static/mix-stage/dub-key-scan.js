import {DubPitch} from './pitch-build417.js?v=jan1-combined-tune-arm-r1';
export const KEY_SCAN_RATE=12000;
const N=4096,HOP=1024,R=KEY_SCAN_RATE;
const major=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
const minor=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
const scale=[new Set([0,2,4,5,7,9,11]),new Set([0,2,3,5,7,8,10])];
const wrap=n=>((n%12)+12)%12,zeros=()=>new Float64Array(12),sum=a=>a.reduce((s,v)=>s+v,0);
const window=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
const rev=new Uint16Array(N),cos=Float64Array.from({length:N/2},(_,i)=>Math.cos(i*2*Math.PI/N)),sin=Float64Array.from({length:N/2},(_,i)=>-Math.sin(i*2*Math.PI/N));
for(let i=1;i<N;i++)rev[i]=(rev[i>>1]>>1)|((i&1)?N>>1:0);
const re=new Float64Array(N),im=new Float64Array(N),mag=new Float64Array(N/2);
function spectrum(src,off){
 let power=0;
 for(let i=0;i<N;i++){const s=(src[off+i]||0)*window[i];power+=s*s;re[rev[i]]=s;im[rev[i]]=0;}
 if(power/N<1e-7)return false;
 for(let span=2;span<=N;span*=2){
  const half=span/2,stride=N/span;
  for(let start=0;start<N;start+=span)for(let j=0;j<half;j++){
   const a=start+j,b=a+half,k=j*stride,x=re[b]*cos[k]-im[b]*sin[k],y=re[b]*sin[k]+im[b]*cos[k];
   re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
  }
 }
 for(let i=0;i<mag.length;i++)mag[i]=Math.hypot(re[i],im[i]);return true;
}
function polyFrame(src,off){
 if(!spectrum(src,off))return null;
 const peaks=[],minimum=Math.ceil(46*N/R),maximum=Math.floor(2700*N/R);
 let energy=0,peakEnergy=0,highest=0;
 for(let i=minimum;i<=maximum;i++){
  const b=mag[i];energy+=b*b;
  if(b<=mag[i-1]||b<mag[i+1])continue;
  const a=Math.log(mag[i-1]+1e-9),m=Math.log(b+1e-9),c=Math.log(mag[i+1]+1e-9),den=a-2*m+c;
  const interp=Math.max(-.5,Math.min(.5,den?.5*(a-c)/den:0));
  peaks.push({hz:(i+interp)*R/N,amp:b});highest=Math.max(highest,b);peakEnergy+=b*b;
 }
 if(!highest||peakEnergy/energy<.28)return null;
 const selected=peaks.filter(p=>p.amp>=highest*.10),pitch=zeros(),bass=zeros();
 for(const p of selected){
  const midi=69+12*Math.log2(p.hz/440),note=Math.round(midi),err=Math.abs(note-midi);
  // De-emphasize strong overtones that are already explained by a lower fundamental.
  const harmonic=selected.some(q=>q.hz<p.hz*.75&&q.amp>=p.amp*.41&&[2,3,4,5].some(k=>Math.abs(p.hz/q.hz-k)<.028*k));
  const weight=(p.amp/highest)**1.4*(1-.7*err)*(harmonic?.30:1);
  pitch[wrap(note)]+=weight;
  if(p.hz<290)bass[wrap(note)]+=weight*(1.55-p.hz/400);
 }
 const level=sum(pitch);return !level?null:{pitch,bass};
}
function score(hist,bass,ending){
 const normalized=a=>{const s=sum(a)||1;return a.map(v=>v/s);};
 const h=normalized(hist),bs=normalized(bass),last=normalized(ending),result=[];
 for(let root=0;root<12;root++)for(let mode=0;mode<2;mode++){
  const profile=mode?minor:major,ave=sum(profile)/12;
  let dot=0,hh=0,pp=0,inScale=0;
  for(let j=0;j<12;j++){const x=h[wrap(j+root)]-1/12,y=profile[j]-ave;dot+=x*y;hh+=x*x;pp+=y*y;if(scale[mode].has(j))inScale+=h[wrap(j+root)];}
  const fit=dot/Math.sqrt(hh*pp+1e-9),third=h[(root+(mode?3:4))%12]-h[(root+(mode?4:3))%12];
  const value=fit+.29*bs[root]+.19*last[root]+.30*(inScale-.7)+.12*third;
  result.push({root,scale:mode?2:1,value,fit,inScale});
 }
 return result.sort((a,b)=>b.value-a.value);
}
export function estimateDubKey(chunks,{vocal=false}={}){
 const hist=zeros(),bass=zeros(),ending=zeros();let frames=0,lastSeen=0;
 const add=(dst,a,amount=1)=>{const length=sum(a)||1;for(let i=0;i<12;i++)dst[i]+=amount*a[i]/length;};
 for(let j=0;j<chunks.length;j++){
  const src=chunks[j],last=j===chunks.length-1;
  if(vocal){
   const engine=new DubPitch(R);engine.set({amount:0});
   const silent=new Float32Array(128),local=zeros();
   for(let i=0;i+128<=src.length;i+=128){
    engine.process([src.subarray(i,i+128)],[silent]);
    if(engine.detected==null||engine.confidence<.66)continue;
    const n=wrap(Math.round(engine.detected));hist[n]+=engine.confidence;local[n]++;frames++;
   }
   if(last&&sum(local)>0){add(ending,local,.35);lastSeen++;}
  }else for(let i=0;i+N<=src.length;i+=HOP){
   const x=polyFrame(src,i);if(!x)continue;
   add(hist,x.pitch);add(bass,x.bass);frames++;
   if(last&&i+N>=src.length*.58){add(ending,x.bass,.8);add(ending,x.pitch,.2);lastSeen++;}
  }
 }
 const total=sum(hist),notes=hist.filter(v=>v>total*.040).length;
 if(frames<(vocal?55:13)||notes<4||!total||Math.max(...hist)/total>.56)
  return {state:'unclear',reason:'Not enough distinct, stable notes',frames,notes};
 const [first,second]=score(hist,bass,lastSeen?ending:zeros()),margin=first.value-second.value;
 if(first.fit<.38||first.inScale<.77)return {state:'unclear',reason:'No consistent major or minor key',frames,notes};
 return {state:margin<(vocal?.13:.095)?'ambiguous':'estimate',primary:{root:first.root,scale:first.scale},alternate:{root:second.root,scale:second.scale},frames,notes};
}

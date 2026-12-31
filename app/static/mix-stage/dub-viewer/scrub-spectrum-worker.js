// Actual PCM only. Trailing Blackman FFTs use the same window and dB
// normalization as an AnalyserNode, without smoothing across seek boundaries.
const clip=x=>Math.max(0,Math.min(1,x)),plans=new Map();
function plan(n){
 if(plans.has(n))return plans.get(n);
 const rev=new Uint32Array(n),win=new Float64Array(n),cos=new Float64Array(n/2),sin=new Float64Array(n/2);
 for(let i=0;i<n;i++){let j=i,k=0;for(let b=n;b>1;b>>=1){k=k*2+(j&1);j>>=1;}rev[i]=k;win[i]=.42-.5*Math.cos(2*Math.PI*i/n)+.08*Math.cos(4*Math.PI*i/n);}
 for(let i=0;i<n/2;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=-Math.sin(2*Math.PI*i/n);}
 const p={rev,win,cos,sin,re:new Float64Array(n),im:new Float64Array(n)};plans.set(n,p);return p;
}
let focusWindow=null;const focusReady=fetch('./bass-window65.f32').then(r=>r.ok?r.arrayBuffer():null).then(b=>{if(b?.byteLength===32768*4)focusWindow=new Float32Array(b);}).catch(()=>{});
function transform(n,{cos,sin,re,im}){
 for(let size=2;size<=n;size*=2){const half=size/2,stride=n/size;for(let a=0;a<n;a+=size)for(let j=0;j<half;j++){const i=a+j,k=i+half,v=j*stride,r=re[k]*cos[v]-im[k]*sin[v],m=re[k]*sin[v]+im[k]*cos[v];re[k]=re[i]-r;im[k]=im[i]-m;re[i]+=r;im[i]+=m;}}
}
const db=(r,i,n)=>20*Math.log10(Math.sqrt(r*r+i*i)/n);
const clock=()=>globalThis.performance?.now?.()??Date.now();
function fft(channels,side,n,end,custom=false){
 const p=plan(n),{rev,win,re,im}=p,window=custom&&focusWindow?focusWindow:win,l=channels[0],r=channels[1]??l;im.fill(0);
 for(let i=0;i<n;i++){const j=end-n+i,a=l[j]??0,b=r[j]??0;re[rev[i]]=(side<0?(a+b)*.5:side===0?a:b)*window[i];}
 transform(n,p);
 const result=new Float32Array(n/2);for(let i=0;i<result.length;i++)result[i]=db(re[i],im[i],n);return result;
}
// Two real inputs can share one complex FFT. Recover each actual channel's
// bins using conjugate symmetry; no mono averaging, decimation or smoothing.
function fftPair(channels,n,end,custom=false){
 const p=plan(n),{rev,win,re,im}=p,window=custom&&focusWindow?focusWindow:win,l=channels[0],r=channels[1]??l;
 let lAny=false,rAny=false;
 for(let i=0;i<n;i++){const j=end-n+i,w=window[i],k=rev[i];re[k]=(l[j]??0)*w;im[k]=(r[j]??0)*w;lAny||=re[k]!==0;rAny||=im[k]!==0;}
 transform(n,p);const left=new Float32Array(n/2),right=new Float32Array(n/2);
 for(let i=0;i<left.length;i++){const k=(n-i)%n;left[i]=lAny?db((re[i]+re[k])*.5,(im[i]-im[k])*.5,n):-Infinity;right[i]=rAny?db((im[i]+im[k])*.5,(re[k]-re[i])*.5,n):-Infinity;}
 return [left,right];
}
function binsToMeasure(regions,rate,deep,wantFlat){
 const raw=[],candidates=[],nativeFlat=wantFlat?[]:null;
 for(const [bins,n,lo,upper] of regions){
  const step=rate/n;
  for(let j=Math.ceil(lo/step),stop=Math.min(bins.length,Math.ceil(upper/step));j<stop;j++){
   const hz=j*step,db=bins[j],x=(db+83)/69,height=deep&&x>.8?.8+.2*(-Math.expm1(-(x-.8)/.2)):clip(x);
   raw.push(hz,height);if(nativeFlat)nativeFlat.push(hz,db);
   if(height>0&&db>=(bins[j-1]??-Infinity)&&db>(bins[j+1]??-Infinity))candidates.push([hz,db]);
  }
 }
 candidates.sort((a,b)=>b[1]-a[1]);const peaks=[];
 for(const p of candidates){if(peaks.every(q=>Math.max(p[0],q[0])/Math.min(p[0],q[0])>1.065))peaks.push(p);if(peaks.length===3)break;}
 return {raw:new Float32Array(raw),peaks,...(nativeFlat?{nativeFlat:new Float32Array(nativeFlat)}:{})};
}
function measureRows(channels,rate,end,deep,wantFlat,stereo){
 const bass=rate>56000?32768:16384,wide=8192,measure=stereo?(n,custom)=>fftPair(channels,n,end,custom):(n,custom)=>[fft(channels,-1,n,end,custom)];
 const low=measure(bass),mid=measure(wide),focus=deep?measure(32768,true):null;
 // Same calibrated native-bin boundaries as the Surface live analyser.
 // HD/Waterfall still use their original ordinary FFT bands.
 const edge=Math.ceil(250*bass/rate)*rate/bass,bridge=Math.ceil(400*wide/rate)*rate/wide;
 return low.map((row,side)=>binsToMeasure(deep?[[focus[side],32768,20,edge],[row,bass,edge,bridge],[mid[side],wide,bridge,20000.01]]:[[row,bass,20,180],[mid[side],wide,180,20000.01]],rate,deep,wantFlat));
}
let cacheRevision=null;const measuredCache=new Map(),MAX_ROWS=360;
self.onmessage=async({data:{id,channels,rate,base,totalFrames,target,stereo,revision,deep,nativeFlat,previewSpan=6,prefetch=0,known=[],maxRows=Infinity,priority=false}})=>{
 try{
  if(deep)await focusReady;
  const started=clock(),pad=Math.max(0,Math.min(.5,prefetch)),first=Math.max(0,target-Math.min(6,Math.max(0,previewSpan))-pad),last=target+pad;
  const times=new Map();
  for(let k=Math.ceil(first*15);k/15<=last+1e-8;k++)times.set(Math.round(k/15*rate),k/15);
  times.set(Math.round(target*rate),target);
  if(cacheRevision!==revision){cacheRevision=revision;measuredCache.clear();}
  const suppliedEnd=base+Math.min(...channels.map(c=>c.length));
  // If an earlier caller does not declare source extent, only supplied PCM
  // can prove audio coverage. Never interpret an unprovided sample as silence.
  const sourceEnd=Number.isInteger(totalFrames)?totalFrames:suppliedEnd;
  const requiredWindow=deep?32768:rate>56000?32768:16384;
  const knownSamples=new Set(known),prefix=(stereo?'s':'m')+(deep?'d':'')+(nativeFlat?'f':'')+':'+rate+':';
  let computed=0,reused=0,skipped=0;
  const frames=[];
  for(const [sample,t] of [...times].sort((a,b)=>priority?Math.abs(a[1]-target)-Math.abs(b[1]-target)||a[0]-b[0]:a[0]-b[0])){
   if(frames.length>=maxRows)break;
   if(knownSamples.has(sample)){skipped++;continue;}
   const k=prefix+sample;let rows=measuredCache.get(k);
   if(rows){measuredCache.delete(k);measuredCache.set(k,rows);reused++;}
   else{
    const needStart=Math.max(0,sample-requiredWindow),needEnd=Math.min(sample,sourceEnd);
    if(needEnd>needStart&&(needStart<base||needEnd>suppliedEnd))continue;
    rows=measureRows(channels,rate,sample-base,deep,nativeFlat,stereo);computed++;
    measuredCache.set(k,rows);if(measuredCache.size>MAX_ROWS)measuredCache.delete(measuredCache.keys().next().value);
   }
   frames.push({t,sample,rows:rows.map(r=>({raw:r.raw.slice(),peaks:r.peaks,...(r.nativeFlat?{nativeFlat:r.nativeFlat.slice()}: {})}))});
  }
  frames.sort((a,b)=>a.sample-b.sample);
  self.postMessage({id,target,stereo,frames,computed,reused,skipped,workMs:clock()-started},frames.flatMap(f=>f.rows.flatMap(r=>r.nativeFlat?[r.raw.buffer,r.nativeFlat.buffer]:[r.raw.buffer])));
 }catch(e){self.postMessage({id,error:String(e)});}
};

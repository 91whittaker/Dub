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
// The trusted static script satisfies the viewer's connect-src 'none' policy.
importScripts('./bass-window-data.js?v=dec31-window-r1');
const focusWindow=globalThis.DubBassWindows?.slow,focusFastWindow=globalThis.DubBassWindows?.fast,focusReady=Promise.resolve();
const focusCount=rate=>rate>56000?32768:18432;
const focusedWindow=(custom,n,rate,win)=>custom?(rate>56000?focusWindow:focusFastWindow)||win:win;
function transform(n,{cos,sin,re,im}){
 for(let size=2;size<=n;size*=2){const half=size/2,stride=n/size;for(let a=0;a<n;a+=size)for(let j=0;j<half;j++){const i=a+j,k=i+half,v=j*stride,r=re[k]*cos[v]-im[k]*sin[v],m=re[k]*sin[v]+im[k]*cos[v];re[k]=re[i]-r;im[k]=im[i]-m;re[i]+=r;im[i]+=m;}}
}
const db=(r,i,n)=>20*Math.log10(Math.sqrt(r*r+i*i)/n);
const clock=()=>globalThis.performance?.now?.()??Date.now();
function fft(channels,side,n,end,custom=false,rate=48000){
 const p=plan(n),{rev,win,re,im}=p,window=focusedWindow(custom,n,rate,win),count=window.length,start=n-count,l=channels[0],r=channels[1]??l;im.fill(0);
 for(let i=0;i<n;i++){const j=end-n+i,a=l[j]??0,b=r[j]??0;re[rev[i]]=i<start?0:(side<0?(a+b)*.5:side===0?a:b)*window[i-start];}
 transform(n,p);
 const result=new Float32Array(n/2);for(let i=0;i<result.length;i++)result[i]=db(re[i],im[i],count);return result;
}
// Two real inputs can share one complex FFT. Recover each actual channel's
// bins using conjugate symmetry; no mono averaging, decimation or smoothing.
function fftPair(channels,n,end,custom=false,rate=48000){
 const p=plan(n),{rev,win,re,im}=p,window=focusedWindow(custom,n,rate,win),count=window.length,start=n-count,l=channels[0],r=channels[1]??l;
 let lAny=false,rAny=false;
 for(let i=0;i<n;i++){const j=end-n+i,w=i<start?0:window[i-start],k=rev[i];re[k]=(l[j]??0)*w;im[k]=(r[j]??0)*w;lAny||=re[k]!==0;rAny||=im[k]!==0;}
 transform(n,p);const left=new Float32Array(n/2),right=new Float32Array(n/2);
 for(let i=0;i<left.length;i++){const k=(n-i)%n;left[i]=lAny?db((re[i]+re[k])*.5,(im[i]-im[k])*.5,count):-Infinity;right[i]=rAny?db((im[i]+im[k])*.5,(re[k]-re[i])*.5,count):-Infinity;}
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
function measureRows(channels,rate,end,deep,wantFlat,stereo,hd=false){
 const bass=rate>56000?32768:16384,wide=8192,measure=stereo?(n,custom)=>fftPair(channels,n,end,custom,rate):(n,custom)=>[fft(channels,-1,n,end,custom,rate)];
 if(hd){
  const focus=measure(32768,true),mid=measure(8192),fast=measure(4096);
  const edge=Math.ceil(250*8192/rate)*rate/8192,treble=Math.ceil(5000*4096/rate)*rate/4096;
  return focus.map((row,side)=>binsToMeasure([[row,32768,20,edge],[mid[side],8192,edge,treble],[fast[side],4096,treble,20000.01]],rate,false,wantFlat));
 }
 const low=measure(bass),mid=measure(wide),focus=deep?measure(32768,true):null;
 // Same calibrated native-bin boundaries as the Surface live analyser.
 // HD/Waterfall still use their original ordinary FFT bands.
 const edge=Math.ceil(250*bass/rate)*rate/bass,bridge=Math.ceil(400*wide/rate)*rate/wide;
 return low.map((row,side)=>binsToMeasure(deep?[[focus[side],32768,20,edge],[row,bass,edge,bridge],[mid[side],wide,bridge,20000.01]]:[[row,bass,20,180],[mid[side],wide,180,20000.01]],rate,deep,wantFlat));
}
let cacheRevision=null;const measuredCache=new Map(),MAX_ROWS=360;
self.onmessage=async({data:{id,channels,rate,base,totalFrames,target,stereo,revision,deep,nativeFlat,hd=false,previewSpan=6,prefetch=0,known=[],maxRows=Infinity,priority=false,direction=0,stream=false}})=>{
 try{
  if(deep||hd){await focusReady;if(!(rate>56000?focusWindow:focusFastWindow))throw Error('Calibrated bass window unavailable');}
  const started=clock(),pad=Math.max(0,Math.min(2.4,prefetch)),first=Math.max(0,target-Math.min(6,Math.max(0,previewSpan))-pad),last=Math.min(target+pad,Number.isInteger(totalFrames)?Math.max(target,totalFrames/rate):target+pad);
  const times=new Map();
  for(let k=Math.ceil(first*15);k/15<=last+1e-8;k++)times.set(Math.round(k/15*rate),k/15);
  times.set(Math.round(target*rate),target);
  if(cacheRevision!==revision){cacheRevision=revision;measuredCache.clear();}
  const suppliedEnd=base+Math.min(...channels.map(c=>c.length));
  // If an earlier caller does not declare source extent, only supplied PCM
  // can prove audio coverage. Never interpret an unprovided sample as silence.
  const sourceEnd=Number.isInteger(totalFrames)?totalFrames:suppliedEnd;
  const requiredWindow=deep||hd?Math.max(focusCount(rate),rate>56000?32768:16384):rate>56000?32768:16384;
  const knownSamples=new Set(known),prefix=(stereo?'s':'m')+(deep?'d':'')+(nativeFlat?'f':'')+(hd?'h':'')+':'+rate+':';
  let computed=0,reused=0,skipped=0;
  const frames=[];let delivered=0;
  const flush=()=>{const batch=frames.splice(0);delivered+=batch.length;batch.sort((a,b)=>a.sample-b.sample);self.postMessage({id,target,stereo,partial:true,frames:batch},batch.flatMap(f=>f.rows.flatMap(r=>r.nativeFlat?[r.raw.buffer,r.nativeFlat.buffer]:[r.raw.buffer])));};
  // The exact front and its nearest measured historical rows are what
  // the display can actually draw now; future-direction prefetch comes
  // after that contiguous suffix. No fabricated or out-of-mix rows.
  const targetSample=Math.round(target*rate);
  const rankTime=([sample,t])=>sample===targetSample?-10:t<=target&&target-t<=.205?-5+(target-t):Math.abs(t-target)+(direction&&direction*(t-target)<-.001?.30:0);
  for(const [sample,t] of [...times].sort((a,b)=>priority?rankTime(a)-rankTime(b)||a[0]-b[0]:a[0]-b[0])){
   if(delivered+frames.length>=maxRows)break;
   if(knownSamples.has(sample)){skipped++;continue;}
   const k=prefix+sample;let rows=measuredCache.get(k);
   if(rows){measuredCache.delete(k);measuredCache.set(k,rows);reused++;}
   else{
    const needStart=Math.max(0,sample-requiredWindow),needEnd=Math.min(sample,sourceEnd);
    if(needEnd>needStart&&(needStart<base||needEnd>suppliedEnd))continue;
    rows=measureRows(channels,rate,sample-base,deep,nativeFlat,stereo,hd);computed++;
    measuredCache.set(k,rows);if(measuredCache.size>MAX_ROWS)measuredCache.delete(measuredCache.keys().next().value);
   }
   frames.push({t,sample,rows:rows.map(r=>({raw:r.raw.slice(),peaks:r.peaks,...(r.nativeFlat?{nativeFlat:r.nativeFlat.slice()}: {})}))});
   if(stream&&frames.length>=4)flush();
  }
  frames.sort((a,b)=>a.sample-b.sample);
  self.postMessage({id,target,stereo,frames,computed,reused,skipped,workMs:clock()-started},frames.flatMap(f=>f.rows.flatMap(r=>r.nativeFlat?[r.raw.buffer,r.nativeFlat.buffer]:[r.raw.buffer])));
 }catch(e){self.postMessage({id,error:String(e)});}
};

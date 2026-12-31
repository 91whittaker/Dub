"""Read actual native mono and stereo Surface Trace from registered Stage audio graph."""
import os,sys,math,time,json
from playwright.sync_api import sync_playwright
hook="""window.qaSurfaceTrace=()=>{
 const peak=(raw,f)=>{let peak=-Infinity;for(let i=0;i+1<raw.length;i+=2)if(Math.abs(raw[i]-f)<9)peak=Math.max(peak,raw[i+1]);return peak;};
 const raw=splitActive()?splitFront?.rows[Number(splitReversed)]?.raw??[]:captureFrontCyanBins(true,false,true)??[];
 const native=splitActive()?splitFront?.rows[Number(splitReversed)]?.raw:latestFrontCyanCapture?.raw;
 return {t:viewerTime(),trace:frontCyanPreview,stereo:splitActive(),mirror:splitMirrored,mono:[bassAnalyser?.smoothingTimeConstant,analyser?.smoothingTimeConstant,deepAnalyser?.smoothingTimeConstant],split:splitInput?.taps.map(ch=>ch.map(n=>n.smoothingTimeConstant)),points:raw.length/2,renderedPoints:native?.length/2,peaks:[80,300,997].map(f=>peak(raw,f))};};
 window.qaProfile={};const qaWrap=(fn,name)=>function(...args){const at=performance.now();try{return fn.apply(this,args);}finally{(qaProfile[name]??=[]).push(performance.now()-at);}};
 readBassFocus=qaWrap(readBassFocus,'bassFFT');sampleSplit=qaWrap(sampleSplit,'stereoSample');paintSplitSurface=qaWrap(paintSplitSurface,'stereoDraw');paint=qaWrap(paint,'paint');measuredProfile=qaWrap(measuredProfile,'profile');
 window.qaPerf=()=>Object.fromEntries(Object.entries(qaProfile).map(([name,v])=>[name,{n:v.length,mean:v.reduce((a,b)=>a+b,0)/v.length,p95:v.slice().sort((a,b)=>a-b)[Math.floor(v.length*.95)]}]));
 window.qaCaptureRaw=()=>Array.from(splitFront?.rows[0]?.raw??[]);window.qaStrokeBench=(raw)=>{
 const axis=spectrumAxis(),row={x:[],h:[]};
 for(let i=0;i<raw.length;i+=2){row.x.push(frequencyPosition(raw[i],axis));row.h.push(raw[i+1]);}
 const c=document.createElement('canvas');c.width=900;c.height=500;const g=c.getContext('2d'),calls={stroke:0,moveTo:0,lineTo:0};
 const proxy=new Proxy(g,{get(t,k){if(typeof t[k]!=='function')return t[k];return (...a)=>{if(k in calls)calls[k]++;return t[k](...a)}},set(t,k,v){t[k]=v;return true;}});
 const count=30,start=performance.now();
 for(let i=0;i<count;i++){g.clearRect(0,0,c.width,c.height);for(const sign of [1,-1])paintMeasuredEdge(proxy,row,(x,h)=>[x*900,250+sign*h*210],surfaceRaisedBlueRGB,true);}
 g.getImageData(0,0,1,1);return {calls,points:raw.length/2,pairedFrames:count,ms:(performance.now()-start)/count};};
"""
setup="""async()=>{const rate=48000,n=rate*28,ctx=new AudioContext({sampleRate:rate}),tap=ctx.createGain(),buf=new AudioBuffer({length:n,sampleRate:rate,numberOfChannels:2});for(let ch=0;ch<2;ch++){const x=buf.getChannelData(ch);for(let i=0;i<n;i++){const t=i/rate,up=(t%2)>=.65&&(t%2)<1.30;x[i]=(up?1:0)*(.12*(2*((Math.imul((i+1)^((i+1)<<13),0x9e3779b1)>>>0)/4294967296)-1)+.23*Math.sin(2*Math.PI*80*t)+.18*Math.sin(2*Math.PI*300*t)+.22*Math.sin(2*Math.PI*997*t));}}const s=ctx.createBufferSource();s.buffer=buf;s.connect(tap);await ctx.resume();const origin=ctx.currentTime+.02;s.start(origin);window.qaCtx=ctx;window.qaOrigin=origin;dubMixViewer.setView('depth-surface');dubMixViewer.attach({tap,clock:()=>({seconds:Math.max(0,ctx.currentTime-origin),duration:28,running:true,scrubbing:false,epoch:1})});}"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 frozen=None
 for label,base in [('baseline',sys.argv[1]),('candidate',sys.argv[2])]:
  q=b.new_page(viewport={'width':950,'height':700});errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
  def route(r):
   rr=r.fetch();r.fulfill(response=rr,body=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',route);q.goto(base.rstrip('/')+'/dub-viewer/embed.html?front-trace=cyan&surface-channels=mirror')
  q.wait_for_function('!!window.dubMixViewer');q.evaluate(setup)
  q.wait_for_function('qaSurfaceTrace().points>100 && qaSurfaceTrace().t>1',timeout=12000)
  q.evaluate('window.qaProfile={}');q.wait_for_timeout(1700);print(label,'full surface timing',q.evaluate('qaPerf()'),flush=True)
  d=q.evaluate('qaSurfaceTrace()');print(label,'stereo trace',d,flush=True);assert d['stereo'] and d['mirror'] and d['trace'] and d['renderedPoints']>=d['points']
  if label=='candidate':assert d['mono']==[0,0,0] and d['split']==[[0,0,0],[0,0,0]],d
  else:assert d['mono']==[.2,.35,.08] and d['split']==[[.2,.35,.08],[.2,.35,.08]],d
  q.wait_for_function('qaSurfaceTrace().peaks[2]>.5',timeout=10000)
  if frozen is None:frozen=q.evaluate('qaCaptureRaw()')
  bench=q.evaluate('qaStrokeBench',frozen);print(label,'two-trace render benchmark',bench,flush=True)
  assert bench['calls']['moveTo']==bench['calls']['lineTo'] and bench['calls']['moveTo']>0
  if label=='candidate':assert bench['calls']['stroke']==60,bench
  q.locator('#dubSurfaceSplit').evaluate('e=>e.click()');q.wait_for_function('!qaSurfaceTrace().stereo && qaSurfaceTrace().renderedPoints>100',timeout=10000)
  d=q.evaluate('qaSurfaceTrace()');print(label,'mono trace',d,flush=True)
  if label=='candidate':assert d['mono']==[0,0,0],d
  q.locator('#dubFrontCyanToggle').evaluate('e=>e.click()');q.wait_for_function('!qaSurfaceTrace().trace')
  d=q.evaluate('qaSurfaceTrace()');assert d['mono']==[.2,.35,.08],d;print(label,'trace off restore',d['mono'],flush=True)
  assert not errs,errs;q.close()
 b.close()

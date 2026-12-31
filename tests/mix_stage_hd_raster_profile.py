"""Actual HD 6s history profile from synthetic PCM; no external audio."""
import sys,os,json,statistics
from playwright.sync_api import sync_playwright
hook="""window.qaHDPerf={};const qaWrap=(fn,name)=>function(...args){const at=performance.now();try{return fn.apply(this,args);}finally{(qaHDPerf[name]??=[]).push(performance.now()-at);}};
 paintNativeFlat=qaWrap(paintNativeFlat,'nativeRaster');paint=qaWrap(paint,'paint');draw=qaWrap(draw,'draw');read=qaWrap(read,'read');
 window.qaHDInfo=()=>({t:viewerTime(),rows:listenPCMRows.length,dimensions:nativeFlatDraw?[nativeFlatDraw.w,nativeFlatDraw.h]:null,pcm:listenPCMRows.at(-1)?.nativeFlat?.length??0,stats:Object.fromEntries(Object.entries(qaHDPerf).map(([name,v])=>[name,{n:v.length,mean:v.reduce((a,b)=>a+b,0)/v.length,p95:v.slice().sort((a,b)=>a-b)[Math.floor(v.length*.95)],max:Math.max(...v)}])),gap:Math.max(0,...listenPCMRows.map((r,i)=>i?r.t-listenPCMRows[i-1].t:0))});
"""
setup="""async()=>{const rate=48000,n=rate*16,ctx=new AudioContext({sampleRate:rate}),tap=ctx.createGain(),buf=new AudioBuffer({length:n,sampleRate:rate,numberOfChannels:1}),x=buf.getChannelData(0);for(let i=0;i<n;i++){const t=i/rate,phase=t%1,xn=((Math.imul((i+1)^((i+1)<<13),0x9e3779b1)>>>0)/4294967296);x[i]=.2*Math.sin(2*Math.PI*93*t)+.1*Math.sin(2*Math.PI*100*t)+.045*(2*xn-1)+(phase<.12?.25*Math.sin(2*Math.PI*7010*t):0);}const s=ctx.createBufferSource();s.buffer=buf;s.connect(tap);await ctx.resume();const origin=ctx.currentTime+.02;s.start(origin);dubMixViewer.setView('2d');dubMixViewer.attach({tap,clock:()=>({seconds:Math.max(0,ctx.currentTime-origin),duration:16,running:true,scrubbing:false,epoch:1})});}"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for label,base in [('baseline',sys.argv[1]),('candidate',sys.argv[2])] if len(sys.argv)>2 else [('baseline',sys.argv[1])]:
  for width,height,dpr in [(1200,850,1),(844,610,2)]:
   q=b.new_page(viewport={'width':width,'height':height},device_scale_factor=dpr);errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
   def route(r):
    rr=r.fetch();r.fulfill(response=rr,body=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
   q.route('**/dub-viewer/embed.html*',route);q.goto(base.rstrip('/')+'/dub-viewer/embed.html')
   q.wait_for_function('!!window.dubMixViewer');q.evaluate(setup)
   q.wait_for_function('qaHDInfo().rows>=270 && qaHDInfo().dimensions?.[0]>200',timeout=20000)
   q.evaluate('window.qaHDPerf={}');q.wait_for_timeout(1600);d=q.evaluate('qaHDInfo()')
   q.screenshot(path=f'/tmp/dub-hd-raster-{label}-{width}.png');print(label,width,height,dpr,json.dumps(d),flush=True)
   assert d['rows']>=270 and d['gap']<.028 and not errs,(d,errs);q.close()
 b.close()

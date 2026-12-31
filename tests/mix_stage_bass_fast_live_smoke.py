from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os,sys
root=Path('app/static/mix-stage/dub-viewer')
hook="""window.qaBass=()=>{
 const r=splitActive()?splitFront?.rows[splitReversed?1:0]:null;
 const raw=r?.raw??captureFrontCyanBins(true,false,true),limits=ctx?focusedBassLimits():null;
 if(!raw?.length)return null;
 const points=Array.from({length:raw.length/2},(_,i)=>[raw[2*i],raw[2*i+1]]);
 const peakAt=f=>points.filter(p=>Math.abs(p[0]-f)<4).sort((a,b)=>b[1]-a[1])[0];
 const spacing=f=>points.filter(p=>p[0]>=f).slice(0,2).map(p=>p[0]).reduce((a,b)=>b-a);
 return {ready:!!bassFocusPlan&&ctx.currentTime>stageDeepCleanAt,stereo:splitActive(),limits,peaks:r?.peaks,levels:[93,95,100,240].map(peakAt),spacing:[80,95,180,240,300,500].map(spacing)};
};
window.qaBassStep=()=>{if(!bassFocusPlan||!deepAnalyser)return null;readBassFocus(deepAnalyser,deepBins);const step=ctx.sampleRate/deepAnalyser.fftSize,i=Math.round(80/step);return {t:viewerTime(),db:Math.max(...deepBins.slice(i-2,i+3)),count:focusSampleCount(ctx.sampleRate)};};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-gpu'])
 page=b.new_page(viewport={'width':1200,'height':900})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();source=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1);r.fulfill(response=resp,body=source)
 page.route('**/dub-viewer/embed.html*',route)

 page.goto(sys.argv[1].rstrip('/')+'/dub-viewer/embed.html',wait_until='domcontentloaded')
 page.wait_for_function('!!window.dubMixViewer')
 page.evaluate("""async()=>{
 const rate=48000,n=rate*12,ctx=new AudioContext({sampleRate:rate}),tap=ctx.createGain(),L=Float32Array.from({length:n},(_,i)=>.65*Math.sin(2*Math.PI*93*i/rate)+.17*Math.sin(2*Math.PI*100*i/rate)),R=Float32Array.from({length:n},(_,i)=>.5*Math.sin(2*Math.PI*95*i/rate)+.25*Math.sin(2*Math.PI*240*i/rate)),pcm=new AudioBuffer({length:n,sampleRate:rate,numberOfChannels:2});
 pcm.copyToChannel(L,0);pcm.copyToChannel(R,1);const s=ctx.createBufferSource();s.buffer=pcm;s.connect(tap);await ctx.resume();const origin=ctx.currentTime+.01;s.start(origin);
 window.dubMixViewer.setView('depth-surface');window.dubMixViewer.attach({tap,clock:()=>({seconds:Math.max(0,ctx.currentTime-origin),duration:12,running:true,scrubbing:false,epoch:1})});
 }""")
 page.wait_for_function('qaBass()?.ready&&qaBass()?.spacing[1]>0&&qaBass()?.peaks?.length>=2',timeout=15000)
 page.wait_for_timeout(1000)
 x=page.evaluate('qaBass()');print('actual L',json.dumps(x),flush=True)
 assert abs(x['spacing'][1]-48000/32768)<.001 and abs(x['spacing'][4]-48000/16384)<.001 and abs(x['spacing'][5]-48000/8192)<.001
 assert any(abs(f-93)<2 for f,d in x['peaks']) and any(abs(f-100)<2 for f,d in x['peaks'])
 page.locator('#dubSurfaceFlip').evaluate('(b)=>b.click()')
 page.wait_for_timeout(200)
 x=page.evaluate('qaBass()');print('actual R',json.dumps(x),flush=True)
 assert any(abs(f-95)<2 for f,d in x['peaks']) and any(abs(f-240)<2 for f,d in x['peaks'])
 page.locator('#dubSurfaceSplit').evaluate('(b)=>b.click()')
 page.wait_for_timeout(500)
 x=page.evaluate('qaBass()');print('actual mono',json.dumps(x),flush=True)
 assert not x['stereo'] and abs(x['spacing'][1]-48000/32768)<.001
 page.evaluate("async()=>{dubMixViewer.detach();const context=new AudioContext({sampleRate:48000}),tap=context.createGain(),n=context.sampleRate*3,pcm=new AudioBuffer({length:n,sampleRate:context.sampleRate,numberOfChannels:1}),d=pcm.getChannelData(0);for(let i=context.sampleRate;i<n;i++)d[i]=.4*Math.sin(2*Math.PI*80*i/context.sampleRate);const source=context.createBufferSource();source.buffer=pcm;source.connect(tap);await context.resume();const start=context.currentTime+.03;source.start(start);dubMixViewer.setView('depth-surface');dubMixViewer.attach({tap,clock:()=>({seconds:Math.max(0,context.currentTime-start),duration:3,running:true,epoch:2})});}")
 page.wait_for_function('qaBassStep()?.t>=1.30',timeout=5000);step=page.evaluate('qaBassStep()');page.wait_for_function('qaBassStep()?.t>=1.7',timeout=5000);steady=page.evaluate('qaBassStep()');print('live stepped bass',step,steady,flush=True);assert step['count']==18432 and step['t']<1.50 and step['db']>=steady['db']-2,(step,steady)
 assert not errors,errors
 b.close()

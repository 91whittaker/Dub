"""Held Surface seeks backfill real six-second history; Surface-only Rainbow finish."""
import os, sys, time
from playwright.sync_api import sync_playwright
url=sys.argv[1].rstrip('/')+'/dub-viewer/embed.html'
hook='''window.qaHistory=()=>({rows:splitActive()?splitRows.length:history.length,first:splitActive()?splitRows[0]?.t:history[0]?.t,front:splitFront?.t??history.at(-1)?.t,peak:splitFront?.rows[Number(splitReversed)]?.peaks[0]?.[0],busy:stagePreviewBusy,ink:selectedSpectrumRGB()[40],original:rainbowRGB[40],scopeInk:surfaceRainbowPigment[40],softInk:surfaceSoftRainbowPigment[40]});'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for viewport in [{'width':1200,'height':820},{'width':820,'height':1180}]:
  page=b.new_page(viewport=viewport);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();'))
  page.route('**/dub-viewer/embed.html*',route);page.goto(url)
  page.evaluate('''async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const amp=ctx.createGain();window.qa={ctx,amp,t:0,scrub:false,epoch:1};dubMixViewer.setView('depth-surface');dubMixViewer.setColor('rainbow');dubMixViewer.attach({tap:amp,clock:()=>({seconds:qa.t,duration:40,running:false,scrubbing:qa.scrub,previewRevision:1,epoch:qa.epoch}),preview:async(t,{historySpan=6,prefetch=0}={})=>{const rate=48000,base=Math.max(0,Math.floor((t-historySpan-.8-prefetch)*rate)),end=Math.min(40*rate,Math.ceil((t+prefetch)*rate)+1),channels=[0,1].map(()=>Float32Array.from({length:end-base},(_,i)=>{const s=(i+base)/rate,hz=s<10?300:s<20?997:2000;return .2*Math.sin(2*Math.PI*hz*s)}));return {rate,base,totalFrames:40*rate,revision:1,channels};}});qa.scrub=true;}''')
  for t,hz in [(24,2000),(8,300),(16,997)]:
   start=time.monotonic();page.evaluate('t=>{qa.t=t;dubMixViewer.scrubAt(t,1)}',t)
   page.wait_for_function('t=>{const q=qaHistory();return q.rows>=90&&Math.abs(q.front-t)<.068&&Math.abs(q.first-(t-6))<.069}',arg=t,timeout=20000)
   got=page.evaluate('qaHistory()');print(viewport,t,round(1000*(time.monotonic()-start)),got,flush=True);assert abs(got['peak']-hz)<9,got
  got=page.evaluate('qaHistory()');assert got['ink']!=got['original'] and all(abs(a-b*.82)<1/255 for a,b in zip(got['softInk'],got['scopeInk'])),got
  page.evaluate("dubMixViewer.setView('scope')");assert page.evaluate('qaHistory().ink===qaHistory().original')
  assert not errors,errors;page.close()
 b.close()

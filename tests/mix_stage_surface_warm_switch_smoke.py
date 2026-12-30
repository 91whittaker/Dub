"""Exact paused Surface bitmap/worker reuse, plus active geometry rendering."""
import os,sys,time
from playwright.sync_api import sync_playwright
url=sys.argv[1].rstrip('/')+'/dub-viewer/embed.html'
hook="""window.qaWarm=()=>({t:viewerTime(),rows:history.length,split:splitRows.length,worker:!!surfaceHistoryWorker,bitmap:!!surfaceHistoryBitmap,renderCount:surfaceHistoryPresentCount,latest:surfaceHistoryPresentedAt,geometry:splitFront?.rows[0]?.x.length??history.at(-1)?.adaptiveProfile?.x.length??0,sameWorker:surfaceHistoryWorker===window.qaSavedWorker,sameBitmap:surfaceHistoryBitmap===window.qaSavedBitmap});
window.qaSaveRenderer=()=>{window.qaSavedWorker=surfaceHistoryWorker;window.qaSavedBitmap=surfaceHistoryBitmap;};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 q=b.new_page(viewport={'width':900,'height':650})
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();'))
 q.route('**/dub-viewer/embed.html*',route);q.goto(url)
 q.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const src=ctx.createBufferSource(),buf=ctx.createBuffer(2,48000*10,48000);let seed=1;for(let c=0;c<2;c++){const d=buf.getChannelData(c);for(let i=0;i<d.length;i++){seed=(1664525*seed+1013904223)>>>0;d[i]=(seed/4294967296-.5)*.42+.13*Math.sin(2*Math.PI*67*i/48000)+.07*Math.sin(2*Math.PI*997*i/48000);}}src.buffer=buf;src.loop=true;src.start();window.qaFrozen=null;dubMixViewer.setView('depth-surface');dubMixViewer.attach({tap:src,clock:()=>({seconds:qaFrozen??ctx.currentTime,duration:30,running:qaFrozen===null,epoch:1})});window.qaFreeze=()=>{window.qaFrozen=ctx.currentTime;dubMixViewer.sync();};}""")
 q.wait_for_function('qaWarm().bitmap&&qaWarm().geometry>=380',timeout=15000)
 q.wait_for_timeout(1000);q.evaluate('qaFreeze()');q.wait_for_timeout(500)
 q.evaluate('qaSaveRenderer()');a=q.evaluate('qaWarm()');print('BEFORE',a,flush=True)
 for mode in ['2d','depth-surface']:
  started=time.monotonic();q.evaluate('(m)=>dubMixViewer.setView(m)',mode);v=q.evaluate('qaWarm()');print(mode,'ms',round((time.monotonic()-started)*1000),v,flush=True)
 if 'baseline' not in sys.argv:
  assert v['sameWorker'] and v['sameBitmap'] and v['geometry']==a['geometry'],v
 b.close()

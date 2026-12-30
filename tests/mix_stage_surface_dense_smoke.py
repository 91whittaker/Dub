"""Synthetic dense spectrum: measured history and native front extrema, no source alteration."""
import os,sys,time
from playwright.sync_api import sync_playwright
url=sys.argv[1].rstrip('/')+'/dub-viewer/embed.html'
hook="""window.qaDense=()=>({t:window.qaSignals.ctx.currentTime,rows:history.length,splitRows:splitRows.length,worker:!!surfaceHistoryBitmap,workerBroken:surfaceHistoryBroken,presentCount:surfaceHistoryPresentCount,presentAt:surfaceHistoryPresentedAt,mono:history.at(-1)?.adaptiveProfile?.x.length??0,
edge:history.at(-1)?.surfaceEdgeRaw?.length??0,stereo:splitFront?.rows[0]?.x.length??0,split:splitActive(),gpu:!!surfaceGPU&&!surfaceGPU.el.hidden});"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1100,'height':760});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();'))
 q.route('**/dub-viewer/embed.html*',route);q.goto(url)
 q.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const src=ctx.createBufferSource(),buf=ctx.createBuffer(2,48000*10,48000);let seed=1;for(let c=0;c<2;c++){
 const d=buf.getChannelData(c);for(let i=0;i<d.length;i++){seed=(1664525*seed+1013904223)>>>0;const z=(seed/4294967296-.5)*.42,t=i/48000;d[i]=z+.13*Math.sin(2*Math.PI*(67*t+.7*t*t))+.07*Math.sin(2*Math.PI*997*t)+.05*Math.sin(2*Math.PI*9300*t);}}
 src.buffer=buf;src.loop=true;src.start();window.qaSignals={ctx,src};dubMixViewer.setView('depth-surface');dubMixViewer.attach({tap:src,clock:()=>({seconds:ctx.currentTime,duration:30,running:true,epoch:1})});}""")
 for mode in ['stereo','mono']:
  if mode=='mono':q.locator('#dubSurfaceSplit').click()
  q.wait_for_function(f"qaDense().{mode}>=380",timeout=15000)
  a=q.evaluate('qaDense()');start=time.monotonic();q.wait_for_timeout(3000);z=q.evaluate('qaDense()');wall=time.monotonic()-start
  ratio=(z['t']-a['t'])/wall
  print(mode,z,'audio clock/wall',ratio,'render fps',(z['presentCount']-a['presentCount'])/wall,'render lag',z['t']-z['presentAt'],flush=True)
  assert z[mode]>=380 and ratio>.85,(mode,z,ratio)
  if not z['gpu']:assert z['worker'] and not z['workerBroken'] and z['presentCount']>a['presentCount'] and z['t']-z['presentAt']<1.2,z
  if mode=='mono':assert z['edge']>2000
  if os.environ.get('DUB_QA_SCREENSHOT'):q.screenshot(path=os.environ['DUB_QA_SCREENSHOT']+'-'+mode+'.png')
 assert not errors,errors
 b.close()

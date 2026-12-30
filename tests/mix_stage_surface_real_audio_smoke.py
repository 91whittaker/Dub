"""Optional real-audio reference smoke. Pass an authorized local WAV; no audio is bundled."""
import os,sys,time
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
wav=sys.argv[2]
hook="""window.qaRealSurface=()=>({t:ctx?.currentTime??0,rows:history.length,splitRows:splitRows.length,
mono:history.at(-1)?.adaptiveProfile?.x.length??0,stereo:splitFront?.rows[0]?.x.length??0,worker:!!surfaceHistoryBitmap,
presentAt:surfaceHistoryPresentedAt,presentCount:surfaceHistoryPresentCount,gpu:!!surfaceGPU&&!surfaceGPU.el.hidden,now:viewerTime()});"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1240,'height':860});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();'))
 q.route('**/dub-viewer/embed.html*',route);q.goto(url,wait_until='domcontentloaded')
 q.locator('#import').set_input_files(wav);expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000)
 expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface');q.evaluate("document.querySelector('#play').click()")
 fr=q.frame_locator('#dubMixView');c=fr.locator('#dubViewerCanvas');expect(c).to_be_visible()
 eval=lambda:c.evaluate('el=>el.ownerDocument.defaultView.qaRealSurface()')
 q.wait_for_timeout(2400)
 for mode in ['stereo','mono']:
  if mode=='mono':fr.locator('#dubSurfaceSplit').click();q.wait_for_timeout(1000)
  a=eval();t=time.monotonic();q.wait_for_timeout(4200);z=eval();wall=time.monotonic()-t
  ratio=(z['t']-a['t'])/wall
  lag=z['now']-z['presentAt']
  print(mode,z,'audio ratio',ratio,'worker fps',(z['presentCount']-a['presentCount'])/wall,'lag',lag,flush=True)
  assert z[mode]>12 and ratio>.85,(mode,z,ratio)
  if not z['gpu']:assert z['worker'] and z['presentCount']>a['presentCount'] and lag<1.2,(mode,z,lag)
  if os.getenv('DUB_QA_SCREENSHOT'):q.screenshot(path=os.environ['DUB_QA_SCREENSHOT']+'-'+mode+'.png')
 assert not errors,errors
 b.close()

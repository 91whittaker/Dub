from viewer_family_test_helpers import select_view
"""Actual hosted Scope Waterfall and other view controls; real synthetic PCM."""
import io,wave,math,array,sys,os
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(12000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*60))).tobytes())
hook="""window.qaScopeDetail=()=>{const row=scopeRows.at(-1);return {rows:scopeRows.length,samples:row?.v.length,rate:row?.rate,peak:row?.v.reduce((a,v)=>Math.max(a,Math.abs(v)),0),trace:scopeTraceOnly,time:scopeTime.value,detailOpen:!monoPanel.hidden,controls:[scopeTime,scopeFreeze].map(e=>e.getClientRects().length>0)}};"""
baseline=os.getenv('BASELINE')=='1'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for theme,width,height in [('pearl',1200,850),('glass',1200,850),('pearl',390,844),('glass',390,844)]:
  if os.getenv("PHONE_ONLY")=="1" and width!=390:continue
  q=b.new_page(viewport={'width':width,'height':height});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   resp=r.fetch();source=open('/tmp/dub-scope-detail-base.html').read() if baseline else resp.text();r.fulfill(response=resp,body=source.replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  q.locator('#import').set_input_files({'name':'scope-detail-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
  q.locator('#dubViewBtn').click();sel=q.locator('#dubDockView');sel.select_option('scope-trace');fr=q.frame_locator('#dubMixView');expect(fr.locator('#audioViewer')).to_have_attribute('data-fit-hosted','scope-trace');frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u)
  expect(fr.locator('#dubFullMono')).to_be_visible();fr.locator('#dubFullMono').click();expect(fr.locator('#dubFullMonoPanel')).to_be_visible()
  sel.select_option('scope');expect(fr.locator('#audioViewer')).to_have_attribute('data-fit-hosted','scope')
  if baseline:expect(fr.locator('#dubFullMono')).to_be_visible()
  else:expect(fr.locator('#dubFullMono')).to_be_hidden();expect(fr.locator('#dubFullMonoPanel')).to_be_hidden()
  expect(fr.locator('#dubScopeTime')).to_be_visible();expect(fr.locator('#dubScopeFreeze')).to_be_visible()
  q.locator('#play').evaluate('e=>e.click()');frame.wait_for_function('qaScopeDetail().rows>=4&&qaScopeDetail().peak>.1',timeout=15000)
  d=frame.evaluate('qaScopeDetail()');assert d['controls']==[True,True] and d['time']=='10' and not d['trace'],d
  print(theme,width,'scope',d,'detail visible',fr.locator('#dubFullMono').is_visible(),flush=True)
  q.screenshot(path=f'/tmp/dub-scope-detail-{int(baseline)}-{theme}-{width}.png')
  fr.locator('#dubScopeTime').select_option('20');assert frame.evaluate('qaScopeDetail().time')=='20'
  fr.locator('#dubScopeFreeze').click();expect(fr.locator('#dubScopeFreeze')).to_have_attribute('aria-pressed','true');fr.locator('#dubScopeFreeze').click()
  sel.select_option('scope-trace');expect(fr.locator('#dubFullMono')).to_be_visible();fr.locator('#dubFullMono').click() if not fr.locator('#dubFullMonoPanel').is_visible() else None;expect(fr.locator('#dubFullMonoPanel')).to_be_visible();fr.locator('#dubMonoClose').click()
  for mode in ['depth-surface','depth','depth-hybrid','depth-waterfall','2d','listen']:
   select_view(q,mode);expect(fr.locator('#dubFullMono')).to_be_hidden();expect(fr.locator('#dubFullMonoPanel')).to_be_hidden()
  assert not errors,errors
  q.close()
 b.close()

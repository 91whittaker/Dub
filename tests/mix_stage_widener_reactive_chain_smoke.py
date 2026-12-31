"""Actual plugin-chain stereo scope vs true mono, and focus-safe channel strip arrows."""
import array,io,math,os,sys,wave,json
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
rate=48000
def fixture(mono):
 f=io.BytesIO()
 with wave.open(f,'wb') as w:
  w.setparams((1 if mono else 2,2,rate,0,'NONE',''))
  a=array.array('h')
  for i in range(rate*20):
   a.append(round(7000*math.sin(i*2*math.pi*317/rate)))
   if not mono:a.append(round(6300*math.sin(i*2*math.pi*443/rate)))
  w.writeframes(a.tobytes())
 return f.getvalue()
hook="""
window.qaWideChain={
 setup(){const t=tracks.find(t=>t.clips.length);initFx(t.fx[0],'graphicEq');initFx(t.fx[1],'low');t.fx[1].value=6820;initFx(t.fx[2],'dubcomp');initFx(t.fx[3],'widener');t.fx[3].params.width=178;active=t.id;syncRouting();draw();choose(t);},
 width(v){const t=tracks.find(t=>t.clips.length);t.fx[3].params.width=v;syncRouting();},
 open(){openPluginWindow(tracks.find(t=>t.clips.length),3);},
 chain(){const t=tracks.find(t=>t.clips.length);return t.fx.slice(0,4).map((f,i)=>!!router?.insertEffect(t.id,i,f.type));}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for mono,viewport in [(True,{'width':1024,'height':768}),(False,{'width':1200,'height':850})]:
  q=b.new_page(viewport=viewport,has_touch=mono);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
  q.goto(url);q.locator('#import').set_input_files({'name':'synthetic-mono.wav' if mono else 'synthetic-stereo.wav','mimeType':'audio/wav','buffer':fixture(mono)})
  expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=18000)
  q.evaluate('qaWideChain.setup()');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip')
  cv=q.locator('#viewerStripEffects [data-fx=widener] .fx-image-canvas');expect(cv).to_be_visible(timeout=15000)
  q.locator('#play').evaluate('(e)=>e.click()')
  q.wait_for_function("Number(document.querySelector('#viewerStripEffects [data-fx=widener] .fx-image-canvas')?.dataset.points)>1000",timeout=15000)
  assert all(q.evaluate('qaWideChain.chain()'))
  for theme in ['pearl','glass']:
   q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme);q.wait_for_timeout(400)
   x,y=json.loads(cv.get_attribute('data-scope-extent'));corr=float(cv.get_attribute('data-correlation'))
   if mono:assert x<1e-6 and y>.01 and corr>.999,(x,y,corr)
   else:assert x>.02 and y>.02 and -.95<corr<.95,(x,y,corr)
   print('mono' if mono else 'stereo',theme,'extent',x,y,'correlation',corr,flush=True)
   cv.screenshot(path='/tmp/dub-widener-'+('mono' if mono else 'stereo')+'-'+theme+'.png')
  graph=q.locator('#viewerStripEffects [data-fx=graphicEq] .fx-display-svg')
  for target in [q.locator('#dubViewDock'),graph,cv]:
   target.evaluate('e=>{e.setAttribute("tabindex","0");e.focus()}')
   for key in ['ArrowLeft','ArrowRight']:
    q.keyboard.press(key);q.wait_for_timeout(160)
    assert q.evaluate('getSelection().toString()')==''
    assert target.evaluate("e=>getComputedStyle(e).outlineStyle")=='none'
   print('arrow',target.evaluate('e=>e.tagName'),'no selection',flush=True)
  assert not errors,errors
  q.close()
 b.close()

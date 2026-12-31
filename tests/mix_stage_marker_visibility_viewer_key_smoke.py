"""Toggle marker graphics without deleting them; V toggles real viewer and iframe."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(5000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*15))).tobytes())
hook="""
window.qaMarkers={setup(){setEditCursor(2);addSessionMarker();setEditCursor(5);addSessionMarker();loc(3);},state(){return {items:timelineMarkers.map(m=>({...m})),visible:showSessionMarkers,position:audiblePosition(),running,mode:viewMode}}};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for theme,size in [('glass',{'width':1200,'height':850}),('pearl',{'width':1024,'height':768})]:
  q=b.new_page(viewport=size,has_touch=theme=='pearl');errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.add_init_script(f"localStorage.setItem('mix-stage-finish','{theme}')")
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
  q.goto(url);q.locator('#import').set_input_files({'name':'test-markers.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
  q.evaluate('qaMarkers.setup()');before=q.evaluate('qaMarkers.state()');expect(q.locator('#ticks .session-marker')).to_have_count(2)
  def marker_toggle():
   q.locator('[aria-controls=commands-view]').click();q.locator('#markerVisibility').click()
  marker_toggle();expect(q.locator('#ticks .session-marker')).to_have_count(0)
  assert q.evaluate('qaMarkers.state().items')==before['items'] and q.evaluate('qaMarkers.state().visible')==False
  assert q.locator('#tracks').evaluate("e=>!e.style.getPropertyValue('--marker-guides')&&!e.style.getPropertyValue('--marker-zones')")
  marker_toggle();expect(q.locator('#ticks .session-marker')).to_have_count(2);assert q.evaluate('qaMarkers.state().items')==before['items']
  q.locator('#play').focus();q.keyboard.press('v');expect(q.locator('#dubViewDock')).to_be_visible()
  q.locator('#dubDockView').select_option('depth-surface');frame=q.frame_locator('#dubMixView');canvas=frame.locator('#dubViewerCanvas');expect(canvas).to_be_visible(timeout=12000)
  canvas.evaluate("e=>{e.setAttribute('tabindex','0');e.focus()}");q.keyboard.press('v');expect(q.locator('#dubViewDock')).not_to_be_visible()
  assert abs(q.evaluate('qaMarkers.state().position')-before['position'])<.01
  q.keyboard.press('v');expect(q.locator('#dubViewDock')).to_be_visible();expect(q.locator('#dubDockView')).to_have_value('depth-surface')
  q.locator('#dubViewDock').focus();q.keyboard.press('Space');expect(q.locator('#play')).to_have_attribute('data-running','true')
  q.keyboard.press('v');expect(q.locator('#dubViewDock')).not_to_be_visible();expect(q.locator('#play')).to_have_attribute('data-running','true')
  q.keyboard.press('v');expect(q.locator('#dubViewDock')).to_be_visible();expect(q.locator('#play')).to_have_attribute('data-running','true')
  q.keyboard.press('Space');expect(q.locator('#play')).not_to_have_attribute('data-running','true')
  print(theme,'marker data kept',before['items'],'viewer preserves playhead and transport',flush=True)
  assert not errors,errors;q.close()
 b.close()

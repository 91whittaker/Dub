"""Space is exclusively Beat Tap while its nonmodal popup is open."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
buf=io.BytesIO()
with wave.open(buf,'wb') as f:
 f.setparams((1,2,48000,0,'NONE',''))
 f.writeframes(array.array('h',(round(5500*math.sin(2*math.pi*440*i/48000)) for i in range(48000*12))).tobytes())
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for theme in ['glass','pearl']:
  q=browser.new_page(viewport={'width':1280,'height':880});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.add_init_script(f"localStorage.setItem('mix-stage-finish','{theme}')")
  url=sys.argv[1].rstrip('/')+'/'
  js=q.request.get(url+'studio-muse-ready.js').text()+'''\nwindow.qaTapSpace=()=>({running,count:beatTaps.length,taps:beatTaps.slice(),offset,origin});'''
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=js,content_type='application/javascript'));q.goto(url,wait_until='domcontentloaded')
  q.locator('#import').set_input_files({'name':'qa.wav','mimeType':'audio/wav','buffer':buf.getvalue()})
  expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import')
  q.locator('#beatTapOpen').evaluate('el=>el.click()');expect(q.locator('#beatTapPanel')).to_be_visible()
  q.keyboard.press('Space');assert q.evaluate('qaTapSpace().count')==1 and not q.evaluate('qaTapSpace().running')
  q.keyboard.press('Escape');expect(q.locator('#beatTapPanel')).not_to_be_visible()
  q.keyboard.press('Space');q.wait_for_function('qaTapSpace().running')
  q.locator('#beatTapOpen').evaluate('el=>el.click()');expect(q.locator('#beatTapPanel')).to_be_visible()
  before=q.evaluate('qaTapSpace().origin')
  for i in range(5):
   if i==2:q.locator('#scroll').focus()
   q.keyboard.press('Shift+Space' if i==3 else 'Space');q.wait_for_timeout(250)
  a=q.evaluate('qaTapSpace()');assert a['running'] and a['origin']==before and a['count']==5 and a['taps'][3]['downbeat'],a
  q.keyboard.down('Space');q.keyboard.down('Space');q.keyboard.up('Space');assert q.evaluate('qaTapSpace().count')==6
  q.locator('#beatTapClose').click();expect(q.locator('#beatTapPanel')).not_to_be_visible()
  q.keyboard.press('Space');q.wait_for_function('!qaTapSpace().running')
  assert not errors,errors
  print(theme,'paused tap, running taps with focus outside popup, Shift tap, no repeat, normal Space restored',flush=True);q.close()
 browser.close()

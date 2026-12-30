from pathlib import Path
import io,wave,struct,math,sys,os
from playwright.sync_api import sync_playwright
url=sys.argv[1].rstrip('/')+'/'
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(b''.join(struct.pack('<h',int(7000*math.sin(i*2*math.pi*997/48000))) for i in range(144000)))
addon="""
window.qaShort=()=>({finish:document.documentElement.dataset.finish,editable:editOK(),running,offset,position:audiblePosition(),active,strip:stripOverride?.id,selection:timelineTrackSelection?[...timelineTrackSelection]:null,tracks:tracks.map(t=>[t.id,t.name]),aux:auxes.map(a=>[a.id,a.name]),menu:!!activeCommand,fly:!!fly,focus:document.activeElement?.id||document.activeElement?.className||document.activeElement?.tagName,dialog:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),viewMode,dock:viewerDock.hidden});
window.qaMany=()=>{timelineTrackSelection=new Set(tracks.map(t=>String(t.id)));paintSelection()};
window.qaOne=()=>chooseRoutingStrip(tracks[0]);
window.qaAt=t=>loc(t);
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for theme,mod in [('glass','Control'),('pearl','Meta')]:
  c=b.new_context(viewport={'width':1280,'height':900});q=c.new_page();err=[];q.on('pageerror',lambda e:err.append(str(e)))
  q.add_init_script(f"localStorage.setItem('mix-stage-finish','{theme}');")
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=q.request.get(url+'studio-muse-ready.js').text()+addon,content_type='application/javascript'))
  q.goto(url);q.wait_for_function('typeof qaShort==="function"')
  q.locator('#import').set_input_files({'name':'QA tone.wav','mimeType':'audio/wav','buffer':wav.getvalue()});q.wait_for_function('document.querySelector(".clip")&&qaShort().editable')
  # new mono track via actual Add Track
  q.locator('#play').focus();print('before t',q.evaluate('qaShort()'),err,flush=True);q.keyboard.press('t');print('after t',q.evaluate('qaShort()'),flush=True);q.locator('[data-track-kind=mono]').click(timeout=3000)
  q.wait_for_function('qaShort().tracks.length>=2')
  q.evaluate('qaOne()');q.locator('#play').focus()
  q.keyboard.press(mod+'+r');q.wait_for_function('document.activeElement.matches(".track input[type=text]")')
  q.keyboard.type(' RQA');q.keyboard.press('Enter')
  assert 'RQA' in q.evaluate('qaShort().tracks[0][1]')
  q.evaluate('qaMany()');q.locator('#play').focus();q.keyboard.press(mod+'+r')
  assert not q.evaluate('document.activeElement.matches(".track input[type=text]")')
  q.evaluate('qaOne();qaAt(1)')
  q.locator('[aria-controls=commands-view]').click()
  # choose snap by actual keyboard focus; Enter cannot rewind transport
  q.locator('#snap').focus();old=q.locator('#snap').get_attribute('aria-pressed');q.keyboard.press('Enter');q.wait_for_function('!qaShort().menu')
  assert q.locator('#snap').get_attribute('aria-pressed')!=old and q.evaluate('qaShort().position')>.95
  q.locator('[aria-controls=commands-view]').click();q.keyboard.press('Escape');assert not q.evaluate('qaShort().menu')
  q.keyboard.press('Space');q.wait_for_function('qaShort().running');q.keyboard.press('Space');q.wait_for_function('!qaShort().running')
  q.keyboard.press('Enter');assert q.evaluate('qaShort().position')<.001
  # add aux on main page
  q.keyboard.press('t');q.locator('[data-track-kind=aux]').click();q.locator('.aux-name-dialog input').fill('QA Aux');q.locator('.aux-name-dialog button[type=submit]').click();q.wait_for_function('qaShort().aux.some(a=>a[1]==="QA Aux")&&qaShort().dialog.length===0')
  assert q.evaluate('qaShort().dock') and not q.locator('#mixerDialog').evaluate('e=>e.open')
  # open real viewer and switch via actual select
  q.locator('#dubViewBtn').click()
  q.locator('#dubDockView').select_option('mixer-console');q.locator('#dubViewDock').focus()
  q.wait_for_function('!qaShort().dock&&qaShort().viewMode==="mixer-console"&&document.querySelectorAll(".console-strip").length>=2')
  q.keyboard.press('2');assert q.evaluate('qaShort().active===qaShort().tracks[1][0]')
  q.keyboard.press(mod+'+r');q.wait_for_function('document.activeElement.matches(".muse-ch-rename")')
  q.keyboard.type('Mixer QA');q.keyboard.press('Enter');assert 'Mixer QA' in q.evaluate('qaShort().tracks[1][1]')
  q.keyboard.press('1');assert q.evaluate('qaShort().active===qaShort().tracks[0][0]')
  q.keyboard.press('Space');q.wait_for_function('qaShort().running');q.keyboard.press('Space');q.wait_for_function('!qaShort().running')
  print(theme,mod,'PASS',q.evaluate('qaShort()'),'errors',err,flush=True)
  c.close()
 b.close()

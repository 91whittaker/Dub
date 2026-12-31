"""Space and Enter remain transport keys with Graphic EQ and channel strip focused."""
import io,wave,math,array,os,sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO();rate=48000
with wave.open(f,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*997*i/rate)) for i in range(rate*12))).tobytes())
hook='''window.qaGraphic=()=>{initFx(tracks[0].fx[0],'graphicEq');syncRouting();draw();choose(tracks[0]);};window.qaGraphicState=()=>({running,params:JSON.stringify(tracks[0].fx[0]),viewport:[visualViewport.width,visualViewport.height,visualViewport.scale],dock:[...document.querySelectorAll('#dubViewDock')].map(e=>[e.clientWidth,e.clientHeight,getComputedStyle(e).outlineStyle]),graph:[...document.querySelectorAll('#viewerStripEffects [data-fx=graphicEq] .fx-display-svg')].map(e=>[e.clientWidth,e.clientHeight,e.getAttribute('viewBox')])});'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for viewport in [{'width':1200,'height':850},{'width':1024,'height':768}]:
  q=b.new_page(viewport=viewport,has_touch=viewport['width']<1100);err=[];q.on('pageerror',lambda e:err.append(str(e)));src=q.request.get(url+'studio-muse-ready.js').text()+'\n'+hook;q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'));q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(url);q.locator('#import').set_input_files({'name':'eq-transport.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import');q.evaluate('qaGraphic()');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip');graph=q.locator('#viewerStripEffects [data-fx=graphicEq] .fx-display-svg');expect(graph).to_be_visible(timeout=15000);slider=q.locator('#viewerStripEffects .fx-graphic-slider').nth(3);expect(slider).to_be_visible();q.wait_for_timeout(500)
  for target in [q.locator('#dubViewDock'),graph,slider]:
   target.evaluate('e=>{if(e.tabIndex<0)e.tabIndex=0;e.focus()}');before=q.evaluate('qaGraphicState()');q.keyboard.press('Space');expect(q.locator('#play')).to_have_attribute('data-running','true',timeout=7000);q.wait_for_timeout(250);after=q.evaluate('qaGraphicState()');assert before['params']==after['params'] and before['viewport']==after['viewport'] and before['graph']==after['graph'] and after['dock'][0][2]=='none',(before,after);q.keyboard.press('Space');expect(q.locator('#play')).not_to_have_attribute('data-running','true');q.keyboard.press('Enter');expect(q.locator('#play')).not_to_have_attribute('data-running','true');print(viewport,target.evaluate('e=>e.tagName'),'stable plot and transport',after['graph'],flush=True)
  assert not err,err;q.close()
 b.close()

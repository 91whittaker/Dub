"""Actual Pro EQ curve and legend share cyan; before dashed and after solid."""
import os,sys,io,wave,array,math
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO();rate=48000
with wave.open(f,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*997*i/rate)) for i in range(rate*12))).tobytes())
hook="window.qaPro=()=>{initFx(tracks[0].fx[0],'peq','pro');tracks[0].fx[0].params.mid=-6;syncRouting();draw();choose(tracks[0]);};window.qaProFloat=()=>openPluginWindow(tracks[0],0);"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl']);q=b.new_page(viewport={'width':1200,'height':850});err=[];q.on('pageerror',lambda e:err.append(str(e)));src=q.request.get(url+'studio-muse-ready.js').text()+'\n'+hook;q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'));q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(url);q.locator('#import').set_input_files({'name':'eq-marker.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import');q.evaluate('qaPro()');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip');q.locator('#play').evaluate('e=>e.click()');expect(q.locator('#play')).to_have_attribute('data-running','true');
 def check(root,theme,context):
  expect(root.locator('.dub-eq-response')).to_be_visible();q.wait_for_timeout(250)
  d=root.evaluate('''e=>{const stroke=getComputedStyle(e.querySelector('.dub-eq-response')).stroke;const key=e.querySelector('.dub-eq-spectrum-key'),v=c=>getComputedStyle(key.querySelector('.'+c),'::before');return {stroke,curve:v('curve').borderTopColor,before:v('before').borderTopColor,after:v('after').borderTopColor,beforeStyle:v('before').borderTopStyle,afterStyle:v('after').borderTopStyle,path:e.querySelector('.dub-eq-response').getAttribute('d').length}}''');assert d['stroke']==d['curve'] and d['beforeStyle']=='dashed' and d['afterStyle']=='solid' and len({d['before'],d['after'],d['curve']})==3 and d['path']>500,d;print(theme,context,d,flush=True)
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme);check(q.locator('#viewerStripEffects [data-fx=peq]'),theme,'embedded');q.evaluate('qaProFloat()');check(q.locator('#pluginWindows [data-fx=peq]'),theme,'floating');q.locator('#pluginWindows .plugin-window').evaluate('e=>e.querySelector("button[aria-label*=Close]")?.click()')
 assert not err,err;b.close()

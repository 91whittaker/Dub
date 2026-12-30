"""Deterministic keyboard events at declared BPM/meter boundaries; not physical tapping."""
from playwright.sync_api import sync_playwright
import os,sys
addon='''\nwindow.qaFastTaps=(meter,bpm)=>{ $('meter').value=meter; $('beatTapOpen').click(); const [,unit]=meter.split('/').map(Number), interval=60000/bpm*4/unit, first=performance.now()+10;const target=$('beatTapPad'); const send=(type,ms)=>{const e=new KeyboardEvent(type,{key:' ',code:'Space',bubbles:true,cancelable:true});Object.defineProperty(e,'timeStamp',{value:ms});target.dispatchEvent(e);}; for(let i=0;i<12;i++){const ms=first+i*interval;send('keydown',ms);send('keyup',ms+2);if(i===1){send('keydown',ms+20);send('keyup',ms+22);}} const out={count:beatTaps.length,bpm:beatTapResult.candidate,canUse:beatTapResult.canUse,running};$('beatTapClose').click();return out;};'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 for theme in ['glass','pearl']:
  q=b.new_page(viewport={'width':1280,'height':880}); errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.add_init_script(f"localStorage.setItem('mix-stage-finish','{theme}')")
  url=sys.argv[1].rstrip('/')+'/'
  q.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) and '/dub-runtime/' not in r.request.url else r.abort())
  js=q.request.get(url+'studio-muse-ready.js').text()+addon
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=js,content_type='application/javascript'))
  q.goto(url,wait_until='domcontentloaded');q.wait_for_function('typeof qaFastTaps==="function"')
  for meter,bpm in [('4/4',120),('6/8',261),('6/8',320),('7/8',300),('7/8',320)]:
   v=q.evaluate('a=>qaFastTaps(...a)',[meter,bpm]);print(theme,meter,bpm,v,flush=True)
   assert v['count']==12 and abs(v['bpm']-bpm)<1e-8 and v['canUse'] and not v['running'],v
  assert not errors,errors
  q.close()
 b.close()

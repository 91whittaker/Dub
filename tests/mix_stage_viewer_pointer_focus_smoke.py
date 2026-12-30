"""Real hosted viewport pointer/keyboard outline checks with desktop/CDP touch."""
import os,sys,array,io,math,wave
from playwright.sync_api import sync_playwright,expect
audio=io.BytesIO()
with wave.open(audio,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(32767*.35*math.sin(2*math.pi*997*i/48000)) for i in range(48000*25))).tobytes())
def check(e):
 return e.evaluate("""e=>{let s=getComputedStyle(e);return {id:e.id,marker:e.getAttribute('data-pointer-focus'),hostMarker:e.getAttribute('data-viewer-pointer-focus'),rootMarker:e.ownerDocument.querySelector('#audioViewer')?.getAttribute('data-pointer-focus'),active:e===e.ownerDocument.activeElement,visible:e.matches(':focus-visible'),outline:s.outlineStyle,color:s.outlineColor,width:s.outlineWidth,tap:s.webkitTapHighlightColor,border:s.borderColor,borderWidth:s.borderWidth}}""")
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for mobile in [False,True]:
  q=b.new_page(viewport={'width':844 if mobile else 1200,'height':390 if mobile else 850},has_touch=mobile,is_mobile=mobile);err=[];q.on('pageerror',lambda e:err.append(str(e)))
  q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'focus-test.wav','mimeType':'audio/wav','buffer':audio.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=12000)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface')
  q.wait_for_function('document.getElementById("dubMixView").contentWindow?.dubMixViewer')
  f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);c=f.locator('#dubViewerCanvas');q.locator('#play').evaluate('e=>e.click()')
  def drag(el):
   rr=el.bounding_box();x=rr['x']+rr['width']*.25;y=rr['y']+rr['height']*.35;dx=min(80,rr['width']*.2)
   if mobile:
    cd=q.context.new_cdp_session(q)
    cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx,'y':y}]})
    return lambda:cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+dx,y,steps=4)
   return lambda:q.mouse.up()
  for theme in ['pearl','glass']:
   q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
   for target in ['depth-surface','scope','orbit']:
    q.locator('#dubDockView').select_option(target)
    el=q.locator('#dubOrbit svg') if target=='orbit' else c
    expect(el).to_be_visible();q.wait_for_timeout(80)
    # Establish genuine keyboard-driven focus first; pointer gesture must not retain that ring.
    q.keyboard.press('Tab');el.focus();q.keyboard.press('ArrowRight');q.wait_for_timeout(60);key=check(el)
    end=drag(el);q.wait_for_timeout(80);d=check(el);outer=check(q.locator('#dubViewDock'));frame=check(q.locator('#dubMixView'));end()
    print('mobile',mobile,theme,target,'keyboard',key,'pointer',d,'outer',outer,'iframe',frame,flush=True)
    if os.getenv('BASELINE')!='1':
     assert d['outline']=='none' and d['tap']=='rgba(0, 0, 0, 0)',d
     assert not (outer['active'] and outer['outline']!='none'),outer
     assert not (frame['active'] and frame['outline']!='none'),frame
     el.focus();el.press('ArrowRight');q.wait_for_timeout(80);after=check(el);print('keyboard restored',after,flush=True);assert after['outline']!='none',(target,after)
    q.screenshot(path=f'/tmp/dub-viewer-focus-{os.getenv("BASELINE","0")}-{mobile}-{theme}-{target}.png')
   # Menu pointer focus: physical native controls remain clickable.
   select=q.locator('#dubDockView');q.keyboard.press('Tab');select.focus()
   if mobile:select.tap()
   else:select.click()
   menu=check(select);print('menu',mobile,theme,menu,flush=True)
   if os.getenv('BASELINE')!='1':assert menu['outline']=='none',menu
   q.keyboard.press('Escape')
  assert not err,err
  q.close()
 b.close()

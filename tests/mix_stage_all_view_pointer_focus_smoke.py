from viewer_family_test_helpers import select_view
"""Verify actual hosted plots, controls and neutral plot borders in both themes."""
import os,sys,array,io,math,wave
from playwright.sync_api import sync_playwright,expect
audio=io.BytesIO()
with wave.open(audio,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(32767*.35*math.sin(2*math.pi*997*i/48000)) for i in range(48000*12))).tobytes())
def stats(e):
 return e.evaluate("""e=>{let s=getComputedStyle(e),r=e.getBoundingClientRect();return {id:e.id,active:e===e.ownerDocument.activeElement,visible:e.matches(':focus-visible'),outline:s.outlineStyle,color:s.outlineColor,tap:s.webkitTapHighlightColor,border:s.borderColor,borderWidth:s.borderWidth,tab:e.getAttribute('tabindex'),rect:[r.x,r.y,r.width,r.height]}}""")
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for mobile in [False,True]:
  q=b.new_page(viewport={'width':844 if mobile else 1200,'height':390 if mobile else 850},has_touch=mobile,is_mobile=mobile);err=[];q.on('pageerror',lambda e:err.append(str(e)))
  q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'focus-tone.wav','mimeType':'audio/wav','buffer':audio.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=12000)
  q.locator('#dubViewBtn').click();sel=q.locator('#dubDockView');sel.select_option('depth-surface');q.wait_for_function('document.getElementById("dubMixView").contentWindow?.dubMixViewer');f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);q.locator('#play').evaluate('e=>e.click()')
  def drag(el):
   rr=el.bounding_box();x=rr['x']+rr['width']*.3;y=rr['y']+rr['height']*.35;dx=min(60,rr['width']*.15)
   if mobile:
    cd=q.context.new_cdp_session(q);cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx,'y':y}]})
    return lambda:cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+dx,y,steps=3)
   return lambda:q.mouse.up()
  for theme in ['pearl','glass']:
   q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
   f.wait_for_function('t=>document.documentElement.dataset.mixFinish===t',arg=theme)
   neutral='rgb(185, 201, 216)' if theme=='pearl' else 'rgb(51, 57, 69)'
   assert sel.locator('option[value=scope-trace]').count()==0, 'retired standalone trace choice returned'
   for view in ['depth-surface','depth','depth-hybrid','depth-waterfall','scope','2d','orbit','listen']:
    select_view(q,view)
    if view=='orbit': els=[q.locator('#dubOrbit svg')];frameBorder=els[0]
    elif view=='listen':
     expect(f.locator('#dubListen')).to_be_visible();els=[f.locator('#'+n) for n in ['dlSpectrum','dlNow','dlPhase','dlWhole','dlStereoMesh']]
     frameBorder=f.locator('#dubListen .dl-panel').first
    else:
     expect(f.locator('#audioViewer')).to_have_attribute('data-fit-hosted','depth' if view in ['depth','depth-hybrid','depth-waterfall'] else view);els=[f.locator('#dubViewerCanvas')];frameBorder=f.locator('.dv-stage')
    expect(frameBorder).to_be_visible();border=stats(frameBorder);assert border['border']==neutral,(theme,view,border)
    for el in els:
     if not el.is_visible():
      print(mobile,theme,view,el.get_attribute('id'),'hidden in hosted layout; not interactive',flush=True);continue
     el.evaluate('e=>e.scrollIntoView({block:"nearest",inline:"nearest"})');q.wait_for_timeout(60)
     t=stats(el);keyboard=t['tab'] is not None
     if keyboard:
      el.focus();el.press('ArrowRight');q.wait_for_timeout(35)
     end=drag(el);q.wait_for_timeout(50);d=stats(el);host=stats(q.locator('#dubViewDock'));iframe=stats(q.locator('#dubMixView'));end()
     assert d['outline']=='none' and d['tap']=='rgba(0, 0, 0, 0)',(mobile,theme,view,d)
     assert not(host['active'] and host['outline']!='none'),host
     assert not(iframe['active'] and iframe['outline']!='none'),iframe
     if keyboard and view!='listen':el.focus();el.press('ArrowRight');q.wait_for_timeout(35);assert stats(el)['outline']!='none',(view,stats(el))
     print(mobile,theme,view,d['id'],'pointer none','border',border['border'],'keyboard available',keyboard,flush=True)
    if view=='listen':
     expect(f.locator('#dlPalette')).to_be_hidden();expect(q.locator('#dubDockListenColor')).to_be_visible()
     q.locator('#dubDockListenColor').select_option('blue')
     for ctl in [f.locator('#dlChannel')]:
      ctl.evaluate('e=>e.scrollIntoView({block:"nearest"})');ctl.focus()
      if mobile:ctl.tap()
      else:ctl.click()
      d=stats(ctl);assert d['outline']=='none' and d['tap']=='rgba(0, 0, 0, 0)',d
      ctl.select_option(index=1)
      print(mobile,theme,'Listening control',d['id'],'pointer none',flush=True)
   q.screenshot(path=f'/tmp/dub-viewer-all-focus-{mobile}-{theme}.png')
  assert not err,err
  q.close()
 b.close()

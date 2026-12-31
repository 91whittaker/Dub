"""Category lamp colors remain distinct from analyzer palettes in actual viewer, rack, mixer."""
import os,sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
hook="""
window.qaCategorySetup=()=>{let t=tracks[0],u=tracks[1];['low','dubcomp','dubdelay','dubpitch','widener'].forEach((name,i)=>initFx(t.fx[i],name));initFx(u.fx[0],'trim');active=t.id;draw();choose(t);};
window.qaCategoryToggle=(i)=>toggleInsert(tracks[0],i);
window.qaCategoryOpen=(i)=>openPluginWindow(tracks[0],i);
"""
expected={'EQ & Filters':'#62def7','Pitch':'#7fa7ff','Dynamics':'#ffb36b','Reverb & Delay':'#8ae6cc','Stereo':'#c9a7ff','Utility':'#b9c7d6'}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl','--autoplay-policy=no-user-gesture-required'])
 for vp in [{'width':1200,'height':850},{'width':844,'height':610}]:
  q=b.new_page(viewport=vp,has_touch=vp['width']<900);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
  q.goto(url);q.evaluate('qaCategorySetup()');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip')
  assert not q.locator('#dubDockColorWrap').is_visible() and not q.locator('#dubDockListenColorWrap').is_visible()
  leds=q.locator('#viewerStripEffects button.fx-led[data-effect-category]')
  expect(leds).to_have_count(5)
  for theme in ['pearl','glass']:
   q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"))}',theme)
   for palette in ['blue','warm','heat','rainbow']:
    q.locator('#masterSpecPalette').select_option(palette,force=True)
    state=leds.evaluate_all("es=>es.map(e=>[e.dataset.effectCategory,getComputedStyle(e).getPropertyValue('--fx-accent').trim()])")
    assert {x:y for x,y in state}=={x:y for x,y in expected.items() if x!='Utility'},(theme,palette,state)
  q.evaluate('qaCategoryToggle(0)');low=leds.locator('xpath=self::*[@data-effect-category="EQ & Filters"]').first
  # Query the same unique category independently after redraw.
  low=q.locator('#viewerStripEffects button.fx-led[data-effect-category="EQ & Filters"]')
  expect(low).to_have_attribute('aria-pressed','true');assert low.evaluate("e=>getComputedStyle(e).getPropertyValue('--fx-accent').trim()")==expected['EQ & Filters']
  q.locator('#dubDockView').select_option('mixer-console')
  state=q.locator('#consoleBank .console-insert [data-effect-category]').evaluate_all("es=>es.map(e=>[e.dataset.effectCategory,getComputedStyle(e).getPropertyValue('--slot-led').trim()])")
  assert {x:y for x,y in state}==expected,state
  q.locator('#dubDockView').select_option('depth-surface');assert q.locator('#dubDockColorWrap').is_visible()
  q.locator('#dubDockView').select_option('listen');assert q.locator('#dubDockListenColorWrap').is_visible()
  assert not errors,errors
  print(vp,'six distinct category colors, two themes, four system palettes; bypass state and selector scope passed',flush=True);q.close()
 b.close()

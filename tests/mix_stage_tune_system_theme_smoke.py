"""Actual standard/Pro Tune faces track system palette without changing pitch controls."""
import os,sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
hook="""
window.qaTuneSetup=()=>{const t=tracks[0];initFx(t.fx[0],'dubpitch');initFx(t.fx[1],'dubpitch','pro');active=t.id;draw();choose(t);};
window.qaTuneOpen=i=>openPluginWindow(tracks[0],i);
window.qaTuneParams=i=>JSON.stringify(tracks[0].fx[i].params);
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for vp in [{'width':1200,'height':850},{'width':844,'height':610}]:
  q=b.new_page(viewport=vp,has_touch=vp['width']<900);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
  q.goto(url);q.evaluate('qaTuneSetup()')
  for i in [0,1]:
   q.evaluate('(i)=>qaTuneOpen(i)',i);card=q.locator('#pluginWindows .fx-hardware[data-fx=dubpitch]:visible').last;expect(card).to_be_visible();target=card.locator('[data-note-role=target] output');expect(target).to_be_visible()
   before=q.evaluate('(i)=>qaTuneParams(i)',i)
   for theme in ['glass','pearl']:
    q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"))}',theme)
    for palette in ['blue','warm','heat','rainbow']:
     q.locator('#masterSpecPalette').select_option(palette,force=True)
     result=target.evaluate("""e=>{const cs=getComputedStyle(e),v=cs.getPropertyValue('--tune-accent').trim(),n=document.createElement('i');n.style.color=v;document.body.append(n);const expected=getComputedStyle(n).color;n.remove();return{color:cs.color,expected}}""")
     assert result['expected']==result['color'],(vp,i,theme,palette,result)
     assert q.evaluate('(i)=>qaTuneParams(i)',i)==before
    rects=card.locator('.fx-knob:visible').evaluate_all('els=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})')
    assert len(rects)==4,(vp,i,rects)
    for j,a in enumerate(rects):
     for b2 in rects[j+1:]:
      assert min(a['x']+a['w'],b2['x']+b2['w'])<=max(a['x'],b2['x']) or min(a['y']+a['h'],b2['y']+b2['h'])<=max(a['y'],b2['y']),(vp,i,theme,rects)
    card.screenshot(path=f'/tmp/dub-tune-themed-{vp["width"]}-{i}-{theme}.png')
   led=q.locator('#pluginWindows button.fx-led[data-effect-category=Pitch]:visible').last
   assert led.evaluate("e=>getComputedStyle(e).getPropertyValue('--fx-accent').trim()")=='#7fa7ff'
  assert not errors,errors
  print(vp,'stock/pro, light/dark, all system palettes verified. Pitch category independent.',flush=True);q.close()
 b.close()

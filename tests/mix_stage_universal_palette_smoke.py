"""Palettes synchronize master, dock and child while plugin is open; no audio parameter changes."""
import os,sys,io,wave,array,math
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(4000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*8))).tobytes())
url=sys.argv[1].rstrip('/')+'/'
hook="""window.qaPaletteSetup=()=>{const t=tracks.find(t=>t.clips.length);initFx(t.fx[0],'low');active=t.id;draw();openPluginWindow(t,0);return t.fx[0].value;};window.qaPaletteValue=()=>tracks.find(t=>t.clips.length).fx[0].value;"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for theme in ['glass','pearl']:
  q=b.new_page(viewport={'width':1280,'height':850});errs=[];q.on('pageerror',lambda e:errs.append(str(e)));q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook));q.goto(url);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme);q.locator('#import').set_input_files({'name':'tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
  before=q.evaluate('qaPaletteSetup()')
  master=q.locator('#masterSpecPalette');card=q.locator('#pluginWindows .fx-hardware[data-fx=low]').first
  for v in ['blue','warm','heat','rainbow']:
   master.select_option(v,force=True);expect(q.locator('html')).to_have_attribute('data-universal-palette',v)
   assert q.locator('#dubDockColor').input_value()==v and q.locator('#dubDockListenColor').input_value()==v
   root=q.locator('html').evaluate("e=>getComputedStyle(e).getPropertyValue('--dub-plugin-primary').trim()")
   assert card.evaluate("e=>getComputedStyle(e).getPropertyValue('--fx-accent').trim()")==root
   assert q.evaluate('qaPaletteValue()')==before
  q.locator('#dubViewBtn').evaluate('e=>e.click()');q.locator('#dubDockView').select_option('depth-surface');fr=q.frame_locator('#dubMixView')
  for v in ['warm','heat','blue','rainbow']:
   q.locator('#dubDockColor').select_option(v);expect(master).to_have_value(v);expect(fr.locator('#dub3DColors')).to_have_value(v);expect(fr.locator('#dlPalette')).to_have_value(v)
   q.locator('#dubDockView').select_option('listen');expect(q.locator('#dubDockListenColor')).to_have_value(v);q.locator('#dubDockView').select_option('depth-surface')
  q.locator('#dubDockView').select_option('listen')
  for v in ['blue','warm','heat','rainbow']:
   q.locator('#dubDockListenColor').select_option(v);expect(master).to_have_value(v);expect(fr.locator('#dub3DColors')).to_have_value(v);expect(fr.locator('#dlPalette')).to_have_value(v)
  assert not errs,errs
  print(theme,'four master/3D/listening/plugin palette modes linked; cutoff unchanged',flush=True);q.close()
 b.close()

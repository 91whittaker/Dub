"""Actual outer Listening palette is the single visible control, persists."""
import os,sys,io,array,math,wave,json
from playwright.sync_api import sync_playwright,expect
w=io.BytesIO()
with wave.open(w,'wb') as f:
 f.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*6):a.extend((int(12000*math.sin(i*2*math.pi*700/48000)),int(6000*math.cos(i*2*math.pi*700/48000))))
 f.writeframes(a.tobytes())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1240,'height':860});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'synthetic-colors.wav','mimeType':'audio/wav','buffer':w.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#dubViewBtn').click();selector=q.locator('#dubDockView');outer=q.locator('#dubDockListenColor');f=q.frame_locator('#dubMixView')
 selector.select_option('listen');expect(f.locator('#audioViewer')).to_have_attribute('data-fit-hosted','listen')
 expect(outer).to_be_visible();expect(q.locator('#dubDockColor')).to_be_hidden();expect(f.locator('#dlPalette')).to_be_hidden()
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme)
  for palette in ['warm','blue','heat','rainbow']:
   outer.select_option(palette);expect(f.locator('#dlPalette')).to_have_value(palette)
   f.locator('#dlChannel').select_option('stereo');expect(outer).to_have_value(palette)
   f.locator('#dlChannel').select_option('sum');expect(outer).to_have_value(palette)
  for w,h in [(1240,860),(844,390),(390,844)]:
   q.set_viewport_size({'width':w,'height':h});q.wait_for_timeout(100)
   r=outer.bounding_box();assert r and r['width']>38 and r['x']>=0 and r['x']+r['width']<=w+1
   print(theme,w,h,r,flush=True)
 selector.select_option('depth-surface');expect(q.locator('#dubDockColor')).to_be_visible();expect(outer).to_be_hidden()
 q.locator('#dubDockColor').select_option('heat')
 selector.select_option('listen');expect(outer).to_have_value('rainbow');expect(f.locator('#dlPalette')).to_have_value('rainbow')
 assert q.evaluate("localStorage.getItem('dubListenPalette')")=='rainbow'
 selector.select_option('depth-surface');expect(q.locator('#dubDockColor')).to_have_value('heat')
 print('Listening retains independent selected palette across modes and both themes; one visible selector, shared storage',flush=True)
 assert not errors,errors
 b.close()

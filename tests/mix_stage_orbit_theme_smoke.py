"""Actual hosted Orbit mixer theme and measured audio/control behavior."""
import os,sys,array,io,math,wave
from playwright.sync_api import sync_playwright,expect
def tone(hz):
 f=io.BytesIO()
 with wave.open(f,'wb') as w:
  w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(32767*.35*math.sin(2*math.pi*hz*i/48000)) for i in range(48000*55))).tobytes())
 return f.getvalue()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1200,'height':850},has_touch=True);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 if os.getenv('BASELINE')=='1':
  from pathlib import Path
  for n in ['orbit-camera.css','dub-orbit-build378.js']:
   q.route('**/'+n+'*',lambda r,n=n:r.fulfill(body=Path('/tmp/dub-orbit-theme-base/'+n).read_text(),content_type='text/css' if n.endswith('.css') else 'text/javascript'))
 q.goto(sys.argv[1]);q.locator('#import').set_input_files([{'name':'orbit-low.wav','mimeType':'audio/wav','buffer':tone(97)},{'name':'orbit-high.wav','mimeType':'audio/wav','buffer':tone(997)}]);expect(q.locator('#tracks .clip')).to_have_count(2,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=12000)
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('orbit');panel=q.locator('#dubOrbit');svg=panel.locator('svg');expect(panel).to_be_visible();expect(q.locator('#dubOrbitStyleWrap')).to_be_visible();assert panel.locator('[data-orbit-look]').count()==0;assert panel.get_by_role('combobox',name='Orbit track').count()==1;q.wait_for_function('document.querySelectorAll("#dubOrbit svg .node").length>=2')
 # Give separate, representative pan/depth locations so actual track colors are visible.
 picker=panel.get_by_role('combobox',name='Orbit track');options=picker.locator('option').all_text_contents()
 pick=panel.get_by_role('slider',name='Pan');pick.press('Home');pick.press('ArrowRight')
 picker.select_option(index=len(options)-1);pick.press('End')
 # Actual audio energy and UI response.
 q.locator('#play').evaluate('e=>e.click()')
 q.wait_for_function('Number(document.querySelector("#dubOrbit .orbit-master-image")?.dataset.energy)>0.02',timeout=15000)
 def state():
  return panel.evaluate("""e=>{let s=e.querySelector('svg'),c=getComputedStyle(s),node=[...s.querySelectorAll('.node')].map(a=>[a.dataset.track,a.getAttribute('cx'),a.getAttribute('cy'),a.getAttribute('fill')]),tracks=[...s.querySelectorAll('[id^="planet-"]')].filter(a=>a.id!=='planet-rim').map(a=>[a.id,a.querySelector('stop[offset="0.36"]')?.getAttribute('stop-color'),a.querySelector('stop[offset="0.36"]')?getComputedStyle(a.querySelector('stop[offset="0.36"]')).stopColor:null]),axis=[...s.querySelectorAll('text[data-orbit-axis]')].map(a=>[a.dataset.orbitAxis,getComputedStyle(a).fill]),r=s.getBoundingClientRect();return {filter:getComputedStyle(e).filter,bg:c.backgroundImage,ink:c.fill,edge:c.borderColor,plot:[r.x,r.y,r.width,r.height],node,tracks,axis,energy:s.querySelector('.orbit-master-image')?.dataset.energy,overflow:e.scrollWidth-e.clientWidth,look:e.dataset.look,level:[...s.querySelectorAll('.orbit-cloud')].map(a=>+a.dataset.level)};}""")
 for width,height in [(1200,850),(390,844),(844,390)]:
  q.set_viewport_size({'width':width,'height':height})
  for theme in ['pearl','glass']:
   q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme);q.wait_for_timeout(160)
   d=state();print(width,theme,'orbit',d,flush=True)
   if os.getenv('BASELINE')!='1':
    assert d['filter']=='none' and d['bg']!='none' and d['overflow']<=1 and len(set(x[2] for x in d['tracks']))>=2,d
    assert d['ink']==('rgb(23, 45, 75)' if theme=='pearl' else 'rgb(237, 242, 248)'),d
    assert len(set(x[1] for x in d['axis']))>=3,d
   q.screenshot(path=f'/tmp/dub-orbit-{os.getenv("BASELINE","0")}-{width}-{theme}.png')
   # No physical output changes: verify actual selected track control, position and camera.
   v=pick.get_attribute('aria-valuenow');pick.press('ArrowLeft');expect(pick).not_to_have_attribute('aria-valuenow',v)
   moved=state();assert moved['node']!=d['node'],(moved,d)
   svg.focus();svg.press('ArrowRight')
   try:q.wait_for_function('old=>JSON.stringify([...document.querySelectorAll("#dubOrbit .node")].map(a=>[a.dataset.track,a.getAttribute("cx"),a.getAttribute("cy"),a.getAttribute("fill")]))!==JSON.stringify(old)',arg=moved['node'],timeout=1500)
   except Exception:
    rr=svg.bounding_box();q.mouse.move(rr['x']+rr['width']*.5,rr['y']+rr['height']*.1);q.mouse.down();q.mouse.move(rr['x']+rr['width']*.64,rr['y']+rr['height']*.1,steps=8);q.mouse.up();q.wait_for_timeout(100)
   rotated=state();assert rotated['node']!=moved['node'],(moved,rotated)
   pt=svg.evaluate('''s=>{const r=s.getBoundingClientRect();for(const y of [.1,.17,.25,.35])for(const x of [.15,.3,.5,.7,.85]){const px=r.left+x*r.width,py=r.top+y*r.height,e=document.elementFromPoint(px,py);if(e&&s.contains(e)&&!e.closest('.node,.axis,.cloud-pick,[data-track]'))return [px,py]}return null}''');assert pt, 'no blank Orbit tap target'
   gain=pick.get_attribute('aria-valuenow');q.touchscreen.tap(*pt) if width<1000 else q.mouse.click(*pt)
   q.wait_for_function('old=>JSON.stringify([...document.querySelectorAll("#dubOrbit .node")].map(a=>[a.dataset.track,a.getAttribute("cx"),a.getAttribute("cy"),a.getAttribute("fill")]))===JSON.stringify(old)',arg=moved['node'],timeout=3000)
   assert pick.get_attribute('aria-valuenow')==gain;print(width,theme,'blank tap restores exact front, pan unchanged',flush=True)
   q.locator('[data-orbit-look]').select_option('clouds');q.wait_for_timeout(250);cl=state()
   assert cl['look']=='clouds' and len(cl['level'])>=2,cl
   stats=panel.evaluate('e=>({blend:getComputedStyle(e.querySelector(".orbit-cloud")).mixBlendMode,colors:[...e.querySelectorAll("[id^=orbit-cloud-] stop:first-child")].map(x=>[x.getAttribute("stop-color"),getComputedStyle(x).stopColor]),opacity:[...e.querySelectorAll(".orbit-cloud")].map(x=>x.getAttribute("opacity"))})')
   assert len(set(c[1] for c in stats['colors']))>=2 and stats['blend']==('multiply' if theme=='pearl' else 'screen'),stats
   print(width,theme,'clouds',cl['level'],stats,flush=True)
   if width==1200:q.screenshot(path=f'/tmp/dub-orbit-{os.getenv("BASELINE","0")}-clouds-{theme}.png')
   q.locator('[data-orbit-look]').select_option('orbit')
   # Mute toggles selected track state, then restore.
   m=panel.locator('[data-orbit-mute]');old=m.get_attribute('aria-pressed');m.click();expect(m).not_to_have_attribute('aria-pressed',old);m.click();expect(m).to_have_attribute('aria-pressed',old)
 assert not errors,errors
 b.close()

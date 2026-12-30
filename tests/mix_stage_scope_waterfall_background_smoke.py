"""Actual hosted Surface, Wireframe and Scope Waterfall uncovered backdrop pixels."""
import os,sys,array,io,math,wave
from PIL import Image
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(12000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*45))).tobytes())
hook="""window.qaScope=()=>{const row=scopeRows.at(-1);return {rows:scopeRows.length,peak:row?.v.reduce((a,v)=>Math.max(a,Math.abs(v)),0),trace:scopeTraceOnly,checksum:row?.v.reduce((a,v,i)=>a+v*Math.sin(i),0),corner:Array.from(canvas.getContext('2d').getImageData(1,1,1,1).data)}};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-webgl'])
 q=b.new_page(viewport={'width':1200,'height':850});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();source=__import__('pathlib').Path('/tmp/dub-scope-bg-base.html').read_text() if os.getenv('BASELINE')=='1' else resp.text();r.fulfill(response=resp,body=source.replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
 q.locator('#dubViewBtn').click();sel=q.locator('#dubDockView');sel.select_option('depth-surface');iframe=q.frame_locator('#dubMixView')
 expect(iframe.locator('#audioViewer')).to_have_attribute('data-fit-hosted','depth-surface');frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u)
 stage=iframe.locator('.dv-stage')
 samples=[(.05,.05),(.15,.05),(.5,.05),(.85,.05),(.95,.05),(.05,.2),(.95,.2)]
 results={}
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  frame.wait_for_function('t=>document.documentElement.dataset.mixFinish===t',arg=theme)
  for mode in ['depth-surface','depth','scope']:
   sel.select_option(mode);expect(iframe.locator('#audioViewer')).to_have_attribute('data-fit-hosted',mode)
   q.wait_for_timeout(200)
   bg=stage.evaluate('e=>{let s=getComputedStyle(e),r=e.getBoundingClientRect();return {image:s.backgroundImage,color:s.backgroundColor,rect:[r.x,r.y,r.width,r.height],border:s.borderColor}}')
   rr=stage.bounding_box();im=Image.open(io.BytesIO(q.screenshot())).convert('RGB');px=[im.getpixel((int(rr['x']+x*rr['width']),int(rr['y']+y*rr['height']))) for x,y in samples];results[theme,mode]=(bg,px)
   print(theme,mode,bg,'background pixel samples',px,flush=True)
   if mode=='scope':print('scope transparent canvas',frame.evaluate('qaScope()'),flush=True)
   q.screenshot(path=f'/tmp/dub-scope-bg-{os.getenv("BASELINE","0")}-{theme}-{mode}.png')
  surface,p1=results[theme,'depth-surface'];wire,p2=results[theme,'depth'];scope,p3=results[theme,'scope']
  print(theme,'pixel max differences',max(abs(a-b) for c,d in zip(p1,p2) for a,b in zip(c,d)),max(abs(a-b) for c,d in zip(p1,p3) for a,b in zip(c,d)),flush=True)
  if os.getenv('BASELINE')!='1':
   assert surface['image']==wire['image']==scope['image'] and surface['color']==wire['color']==scope['color']
   # Some grid/axis data can land on one of the candidate locations.
   # Require at least 5 empty locations match within raster rounding.
   assert sum(max(abs(a-b) for a,b in zip(c,d))<=2 for c,d in zip(p1,p3))>=5,(p1,p3)
 assert not errors,errors
 b.close()

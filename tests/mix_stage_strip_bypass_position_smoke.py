"""All plugin bypass lamps use original shared top-right chassis pattern."""
import os,sys
from playwright.sync_api import sync_playwright
base=sys.argv[1].rstrip('/')+'/'
hook="""window.qaFXKeys=()=>Object.keys(INSERTS);window.qaFX=(keys)=>{let t=tracks[0];t.fx.forEach((f,i)=>initFx(f,keys[i]||'none'));active=t.id;draw();choose(t);};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for width,height in [(844,390),(1200,850),(700,600)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<900);err=[];q.on('pageerror',lambda e:err.append(str(e)))
  q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(base+'studio-muse-ready.js').text()+hook))
  q.goto(base);keys=q.evaluate('qaFXKeys()')
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip')
  for theme in ['glass','pearl']:
   q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"))}',theme)
   for i in range(0,len(keys),5):
    q.evaluate('qaFX',keys[i:i+5])
    data=q.locator('#viewerStripEffects .fx-led').evaluate_all("""xs=>xs.map(e=>{const c=e.closest('.strip-insert-chassis'),a=e.getBoundingClientRect(),z=c?.getBoundingClientRect();return [e.getAttribute('aria-label'),getComputedStyle(e).position,Math.round(a.y-z.y),Math.round(z.right-a.right),Math.round(a.height),e.dataset.effectCategory]})""")
    assert len(data)==len(keys[i:i+5]),data
    for name,pos,top,right,size,category in data:
     assert pos=='absolute' and 7<=top<=12 and 19<=right<=29 and 18<=size<=25 and category,(width,height,theme,name,pos,top,right,size,category)
   print(width,height,theme,len(keys),'all top-right bypass positions pass',flush=True)
  assert not err,err
  q.close()
 b.close()

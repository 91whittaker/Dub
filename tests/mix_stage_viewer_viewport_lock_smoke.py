from viewer_family_test_helpers import select_view
"""The expanded viewer owns its viewport; ordinary workspace restored on close."""
import os,sys
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for width,height in [(1200,850),(1024,768),(390,844),(844,390)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<1100);q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(sys.argv[1]);q.locator('#dubViewBtn').click();dock=q.locator('#dubViewDock');sel=q.locator('#dubDockView')
  for mode in ['2d','depth-surface','depth-waterfall','scope','listen','loudness','mixer-console','channel-strip','orbit']:
   select_view(q,mode)
   if mode not in ['mixer-console','channel-strip','orbit']:
    expect(q.frame_locator('#dubMixView').locator('#audioViewer')).to_have_attribute('data-fit-hosted','depth' if mode=='depth-waterfall' else mode,timeout=15000)
   # Try actual wheel motion in the header, then a programmatic document scroll.
   h=dock.locator('.dub-dock-head').bounding_box();q.mouse.move(h['x']+5,h['y']+5);q.mouse.wheel(0,700);q.mouse.wheel(0,-700)
   d=q.evaluate("""()=>{window.scrollTo(0,500);const el=document.querySelector('#dubViewDock'),r=el.getBoundingClientRect(),f=document.querySelector('#dubMixView');let child=null;if(!f.hidden&&f.contentDocument?.querySelector('#audioViewer')){f.contentWindow.scrollTo(0,500);const c=f.contentDocument.querySelector('#audioViewer'),cr=c.getBoundingClientRect();child={scroll:f.contentWindow.scrollY,root:f.contentDocument.documentElement.scrollHeight,view:f.contentDocument.documentElement.clientHeight,bottom:cr.bottom,client:c.clientHeight,content:c.scrollHeight};}return {scroll:window.scrollY,locked:document.documentElement.hasAttribute('data-dub-viewer-lock'),bottom:r.bottom,h:window.innerHeight,client:el.clientHeight,content:el.scrollHeight,child};}""")
   assert d['locked'] and d['scroll']==0 and abs(d['bottom']-d['h'])<=1 and d['content']<=d['client']+1,(mode,d)
   if mode not in ['mixer-console','channel-strip','orbit']:
    c=d['child'];assert c and c['scroll']==0 and c['root']<=c['view']+1 and c['bottom']<=c['view']+1 and c['content']<=c['client']+1,(mode,d)
   print(width,height,mode,d,flush=True)
  q.locator('#dubViewClose').click();assert not q.evaluate("document.documentElement.hasAttribute('data-dub-viewer-lock')");q.close()
 b.close()

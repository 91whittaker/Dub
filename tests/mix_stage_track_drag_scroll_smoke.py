"""Track reorder keeps the viewport and rejects a generated double click."""
import os,sys
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 q=b.new_page(viewport={'width':990,'height':680})
 q.route('**/dub-runtime/**',lambda r:r.abort())
 q.goto(sys.argv[1])
 for i in range(12):
  q.locator('#add').evaluate('e=>e.click()')
  q.locator('[data-track-kind=mono]').click()
 q.locator('#scroll').evaluate('e=>e.scrollTop=400')
 before=q.locator('#scroll').evaluate('e=>e.scrollTop')
 assert before>100,before
 rows=q.locator('#tracks .row')
 visible=rows.evaluate_all('es=>es.map((e,i)=>({i,id:e.dataset.timelineStrip,y:e.getBoundingClientRect().top,h:e.getBoundingClientRect().height})).filter(e=>e.y>120&&e.y+e.h<530)')
 assert len(visible)>=2,visible
 a,brow=visible[-2],visible[-1]
 box=rows.nth(a['i']).locator('.track-name-label').bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
 print('hit',q.evaluate('([x,y])=>document.elementFromPoint(x,y)?.outerHTML.slice(0,200)',[x,y]),x,y,flush=True)
 q.mouse.move(x,y);q.mouse.down();q.mouse.move(x,brow['y']+brow['h']*.78,steps=10);q.mouse.up()
 print('reorder status',rows.evaluate_all('es=>es.map(e=>e.dataset.timelineStrip)'),a,brow,flush=True)
 q.locator(f'[data-timeline-strip="{a["id"]}"] .track-name-label').dispatch_event('dblclick')
 assert not q.locator(f'[data-timeline-strip="{a["id"]}"] input[aria-label^="Track name:"]').is_visible()
 after=q.locator('#scroll').evaluate('e=>e.scrollTop')
 assert after>100 and abs(after-before)<=90,(before,after)
 assert rows.nth(brow['i']).get_attribute('data-timeline-strip')==a['id']
 print('scroll before',before,'after',after,'row reordered',a['id'],flush=True)
 b.close()

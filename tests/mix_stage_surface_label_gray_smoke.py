"""Verify actual Canvas time/frequency labels are gray medium-weight, no outline."""
import os,sys
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/')+'/'
hook="""window.qaLabelCalls=[];const fill=CanvasRenderingContext2D.prototype.fillText,stroke=CanvasRenderingContext2D.prototype.strokeText;
CanvasRenderingContext2D.prototype.fillText=function(t,...a){if(/^(Now|-?[0-9.]+(?:s|k| Hz)?|≥[0-9.]+ Hz)$/.test(String(t)))window.qaLabelCalls.push({t:String(t),font:this.font,ink:this.fillStyle,type:'fill'});return fill.call(this,t,...a)};
CanvasRenderingContext2D.prototype.strokeText=function(t,...a){if(/^(Now|-?[0-9.]+(?:s|k| Hz)?|≥[0-9.]+ Hz)$/.test(String(t)))window.qaLabelCalls.push({t:String(t),font:this.font,ink:this.strokeStyle,type:'stroke'});return stroke.call(this,t,...a)};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for theme,ink in [('glass','#a9b6c5'),('pearl','#64748b')]:
  q=b.new_page(viewport={'width':844,'height':610},has_touch=True);q.route('**/dub-runtime/**',lambda r:r.abort())
  def route(r):
   rr=r.fetch();r.fulfill(response=rr,body=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',route);q.goto(base);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"))}',theme)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface')
  expect(q.frame_locator('#dubMixView').locator('#dubViewerCanvas')).to_be_visible(timeout=20000)
  f=q.frame(url=lambda u:'dub-viewer/embed.html' in u)
  f.wait_for_function('window.qaLabelCalls && qaLabelCalls.some(x=>x.t==="Now")')
  a=f.evaluate('qaLabelCalls.filter(x=>x.t==="Now" || /k$/.test(x.t))')
  matches=[x for x in a if x['ink']==ink and x['font'].startswith('500 ')]
  print(theme,'labels',matches[:8],flush=True)
  assert any(x['t']=='Now' for x in matches) and any(x['t'].endswith('k') for x in matches),a
  assert not any(x['type']=='stroke' and x['t']=='Now' for x in a),a
  q.close()
 b.close()

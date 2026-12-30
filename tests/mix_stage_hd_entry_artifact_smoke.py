"""Observe first real HD paints when switching from actual 3D/listening data."""
import os,sys,io,wave,numpy as np,json
from playwright.sync_api import sync_playwright,expect
rate=48000;t=np.arange(rate*14)/rate;a=(.9*np.sin(2*np.pi*997*t)*32767).astype('<i2');buf=io.BytesIO()
with wave.open(buf,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(a.tobytes())
hook="""window.qaEntry=[];window.qaEntryReset=()=>qaEntry.length=0;
window.qaState=()=>({history:history.length,native:history.filter(f=>f.nativeFlat?.length).length,t:viewerTime(),mode:stageModePrefix(),running:viewerRunning()});
window.qaEntryPaint=(frames,native,p)=>{if(qaEntry.length>=8)return;const d=c.getImageData(0,0,c.canvas.width,c.canvas.height).data,W=c.canvas.width,H=c.canvas.height;let n=0,chromatic=0,x0=W,x1=-1,y0=H,y1=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,r=d[i],g=d[i+1],b=d[i+2],a=d[i+3];if(a>180&&Math.max(r,g,b)-Math.min(r,g,b)>80)chromatic++;if(a>180&&r>80&&r>1.9*g&&r>1.9*b){n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}qaEntry.push({native,rows:frames.length,rowsNative:frames.filter(f=>f.nativeFlat?.length).length,chromatic,n,x0,x1,y0,y1});};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for theme in ['pearl','glass']:
  q=b.new_page(viewport={'width':1200,'height':850})
  def route(r):
   rr=r.fetch();txt=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1)
   txt=txt.replace('    if(b){\n      const x=X(b[2])','    if(window.qaEntryPaint)qaEntryPaint(frames,native,p);\n    if(b){\n      const x=X(b[2])',1)
   r.fulfill(response=rr,body=txt)
  q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme)
  q.locator('#import').set_input_files({'name':'real-test-tone.wav','mimeType':'audio/wav','buffer':buf.getvalue()});expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface')
  q.locator('#dubDockColor').select_option('rainbow');expect(q.frame_locator('#dubMixView').locator('#dubViewerCanvas')).to_be_visible(timeout=20000);f=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_timeout(1500)
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_timeout(1200)
  for view in ['depth-surface','depth-waterfall','listen']:
   q.locator('#dubDockView').select_option(view);q.wait_for_timeout(1800)
   print(theme,view,'source',f.evaluate('qaState()'),flush=True)
   f.evaluate('qaEntryReset()')
   q.locator('#dubDockView').select_option('2d');f.wait_for_function('qaEntry.some(x=>x.native)',timeout=12000);q.wait_for_timeout(300)
   a=f.evaluate('qaEntry');assert all(x['n']==0 and x['chromatic']==0 for x in a if not x['native']),a;assert any(x['native'] for x in a),a;print(theme,view,'entry paints',a[:10],flush=True)
   if a:q.screenshot(path=f'/tmp/dub-hd-entry-final-{theme}-{view}.png')
  # Live mode changes must also keep coarse fallback out, not just paused entry.
  q.locator('#play').evaluate('e=>e.click()');q.locator('#dubDockView').select_option('depth-waterfall');q.wait_for_timeout(600)
  f.evaluate('qaEntryReset()');q.locator('#dubDockView').select_option('2d');f.wait_for_function('qaEntry.some(x=>x.native)',timeout=12000)
  a=f.evaluate('qaEntry');assert all(x['n']==0 and x['chromatic']==0 for x in a if not x['native']),a
  print(theme,'RUNNING Waterfall entry',a[:8],flush=True)
  q.close()
 b.close()

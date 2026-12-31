from viewer_family_test_helpers import select_view
"""Header geometry remains stable, and double-tap master meters opens Listening without transport edits."""
import os,sys,io,wave,array,math
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*30))).tobytes())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-webgl'])
 for width,height,touch in [(1200,850,False),(844,390,True),(390,844,True)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=touch,is_mobile=touch,reduced_motion='no-preference');q.add_init_script("window.qaBloom=[];const a=Element.prototype.animate;Element.prototype.animate=function(k,o){if(this.id==='dubViewDock'||this.id==='dubListen')qaBloom.push({id:this.id,k,o});return a.call(this,k,o)}");err=[];q.on('pageerror',lambda e:err.append(str(e)));q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'header-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000);q.locator('#play').click();expect(q.locator('#play')).to_have_attribute('data-running','true')
  def double(el):
   if not touch:el.dblclick();return
   r=el.bounding_box();assert r;pt=(r['x']+r['width']/2,r['y']+r['height']/2);q.touchscreen.tap(*pt);q.wait_for_timeout(75);q.touchscreen.tap(*pt)
  double(q.locator('.glass-transport .master'));sel=q.locator('#dubDockView');expect(sel).to_have_value('listen');fr=q.frame_locator('#dubMixView');expect(fr.locator('#dubListen')).to_be_visible();q.wait_for_function("qaBloom.some(a=>a.id==='dubViewDock'&&a.k[0].transform.startsWith('scale(')&&a.k[1].transform==='scale(1)')");q.wait_for_timeout(350)
  view_rect=sel.bounding_box();close_rect=q.locator('#dubViewClose').bounding_box();color_rect=q.locator('#dubDockListenColor').bounding_box()
  for mode in ['depth-waterfall','depth-surface','scope','2d','loudness','listen']:
   select_view(q,mode);q.wait_for_timeout(100);r=sel.bounding_box();close=q.locator('#dubViewClose').bounding_box();color=q.locator('#dubDockListenColor' if mode=='listen' else '#dubDockColor').bounding_box();assert all(abs(r[k]-view_rect[k])<1 and abs(close[k]-close_rect[k])<1 and abs(color[k]-color_rect[k])<1 for k in ['x','y','width','height']),(width,mode,r,view_rect,close,close_rect,color,color_rect)
  sel.select_option('depth-surface');expect(fr.locator('.dv-meter-pair')).to_be_visible();double(fr.locator('#dubSamplePeakRail'));expect(sel).to_have_value('listen');expect(fr.locator('#dubListen')).to_be_visible();frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);frame.wait_for_function("qaBloom.some(a=>a.id==='dubListen'&&a.k[1].transform==='scale(1)')");expect(q.locator('#play')).to_have_attribute('data-running','true');print(width,'fixed slots, transport meter and viewer meter open Listening while playing',flush=True);assert not err,err;q.close()
 b.close()

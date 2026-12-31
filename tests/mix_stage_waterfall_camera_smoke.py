"""Hosted Waterfall styles share free camera drag/pan/pinch and retain transport."""
import os,sys,io,wave,array,math
from playwright.sync_api import sync_playwright,expect
from viewer_family_test_helpers import select_view
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO();rate=48000
with wave.open(f,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*997*i/rate)) for i in range(rate*25))).tobytes())
hook="window.qaWF=()=>({yaw:depthYaw,scale:depthScale,x:depthX,y:depthY,mode:wireStyle.value,rows:history.length,running:viewerRunning(),points:depthPoints.size,touch:getComputedStyle(canvas).touchAction,viewY:window.scrollY});"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for mobile in [False,True]:
  q=b.new_page(viewport={'width':844,'height':610} if mobile else {'width':1200,'height':850},has_touch=mobile,is_mobile=mobile);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();'))
  q.route('**/dub-viewer/embed.html*',route);q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(url);q.locator('#import').set_input_files({'name':'camera-test.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import');q.locator('#dubViewBtn').click();select_view(q,'depth');fr=q.frame_locator('#dubMixView');canvas=fr.locator('#dubViewerCanvas');frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);q.locator('#play').evaluate('e=>e.click()');frame.wait_for_function('qaWF().running&&qaWF().rows>5');
  for mode in ['depth','depth-hybrid','depth-waterfall']:
   fr.locator('#dubWireStyle').select_option(mode);q.wait_for_timeout(200);r=canvas.bounding_box();x=r['x']+r['width']*.35;y=r['y']+r['height']*.35;before=frame.evaluate('qaWF()');assert before['touch']=='none',before
   if mobile:
    c=q.context.new_cdp_session(q);pt=lambda dx,dy:[{'x':x+dx,'y':y+dy,'id':1}];c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':pt(0,0)});c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':pt(75,0)});c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   else:q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+75,y,steps=6);q.mouse.up()
   frame.wait_for_function('a=>Math.abs(qaWF().yaw-a)>0.02',arg=before['yaw']);rot=frame.evaluate('qaWF()');assert rot['running'] and rot['rows']>0
   if mobile:
    span=60;two=lambda d:[{'x':x-d,'y':y,'id':1},{'x':x+span+d,'y':y,'id':2}];c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':two(0)});c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':two(17)});c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   else:q.mouse.move(x,y);q.keyboard.down('Shift');q.mouse.wheel(0,-90);q.keyboard.up('Shift')
   frame.wait_for_function('a=>qaWF().scale>a+.05',arg=rot['scale']);zoom=frame.evaluate('qaWF()');assert zoom['viewY']==0 and q.evaluate('scrollY')==0,zoom
   if mobile:q.touchscreen.tap(x,y)
   else:q.mouse.click(x,y)
   frame.wait_for_function('qaWF().yaw===0&&qaWF().scale===1&&qaWF().points===0');assert frame.evaluate('qaWF().running');print('touch' if mobile else 'mouse',mode,'rotate',rot['yaw'],'zoom',zoom['scale'],'reset verified',flush=True)
  assert not errors,errors;q.close()
 b.close()

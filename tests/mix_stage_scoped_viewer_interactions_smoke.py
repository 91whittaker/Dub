"""Actual native touch: Scope diagonal rotate, flat Surface vertical scrub and original label styling."""
import io,wave,array,math,os,sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
buf=io.BytesIO();rate=48000
with wave.open(buf,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''))
 w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*(317 if i<rate*12 else 1097)*i/rate)) for i in range(rate*26))).tobytes())
hook="""window.qaScopeSurface=()=>({yaw:depthYaw,x:depthX,y:depthY,scale:depthScale,t:viewerTime(),flat:useColorSurface,front:history.at(-1)?.t??null,scopeRow:scopeRows.at(-1)?.t??null,scrub:stageState().scrubbing,swipe:flatSwipe,touch:getComputedStyle(canvas).touchAction});
window.qaLabel=()=>{let g=document.createElement('canvas').getContext('2d'),stroked=0,filled=0;g.strokeText=()=>stroked++;g.fillText=()=>filled++;g.fillStyle=wireframeLabelInk();viewerPlotLabel(g,'100',10,10);return {stroked,filled};};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 q=b.new_page(viewport={'width':844,'height':610},has_touch=True,is_mobile=True,device_scale_factor=1)
 errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(url)
 q.locator('#import').set_input_files({'name':'synthetic-scrub.wav','mimeType':'audio/wav','buffer':buf.getvalue()})
 expect(q.locator('#tracks .clip')).to_have_count(1);q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('scope')
 iframe=q.frame_locator('#dubMixView');canvas=iframe.locator('#dubViewerCanvas');expect(canvas).to_be_visible()
 f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);q.locator('#play').evaluate('e=>e.click()');f.wait_for_function('qaScopeSurface().scopeRow>0')
 cdp=q.context.new_cdp_session(q);r=canvas.bounding_box();x=r['x']+r['width']*.36;y=r['y']+r['height']*.32
 before=f.evaluate('qaScopeSurface()');pt=lambda dx,dy:[{'x':x+dx,'y':y+dy,'id':1}]
 cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':pt(0,0)})
 for k in range(1,8):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':pt(k*6,k*12)})
 cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 f.wait_for_function('a=>Math.abs(qaScopeSurface().yaw-a.yaw)>.02',arg=before);after=f.evaluate('qaScopeSurface()');assert abs(after['x']-before['x'])<.01 and abs(after['y']-before['y'])<.01,(before,after)
 print('scope diagonal rotates without dragging',before,after,flush=True)
 q.locator('#play').evaluate('e=>e.click()');q.locator('#dubDockView').select_option('depth-surface');expect(canvas).to_be_visible();assert f.evaluate('qaLabel()')=={'stroked':0,'filled':1}
 r=canvas.bounding_box();x=r['x']+r['width']*.45;y=r['y']+r['height']*.57;q.touchscreen.tap(x,y);f.wait_for_function('qaScopeSurface().flat')
 before=f.evaluate('qaScopeSurface()');r=canvas.bounding_box();x=r['x']+r['width']*.45;y=r['y']+r['height']*.64
 cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':pt(0,0)})
 for k in range(1,7):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':pt(0,-k*12)})
 print('flat state during gesture',f.evaluate('qaScopeSurface()'),flush=True)
 f.wait_for_function('a=>qaScopeSurface().scrub&&qaScopeSurface().t>a+0.5',arg=before['t'],timeout=10000)
 f.wait_for_function('qaScopeSurface().front!==null&&Math.abs(qaScopeSurface().front-qaScopeSurface().t)<.075',timeout=10000)
 mid=f.evaluate('qaScopeSurface()');cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});f.wait_for_function('!qaScopeSurface().scrub')
 f.wait_for_function('Math.abs(qaScopeSurface().front-qaScopeSurface().t)<.075',timeout=15000)
 after=f.evaluate('qaScopeSurface()');assert abs(after['t']-mid['t'])<.1,(before,mid,after);print('flat vertical swipe scrub',before,mid,after,flush=True)
 # HD labels remain outlined (only Surface has its previous appearance).
 q.locator('#dubDockView').select_option('2d');expect(canvas).to_be_visible();assert f.evaluate('qaLabel()')=={'stroked':1,'filled':1}
 assert not errs,errs
 for width in [320,430,844]:
  q.set_viewport_size({'width':width,'height':610});q.wait_for_timeout(150)
  for mode in ['depth-surface','scope','listen','kaleidoscope']:
   q.locator('#dubDockView').select_option(mode)
   result=q.locator('#dubDockView').evaluate("""e=>{const c=getComputedStyle(e),g=document.createElement('canvas').getContext('2d');g.font=c.fontSize+' '+c.fontFamily;const m=g.measureText(e.selectedOptions[0].textContent);return {w:e.clientWidth,h:e.clientHeight,text:m.width,line:Number.isFinite(parseFloat(c.lineHeight))?parseFloat(c.lineHeight):Math.ceil(parseFloat(c.fontSize)*1.25),py:parseFloat(c.paddingTop)+parseFloat(c.paddingBottom),px:parseFloat(c.paddingLeft)+parseFloat(c.paddingRight)}}""")
   assert result['h']>=result['line']+result['py'] and result['w']>=result['text']+result['px']+12,(width,mode,result)
  print('menu text width/height',width,'passed',flush=True)
 b.close()

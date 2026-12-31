"""Actual host keyboard and mobile touch camera; no source edits or audio changes."""
import io,math,os,sys,time,wave,array,statistics
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
baseline='baseline' in sys.argv
rate=48000;wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(6500*math.sin(2*math.pi*123*i/rate)+2500*math.sin(2*math.pi*1000*i/rate)+3500*((((i*1664525+1013904223)^((i*1103515245)>>12))&65535)/32768-1)) for i in range(rate*24))).tobytes())
hook="""
const qaOriginalPaint=paint;let qaPaints=0,qaPaintMs=[];
paint=function(...args){const began=performance.now();try{return qaOriginalPaint(...args)}finally{qaPaints++;qaPaintMs.push(performance.now()-began);if(qaPaintMs.length>200)qaPaintMs.shift();}};
window.qaCam=()=>({yaw:depthYaw,scale:depthScale,x:depthX,y:depthY,explore:depthExplore,stage:viewerTime(),worker:!!surfaceHistoryWorker,bitmap:!!surfaceHistoryBitmap,presented:typeof surfaceHistoryPresentedCamera==='undefined'?null:surfaceHistoryPresentedCamera,renderCount:surfaceHistoryPresentCount,paintCount:qaPaints,meanPaint:qaPaintMs.reduce((s,v)=>s+v,0)/Math.max(1,qaPaintMs.length),fit:typeof exploreFit==='function'?exploreFit():null,points:depthPoints.size});
window.qaCamReset=()=>{qaPaints=0;qaPaintMs=[];};
"""
hosthook="""
window.qaCamTransport=()=>({running,position:audiblePosition(),audioTime:audio?.currentTime,epoch:viewerEpoch});
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for device in ['desktop']:
  context=b.new_context(viewport={'width':950,'height':730} if device=='desktop' else {'width':430,'height':820},is_mobile=device=='mobile',has_touch=device=='mobile',device_scale_factor=1)
  q=context.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1).replace('const gpuProject=stereoSurfaceProjection(w,baseH,cy,sy,reflectionScale);','const gpuProject=stereoSurfaceProjection(w,baseH,cy,sy,reflectionScale);window.qaGridPose=rasterPose??pose;',1))
  q.route('**/dub-viewer/embed.html*',route)
  src=q.request.get(url+'studio-muse-ready.js').text()+hosthook
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'))
  q.goto(url);q.locator('#import').set_input_files({'name':'camera-tone.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
  expect(q.locator('#tracks .clip')).to_have_count(1)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface')
  iframe=q.frame_locator('#dubMixView');expect(iframe.locator('#dubViewerCanvas')).to_be_visible()
  f=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaCamTransport().running')
  f.wait_for_function('qaCam().bitmap',timeout=15000);q.wait_for_timeout(6500)
  if device=='desktop':
   q.locator('#dubViewDock').focus();f.evaluate('qaCamReset()');a=f.evaluate('qaCam()');start=time.monotonic()
   q.keyboard.down('ArrowRight')
   samples=[]
   for j in range(10):
    q.wait_for_timeout(90);v=f.evaluate('qaCam()');samples.append((round(v['yaw'],3),round((v['presented'] or {}).get('yaw',0),3),v['renderCount'],round(v['meanPaint'],1)))
   print('FULL CAMERA',samples,flush=True);held=f.evaluate('qaCam()')
   q.keyboard.up('ArrowRight')
   released=f.evaluate('qaCam()');q.wait_for_timeout(650);settled=f.evaluate('qaCam()')
   print('DESKTOP key held',held,'released',released,'settled',settled,'transport',q.evaluate('qaCamTransport()'),'wall',time.monotonic()-start,flush=True)
   assert held['yaw']!=a['yaw'] and q.evaluate('qaCamTransport().running')
   if not baseline:
    assert abs(released['yaw']-settled['yaw'])<.00001,(released,settled)
    assert settled['worker'] and settled['bitmap'] and settled['presented'],settled
    # Slow software can require more than one worker turnaround.
    f.wait_for_function('Math.abs(qaCam().presented.yaw-qaCam().yaw)<1e-6',timeout=12000)
    same=f.evaluate('JSON.stringify(window.qaGridPose)===JSON.stringify(qaCam().presented)');assert same,'Grid pose differs from bitmap pose'
   q.keyboard.press('Meta+ArrowDown');q.wait_for_timeout(100);assert abs(f.evaluate('qaCam().yaw'))<1e-8
  else:
   # Native touch events through the real canvas: rigid translation of
   # two fingers must not zoom. Dispatch both touches in the same move.
   cdp=context.new_cdp_session(q);box=iframe.locator('#dubViewerCanvas').bounding_box();assert box
   x=box['x']+box['width']*.32;y=box['y']+box['height']*.35;sep=min(60,box['width']*.2)
   def points(dx,dy):return [{'x':x+dx,'y':y+dy,'id':1},{'x':x+sep+dx,'y':y+dy,'id':2}]
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':points(0,0)})
   for i in range(1,7):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':points(i*7,i*4)})
   cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   q.wait_for_timeout(600);state=f.evaluate('qaCam()');print('MOBILE translated touch',state,flush=True)
   if not baseline:
    assert abs(state['scale']-1)<.000001,state
    assert abs(state['x']-42)<4 and abs(state['y']-24)<4,state
    assert state['points']==0,state
   # True pinch zoom remains functional, not indiscriminately disabled.
   if not baseline:
    def pinch(r):return [{'x':x-r,'y':y,'id':1},{'x':x+sep+r,'y':y,'id':2}]
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':pinch(0)})
    for i in range(1,5):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':pinch(i*3)})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});q.wait_for_timeout(400)
    zoom=f.evaluate('qaCam()');print('MOBILE true pinch',zoom,flush=True)
    assert abs(zoom['scale']-(sep+24)/sep)<.015,zoom
    assert abs(zoom['x']-state['x'])<.01 and abs(zoom['y']-state['y'])<.01,zoom
   assert q.evaluate('qaCamTransport().running')
  print(device,'errors',errors,flush=True);assert not errors,errors
  context.close()
 b.close()

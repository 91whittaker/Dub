"""Real hosted Listening time history: pointer tap and drag, playing/paused."""
import os,sys,io,wave,array,math
from playwright.sync_api import sync_playwright,expect
rate=48000; wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''))
 w.writeframes(array.array('h',(round(7000*math.sin(2*math.pi*997*i/rate)) for i in range(rate*30))).tobytes())
url=sys.argv[1].rstrip('/')+'/'
host='window.qaLH=()=>({running,offset,heard:audiblePosition(),preview:viewerHistoryScrub,epoch:viewerEpoch});window.qaLHAt=t=>loc(t);'
hook="""window.qaLHView=()=>({drag:listenHistoryDrag&&{anchor:listenHistoryDrag.anchor,target:listenHistoryDrag.target},anchor:listenHistoryRendered?.anchor,rows:(listenHistoryRendered?.rows??[]).map(f=>f.t),clock:stageState()});"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for mobile in [False,True]:
  q=b.new_page(viewport={'width':390 if mobile else 1160,'height':844 if mobile else 850},has_touch=mobile,is_mobile=mobile);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=q.request.get(url+'studio-muse-ready.js').text()+host,content_type='application/javascript'))
  def embed(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',embed)
  q.goto(url);q.locator('#import').set_input_files({'name':'measured.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
  q.evaluate('qaLHAt(8)');q.locator('#play').click();q.wait_for_function('qaLH().running');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
  chart=q.frame_locator('#dubMixView').locator('#dlNow');expect(chart).to_be_visible()
  f=q.frame(url=lambda s:'/dub-viewer/embed.html' in s);f.wait_for_function('qaLHView().rows.length>=12')
  for running in [True,False]:
   if q.evaluate('qaLH().running')!=running:
    q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('(r)=>qaLH().running===r',arg=running)
   box=chart.bounding_box();x=box['x'];y=box['y']+box['height']*.5;w=box['width']
   before=q.evaluate('qaLH()')
   cdp=q.context.new_cdp_session(q) if mobile else None
   def event(kind,frac):
    xx=x+w*frac
    if mobile:cdp.send('Input.dispatchTouchEvent',{'type':{'down':'touchStart','move':'touchMove','up':'touchEnd'}[kind],'touchPoints':[] if kind=='up' else [{'x':xx,'y':y}]})
    elif kind=='down':q.mouse.move(xx,y);q.mouse.down()
    elif kind=='move':q.mouse.move(xx,y)
    else:q.mouse.up()
   event('down',.84);q.wait_for_timeout(100);d=f.evaluate('qaLHView()')['drag'];assert d,d
   event('move',.28);q.wait_for_timeout(70);event('move',.98);q.wait_for_timeout(120)
   state=q.evaluate('qaLH()');mid=f.evaluate('qaLHView()')['drag'];expected=max(0,d['anchor']-6+6*.98)
   assert abs(mid['target']-expected)<.04 and abs(state['preview']-expected)<.04 and state['epoch']==before['epoch'],(state,mid,expected)
   event('up',.98);q.wait_for_function('qaLH().preview===null')
   last=q.evaluate('qaLH()');after=f.evaluate('qaLHView()')
   assert abs(last['offset']-expected)<.04 and last['epoch']==before['epoch']+1 and last['running']==running,(last,expected,before)
   assert after['rows'] and all(t<=after['anchor']+.12 for t in after['rows']),(after,last)
   print('mobile' if mobile else 'desktop','playing' if running else 'paused','drag',round(expected,3),last,'real rows',len(after['rows']),flush=True)
   # Tap selects real displayed time; no two-phase playback changes.
   before=q.evaluate('qaLH()');event('down',.99);q.wait_for_timeout(55);d=f.evaluate('qaLHView()')['drag'];assert d
   event('up',.99);q.wait_for_function('qaLH().preview===null')
   last=q.evaluate('qaLH()');assert last['epoch']==before['epoch']+1 and last['running']==running and abs(last['offset']-max(0,d['anchor']-.06))<.04,(d,last)
   print('mobile' if mobile else 'desktop','playing' if running else 'paused','tap pass',last,flush=True)
  assert not errors,errors
  q.close()
 b.close()

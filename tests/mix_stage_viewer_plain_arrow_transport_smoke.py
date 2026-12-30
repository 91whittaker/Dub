import os,sys,io,math,wave,array
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/';rate=48000
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(5000*math.sin(2*math.pi*997*i/rate)) for i in range(rate*30))).tobytes())
hook="window.qaPlainCam=()=>({yaw:depthYaw,explore:depthExplore});"
host="window.qaPlainAt=t=>loc(t);window.qaPlainState=()=>({running,offset,heard:audiblePosition(),preview:arrowScrub?.position??null,epoch:viewerEpoch});"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 q=b.new_page(viewport={'width':900,'height':690},reduced_motion='reduce');errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route);js=q.request.get(url+'studio-muse-ready.js').text()+host
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=js,content_type='application/javascript'))
 q.goto(url);q.locator('#import').set_input_files({'name':'plain-arrow-reference.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface')
 iframe=q.frame_locator('#dubMixView');chart=iframe.locator('#dubViewerCanvas');expect(chart).to_be_visible();f=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 # Initialize browser AudioContext by a real Play/Pause, then test both states.
 q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaPlainState().running');q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('!qaPlainState().running')
 for mode in ['depth-surface','depth','scope','depth-waterfall','depth-hybrid']:
  if not q.locator(f'#dubDockView option[value="{mode}"]').count():continue
  q.locator('#dubDockView').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"))}',mode)
  for running in [False,True]:
   if q.evaluate('qaPlainState().running')!=running:q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('(r)=>qaPlainState().running===r',arg=running)
   for focus in [q.locator('#dubViewDock'),chart]:
    q.evaluate('qaPlainAt(9.1)');focus.focus();initial=f.evaluate('qaPlainCam()')['yaw'];before=q.evaluate('qaPlainState()')
    q.keyboard.press('ArrowUp');after=q.evaluate('qaPlainState()')
    assert after['epoch']>before['epoch'] and after['offset']>9.1,(mode,running,before,after)
    assert f.evaluate('qaPlainCam()')['yaw']==initial
    q.keyboard.down('ArrowDown');q.wait_for_timeout(500);mid=q.evaluate('qaPlainState()')
    assert mid['preview'] is not None,(mode,running,mid)
    q.keyboard.up('ArrowDown');last=q.evaluate('qaPlainState()')
    assert last['preview'] is None and last['offset']<after['offset'] and last['running']==running,(mode,running,last)
    assert f.evaluate('qaPlainCam()')['yaw']==initial
    before=q.evaluate('qaPlainState()')
    q.keyboard.press('ArrowRight')
    assert f.evaluate('qaPlainCam()')['yaw']>initial and q.evaluate('qaPlainState()')['epoch']==before['epoch']
    yaw=f.evaluate('qaPlainCam()')['yaw']
    q.keyboard.down('ArrowLeft');q.wait_for_timeout(500);q.keyboard.up('ArrowLeft')
    assert f.evaluate('qaPlainCam()')['yaw']<yaw and q.evaluate('qaPlainState()')['epoch']==before['epoch']
    yaw=f.evaluate('qaPlainCam()')['yaw'];q.wait_for_timeout(100)
    assert f.evaluate('qaPlainCam()')['yaw']==yaw
    focus.focus();q.keyboard.press('Meta+ArrowDown')
   print(mode,'playing' if running else 'paused','host + chart tap and held arrows PASS',flush=True)
  chart.focus();before=q.evaluate('qaPlainState()');q.keyboard.press('Meta+ArrowRight')
  assert abs(f.evaluate('qaPlainCam()')['yaw']-5/360)<1e-8 and q.evaluate('qaPlainState()')['epoch']==before['epoch']
  q.keyboard.press('Meta+ArrowDown')
 # Non-3D viewer's existing horizontal transport remains unchanged.
 assert not q.locator('#dubDockView option[value=scope-trace]').count(), 'retired trace menu returned'
 for mode in ['2d','listen']:
  q.locator('#dubDockView').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"))}',mode)
  for focus in [q.locator('#dubViewDock')]+([chart] if chart.is_visible() else []):
   q.evaluate('qaPlainAt(9.1)');focus.focus();before=q.evaluate('qaPlainState()')
   q.keyboard.press('ArrowRight');after=q.evaluate('qaPlainState()')
   assert after['epoch']>before['epoch'] and after['offset']>9.1,(mode,before,after)
   before=q.evaluate('qaPlainState()');q.keyboard.press('ArrowUp')
   assert q.evaluate('qaPlainState()')['epoch']==before['epoch']
  print(mode,'horizontal transport unchanged, vertical shortcut unaltered',flush=True)
 assert not errors,errors
 b.close()

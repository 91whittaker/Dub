"""Real hosted timeline pointer/touch: returns seek edit cursor but never become clip lanes."""
import io,wave,array,math,sys,os,json
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
wav=io.BytesIO()
with wave.open(wav,'wb') as f:
 f.setparams((1,2,48000,0,'NONE',''))
 f.writeframes(array.array('h',(round(3000*math.sin(2*math.pi*230*i/48000)) for i in range(48000*20))).tobytes())
hooks="""
window.qaReturns={
 add(){addAuxReturn('QA Aux');draw();},
 state(){return {ok:editOK(),cursor:editCursor,offset:audiblePosition(),running,active,selected:stripOverride?.id??active,
    snap,px:px(),clips:tracks.map(t=>t.clips.map(c=>({at:c.at,cid:clipId(c)}))),
    children:[...document.querySelectorAll('.aux-return-lane,.master-track-row>.masterLane')].map(e=>e.querySelectorAll('.clip').length)};},
 position(t){loc(t);},quantize:t=>quantize(t),
 target(x,y){return trackDropTarget(x,y)?.track?.id??null;}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-dev-shm-usage'])
 for mobile in [False,True]:
  q=b.new_page(viewport={'width':844 if mobile else 1280,'height':640 if mobile else 860},has_touch=mobile,is_mobile=mobile)
  errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  script=q.request.get(url+'studio-muse-ready.js').text()+hooks
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=script))
  q.goto(url,wait_until='domcontentloaded');q.wait_for_function('!!window.qaReturns')
  q.locator('#import').set_input_files({'name':'QA Tone.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
  q.wait_for_function('qaReturns.state().ok&&qaReturns.state().clips.some(c=>c.length)')
  q.evaluate('qaReturns.add();qaReturns.position(0)')
  q.evaluate("document.querySelector('#scroll').scrollLeft=0")
  def click_at(lane,seconds,shift=False):
   loc=q.locator(lane)
   loc.evaluate("e=>{e.scrollIntoView({block:'center',inline:'nearest'});document.querySelector('#scroll').scrollLeft=0}")
   q.wait_for_timeout(350)
   rect=loc.bounding_box();bounds=q.locator('#scroll').bounding_box()
   px=q.evaluate('qaReturns.state().px')
   x=rect['x']+seconds*px;y=max(bounds['y']+55,min(rect['y']+rect['height']/2,bounds['y']+bounds['height']-8))
   # Confirm real hit and drop refusal, rather than forced element dispatch.
   hit=q.evaluate("([x,y])=>document.elementFromPoint(x,y)?.closest('.row')?.dataset.timelineStrip",[x,y])
   expected='main' if 'master' in lane else 'aux-1'
   assert hit==expected,(hit,x,y,rect,bounds)
   assert q.evaluate("([x,y])=>qaReturns.target(x,y)",[x,y]) is None
   wanted=q.evaluate('t=>qaReturns.quantize(t)',seconds)
   if shift:q.keyboard.down('Shift')
   if mobile:q.touchscreen.tap(x,y)
   else:q.mouse.click(x,y)
   if shift:q.keyboard.up('Shift')
   q.wait_for_function('([t,sel])=>Math.abs(qaReturns.state().cursor-t)<.055&&qaReturns.state().selected===sel',arg=[wanted,expected],timeout=6000)
   a=q.evaluate('qaReturns.state()');print(mobile,lane,seconds,a['cursor'],a['offset'],a['running'],flush=True);return a,wanted
  if q.evaluate('qaReturns.state().snap') is False:q.evaluate("document.querySelector('#snap').click()")
  before=q.evaluate('qaReturns.state()')
  a,t=click_at('.master-track-row > .masterLane',1.23)
  assert abs(a['offset']-before['offset'])<.01
  q.evaluate("document.querySelector('#snap').click()")
  a,t=click_at('.aux-return-lane',2.13)
  assert abs(t-2.13)<.001 and abs(a['offset']-before['offset'])<.01
  if not mobile:
   a,t=click_at('.master-track-row > .masterLane',2.6,True)
   assert abs(a['offset']-t)<.05
  q.locator('#play').click()
  q.wait_for_function('qaReturns.state().running')
  start=q.evaluate('qaReturns.state()')
  a,t=click_at('.aux-return-lane',1.3)
  assert a['running'] and a['offset']>=start['offset'] and abs(a['offset']-t)>.05
  if not mobile:
   a,t=click_at('.master-track-row > .masterLane',5.1,True)
   assert a['running'] and abs(a['offset']-t)<.4
  assert a['clips']==before['clips'] and a['children']==[0,0],(a,before)
  assert not errors,errors
  q.close()
 print('PASS desktop and touch return lanes, grid snap and free time, edit-only vs Shift alignment, no clip mutation',flush=True)
 b.close()

"""Hosted loop mark menu actions, keyboard history and durable recovery."""
import io,array,wave,math,os,sys
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO();rate=48000
with wave.open(f,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(7000*math.sin(2*math.pi*997*i/rate)) for i in range(rate*12))).tobytes())
hook="""window.qaLoopAt=(cursor,playhead)=>{setEditCursor(cursor,false,false);loc(playhead,true);};
window.qaLoop=()=>({start:loopStart,end:loopEnd,on:loopEnabled,playhead:audiblePosition(),edit:editCursor,running,undo:undoStack.length,redo:redoStack.length,durable:!recoveryWrite&&recoveryStamp===projectStamp(),clipCount:tracks.flatMap(t=>t.clips).length});
window.qaLoopMove=t=>loc(t,true);
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for width,height,ctrl in [(1200,850,'Control'),(844,610,'Meta')]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<1000);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  src=q.request.get(base+'studio-muse-ready.js').text()+'\n'+hook;q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'));q.route('**/dub-runtime/**',lambda r:r.abort())
  q.goto(base);q.locator('#import').set_input_files({'name':'synthetic-loop.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
  q.wait_for_function('qaLoop().durable',timeout=20000)
  def menu(key):
   q.locator('[aria-controls=commands-audio]').click();q.locator('#'+key).click()
  def st(start,end,on,play=7.75):
   a=q.evaluate('qaLoop()');assert a['start']==start and a['end']==end and a['on']==on and abs(a['playhead']-play)<.00001 and not a['running'],a;return a
  def mark(cursor,key):q.evaluate('qaLoopAt', [cursor,7.75]) if False else q.evaluate('(t)=>qaLoopAt(t,7.75)',cursor);menu(key)
  mark(1,'loopStartHere');st(1,None,False)
  mark(4,'loopEndHere');st(1,4,False)
  q.keyboard.press(ctrl+'+z');st(1,None,False)
  q.keyboard.press(ctrl+'+Shift+z');st(1,4,False)
  mark(5,'loopEndHere');st(1,5,False)
  q.keyboard.press(ctrl+'+z');st(1,4,False)
  menu('loopPlayback');st(1,4,True)
  menu('loopPlayback');st(1,4,False)
  # Off keeps marker bounds; re-enable, clear, and keyboard Undo restores.
  menu('loopPlayback');st(1,4,True)
  menu('loopClearMarks');st(None,None,False)
  q.keyboard.press(ctrl+'+z');st(1,4,True)
  q.keyboard.press(ctrl+'+Shift+z');st(None,None,False)
  q.keyboard.press(ctrl+'+z');st(1,4,True)
  q.wait_for_function('qaLoop().durable',timeout=20000)
  # Move the playhead AFTER durable autosave, then reload same tab.
  q.evaluate('qaLoopMove(9.125)');st(1,4,True,9.125)
  q.reload(wait_until='domcontentloaded');expect(q.locator('#tracks .clip')).to_have_count(1,timeout=45000)
  q.wait_for_function('qaLoop().clipCount===1',timeout=20000)
  a=st(1,4,True,9.125);print(width,ctrl,'reload',a,flush=True)
  # Clear survives durable reload too; do not trigger loop playback on open.
  menu('loopClearMarks');st(None,None,False,9.125)
  q.wait_for_function('qaLoop().durable',timeout=20000);q.reload(wait_until='domcontentloaded');expect(q.locator('#tracks .clip')).to_have_count(1,timeout=45000)
  a=st(None,None,False,9.125);print(width,ctrl,'clear and reload',a,flush=True)
  assert not errors,errors;q.close()
 b.close()

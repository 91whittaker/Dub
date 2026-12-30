"""Two actual room seats; new microphone recording automatically transfers dry."""
import array,io,math,os,sys,wave,hashlib,tempfile
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
def wav(hz,seconds):
 f=io.BytesIO()
 with wave.open(f,'wb') as w:
  w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(5000*math.sin(2*math.pi*hz*i/48000)) for i in range(48000*seconds))).tobytes())
 return f.getvalue()
hooks="""
window.qaRoomTake={
 state:()=>({roleReady:!!roomMedia,guide:roomMedia?.currentGuideId(),recording:!!recording?.confirmed,saving,arming:tracks.map(t=>t.arm),
 clips:tracks.flatMap(t=>t.clips.map(c=>({name:c.name,at:c.at,len:c.buffer.length,rate:c.buffer.sampleRate,guide:roomGuideBuffers.has(c.buffer),roomTakeId:c.roomTakeId??null}))) }),
 seek:t=>loc(t),
 hash:async name=>{const c=arranged().find(c=>c.name===name);if(!c)return null;const wav=printRoomClip(c).wav;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await wav.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');}
};
"""
with tempfile.NamedTemporaryFile(suffix='.wav') as mic:
 mic.write(wav(733,8));mic.flush()
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+mic.name])
  def page(context):
   q=context.new_page();script=q.request.get(url+'studio-muse-ready.js').text()+hooks
   q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=script))
   q.goto(url,wait_until='domcontentloaded');q.wait_for_function('qaRoomTake.state().roleReady')
   return q
  hostContext=b.new_context();artistContext=b.new_context(permissions=['microphone'])
  host=page(hostContext);artist=page(artistContext)
  errors=[]
  for q in (host,artist):q.on('pageerror',lambda e:errors.append(str(e)))
  def sessions(q):q.locator('[aria-controls="commands-sessions"]').click()
  sessions(host);host.get_by_role('button',name='Host Session',exact=True).click()
  code=host.locator('#dub-room-dialog code');expect(code).to_be_visible(timeout=10000);token=code.inner_text()
  sessions(artist);artist.get_by_role('button',name='Join Session',exact=True).click()
  join=artist.locator('#dub-room-dialog form');join.locator('input').fill(token);join.locator('button[type=submit]').click()
  expect(artist.locator('#dub-room-dialog')).not_to_be_visible(timeout=10000)
  host.locator('#import').set_input_files({'name':'backing.wav','mimeType':'audio/wav','buffer':wav(170,10)})
  host.wait_for_function('qaRoomTake.state().guide',timeout=25000);ref=host.evaluate('qaRoomTake.state()')['guide']
  artist.wait_for_function('id=>qaRoomTake.state().guide===id',arg=ref,timeout=25000)
  for q in (host,artist):
   for name in ['Share Selected Beat','Load Shared Beat','Send Selected Dry Take','Receive Artist Take']:
    expect(q.get_by_text(name,exact=True)).to_have_count(0)
  hostContext.set_offline(True);artistContext.set_offline(True)
  artist.evaluate('qaRoomTake.seek(2.5)')
  artist.locator('#rec').click()
  artist.wait_for_function('qaRoomTake.state().recording',timeout=15000)
  artist.wait_for_timeout(700)
  artist.locator('#rec').click()
  artist.wait_for_function("!qaRoomTake.state().saving&&qaRoomTake.state().clips.some(c=>c.name==='Vocal take')",timeout=15000)
  dry=artist.evaluate('qaRoomTake.state()');print('artist offline take',dry,flush=True)
  source_hash=artist.evaluate("qaRoomTake.hash('Vocal take')");assert source_hash
  assert host.evaluate('qaRoomTake.state()')['clips'][0]['guide']
  assert len(host.evaluate('qaRoomTake.state()')['clips'])==1
  artistContext.set_offline(False)
  artist.wait_for_timeout(2000);hostContext.set_offline(False)
  host.wait_for_function("qaRoomTake.state().clips.some(c=>c.name==='Artist dry take')",timeout=30000)
  received=host.evaluate('qaRoomTake.state()');print('engineer received',received,flush=True)
  a=next(c for c in dry['clips'] if c['name']=='Vocal take');z=next(c for c in received['clips'] if c['name']=='Artist dry take')
  assert abs(a['at']-z['at'])<1e-9 and abs(a['at']-2.5)<.02 and a['len']==z['len'] and a['rate']==z['rate'],(a,z)
  assert source_hash==host.evaluate("qaRoomTake.hash('Artist dry take')")
  host.wait_for_function("fetch('/mix-stage/api/room/media').then(r=>r.json()).then(r=>!r.take)",timeout=20000)
  artist.wait_for_timeout(3000)
  assert len(host.evaluate('qaRoomTake.state()')['clips'])==2
  assert not errors,errors
  print('PASS offline recording/reconnect auto dry transfer; exact hash and position',source_hash,flush=True)
  b.close()

"""Two actual browser seats over local room API; automatic guide only, no real audio."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
def wav(hz):
 f=io.BytesIO()
 with wave.open(f,'wb') as w:
  w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(6000*math.sin(2*math.pi*hz*i/48000)) for i in range(48000*3))).tobytes())
 return f.getvalue()
hooks="""
window.qaRoomGuide=()=>({roleReady:!!roomMedia,guide:roomMedia?.currentGuideId(),importing,
 clips:tracks.flatMap(t=>t.clips.map(c=>({name:c.name,at:c.at,len:c.buffer.length,rate:c.buffer.sampleRate,guide:roomGuideBuffers.has(c.buffer),peak:c.buffer.getChannelData(0)[11]})))});
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
 def page(context):
  q=context.new_page();script=q.request.get(url+'studio-muse-ready.js').text()+hooks
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=script))
  q.goto(url,wait_until='domcontentloaded');q.wait_for_function('qaRoomGuide().roleReady')
  return q
 for sender in ['engineer','artist']:
  hostContext=b.new_context();artistContext=b.new_context()
  host=page(hostContext);artist=page(artistContext)
  errors=[]
  for q in (host,artist):q.on('pageerror',lambda e:errors.append(str(e)))
  def sessions(q):
   q.locator('[aria-controls="commands-sessions"]').click()
  sessions(host);host.get_by_role('button',name='Host Session',exact=True).click()
  code=host.locator('#dub-room-dialog code');expect(code).to_be_visible(timeout=10000);token=code.inner_text()
  sessions(artist);artist.get_by_role('button',name='Join Session',exact=True).click()
  join=artist.locator('#dub-room-dialog form');join.locator('input').fill(token);join.locator('button[type=submit]').click()
  expect(artist.locator('#dub-room-dialog')).not_to_be_visible(timeout=10000)
  for q in (host,artist):
   expect(q.get_by_text('Share Selected Beat',exact=True)).to_have_count(0)
   expect(q.get_by_text('Load Shared Beat',exact=True)).to_have_count(0)
  source=host if sender=='engineer' else artist;peer=artist if sender=='engineer' else host
  # Disconnect recipient before import so it must pull after connection returns.
  peer.context.set_offline(True)
  source.locator('#import').set_input_files({'name':'backing.wav','mimeType':'audio/wav','buffer':wav(230 if sender=='engineer' else 370)})
  source.wait_for_function('qaRoomGuide().guide&&qaRoomGuide().clips.length===1',timeout=25000)
  ref=source.evaluate('qaRoomGuide()')['guide']
  assert peer.evaluate('qaRoomGuide()')['clips']==[]
  peer.context.set_offline(False)
  peer.wait_for_function("id=>qaRoomGuide().guide===id&&qaRoomGuide().clips.length===1",arg=ref,timeout=30000)
  a=source.evaluate('qaRoomGuide()');z=peer.evaluate('qaRoomGuide()')
  assert a['clips'][0]['at']==z['clips'][0]['at']==0
  assert a['clips'][0]['len']==z['clips'][0]['len'] and a['clips'][0]['peak']==z['clips'][0]['peak'] and a['clips'][0]['guide'] and z['clips'][0]['guide'],(a,z)
  source.locator('#import').set_input_files({'name':'unrelated-private.wav','mimeType':'audio/wav','buffer':wav(991)})
  source.wait_for_function('qaRoomGuide().clips.length===2&&!qaRoomGuide().importing',timeout=15000)
  peer.wait_for_timeout(2800)
  assert peer.evaluate('qaRoomGuide()')['clips']==z['clips']
  assert source.evaluate('qaRoomGuide()')['guide']==ref and peer.evaluate('qaRoomGuide()')['guide']==ref
  media=source.evaluate("fetch('/mix-stage/api/room/media').then(r=>r.json())");assert media['guide']['id']==ref
  assert not errors,errors
  print(sender,'automatic beat and offline/reconnect no duplicate or unrelated transfer',a,z,flush=True)
  hostContext.close();artistContext.close()
 b.close()
 print('PASS both authenticated room seats can initiate first shared backing, one copy, no manual beat menus',flush=True)

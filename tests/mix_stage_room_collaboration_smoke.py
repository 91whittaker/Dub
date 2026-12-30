"""Two actual browser seats with automatic shared guide and bounded controls."""
import os,sys,io,array,math,wave
from playwright.sync_api import sync_playwright,expect
rate=48000;wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(4000*math.sin(2*math.pi*997*i/rate)) for i in range(rate*20))).tobytes())
url=sys.argv[1]
hook="""window.qaCollabRead=()=>({role:roomMedia?.currentRole(),guide:roomMedia?.currentGuideId(),running,offset,position:audiblePosition(),cursor:editCursor,epoch:viewerEpoch,arm:tracks.some(t=>t.arm),recording:!!recording,mix:roomMedia?sharedRoomMix(roomMedia):[],clips:arranged().length});
window.qaCollabCursor=t=>setEditCursor(t,false,false);window.qaCollabLocate=t=>loc(t);
window.qaCollabMix=()=>{const t=sharedRoomStrips(roomMedia).get(roomMedia.currentGuideId());t.gain=.5;t.pan=-.25;t.mute=true;t.solo=true;router?.syncTrackGains(routingData());};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 hctx=b.new_context(viewport={'width':1280,'height':820},permissions=[]);actx=b.new_context(viewport={'width':1280,'height':820},permissions=[])
 errors=[]
 def page(ctx):
  q=ctx.new_page();q.on('pageerror',lambda e:errors.append(str(e)))
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=q.request.get(url+'studio-muse-ready.js').text()+hook,content_type='application/javascript'))
  q.goto(url);q.wait_for_function("typeof qaCollabRead==='function'");return q
 h=page(hctx);a=page(actx)
 def sessions(q):q.locator('[aria-controls="commands-sessions"]').click()
 sessions(h);h.get_by_role('button',name='Host Session',exact=True).click();code=h.locator('#dub-room-dialog code');expect(code).to_be_visible();token=code.inner_text()
 sessions(a);a.get_by_role('button',name='Join Session',exact=True).click();join=a.locator('#dub-room-dialog form');join.locator('input').fill(token);join.locator('button[type=submit]').click()
 expect(h.locator('.room-join-toast')).to_have_text('Artist joined the session',timeout=10000)
 expect(a.locator('#dub-room-dialog')).not_to_be_visible(timeout=10000)
 h.locator('#import').set_input_files({'name':'backing.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
 for q in [h,a]:
  q.wait_for_function('qaCollabRead().guide&&qaCollabRead().clips===1',timeout=30000)
  expect(q.locator('#dubRoomCollab output')).to_have_text('Artist controls transport',timeout=15000)
 assert h.evaluate('qaCollabRead().guide')==a.evaluate('qaCollabRead().guide')
 h.evaluate('qaCollabCursor(3.25)');a.evaluate('qaCollabCursor(6.5)')
 for q in [h,a]:
  expect(q.locator('#ticks .room-cursor-label[data-role=engineer]')).to_be_visible();expect(q.locator('#ticks .room-cursor-label[data-role=artist]')).to_be_visible()
  print('cursor',q.locator('#ticks .room-cursor-label').all_text_contents(),flush=True)
 h.locator('#dubRoomCollab [data-follow]').click();a.locator('#dubRoomCollab [data-follow]').click()
 h.locator('#dubRoomCollab [data-control]').click();expect(a.locator('#dubRoomCollab [data-control]')).to_have_text('Allow engineer',timeout=6000)
 a.locator('#dubRoomCollab [data-control]').click()
 for q in [h,a]:expect(q.locator('#dubRoomCollab output')).to_have_text('Engineer controls transport',timeout=6000)
 h.wait_for_timeout(900)
 h.evaluate('qaCollabLocate(4.5)');a.wait_for_function('Math.abs(qaCollabRead().offset-4.5)<.01',timeout=8000)
 h.locator('#play').click();a.wait_for_function('qaCollabRead().running',timeout=8000)
 print('remote play',h.evaluate('qaCollabRead()'),a.evaluate('qaCollabRead()'),flush=True)
 h.locator('#play').click();a.wait_for_function('!qaCollabRead().running',timeout=8000)
 assert not a.evaluate('qaCollabRead().recording')
 print('remote pause',h.evaluate('qaCollabRead()'),a.evaluate('qaCollabRead()'),flush=True)
 h.evaluate('qaCollabMix()')
 a.wait_for_function("qaCollabRead().mix.some(s=>s.gain===.5&&s.pan===-.25&&s.mute&&s.solo)",timeout=8000)
 print('mix',a.evaluate('qaCollabRead()')['mix'],flush=True)
 a.locator('#dubRoomCollab [data-control]').click();expect(h.locator('#dubRoomCollab output')).to_have_text('Artist controls transport',timeout=6000)
 stable=a.evaluate('qaCollabRead().offset');h.evaluate('qaCollabLocate(1.5)');h.wait_for_timeout(1200)
 assert abs(a.evaluate('qaCollabRead().offset')-stable)<.01
 # Local forced offline -> expiring presence, then authenticated rejoin.
 hctx.set_offline(True);expect(a.locator('#dubRoomCollab output')).to_have_text('Waiting for engineer',timeout=15000)
 assert a.locator('#ticks .room-cursor-label[data-role=engineer]').count()==0
 hctx.set_offline(False);expect(a.locator('#dubRoomCollab output')).to_have_text('Artist controls transport',timeout=15000)
 assert not errors,errors
 print('same seat disconnect/reconnect and revocation PASS',flush=True);b.close()

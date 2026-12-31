"""Actual two authenticated localhost browsers hosting, joining, chat, automatic monitor and explicit microphone."""
import os,sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 host=b.new_context(permissions=['microphone'],viewport={'width':1200,'height':850});guest=b.new_context(permissions=['microphone'],viewport={'width':844,'height':390},has_touch=True);errs=[]
 for ctx in [host,guest]:
  ctx.add_init_script("""window.qaMicRequests=0;window.qaMicStreams=[];const m=navigator.mediaDevices?.getUserMedia;if(m)navigator.mediaDevices.getUserMedia=async function(...a){qaMicRequests++;const s=await m.apply(this,a);qaMicStreams.push(s);return s;}""");ctx.route('**/dub-runtime/**',lambda r:r.abort())
 h=host.new_page();a=guest.new_page()
 for q in [h,a]:q.on('pageerror',lambda e:errs.append(str(e)));q.goto(url);expect(q.locator('#dubRoomFloat')).to_be_hidden()
 h.locator('[aria-controls=commands-sessions]').click();h.get_by_role('button',name='Host Session',exact=True).click();code=h.locator('#dub-room-dialog code');expect(code).to_be_visible();invite=code.inner_text();assert len(invite)==5,invite
 a.locator('[aria-controls=commands-sessions]').click();a.get_by_role('button',name='Join Session',exact=True).click();a.locator('#dub-room-dialog form input').fill(invite);a.locator('#dub-room-dialog form button').click()
 for q in [h,a]:
  panel=q.locator('#dubRoomFloat');expect(panel).to_be_visible(timeout=20000);expect(panel).to_have_attribute('data-peer','true',timeout=25000);expect(panel).to_have_attribute('data-connected','',timeout=25000);expect(panel).to_have_attribute('data-voice-route','relay');assert q.evaluate('qaMicRequests')==0;expect(panel.locator('[data-mic]')).to_have_attribute('aria-pressed','false');expect(panel).to_have_attribute('data-monitor','on');assert not q.locator('#commands-sessions button').filter(has_text='Room Talkback').count()
 hp=h.locator('#dubRoomFloat');ap=a.locator('#dubRoomFloat');hp.locator('[data-chat]').click();hp.locator('input').fill('QA host ready');hp.locator('form button').click();ap.locator('[data-chat]').click();expect(ap.locator('[data-messages]')).to_contain_text('Host: QA host ready');expect(hp.locator('[data-messages] p')).to_have_attribute('title','Sent to room peer');print('automatic signaling, peer audio connection, private chat acknowledgment',flush=True)
 hp.locator('[data-chat]').click();ap.locator('[data-chat]').click();hp.locator('[data-mic]').click();expect(hp.locator('[data-mic]')).to_have_attribute('aria-pressed','true');assert h.evaluate('qaMicRequests')==1
 a.wait_for_function("Number(document.querySelector('#dubRoomFloat').dataset.receivedFrames)>10",timeout=15000);ap.locator('[data-listen]').click();expect(ap).to_have_attribute('data-monitor','muted');count=int(ap.get_attribute('data-received-frames'));a.wait_for_timeout(400);assert int(ap.get_attribute('data-received-frames'))==count;ap.locator('[data-listen]').click();expect(ap).to_have_attribute('data-monitor','on');a.wait_for_function('n=>Number(document.querySelector("#dubRoomFloat").dataset.receivedFrames)>n+3',arg=count,timeout=10000);h.locator('[data-mic]').click();expect(hp.locator('[data-mic]')).to_have_attribute('aria-pressed','false');assert h.evaluate('qaMicStreams.at(-1).getTracks().every(t=>t.readyState==="ended")');print('explicit mic permission only, automatic monitor, headphone mute independent, mic track stopped',flush=True)
 assert not errs,errs;h.close();a.close();b.close()

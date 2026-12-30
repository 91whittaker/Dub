"""Cross-feature test of exact live rebase with private audit fixes.
Requires local app with DUB_VST3_TEST_PILOT=local, rebuilt native fixture,
a dummy DUB_ROOM_HOST_KEY (32+ characters) and matching local DUB_ROOM_ORIGIN.
Uses only the synthetic fixture, never customer audio; room forms are not submitted.
"""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,sys
url=sys.argv[1].rstrip('/')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--mute-audio'])
    q=b.new_page(viewport={'width':1280,'height':900});errors=[]
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') and '/dub-runtime/' not in r.request.url else r.abort())
    src=Path('app/static/mix-stage/studio-muse-ready.js').read_text()+"\nwindow.qaAuditFx=()=>JSON.stringify({saved:tracks.map(t=>[t.id,t.fx]),routing:routingData().map(t=>[t.id,t.fx]),render:audioRenderRouting().map(t=>[t.id,t.fx])});"
    q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'))
    q.goto(url+'/?view=mixer-console',wait_until='domcontentloaded')
    q.wait_for_function("typeof qaAuditFx==='function' && document.querySelector('.console-strip[data-channel] .console-insert button')")
    before=q.evaluate('qaAuditFx()')
    q.locator('.console-strip[data-channel="1"] .console-insert button').first.click()
    q.get_by_role('button',name='Dynamics',exact=True).click()
    fixture=q.locator('[data-vst3-test]');fixture.wait_for();fixture.click()
    d=q.locator('#dub-vst3-test-dialog');d.wait_for()
    assert 'not a live browser insert' in d.inner_text()
    q.wait_for_function("!document.querySelector('[data-vst3-run]').disabled")
    q.locator('[data-vst3-run]').click();q.wait_for_function("document.querySelector('[data-vst3-result]').textContent.includes('passed')")
    q.locator('[data-vst3-audition]').click();q.wait_for_function("document.querySelector('[data-vst3-audio]').duration===0.5")
    d.get_by_role('button',name='Close').click();assert q.evaluate('qaAuditFx()')==before
    print('PASS temporary native VST3 tester still works; does not change insert/routing state',flush=True)
    # Close the expanded mixer before using the existing Sessions menu.
    q.keyboard.press('Escape')
    q.locator('[aria-controls="commands-sessions"]').click()
    expect(q.get_by_role('button',name='Host Session',exact=True)).to_be_visible()
    q.get_by_role('button',name='Join Session',exact=True).click()
    dlg=q.locator('#dub-room-dialog');expect(dlg).to_be_visible()
    assert dlg.get_by_role('heading').inner_text()=='Join Session'
    dlg.get_by_role('button',name='Close session panel').click()
    assert not errors,errors
    print('PASS existing Host entry and Join form; no room created, no JS page error',flush=True)
    b.close()

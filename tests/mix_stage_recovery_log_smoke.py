"""Verify the local recovery log, PNG/text downloads and actual refresh in Chromium."""
import array, json, math, os, sys, tempfile, wave
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
with tempfile.TemporaryDirectory() as td, sync_playwright() as p:
 f=Path(td)/'journal-tone.wav'
 with wave.open(str(f),'wb') as w:
  w.setparams((1,2,24000,0,'NONE',''))
  w.writeframes(array.array('h',(int(5000*math.sin(2*math.pi*475*i/24000)) for i in range(72000))).tobytes())
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'],handle_sigint=False)
 pg=b.new_page(accept_downloads=True,viewport={'width':1400,'height':930})
 errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.goto(sys.argv[1],wait_until='domcontentloaded')
 if pg.locator('#projectNew').is_visible():pg.locator('#projectNew').click()
 pg.locator('#import').set_input_files(str(f))
 expect(pg.locator('#tracks .clip')).to_have_count(1)
 def saved():
  return pg.evaluate("""()=>{const p=JSON.parse(localStorage.getItem('dub-session-recovery-log-v1')||'{}');return Object.values(p.groups||{}).flatMap(r=>r.entries)}""")
 pg.wait_for_function("""()=>Object.values(JSON.parse(localStorage.getItem('dub-session-recovery-log-v1')||'{}').groups||{}).some(g=>g.entries.some(e=>e.state==='Autosaved'&&e.snapshot.total===1))""")
 before=saved();assert any(e['state']=='Autosaved' and e['snapshot']['total']==1 for e in before),before
 pg.locator('button[aria-controls="commands-file"]').click()
 pg.locator('#projectHistory').click()
 expect(pg.locator('#sessionRecoveryLog')).to_be_visible()
 expect(pg.locator('#sessionLogDetails')).to_contain_text('1 clips')
 assert pg.locator('#sessionLogPreview').evaluate("c=>c.toDataURL().length")>500
 with pg.expect_download() as d:pg.locator('#sessionLogText').click()
 text=Path(d.value.path()).read_text()
 assert 'Browser recovery copy committed' in text and 'journal-tone.wav' in text
 with pg.expect_download() as d:pg.locator('#sessionLogPng').click()
 assert Path(d.value.path()).read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
 pg.locator('#sessionRecoveryLog button',has_text='Close').click()
 pg.reload(wait_until='domcontentloaded')
 expect(pg.locator('#tracks .clip')).to_have_count(1)
 pg.locator('button[aria-controls="commands-file"]').click()
 pg.locator('#projectHistory').click()
 expect(pg.locator('#sessionLogEntries')).to_contain_text('Recovered')
 recovered=pg.locator('#sessionLogEntries option').filter(has_text='Recovered').first.get_attribute('value')
 pg.locator('#sessionLogEntries').select_option(recovered)
 expect(pg.locator('#sessionLogDetails')).to_contain_text('Recovered')
 assert any(e['state']=='Autosaved' for e in saved()),saved()
 pg.locator('#sessionRecoveryLog button',has_text='Close').click()
 pg.locator('button[aria-controls="commands-file"]').click()
 pg.locator('#projectSave').click()
 pg.locator('#projectName').fill('Named log QA')
 pg.locator('#projectNameForm button[type=submit]').click()
 pg.wait_for_function("""()=>Object.values(JSON.parse(localStorage.getItem('dub-session-recovery-log-v1')||'{}').groups||{}).some(g=>g.entries.some(e=>e.state==='Saved'&&e.snapshot.name==='Named log QA'))""")
 pg.reload(wait_until='domcontentloaded')
 expect(pg.locator('#tracks .clip')).to_have_count(1)
 pg.locator('button[aria-controls="commands-file"]').click()
 pg.locator('#projectHistory').click()
 expect(pg.locator('#sessionLogEntries')).to_contain_text('Named browser save committed')
 expect(pg.locator('#sessionLogEntries')).to_contain_text('Browser recovery copy committed')
 assert not errors,errors
 print('Recovered actual clip after refresh; save receipt, timeline image and text log persisted and downloaded.')

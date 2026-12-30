"""Real browser project controls, local catalog and double-Space cancellation."""
import io,math,os,struct,sys,wave
from playwright.sync_api import sync_playwright, expect
url=sys.argv[1].rstrip('/')+'/'
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(b''.join(struct.pack('<h',int(6000*math.sin(i*2*math.pi*101/48000))) for i in range(48000*4)))
hook="""
window.qaProject=()=>({running,offset,pending:typeof playStartPending==='undefined'?null:playStartPending, name:currentProject?.name,clips:tracks.flatMap(t=>t.clips).length});
window.qaInsertDraft=async()=>{
 const b=new OfflineAudioContext(1,1,48000).createBuffer(1,480,48000);
 return (await writeLocalDraft('draft:'+crypto.randomUUID(),'Unsaved Session',projectSetup(),tracks.map((t,i)=>({...t,clips:i===0?[{name:'draft',buffer:b,at:0,from:0,length:b.duration}]:[]})),projectTiming(),{},null)).id;
};
window.qaDelayedAudio=false;
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 c=b.new_context(viewport={'width':1260,'height':900},accept_downloads=True);q=c.new_page()
 source=q.request.get(url+'studio-muse-ready.js').text();source=source.replace('const ctx=await init(micReady);','if(window.qaDelayedAudio)await new Promise(r=>setTimeout(r,420));\n  const ctx=await init(micReady);',1)
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=source+hook,content_type='application/javascript'))
 q.goto(url);q.wait_for_function('typeof qaProject==="function"')
 q.locator('#import').set_input_files({'name':'QA named tone.wav','mimeType':'audio/wav','buffer':wav.getvalue()});q.wait_for_function('qaProject().clips===1&&!document.querySelector("#importBtn").disabled')
 q.evaluate('window.qaDelayedAudio=true');q.locator('#play').focus()
 q.keyboard.press('Space');q.wait_for_function('qaProject().pending!==null',timeout=1800)
 q.keyboard.press('Space');q.wait_for_timeout(650)
 assert not q.evaluate('qaProject().running'),q.evaluate('qaProject()')
 q.evaluate('window.qaDelayedAudio=false');q.keyboard.press('Space');q.wait_for_function('qaProject().running')
 q.keyboard.press('Space');q.wait_for_function('!qaProject().running')
 q.keyboard.press('Enter');assert q.evaluate('qaProject().offset')==0
 print('PASS async play cancellation; next Space plays/pauses, Enter returns to start',flush=True)
 q.keyboard.press('Control+Shift+s');q.locator('#projectName').fill('Kept Named QA')
 q.locator('#projectNameForm button[type=submit]').click();q.wait_for_function('qaProject().name==="Kept Named QA"&&!document.querySelector("#projectHub").open')
 q.evaluate('qaInsertDraft()')
 q.locator('[aria-controls=commands-file]').click();q.locator('#projectOpen').click()
 expect(q.locator('#projectAll optgroup[label="Named saves"] option')).to_have_text(['Kept Named QA'])
 assert q.locator('#projectAll optgroup[label="Browser recovery copies"] option').count()>=1
 assert q.locator('#projectAll option:checked').inner_text()=='Kept Named QA'
 q.locator('#projectAllOpen').click();q.wait_for_function('!document.querySelector("#projectHub").open&&qaProject().name==="Kept Named QA"')
 assert q.evaluate('qaProject().clips')==1
 print('PASS named browser save first despite newer drafts; real audio reopened',flush=True)
 with q.expect_download() as dl:q.locator('#projectBackup').evaluate('e=>e.click()')
 local='/tmp/dub-catalog-kept-named.dub';dl.value.save_as(local)
 c.close()
 c=b.new_context(viewport={'width':1260,'height':900});q=c.new_page()
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=source+hook,content_type='application/javascript'))
 q.goto(url);q.wait_for_function('typeof qaProject==="function"')
 q.locator('[aria-controls=commands-file]').click();q.locator('#projectOpen').click()
 q.locator('#projectImportFile').set_input_files(local)
 q.wait_for_function('!document.querySelector("#projectHub").open&&qaProject().name==="Kept Named QA"')
 q.locator('[aria-controls=commands-file]').click();q.locator('#projectOpen').click()
 expect(q.locator('#projectAll optgroup[label="Named saves"] option')).to_have_text(['Kept Named QA'])
 assert q.evaluate('qaProject().clips')==1
 print('PASS selected device backup added to named browser catalog in fresh storage',flush=True)
 b.close()

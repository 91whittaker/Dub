import sys,os
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 q=b.new_page()
 q.goto(sys.argv[1],wait_until='domcontentloaded')
 source=q.evaluate("""async()=>{
 const {writeLocalDraft,localDraftId}=await import('./local-sessions-midi-picker.js');
 const {captureTemplate}=await import('./session-templates-midi-picker.js');
 const {stripData}=await import('./routing-build407.js');
 const tracks=['Top','Middle','Bottom'].map((name,i)=>stripData(i+1,name,'track'));
 tracks.forEach((t,i)=>{
  const buf=new AudioBuffer({length:24000,numberOfChannels:1,sampleRate:48000});
  for(let j=0;j<buf.length;j++)buf.getChannelData(0)[j]=.1*Math.sin(Math.PI*2*(440+i*220)*j/48000);
  t.clips=[{name:t.name+'.wav',buffer:buf,at:i*.6,from:.05,length:.25}];
  if(i===0)t.clips.push({name:'Top edited region',buffer:buf,at:.3,from:.2,length:.25});
 });
 const setup=captureTemplate({tracks,auxes:[],buses:[],main:stripData('main','Master','main'),bpm:120,meter:'4/4'});
 const row=await writeLocalDraft(localDraftId(),'QA clean draft',setup,tracks,{zoom:92});
 sessionStorage.setItem('dub-tab-saved-project',row.id);
 localStorage.setItem('dub-last-saved-project-v1',row.id);
 return {id:row.id,first:row.draftMedia[0]};
 }""")
 clips=q.locator('#tracks .clip')
 for _ in range(3):
  q.reload(wait_until='domcontentloaded')
  expect(clips).to_have_count(4,timeout=15000)
  assert q.evaluate("sessionStorage.getItem('dub-tab-saved-project')")==source['id']
 print('PASS repeated clean reload retains top shared-audio cuts and all lower clips',flush=True)
 q.evaluate("""async key=>{
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('dub-local-projects-v1');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
 const tx=db.transaction('media','readwrite');const media=tx.objectStore('media'), original=media.get(key);original.onsuccess=()=>{media.put(original.result,'qa-saved:'+key);media.delete(key);};
 await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject});
 }""",source['first'])
 for i in range(2):
  q.reload(wait_until='domcontentloaded')
  expect(clips).to_have_count(2,timeout=15000)
  expect(q.locator('#recoveryState')).to_contain_text('2 clips could not be recovered')
  q.wait_for_timeout(2500)
  assert q.evaluate("sessionStorage.getItem('dub-tab-saved-project')")==source['id'], 'partial draft silently promoted'
 print('PASS partial repair names loss and does not silently promote damaged copy on repeated reload',flush=True)
 q.locator('#projectSaveAs').evaluate('(node)=>node.click()')
 q.locator('#projectName').fill('Recovered partial copy')
 q.locator('#projectName').press('Enter')
 q.wait_for_function("sessionStorage.getItem('dub-tab-saved-project')&&!sessionStorage.getItem('dub-tab-saved-project').startsWith('draft:')")
 q.reload(wait_until='domcontentloaded')
 expect(clips).to_have_count(2,timeout=15000)
 expect(q.locator('#recoveryState')).to_be_hidden()
 # Restore the missing fixture bytes to the untouched original, then prove
 # the original manifest still points at the top track and shared clips.
 q.evaluate("""async ({id,first})=>{
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('dub-local-projects-v1');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
 const tx=db.transaction('media','readwrite'),media=tx.objectStore('media'),original=media.get('qa-saved:'+first);
 original.onsuccess=()=>{media.put(original.result,first);media.delete('qa-saved:'+first);};
 await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject});
 sessionStorage.setItem('dub-tab-saved-project',id);
 }""",source)
 q.reload(wait_until='domcontentloaded')
 expect(clips).to_have_count(4,timeout=15000)
 print('PASS explicit Save As adopts partial copy without modifying original draft',flush=True)

import sys,os
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=['--no-sandbox'])
 q=b.new_page(viewport={'width':1250,'height':870})
 q.goto(sys.argv[1],wait_until='domcontentloaded')
 saved=q.evaluate("""async()=>{
  const {writeLocalDraft,localDraftId,readLocalSession,unpackSession,listLocalSessions}=await import('./local-sessions-midi-picker.js');
  const {captureTemplate}=await import('./session-templates-midi-picker.js');
  const {stripData}=await import('./routing-build407.js');
  const tracks=['Top','Bottom'].map((n,i)=>stripData(i+1,n,'track'));
  function sample(hz){const b=new AudioBuffer({length:24000,numberOfChannels:1,sampleRate:48000});for(let i=0;i<b.length;i++)b.getChannelData(0)[i]=.1*Math.sin(2*Math.PI*hz*i/b.sampleRate);return b;}
  tracks[0].clips=[{name:'Top.wav',at:0,from:0,length:.25,buffer:sample(440)}];
  tracks[1].clips=[{name:'Bottom.wav',at:0,from:0,length:.25,buffer:sample(880)}];
  const setup=captureTemplate({tracks,main:stripData('main','Master','main'),auxes:[],buses:[],bpm:120,meter:'4/4'});
  const id=localDraftId(),one=await writeLocalDraft(id,'QA history',setup,tracks,{zoom:92});
  const original=tracks[0].clips[0].buffer;
  tracks[0].clips[0].buffer=sample(550);tracks[0].clips[0].at=2;
  const two=await writeLocalDraft(id,'QA history',setup,tracks,{zoom:120});
  const rollback=await readLocalSession(id,{recoverDraft:true,revision:one.revision}),old=await unpackSession(rollback.blob);
  if(old.clips[0][0].at!==0||old.clips[0][0].buffer.length!==24000||old.timing.zoom!==92)throw Error('Wrong older version');
  // Force failure while preparing a new media payload, after prior manifest is read.
  tracks[0].clips[0].buffer={length:24000,numberOfChannels:1,sampleRate:48000,duration:.5,getChannelData(){throw Error('QA intentional write failure');}};
  let failed=false;try{await writeLocalDraft(id,'QA failed',setup,tracks,{zoom:300});}catch{failed=true;}
  const rows=await listLocalSessions();if(!failed||rows[0].revision!==two.revision)throw Error('Failed write replaced good version');
  sessionStorage.setItem('dub-tab-saved-project',id);
  localStorage.setItem('dub-last-saved-project-v1',id);
  return {id,one:one.revision,two:two.revision,key:two.draftMedia[0]};
 }""")
 q.reload(wait_until='domcontentloaded')
 expect(q.locator('#tracks .clip')).to_have_count(2,timeout=15000)
 q.evaluate("""async key=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('dub-local-projects-v1');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});const tx=db.transaction('media','readwrite');tx.objectStore('media').delete(key);await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject});}""",saved['key'])
 for _ in range(2):
  q.reload(wait_until='domcontentloaded')
  expect(q.locator('#tracks .clip')).to_have_count(2,timeout=15000)
  expect(q.locator('#recoveryState')).to_contain_text('earlier intact local version')
  q.wait_for_timeout(2000)
  assert q.evaluate("sessionStorage.getItem('dub-tab-saved-project')")==saved['id']
  state=q.evaluate("""async id=>{const {listLocalSessions}=await import('./local-sessions-midi-picker.js');return (await listLocalSessions()).find(r=>r.id===id).revision;}""",saved['id'])
  assert state==saved['two']
 print('PASS failed transaction preserves last checkpoint, corrupt top media falls back to intact older timeline twice without promoting',flush=True)
 q.locator('#projectOpen').evaluate('(node)=>node.click()')
 expect(q.locator('#projectAll option')).to_have_count(2)
 q.locator('#projectAll').select_option(saved['id']+'|'+saved['one'])
 q.locator('#projectAllOpen').click()
 if q.locator('#projectDiscardLeave').is_visible():
  q.locator('#projectDiscardLeave').click()
 expect(q.locator('#tracks .clip')).to_have_count(2,timeout=15000)
 expect(q.locator('#recoveryState')).to_contain_text('earlier intact local version')
 print('PASS user can explicitly choose older local recovery version',flush=True)

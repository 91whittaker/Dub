import sys,os
from playwright.sync_api import sync_playwright,expect,Error
qa="""
globalThis.recQAPunch=()=>startQuickPunch(tracks[1]);globalThis.recQAEnd=()=>finishPunch();globalThis.recQA=()=>({rec:!!recording,saving,stamp:recoveryStamp,dirty:projectStamp()!==recoveryStamp,pass:!!quickPass,clips:tracks.flatMap(t=>t.clips.map(c=>({name:c.name,signal:c.buffer.getChannelData(0).some(v=>Math.abs(v)>.01)})))});
const post=MessagePort.prototype.postMessage;MessagePort.prototype.postMessage=function(message,...args){if(window.holdCompletion&&(message==='stop'||message?.type==='flush'||message?.type==='stop')){const port=this;(window.releaseMessages??=[]).push(()=>post.call(port,message,...args));return;}return post.call(this,message,...args);};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 q=b.new_context(permissions=['microphone'],viewport={'width':1390,'height':900}).new_page()
 q.on("pageerror",lambda error: print(error,flush=True))
 instrumented=q.request.get(sys.argv[1]+"studio-muse-ready.js").text().replace(
  "function receiveQuickFrames(pass,source,data){",
  "function receiveQuickFrames(pass,source,data){if(window.holdCompletion){(window.releaseMessages??=[]).push(()=>receiveQuickFrames(pass,source,data));return;}"
 )+"\n"+qa
 def instrument(route):
  route.fulfill(content_type='text/javascript',body=instrumented)
 q.route('**/studio-muse-ready.js?*',instrument)
 q.goto(sys.argv[1],wait_until='domcontentloaded')
 q.locator('#track-2 button.record').click()
 expect(q.locator('#track-2 button.record')).to_have_attribute('aria-pressed','true')
 quick='quick' in sys.argv[2:]
 if quick:
  q.keyboard.press('Space')
  q.wait_for_function('recQA().pass',timeout=9000)
  q.evaluate('recQAPunch()')
 else:
  q.locator('#rec').click()
 expect(q.locator('#rec')).to_have_attribute('aria-pressed','true')
 q.wait_for_timeout(450)
 q.evaluate('window.holdCompletion=true')
 if quick:
  q.evaluate('recQAEnd()')
  q.wait_for_function('!recQA().rec&&!recQA().saving&&!recQA().clips.length',timeout=5000)
 else:
  q.keyboard.press('Space')
  q.wait_for_function('recQA().rec&&recQA().saving')
 print('before reload',q.evaluate('recQA()'),flush=True)
 alerts=[]
 q.on('dialog',lambda dialog: (alerts.append(dialog.type),dialog.dismiss()))
 try:
  q.reload(wait_until='commit',timeout=2000)
 except Error:
  pass
 print('alerts',alerts,flush=True)
 assert alerts==['beforeunload']
 q.evaluate('window.holdCompletion=false;window.releaseMessages.forEach(send=>send())')
 q.wait_for_function('recQA().clips.some(c=>c.signal)&&!recQA().dirty',timeout=15000)
 expect(q.locator('#recoveryState')).to_have_text('Recorded audio saved in this browser.')
 q.reload(wait_until='domcontentloaded')
 assert alerts==['beforeunload'],alerts
 q.wait_for_function('recQA().clips.some(c=>c.signal)',timeout=15000)
 print('PASS', 'Quick Punch' if quick else 'regular recording', 'survives blocked refresh, capture acknowledgement and real reload',flush=True)
 if not quick:
  # Both tabs must share origin storage, so create lock tab in the test context.
  blocker=q.context.new_page()
  blocker.goto(sys.argv[1],wait_until='domcontentloaded')
  blocker.evaluate("""async () => {
   const d=await new Promise((res,rej)=>{const r=indexedDB.open('dub-local-projects-v1');r.onsuccess=()=>res(r.result);r.onerror=rej;});
   const st=d.transaction(['media','projects'],'readwrite').objectStore('media');
   window.releaseIO=false;
   await new Promise(resolve=>{function stay(){if(!window.releaseIO)st.get('qa-empty').onsuccess=stay;}st.get('qa-empty').onsuccess=()=>{stay();resolve()};});
  }""")
  q.locator('#tracks .clip').first.click()
  q.keyboard.press('Delete')
  q.wait_for_function("!recQA().clips.length&&recQA().dirty",timeout=5000)
  try:
   q.reload(wait_until='commit',timeout=2000)
  except Error:
   pass
  assert alerts==['beforeunload','beforeunload'],alerts
  blocker.evaluate('window.releaseIO=true')
  q.wait_for_function("!recQA().dirty",timeout=15000)
  q.reload(wait_until='domcontentloaded')
  expect(q.locator('#projectHub')).not_to_be_visible()
  expect(q.locator('#tracks .clip')).to_have_count(0)
  assert alerts==['beforeunload','beforeunload'],alerts
  print('PASS deletion of last clip survives pending checkpoint and real reload',flush=True)

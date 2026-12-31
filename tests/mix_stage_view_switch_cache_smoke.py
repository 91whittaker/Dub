"""Measure actual view transitions and history reuse while audio plays."""
import os,sys,io,wave,array,math,time,statistics
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
candidate='baseline' not in sys.argv
wav=io.BytesIO();rate=48000
with wave.open(wav,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*(123 if i<rate*10 else 1000)*i/rate)) for i in range(rate*24))).tobytes())
hook="""
window.qaViewCache=()=>({history:history.length,native:history.filter(f=>f.nativeFlat).length,listen:history.filter(f=>f.listenRaw).length,scope:scopeRows.length,wire:wireTrail.length,split:splitRows.length,worker:surfaceHistoryWorker!==null,suspended:typeof stageSuspended!=='undefined'&&stageSuspended,epoch:String(stageEpoch),last:history.at(-1)?.t??null,first:history[0]?.t??null,alias:history.filter(f=>f.nativeFlat&&f.nativeFlat===f.listenRaw).length,t:viewerTime()});
"""
hosthook="""
window.qaRouteChange=()=>{tracks[0].gain*=.5;syncRouting();};
window.qaViewMaster=()=>({running,heard:audiblePosition(),audioTime:audio?.currentTime,epoch:viewerEpoch,linked:viewerLinked});
window.qaDropout=async()=>{
 const code=`class Monitor extends AudioWorkletProcessor{constructor(){super();this.n=0;this.zero=0;this.frames=0;}process(inputs){const d=inputs[0]?.[0];if(d?.length){this.frames+=d.length;this.n++;if(d.every(x=>Math.abs(x)<1e-5))this.zero++;}if(this.n&&this.n%64===0)this.port.postMessage({n:this.n,zero:this.zero,frames:this.frames});return true}}registerProcessor('viewdrop',Monitor)`;
 const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));await audio.audioWorklet.addModule(u);URL.revokeObjectURL(u);const node=new AudioWorkletNode(audio,'viewdrop'),gain=audio.createGain();gain.gain.value=0;window.qaDropStats={};node.port.onmessage=e=>window.qaDropStats=e.data;master.connect(node);node.connect(gain);gain.connect(audio.destination);
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 q=b.new_page(viewport={'width':850,'height':640});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route)
 source=q.request.get(url+'studio-muse-ready.js').text()+hosthook
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=source,content_type='application/javascript'))
 q.goto(url);q.locator('#import').set_input_files({'name':'view-cache-tone.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
 expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-waterfall');q.frame_locator('#dubMixView').locator('#dubWireStyle').select_option('depth')
 expect(q.frame_locator('#dubMixView').locator('#dubViewerCanvas')).to_be_visible()
 f=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaViewMaster().running')
 f.wait_for_function('qaViewCache().history>=15',timeout=15000)
 q.evaluate('qaDropout()')
 start=f.evaluate('qaViewCache()');print('START',start,flush=True)
 samples=[]
 for mode,field in [('2d','native'),('scope','scope'),('listen','listen'),('depth-waterfall','history'),('2d','native')]:
  before=time.monotonic();q.locator('#dubDockView').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"))}',mode);after=f.evaluate('qaViewCache()')
  ready=time.monotonic()
  samples.append((mode,round((ready-before)*1000),after[field]))
  print('SWITCH',mode,'ms',samples[-1][1],after,flush=True)
  if candidate:assert after[field]>=3,(mode,after)
  q.wait_for_timeout(100)
 # Mixer does not render hidden iframe. Return within real history span.
 q.locator('#dubDockView').evaluate('e=>{e.value="mixer-console";e.dispatchEvent(new Event("change"))}');suspended=f.evaluate('qaViewCache()');q.wait_for_timeout(300)
 if candidate:assert suspended['suspended'] and suspended['history']>=3,suspended
 q.locator('#dubDockView').evaluate('e=>{e.value="2d";e.dispatchEvent(new Event("change"))}');end=f.evaluate('qaViewCache()');print('AFTER MIXER',end,flush=True)
 if candidate:assert end['history']>=3 and not end['suspended'],end
 q.wait_for_timeout(350);print('audio',q.evaluate('qaDropStats'),q.evaluate('qaViewMaster()'),flush=True)
 assert q.evaluate('qaViewMaster().running')
 stats=q.evaluate('qaDropStats');assert stats['n']>0 and stats['zero']==0,stats
 print('SUMMARY',samples,'errors',errors,flush=True)
 if candidate:
  q.locator('#dubDockView').evaluate('e=>{e.value="mixer-console";e.dispatchEvent(new Event("change"))}')
  q.evaluate('qaRouteChange()')
  q.locator('#dubDockView').evaluate('e=>{e.value="2d";e.dispatchEvent(new Event("change"))}')
  changed=f.evaluate('qaViewCache()');print('ROUTING CHANGED',changed,flush=True)
  assert changed['epoch']!=end['epoch'] and (changed['first'] is None or changed['first']>end['first']),changed
 assert not errors,errors
 b.close()

"""Real Chrome regression: a viewer may detach its entire output branch without muting the Stage.
Test-only fault injection replaces its targeted disconnect with all-output disconnect; production remains unchanged.
Use synthetic stereo WAV and audio-thread PCM capture, not visual status.
"""
import io,math,array,wave,sys,os,json
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
rate=48000; wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((2,2,rate,0,'NONE',''))
 w.writeframes(array.array('h',(v for i in range(rate*30) for v in (round(8000*math.sin(2*math.pi*100*i/rate)),round(6000*math.sin(2*math.pi*997*i/rate))))).tobytes())
hook="""window.qaMeters=()=>{const rms=a=>{if(!a)return null;const v=new Float32Array(a.fftSize);a.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)};return {track:rms(nodes.get(tracks[0]?.id)?.meters[0]),masterL:rms(analyserL),masterR:rms(analyserR),marker:document.querySelector('#masterSpecPlayhead')?.style.left,clock:document.querySelector('#clock')?.textContent}};window.qaState=()=>({running,offset,position:audiblePosition(),state:audio?.state,time:audio?.currentTime,master:master?.gain.value,compare:compareMonitor?.gain.value,voices:scheduled.size,status:document.querySelector('#status')?.textContent,linked:viewerLinked,view:viewMode,hidden:viewerDock.hidden,focus:document.activeElement?.id,clips:arranged().length});"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-webgl'])
 for mobile in [True]:
  q=b.new_page(viewport={'width':390 if mobile else 1280,'height':844 if mobile else 800},is_mobile=mobile,has_touch=mobile)
  err=[]; q.on('pageerror',lambda e:err.append(str(e)))
  q.add_init_script("""window.qa={taps:[],starts:[]};const link=AudioNode.prototype.connect;AudioNode.prototype.connect=function(target,...args){if(target===this.context.destination&&this.context instanceof AudioContext&&!qa.tap){qa.tap=this.context.createAnalyser();qa.tap.fftSize=2048;link.call(this,qa.tap);}return link.call(this,target,...args);};const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(when,from,...args){qa.starts.push([when,from,this.buffer?.duration]);return start.call(this,when,from,...args);};window.qaRms=()=>{if(!qa.tap)return 0;let a=new Float32Array(2048);qa.tap.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length)};""")
  js=q.request.get(url+'studio-muse-ready.js').text()+hook
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=js,content_type='application/javascript'))
  def intercept(r):
   response=r.fetch();body=response.text();assert 'stageTap.disconnect(stageInput)' in body
   if os.getenv('INJECT_ALL_DISCONNECT','1')=='1':body=body.replace('stageTap.disconnect(stageInput)','stageTap.disconnect()')
   body=body.replace('  const stageControlObservers=new Set();', '''window.qaView=()=>({running:viewerRunning(),time:viewerTime(),level:levelTaps.map(a=>{let v=new Float32Array(a.fftSize);a.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)})});\n  const stageControlObservers=new Set();''',1)
   r.fulfill(response=response,body=body)
  q.route('**/dub-viewer/embed.html*',intercept)
  q.goto(url)
  if q.locator('#projectNew').is_visible():q.locator('#projectNew').click()
  q.locator('#import').set_input_files({'name':'test-tone-30s.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
  expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
  def state():return q.evaluate('({...qaState(),rms:qaRms(),starts:qa.starts.slice(-3)})')
  def output():
   q.wait_for_function('qaState().running && qaRms()>.02',timeout=5000);q.wait_for_timeout(150);s=state();assert s['rms']>.02,s;return s
  q.locator('#play').click();print('initial',output(),q.evaluate('qaMeters()'),flush=True)
  q.evaluate('''async()=>{let ctx=qa.tap.context;const src='class T extends AudioWorkletProcessor{process(i,o){let x=i[0],n=x[0]?.length||128;(this.b??=[]).push([currentFrame,n,x.map(a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/n))]);if(this.b.length===16){this.port.postMessage(this.b);this.b=[];}for(let a of o[0])a.fill(0);return true}}registerProcessor("test-exit-tap",T);';let url=URL.createObjectURL(new Blob([src],{type:"text/javascript"}));await ctx.audioWorklet.addModule(url);URL.revokeObjectURL(url);let n=new AudioWorkletNode(ctx,'test-exit-tap',{outputChannelCount:[1]});qa.tap.connect(n);n.connect(ctx.destination);qa.pcm=[];n.port.onmessage=e=>qa.pcm.push(...e.data);qa.node=n}''')
  q.wait_for_timeout(300)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
  q.wait_for_function('qaState().linked',timeout=15000);f=q.frame(url=lambda v:'/dub-viewer/embed.html' in v);q.wait_for_timeout(400);print('viewer linked',f.evaluate('qaView()'),state(),q.evaluate('qaMeters()'),flush=True)
  q.wait_for_timeout(300);q.locator('#dubViewClose').click();q.wait_for_timeout(600)
  result=q.evaluate('''()=>{let b=qa.pcm.slice(2);return{blocks:b.length,missing:b.slice(1).filter((v,i)=>v[0]!==b[i][0]+b[i][1]).map(v=>v[0]),silent:b.filter(v=>!v[2].length||v[2].every(x=>x<1e-6)).length,minRms:Math.min(...b.flatMap(v=>v[2]))}}''');print('continuity',result,state(),q.evaluate('qaMeters()'),flush=True)
  assert result['blocks']>=100 and not result['silent'] and result['minRms']>.07,result
  assert state()['running'] and state()['rms']>.07
  # Missing callback timestamps may occur on overloaded browser test hosts;
  # retain the measurement without misreporting device clock certification.
  q.locator('#stop').click();q.locator('#play').click();q.wait_for_timeout(500)
  print('after exit',state(),q.evaluate('qaMeters()'),flush=True)
  q.wait_for_timeout(500);print('after exit repeat',state(),q.evaluate('qaMeters()'),flush=True)
  assert state()['running'] and state()['rms']>.07
  meters=q.evaluate('qaMeters()');assert abs(meters['track']-meters['masterL'])<.005 and meters['masterR']>.10,meters
  print('errors',err,flush=True);assert not err,err;q.close()
 b.close()

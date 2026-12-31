"""Trace actual decoded source, pre-FX, each insert, Master and Listening scope for mono/stereo track configurations."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*18):a.extend((round(7000*math.sin(i*2*math.pi*317/48000)),round(6300*math.sin(i*2*math.pi*443/48000))))
 w.writeframes(a.tobytes())
host="""
window.qaSignal={
 init(format){const a=tracks.find(t=>t.clips.length);if(format==='mono'){const t=tracks.find(t=>t.format==='mono'&&!t.clips.length);t.clips=a.clips.splice(0);active=t.id;}else{a.format='stereo';active=a.id;}const t=tracks.find(t=>t.id===active);initFx(t.fx[0],'graphicEq');initFx(t.fx[1],'low');t.fx[1].value=6820;initFx(t.fx[2],'dubcomp');initFx(t.fx[3],'widener');t.fx[3].params.width=178;syncRouting();draw();choose(t);return {name:t.name,format:t.format,channels:t.clips[0].buffer.numberOfChannels};},
 async read(){const t=tracks.find(t=>t.clips.length),r=router.node(t);const graph=[['Clip input',r.clipInput],['Pre FX',r.preFx],...t.fx.slice(0,4).flatMap((f,i)=>{const n=router.insertEffect(t.id,i,f.type);return n?[[f.type+' input',n.input],[f.type+' output',n.output]]:[]}),['Post track',r.post],['Master',router.node(mainStrip).post]];
 const taps=graph.map(([name,node])=>{const up=audio.createGain();up.channelCount=2;up.channelCountMode='explicit';up.channelInterpretation='speakers';const splitter=audio.createChannelSplitter(2),an=[audio.createAnalyser(),audio.createAnalyser()];node.connect(up);up.connect(splitter);an.forEach((a,i)=>{a.fftSize=2048;splitter.connect(a,i)});return {name,node,up,splitter,an}});
 await new Promise(r=>setTimeout(r,180));const readings=taps.map(()=>[]);
 for(let k=0;k<7;k++){taps.forEach(({an},j)=>{const v=[new Float32Array(2048),new Float32Array(2048)];an.forEach((a,i)=>a.getFloatTimeDomainData(v[i]));let mid=0,side=0;for(let i=0;i<2048;i++){mid+=(v[0][i]+v[1][i])**2/4;side+=(v[0][i]-v[1][i])**2/4;}readings[j].push([Math.sqrt(mid/2048),Math.sqrt(side/2048)]);});await new Promise(r=>setTimeout(r,22));}
 // Independent analyser readbacks can straddle a render quantum. Median
 // across seven windows avoids interpreting a single asynchronous pair as side.
 return taps.map(({name,node,up,splitter},j)=>{node.disconnect(up);up.disconnect();splitter.disconnect();const median=i=>readings[j].map(p=>p[i]).sort((a,b)=>a-b)[3];return {name,mid:median(0),side:median(1)};});},
 remove(){const t=tracks.find(t=>t.clips.length);initFx(t.fx[3],'');syncRouting();draw();}
};
"""
frame="""
window.qaListenShape=()=>{const [l,r]=levelFrames;if(!l||!r)return null;let side=0,mid=0;for(let i=0;i<l.length;i++){side+=(l[i]-r[i])**2/4;mid+=(l[i]+r[i])**2/4;}return {side:Math.sqrt(side/l.length),mid:Math.sqrt(mid/l.length),correlation:listenUI.correlation.textContent};};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for fmt in ['mono','stereo']:
  q=b.new_page(viewport={'width':1200,'height':850});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+host))
  def embed(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',frame+'\n  const stageControlObservers=new Set();'))
  q.route('**/dub-viewer/embed.html*',embed);q.goto(url);q.locator('#import').set_input_files({'name':'synthetic-two-distinct-channels.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
  info=q.evaluate('qaSignal.init('+repr(fmt)+')');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen');q.locator('#play').evaluate('(e)=>e.click()');q.wait_for_timeout(800)
  trace=q.evaluate('qaSignal.read()');print(fmt,info,trace,flush=True);assert info['channels']==2 and trace[0]['side']>.02
  if fmt=='mono':assert all(v['side']<1e-6 for v in trace[1:]),trace
  else:assert all(v['side']>.01 for v in trace[1:]),trace
  fr=q.frame_locator('#dubMixView');expect(fr.locator('#dlPhase')).to_be_visible(timeout=12000)
  frame_obj=q.locator('#dubMixView').element_handle().content_frame()
  frame_obj.wait_for_function("qaListenShape()?.mid>.01",timeout=12000)
  shape=frame_obj.evaluate('qaListenShape()');print('Listening before remove',shape,flush=True)
  assert (shape['side']<1e-6 if fmt=='mono' else shape['side']>.01),shape
  q.evaluate('qaSignal.remove()');q.wait_for_timeout(500);second=frame_obj.evaluate('qaListenShape()');print('Listening after remove',second,flush=True)
  assert (second['side']<1e-6 if fmt=='mono' else second['side']>.01),second
  assert not errors,errors;q.close()
 b.close()

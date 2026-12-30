from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import io,wave,math,struct,json,time,os
root=Path(__file__).parent; static=Path(os.environ.get('DUB_QA_STATIC',str(root.parent.parent/'app/static')))
# test-only instrumentation; no production source exposure or modifications
inject='''
;window.qaStudio={stats:{},enabled:false,seek(seconds){loc(seconds);},setupLoop(){loc(0);setEditCursor(0,false,false);setLoopBoundary('start');setEditCursor(.25,false,false);setLoopBoundary('end');return setLoopEnabled(true);},seed(){
 while(tracks.length<8)newTrack('Synthetic QA '+tracks.length,'stereo');
 for(let j=0;j<8;j++){const t=tracks[j],rate=48000,len=rate*24,b=new AudioBuffer({length:len,sampleRate:rate,numberOfChannels:2});
 for(let c=0;c<2;c++){const a=b.getChannelData(c);for(let i=0;i<len;i++)a[i]=.03*Math.sin(i*2*Math.PI*600/rate);}
 t.clips=[{at:0,buffer:b,name:'QA '+j,from:0,length:24}];t.format='stereo';t.gain=1;
 }
 draw();return tracks.length;
},async probe(){
 if(!audio)throw Error('no audio');
 await audio.audioWorklet.addModule('./qa-probe.js');
 const p=new AudioWorkletNode(audio,'qa-playback-probe',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2]});
 this.signal=[];p.port.onmessage=e=>this.signal.push(...e.data);compareMonitor.connect(p);p.connect(audio.destination);
},snapshot(){let p=performance.now();return {wall:p,clock:audio?.currentTime,rate:audio?.sampleRate,origin,alignment:playbackAlignment,running,scheduled:scheduled.size,signal:this.signal?.slice()??[],analyserReads:window.qaReads,stats:structuredClone(this.stats),meterCount:consoleControls.size,view:viewMode};}};
for(const [name,get,set] of [
 ['paint',()=>paint,f=>paint=f],['drawTrackDb',()=>drawTrackDb,f=>drawTrackDb=f],
 ['paintOutputMeter',()=>paintOutputMeter,f=>paintOutputMeter=f],['samplePeak',()=>samplePeak,f=>samplePeak=f],
 ['renderMixerConsole',()=>renderMixerConsole,f=>renderMixerConsole=f],['drawDeskCords',()=>drawDeskCords,f=>drawDeskCords=f],
 ['animateDeskSway',()=>animateDeskSway,f=>animateDeskSway=f],['serviceSessionClock',()=>serviceSessionClock,f=>serviceSessionClock=f],
 ['engine',()=>engine,f=>engine=f],['saveLocalRecovery',()=>saveLocalRecovery,f=>saveLocalRecovery=f]
]){const old=get();set(function(...args){if(!qaStudio.enabled)return old(...args);const before=performance.now();try{return old(...args)}finally{const v=qaStudio.stats[name]??={count:0,ms:0,max:0};const dt=performance.now()-before;v.count++;v.ms+=dt;v.max=Math.max(v.max,dt);}});}
'''
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**k):super().__init__(*a,directory=static,**k)
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path.startswith('/mix-stage/studio-muse-ready.js'):
   s=(Path(os.environ.get('DUB_QA_STUDIO',str(static/'mix-stage/studio-muse-ready.js')))).read_text()+inject;b=s.encode()
  elif self.path.startswith('/mix-stage/qa-probe.js'):b=(root/'qa-probe.js').read_bytes()
  else:return super().do_GET()
  self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(b)
http=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=http.serve_forever,daemon=True).start()
def tone():
 f=io.BytesIO();rate=48000
 with wave.open(f,'wb') as w:
  w.setparams((2,2,rate,0,'NONE',''))
  data=b''.join(struct.pack('<hh',round(1000*math.sin(2*math.pi*600*i/rate)),round(1000*math.sin(2*math.pi*600*i/rate))) for i in range(rate))
  w.writeframes(data*40)
 return f.getvalue()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('DUB_QA_CHROMIUM') or None,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1360,'height':850})
 err=[];q.on('pageerror',lambda e:(err.append(str(e)),print('PAGEERROR',str(e),flush=True)))
 origin=f'http://127.0.0.1:{http.server_port}';q.route('**/*',lambda r:r.continue_() if r.request.url.startswith((origin,'blob:','data:')) else r.abort());q.add_init_script('''window.qaReads=0;const old=AnalyserNode.prototype.getFloatTimeDomainData;AnalyserNode.prototype.getFloatTimeDomainData=function(a){qaReads++;return old.call(this,a)};''');q.goto(origin+'/mix-stage/',wait_until='domcontentloaded',timeout=12000)
 if q.locator('#projectNew').is_visible():q.locator('#projectNew').click()
 print('loaded',flush=True);q.wait_for_function('window.qaStudio!==undefined')
 import tempfile;fixture_dir=tempfile.TemporaryDirectory(prefix='dub-qa-wavs-');fdir=Path(fixture_dir.name);first=fdir/'fixture-0.wav';first.write_bytes(tone())
 for i in range(1,8):
  alias=fdir/f'fixture-{i}.wav'
  if alias.exists():alias.unlink()
  os.link(first,alias)
 q.locator('#import').set_input_files([str(fdir/f'fixture-{i}.wav') for i in range(8)])
 print('import dispatched',flush=True)
 q.wait_for_function("document.querySelectorAll('#tracks .clip').length===8",timeout=60000)
 q.wait_for_function("document.querySelector('#importBtn').textContent==='Import'",timeout=60000);print('import done',flush=True)
 print('loop set',q.evaluate('qaStudio.setupLoop()'),flush=True)
 q.locator('#play').click();q.wait_for_function('window.qaStudio?.snapshot().running');q.evaluate('qaStudio.probe()')
 q.wait_for_timeout(650);a=q.evaluate('qaStudio.snapshot()')
 q.wait_for_timeout(5000);z=q.evaluate('qaStudio.snapshot()')
 rows=[v for v in z['signal'] if v[0]/z['rate']>a['clock']+.1 and v[0]/z['rate']<z['clock']-.1]
 print(json.dumps({'rate':z['rate'],'clockRatio':(z['clock']-a['clock'])/(.001*(z['wall']-a['wall'])),'blocks':len(rows),'zeros':sum(x[1]<.0001 for x in rows),'noInput':sum(x[2]==0 for x in rows),'callbackGaps':sum(b[3]-a[3]!=1 for a,b in zip(rows,rows[1:])),'gaps':[[a,b,b[0]-a[0]] for a,b in zip(rows,rows[1:]) if b[0]-a[0]!=128],'state':z['running'],'errors':err}),flush=True)
 b.close()

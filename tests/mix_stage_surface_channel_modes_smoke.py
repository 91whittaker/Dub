"""Surface actual channel selection, mirror geometry and mono-sum regression; generated tones only."""
import os,sys,json
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/dub-viewer/embed.html'
hook="""window.qaSurfaceMode=()=>{
 const top=splitFront?.rows?.[Number(splitReversed)];
 return {active:splitActive(),right:splitReversed,mirror:splitMirrored,peak:top?.peaks?.[0]?.[0]??null,
 monoPeaks:history.at(-1)?.peaks??null,frontt:splitFront?.t??null,
 rows:splitRows.length,lower:surfaceGPU?.lowerCount??null,gpu:!!surfaceGPU&&!surfaceGPU.el.hidden,
 worker:window.qaWorkerSides??null,canvasSides:window.qaCanvasSides??null,
 room:!splitRoom.hidden,flip:splitFlip.disabled,mirrorDisabled:splitMirror.disabled,
 h:splitOverlay.height,base:canvas.getBoundingClientRect().height};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1100,'height':760});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  response=r.fetch();s=response.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();')
  s=s.replace("if(paintSurfaceHistoryWorker({w,h,baseH,rows:workerRows","window.qaWorkerSides=workerFronts.map(f=>f.below);\n      if(paintSurfaceHistoryWorker({w,h,baseH,rows:workerRows")
  s=s.replace("for(const sign of (splitMirrored?[-1,1]:[1])){","window.qaCanvasSides=splitMirrored?[-1,1]:[1];\n      for(const sign of (splitMirrored?[-1,1]:[1])){")
  r.fulfill(response=response,body=s)
 q.route('**/dub-viewer/embed.html*',route);q.goto(url)
 q.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const merge=ctx.createChannelMerger(2),amp=ctx.createGain();amp.gain.value=.2;merge.connect(amp);
 [117,2500].forEach((hz,ch)=>{const o=ctx.createOscillator();o.frequency.value=hz;o.connect(merge,0,ch);o.start();});
 window.qaAudio={ctx,amp,running:true,at:0,epoch:1};dubMixViewer.setView('depth-surface');dubMixViewer.attach({tap:amp,clock:()=>({seconds:qaAudio.running?ctx.currentTime:qaAudio.at,duration:30,running:qaAudio.running,epoch:qaAudio.epoch}),preview:async t=>{
 const rate=48000,base=Math.max(0,Math.floor((t-7)*rate)),end=Math.round(t*rate)+1;
 const channels=[0,1].map(side=>Float32Array.from({length:end-base},(_,i)=>{
 const sec=(base+i)/rate,hz=sec<10?(side?2500:117):(side?1800:300);return .2*Math.sin(2*Math.PI*hz*sec);
 }));
 return {rate,base,revision:1,channels};
 }});}""")
 q.wait_for_function("qaSurfaceMode().active&&Math.abs(qaSurfaceMode().peak-117)<5&&qaSurfaceMode().rows>5",timeout=20000)
 def shape(mirrored):
  q.wait_for_function("""m=>{const a=qaSurfaceMode();return a.room===m&&(a.gpu?(m?a.lower>0:a.lower===0):a.worker?(a.worker.includes(true)===m):a.canvasSides?.includes(-1)===m)}""",arg=mirrored,timeout=15000)
  s=q.evaluate('qaSurfaceMode()');print(json.dumps(s),flush=True)
  assert s['room']==mirrored
  return s
 expect(q.locator('#dubSurfaceMirror')).to_have_attribute('aria-pressed','false')
 expect(q.locator('#dubSurfaceSplit')).to_have_attribute('aria-pressed','false')
 shape(False)
 q.locator('#dubSurfaceFlip').click();q.wait_for_function("qaSurfaceMode().right&&Math.abs(qaSurfaceMode().peak-2500)<7")
 q.locator('#dubSurfaceMirror').click();shape(True)
 q.evaluate("qaAudio.at=qaAudio.ctx.currentTime;qaAudio.running=false;dubMixViewer.sync()")
 q.wait_for_timeout(300);before=q.evaluate('qaSurfaceMode()')
 q.locator('#dubSurfaceFlip').click();q.wait_for_function("!qaSurfaceMode().right&&Math.abs(qaSurfaceMode().peak-117)<5")
 q.locator('#dubSurfaceMirror').click();after=shape(False)
 assert abs(before['frontt']-after['frontt'])<.2,(before,after)
 q.locator('#dubSurfaceSplit').click();expect(q.locator('#dubSurfaceSplit')).to_have_attribute('aria-pressed','true')
 q.wait_for_function("!qaSurfaceMode().active&&qaSurfaceMode().flip&&qaSurfaceMode().mirrorDisabled")
 mono=q.evaluate('qaSurfaceMode()');print('mono',json.dumps(mono),flush=True)
 q.locator('#dubSurfaceSplit').click();q.wait_for_function("qaSurfaceMode().active&&Math.abs(qaSurfaceMode().peak-117)<5");shape(False)
 q.evaluate("qaAudio.running=true;dubMixViewer.sync()")
 q.locator('#dubSurfaceFlip').click();q.wait_for_function("qaSurfaceMode().right&&Math.abs(qaSurfaceMode().peak-2500)<7")
 q.locator('#dubSurfaceMirror').click();shape(True)
 q.evaluate("qaAudio.running=false;qaAudio.at=15;qaAudio.epoch++;dubMixViewer.sync()")
 q.wait_for_function("qaSurfaceMode().right&&Math.abs(qaSurfaceMode().peak-1800)<7&&Math.abs(qaSurfaceMode().frontt-15)<.01",timeout=25000)
 q.locator('#dubSurfaceFlip').click();q.wait_for_function("!qaSurfaceMode().right&&Math.abs(qaSurfaceMode().peak-300)<7");shape(True)
 q.evaluate("qaAudio.at=5;qaAudio.epoch++;dubMixViewer.sync()")
 q.wait_for_function("!qaSurfaceMode().right&&Math.abs(qaSurfaceMode().peak-117)<5&&Math.abs(qaSurfaceMode().frontt-5)<.01",timeout=25000)
 q.locator('#dubSurfaceFlip').click();q.wait_for_function("qaSurfaceMode().right&&Math.abs(qaSurfaceMode().peak-2500)<7");shape(True)
 assert not errors,errors
 print('PASS default single real L, Flip real R, independent Mirror; paused/playing transitions retained history',flush=True)
 b.close()

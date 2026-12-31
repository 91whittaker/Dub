"""Evaluate same actual measured PCM rows and real gap in baseline and atlas renderer."""
import os,sys,base64,io
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
hook="""window.qaAtlasRaster=async()=>{
 const rate=48000,dt=1000,worker=new Worker('./listen-history-worker.js?v=hd-multires1'),frames=[];
 const n=rate*7;const x=Float32Array.from({length:n},(_,i)=>{const t=i/rate;return .25*Math.sin(2*Math.PI*93*t)+.12*Math.sin(2*Math.PI*100*t)+(t%1<.12?.27*Math.sin(2*Math.PI*7010*t):0)});
 const done=new Promise(resolve=>worker.onmessage=({data:d})=>{const t=d.end/rate;if(t<2.1||t>2.65)frames.push({t,nativeFlat:d.raw,listenPCM:true});if(d.end===n)resolve()});
 worker.postMessage({reset:true,generation:1,rate,hd:true});
 for(let i=0;i<n;i+=dt){let pcm=x.slice(i,i+dt);worker.postMessage({generation:1,rate,first:i,end:i+pcm.length,pcm},[pcm.buffer])}
 await done;worker.terminate();
 const p={x:0,y:0,w:900,h:500},axis=spectrumAxis(),from=1,end=7;
 paintNativeFlat(p,frames,axis,from,end);
 const first=nativeFlatDraw.raster.toDataURL();
 const at=performance.now();for(let i=0;i<15;i++)paintNativeFlat(p,frames,axis,from,end);nativeFlatDraw.g.getImageData(0,0,1,1);return {first,ms:(performance.now()-at)/15,frames:frames.length,dimensions:[nativeFlatDraw.w,nativeFlatDraw.h]};
 };"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 arrays=[]
 for label,base in [('baseline',sys.argv[1]),('candidate',sys.argv[2])]:
  q=b.new_page(viewport={'width':1100,'height':800});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   rr=r.fetch();r.fulfill(response=rr,body=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',route);q.goto(base.rstrip('/')+'/dub-viewer/embed.html');q.wait_for_function('!!window.dubMixViewer')
  q.evaluate("dubMixViewer.setView('2d');dubMixViewer.setColor('rainbow')")
  d=q.evaluate('qaAtlasRaster()');png=base64.b64decode(d.pop('first').split(',')[1]);open(f'/tmp/dub-hd-atlas-{label}-exact.png','wb').write(png)
  a=np.array(Image.open(io.BytesIO(png)).convert('RGBA'));arrays.append(a);print(label,d,flush=True);assert not errors,errors
  # t2.1..2.65 deliberately removed measured rows: same true gap, transparent.
  assert np.all(a[:,180:220,:]==[8,15,27,255]),a[:,180:220,:].max()
  q.close()
 a,b0=arrays;delta=np.abs(a.astype(int)-b0.astype(int));print('pixel delta',{'fraction_exact':float(np.mean(np.all(delta==0,axis=2))),'mae':float(delta[:,:,:3].mean()),'p95':float(np.percentile(delta[:,:,:3],95)),'alphaDifferent':int(np.sum(a[:,:,3]!=b0[:,:,3]))},flush=True)
 assert float(delta[:,:,:3].mean())<2.5 and np.percentile(delta[:,:,:3],95)<=5
 b.close()

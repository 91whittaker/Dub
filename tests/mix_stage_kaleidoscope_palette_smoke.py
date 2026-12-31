"""Pixel check: Heat has no other chromatic pigments; Rainbow spans full hue range."""
import os,sys,io,numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
base=sys.argv[1].rstrip('/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':780,'height':600},device_scale_factor=.65)
 q.route('**/color-fixture.html',lambda r:r.fulfill(body='<style>body{margin:0}#audioViewer{width:780px;height:580px;display:flex;flex-direction:column}</style><link rel="stylesheet" href="./dub-viewer/kaleidoscope-viewer.css"><div id="audioViewer" data-fit-hosted="kaleidoscope"></div><script src="./dub-viewer/kaleidoscope-viewer.js"></script>',content_type='text/html'))
 q.goto(base+'/color-fixture.html')
 q.evaluate("""async()=>{let c=new AudioContext({sampleRate:48000});await c.resume();let g=c.createGain();for(let hz of [27,75,130,260,500,1000,2000,4000,8000,15000]){const o=c.createOscillator(),a=c.createGain();a.gain.value=.075;o.frequency.value=hz;o.connect(a);a.connect(g);o.start();}window.qaPal='rainbow';window.qaView=DubKaleidoscopeView.mount(document.querySelector('#audioViewer'),{tap:()=>g,palette:()=>qaPal,clock:()=>({seconds:c.currentTime,bpm:120,gridIndex:c.currentTime*2,running:true,epoch:1})});qaView.setActive(true)}""")
 q.wait_for_function("qaView.stats().renderer==='WebGL' && qaView.stats().measured && qaView.stats().historyRows>=8",timeout=30000)
 canvas=q.locator('#dubKaleidoscopeView canvas')
 def rgb():return np.asarray(Image.open(io.BytesIO(canvas.screenshot())).convert('RGB'))
 img=rgb();hsv=np.asarray(Image.fromarray(img).convert('HSV'));h=hsv[:,:,0].astype(float)*360/255;mask=(hsv[:,:,1]>120)&(hsv[:,:,2]>38)
 ranges=[(0,15),(15,45),(45,80),(80,160),(160,210),(210,260),(260,320)]
 counts=[int(np.sum(mask&(h>=lo)&(h<hi))) for lo,hi in ranges];counts[0]+=int(np.sum(mask&(h>=345)))
 print('rainbow hue pixels',counts,flush=True);assert min(counts)>10,counts
 prior=q.evaluate('qaView.stats().drawCount');q.evaluate("qaPal='heat'");q.wait_for_function('(n)=>qaView.stats().palette==="heat"&&qaView.stats().drawCount>=n+3',arg=prior,timeout=30000)
 img=rgb();Image.fromarray(img).save('/tmp/kaleido-heat-proof.png');img=img[3:-3,3:-3];mask=np.max(img,axis=2)>30
 print('heat max blue',int(img[:,:,2][mask].max()),'visible pixels',int(mask.sum()),flush=True)
 print('blue px',int((img[:,:,2][mask]>2).sum()),'max RGB',img[mask].max(axis=0),flush=True);assert mask.sum()>100 and img[:,:,2][mask].max()<3
 b.close()

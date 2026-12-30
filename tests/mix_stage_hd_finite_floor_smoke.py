"""Preserve finite weak FFT values; do not paint absent or exactly silent cells."""
import os,sys
from playwright.sync_api import sync_playwright,expect
hook="""
window.qaHDFloor=()=>{
 const axis=spectrumAxis(),rows=[];
 const hz=[20,50,100,500,1000,2000,5000,10000,15000,20000];
 const raw=v=>v-fftBinOffset;
 const row=(t,levels)=>({t,nativeFlat:Float32Array.from(hz.flatMap((f,i)=>[f,raw(levels[i])]))});
 for(const t of [0,.06,.12])rows.push(row(t,hz.map((f)=>f<100?-85:f>5000?-95:-25)));
 // 0.8s is a true missing interval. Then exact silence and measured strong signal.
 for(const t of [1,1.06,1.12])rows.push(row(t,hz.map(()=>-Infinity)));
 for(const t of [1.18,1.24,1.30])rows.push(row(t,hz.map(()=>-20)));
 paintNativeFlat({x:0,y:0,w:600,h:220},rows,axis,-.02,1.32);
 const d=nativeFlatDraw,at=(t,f)=>Array.from(d.g.getImageData(Math.floor((t+.02)/1.34*d.w),Math.min(d.h-1,Math.floor((1-frequencyPosition(f,axis))*d.h)),1,1).data);
 const points={quietBass:at(.06,50),quietTreble:at(.06,15000),strong:at(.06,1000),missing:at(.6,1000),silence:at(1.06,1000),afterSilence:at(1.24,1000)};
 return {points,palette:selectedSpectrumRGB()[0].split(',').map(Number),floor:color2D.querySelector('.dv-hd-floor').style.backgroundColor,legend:color2D.getAttribute('aria-label'),png:d.raster.toDataURL()};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1200,'height':850})
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('2d')
 expect(q.frame_locator("#dubMixView").locator("#dub2DColorKey")).to_be_visible()
 frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 q.locator('#finish').evaluate('(e)=>{e.value="pearl";e.dispatchEvent(new Event("change"));}')
 q.locator('#dubDockColor').select_option('blue')
 frame.wait_for_function('typeof qaHDFloor==="function"')
 import base64
 data=frame.evaluate('qaHDFloor()');open('/tmp/dub-hd-floor-raster.png','wb').write(base64.b64decode(data.pop('png').split(',')[1]))
 print(data,flush=True)
 points=data['points'];assert points['quietBass']==points['quietTreble']==data['palette']+[255],data
 assert points['missing']==points['silence']==[0,0,0,0],data
 assert points['strong'][3]==points['afterSilence'][3]==255 and points['strong']!=points['quietBass']
 assert 'Finite measured bins' in data['legend']
 q.screenshot(path='/tmp/dub-hd-floor-pearl.png')
 b.close()

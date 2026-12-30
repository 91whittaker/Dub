"""Verify exact real HD palette legend against measured-bin raster and dB endpoints."""
import os,sys
from playwright.sync_api import sync_playwright,expect
hook="""
window.qaHDLegend=()=>{
 const pct=[0,.25,.5,.75,1],row=(t,v)=>({t,nativeFlat:Float32Array.of(20,v,100,v,500,v,2000,v,10000,v,20000,v)});
 const obs=pct.map((v,i)=>row(i,flatBinFloor-v*flatBinFloor-fftBinOffset));
 // Include slightly overscale endpoints to avoid floating-point floor drift.
 obs[0]=row(0,-200);obs[4]=row(4,0);
 paintNativeFlat({x:0,y:0,w:500,h:180},obs,spectrumAxis(),-.5,4.5);
 const d=nativeFlatDraw,pixels=obs.map((r,i)=>Array.from(d.g.getImageData(Math.floor((i+.5)/5*d.w),Math.floor(d.h/2),1,1).data));
 const key=color2D,expected=selectedSpectrumRGB(),indexes=[0,16,32,48,64],
 ramp=key.querySelector('.dv-hd-ramp').style.backgroundImage;
 return {pixels,expected:indexes.map(i=>expected[i].split(',').map(Number)),ramp,allStops:expected.slice(0,64).every(rgb=>ramp.includes('rgb('+rgb.split(',').join(', ')+')')),ceiling:key.querySelector('.dv-hd-ceiling').style.backgroundColor,floor:key.querySelector('.dv-hd-floor').style.background,text:key.textContent,aria:key.getAttribute('aria-label'),db:pct.map(v=>flatBinFloor-v*flatBinFloor)};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1200,'height':850});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('2d');iframe=q.frame_locator('#dubMixView')
 expect(iframe.locator('#dub2DColorKey')).to_be_visible();frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  for palette in ['blue','heat','rainbow']:
   q.locator('#dubDockColor').select_option(palette);data=frame.evaluate('qaHDLegend()')
   assert data['allStops'] and data['text'].strip()=='≤−69.5  0 dBFS',data
   assert data['ceiling']=='rgb('+', '.join(map(str,data['expected'][-1]))+')',data
   for i,v in enumerate(data['pixels']):
    assert v==([0,0,0,0] if i==0 and theme=='pearl' else data['expected'][i]+[255]),(theme,palette,i,v,data['expected'])
   print(theme,palette,'mapped dB',data['db'],'actual pixels',data['pixels'],'exact LUT stops',data['allStops'],flush=True)
   q.screenshot(path=f'/tmp/dub-hd-key-{theme}-{palette}.png')
 assert not errors,errors
 b.close()

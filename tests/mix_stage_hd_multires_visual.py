"""Synthetic browser fixture: actual HD display with unequal bass tones and short treble bursts."""
import io,os,math,wave,sys,numpy as np,base64
from playwright.sync_api import sync_playwright,expect
rate=48000;t=np.arange(rate*12)/rate
# Deterministic measurement tones, not a song.
sig=.22*np.sin(2*np.pi*93*t)+.10*np.sin(2*np.pi*100*t)+np.where(np.mod(t,1)<.12,.3*np.sin(2*np.pi*7010*t),0)
f=io.BytesIO()
with wave.open(f,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes((sig*32767).astype('<i2').tobytes())
hook="""window.qaHDMeasure=()=>{const r=listenPCMRows.at(-1)?.nativeFlat??[],peaks=[];for(let i=2;i+2<r.length;i+=2)if(r[i]>=87&&r[i]<=107&&r[i+1]>=r[i-1]&&r[i+1]>r[i+3])peaks.push([r[i],r[i+1]]);return {rows:listenPCMRows.length,peaks,bins:r.length,raster:!!nativeFlatDraw,dimensions:nativeFlatDraw?[nativeFlatDraw.w,nativeFlatDraw.h]:null,time:viewerTime(),png:nativeFlatDraw?.raster.toDataURL()}};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for label,base in [('baseline',sys.argv[1]),('candidate',sys.argv[2])]:
  for theme,width,height in [('glass',1200,850),('pearl',844,610)]:
   q=b.new_page(viewport={'width':width,'height':height},has_touch=width<1000);errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
   def route(r):
    res=r.fetch();r.fulfill(response=res,body=res.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
   q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route)
   q.goto(base);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
   q.locator('#import').set_input_files({'name':'calibration-pulses.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
   q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('2d');fr=q.frame_locator('#dubMixView');expect(fr.locator('#dub2DColorKey')).to_be_visible()
   q.locator('#dubDockColor').select_option('rainbow');frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);q.locator('#play').evaluate('e=>e.click()')
   frame.wait_for_function('qaHDMeasure().rows>=70 && qaHDMeasure().dimensions?.[0]>200',timeout=15000)
   d=frame.evaluate('qaHDMeasure()');open(f'/tmp/dub-hd-{label}-{theme}-raster.png','wb').write(base64.b64decode(d.pop('png').split(',')[1]))
   q.screenshot(path=f'/tmp/dub-hd-{label}-{theme}-visual.png');print(label,theme,d,flush=True);assert not errs,errs
   if label=='candidate':assert len(d['peaks'])==2 and abs(d['peaks'][0][0]-93)<2 and abs(d['peaks'][1][0]-100)<2,d
   q.close()
 b.close()

"""A/B actual hosted playback: native raster and real measured trajectory."""
import os,sys,io,wave,numpy as np
from playwright.sync_api import sync_playwright,expect
rate=48000;t=np.arange(rate*12)/rate
rng=np.random.default_rng(131)
# Non-musical calibrated signal: two harmonic families, chirp and brief impulses.
y=.22*np.sin(2*np.pi*65*t)+.10*np.sin(2*np.pi*130*t)+.06*np.sin(2*np.pi*195*t)
y+=.09*np.sin(2*np.pi*(290*t+35*t*t))*((t%.6)<.35)
y+=rng.normal(0,.00009,len(t))+.04*rng.normal(0,1,len(t))*np.exp(-(t%.7)*55)
wav=io.BytesIO()
with wave.open(wav,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
hook="""window.qaListenActual=()=>{
 const r=listenStrip?.raster;if(!r||listenPCMRows.length<120)return null;
 const a=r.getContext('2d').getImageData(0,0,r.width,r.height).data;let transparent=0,opaque=0;
 // Middle third is within a completed measured PCM history at >=5.3s.
 for(let x=Math.round(r.width*.40);x<Math.round(r.width*.74);x++)for(let y=0;y<r.height;y++){const k=(y*r.width+x)*4;a[k+3]===0?transparent++:opaque++}
 const last=listenPCMRows.at(-1),raw=last?.listenRaw??[],peaks=[65,130,195].map(f=>{let max=-Infinity;for(let i=0;i<raw.length;i+=2)if(Math.abs(raw[i]-f)<6)max=Math.max(max,raw[i+1]);return max;});
 return {t:viewerTime(),rows:listenPCMRows.length,height:r.height,backing:listenUI.now.height,transparent,opaque,gap:Math.max(0,...listenPCMRows.map((x,i)=>i?x.t-listenPCMRows[i-1].t:0)),peaks};
};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 reports=[]
 for name,base in [('before',sys.argv[1]),('after',sys.argv[2])]:
  q=b.new_page(viewport={'width':1024,'height':740},has_touch=True,device_scale_factor=2);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.route('**/dub-runtime/**',lambda r:r.abort())
  def route(r):
   rr=r.fetch();r.fulfill(response=rr,body=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',route)
  q.goto(base.rstrip('/')+'/');q.locator('#finish').evaluate('(e)=>{e.value="pearl";e.dispatchEvent(new Event("change"))}')
  q.locator('#import').set_input_files({'name':'synthetic-listening.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
  expect(q.frame_locator('#dubMixView').locator('#dlNow')).to_be_visible(timeout=20000)
  q.locator('#dubDockListenColor').select_option('rainbow');q.locator('#play').evaluate('e=>e.click()')
  f=q.frame(url=lambda s:'/dub-viewer/embed.html' in s)
  f.wait_for_function('(()=>{const d=qaListenActual();return d&&d.t>=5.3})()',timeout=20000)
  data=f.evaluate('qaListenActual()');print(name,data,flush=True);q.frame_locator('#dubMixView').locator('#dlNow').screenshot(path=f'/tmp/dub-listening-continuous-{name}.png')
  assert data['rows']>=120 and data['gap']<.0325,data
  assert all(v>-60 for v in data['peaks']),data
  if name=='after':assert data['transparent']==0 and data['height']==data['backing'],data
  else:assert data['transparent']>0,data
  reports.append(data);assert not errors,errors;q.close()
 b.close()

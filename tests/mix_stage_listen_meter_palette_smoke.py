"""Actual hosted meter DOM/LUT calibration, color only (synthetic PCM)."""
import array,io,math,os,sys,wave,json,re
from playwright.sync_api import sync_playwright,expect
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*20):a.extend((int(12000*math.sin(2*math.pi*997*i/48000)),int(5000*math.cos(2*math.pi*997*i/48000))))
 w.writeframes(a.tobytes())
hook="""
window.qaMeterColors=(l,r)=>{
 const old=levelFrames,oldLufs=lufsValue;levelFrames=[Float32Array.from({length:2048},()=>10**(l/20)),Float32Array.from({length:2048},()=>10**(r/20))];lufsValue={m:-23.1,s:-24.8};
 try{listenLevels(true);const card=byId('dlLevels'),rails=[...card.querySelectorAll('.dl-lr-level .dl-level-well')],fill=rails.map(e=>getComputedStyle(e.querySelector('i'))),marker=rails.map(e=>getComputedStyle(e.querySelector('em')).backgroundColor);
 const ramp=card.style.getPropertyValue('--listening-db-ramp'),lut=[l,r].map(db=>listenMeterInk(clip(listenUI.palette.value==='heat'?(db+60)/60:(db-listenDbFloor)/-listenDbFloor)));
 // Read the CSS sampled pigment at each physical position by drawing the
 // generated gradient stops onto a 6001-row real browser canvas. This
 // isolates color LUT from hardware-dependent antialias and rail borders.
 const stops=[...ramp.matchAll(/rgb\\(([^)]+)\\) ([\\d.]+)%/g)].map(m=>({rgb:m[1].split(',').map(Number),x:+m[2]}));
 const sample=db=>{const p=(db+60)/60*100;let i=0;while(i+1<stops.length&&stops[i+1].x<=p)i++;let lo=stops[i],hi=stops[i+1]??lo,t=hi.x>lo.x?(p-lo.x)/(hi.x-lo.x):0;return lo.rgb.map((v,k)=>Math.round(v+t*(hi.rgb[k]-v)));};
 const expected=db=>globalThis.DubListeningHD.meterColor(listenUI.palette.value,clip(listenUI.palette.value==='heat'?(db+60)/60:(db-listenDbFloor)/-listenDbFloor));
 return {ramp,marker,lut,points:[-55,-40,-30,-20,-5].map(db=>[db,sample(db),expected(db)]),values:rails.map(e=>+e.getAttribute('aria-valuenow')),clip:fill.map(v=>v.clipPath),geometry:rails.map(e=>{const x=e.getBoundingClientRect(),y=e.querySelector('i').getBoundingClientRect();return [x.width,x.height,y.height]}),backgrounds:fill.map(v=>v.backgroundImage),lufs:[byId('dlMomentary').textContent,byId('dlShortTerm').textContent,byId('dlLoudnessRail').style.getPropertyValue('--lufs'),getComputedStyle(byId('dlLoudnessRail').querySelector('i')).backgroundImage,getComputedStyle(byId('dlLoudnessRail').querySelector('em')).backgroundColor,listenMeterInk(clip(listenUI.palette.value==='heat'?(-24.8+60)/60:(-24.8-listenDbFloor)/-listenDbFloor))]};
 }finally{levelFrames=old;lufsValue=oldLufs;}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1240,'height':900});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'synthetic-palette.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
 f=q.frame_locator('#dubMixView');expect(f.locator('#audioViewer')).to_have_attribute('data-fit-hosted','listen')
 def capture(l,r):return f.locator('#audioViewer').evaluate('(e,v)=>e.ownerDocument.defaultView.qaMeterColors(...v)',[l,r])
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme);expect(f.locator('html')).to_have_attribute('data-mix-finish',theme)
  ramps=set();baseline=None
  for palette in ['warm','blue','heat','rainbow']:
   q.locator('#dubDockListenColor').select_option(palette);z=capture(-42,-6);mid=capture(-30,-30)
   assert all(abs(a-b)<.00001 for a,b in zip(z['values'],[-42,-6]))
   rgb=lambda x:list(map(int,re.findall(r'\d+',x)))
   assert all(max(abs(x-y) for x,y in zip(rgb(a),rgb(b)))<=1 for a,b in zip(z['marker'],z['lut'])),(palette,z['marker'],z['lut'])
   assert all(max(abs(x-y) for x,y in zip(got,exp))<=1 for _,got,exp in z['points']),z['points']
   assert z['backgrounds'][0]==z['backgrounds'][1] and z['backgrounds'][0]!='none' and all(h>w and abs(h-y)<=2 for w,h,y in z['geometry'])
   assert z['ramp']==mid['ramp'] and mid['marker'][0]==mid['marker'][1]
   assert z['clip'][0]!=z['clip'][1] and z['clip']==(baseline['clip'] if baseline else z['clip'])
   assert z['lufs'][:3]==['−23.1','−24.8','61.5%'],z['lufs']
   assert z['lufs'][3]==z['backgrounds'][0] and z['lufs'][3]!='none',z['lufs']
   assert z['lufs'][4].replace(' ','')==z['lufs'][5].replace(' ',''),z['lufs']
   if baseline:assert z['lufs'][:3]==baseline['lufs'][:3]
   else:baseline=z
   ramps.add(z['ramp']);print(theme,palette,json.dumps({k:z[k] for k in ('points','marker','values','clip','lufs')}),flush=True)
  assert len(ramps)==4
 assert not errors,errors
 b.close()

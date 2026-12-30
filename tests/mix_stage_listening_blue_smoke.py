"""Live measured stereo Listening traces: identical Blue ramp, independent bins."""
import os,sys,math,array,io,wave
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''))
 w.writeframes(array.array('h',(x for i in range(48000*8) for x in (round(14000*math.sin(2*math.pi*500*i/48000)),round(7000*math.sin(2*math.pi*500*i/48000))))).tobytes())
hook="""
window.qaStereoRamp=()=>{
 const cv=listenUI.spectrum,g=cv.getContext('2d'),orig=g.createLinearGradient,gradients=[];
 g.createLinearGradient=function(...coords){const grad=orig.apply(this,coords),add=grad.addColorStop,stops=[];grad.addColorStop=function(v,color){stops.push([v,color]);return add.call(this,v,color);};gradients.push({coords,stops});return grad;};
 try{listenSpectrum(history.at(-1));const peaks=listenStereoSpectrum().map(r=>Math.max(...r.filter((_,i)=>i%2)));return {gradients,peaks};}finally{g.createLinearGradient=orig;}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1200,'height':850})
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'stereo-blue-test.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
 iframe=q.frame_locator('#dubMixView');expect(iframe.locator('#dlChannel')).to_be_visible();iframe.locator('#dlChannel').select_option('stereo')
 frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 frame.wait_for_function("""()=>{const r=qaStereoRamp();return r.peaks.length===2&&r.peaks.every(Number.isFinite)&&Math.abs(r.peaks[0]-r.peaks[1]-6.02)<.6}""",timeout=12000)
 blue_stops=None
 for mode in ['blue','warm','heat','rainbow']:
  q.locator('#dubDockListenColor').select_option(mode);data=frame.evaluate('qaStereoRamp()');ramps=data['gradients'];assert len(ramps)==2,data
  assert ramps[0]['stops']==ramps[1]['stops'] and len(set(c for t,c in ramps[0]['stops']))>1,data
  if mode=='blue':
   blue_stops=ramps[0]['stops'];assert blue_stops[0]==[0,'rgb(9,14,25)'] and blue_stops[-1]==[1,'rgb(255,255,255)'] and len(set(c for t,c in blue_stops))==7,blue_stops
  if mode!='rainbow':
   assert abs((ramps[0]['coords'][1]-ramps[0]['coords'][3])-(ramps[1]['coords'][1]-ramps[1]['coords'][3]))<1e-7,data
  print(mode,'L/R exact same color stops, distinct measured peaks',data['peaks'],ramps[0]['stops'],flush=True)
 iframe.locator('#dlChannel').select_option('sum');q.locator('#dubDockListenColor').select_option('blue');frame.wait_for_function('qaStereoRamp().gradients.length===1',timeout=8000)
 mono=frame.evaluate('qaStereoRamp()');assert mono['gradients'][0]['stops']==blue_stops,mono
 print('Mono exactly matches full Blue low/mid/high ramp',mono['gradients'][0]['stops'],flush=True)
 b.close()

"""Live measured stereo Listening traces: identical Blue ramp, independent bins."""
import os,sys,math,array,io,wave
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''))
 w.writeframes(array.array('h',(x for i in range(48000*30) for x in (round(14000*math.sin(2*math.pi*500*i/48000)),round(7000*math.sin(2*math.pi*500*i/48000))))).tobytes())
hook="""
window.qaStereoRamp=()=>{
 const cv=listenUI.spectrum,g=cv.getContext('2d'),orig=g.createLinearGradient,gradients=[];
 g.createLinearGradient=function(...coords){const grad=orig.apply(this,coords),add=grad.addColorStop,stops=[];grad.addColorStop=function(v,color){stops.push([v,color]);return add.call(this,v,color);};gradients.push({coords,stops});return grad;};
 try{listenSpectrumRamps.delete(g);listenSpectrum(history.at(-1));const peaks=listenStereoSpectrum().map(r=>Math.max(...r.filter((_,i)=>i%2)));return {gradients,peaks,expected:[0,.18,.38,.65,.9,1].map(v=>[v,listenInk(v)])};}finally{g.createLinearGradient=orig;}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1200,'height':850})
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'stereo-blue-test.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
 iframe=q.frame_locator('#dubMixView');expect(iframe.locator('#dlChannel')).to_be_visible();iframe.locator('#dlChannel').select_option('stereo')
 frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 frame.wait_for_function("""()=>{const r=qaStereoRamp();return r.peaks.length===2&&r.peaks.every(Number.isFinite)&&Math.abs(r.peaks[0]-r.peaks[1]-6.02)<.6}""",timeout=12000)
 blue_stops=None
 for mode in ['blue','warm','heat','rainbow']:
  q.locator('#dubDockListenColor').select_option(mode);data=frame.evaluate('qaStereoRamp()');ramps=data['gradients'];assert len(ramps)==2,data
  assert all(math.isfinite(v) for v in data['peaks']) and abs(data['peaks'][0]-data['peaks'][1]-6.02)<.6,data['peaks']
  assert ramps[0]['stops']==ramps[1]['stops'] and len(set(c for t,c in ramps[0]['stops']))>1,data
  if mode=='blue':
   blue_stops=ramps[0]['stops'];assert blue_stops[0]==[0,'rgb(9,14,25)'] and blue_stops[-1]==[1,'rgb(255,255,255)'] and len(set(c for t,c in blue_stops))>60,blue_stops
  assert all(g['coords'][0]==g['coords'][2] and g['coords'][1]>g['coords'][3] for g in ramps),data
  assert abs((ramps[0]['coords'][1]-ramps[0]['coords'][3])-(ramps[1]['coords'][1]-ramps[1]['coords'][3]))<1e-7,data
  def rgb(x):return [int(n) for n in x[4:-1].split(',')]
  def pigment(stops,v):
   i=max(j for j,stop in enumerate(stops) if stop[0]<=v);lo=stops[i];hi=stops[min(i+1,len(stops)-1)]
   t=(v-lo[0])/(hi[0]-lo[0]) if hi[0]>lo[0] else 0
   return [round(a+t*(b-a)) for a,b in zip(rgb(lo[1]),rgb(hi[1]))]
  for v,expected in data['expected']:
   assert max(abs(a-b) for a,b in zip(pigment(ramps[0]['stops'],v),rgb(expected)))<=1,(mode,v,expected)
  print(mode,'L/R exact same color stops, distinct measured peaks',data['peaks'],len(ramps[0]['stops']),'stops',flush=True)
 iframe.locator('#dlChannel').select_option('sum');q.locator('#dubDockListenColor').select_option('blue');frame.wait_for_function('qaStereoRamp().gradients.length===1',timeout=8000)
 mono=frame.evaluate('qaStereoRamp()');assert mono['gradients'][0]['stops']==blue_stops,mono
 print('Mono exactly matches full Blue low/mid/high ramp',mono['gradients'][0]['stops'],flush=True)
 b.close()

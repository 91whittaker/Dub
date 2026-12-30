"""Real hosted Listening Mode phase canvas: palette colors only, geometry exact."""
import array,io,math,os,sys,wave,json
from playwright.sync_api import sync_playwright,expect
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*10):a.extend((int(10000*math.sin(2*math.pi*997*i/48000)),int(10000*math.cos(2*math.pi*997*i/48000))))
 w.writeframes(a.tobytes())
hook="""
window.qaVector=(mode,reset=false)=>{
 const old=levelFrames,cv=listenUI.phase,g=cv.getContext('2d');
 const t=Float32Array.from({length:2048},(_,i)=>.6*Math.sin(i*2*Math.PI/128));
 levelFrames=[t,Float32Array.from({length:t.length},(_,i)=>mode==='mono'?t[i]:mode==='anti'?-t[i]:mode==='silent'?0:.6*Math.cos(i*2*Math.PI/128))];
 if(mode==='silent')levelFrames[0]=new Float32Array(t.length);
 if(reset){listenPhaseGradient=null;listenPhaseGradientKey='';listenPhaseFit.gain=undefined;}
 const origLine=g.lineTo,origMove=g.moveTo,origGradient=g.createRadialGradient;let coords=[],stops=[],gradients=0;
 g.lineTo=function(...v){coords.push(v);return origLine.apply(this,v);};
 g.moveTo=function(...v){coords.push(v);return origMove.apply(this,v);};
 g.createRadialGradient=function(...v){gradients++;const gr=origGradient.apply(this,v),oldAdd=gr.addColorStop;
 gr.addColorStop=function(...a){stops.push(a);return oldAdd.apply(this,a);};return gr;};
 try{
  const start=performance.now();listenPhase();const ms=performance.now()-start;
  const pix=g.getImageData(0,0,cv.width,cv.height).data;let hash=0,colors=new Set();
  for(let i=0;i<pix.length;i+=4){hash=(Math.imul(hash,31)+pix[i])|0;hash=(Math.imul(hash,31)+pix[i+1])|0;hash=(Math.imul(hash,31)+pix[i+2])|0;hash=(Math.imul(hash,31)+pix[i+3])|0;}
  const samples=coords.slice(-2048),cx=cv.clientWidth/2,cy=cv.clientHeight/2;
  return {corr:listenUI.correlation.textContent,points:coords.length,hash,gradients,stops,ms,maxX:Math.max(...samples.map(p=>Math.abs(p[0]-cx))),maxY:Math.max(...samples.map(p=>Math.abs(p[1]-cy))),path:samples};
 }finally{g.lineTo=origLine;g.moveTo=origMove;g.createRadialGradient=origGradient;levelFrames=old;}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1240,'height':900});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
 q.locator('#import').set_input_files({'name':'synthetic-vector.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
 f=q.frame_locator('#dubMixView');expect(f.locator('#audioViewer')).to_have_attribute('data-fit-hosted','listen')
 def capture(mode,reset=False):return f.locator('#audioViewer').evaluate('(e,v)=>e.ownerDocument.defaultView.qaVector(...v)',[mode,reset])
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme);expect(f.locator('html')).to_have_attribute('data-mix-finish',theme)
  result={}
  for palette in ['warm','blue','heat','rainbow']:
   q.locator('#dubDockListenColor').select_option(palette)
   z=capture('quad',True);assert z['corr'] in ('0.00','-0.00') and z['points']>=2048 and z['gradients']==1 and len(z['stops'])==9
   c=capture('quad');assert c['gradients']==0,'Gradient should be reused in steady frame'
   assert c['path']==z['path']
   result[palette]=z
  assert len(set(v['hash'] for v in result.values()))==4
  assert all(v['path']==result['warm']['path'] for v in result.values())
  assert len({tuple(tuple(s) for s in v['stops']) for v in result.values()})==4
  a=capture('mono');z=capture('anti');sil=capture('silent')
  assert a['corr']=='1.00' and a['maxX']<1e-8 and a['maxY']>1
  assert z['corr']=='-1.00' and z['maxY']<1e-8 and z['maxX']>1
  assert sil['corr']=='—' and sil['points']<20 and sil['gradients']==0
  print(theme,json.dumps({k:{field:v[field] for field in ('corr','points','hash','gradients','stops','ms')} for k,v in result.items()}),flush=True)
  print('Verified identical coordinates across palettes, mono +1 vertical, anti −1 horizontal, silence no trace, repeated frame gradient reused',flush=True)
 assert not errors,errors
 b.close()

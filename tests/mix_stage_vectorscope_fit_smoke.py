"""Measured whole trace fitting; keep shape, correlation and dBFS untouched."""
import io,wave,array,math,os,sys,json
from playwright.sync_api import sync_playwright,expect
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*8):a.extend((int(29000*math.sin(i*2*math.pi*750/48000)),int(16000*math.cos(i*2*math.pi*750/48000))))
 w.writeframes(a.tobytes())
hook="""
window.qaVectorFit=()=>{
 const old=levelFrames,cv=listenUI.phase,g=cv.getContext('2d'),cases=[],t=Float32Array.from({length:2048},(_,i)=>Math.sin(i*2*Math.PI/128));
 const casesIn=[['mono',t,t],['anti',t,Float32Array.from(t,x=>-x)],['pan',t,new Float32Array(t.length)],['asym',Float32Array.from(t,x=>x*.98),Float32Array.from(t,(_,i)=>.3*Math.cos(i*2*Math.PI/128))],['quiet',Float32Array.from(t,x=>.03*x),Float32Array.from(t,x=>.01*x)]];
 for(const [name,l,r] of casesIn){
  levelFrames=[l,r];listenPhaseFit.gain=undefined;
  const oldLine=g.lineTo,oldMove=g.moveTo;let coords=[];
  g.lineTo=function(...v){coords.push(v);return oldLine.apply(this,v);};g.moveTo=function(...v){coords.push(v);return oldMove.apply(this,v);};
  try{listenPhase();const w=cv.clientWidth,h=cv.clientHeight,A=Math.min(w,h)*.43,cx=w/2,cy=h/2,points=coords.slice(-l.length),gain=listenPhaseFit.gain;
   let max=0,error=0;
   for(let j=0;j<points.length;j++){const [x,y]=points[j];max=Math.max(max,(Math.abs(x-cx)+Math.abs(y-cy))/A);
    error=Math.max(error,Math.abs((x-cx)/A-(l[j]-r[j])*.5*gain),Math.abs((y-cy)/A+(l[j]+r[j])*.5*gain));}
   cases.push({name,max,error,gain,corr:listenUI.correlation.textContent,points:points.length});
  }finally{g.lineTo=oldLine;g.moveTo=oldMove;}
 }
 levelFrames=old;
 const fit=globalThis.DubListeningHD.fitScopeGain,s={};const x=fit(s,.05,3,.9,0),y=fit(s,1,3,.9,16),z=fit(s,.05,3,.9,32),end=fit(s,.05,3,.9,532);
 return {cases,transition:[x,y,z,end]};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1240,'height':900});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'synthetic-fit.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
 f=q.frame_locator('#dubMixView');expect(f.locator('#audioViewer')).to_have_attribute('data-fit-hosted','listen')
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme);expect(f.locator('html')).to_have_attribute('data-mix-finish',theme)
  z=f.locator('#audioViewer').evaluate('e=>e.ownerDocument.defaultView.qaVectorFit()');print(theme,json.dumps(z),flush=True)
  assert all(a['max']<=.9000001 and a['error']<1e-12 and a['points']==2048 for a in z['cases'])
  assert z['cases'][0]['corr']=='1.00' and z['cases'][1]['corr']=='-1.00' and z['cases'][2]['corr']=='—'
  assert z['transition'][0]==3 and z['transition'][1]==.9 and .9<z['transition'][2]<1.3 and 2.8<z['transition'][3]<3
 assert not errors,errors
 b.close()

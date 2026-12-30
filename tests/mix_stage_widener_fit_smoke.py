"""Actual rendered standard+Pro Widener shapes: full-window fit, no point clamps."""
import io,wave,array,math,os,sys,json
from playwright.sync_api import sync_playwright,expect
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*20):a.extend((int(30000*math.sin(i*2*math.pi*750/48000)),int(-30000*math.sin(i*2*math.pi*750/48000))))
 w.writeframes(a.tobytes())
hook="""
window.qaWidenFit=(name)=>{
 const view=[...imageViews].find(v=>v.canvas.isConnected&&v.canvas.clientWidth),cv=view.canvas,g=cv.getContext('2d');
 const cases={mono:[[-1,0],[-.5,0],[0,0],[.5,0],[1,0]],anti:[[0,-1.7],[0,-.7],[0,0],[0,.7],[0,1.7]],pan:[[-.8,-.8],[-.4,-.4],[0,0],[.4,.4],[.8,.8]],asym:[[0,.1],[1.5,.3],[-.8,.5],[-1.4,-.4],[.6,-.6]],quiet:[[.01,.01],[.02,.03],[.03,.04]]};
 const coords=cases[name],oldTrails=view.trails,origLine=g.lineTo,origMove=g.moveTo,origBegin=g.beginPath,pts=[];
 view.trails=[coords];view.scopeFit={};
 g.beginPath=function(){pts.length=0;return origBegin.call(this);};g.moveTo=function(...a){pts.push(a);return origMove.apply(this,a);};g.lineTo=function(...a){pts.push(a);return origLine.apply(this,a);};
 try{paintStereoImage(view,-1);const gain=view.scopeFit.gain,cx=cv.width/2,cy=view.centerY??cv.height/2,r=Math.min(cv.width,cv.height)*.4,d=Math.min(2,devicePixelRatio||1),radius=cv.closest('#pluginWindows .fx-hardware[data-fx=widener]:not([data-pro-edition]) .fx-effect-history')?Math.min(r,Math.max(1,cy-d),Math.max(1,cv.height-cy-d)):r;
 let max=0,error=0;
 for(let j=0;j<pts.length;j++){const [x,y]=pts[j],a=(x-cx)/radius,b=(cy-y)/radius;max=Math.max(max,Math.hypot(a,b));error=Math.max(error,Math.abs(a-coords[j][0]*gain),Math.abs(b-coords[j][1]*gain));}
 return {name,max,error,gain,points:pts.length,source:coords};
 }finally{view.trails=oldTrails;g.beginPath=origBegin;g.moveTo=origMove;g.lineTo=origLine;}
};
"""
host="""
window.qaWideSetup=()=>{const t=tracks.find(t=>t.clips.length);initFx(t.fx[0],'widener');Object.assign(t.fx[0].params,{width:200});active=t.id;draw();};
window.qaWideOpen=()=>openPluginWindow(tracks.find(t=>t.clips.length),0);
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1280,'height':900});url=sys.argv[1]
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+host))
 q.route('**/fx-rack-muse.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'fx-rack-muse.js').text()+hook))
 q.goto(url,wait_until='domcontentloaded');q.locator('#import').set_input_files({'name':'synthetic-strong.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
 q.evaluate('qaWideSetup()');q.locator('#play').click();q.evaluate('qaWideOpen()')
 cv=q.locator('#pluginWindows .fx-image-canvas');expect(cv).to_be_visible();q.wait_for_function("Number(document.querySelector('#pluginWindows .fx-image-canvas')?.dataset.correlation)<-.99",timeout=8000)
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme)
  for mode in ['mono','anti','pan','asym','quiet']:
   z=q.evaluate('(x)=>qaWidenFit(x)',mode);assert z['max']<=.9000001 and z['error']<1e-12 and z['points']==len(z['source']),z
   pro=q.evaluate(r"""async({z,theme})=>{const m=await import('./muse-v5-glass.js');const pts=z.source.concat([z.source.at(-1)]),data={correlation:-1,points:pts,peak:.2},live={stereo:data,stereoInput:{peak:.2},scopeFit:{},inDb:-12,outDb:-12};
    const xml=document.createElement('div');xml.innerHTML=m.renderMuseGlass('wide',{width:120},live,'fit-test',3,theme);
    const node=xml.querySelector('[data-scope-trace]'),numbers=node.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
    let max=0,error=0;for(let i=0;i<z.source.length;i++){const x=numbers[i*2]-320,y=111-numbers[i*2+1];max=Math.max(max,Math.hypot(x,y)/53);error=Math.max(error,Math.abs(x-z.source[i][0]*live.scopeFit.gain),Math.abs(y-z.source[i][1]*live.scopeFit.gain));}
    return {max,error,gain:live.scopeFit.gain,phase:xml.querySelector('[data-muse-vectorscope]').getAttribute('data-phase-value')};}""",{'z':z,'theme':theme})
   assert pro['max']<=45/53+.002 and pro['error']<.051 and pro['phase']=='-1',pro
   print(theme,mode,'stock',z['max'],z['error'],'pro',pro,flush=True)
 b.close()

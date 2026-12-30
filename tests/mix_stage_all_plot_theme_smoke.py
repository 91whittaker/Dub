"""Host all three reported plots; genuine FFT pigments and scope trace geometry."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(12000*math.sin(2*math.pi*500*i/48000)) for i in range(48000*30))).tobytes())
hook="""
window.qaPlotTheme=()=>{
 const row=(t,db)=>({t,nativeFlat:Float32Array.of(20,db,100,db,500,db,2000,db,10000,db,19995,db)});
 const fs=[row(0,-160),row(.1,-160),row(.3,-30),row(.4,-30)];
 paintNativeFlat({x:0,y:0,w:320,h:190},fs,spectrumAxis(),0,.4);
 const d=nativeFlatDraw,cell=t=>Array.from(d.g.getImageData(Math.floor(t/.4*d.w),Math.floor(d.h/2),1,1).data);
 return {floor:cell(.05),gap:cell(.2),active:cell(.35)};
};
window.qaScopePalette=()=>{const raw=scopeHeld?.at(-1)?.v??scopeRows.at(-1)?.v;return {palette:palette3D.value,pigment:scopeWaterfallAge()[0][16],checksum:raw?.reduce((a,v,i)=>a+v*Math.sin(i),0),gpu:surfaceGPU?.scopeRing?.palette?.[20]??null};};
window.qaScopeTrace=()=>{const last=scopeRows.at(-1);return {rows:scopeRows.length,n:last?.v.length,peak:last?last.v.reduce((v,x)=>Math.max(v,Math.abs(x)),0):null,trace:scopeTraceOnly,
 label:wireframeLabelInk(),corner:Array.from(canvas.getContext('2d').getImageData(1,1,1,1).data)};};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1200,'height':850});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
 q.locator('#import').set_input_files({'name':'plot-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click();sel=q.locator('#dubDockView');iframe=q.frame_locator('#dubMixView')
 q.locator('#finish').evaluate('(e)=>{e.value="pearl";e.dispatchEvent(new Event("change"));}')
 sel.select_option('depth-surface');expect(iframe.locator('#audioViewer')).to_have_attribute('data-fit-hosted','depth-surface')
 stage=iframe.locator('.dv-stage');surface=stage.evaluate('e=>getComputedStyle(e).backgroundImage')
 frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v);values={}
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  for mode in ['2d','scope','scope-trace']:
   if mode=='scope-trace':iframe.locator('#dubViewerCanvas').click()
   else:sel.select_option(mode)
   expect(iframe.locator('#audioViewer')).to_have_attribute('data-fit-hosted',mode)
   bg=stage.evaluate('e=>[getComputedStyle(e).backgroundImage,getComputedStyle(e).backgroundColor]')
   assert (bg[0]==surface if theme=='pearl' else bg[1]=='rgb(10, 17, 32)'),(mode,theme,bg)
   if mode=='2d':
    data=frame.evaluate('qaPlotTheme()');values[theme]=data;print(theme,mode,data,flush=True)
   else:
    frame.wait_for_function('qaScopeTrace().rows>0&&qaScopeTrace().peak>.05',timeout=12000)
    state=frame.evaluate('qaScopeTrace()');print(theme,mode,state,flush=True)
    assert state['trace']==(mode=='scope-trace') and state['label']==('#172d4b' if theme=='pearl' else '#e2efff') and state['corner'][3]==0,state
   if mode=='scope' and theme=='pearl':
    color=q.locator('#dubDockColor');expect(color).to_be_visible();expect(color.locator('option')).to_have_count(3)
    expect(iframe.locator('#dubScopeFreeze')).to_be_enabled(timeout=10000);iframe.locator('#dubScopeFreeze').click()
    snapshots=[]
    for palette in ['blue','heat','rainbow']:
     color.select_option(palette);data=frame.evaluate('qaScopePalette()');assert data['palette']==palette,data;snapshots.append(data);q.screenshot(path=f'/tmp/dub-scope-{palette}.png')
    assert len({x['pigment'] for x in snapshots})==3 and len({x['checksum'] for x in snapshots})==1,snapshots
    print('actual top palette menu: separate pigments, unchanged frozen waveform',snapshots,flush=True)
    color.select_option('blue');iframe.locator('#dubScopeFreeze').click()
   q.screenshot(path=f'/tmp/dub-{mode}-{theme}.png')
 assert values['pearl']['floor'][3]==0 and values['pearl']['gap'][3]==0 and values['glass']['floor'][3]==255,values
 assert values['pearl']['active']==values['glass']['active'] and values['pearl']['active'][3]==255,values
 assert not errors,errors
 print('All actual target modes share requested backdrop; measured HD pigment identical.',flush=True)
 b.close()

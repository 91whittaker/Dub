"""Hosted Scope uses one View-menu choice; waveform remains an internal tap toggle."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(7000*math.sin(2*math.pi*500*i/48000)) for i in range(48000*30))).tobytes())
hooks="""globalThis.qaScopeMenu=()=>({trace:scopeTraceOnly,rows:scopeRows.length,peak:scopeRows.at(-1)?.v.reduce((a,v)=>Math.max(a,Math.abs(v)),0)??0,time:scopeTime.value,frozen:!!scopeHeld,mode:stageControlState().view});
globalThis.qaScopePalette=()=>{const make=c.createLinearGradient,stroke=c.stroke,record=[];let actual=false;scopeTraceRampCache=null;
c.createLinearGradient=function(...args){const g=make.apply(this,args),add=g.addColorStop,stops=[];g.addColorStop=function(v,ink){stops.push([v,ink]);return add.call(this,v,ink)};record.push({args,stops});return g};
c.stroke=function(...args){if(c.lineWidth===1.25&&typeof c.strokeStyle==='object')actual=true;return stroke.apply(this,args)};
try{drawScope(canvas.clientWidth,canvas.clientHeight);return {actual,record,color:palette3D.value,samples:[.05,.2,.8].map(v=>[v,scopeTraceInk(v),scopeTraceInk(Math.abs(-v))])};}finally{c.createLinearGradient=make;c.stroke=stroke;}}
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for mobile,theme in [(False,'pearl'),(True,'glass')]:
  q=b.new_page(viewport={'width':844 if mobile else 1200,'height':640 if mobile else 850},has_touch=mobile,is_mobile=mobile)
  errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hooks+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
  q.locator('#import').set_input_files({'name':'qa-scope-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  q.locator('#play').click();q.locator('#dubViewBtn').click();sel=q.locator('#dubDockView');iframe=q.frame_locator('#dubMixView')
  sel.select_option('scope');expect(iframe.locator('#audioViewer')).to_have_attribute('data-fit-hosted','scope')
  frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
  for select in [sel,iframe.locator('#dubViewerView')]:
   expect(select.locator('option[value="scope-trace"]')).to_have_count(0)
   expect(select.locator('option[value="scope"]')).to_have_count(1)
   expect(select).to_have_value('scope')
  frame.wait_for_function('qaScopeMenu().rows>0&&qaScopeMenu().peak>.02')
  initial=frame.evaluate('qaScopeMenu()')
  expect(iframe.locator('#dubScopeTime')).to_be_visible();expect(iframe.locator('#dubScopeFreeze')).to_be_enabled()
  def tap():
   canvas=iframe.locator('#dubViewerCanvas');r=canvas.bounding_box()
   point=[r['x']+r['width']*.5,r['y']+r['height']*.5]
   if mobile:q.touchscreen.tap(*point)
   else:q.mouse.click(*point)
  tap();frame.wait_for_function('qaScopeMenu().trace')
  expect(sel).to_have_value('scope');expect(iframe.locator('#dubViewerView')).to_have_value('scope')
  expect(iframe.locator('#audioViewer')).to_have_attribute('data-fit-hosted','scope-trace')
  expect(iframe.locator('#dubScopeTime')).to_be_visible();expect(iframe.locator('#dubScopeFreeze')).to_be_enabled()
  expect(q.locator('#play')).to_have_attribute('data-running','true')
  recorded=frame.evaluate('qaScopeMenu()');assert recorded['time']==initial['time'] and recorded['peak']>.02
  color=q.locator('#dubDockColor');expect(color).to_be_visible();ramp=[]
  for palette in ['blue','heat','rainbow']:
   color.select_option(palette);result=frame.evaluate('qaScopePalette()');assert result['color']==palette and result['actual'],result
   assert len(result['record'])==1 and result['record'][0]['args'][0]==result['record'][0]['args'][2],result
   assert all(a==b for _,a,b in result['samples']),result
   assert len(set(a for _,a,b in result['samples']))==3,result
   ramp.append(result['samples'])
  assert len({str(v) for v in ramp})==3
  expect(q.locator('#play')).to_have_attribute('data-running','true')
  tap();frame.wait_for_function('!qaScopeMenu().trace')
  expect(sel).to_have_value('scope');expect(iframe.locator('#audioViewer')).to_have_attribute('data-fit-hosted','scope')
  expect(color).to_have_value('rainbow');expect(color).to_be_visible()
  expect(q.locator('#play')).to_have_attribute('data-running','true')
  assert not errors,errors
  print(theme,'touch' if mobile else 'mouse',initial,recorded,frame.evaluate('qaScopeMenu()'),flush=True)
  q.close()
 b.close()
 print('PASS actual hosted menu and Scope tap cycle; trace option absent; both themes, transport stays running.',flush=True)

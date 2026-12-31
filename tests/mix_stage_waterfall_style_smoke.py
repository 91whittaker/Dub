from viewer_family_test_helpers import select_view
"""Actual hosted Mix Stage geometry and style choices, measured front and history colors."""
import os,sys,array,io,math,wave
from playwright.sync_api import sync_playwright,expect
audio=io.BytesIO()
with wave.open(audio,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(32767*(.45*math.sin(2*math.pi*97*i/48000)+.075*math.sin(2*math.pi*997*i/48000)+.012*math.sin(2*math.pi*3190*i/48000))) for i in range(48000*45))).tobytes())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':844 if os.getenv('SHORT') else 1200,'height':390 if os.getenv('SHORT') else 850});err=[];q.on('pageerror',lambda e:err.append(str(e)))
 def route(r):
  resp=r.fetch();s=resp.text()
  s=s.replace('  function paintFastWire(w,h,t,frames){','  function paintFastWire(w,h,t,frames){\n window.qaFast=(window.qaFast||0)+1;',1)
  s=s.replace('        if(useHybrid&&prior&&alpha>.02){','        if(useHybrid&&prior&&alpha>.02){\n window.qaLinks=(window.qaLinks||0)+1;',1)
  s=s.replace('          if(measuredScroll){\n            // Same shape-preserving', '          if(measuredScroll){\n window.qaRows=(window.qaRows||0)+1;\n            // Same shape-preserving',1)
  s=s.replace('wireStrokePalette(c,wireRidgeMemo.colors,frontPalette);','window.qaFront={mode:"wire",style:wireStyle.value,colors:wireRidgeMemo.colors.map((p,i)=>p?frontPalette[i]:null).filter(Boolean),native:shape.contour.length,measured:shape.contour.slice(0,9).join(",")};wireStrokePalette(c,wireRidgeMemo.colors,frontPalette);',1)
  s=s.replace('wireStrokePalette(c,wirePalettePaths(points,(x,level)=>project(x,0,level)),paletteRGB);','const paths=wirePalettePaths(points,(x,level)=>project(x,0,level));window.qaFront={mode:useHybrid?"hybrid":"waterfall",colors:paths.map((p,i)=>p?paletteRGB[i]:null).filter(Boolean),native:points.length};wireStrokePalette(c,paths,paletteRGB);',1)
  s=s.replace('window.dubMixViewer=Object.freeze({','''window.qaSilence=()=>wirePalettePaths([0,0,1,.1,0,0,.2,0,0],(x,v)=>[x,v]).filter(Boolean).length;window.qaGeom=()=>({view:stageControlState().view,step:waterfallStep,wire:useWireframe,hybrid:useHybrid,style:wireStyle.value,palette:palette3D.value,front:window.qaFront,fast:window.qaFast||0,links:window.qaLinks||0,rows:window.qaRows||0,history:history.length,raw:latestWaterfallCapture?.raw?.length||0,pearl:pearlPlot(),dust:typeof paintWireDust});window.dubMixViewer=Object.freeze({''',1)
  r.fulfill(response=resp,body=s)
 q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'style-test.wav','mimeType':'audio/wav','buffer':audio.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=12000)
 q.locator('#dubViewBtn').click();select_view(q,'depth-waterfall')
 q.wait_for_function('document.getElementById("dubMixView").contentWindow?.dubMixViewer',timeout=20000);f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);f.wait_for_function('window.dubMixViewer')
 q.locator('#play').evaluate('e=>e.click()')
 f.wait_for_function('qaGeom().raw>100 && qaGeom().history>8',timeout=20000)
 assert f.locator('#dubWaterfallMode').count()==0
 assert f.evaluate('qaSilence()')==0
 assert q.locator('#dubDockView option[value="depth-waterfall"]').count()==0;assert q.locator('#dubDockView option[value="depth-surface"]').inner_text()=='Surface Spectrogram'
 assert q.locator('#dubDockView option[value="depth"],#dubDockView option[value="depth-hybrid"]').count()==0
 expect(q.locator('#dubDockWaterfallStyle')).to_be_hidden();style=f.locator('#dubWireStyle');expect(style).to_be_visible()
 assert style.locator('option').all_text_contents()==['Hybrid','Solid','Wireframe']
 for theme in (['pearl'] if os.getenv('SHORT') else ['pearl','glass']):
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  f.wait_for_function('p=>qaGeom().pearl===p',arg=theme=='pearl')
  for view,mode in [('depth','wire'),('depth-hybrid','hybrid'),('depth-waterfall','waterfall')]:
   style.select_option(view);expect(q.locator('#dubDockView')).to_have_value('depth-surface')
   f.wait_for_function('v=>qaGeom().view===v',arg=view)
   for palette in (['blue'] if os.getenv('SHORT') else ['blue','heat','rainbow']):
    q.locator('#dubDockColor').select_option(palette)
    f.wait_for_function('([m,p])=>qaGeom().front?.mode===m&&qaGeom().palette===p&&qaGeom().front.colors.length>2',arg=[mode,palette])
    expect(f.locator('#dubWireStyleGroup')).to_be_visible()
    d=f.evaluate('qaGeom()');assert d['dust']=='undefined' and len(set(d['front']['colors']))>2,(theme,view,palette,d)
    print(theme,view,palette,'color',d,flush=True)
    if palette=='rainbow':q.screenshot(path=f'/tmp/dub-waterfall-style-{theme}-{mode}.png')
 select_view(q,'depth-surface');expect(style).to_be_hidden();select_view(q,'depth-waterfall');expect(style).to_have_value('depth-waterfall');expect(q.locator('#dubDockColor')).to_have_value('rainbow') if not os.getenv('SHORT') else None
 assert not err,err
 b.close()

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
  s=s.replace('window.dubMixViewer=Object.freeze({','''window.qaSilence=()=>wirePalettePaths([0,0,1,.1,0,0,.2,0,0],(x,v)=>[x,v]).filter(Boolean).length;window.qaGeom=()=>({view:views.value,step:waterfallStep,wire:useWireframe,hybrid:useHybrid,style:wireStyle.value,palette:palette3D.value,front:window.qaFront,fast:window.qaFast||0,links:window.qaLinks||0,rows:window.qaRows||0,history:history.length,raw:latestWaterfallCapture?.raw?.length||0,pearl:pearlPlot(),dust:typeof paintWireDust});window.dubMixViewer=Object.freeze({''',1)
  r.fulfill(response=resp,body=s)
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'style-test.wav','mimeType':'audio/wav','buffer':audio.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=12000)
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth')
 q.wait_for_function('document.getElementById("dubMixView").contentWindow?.dubMixViewer',timeout=20000);f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);f.wait_for_function('window.dubMixViewer')
 q.locator('#play').evaluate('e=>e.click()')
 f.wait_for_function('qaGeom().raw>100 && qaGeom().history>8',timeout=20000)
 assert f.locator('#dubWaterfallMode').count()==0
 assert f.evaluate('qaSilence()')==0
 assert q.locator('#dubDockView option[value="depth"]').inner_text()=='Wireframe'
 for theme in (['pearl'] if os.getenv('SHORT') else ['pearl','glass']):
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  f.wait_for_function('p=>qaGeom().pearl===p',arg=theme=='pearl')
  for view,mode in [('depth','wire'),('depth-hybrid','hybrid'),('depth-waterfall','waterfall')]:
   q.locator('#dubDockView').select_option(view)
   f.wait_for_function('v=>qaGeom().view===v',arg=view)
   for palette in (['blue'] if os.getenv('SHORT') else ['blue','heat','rainbow']):
    q.locator('#dubDockColor').select_option(palette)
    f.wait_for_function('([m,p])=>qaGeom().front?.mode===m&&qaGeom().palette===p&&qaGeom().front.colors.length>2',arg=[mode,palette])
    if mode=='wire':
     style=f.locator('#dubWireStyle');expect(style).to_be_visible()
     assert style.evaluate('e=>{let t=e.parentElement.querySelector("span").getBoundingClientRect(),r=e.getBoundingClientRect();return t.right<=r.left+1&&Math.abs((t.top+t.bottom-r.top-r.bottom)/2)<4}'),style.evaluate('e=>e.parentElement.getBoundingClientRect().toJSON()')
     style.select_option('color');f.wait_for_function('qaGeom().front?.style==="color"')
    else:expect(f.locator('#dubWireStyle')).to_be_hidden()
    d=f.evaluate('qaGeom()');assert d['dust']=='undefined' and len(set(d['front']['colors']))>2,(theme,view,palette,d)
    print(theme,view,palette,'color',d,flush=True)
    if mode=='wire':
     style.select_option('retro');f.wait_for_function('qaGeom().front?.style==="retro"')
     retro=f.evaluate('qaGeom()');assert len(set(retro['front']['colors']))==1 and retro['front']['native']==d['front']['native'],(retro,d)
     print(theme,view,palette,'retro',retro['front']['colors'][0],'native unchanged',retro['front']['native'],flush=True)
     if palette=='blue':q.screenshot(path=f'/tmp/dub-waterfall-style-{theme}-retro'+('-landscape' if os.getenv('SHORT') else '')+'.png')
     style.select_option('color')
    if palette=='rainbow':q.screenshot(path=f'/tmp/dub-waterfall-style-{theme}-{mode}.png')
 assert not err,err
 b.close()

"""Real embedded waterfall/wireframe front palette renders with measured multilevel audio."""
import os,sys
from playwright.sync_api import sync_playwright
from urllib.request import urlopen
root=sys.argv[1].rstrip('/')
url=root+'/dub-viewer/embed.html'
s=urlopen(url).read().decode()
s=s.replace('wireStrokePalette(c,wireRidgeMemo.colors,frontPalette);','window.qaFront={mode:"wire",levels:wireRidgeMemo.colors.map((p,i)=>p?i:null).filter(i=>i!==null),actual:[],palette:frontPalette.slice(),pearl:pearlPlot()};window.qaFrontActive=true;wireStrokePalette(c,wireRidgeMemo.colors,frontPalette);window.qaFrontActive=false;',1)
s=s.replace('wireStrokePalette(c,wirePalettePaths(points,(x,level)=>project(x,0,level)),paletteRGB);','const frontPaths=wirePalettePaths(points,(x,level)=>project(x,0,level));window.qaFront={mode:useHybrid?"hybrid":"waterfall",levels:frontPaths.map((p,i)=>p?i:null).filter(i=>i!==null),actual:[],palette:paletteRGB.slice(),pearl:pearlPlot()};window.qaFrontActive=true;wireStrokePalette(c,frontPaths,paletteRGB);window.qaFrontActive=false;',1)
s=s.replace("g.strokeStyle='rgb('+palette[k]+')';g.stroke(buckets[k]);","g.strokeStyle='rgb('+palette[k]+')';g.stroke(buckets[k]);if(window.qaFrontActive)window.qaFront.actual.push([k,g.strokeStyle]);",1)
s=s.replace('window.dubMixViewer=Object.freeze({','''window.qaMeasured=()=>{const raw=latestWaterfallCapture?.raw||[];return Array.from(raw).filter((_,i)=>i%2===1);};
window.qaGap=()=>{const pts=[0,.2,1,.1,.3,0,.8,.7,1,.9,.9,0];return wirePalettePaths(pts,(x,y)=>[x,y]).map((p,i)=>p?i:null).filter(i=>i!==null);};
window.dubMixViewer=Object.freeze({''')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1100,'height':800});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 q.route('**/qa-host.html',lambda r:r.fulfill(body='<iframe style="width:1050px;height:760px;border:0" src="/dub-viewer/embed.html"></iframe>',content_type='text/html'))
 q.route('**/dub-viewer/embed.html*',lambda r:r.fulfill(body=s,content_type='text/html'))
 q.goto(root+'/qa-host.html')
 f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u)
 f.wait_for_function('window.dubMixViewer')
 f.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const tap=ctx.createGain();
 for(const [freq,amp] of [[97,.6],[997,.09],[3190,.01]]){const os=ctx.createOscillator(),g=ctx.createGain();os.frequency.value=freq;g.gain.value=amp;os.connect(g).connect(tap);os.start();}
 window.qaTap=tap;dubMixViewer.setView('depth');dubMixViewer.attach({tap,clock:()=>({seconds:ctx.currentTime,duration:90,running:true,epoch:1})});}""")
 f.wait_for_function('qaMeasured().some(v=>v>.5)',timeout=20000)
 assert f.evaluate('qaGap()')==[19,58],f.evaluate('qaGap()')
 for mode in ['wire','hybrid','waterfall']:
  for theme in ['pearl','glass']:
   f.evaluate('dubMixViewer.setTheme',theme)
   for palette in ['blue','heat','rainbow']:
    f.evaluate('dubMixViewer.setColor',palette)
    f.wait_for_function('([m,p])=>window.qaFront?.mode===m&&qaFront.actual.length>5&&qaFront.pearl===p',arg=[mode,theme=='pearl'])
    d=f.evaluate('qaFront');measure=f.evaluate('qaMeasured()')
    assert d['mode']==mode and d['pearl']==(theme=='pearl')
    assert len(d['levels'])>5 and all(i in [k for k,_ in d['actual']] for i in d['levels'])
    for i,stroke in d['actual']:
     assert stroke=='#'+''.join(f'{int(x):02x}' for x in d['palette'][i].split(',')),(mode,theme,palette,i,stroke,d['palette'][i])
    assert max(measure)>.5 and max(d['levels'])>32
    print(mode,theme,palette,'front LUT levels=',d['levels'],'actual stroke colors=',[v for _,v in d['actual']],flush=True)
    if palette=='rainbow':q.screenshot(path=f'/tmp/dub-waterfall-front-{mode}-{theme}.png')
  if mode!='waterfall':f.evaluate('document.querySelector("#dubWaterfallMode").click()')
 f.evaluate('qaTap.gain.value=0');f.wait_for_function('qaMeasured().length>20&&Math.max(...qaMeasured())<.01',timeout=15000)
 print('silence max measured=',max(f.evaluate('qaMeasured()')),'gap sample palette indices=',f.evaluate('qaGap()'),flush=True)
 assert not errors,errors
 b.close()

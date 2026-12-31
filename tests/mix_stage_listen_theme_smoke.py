"""Hosted Listening palette/coverage: actual canvas and exact same Surface backing."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(int(10000*math.sin(2*math.pi*930*i/48000)) if i>48000 else 0 for i in range(48000*5))).tobytes())
hook="""
window.qaListenPixels=()=>{
 const freqs=Array.from({length:2000},(_,i)=>[20+10*i, i>500&&i<600?-30:-Infinity]).flat();
 const f={listenRaw:Float32Array.from(freqs)},cv=listenHeatColumn(f),data=cv.getContext('2d').getImageData(0,0,1,cv.height).data;
 const pixels=Array.from({length:cv.height},(_,i)=>Array.from(data.slice(i*4,i*4+4)));
 return {quiet:pixels.at(-1),active:pixels.find(p=>p[3]===255&&p[0]>50),count:pixels.filter(p=>p[3]===255).length};
};
window.qaListeningBassCoverage=()=>{
 const raw=[];for(let i=7;i<62;i++)raw.push(i*48000/16384,-35);for(let i=31;i<3414;i++)raw.push(i*48000/8192,-35);
 const col=listenHeatColumn({listenRaw:Float32Array.from(raw)}),g=col.getContext('2d'),H=col.height,p=g.getImageData(0,0,1,H).data;
 let rows=0,holes=0;for(let y=0;y<H;y++){const Hz=listenFreq((y+.5)/H);if(Hz>24&&Hz<100){rows++;if(p[(H-1-y)*4+3]!==255)holes++;}}
 return {rows,holes,H};
};
window.qaPhaseTrace=()=>{
 const saved=levelFrames;levelFrames=[Float32Array.from({length:2048},(_,i)=>.6*Math.sin(i*.055)),Float32Array.from({length:2048},(_,i)=>.6*Math.cos(i*.055))];
 const cv=listenUI.phase,g=cv.getContext('2d'),orig=g.lineTo,origMove=g.moveTo;let lines=0,moves=0;
 g.lineTo=function(...a){lines++;return orig.apply(this,a);};g.moveTo=function(...a){moves++;return origMove.apply(this,a);};
 try{listenPhase();const data=g.getImageData(0,0,cv.width,cv.height).data;let hash=0;for(let i=0;i<data.length;i++)hash=(Math.imul(hash,31)+data[i])|0;return {lines,moves,hash,correlation:listenUI.correlation.textContent};}
 finally{g.lineTo=orig;g.moveTo=origMove;levelFrames=saved;}
};
window.qaListeningSeams=()=>{
 const raw=Float32Array.of(100,-25,200,-25,500,-25,1000,-25,2000,-25,5000,-25,10000,-25);
 const frames=[4,4.11,4.31,4.42].map(t=>({t,listenRaw:raw}));listenStrip=null;
 const t=4.43;listenNow(t,frames);const cv=listenUI.now,g=cv.getContext('2d'),w=cv.width,h=cv.height;
 const alpha=at=>{const x=Math.min(w-1,Math.floor((at-(t-6))/6*w));const data=g.getImageData(x,0,1,h).data;return Array.from({length:h},(_,i)=>data[4*i+3]).filter(x=>x===255).length;};
 return {adjacent:alpha(4.055),unmeasured:alpha(4.21),later:alpha(4.365)};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1240,'height':860});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
 q.locator('#import').set_input_files({'name':'theme-test.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click()
 sel=q.locator('#dubDockView');f=q.frame_locator('#dubMixView')
 q.locator('#finish').evaluate('(e)=>{e.value="pearl";e.dispatchEvent(new Event("change"));}')
 sel.select_option('depth-surface');expect(f.locator('#audioViewer')).to_have_attribute('data-fit-hosted','depth-surface')
 style=f.locator('.dv-stage').evaluate('e=>getComputedStyle(e).backgroundImage');assert 'rgb(255, 255, 255)' in style,style
 sel.select_option('listen');expect(f.locator('#audioViewer')).to_have_attribute('data-fit-hosted','listen')
 plots=['dlSpectrum','dlNow','dlPhase']
 result={id:f.locator('#'+id).evaluate('e=>getComputedStyle(e).backgroundImage') for id in plots}
 assert all(v==style for v in result.values()),result
 alignment=f.locator('#dlLevels').evaluate('''e=>Array.from(e.querySelectorAll('.dl-meter-group')).map(g=>{const center=n=>{const r=n.getBoundingClientRect();return r.left+r.width/2};const wells=[...g.querySelectorAll('.dl-level-well')];return {title:center(g.querySelector('header')),rails:wells.reduce((a,n)=>a+center(n),0)/wells.length,widths:wells.map(n=>n.getBoundingClientRect().width)}})''');assert all(abs(x['title']-x['rails'])<2 for x in alignment),alignment;print('Meter centering',alignment,flush=True)
 q.locator('#dubDockListenColor').select_option('warm')
 pearl=f.locator('#audioViewer').evaluate('e=>e.ownerDocument.defaultView.qaListenPixels()')
 coverage=f.locator('#audioViewer').evaluate('e=>e.ownerDocument.defaultView.qaListeningBassCoverage()');assert coverage['rows']>50 and coverage['holes']==0,coverage;print('Continuous calibrated-bin bass raster',coverage,flush=True)
 assert pearl['quiet'][3]==0 and 0<pearl['count']<320 and pearl['active'],pearl
 trace1=f.locator('#audioViewer').evaluate('e=>e.ownerDocument.defaultView.qaPhaseTrace()')
 q.locator('#dubDockListenColor').select_option('rainbow');trace2=f.locator('#audioViewer').evaluate('e=>e.ownerDocument.defaultView.qaPhaseTrace()')
 assert trace1['lines']>=2047 and trace1['lines']==trace2['lines'] and trace1['hash']!=trace2['hash'] and trace1['correlation']==trace2['correlation'],(trace1,trace2)
 print('Pearl actual sample-joined trace color switch',trace1,trace2,flush=True)
 q.locator('#dubDockListenColor').select_option('warm');q.screenshot(path='/tmp/dub-listen-pearl.png')
 q.locator('#finish').evaluate('(e)=>{e.value="glass";e.dispatchEvent(new Event("change"));}')
 expect(f.locator('html')).to_have_attribute('data-mix-finish','glass')
 colors={id:f.locator('#'+id).evaluate('e=>getComputedStyle(e).backgroundColor') for id in plots}
 assert set(colors.values())=={'rgb(10, 17, 32)'},colors
 glass=f.locator('#audioViewer').evaluate('e=>e.ownerDocument.defaultView.qaListenPixels()')
 assert glass['quiet']==[9,14,25,255] and glass['active']==pearl['active'] and glass['count']==320,(glass,pearl)
 seams=f.locator('#audioViewer').evaluate('e=>e.ownerDocument.defaultView.qaListeningSeams()');assert seams['adjacent']>seams['unmeasured'] and seams['later']>seams['unmeasured'],seams
 print('Listening actual raster seams',seams,flush=True)
 q.screenshot(path='/tmp/dub-listen-glass.png')
 print('Pearl exact shared Surface backdrop',style,flush=True);print('Glass original plot background',colors,flush=True);print('Same active FFT pigment, floor transparent only in Pearl:',pearl,glass,flush=True);assert not errors,errors
 b.close()

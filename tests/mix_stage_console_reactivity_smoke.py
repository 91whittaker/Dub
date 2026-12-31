"""Real console playback, calibrated meter level and fader gesture latency."""
import io,wave,math,array,os,sys,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
old='baseline' in sys.argv
buf=io.BytesIO();rate=48000
with wave.open(buf,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(32767*.22*math.sin(2*math.pi*997*i/rate)) for i in range(rate*18))).tobytes())
hook='''window.qaConsoleStats={dur:[],at:[]};window.qaOpenComp=()=>{initFx(tracks[0].fx[0],'graphicEq');syncRouting();draw();openPluginWindow(tracks[0],0);};window.qaComp=()=>JSON.stringify(tracks[0].fx[0]);const od=drawTrackDb;drawTrackDb=(id,e)=>{const t=performance.now();od(id,e);if(e.consoleMeter&&id===tracks[0].id){qaConsoleStats.dur.push(performance.now()-t);qaConsoleStats.at.push(t);}};window.qaConsoleData=()=>({running,gain:tracks[0].gain,meters:[...consoleControls].map(([id,e])=>({id,h:e.db.parts[0].h,db:e.db.parts[0].db,transform:e.db.parts[0].fill.style.transform,clip:getComputedStyle(e.db.parts[0].fill).clipPath,level:e.db.parts[0].fill.style.getPropertyValue("--db-level")})),stats:qaConsoleStats});'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for viewport in [{'width':1200,'height':850},{'width':844,'height':610}]:
  q=b.new_page(viewport=viewport,has_touch=viewport['width']<1000);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  src=(Path('/tmp/dub-dec31-console-before.js').read_text() if old else q.request.get(url+'studio-muse-ready.js').text())+'\n'+hook
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'))
  if old:q.route('**/console-meter-layer.css?*',lambda r:r.fulfill(body=Path('/tmp/dub-dec31-console-before.css').read_text(),content_type='text/css'))
  q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(url);q.locator('#import').set_input_files([{'name':f'console-{i}.wav','mimeType':'audio/wav','buffer':buf.getvalue()} for i in range(4)]);expect(q.locator('#tracks .clip')).to_have_count(4,timeout=60000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=60000)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('mixer-console');expect(q.locator('#consoleBank .console-strip')).to_have_count(6)
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaConsoleData().running&&qaConsoleData().meters[0].db>-25');q.wait_for_timeout(400)
  q.evaluate('qaConsoleStats.at=[];qaConsoleStats.dur=[]');q.wait_for_timeout(1500);info=q.evaluate('qaConsoleData()');ats=info['stats']['at'];gaps=[b-a for a,b in zip(ats,ats[1:])];assert len(ats)>15,info
  assert abs(info['meters'][0]['db']-20*math.log10(.22/math.sqrt(2)))<1.1,info['meters'][0]
  if not old:assert info['meters'][0]['level']==info['meters'][0]['h'] and info['meters'][0]['clip'].startswith('inset('),info['meters'][0]
  fader=q.locator('#consoleBank .console-strip').first.locator('.track-fader-control');r=fader.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']*.25;before=info['gain'];start=time.monotonic();q.mouse.move(x,y);q.mouse.down();q.mouse.move(x,y+min(55,r['height']*.23),steps=8);q.mouse.up();q.wait_for_function('qaConsoleData().gain<.9');after=q.evaluate('qaConsoleData()');assert after['running'] and after['gain']<before and not errors,(before,after,errors)
  print('BASE' if old else 'NEW',viewport,'meter updates',len(ats),'median interval ms',round(statistics.median(gaps),1),'p95 interval',round(sorted(gaps)[int(.95*(len(gaps)-1))],1),'JS meter median',round(statistics.median(info['stats']['dur']),3),'gesture ms',round((time.monotonic()-start)*1000),'gain',before,after['gain'],flush=True)
  q.evaluate('qaOpenComp()');knob=q.locator('#pluginWindows .fx-graphic-slider').nth(3);expect(knob).to_be_visible(timeout=15000);k=knob.bounding_box();kx=k['x']+k['width']/2;ky=k['y']+k['height']/2;params=q.evaluate('qaComp()');start=time.monotonic();q.mouse.move(kx,ky);q.mouse.down();q.mouse.move(kx,ky+max(10,k['height']*.25),steps=8);q.mouse.up();q.wait_for_function('(v)=>qaComp()!==v',arg=params);print('plugin knob while console playing ms',round((time.monotonic()-start)*1000),flush=True);assert q.evaluate('qaConsoleData().running') and not errors,errors
  q.close()
 b.close()

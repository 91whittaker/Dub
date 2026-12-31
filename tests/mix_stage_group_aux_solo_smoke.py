"""Actual selected aux/track Solo keys, disconnected return and connected feeder."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*15):a.extend((round(7000*math.sin(i*2*math.pi*997/48000)),round(7000*math.sin(i*2*math.pi*997/48000))))
 w.writeframes(a.tobytes())
hook="""
window.qaSolo={
 setup(){const a=tracks.find(t=>t.clips.length);a.name='Feeder';const b=newTrack('Selected A','stereo'),c=newTrack('Selected B','stereo'),wet=addAuxReturn('Connected Return'),empty=addAuxReturn('Empty Return');a.sends[0]={target:wet.id,db:0};syncRouting();draw();return {a:a.id,b:b.id,c:c.id,wet:wet.id,empty:empty.id};},
 state(){const m=auxMonitorUI();return {all:routingData().map(t=>({id:t.id,name:t.name,solo:!!t.solo,ui:mixValue(t,'solo'),mute:!!t.mute})),selected:[...(timelineTrackSelection??[])],feeders:[...(m?.feeders??[])],direct:[...(m?.direct??[])],sources:[...(m?.sources??[])]};},
 async measure(id){const a=auxes.find(t=>t.id===id),n=router.node(a),an=audio.createAnalyser(),buf=new Float32Array(2048);an.fftSize=2048;n.post.connect(an);await new Promise(r=>setTimeout(r,150));an.getFloatTimeDomainData(buf);n.post.disconnect(an);return Math.max(...buf.map(Math.abs));}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for theme,mod in [('glass','Control'),('pearl','Meta')]:
  q=b.new_page(viewport={'width':1440,'height':960});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.add_init_script(f"localStorage.setItem('mix-stage-finish','{theme}')")
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
  q.goto(url);q.locator('#import').set_input_files({'name':'synthetic-feeder.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
  ids=q.evaluate('qaSolo.setup()')
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('mixer-console')
  def choose(id,m=None):
   strip=q.locator(f'#consoleBank [data-channel="{id}"]')
   strip.locator('.muse-ch-rename').click(modifiers=[m] if m else []) if strip.locator('.muse-ch-rename').count() else strip.click(modifiers=[m] if m else [])
  # Select through real channel clicks; avoid the editable title or a fader.
  def select(id,m=None):
   strip=q.locator(f'#consoleBank [data-channel="{id}"]')
   strip.click(position={'x':4,'y':4},modifiers=[m] if m else [])
  select(ids['b'])
  for key in ['c','wet','empty']:select(ids[key],mod)
  s=q.evaluate('qaSolo.state()');assert set(s['selected'])==set(str(ids[k]) for k in ['b','c','wet','empty']),s
  q.keyboard.press('s');s=q.evaluate('qaSolo.state()');print(theme,'enabled',s,flush=True)
  assert all(next(t for t in s['all'] if t['id']==ids[k])['solo'] for k in ['b','c','wet','empty']),s
  assert ids['a'] in s['feeders'] and ids['a'] in s['sources'] and ids['wet'] in s['direct'] and ids['empty'] in s['direct'],s
  q.locator('#play').evaluate('(e)=>e.click()');q.wait_for_timeout(400)
  peak=q.evaluate('qaSolo.measure('+repr(ids['wet'])+')');print('routed return measured peak',peak,flush=True);assert peak>.01,peak
  q.locator('#dubViewDock').focus();q.keyboard.press('s');s=q.evaluate('qaSolo.state()');assert not any(t['solo'] for t in s['all']),s
  q.keyboard.press('m');s=q.evaluate('qaSolo.state()');assert all(next(t for t in s['all'] if t['id']==ids[k])['mute'] for k in ['b','c','wet','empty']),s
  q.keyboard.press('m');assert not any(t['mute'] for t in q.evaluate('qaSolo.state()')['all'])
  assert not errors,errors;q.close()
 b.close()

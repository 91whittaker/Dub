import io,wave,os,sys,numpy as np,math
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1]; buf=io.BytesIO();rate=48000;t=np.arange(rate*24)/rate
# Calibrated deterministic test signals only, not musical material.
beat=(t%0.5); env=(1-np.exp(-beat*500))*np.where(beat<.2,1,np.exp(-(beat-.2)*20))
amp=np.where(t<2,.05,.98)
a=(amp*env*np.sin(2*np.pi*75*t)*32767).astype('<i2')
with wave.open(buf,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(a.tobytes())
hook="""window.qaKaleido=()=>({t:position(),running,clock:viewerSessionClock()});window.qaKaleidoSeek=t=>loc(t,true);window.qaKaleidoSetGrid=(tempo,origin)=>{$('bpm').value=tempo;gridOrigin=origin;beatMap=null;followBeat=false;};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for theme,width,height in [('glass',700,600),('pearl',844,390)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<1000,device_scale_factor=.5);errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
  src=q.request.get(base+'studio-muse-ready.js').text()+'\n'+hook
  q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'))
  q.goto(base);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  q.locator('#import').set_input_files({'name':'synthetic-75hz-step.wav','mimeType':'audio/wav','buffer':buf.getvalue()})
  expect(q.locator('#importBtn')).to_have_text('Import',timeout=30000);expect(q.locator('#tracks .clip').first).to_be_visible(timeout=20000)
  q.evaluate('qaKaleidoSetGrid(120,0.125)')
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('kaleidoscope')
  fr=q.frame_locator('#dubMixView');panel=fr.locator('#dubKaleidoscopeView');expect(panel).to_be_visible(timeout=20000)
  frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u)
  stats=lambda:frame.evaluate('dubMixViewer.kaleidoscopeStats()')
  q.locator('#dubDockColor').select_option('rainbow');expect(panel.locator('canvas')).to_be_visible()
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaKaleido().running')
  frame.wait_for_function('dubMixViewer.kaleidoscopeStats().measured',timeout=10000)
  weak=stats();assert weak['bassMove']==0 and weak['bassDb']<-12,weak;assert panel.locator('[data-key=threshold]').input_value()=='-12'
  q.evaluate('qaKaleidoSeek(3.0)');frame.wait_for_function('dubMixViewer.kaleidoscopeStats().measured && dubMixViewer.kaleidoscopeStats().seconds>=3.1',timeout=30000)
  frame.wait_for_function('dubMixViewer.kaleidoscopeStats().bassMove>.2',timeout=30000)
  good=[weak,stats()];print('weak/strong peaks',weak['bassDb'],good[1]['bassDb'],'movement',good[1]['bassMove'],flush=True)
  frame.wait_for_function('Math.max(...dubMixViewer.kaleidoscopeStats().energy)>0.55 && dubMixViewer.kaleidoscopeStats().measured',timeout=20000);good.append(stats())
  panel.locator('[data-key=threshold]').evaluate("e=>{e.value=-20;e.dispatchEvent(new Event('input'))}");assert panel.locator('[data-key=thresholdValue]').inner_text()=='−20 dB'
  panel.locator('[data-key=threshold]').evaluate("e=>{e.value=-12;e.dispatchEvent(new Event('input'))}");assert panel.locator('[data-key=thresholdValue]').inner_text()=='−12 dB'
  assert good
  assert max(max(s['energy']) for s in good)>0.55,good
  assert all(abs(s['regularPulse']-(.5+.5*math.cos(2*math.pi*s['gridIndex'])))<.000001 for s in good if s['gridIndex']>=0),good
  assert all(s['bpm']==120 and s['palette']=='rainbow' for s in good),good
  assert max(s['bassMove'] for s in good if s['seconds']>=2)>0.2,[(s['seconds'],s['bassDb'],s['bassMove']) for s in good]
  assert weak['bassMove']==0
  q.locator('#dubDockColor').select_option('heat');frame.wait_for_function("dubMixViewer.kaleidoscopeStats().palette==='heat'")
  s=stats();assert s['measured'];assert s['renderer'] in ['WebGL','Canvas'],s
  q.evaluate('qaKaleidoSetGrid(96,0.125)');s=frame.wait_for_function('(()=>{const q=dubMixViewer.kaleidoscopeStats();return q.bpm===96&&q.measured&&q.gridIndex>=0?q:false;})()',timeout=20000).json_value();assert abs(s['regularPulse']-(.5+.5*math.cos(2*math.pi*s['gridIndex'])))<.000001
  dims=panel.evaluate("e=>({h:e.clientHeight,scroll:e.scrollHeight,chart:e.querySelector('canvas').getBoundingClientRect().height})");assert dims['chart']>80 and dims['scroll']<=dims['h']+10,dims
  q.screenshot(path=f'/tmp/dub-kaleidoscope-integrated-{theme}.png')
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('!qaKaleido().running');frame.wait_for_function('!dubMixViewer.kaleidoscopeStats().measured')
  q.locator('#dubDockView').select_option('depth-surface');expect(panel).to_be_hidden()
  s=stats();assert not s['active'] and not s['attached'],s
  q.locator('#dubDockView').select_option('kaleidoscope');expect(panel).to_be_visible()
  assert not errs,errs
  print(theme,width,height,dims,'WebGL, grid phase, palette, pause, attach lifecycle passed; max bass movement',max(s['bassMove'] for s in good),flush=True)
  q.close()
 b.close()

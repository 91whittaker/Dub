"""Actual integrated LUFS is unchanged when choosing platform or custom reference."""
import io,wave,os,sys,numpy as np
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/')+'/';f=io.BytesIO();rate=48000;t=np.arange(rate*8)/rate
a=(.23*np.sin(2*np.pi*997*t)*32767).astype('<i2')
with wave.open(f,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(a.tobytes())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for theme,width,height in [('pearl',1200,850),('glass',390,844),('pearl',844,390)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<1000);errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
  q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(base);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  q.locator('#import').set_input_files({'name':'reference-calibration.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('loudness');fr=q.frame_locator('#dubMixView');panel=fr.locator('#dubLoudnessView');expect(panel).to_have_attribute('data-analysis','ready',timeout=60000)
  measured=fr.locator('#dubLoudnessI').inner_text();assert measured!='—';integrated=float(measured.replace('−','-'))
  seek=fr.locator('#dubLoudnessSeek');seek.evaluate('(e)=>{e.value=4;e.dispatchEvent(new Event("change"))}')
  m=fr.locator('#dubLoudnessM').inner_text();select=fr.locator('#dubLoudnessTarget')
  for name,ref in [('spotify',-14),('youtube',-14),('apple',-16),('spotify-loud',-11),('spotify-quiet',-19),('-23',-23)]:
   select.select_option(name);expect(panel).to_have_attribute('data-reference',str(ref));expect(fr.locator('#dubLoudnessI')).to_have_text(measured);expect(fr.locator('#dubLoudnessM')).to_have_text(m)
   delta=fr.locator('#dubLoudnessIntegratedDelta').inner_text();assert delta!='—';print(theme,width,name,measured,delta,flush=True)
  select.select_option('custom');custom=fr.locator('#dubLoudnessCustom');expect(custom).to_be_visible();custom.fill('-12.7');expect(panel).to_have_attribute('data-reference','-12.7');expect(fr.locator('#dubLoudnessI')).to_have_text(measured)
  custom.fill('-99');expect(custom).to_have_attribute('aria-invalid','true');expect(panel).to_have_attribute('data-reference','')
  custom.fill('-17.3');expect(panel).to_have_attribute('data-reference','-17.3');select.select_option('off');expect(panel).to_have_attribute('data-reference','');expect(custom).to_be_hidden();expect(fr.locator('#dubLoudnessI')).to_have_text(measured)
  select.select_option('custom');expect(custom).to_have_value('-17.3');q.locator('#dubDockView').select_option('scope');q.locator('#dubDockView').select_option('loudness');expect(custom).to_have_value('-17.3')
  dims=panel.evaluate("e=>({plot:e.querySelector('.dloud-plot').getBoundingClientRect().height,w:e.clientWidth,scroll:e.scrollWidth})");assert dims['plot']>65 and dims['scroll']<=dims['w']+2,dims
  print('PASS',theme,width,dims,'integrated',integrated,flush=True);assert not errs,errs;q.close()
 b.close()

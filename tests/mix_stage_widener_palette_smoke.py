"""Actual stock and Pro Widener scopes share Listening palette while preserving correlation."""
import array,io,math,os,sys,wave,json
from playwright.sync_api import sync_playwright,expect
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*30):a.extend((int(12000*math.sin(2*math.pi*750*i/48000)),int(-12000*math.sin(2*math.pi*750*i/48000))))
 w.writeframes(a.tobytes())
hook="""
window.qaWide={
 setup(){const t=tracks.find(t=>t.clips.length);initFx(t.fx[0],'widener');initFx(t.fx[1],'widener','pro');Object.assign(t.fx[0].params,{width:120});Object.assign(t.fx[1].params,{width:120});active=t.id;draw();},
 open(i){openPluginWindow(tracks.find(t=>t.clips.length),i);},
}
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1280,'height':900});url=sys.argv[1];errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
 q.goto(url,wait_until='domcontentloaded');q.locator('#import').set_input_files({'name':'synthetic-antiphase.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
 q.evaluate('qaWide.setup()');q.locator('#play').click();q.wait_for_timeout(800)
 q.evaluate('qaWide.open(0)')
 standard=q.locator('#pluginWindows .fx-image-canvas:visible').first;expect(standard).to_be_visible(timeout=8000)
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme)
  for palette in ['warm','blue','heat','rainbow']:
   q.evaluate('(p)=>localStorage.setItem("dubListenPalette",p)',palette)
   expect(standard).to_have_attribute('data-scope-palette',palette)
   q.wait_for_function("Number(document.querySelector('#pluginWindows .fx-image-canvas')?.dataset.correlation)<-.99",timeout=7000)
   corr=q.locator('#pluginWindows [aria-label="Stereo output correlation"]').first
   expect(corr).to_have_attribute('data-polarity','negative')
   print('stock',theme,palette,standard.get_attribute('data-correlation'),corr.inner_text(),flush=True)
 q.evaluate('qaWide.open(1)')
 pro=q.locator('#pluginWindows [data-muse-vectorscope]').first;trace=pro.locator('[data-scope-trace]')
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme)
  for palette in ['warm','blue','heat','rainbow']:
   q.evaluate('(p)=>localStorage.setItem("dubListenPalette",p)',palette)
   expect(pro).to_have_attribute('data-scope-palette',palette);assert float(pro.get_attribute('data-phase-value'))<-.99
   expect(pro).to_have_attribute('data-muse-vectorscope','negative')
   expect(trace).to_have_attribute('stroke',__import__('re').compile('^url\\(#.*scopeTraceGrad\\)$'))
   z=pro.evaluate("""e=>({stops:[...e.querySelectorAll('radialGradient stop')].map(n=>n.getAttribute('stop-color')),d:e.querySelector('[data-scope-trace]').getAttribute('d'),warning:[...e.querySelectorAll('text')].find(n=>n.textContent.includes('Out of phase'))?.getAttribute('fill')})""")
   assert len(z['stops'])==9 and len(set(z['stops']))>=8
   assert z['warning'] in ('#a82649','#fb7185')
   print('pro',theme,palette,z['stops'],z['warning'],flush=True)
 assert not errors,errors
 b.close()

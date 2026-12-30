"""Actual loaded Multiband stock insert, control layout, measured DSP UI."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(32767*(.15*math.sin(2*math.pi*100*i/48000)+.48*math.sin(2*math.pi*800*i/48000)+.13*math.sin(2*math.pi*6000*i/48000))) for i in range(48000*16))).tobytes())
hook="""
window.qaMultiband={
 open(){const t=tracks.find(t=>t.clips.length);editInsert(t,0,slot=>initFx(slot,'multiband',undefined,t.kind));openPluginWindow(t,0);},
 params(){const t=tracks.find(t=>t.clips.length);return t.fx[0].params;}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1200,'height':850});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text()+hook)
 q.route('**/studio-muse-ready.js?*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'multiband-test.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=12000)
 q.locator('#tracks [data-slot-kind="insert"][data-slot-index="0"]').first.click()
 q.locator('#insertFlyout').get_by_role('button',name='Dynamics',exact=True).click()
 q.locator('#insertFlyout').get_by_role('button',name='Dub Multiband Compressor',exact=True).click()
 card=q.locator('#pluginWindows .fx-card[data-fx=multiband]');expect(card).to_be_visible()
 expect(card.locator('.fx-knob')).to_have_count(17);expect(card.locator('.fx-multiband-status')).to_have_text('Play audio to measure gain reduction')
 initial=q.evaluate('qaMultiband.params()');print('defaults',initial,flush=True);assert all(initial[b+'Ratio']==1 and initial[b+'Makeup']==0 for b in ['low','mid','high'])
 mid=card.get_by_role('slider',name='Dub Multiband Compressor Mid Ratio');mid.press('End')
 assert q.evaluate('qaMultiband.params().midRatio')==20
 q.locator('#pluginWindows .plugin-window-tools').get_by_role('button',name='Reset Dub Multiband Compressor to defaults').click();assert q.evaluate('qaMultiband.params().midRatio')==1
 mid.press('End')
 for width,height in [(1200,850),(390,844),(844,390)]:
  q.set_viewport_size({'width':width,'height':height})
  for theme in ['glass','pearl']:
   q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme);q.wait_for_timeout(150)
   dims=card.evaluate("""e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,rows:[...e.querySelectorAll('.fx-multiband-knobs')].map(x=>({w:x.clientWidth,scroll:x.scrollWidth,children:x.children.length,cols:getComputedStyle(x).gridTemplateColumns,ys:[...x.children].map(a=>a.getBoundingClientRect().top),knob:x.querySelector('.fx-knob').getBoundingClientRect().width})),ink:getComputedStyle(e).color,background:getComputedStyle(e).backgroundImage}}""")
   assert all(x['children']==5 and x['scroll']<=x['w']+2 and max(x['ys'])-min(x['ys'])<1 and x['knob']>=30 for x in dims['rows']),dims
   print(width,theme,dims,flush=True)
   q.screenshot(path=f'/tmp/dub-multiband-host-{width}-{theme}.png')
 q.set_viewport_size({'width':1200,'height':850});q.locator('#play').evaluate('e=>e.click()')
 q.wait_for_function("""()=>{const e=document.querySelector('#pluginWindows .fx-card[data-fx=multiband] output[aria-label="Mid band gain reduction in dB"]');return e?.textContent.startsWith('−')&&parseFloat(e.textContent.slice(1))>3}""",timeout=15000)
 values=card.locator('.fx-multiband-band output[aria-label$="gain reduction in dB"]').all_inner_texts();print('actual DSP gain reduction UI',values,flush=True)
 assert values[0]=='0.0 dB' and values[2]=='0.0 dB' and values[1].startswith('−'),values
 q.screenshot(path='/tmp/dub-multiband-host-live.png')
 q.locator('#play').evaluate('e=>e.click()');expect(card.locator('.fx-multiband-status')).to_have_text('Play audio to measure gain reduction',timeout=4000)
 assert not errors,errors
 b.close()

"""Live, measured listening levels and responsive card layout in hosted Mix Stage."""
import os,sys,array,math,io,wave,cmath
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''))
 w.writeframes(array.array('h',(x for i in range(48000*20) for x in (round(16000*math.sin(2*math.pi*500*i/48000)) if i<48000*8 else 0,round(8000*math.sin(2*math.pi*700*i/48000)) if i<48000*8 else 0))).tobytes())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1200,'height':850})
 url=sys.argv[1]
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+'\nwindow.qaListenSeek=t=>loc(t);window.qaListenRunning=()=>running;'))
 q.goto(url);q.locator('#import').set_input_files({'name':'stereo-level-test.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
 iframe=q.frame_locator('#dubMixView');card=iframe.locator('#dlLevels');expect(card).to_be_visible()
 frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 frame.wait_for_function("""()=>[...document.querySelectorAll('#dlLevels .dl-lr-level .dl-level-well')].every(e=>e.hasAttribute('data-measured'))""",timeout=10000)
 data=card.evaluate("""el=>[...el.querySelectorAll('.dl-lr-level')].map(e=>({peak:e.querySelector('output').textContent,rms:+e.querySelector('[role=meter]').getAttribute('aria-valuenow')}))""")
 print('Live measured L/R:',data,flush=True)
 assert abs(data[0]['rms']-data[1]['rms']-6.02)<.6,data
 assert abs(float(data[0]['peak'].replace('−','-'))-float(data[1]['peak'].replace('−','-'))-6.02)<.5,data
 # ITU BS.1770 K-weighting reference coefficients at 48kHz.
 def energy(freq,peak):
  z=cmath.exp(-2j*math.pi*freq/48000)
  h=(1.53512485958697-2.69169618940638*z+1.19839281085285*z*z)/(1-1.69065929318241*z+.73248077421585*z*z)
  h*= (1-2*z+z*z)/(1-1.99004745483398*z+.99007225036621*z*z)
  return (peak/32768)**2*abs(h)**2/2
 expected=-.691+10*math.log10(energy(500,16000)+energy(700,8000))
 frame.wait_for_function("document.querySelector('#dlShortTerm').textContent!=='—'",timeout=8000)
 readings=card.evaluate("el=>({m:el.querySelector('#dlMomentary').textContent,s:el.querySelector('#dlShortTerm').textContent,rail:+el.querySelector('#dlLoudnessRail').getAttribute('aria-valuenow'),bar:el.querySelector('#dlLoudnessRail').style.getPropertyValue('--lufs'),short:el.querySelector('#dlLoudnessRail').style.getPropertyValue('--short-lufs')})")
 print('Actual LUFS',readings,'reference',expected,flush=True)
 m,s=(float(readings[k].replace('−','-')) for k in ['m','s'])
 assert abs(m-expected)<.5 and abs(s-expected)<.5,readings
 assert abs(readings['rail']-m)<.1 and abs(float(readings['bar'].strip('%'))-(m+60)/60*100)<.2
 assert abs(float(readings['short'].strip('%'))-(s+60)/60*100)<.2
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"))}',theme)
  for w,h in [(1200,850),(844,390),(390,844)]:
   q.set_viewport_size({'width':w,'height':h});q.wait_for_timeout(250)
   layout=card.evaluate("""el=>{const a=el.getBoundingClientRect(),s=document.getElementById('dlPhase').getBoundingClientRect(),o=el.querySelector('.dl-short').getBoundingClientRect();return {card:[a.x,a.y,a.width,a.height],scope:[s.x,s.y,s.width,s.height],bottom:o.bottom,cardBottom:a.bottom,viewport:[innerWidth,innerHeight],rails:[...el.querySelectorAll('.dl-level-well')].map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height,r.bottom]}),groupWidths:[...el.querySelectorAll('.dl-meter-group')].map(e=>e.getBoundingClientRect().width)}}""")
   print(theme,w,h,layout,flush=True)
   assert layout['card'][2]>80 and layout['card'][3]>70 and layout['bottom']<=layout['cardBottom']+1 and layout['scope'][2]>55 and layout['scope'][3]>40,layout
   assert layout['card'][0]>=layout['scope'][0]+layout['scope'][2]-.5,layout
   assert all(h>w and h>=20 and b<=layout['cardBottom'] for w,h,b in layout['rails']),layout
 q.set_viewport_size({'width':1200,'height':850})
 q.evaluate('qaListenSeek(9)');
 if not q.evaluate('qaListenRunning()'):q.evaluate("document.querySelector('#play').click()")
 frame.wait_for_function("""()=>[...document.querySelectorAll('#dlLevels .dl-lr-level output')].every(e=>e.textContent==='−∞')""",timeout=14000)
 frame.wait_for_function("['--lufs','--short-lufs'].every(k=>document.querySelector('#dlLoudnessRail').style.getPropertyValue(k)==='0%')",timeout=8000)
 print('Measured silence',card.inner_text(),flush=True)
 q.screenshot(path='/tmp/dub-listen-meter-silence.png')
 b.close()

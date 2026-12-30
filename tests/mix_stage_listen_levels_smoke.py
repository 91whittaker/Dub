"""Live, measured listening levels and responsive card layout in hosted Mix Stage."""
import os,sys,array,math,io,wave
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''))
 w.writeframes(array.array('h',(x for i in range(48000*14) for x in (round(16000*math.sin(2*math.pi*500*i/48000)) if i<48000*8 else 0,round(8000*math.sin(2*math.pi*700*i/48000)) if i<48000*8 else 0))).tobytes())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1200,'height':850})
 q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'stereo-level-test.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#play').click();q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
 iframe=q.frame_locator('#dubMixView');card=iframe.locator('#dlLevels');expect(card).to_be_visible()
 frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 frame.wait_for_function("""()=>[...document.querySelectorAll('#dlLevels .dl-level-well')].every(e=>e.hasAttribute('data-measured'))""",timeout=10000)
 data=card.evaluate("""el=>[...el.querySelectorAll('.dl-lr-level')].map(e=>({peak:e.querySelector('output').textContent,rms:+e.querySelector('[role=meter]').getAttribute('aria-valuenow')}))""")
 print('Live measured L/R:',data,flush=True)
 assert abs(data[0]['rms']-data[1]['rms']-6.02)<.6,data
 assert abs(float(data[0]['peak'].replace('−','-'))-float(data[1]['peak'].replace('−','-'))-6.02)<.5,data
 print('Actual LUFS',iframe.locator('#dlMomentary').inner_text(),iframe.locator('#dlShortTerm').inner_text(),flush=True)
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"))}',theme)
  for w,h in [(1200,850),(844,390),(390,844)]:
   q.set_viewport_size({'width':w,'height':h});q.wait_for_timeout(250)
   layout=card.evaluate("""el=>{const a=el.getBoundingClientRect(),s=document.getElementById('dlPhase').getBoundingClientRect(),o=el.querySelector('.dl-short').getBoundingClientRect();return {card:[a.x,a.y,a.width,a.height],scope:[s.x,s.y,s.width,s.height],bottom:o.bottom,cardBottom:a.bottom,viewport:[innerWidth,innerHeight]}}""")
   print(theme,w,h,layout,flush=True)
   assert layout['card'][2]>80 and layout['card'][3]>70 and layout['bottom']<=layout['cardBottom']+1 and layout['scope'][2]>55 and layout['scope'][3]>40,layout
   assert layout['card'][0]>=layout['scope'][0]+layout['scope'][2]-.5,layout
 q.set_viewport_size({'width':1200,'height':850})
 frame.wait_for_function("""()=>[...document.querySelectorAll('#dlLevels .dl-lr-level output')].every(e=>e.textContent==='−∞')""",timeout=14000)
 print('Measured silence',card.inner_text(),flush=True)
 q.screenshot(path='/tmp/dub-listen-meter-silence.png')
 b.close()

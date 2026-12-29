"""Run with a local static server: python tests/mix_stage_timeline_meter_smoke.py URL.

Install Playwright and Chromium first. Meter input is deterministic.
"""
import array, io, math, os, sys, wave
from playwright.sync_api import sync_playwright,expect
def tone(seconds, pulse=False):
 f=io.BytesIO()
 with wave.open(f,'wb') as w:
  w.setparams((1,2,24000,0,'NONE','not compressed'))
  w.writeframes(array.array('h',(int(9000*math.sin(2*math.pi*430*i/24000)*(1 if not pulse else max(0,1-8*((i/24000-.3)%.46)))) for i in range(int(24000*seconds)))).tobytes())
 return f.getvalue()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 q=b.new_page(viewport={'width':1440,'height':1000})
 q.route('**/studio-muse-ready.js?*', lambda route: (lambda resp: route.fulfill(response=resp, body=resp.text()+'''
;window.qaOutputMeter=(l,r,t)=>{const oldNow=performance.now,oldSweep=sweepVoice;performance.now=()=>t;sweepVoice={};try{for(const [id,a] of [['left',l],['right',r]])paintOutputMeter(document.getElementById(id),{fftSize:8192,context:{sampleRate:48000},getFloatTimeDomainData:x=>x.fill(a)});}finally{performance.now=oldNow;sweepVoice=oldSweep;}};'''))(route.fetch()))
 q.goto(sys.argv[1],wait_until='domcontentloaded')
 if q.locator('#projectNew').is_visible():q.locator('#projectNew').click()
 clips=q.locator('#tracks .clip')
 q.locator('#ticks').click(position={'x':385,'y':10})
 q.locator('#setBarOneHere').evaluate('e=>e.click()')
 state=lambda:q.evaluate("""()=>({bar:+document.getElementById('ticks').dataset.barOneSeconds, x:document.querySelector('#ticks .mark')?.style.left, scroll:document.querySelector('#scroll').scrollLeft,bpm:document.querySelector('#bpm').value})""")
 initial=state()
 assert initial['bar']>2,initial
 for i,sec in enumerate([12,19],1):
  q.evaluate("document.querySelector('#scroll').scrollLeft=200")
  q.wait_for_timeout(120)
  before=state()
  q.locator('#import').set_input_files({'name':f'track-{i}.wav','mimeType':'audio/wav','buffer':tone(sec,True)})
  expect(clips).to_have_count(i,timeout=20000)
  q.wait_for_function("document.querySelector('#importBtn').textContent==='Import'")
  q.wait_for_timeout(300)
  after=state()
  print('import',i,before,after,flush=True)
  assert before['bar']==after['bar']==initial['bar'] and before['scroll']==after['scroll'], (before,after)
 for theme in ['glass','pearl']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme)
  q.wait_for_timeout(250)
  data=q.evaluate("""()=>[...document.querySelectorAll('#tracks .clip')].map(e=>{const f=e.closest('.row').querySelector('.track-fader-cap'),rgb=e.style.getPropertyValue('--clip-dark').slice(1).match(/../g).map(x=>parseInt(x,16)),cv=e.querySelector('canvas.clipwave'),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data,css='rgb('+rgb.join(', ')+')';let exact=0;for(let i=0;i<d.length;i+=4)if(d[i+3]===255&&[0,1,2].every(j=>d[i+j]===(document.documentElement.dataset.finish==='glass'?255:e.style.getPropertyValue('--clip-ink')==='#ffffff'?255:0)))exact++;return [css,(document.documentElement.dataset.finish==='glass'?getComputedStyle(e).borderColor:getComputedStyle(e).backgroundColor),getComputedStyle(f,'::after').backgroundColor,exact,getComputedStyle(e).backgroundColor];})""")
  print(theme,data,flush=True)
  assert all(a==b==c==bg and n>0 for a,b,c,n,bg in data),data
 q.evaluate("""()=>qaOutputMeter(.8,.15,10000)""")
 q.evaluate("""()=>qaOutputMeter(.05,.15,10200)""")
 state=q.evaluate("""()=>['left','right'].map(id=>{const m=document.getElementById(id), e=m.parentElement,y=e.querySelector('.out-meter-marker'),r=e.querySelector('.out-meter-clip');return {pos:parseFloat(e.style.getPropertyValue('--out-pos')),fill:m.value*100,y:getComputedStyle(y).opacity,red:getComputedStyle(r).opacity,yRight:y.getBoundingClientRect().right,redLeft:r.getBoundingClientRect().left};})""")
 assert state[0]['pos']>state[0]['fill'] and state[0]['y']=='1' and state[0]['red']=='0',state
 q.evaluate("""()=>qaOutputMeter(1.12,.15,10400)""")
 clip=q.evaluate("""()=>['left','right'].map(id=>{const m=document.getElementById(id),e=m.parentElement,y=e.querySelector('.out-meter-marker'),r=e.querySelector('.out-meter-clip');return {y:getComputedStyle(y).opacity,red:getComputedStyle(r).opacity,yRight:y.getBoundingClientRect().right,redLeft:r.getBoundingClientRect().left};})""")
 assert clip[0]['red']=='1' and clip[1]['red']=='0' and clip[0]['y']=='1' and clip[0]['yRight']<=clip[0]['redLeft']+.1,clip
 print('Master Out independent yellow peak holds and left-only end-cap red:',clip,flush=True)

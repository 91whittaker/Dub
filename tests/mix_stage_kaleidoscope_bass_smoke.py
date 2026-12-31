"""Sub-35 Hz and stereo opposite-phase bass reach the dedicated monitor; treble does not."""
import os,sys
from playwright.sync_api import sync_playwright
base=sys.argv[1].rstrip('/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 q=b.new_page(viewport={'width':800,'height':600})
 q.route('**/bass-fixture.html',lambda r:r.fulfill(body='<style>body{margin:0}#root{width:780px;height:580px}</style><link rel="stylesheet" href="./dub-viewer/kaleidoscope-viewer.css"><div id="root"></div><script src="./dub-viewer/kaleidoscope-viewer.js"></script>',content_type='text/html'))
 q.goto(base+'/bass-fixture.html')
 q.evaluate("""async()=>{const c=new AudioContext({sampleRate:48000});await c.resume();const g=c.createGain(),m=c.createChannelMerger(2),l=c.createGain(),r=c.createGain(),o=c.createOscillator();l.gain.value=.05;r.gain.value=-.05;o.frequency.value=28;o.connect(l);o.connect(r);l.connect(m,0,0);r.connect(m,0,1);m.connect(g);o.start();window.qaBass={c,g,o,l,r,epoch:1};window.qaView=DubKaleidoscopeView.mount(document.querySelector('#root'),{tap:()=>g,palette:()=>'rainbow',clock:()=>({seconds:c.currentTime,bpm:120,gridIndex:c.currentTime*2,running:true,epoch:qaBass.epoch})});qaView.setActive(true); }""")
 q.wait_for_function("qaView.stats().measured && qaView.stats().bassDb > -45 && qaView.stats().bassDb < -18")
 weak=q.evaluate('qaView.stats()');assert weak['bassMove']==0,weak
 q.evaluate("qaBass.l.gain.value=.8;qaBass.r.gain.value=-.8")
 s=q.wait_for_function("(()=>{const s=qaView.stats();return s.bassDb>-12&&s.bassMove>.2?s:false})()",timeout=15000).json_value()
 print('anti-phase 28 Hz weak',weak['bassDb'],'strong',s['bassDb'],'motion',s['bassMove'],flush=True)
 # Sustained bass must lift more than the first transient, across later beats.
 first=s['gridIndex']
 for j in range(1,4):
  q.wait_for_function("([target])=>{const s=qaView.stats();return s.gridIndex>target&&s.regularPulse>.82&&s.bassMove>.2}",arg=[first+j],timeout=10000)
 print('sustained bass: three later beat expansions verified',flush=True)
 q.evaluate("qaBass.o.frequency.value=1000")
 q.wait_for_timeout(650)
 q.wait_for_function("qaView.stats().bassDb < -20 && qaView.stats().bassMove<.05",timeout=10000)
 s=q.evaluate('qaView.stats()');print('1 kHz bass reject',s['bassDb'],s['bassMove'],flush=True)
 q.evaluate('qaView.setActive(false)');assert not q.evaluate('qaView.stats().attached')
 b.close()

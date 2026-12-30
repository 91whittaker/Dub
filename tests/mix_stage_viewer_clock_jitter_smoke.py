"""Tiny reverse timing jitter does not wipe measured history; explicit epoch still does."""
import os,sys
from playwright.sync_api import sync_playwright
url=sys.argv[1].rstrip('/')+'/dub-viewer/embed.html'
hook="""window.qaJitter=()=>({rows:history.length,last,t:viewerTime(),clears:window.qaClearCount??0});"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':850,'height':660})
 def route(r):
  resp=r.fetch();s=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();').replace('function clear() {invalidateSurfaceHistory();','function clear() {window.qaClearCount=(window.qaClearCount||0)+1;invalidateSurfaceHistory();')
  r.fulfill(response=resp,body=s)
 q.route('**/dub-viewer/embed.html*',route);q.goto(url)
 q.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const a=ctx.createOscillator();a.frequency.value=997;a.start();window.qaClock={ctx,jitter:null,epoch:1};dubMixViewer.setView('depth');dubMixViewer.attach({tap:a,clock:()=>({seconds:qaClock.jitter??ctx.currentTime,duration:30,running:true,epoch:qaClock.epoch})});}""")
 q.wait_for_function('qaJitter().rows>17',timeout=15000)
 before=q.evaluate("()=>{let before=qaJitter();qaClock.jitter=before.last-.025;return before;}")
 q.wait_for_timeout(120)
 during=q.evaluate('qaJitter()');assert during['clears']==before['clears'] and during['rows']==before['rows'],(before,during)
 q.evaluate('qaClock.jitter=null');q.wait_for_timeout(400)
 after=q.evaluate('qaJitter()');assert after['rows']>before['rows'] and after['clears']==before['clears'],(before,after)
 q.evaluate('qaClock.epoch++');q.wait_for_function("qaJitter().clears>"+str(before['clears']))
 print('retained prior',before,'during jitter',during,'resumed',after,'explicit epoch reset',q.evaluate('qaJitter()'),flush=True)
 b.close()

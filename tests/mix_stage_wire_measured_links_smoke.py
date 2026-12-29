"""Check actual Chromium Wireframe depth links against synthetic signals and silence."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
url=sys.argv[1].rstrip('/')+'/dub-viewer/embed.html'
width=int(sys.argv[2]) if len(sys.argv)>2 else 1000
from urllib.request import urlopen
s=urlopen(url).read().decode().replace('    const bend=(x1-x0)*.26,depth=(y1-y0)*.42;', '    window.qaJoined=(window.qaJoined||0)+1;\n    const bend=(x1-x0)*.26,depth=(y1-y0)*.42;').replace('window.dubMixViewer=Object.freeze({','''window.qaWire=()=>{
 const frame=wireTrail.at(-1),v=wireProfiles.get(frame),total=window.qaJoined||0;
 if(!v?.previous)return {mode:useWireframe,total,links:[],rows:wireTrail.length};
 const n=Math.min(240,Math.max(32,Math.ceil(canvas.getBoundingClientRect().width/5)));
 const a=measuredWireLinkPeaks(v.previous,n),b=measuredWireLinkPeaks(v.sample,n);
 const links=[];
 for(let i=0;i<n;i++)if(a[i]>=0&&b[i]>=0)links.push([v.sample.raw[2*b[i]],v.sample.raw[2*b[i]+1]]);
 return {mode:useWireframe,total,links,rows:wireTrail.length,paintMs:waterfallDrawMs};
 };window.dubMixViewer=Object.freeze({''')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':width,'height':700})
 q.route('**/dub-viewer/embed.html*',lambda r:r.fulfill(body=s,content_type='text/html'))
 q.goto(url)
 q.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const g=ctx.createGain();g.gain.value=.5;
 const a=ctx.createOscillator(),b=ctx.createOscillator();a.frequency.value=63;b.frequency.value=3190;a.connect(g);b.connect(g);a.start();b.start();
 window.os={g,a,b,ctx};dubMixViewer.setView('depth');dubMixViewer.attach({tap:g,clock:()=>({seconds:ctx.currentTime,duration:30,running:true,epoch:1})});}""")
 q.wait_for_function("qaWire().rows>9 && qaWire().total>0",timeout=20000)
 for name,acts,freqs in [('bass+high','',[63,3190]),('mid+treble','os.a.frequency.value=983;os.b.frequency.value=5973',[983,5973]),('silence','os.g.gain.value=0',[]),('resume separated','os.g.gain.value=.5;os.a.frequency.value=422;os.b.frequency.value=9300',[422,9300])]:
  if acts:q.evaluate(acts)
  q.wait_for_timeout(600)
  if freqs:
   q.wait_for_function('freqs=>freqs.every(f=>qaWire().links.some(([hz,h])=>Math.abs(hz-f)<Math.max(6,f*.013)&&h>.35))',arg=freqs,timeout=12000)
  else:
   for _ in range(4):
    assert not q.evaluate('qaWire()')["links"]
    q.wait_for_timeout(100)
  w=q.evaluate('qaWire()')
  print(name,w,flush=True)
 q.wait_for_timeout(2700)
 print('history smoke',q.evaluate('qaWire()'),flush=True)

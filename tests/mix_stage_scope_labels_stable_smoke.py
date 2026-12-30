"""Scope rulers stationary across actual playback amplitude/clock changes, responsive to actual camera and range."""
import os,sys
from playwright.sync_api import sync_playwright
from urllib.request import urlopen
root=sys.argv[1].rstrip('/'); url=root+'/dub-viewer/embed.html'
s=urlopen(url).read().decode()
old="const label=(txt,p)=>c.fillText(txt,Math.max(3,Math.min(w-c.measureText(txt).width-3,p[0])),Math.max(11,Math.min(h-4,p[1])));"
new='''const qaLabel={edgeZ,tipPeak,labels:{},ticks:[],w,h};
    const label=(txt,p)=>{const x=Math.max(3,Math.min(w-c.measureText(txt).width-3,p[0])),y=Math.max(11,Math.min(h-4,p[1]));qaLabel.labels[txt]=[x,y];c.fillText(txt,x,y);};'''
assert old in s
s=s.replace(old,new,1).replace("tick.style.left=x+'px';tick.style.top=y+'px';","tick.style.left=x+'px';tick.style.top=y+'px';qaLabel.ticks.push([x,y]);",1)
s=s.replace("    if(!tip){\n      c.font=wireframeLabelFont;", "    (window.qaLabelFrames??=[]).push(qaLabel);if(window.qaLabelFrames.length>1000)window.qaLabelFrames.shift();\n    if(!tip){\n      c.font=wireframeLabelFont;",1)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for width,height in [(1200,850),(390,844)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<500,is_mobile=width<500);err=[];q.on('pageerror',lambda e:err.append(str(e)))
  q.route('**/qa-host.html',lambda r:r.fulfill(body='<meta name="viewport" content="width=device-width,initial-scale=1"><iframe style="width:98%;height:95vh;border:0" src="/dub-viewer/embed.html"></iframe>',content_type='text/html'))
  q.route('**/dub-viewer/embed.html*',lambda r:r.fulfill(body=s,content_type='text/html'))
  q.goto(root+'/qa-host.html');f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u)
  f.wait_for_function('window.dubMixViewer')
  f.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const tap=ctx.createGain(),o=ctx.createOscillator();tap.gain.value=.02;o.frequency.value=997;o.connect(tap);o.start();window.qaGain=tap;
    dubMixViewer.setView('scope');dubMixViewer.attach({tap,clock:()=>({seconds:ctx.currentTime,duration:120,running:true,epoch:1})});}""")
  f.wait_for_function('window.qaLabelFrames?.some(f=>f.tipPeak>.01)',timeout=20000)
  f.evaluate('qaLabelFrames.length=0')
  for v in [.02,.1,.8,0,.35,.98,.01]:
   f.evaluate('v=>qaGain.gain.value=v',v)
   q.wait_for_timeout(400)
  frames=f.evaluate('qaLabelFrames')
  assert len(frames)>15, len(frames)
  fields=['0 ms','5','10 ms','Live edge']
  spans={k:[max(f['labels'][k][i] for f in frames)-min(f['labels'][k][i] for f in frames) for i in range(2)] for k in fields}
  ticks=[[max(f['ticks'][k][i] for f in frames)-min(f['ticks'][k][i] for f in frames) for i in range(2)] for k in range(3)]
  peaks=[f['tipPeak'] for f in frames]
  print(width,'frames',len(frames),'wave peak range',min(peaks),max(peaks),'actual edgeZ range',[min(f['edgeZ'] for f in frames),max(f['edgeZ'] for f in frames)],'label span px',spans,'tick span px',ticks,flush=True)
  assert max(peaks)>.8 and min(peaks)<.03
  if os.getenv('BASELINE')!='1':assert max([x for span in spans.values() for x in span]+[x for span in ticks for x in span])<1e-9
  old=frames[-1]['labels'];f.evaluate('dubMixViewer.pivotCamera(1);dubMixViewer.releaseCameraPivot(1)')
  q.wait_for_timeout(300)
  rotated=f.evaluate('qaLabelFrames.at(-1).labels')
  assert any(abs(rotated[k][i]-old[k][i])>2 for k in fields for i in range(2)),(old,rotated)
  f.evaluate('dubMixViewer.resetCamera()');q.wait_for_timeout(200)
  f.evaluate("()=>{const el=document.querySelector('#dubScopeTime');el.value='20';el.dispatchEvent(new Event('change'));}");q.wait_for_timeout(200)
  assert '20 ms' in f.evaluate('qaLabelFrames.at(-1).labels'),f.evaluate('qaLabelFrames.at(-1)')
  print(width,'camera changed labels',rotated,'20 ms range verified',flush=True)
  q.screenshot(path=f'/tmp/dub-scope-label-stable-{width}.png')
  assert not err,err
  q.close()
 b.close()

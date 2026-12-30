import os,sys
from playwright.sync_api import sync_playwright
root=sys.argv[1].rstrip('/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':830,'height':780},has_touch=True,is_mobile=True);err=[];q.on('pageerror',lambda e:err.append(str(e)))
 q.route('**/qa-host.html',lambda r:r.fulfill(body='<meta name="viewport" content="width=device-width,initial-scale=1"><iframe style="width:98%;height:740px;border:0" src="/dub-viewer/embed.html"></iframe>',content_type='text/html'))
 q.goto(root+'/qa-host.html');f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u)
 f.wait_for_function('window.dubMixViewer')
 f.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const tap=ctx.createGain(),o=ctx.createOscillator();o.frequency.value=997;tap.gain.value=.5;o.connect(tap);o.start();
 dubMixViewer.setView('depth-surface');dubMixViewer.attach({tap,clock:()=>({seconds:ctx.currentTime,duration:90,running:true,epoch:1})});}""")
 c=f.locator('#dubViewerCanvas')
 def state():
  return c.evaluate("""e=>({classes:e.className,focus:document.activeElement===e,visible:e.matches(':focus-visible'),color:getComputedStyle(e).outlineColor,style:getComputedStyle(e).outlineStyle,width:getComputedStyle(e).outlineWidth,tap:getComputedStyle(e).webkitTapHighlightColor,pal:document.querySelector('#dub3DColors').value,area:[e.clientWidth,e.clientHeight]})""")
 for theme in ['pearl','glass']:
  f.evaluate('dubMixViewer.setTheme',theme)
  for pal in ['blue','heat','rainbow']:
   f.evaluate('dubMixViewer.setColor',pal)
   old=state();c.tap();q.wait_for_timeout(130);d=state()
   print(theme,pal,'tap flat',d,flush=True)
   if os.getenv('BASELINE')!='1':
    assert d['style']=='none',d
   assert 'dv-flat-swipe' in d['classes'] and d['pal']==pal and d['area']==old['area'],(old,d)
   if pal=='rainbow':q.screenshot(path=f'/tmp/dub-flat-highlight-{theme}.png')
   c.tap();q.wait_for_timeout(50)
   assert 'dv-explore' in state()['classes'],state()
 c.focus();c.press('Enter');d=state();print('keyboard',d,flush=True)
 if os.getenv('BASELINE')!='1':assert d['color']!='rgb(232, 161, 0)' and d['style']!='none',d
 assert not err,err
 b.close()

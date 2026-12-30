"""Known stereo phase traces follow all four palettes; silence draws no trace."""
import os,sys
from playwright.sync_api import sync_playwright
url=sys.argv[1].rstrip('/')+'/dub-viewer/embed.html'
hook="""window.qaPhasePixels=(palette,silent)=>{
 listenUI.palette.value=palette;
 const prior=levelFrames,N=512,l=new Float32Array(N),r=new Float32Array(N);
 if(!silent)for(let i=0;i<N;i++){l[i]=.24*Math.sin(i*2*Math.PI/64);r[i]=.24*Math.cos(i*2*Math.PI/64);}
 levelFrames=[l,r];listenPhase();levelFrames=prior;
 const x=listenUI.phase, data=x.getContext('2d').getImageData(0,0,x.width,x.height).data;
 return {w:x.width,h:x.height,data:Array.from(data),correlation:listenUI.correlation.textContent};
};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 q=b.new_page(viewport={'width':960,'height':720})
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();'))
 q.route('**/dub-viewer/embed.html*',route);q.goto(url);q.evaluate("dubMixViewer.setView('listen')")
 q.wait_for_function("document.querySelector('#dlPhase').clientWidth>0")
 # All draws use same exact synthetic stereo samples to isolate palette effects.
 base=q.evaluate("qaPhasePixels('blue',true)")
 a=[]
 for palette in ['warm','blue','heat','rainbow']:
  r=q.evaluate("p=>qaPhasePixels(p,false)",palette)
  assert r['correlation']=='0.00' or r['correlation']=='-0.00'
  changed=sum(1 for i in range(0,len(r['data']),4) if r['data'][i:i+3]!=base['data'][i:i+3])
  assert changed>30,(palette,changed)
  a.append(bytes(r['data']));print(palette,changed,'trace pixels')
 assert len(set(a))==4
 assert q.evaluate("qaPhasePixels('rainbow',true)")['data']==base['data']
 b.close()

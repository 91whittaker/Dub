import io,os,sys,wave,json,math,numpy as np
from playwright.sync_api import sync_playwright, expect
def audio(seconds):
 t=np.arange(seconds*48000)/48000
 y=np.where(((t//1)%3)==1,0,.2*np.sin(2*np.pi*997*t)+.07*np.sin(2*np.pi*61*t))
 z=np.where(((t//1)%3)==1,0,.15*np.sin(2*np.pi*503*t))
 b=io.BytesIO()
 with wave.open(b,'wb') as w:
  w.setparams((2,2,48000,0,'NONE',''));w.writeframes((np.stack((y,z),1)*32767).astype('<i2').tobytes())
 return b.getvalue()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for seconds in [3,60]:
  for _ in range(2):
   q=b.new_page(viewport={'width':1200,'height':850})
   q.add_init_script("""window.qa={events:[],frames:[],pack:[],pcm:[],visible:[],scan:[]};
      const W=window.Worker,post=W.prototype.postMessage;
      window.Worker=class extends W{constructor(url,...args){super(url,...args);if(String(url).includes('master-stem-layer-worker')){this.__qa=true;this.addEventListener('message',e=>qa.events.push([performance.now(),e.data.op,e.data.next,e.data.complete,e.data.ready,e.data.pixels?.length,e.data.measured,e.data.known?.length]));}}};
      W.prototype.postMessage=function(data,...args){if(this.__qa)qa.events.push([performance.now(),'send-'+data.op,data.start,data.count]);if(data?.ticket&&data?.file)qa.scan.push([performance.now(),document.querySelector('#masterSpecCanvas')?.dataset.importHdState]);return post.call(this,data,...args)};
      const run=()=>{qa.frames.push(performance.now());const ds=document.querySelector('#masterSpecCanvas')?.dataset;if(ds?.ready==='true')qa.visible.push([performance.now(),ds.importHdState,ds.measuredColumns,ds.layerCount]);requestAnimationFrame(run)};requestAnimationFrame(run);
      document.addEventListener('change',e=>{if(e.target.id==='import')qa.start=performance.now()},true);
   """)
   q.goto(sys.argv[1])
   assert q.evaluate("""async()=>{const {compositeStemLayers,STEM_ROWS}=await import('/mix-stage/master-stem-layers-hd.js?v=dec30-hd-progress1');
    const c=new Map([['a',{width:4,pixels:new Uint8Array(4*STEM_ROWS).fill(170),next:2,done:false}],['b',{width:4,pixels:new Uint8Array(4*STEM_ROWS),next:4,done:true}]]);
    const a={key:'a',at:0,from:0,duration:4,gain:1,sourceDuration:4},b={...a,key:'b'};
    const frame=compositeStemLayers(c,[a,b],4,4);
    return frame.measured===2&&String(frame.known)==='1,1,0,0'&&frame.pixels[0]===2730&&frame.pixels[1]===2730&&frame.pixels[2]===0&&frame.ready===1;
   }""")
   q.locator('#import').set_input_files({'name':'test.wav','mimeType':'audio/wav','buffer':audio(seconds)})
   expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
   q.evaluate('qa.importDone=performance.now()')
   if seconds==60:q.keyboard.press('Space')
   q.wait_for_function("document.querySelector('#masterSpecCanvas').dataset.importHdState==='complete' && qa.scan.length>0",timeout=60000);q.wait_for_timeout(150);priority=q.evaluate('()=>({visible:qa.visible[0],scan:qa.scan[0]})');assert priority['visible'] and priority['scan'][1]=='complete' and priority['visible'][0]<=priority['scan'][0],priority
   data=q.evaluate("""()=>{const a=qa.events.filter(x=>x[1]==='done'),d=a.at(-1)[0],first=qa.events.find(x=>x[1]==='send-build')[0],f=qa.frames.filter(t=>t>=first&&t<d);return {importMs:qa.importDone-qa.start,firstBuild:first-qa.start,fftMs:d-first,batches:a.length,maxFrameGap:Math.max(0,...f.slice(1).map((t,i)=>t-f[i])),fullMs:performance.now()-qa.start,frameSamples:f.length,firstMeasuredMs:(qa.events.find(x=>x[1]==='frame'&&x[6]>0)?.[0]??d)-qa.start,partialFrames:qa.events.filter(x=>x[1]==='frame'&&x[6]>0&&x[7]).map(x=>x[6])}}""")
   assert data['firstMeasuredMs']<=data['fullMs'], data
   if seconds==60:assert data['partialFrames'],data
   q.evaluate('qa.warm=performance.now(); qa.events=[]')
   q.locator('#tracks .track-fader-control:visible').first.press('PageDown')
   q.wait_for_function("qa.events.some(x=>x[1]==='frame'&&x[4]===1)",timeout=10000)
   warm=q.evaluate("()=>({ms:performance.now()-qa.warm,builds:qa.events.filter(x=>x[1]==='send-build').length})")
   assert warm['builds']==0,warm
   print(seconds,data,'priority',priority,'warm gain edit',warm,flush=True)
   q.close()

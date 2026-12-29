"""Run against a local static server: python tests/mix_stage_hd_smoke.py URL.

Checks real worker and rendered canvas with silence and synthetic reference tones.
"""
import io, math, os, struct, sys, wave
from playwright.sync_api import sync_playwright
def b(f):
 s=io.BytesIO()
 with wave.open(s,'wb') as w:
  w.setparams((1,2,48000,0,'NONE',''))
  w.writeframes(b''.join(struct.pack('<h',round(11500*math.sin(2*math.pi*f*j/48000))) for j in range(96000)))
 return s.getvalue()
js="""async f=>{
 const m=await import('/mix-stage/master-stem-layers-hd.js?v=listen-hd2'), W=32,H=256,N=m.FFT_WINDOW, rate=48000;
 const worker=new Worker('/mix-stage/master-stem-layer-worker-hd.js?v=listen-hd2',{type:'module'});
 const left=Float32Array.from({length:N*W},(_,i)=>.35*Math.sin(2*Math.PI*f*i/rate));const duration=N*W/rate;
 return await new Promise((resolve,reject)=>{
   worker.onerror=reject;
   worker.onmessage=({data:m})=>{
     if(m.error){reject(new Error('worker processing failed'));return;}
     if(m.op==='done')worker.postMessage({op:'frame',placements:[{key:'synth',at:0,from:0,duration,sourceDuration:duration,gain:1}],length:duration,columns:W});
     if(m.op==='frame'){
       const rows=Array.from({length:H},(_,y)=>m.pixels[W*y+W/2]);
       const lit=rows.map((v,i)=>v>1285?i:-1).filter(i=>i>=0);
       worker.terminate();resolve({n:lit.length,span:lit.length?lit.at(-1)-lit[0]+1:0,peak:Math.max(...rows),ready:m.ready});
     }
   };
   worker.postMessage({op:'build',key:'synth',width:W,start:0,count:W,channels:[left],rate});
 });
}"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 for f in [0,60,1000]:
  page=browser.new_page(viewport={'width':1365,'height':900})
  page.goto(sys.argv[1],wait_until='domcontentloaded')
  page.wait_for_selector('#masterSpecCanvas',state='attached')
  d=page.evaluate(js,f)
  assert d['ready']==1 and d['span']==d['n'],d
  assert (d['n']==0 if f==0 else d['n']>=10 if f==60 else 1<=d['n']<=4),d
  page.locator('#import').set_input_files({'name':f'{f}.wav','mimeType':'audio/wav','buffer':b(f)})
  page.wait_for_function("document.querySelector('#masterSpecCanvas').dataset.layerCount==='1'")
  pix=page.locator('#masterSpecCanvas').evaluate("""c=>{
   const x=Math.floor(c.width/2),h=c.height;
   const arr=Array.from(c.getContext('2d').getImageData(x,0,1,h).data);
   let active=[];for(let i=0;i<h;i++){if(arr[4*i]!==9||arr[4*i+1]!==14||arr[4*i+2]!==25)active.push(i);}
   return {h,n:active.length,span:active.length?active.at(-1)-active[0]+1:0};
  }""")
  print("canvas",f,pix,flush=True)
  assert pix['n']==pix['span'] and (pix['n']>0)==(f>0),pix
  print(f,d,pix,flush=True)
  page.close()

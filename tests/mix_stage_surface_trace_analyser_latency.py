"""Measure exact WebAudio analyser temporal smoothing A/B (native FFT sizes only)."""
import os,sys,statistics
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page()
 data=q.evaluate("""async()=>{
 const sr=48000,ctx=new AudioContext({sampleRate:sr});await ctx.resume();const n=sr*4,b=ctx.createBuffer(1,n,sr),x=b.getChannelData(0);
 for(let i=0;i<n;i++){let t=i/sr;if(t>=1&&t<2)x[i]=.3*Math.sin(2*Math.PI*300*t)+.3*Math.sin(2*Math.PI*997*t);}
 const src=ctx.createBufferSource();src.buffer=b;const sink=ctx.createGain();sink.gain.value=0;sink.connect(ctx.destination);
 const configs=[[16384,.2,300],[8192,.35,997]],pairs=configs.map(([N,s,f])=>[s,0].map(k=>{let a=ctx.createAnalyser();a.fftSize=N;a.smoothingTimeConstant=k;src.connect(a);a.connect(sink);return {a,buf:new Float32Array(a.frequencyBinCount),f};}));
 const rows=[],origin=ctx.currentTime+.08;src.start(origin);
 await new Promise(resolve=>{function tick(){const t=ctx.currentTime-origin,vals=pairs.map(pair=>pair.map(({a,buf,f})=>{a.getFloatFrequencyData(buf);let z=Math.round(f*a.fftSize/sr);return Math.max(...buf.slice(z-1,z+2));}));rows.push({t,vals});if(t<2.7)requestAnimationFrame(tick);else resolve();}tick();});
 await ctx.close();return rows;
 }""")
 for idx,f in enumerate([300,997]):
  results=[]
  for k,label in enumerate(['smoothed','raw']):
   steady=statistics.median(r['vals'][idx][k] for r in data if 1.6<r['t']<1.9)
   rise=next(r['t'] for r in data if r['t']>=1 and r['vals'][idx][k]>=steady-1)
   fall=next(r['t'] for r in data if r['t']>=2 and r['vals'][idx][k]<=steady-20)
   results.append((label,round((rise-1)*1000,2),round((fall-2)*1000,2),steady))
  print(f,results,flush=True)
  assert results[1][1]<=results[0][1]+20 and results[1][2]<=results[0][2]+20,results
 b.close()

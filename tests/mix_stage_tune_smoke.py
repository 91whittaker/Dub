"""Measure real Web Audio output: python tests/mix_stage_tune_smoke.py URL.
Requires Playwright and installed Chromium or CHROMIUM_EXECUTABLE.
"""
import os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(); q.goto(sys.argv[1],wait_until='domcontentloaded')
 data=q.evaluate("""async ()=>{
 const m=await import('./routing-build407.js');
 const ctx=new AudioContext({sampleRate:48000}), tap=ctx.createAnalyser(), silent=ctx.createGain();
 silent.gain.value=0;tap.fftSize=32768;tap.connect(silent).connect(ctx.destination);
 const t=m.stripData(1,'Voice','track'),master=m.stripData('main','Master','main');
 t.format='mono';master.output=null;
 const params={...m.factoryFxParams('dubpitch','pro'),root:0,scale:1,noteMask:1<<9,tolerance:0};
 t.fx[0]={type:'dubpitch',edition:'pro',on:true,params};
 await m.prepareStockDynamics(ctx,[t,master]);await ctx.resume();
 const router=m.createRouter(ctx,tap);router.rebuild([t,master]);
 const tone=ctx.createOscillator();tone.frequency.value=452;
 const gain=ctx.createGain();gain.gain.value=.26;tone.connect(gain).connect(router.node(t).clipInput);tone.start();
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const effect=()=>router.insertEffect(t.id,0,'dubpitch');
 function measure(){
  const a=new Float32Array(tap.fftSize);tap.getFloatTimeDomainData(a);let crossings=[];
  for(let i=a.length-10000;i<a.length;i++)if(a[i-1]<=0&&a[i]>0)crossings.push(i-1-a[i-1]/(a[i]-a[i-1]));
  return {hz:ctx.sampleRate*(crossings.length-1)/(crossings.at(-1)-crossings[0]),note:effect()?.readPitch?.()??null,peak:effect()?.readPitchSignal?.()??null};
 }
 await sleep(450);
 const dry=measure(),node=effect();params.amount=100;params.speed=8;params.humanize=0;router.setInsertParams(t,0);
 await sleep(800);const wet=measure(),sameNode=node===effect();
 params.noteMask=1<<10; router.setInsertParams(t,0);await sleep(800);const newKey=measure();
 await ctx.close();return {dry,wet,newKey,sameNode};
 }""")
 print(data,flush=True)
 assert abs(data['dry']['hz']-452)<1 and data['dry']['peak']>.2 and data['dry']['note']['applied']==0,data
 assert abs(data['wet']['hz']-440)<1.5 and data['sameNode'],data
 assert abs(data['newKey']['hz']-466.164)<1.5,data

"""Check Hard Snap export vs audible graph and confirm Amount 0 is sample-exact.

Run with an already serving Mix Stage and Playwright Chromium:
  python tests/mix_stage_snap_browser_parity.py http://localhost:8000/mix-stage/
Optional second argument: predecoded 48 kHz mono float32 raw fixture.
"""
import base64
import json
import math
import os
import struct
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

def fixture():
 if len(sys.argv)>2:
  return Path(sys.argv[2]).read_bytes()
 return b''.join(struct.pack('<f', .26*math.sin(2*math.pi*452*i/48000)) for i in range(48000))

with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 page=browser.new_page()
 page.goto(sys.argv[1],wait_until='domcontentloaded')
 data=page.evaluate("""async arg=>{
 const bytes=Uint8Array.from(atob(arg.b64),x=>x.charCodeAt(0));
 const signal=new Float32Array(bytes.buffer);
 const ring=await import('./routing-build407.js');
 const {renderSessionMix}=await import('./session-mix-build352.js');
 const rate=48000;
 const context=new AudioContext({sampleRate:rate});
 const buffer=context.createBuffer(1,signal.length,rate);
 buffer.copyToChannel(signal,0);
 const track=ring.stripData(1,'Snap fixture','track'), master=ring.stripData('main','Master','main');
 track.format='mono'; master.output=null;track.clips=[{buffer,at:0}];
 const {root,scale}=arg.privateStem?{root:0,scale:0}:{root:0,scale:1};
 const params={...ring.factoryFxParams('dubpitch','pro'),amount:100,speed:2,humanize:0,tolerance:0,root,scale};
 track.fx[0]={type:'dubpitch',edition:'pro',on:true,params};
 const wet=await renderSessionMix([track,master],rate);
 await ring.prepareStockDynamics(context,[track,master]);await context.resume();
 const blob=new Blob([`
 class Capture extends AudioWorkletProcessor{
   process(inputs){const source=inputs[0]?.[0]; if(source)this.port.postMessage({n:currentFrame,signal:source.slice()});return true;}
 }
 registerProcessor('dub-snap-parity-test',Capture);
 `],{type:'text/javascript'});
 const url=URL.createObjectURL(blob);
 await context.audioWorklet.addModule(url); URL.revokeObjectURL(url);
 const sink=new AudioWorkletNode(context,'dub-snap-parity-test');
 sink.connect(context.destination); // Worklet writes only zeros, so private audio is not played.
 const router=ring.createRouter(context,sink);router.rebuild([track,master]);
 const sourceStart=Math.ceil((context.currentTime+.16)*rate);
 // Direct provider bypasses the session transport's PDC scheduling.
 // Capture exactly the declared technical delay later; no best-lag search.
 const delay=router.alignment().outputSamples;
 if(delay!==Math.round(rate*.025))throw Error('Unexpected DubTune alignment: '+delay);
 const start=sourceStart+delay,end=start+signal.length;
 const real=new Float32Array(signal.length);
 const live=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Capture timed out')),Math.max(5000,1000*signal.length/rate+3000));
  sink.port.onmessage=e=>{
   const {n,signal:s}=e.data;
   const a=Math.max(start,n),b=Math.min(end,n+s.length);
   if(b>a)real.set(s.subarray(a-n,b-n),a-start);
   if(n+s.length>=end){clearTimeout(timer);resolve();}
  };
 });
 const provider=context.createBufferSource();
 provider.buffer=buffer;
 provider.connect(router.node(track).clipInput);provider.start(sourceStart/rate);
 await live;await context.close();
 const out=wet.getChannelData(0);
 let mx=0, sum=0, maxSig=0;
 for(let n=0;n<signal.length;n++){
  const difference=Math.abs(out[n]-real[n]);
  mx=Math.max(mx,difference);sum+=difference*difference;maxSig=Math.max(maxSig,Math.abs(real[n]));
 }
 const a0={...track,fx:[{...track.fx[0],params:{...params,amount:0}}]};
 const neutral=(await renderSessionMix([a0,master],rate)).getChannelData(0);
 const bypass=(await renderSessionMix([{...track,fx:[]},master],rate)).getChannelData(0);
 let neutralMax=0;
 for(let n=0;n<signal.length;n++)neutralMax=Math.max(neutralMax,Math.abs(neutral[n]-bypass[n]));
 return {sampleCount:signal.length,parityPeakError:mx,parityRMSError:Math.sqrt(sum/signal.length),activeSignalPeak:maxSig,neutralMax};
 }""", {"b64":base64.b64encode(fixture()).decode(), "privateStem":len(sys.argv)>2})
 print(json.dumps(data))
 assert data["activeSignalPeak"]>.01,data
 assert data["parityPeakError"]<1e-5,data
 assert data["neutralMax"]==0,data

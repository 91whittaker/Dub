"""Measure actual Chromium delay paths with an isolated input or optional local stem.

Run: CHROMIUM_EXECUTABLE=/path/to/chrome python tests/mix_stage_delay_tone_smoke.py URL [MONO48_FLOAT32_RAW]
The optional input is a locally authorized fixture. Without it, use seeded synthetic DSP.
"""
import base64, json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

raw=base64.b64encode(Path(sys.argv[2]).read_bytes()[:24000]).decode() if len(sys.argv)>2 else None
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 q=b.new_page();q.goto(sys.argv[1],wait_until='domcontentloaded')
 result=q.evaluate("""async raw=>{
  const {INSERTS,fxParams,factoryFxParams,DELAY_TONE_OFF,delayTempoMs}=await import('./routing-build407.js');
  const {FACTORY_PRESETS}=await import('./dub-factory-presets.js');
  const sr=48000,N=88000,d=12000;
  let s=782190;
  const x=raw?new Float32Array(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer):
    Float32Array.from({length:6000},(_,i)=>(.1*Math.cos(2*Math.PI*7230*i/sr)+(s=((s*1664525+1013904223)>>>0))*1e-10)*(1-i/6000));
  const tone=Float32Array.from({length:N},(_,i)=>.2*Math.sin(2*Math.PI*730*i/sr));
  async function render(type,q,data=x,edit){
   const c=new OfflineAudioContext(2,N,sr),s=c.createBufferSource(),i=c.createBuffer(2,data.length,sr);
   i.copyToChannel(data,0);i.copyToChannel(new Float32Array(data.length),1);s.buffer=i;
   const fx=INSERTS[type].make(c,q.value,q);
   s.connect(fx.input);fx.output.connect(c.destination);s.start();
   if(edit)c.suspend(edit.at).then(()=>{fx.update(edit.params);c.resume();});
   const out=await c.startRendering();
   return [out.getChannelData(0),out.getChannelData(1)];
  }
  const max=(v)=>v.reduce((m,x)=>Math.max(m,Math.abs(x)),0),diff=(y,offset,gain)=>max(x.map((v,i)=>v*gain-y[offset+i]));
  const rms=(x)=>Math.sqrt(x.reduce((sum,v)=>sum+v*v,0)/x.length);
  const base=factoryFxParams('dubdelay');
  const active={...base,time:250,division:0,wetLevel:100,dryLevel:0,feedback:50};
  const legacy=await render('delay',{value:250});
  const clean=await render('dubdelay',active);
  const old=await render('dubdelay',{...active,tone:4200,feedback:0,dryLevel:100});
  const probe=Float32Array.from({length:x.length},(_,i)=>.2*Math.sin(2*Math.PI*8500*i/sr));
  const offTone=await render('dubdelay',{...active,feedback:0},probe);
  const oldTone=await render('dubdelay',{...active,tone:4200,feedback:0},probe);
  function freq(signal,from,to){
   const crossings=[];
   for(let i=Math.round(from*sr)+1;i<Math.round(to*sr);i++)if(signal[i-1]<=0&&signal[i]>0){
    crossings.push(i-1-signal[i-1]/(signal[i]-signal[i-1]));
   }
   return +(sr*(crossings.length-1)/(crossings.at(-1)-crossings[0])).toFixed(2);
  }
  const staticQ={...active,feedback:0};
  const changedQ={...staticQ,time:210};
  const fixed=await render('dubdelay',staticQ,tone);
  const retime=await render('dubdelay',staticQ,tone,{at:.75,params:changedQ});
  const legacyRetime=await render('delay',{value:250},tone,{at:.75,params:{value:210}});
  const db=20*Math.log10(rms(oldTone[0].slice(d+2000,d+4000))/rms(offTone[0].slice(d+2000,d+4000)));
  const preset=Object.fromEntries(Object.entries(FACTORY_PRESETS.dubdelay).map(([name,params])=>
   [name,[params.tone,fxParams('dubdelay',{params}).tone]]));
  return {
   legacyWetError:diff(legacy[0],d,1),defaultFactoryTone:base.tone,offSentinel:DELAY_TONE_OFF,
   emptyLegacyTone:fxParams('dubdelay',{params:{}}).tone,
   namedPresets:preset,explicit12k:fxParams('dubdelay',{params:{tone:12000}}).tone,
   originalDryWhenColorOn:diff(old[0],0,1),repeatError:[1,2,3,4].map(n=>diff(clean[0],n*d,.5**(n-1))),
   oppositeSidePeak:Math.max(max(clean[1]),max(legacy[1])),
   highFrequencyToneOldVsOffDb:db,neutralDelayFrequency:freq(fixed[0],.5,.55),
   delayTimeEditHzDuring:freq(retime[0],.75,.765), delayTimeEditHzAfter:freq(retime[0],.88,.91),
   legacyTimeEditHzDuring:freq(legacyRetime[0],.75,.765),legacyTimeEditHzAfter:freq(legacyRetime[0],.88,.91),
   dottedEighth96ms:delayTempoMs(base,96)
  };
 }""",raw)
 print(json.dumps(result,indent=2))
 assert result["legacyWetError"]<2e-6
 assert result["originalDryWhenColorOn"]==0
 assert max(result["repeatError"])<2e-6
 assert result["oppositeSidePeak"]==0
 assert result["defaultFactoryTone"]==result["offSentinel"]
 assert result["emptyLegacyTone"]==4200 and result["explicit12k"]==12000
 assert all(a==b for a,b in result["namedPresets"].values())
 assert result["highFrequencyToneOldVsOffDb"]<-6
 assert result["neutralDelayFrequency"]==result["delayTimeEditHzAfter"]==result["legacyTimeEditHzAfter"]==730

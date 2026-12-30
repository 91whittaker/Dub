"""Render stock effects against synthetic impulses and tones.

Run: CHROMIUM_EXECUTABLE=/path/to/chrome python tests/mix_stage_time_stereo_smoke.py http://localhost:8000/mix-stage/
Uses real Web Audio OfflineAudioContext, not a model of the plug-ins.
"""
from playwright.sync_api import sync_playwright
import json, os, sys
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 page=browser.new_page()
 page.goto(sys.argv[1],wait_until='domcontentloaded')
 metrics=page.evaluate("""async () => {
const {INSERTS,factoryFxParams,prepareStockDynamics}=await import('/mix-stage/routing-build407.js');
const rate=48000,N=rate*2;
const mono=[Float32Array.from({length:N},(_,i)=>{const t=i/rate;return i<24000||i>=72000?0:.015*Math.sin(2*Math.PI*937.5*t)+.012*Math.sin(2*Math.PI*4687.5*t);})];
const p=Array.from({length:2},(_,a)=>Float32Array.from({length:N},(_,i)=>i===0 && a===0 ? .25:0));
async function render(type,q,signals=p){
 const ctx=new OfflineAudioContext(2,N,rate), src=ctx.createBufferSource();
 const buffer=ctx.createBuffer(signals.length,N,rate);
 signals.forEach((x,i)=>buffer.copyToChannel(x,i));src.buffer=buffer;
 if(type){await prepareStockDynamics(ctx,[{fx:[{on:true,type,value:q.value,params:q}]}]);const part=INSERTS[type].make(ctx,q.value??0,q,signals.length);
 src.connect(part.input);part.output.connect(ctx.destination);
 }
 else src.connect(ctx.destination);
 src.start();let done=await ctx.startRendering();return [0,1].map(i=>done.getChannelData(i));
}
const peak=(x,a=0,b=x.length)=>{let at=a;for(let i=a+1;i<b;i++)if(Math.abs(x[i])>Math.abs(x[at]))at=i;return [at,Number(x[at].toPrecision(5))];}
const stats=(x)=>({peak:peak(x),nonfinite:x.reduce((s,v)=>s+!Number.isFinite(v),0),last:x.findLastIndex(v=>Math.abs(v)>1e-5)});
const err=(x,y)=>x.reduce((m,v,i)=>Math.max(m,Math.abs(v-y[i])),0);
function amp(x,f){let I=0,Q=0;const start=32768,N=32768;for(let i=start;i<start+N;i++){const p=2*Math.PI*f*i/rate;I+=Math.cos(p)*x[i];Q+=Math.sin(p)*x[i];}return Math.hypot(I,Q)*2/N;}
const amps=(x)=>[937.5,4687.5,2812.5,12000].map(f=>amp(x,f));
const result={};
for(const type of ['delay','dubdelay','reverb','widener','proSaturation']){
 const factory=factoryFxParams(type,'pro'),selected=type==='delay'?{value:250}:type==='dubdelay'?{...factory,time:125,feedback:50,wetLevel:100,dryLevel:0,tone:12000}:type==='reverb'?{...factory,mix:100,decay:.8,predelay:45,preDivision:0,decayDivision:0}:type==='widener'?{width:200}:{drive:12,mix:100,output:0};
 const out=await render(type,selected), dry=await render(type,factory);
 result[type]={defaultVsBypass:err(dry[0],p[0]),output:out.map(x=>stats(x))};
 if(type==='dubdelay') result[type].repeats=[6000,12000,18000,24000].map(i=>peak(out[0],i-15,i+40));
 if(type==='widener'){result[type].edge={full:out.map(x=>x[0]),monoFold:(await render(type,{width:0})).map(x=>x[0]),monoInput:(await render(type,{width:200},[p[0]])).map(x=>x[0])};}
 if(type==='reverb'){
  result[type].first=out.map(x=>x.findIndex(v=>Math.abs(v)>1e-7));
  const a=out[0],energy=new Float64Array(a.length+1);
  for(let n=a.length-1;n>=0;n--)energy[n]=energy[n+1]+a[n]*a[n];
  const from=2160+Math.round(rate*.08),to=2160+Math.round(rate*.48);
  result[type].rt60=60*(to-from)/rate/(10*Math.log10(energy[from]/energy[to]));
  const plus=await render(type,{...selected,wetTrim:6});
  result[type].wetTrimDb=20*Math.log10(Math.abs(peak(plus[0])[1]/peak(a)[1]));
 }
 if(type==='proSaturation'){
  const dry=await render(null,{},mono), wet=await render(type,{drive:0,mix:100,output:0},mono);
  const part=await render(type,{drive:0,mix:50,output:0},mono);
  result[type].quiet={dry:amps(dry[0]),wet:amps(wet[0]),part:amps(part[0])};
  const trimOnly=await render(type,{drive:6,mix:0,output:6});
  const wetImpulse=await render(type,{drive:0,mix:100,output:0});
  const partImpulse=await render(type,{drive:0,mix:50,output:0});
  result[type].trimOnly={at:peak(trimOnly[0])[0],amplitude:peak(trimOnly[0])[1]};
  result[type].alignment={wetAt:peak(wetImpulse[0])[0],partialAt:peak(partImpulse[0])[0]};
  const harmonics=await render(type,{drive:20,mix:100,output:0},[mono[0].map(v=>v*8)]);
  result[type].intendedHarmonic=amp(harmonics[0],2812.5);
 }
}
return result;
}""")

 print(json.dumps(metrics,indent=2))
 for name, m in metrics.items():
  assert m["defaultVsBypass"]==0, (name,m)
  assert all(c["nonfinite"]==0 for c in m["output"]), (name,m)
 assert metrics["delay"]["output"][0]["peak"]==[12000,.25]
 assert all(abs(t-i*6000)<=i+2 for i,(t,a) in enumerate(metrics["dubdelay"]["repeats"],1))
 peaks=[a for t,a in metrics["dubdelay"]["repeats"]]
 assert all(0<b<a for a,b in zip(peaks,peaks[1:]))
 assert metrics["reverb"]["first"]==[2160,-1]
 assert metrics["reverb"]["output"][0]["last"]>24000
 assert abs(metrics["reverb"]["rt60"]-.8)<.035,metrics["reverb"]
 assert abs(metrics["reverb"]["wetTrimDb"]-6)<.02,metrics["reverb"]
 assert metrics["widener"]["edge"]=={"full":[.375,-.125],"monoFold":[.125,.125],"monoInput":[.25,.25]}
 sat=metrics["proSaturation"]
 assert all(abs(a/b-1)<.01 for a,b in zip(sat["quiet"]["part"][:2],sat["quiet"]["dry"][:2]))
 assert abs(sat["trimOnly"]["amplitude"]-.25*10**.3)<1e-5 and sat["trimOnly"]["at"]==0
 assert sat["alignment"]["wetAt"]==sat["alignment"]["partialAt"]
 assert sat["intendedHarmonic"]>.0001

const clamp=(n,lo,hi,f)=>Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):f;
const linear=db=>10**(db/20);
const ready=new WeakMap(), ID='mix-stage-pro-deesser-v2';
export function prepareMixStageProDSP(ctx){
 if(!ctx.audioWorklet)return Promise.reject(Error('Dub De-Esser Pro needs AudioWorklet support.'));
 if(!ready.has(ctx))ready.set(ctx,ctx.audioWorklet.addModule(import.meta.url).catch(error=>{ready.delete(ctx);throw error;}));
 return ready.get(ctx);
}
function automate(ctx,p,v,initial){
 if(initial||ctx.state!=='running'||typeof ctx.startRendering==='function'){p.value=v;return;}
 const now=ctx.currentTime;
 if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(now);else p.cancelScheduledValues(now);
 p.setTargetAtTime(v,now,.008);
}
const curve=Float32Array.from({length:2049},(_,i)=>Math.tanh(1.75*(i/1024-1))/1.75);
const identity=new Float32Array([-1,0,1]);
export function makeProSaturation(ctx,q={},channels=2){
 const input=ctx.createGain(),output=ctx.createGain(),drive=ctx.createGain(),sat=ctx.createWaveShaper(),dry=ctx.createGain(),wet=ctx.createGain();
 // The engine's native 2x waveshaper can delay and filter its wet branch.
 // Match the dry phase through an identity shaper with the same oversampler.
 // Headroom protects the dry branch against the shaper's ±1 input clamp.
 const dryScale=ctx.createGain(),dryShape=ctx.createWaveShaper(),dryRestore=ctx.createGain(),direct=ctx.createGain();
 sat.curve=curve;sat.oversample='2x';dryShape.curve=identity;dryShape.oversample=sat.oversample;
 // A stereo AudioBufferSource drops its output width when it ends.
 // Keep the oversamplers' channel state alive through their FIR tail so
 // the final right/left samples still emerge at the measured delay.
 for(const node of [sat,dryShape]){
  node.channelCount=channels===1?1:2;node.channelCountMode='explicit';node.channelInterpretation='speakers';
 }
 dryScale.gain.value=1/64;dryRestore.gain.value=64;
 input.connect(dryScale);dryScale.connect(dryShape);dryShape.connect(dry);dry.connect(dryRestore);dryRestore.connect(output);
 input.connect(direct);direct.connect(output);input.connect(drive);drive.connect(sat);sat.connect(wet);wet.connect(output);
 function update(p,initial=false){
  const d=clamp(p.drive,0,24,6),x=clamp(p.mix,0,100,65)/100;
  automate(ctx,drive.gain,linear(d),initial);automate(ctx,dry.gain,x>0?1-x:0,initial);
  automate(ctx,direct.gain,x===0?1:0,initial);
  automate(ctx,wet.gain,x*linear(-.55*d),initial);automate(ctx,output.gain,linear(clamp(p.output,-24,12,0)),initial);
 }
 update(q,true);
 return {input,output,dryTap:dryRestore,wetTap:wet,update,disconnect(){for(const n of [input,output,drive,sat,dry,wet,dryScale,dryShape,dryRestore,direct])n.disconnect();}};
}
export class DeEsserCore{
 constructor(rate,channels=2,q={}){
  this.rate=rate;this.z1=new Float64Array(channels);this.z2=new Float64Array(channels);this.band=new Float64Array(channels);
  this.envelope=0;this.body=0;this.gain=1;this.reduction=0;this.attack=Math.exp(-1/(rate*.001));this.update(q);
 }
 update(q){
  const cap=this.rate*.45,hz=clamp(q.frequency,Math.min(2500,cap),Math.min(12500,cap),Math.min(6400,cap));
  const phase=2*Math.PI*hz/this.rate,alpha=Math.sin(phase)/(2*.95),d=1+alpha;
  this.b=alpha/d;this.a1=-2*Math.cos(phase)/d;this.a2=(1-alpha)/d;
  this.threshold=linear(clamp(q.threshold,-60,0,-31));this.floor=linear(-clamp(q.range,0,18,9));
  this.adaptive=q.adaptive===1;
  this.relative=linear(clamp(q.threshold,-54,0,-31)+17);
  this.release=Math.exp(-1/(this.rate*clamp(q.release,20,400,94)*.001));
  this.bodyRelease=Math.exp(-1/(this.rate*.065));
  this.detectorRelease=this.adaptive?Math.exp(-1/(this.rate*.022)):this.release;
 }
 process(input,output){
  const frames=output[0]?.length??0,channels=Math.min(output.length,this.z1.length),{b,a1,a2,threshold,adaptive,relative,bodyRelease,detectorRelease,floor,attack,release,band,z1,z2}=this;
  let env=this.envelope,body=this.body,gain=this.gain,limit=threshold;
  for(let i=0;i<frames;i++){
   let peak=0,bodyPeak=0;
   for(let c=0;c<channels;c++){
    const x=input[c]?.[i]??0,y=b*x+z1[c];z1[c]=z2[c]-a1*y;z2[c]=-b*x-a2*y;
    band[c]=y;peak=Math.max(peak,Math.abs(y));if(adaptive)bodyPeak=Math.max(bodyPeak,Math.abs(x-y));
   }
   env=peak+(peak>env?attack:detectorRelease)*(env-peak);
   if(adaptive){
    // The complementary band estimates vocal body. Loud vowels should not
    // trigger just because the whole take is loud. Keep a near-silence floor.
    body=bodyPeak+(bodyPeak>body?attack:bodyRelease)*(body-bodyPeak);
    limit=Math.max(.0008,body*relative);
   }
   const target=env>limit?Math.max(floor,Math.sqrt(limit/env)):1;
   gain=target+(target<gain?attack:release)*(gain-target);
   for(let c=0;c<channels;c++)output[c][i]=(input[c]?.[i]??0)-(1-gain)*band[c];
  }
  this.body=body<1e-14?0:body;this.currentThreshold=limit;this.envelope=env<1e-14?0:env;this.gain=1-gain<1e-10?1:gain;this.reduction=Math.max(0,-20*Math.log10(gain));
 }
}
if(typeof AudioWorkletProcessor!=='undefined'){
 class ProDeEsser extends AudioWorkletProcessor{
  constructor({processorOptions={}}){
   super();const {params={},channels=2}=processorOptions;this.dsp=new DeEsserCore(sampleRate,channels,params);this.left=0;this.series=0;
   this.port.onmessage=({data})=>{if(data?.params)this.dsp.update(data.params);};
  }
  process(inputs,outputs){
   this.dsp.process(inputs[0]??[],outputs[0]??[]);this.left-=outputs[0]?.[0]?.length??128;
   if(this.left<=0){this.left=Math.round(sampleRate/22);const d=this.dsp,db=n=>Math.max(-84,20*Math.log10(Math.max(n,1e-8)));
    this.port.postMessage({id:++this.series,reduction:d.reduction,bandInDb:db(d.envelope),bandOutDb:db(d.envelope*d.gain),thresholdDb:db(d.currentThreshold??d.threshold),adaptive:d.adaptive,catching:d.envelope>(d.currentThreshold??d.threshold)});}
   return true;
  }
 }
 registerProcessor(ID,ProDeEsser);
}
export function makeProDeEsser(ctx,params={},channels=2){
 const count=channels===1?1:2;
 const input=ctx.createGain(),output=ctx.createGain(),node=new AudioWorkletNode(ctx,ID,{channelCount:count,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[count],processorOptions:{params,channels:count}});
 let meter=null;node.port.onmessage=({data})=>{if(data&&typeof data==='object')meter=data;};
 input.connect(node);node.connect(output);
 return {input,output,readReduction:()=>meter?.reduction??0,readSibilance:()=>meter,update:p=>node.port.postMessage({params:p}),disconnect(){input.disconnect();node.disconnect();output.disconnect();node.port.close();}};
}

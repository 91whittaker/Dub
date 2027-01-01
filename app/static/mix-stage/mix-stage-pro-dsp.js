import {DspHistory,historyParameters,captureCore,restoreCore,connectHistoryPort} from './dsp-history.js?v=custom-history1';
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
const saturationReady=new WeakMap();
export const SATURATION_LATENCY=80;
export function prepareSaturationDSP(ctx){
 if(!ctx.audioWorklet)return Promise.reject(Error('Dub Saturation Pro requires AudioWorklet support.'));
 if(!saturationReady.has(ctx))saturationReady.set(ctx,ctx.audioWorklet.addModule(new URL('./saturation-oversample.js?v=jan1-custom-history-fade-stop-r4',import.meta.url)).catch(error=>{saturationReady.delete(ctx);throw Error('Dub Saturation Pro could not initialize high-quality processing; WebAssembly SIMD or its equivalent JS path is required.',{cause:error});}));
 return saturationReady.get(ctx);
}
export function makeProSaturation(ctx,q={},channels=2,seek=null){
 const input=ctx.createGain(),output=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain();
 const mix=clamp(q.mix,0,100,65),width=channels===1?1:2;
 // The router rebuilds when active mix toggles because PDC changes.
 const node=mix>0?new AudioWorkletNode(ctx,'dub-saturation-8x-v1',{numberOfInputs:1,numberOfOutputs:2,outputChannelCount:[width,width],channelCount:width,channelCountMode:'explicit',channelInterpretation:'speakers',processorOptions:{channels:width,history:seek,deferWasm:typeof ctx.startRendering==='function',offlineScalar:typeof ctx.startRendering==='function'}}):null;
 if(node){input.connect(node);node.connect(wet,0);node.connect(dry,1);dry.connect(output);wet.connect(output);}else input.connect(output);
 function update(p,initial=false){
  const d=clamp(p.drive,0,24,6),x=clamp(p.mix,0,100,65)/100;
  if(node){automate(ctx,node.parameters.get('drive'),d,initial);automate(ctx,dry.gain,1-x,initial);automate(ctx,wet.gain,x*linear(-.55*d),initial);}
  automate(ctx,output.gain,linear(clamp(p.output,-24,12,0)),initial);
 }
 update(q,true);
 const history=seek&&node?connectHistoryPort(node,seek):{};return {input,output,...history,dryTap:node?dry:input,wetTap:wet,update,disconnect(){if(node){try{node.port.postMessage('dispose');}catch{}if(history.closeHistoryPort)history.closeHistoryPort();else node.port.close();}for(const n of [input,output,dry,wet,node])n?.disconnect();}};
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
  this.relative=linear(clamp(q.threshold,-60,0,-31)+17);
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
    const raw=input[c]?.[i],x=Number.isFinite(raw)?raw:0,y=b*x+z1[c];z1[c]=z2[c]-a1*y;z2[c]=-b*x-a2*y;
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
   for(let c=0;c<channels;c++){const raw=input[c]?.[i],x=Number.isFinite(raw)?raw:0;output[c][i]=x-(1-gain)*band[c];}
  }
  this.body=body<1e-14?0:body;this.currentThreshold=limit;this.envelope=env<1e-14?0:env;this.gain=1-gain<1e-10?1:gain;this.reduction=Math.max(0,-20*Math.log10(gain));
 }
}
if(typeof AudioWorkletProcessor!=='undefined'){
 class ProDeEsser extends AudioWorkletProcessor{
  static get parameterDescriptors(){return historyParameters();}
  constructor({processorOptions={}}){
   super();const {params={},channels=2,history}=processorOptions;this.dsp=new DeEsserCore(sampleRate,channels,params);this.left=0;this.series=0;this.history=history?new DspHistory(this.port,history,()=>captureCore(this.dsp,'deesser',['currentThreshold']),seed=>restoreCore(this.dsp,seed,'deesser',['currentThreshold'])):null;
   this.port.onmessage=({data})=>{if(data?.params)this.dsp.update(data.params);};
  }
  process(inputs,outputs,parameters={}){
   if(this.history?.active)this.history.process(inputs,outputs,parameters,(ins,outs)=>{this.dsp.process(ins[0]??[],outs[0]??[]);return true;});else this.dsp.process(inputs[0]??[],outputs[0]??[]);this.left-=outputs[0]?.[0]?.length??128;
   if(this.left<=0){this.left=Math.round(sampleRate/22);const d=this.dsp,db=n=>Math.max(-84,20*Math.log10(Math.max(n,1e-8)));
    this.port.postMessage({id:++this.series,reduction:d.reduction,bandInDb:db(d.envelope),bandOutDb:db(d.envelope*d.gain),thresholdDb:db(d.currentThreshold??d.threshold),adaptive:d.adaptive,catching:d.envelope>(d.currentThreshold??d.threshold)});}
   return true;
  }
 }
 registerProcessor(ID,ProDeEsser);
}
export function makeProDeEsser(ctx,params={},channels=2,seek=null){
 const count=channels===1?1:2;
 const input=ctx.createGain(),output=ctx.createGain(),node=new AudioWorkletNode(ctx,ID,{channelCount:count,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[count],processorOptions:{params,channels:count,history:seek}});
 let meter=null;const receive=data=>{if(data&&typeof data==='object')meter=data;};const history=seek?connectHistoryPort(node,seek,receive):{};if(!seek)node.port.onmessage=({data})=>receive(data);
 input.connect(node);node.connect(output);
 return {input,output,...history,readReduction:()=>meter?.reduction??0,readSibilance:()=>meter,update:p=>node.port.postMessage({params:p}),disconnect(){input.disconnect();node.disconnect();output.disconnect();if(history.closeHistoryPort)history.closeHistoryPort();else node.port.close();}};
}

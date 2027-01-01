import {DspHistory,historyParameters,captureCore,restoreCore} from './dsp-history.js?v=custom-history1';
import {PrecisionCompressor} from './precision-compressor.js?v=preview2';
import {LinkedDynamics} from './stock-dynamics.js?v=jan1-audit-batch-r2';
class StockDynamics extends AudioWorkletProcessor{
 static get parameterDescriptors(){return historyParameters();}
 constructor(o){
  super();const params=o.processorOptions??{};
  this.fx=params.type==='dubcomp'?new PrecisionCompressor(sampleRate,params.controls):new LinkedDynamics(sampleRate,params.type,params.controls);this.samples=0;this.watching=false;this.inPeak=this.outPeak=0;this.limiterScope=this.fx.type==='limiter'?{offset:0,window:sampleRate/40,points:new Float32Array(40)}:null;
  const id='stock-'+params.type;this.history=params.history?new DspHistory(this.port,params.history,()=>captureCore(this.fx,id),seed=>restoreCore(this.fx,seed,id)):null;
  this.port.onmessage=({data})=>{if(data?.type==='controls')this.pending=data.controls;else if(data?.type==='monitor')this.watching=!!data.enabled;};
 }
 process(inputs,outputs,parameters={}){
  if(this.pending){this.fx.set(this.pending);this.pending=null;}
  const a=inputs[0],b=outputs[0];
  let processed=0;
  const run=(ins,outs)=>{
   const a=ins[0],b=outs[0];
   if(this.fx.type==='dubcomp')this.fx.process(a??[],b??[]);
   else if(a?.length&&a.length===b?.length){
    const scope=this.watching?this.limiterScope:null;
    if(scope)scope.offset=this.samples+processed;
    this.fx.process(a,b,scope);
   }else for(const ch of b??[])ch.fill(0);
   processed+=b?.[0]?.length??0;return true;
  };
  if(this.history?.active)this.history.process(inputs,outputs,parameters,run);else run(inputs,outputs);
  // An unopened neutral Gate is exact unity. Avoid waking the UI 20
  // times per second per strip; opening the plug-in enables real telemetry.
  if(this.fx.type==='gate'&&this.fx.gateNeutral&&!this.watching){
   if(!this.idleUnity)this.port.postMessage({reductionDb:0,gateOpen:true,signal:null});
   this.idleUnity=true;this.samples=0;return true;
  }
  this.idleUnity=false;
  if(this.watching){
   const peak=planes=>{let max=0,channel=null;for(const v of planes??[]){let p=0;for(let i=0;i<v.length;i++){const sample=v[i];if(!Number.isFinite(sample))continue;p=Math.max(p,Math.abs(sample));}if(p>max){max=p;channel=v;}}return [max,channel];};
   const [i,ic]=peak(a),[o,oc]=peak(b);
   if(i>this.inPeak){this.inPeak=i;this.inWave=ic?.slice();if(this.inWave)for(let n=0;n<this.inWave.length;n++)if(!Number.isFinite(this.inWave[n]))this.inWave[n]=0;}
   if(o>this.outPeak){this.outPeak=o;this.outWave=oc?.slice();}
  }
  this.samples+=b?.[0]?.length??0;
  if(this.samples>=(this.limiterScope?.window??sampleRate/20)){
   const frameSpan=this.samples/sampleRate,time=currentTime+(b?.[0]?.length??0)/sampleRate;
   this.samples=0;this.port.postMessage({reductionDb:this.fx.reductionDb,gateOpen:this.fx.type==='gate'?this.fx.gateOpen:null,
   signal:this.watching?{input:this.inPeak,output:this.outPeak,waves:[this.inWave??null,this.outWave??null],limiterWave:this.limiterScope?.points??null,frameSpan,time}:null});
   this.inPeak=this.outPeak=0;this.inWave=this.outWave=null;this.limiterScope?.points.fill(0);}
  return true;
 }
}
registerProcessor('dub-stock-dynamics',StockDynamics);

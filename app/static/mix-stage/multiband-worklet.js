import {historyParameters} from './dsp-history.js?v=custom-history1';
import {MultibandPartitionHistory} from './multiband-history.js?v=partition-history1';
import {multibandParams,MultibandCompressor} from './multiband-compressor.js?v=jan1-audit-batch-r2';
class Multiband extends AudioWorkletProcessor{
 static get parameterDescriptors(){return historyParameters();}
 constructor(o){super();const p=o.processorOptions??{};this.fx=new MultibandCompressor(sampleRate,p.controls,p.filters);this.samples=0;
  this.history=p.seek?new MultibandPartitionHistory(this.port,p.seek,this.fx,JSON.stringify(multibandParams(p.controls))):null;
  this.port.onmessage=({data})=>{if(data?.type==='controls')this.pending=data;};
 }
 process(ins,outs,params){
  if(this.pending){this.fx.set(this.pending.controls,this.pending.filters);if(this.history)this.history.signature=JSON.stringify(multibandParams(this.pending.controls));this.pending=null;}
  const a=ins[0]??[],b=outs[0]??[];if(this.history?.active)this.history.process(currentFrame,a,b,params);else this.fx.process(a,b);
  this.samples+=b[0]?.length??0;if(this.samples>=sampleRate/20){this.samples=0;this.port.postMessage({bandReduction:[...this.fx.reductionDb]});}
  return true;
 }
}
registerProcessor('dub-multiband',Multiband);

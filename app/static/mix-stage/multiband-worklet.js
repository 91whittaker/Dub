import {MultibandCompressor} from './multiband-compressor.js?v=jan1-dsp-recovery-r1';
class Multiband extends AudioWorkletProcessor{
 constructor(o){super();const p=o.processorOptions??{};this.fx=new MultibandCompressor(sampleRate,p.controls,p.filters);this.samples=0;
  this.port.onmessage=({data})=>{if(data?.type==='controls')this.pending=data;};
 }
 process(ins,outs){
  if(this.pending){this.fx.set(this.pending.controls,this.pending.filters);this.pending=null;}
  const a=ins[0]??[],b=outs[0]??[];this.fx.process(a,b);
  this.samples+=b[0]?.length??0;if(this.samples>=sampleRate/20){this.samples=0;this.port.postMessage({bandReduction:[...this.fx.reductionDb]});}
  return true;
 }
}
registerProcessor('dub-multiband',Multiband);

import {DubPitch} from './pitch-build417.js?v=claude-audit1-natural-arrival1';
class PitchProcessor extends AudioWorkletProcessor{
 constructor({processorOptions={}}={}){
  super();this.engine=new DubPitch(sampleRate);this.engine.set(processorOptions.controls??{});this.frames=0;this.peak=0;
  this.port.onmessage=({data})=>{if(data?.type==='controls')this.engine.set(data.controls??{});};
 }
 process(inputs,outputs){
  const out=outputs[0]??[];
  const input=inputs[0]??[];
  this.engine.process(input,out);
  for(const lane of input)for(const sample of lane)this.peak=Math.max(this.peak,Math.abs(sample));
  this.frames+=out[0]?.length??0;
  if(this.frames>=sampleRate/20){this.frames=0;this.port.postMessage({voiced:this.engine.meter(),peak:this.peak});this.peak=0;}
  return true;
 }
}
registerProcessor('dub-pitch',PitchProcessor);

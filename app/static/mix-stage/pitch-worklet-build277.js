import {DubPitch} from './pitch-build277.js';
class PitchProcessor extends AudioWorkletProcessor{
 constructor({processorOptions={}}={}){
  super();this.engine=new DubPitch(sampleRate);this.engine.set(processorOptions.controls??{});this.frames=0;
  this.port.onmessage=({data})=>{if(data?.type==='controls')this.engine.set(data.controls??{});};
 }
 process(inputs,outputs){
  const out=outputs[0]??[];
  this.engine.process(inputs[0]??[],out);
  this.frames+=out[0]?.length??0;
  if(this.frames>=sampleRate/12){this.frames=0;this.port.postMessage(this.engine.meter());}
  return true;
 }
}
registerProcessor('dub-pitch',PitchProcessor);

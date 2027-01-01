import {DubPitch} from './pitch-build417.js?v=jan1-combined-tune-arm-r1';
class PitchProcessor extends AudioWorkletProcessor{
 static get parameterDescriptors(){return [{name:'seekFrameLo',defaultValue:-1,minValue:-1,maxValue:16777215,automationRate:'k-rate'},{name:'seekFrameHi',defaultValue:0,minValue:0,maxValue:16777215,automationRate:'k-rate'}];}
 constructor({processorOptions={}}={}){
  super();this.engine=new DubPitch(sampleRate);this.engine.set(processorOptions.controls??{});this.frames=0;this.peak=0;
  this.captureFrames=[...new Set(processorOptions.captureFrames??(processorOptions.captureAt==null?[]:[processorOptions.captureAt]))].sort((a,b)=>a-b);this.captureIndex=0;this.restoreAt=processorOptions.restoreAt??null;this.seed=processorOptions.seed??null;
  this.port.onmessage=({data})=>{if(data?.type==='controls')this.engine.set(data.controls??{});else if(data?.type==='restore'){this.seed=data.seed;this.restoreAt=data.at;}};
 }
 process(inputs,outputs,parameters={}){
  const out=outputs[0]??[];
  const input=inputs[0]??[];
  // Capture/restore before exactly the specified sample, including within
  // a render quantum, rather than rounding to the next worklet block.
  const frames=out[0]?.length??0;
  if(!this.seed&&this.captureIndex>=this.captureFrames.length&&!this.restoreFailed){this.engine.process(input,out);}
  else{
  if(this.seed&&!this.seedReady){this.seedReady=true;this.port.postMessage({type:'seed-ready',at:currentFrame});}
  let restoreAt=this.seed?this.restoreAt:null;
  if(this.seed&&restoreAt===null){
   const lo=parameters.seekFrameLo?.[0],hi=parameters.seekFrameHi?.[0];
   if(Number.isInteger(lo)&&lo>=0&&Number.isInteger(hi)&&hi>=0){restoreAt=this.restoreAt=hi*16777216+lo;this.port.postMessage({type:'restore-armed',at:restoreAt,seenAt:currentFrame});}
  }
  if(this.seed&&restoreAt!==null&&restoreAt<currentFrame){
   this.port.postMessage({type:'restore-missed',at:restoreAt,currentFrame});this.restoreFailed=true;this.seed=null;
  }
  if(this.restoreFailed){for(const lane of out)lane.fill(0);return true;}
  let cursor=0;
  const processTo=end=>{if(end<=cursor)return;this.engine.process(input.map(x=>x.subarray(cursor,end)),out.map(x=>x.subarray(cursor,end)));cursor=end;};
  // Split a quantum at every capture/restore event. An anchor restored at
  // the exact capture frame is captured AFTER restore, BEFORE that sample.
  while(true){
   const captureAt=this.captureFrames[this.captureIndex]??Infinity;
   const next=Math.min(captureAt,this.seed&&restoreAt!==null?restoreAt:Infinity);
   if(next<currentFrame)throw Error('Tune checkpoint frame missed');
   if(next>=currentFrame+frames)break;
   processTo(next-currentFrame);
   if(this.seed&&restoreAt===next){this.engine.restore(this.seed);this.seed=null;this.restoreAt=null;this.port.postMessage({type:'restored',at:next});}
   if(captureAt===next){this.port.postMessage({type:'snapshot',at:next,state:this.engine.snapshot()});this.captureIndex++;}
  }
  processTo(frames);
  }
  for(const lane of input)for(const sample of lane)if(Number.isFinite(sample))this.peak=Math.max(this.peak,Math.abs(sample));
  this.frames+=out[0]?.length??0;
  if(this.frames>=sampleRate/20){this.frames=0;this.port.postMessage({voiced:this.engine.meter(),peak:this.peak});this.peak=0;}
  return true;
 }
}
registerProcessor('dub-pitch',PitchProcessor);

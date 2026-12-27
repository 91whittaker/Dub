import {LinkedDynamics} from './stock-dynamics.js?v=1';
class StockDynamics extends AudioWorkletProcessor{
 constructor(o){
  super();const params=o.processorOptions??{};
  this.fx=new LinkedDynamics(sampleRate,params.type,params.controls);this.samples=0;
  this.port.onmessage=({data})=>{if(data?.type==='controls')this.pending=data.controls;};
 }
 process(inputs,outputs){
  if(this.pending){this.fx.set(this.pending);this.pending=null;}
  const a=inputs[0],b=outputs[0];
  if(a?.length&&a.length===b?.length)this.fx.process(a,b);
  else for(const ch of b??[])ch.fill(0);
  this.samples+=b?.[0]?.length??0;
  if(this.samples>=sampleRate/20){this.samples=0;this.port.postMessage({reductionDb:this.fx.reductionDb,gateOpen:this.fx.type==='gate'?this.fx.clock>0:null});}
  return true;
 }
}
registerProcessor('dub-stock-dynamics',StockDynamics);

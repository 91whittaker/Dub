// Exact integer-sample technical alignment only. Creative delay/reverb remain
// native nodes; this ring has no interpolation, feedback, or artistic timing.
class TechnicalPdc extends AudioWorkletProcessor{
 static get parameterDescriptors(){return [{name:'delaySamples',defaultValue:0,minValue:0,maxValue:16777215,automationRate:'k-rate'}];}
 constructor({processorOptions={}}={}){
  super();const {capacity,channels}=processorOptions;
  if(!Number.isSafeInteger(capacity)||capacity<2||capacity>16777216||!Number.isInteger(channels)||channels<1||channels>2)throw Error('Invalid technical PDC layout');
  this.capacity=capacity;this.rings=Array.from({length:channels},()=>new Float32Array(capacity));this.cursor=0;
 }
 process(ins,outs,params){
  const input=ins[0]??[],output=outs[0]??[],frames=output[0]?.length??0;
  if(output.length!==this.rings.length){for(const lane of output)lane.fill(0);return true;}
  const delay=Math.max(0,Math.min(this.capacity-1,Math.round(params.delaySamples[0])));let at=this.cursor;
  for(let i=0;i<frames;i++){
   const read=(at+this.capacity-delay)%this.capacity;
   for(let c=0;c<output.length;c++){
    const ring=this.rings[c],raw=input[c]?.[i],x=Number.isFinite(raw)?raw:0;
    ring[at]=x;output[c][i]=ring[read];
   }
   if(++at===this.capacity)at=0;
  }
  this.cursor=at;return true;
 }
}
registerProcessor('dub-technical-pdc',TechnicalPdc);

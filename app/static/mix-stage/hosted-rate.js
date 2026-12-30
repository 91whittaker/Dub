// Hosted Mix Stage's processing policy. Core DSP and explicit offline rendering
// APIs remain rate-agnostic for standalone/native use and source preservation.
export const HOSTED_SESSION_RATE=48000;
export function hostedRenderRate(rate){
 return Number.isFinite(rate)&&rate>0?Math.min(rate,HOSTED_SESSION_RATE):HOSTED_SESSION_RATE;
}
export function createHostedAudioContext(Ctor=globalThis.AudioContext){
 const options={latencyHint:'interactive'};
 // Explicit construction is required: the device default may be 96/192 kHz.
 // Only use the supported 44.1k alternative, never fall back uncapped.
 for(const sampleRate of [HOSTED_SESSION_RATE,44100]){
  let ctx;
  try{ctx=new Ctor({...options,sampleRate});}
  catch{continue;}
  if(ctx.sampleRate<=HOSTED_SESSION_RATE)return ctx;
  void ctx.close().catch(()=>{});
 }
 throw Error('This device could not open a supported 48 kHz or 44.1 kHz audio session.');
}

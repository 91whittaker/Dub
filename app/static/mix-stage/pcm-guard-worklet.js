// Zero only invalid PCM. A 1-in/1-out node without outputChannelCount
// preserves input channel count; no lookahead, buffering or latency.
class DubPCMGuard extends AudioWorkletProcessor {
 process(inputs,outputs){
  const source=inputs[0],target=outputs[0];
  for(let c=0;c<target.length;c++){
   const src=source[c],dst=target[c];
   if(!src){dst.fill(0);continue;}
   for(let i=0;i<dst.length;i++){const v=src[i];dst[i]=Number.isFinite(v)?v:0;}
  }
  return true; // keep the processor available as sources connect and disconnect.
 }
}
registerProcessor('dub-pcm-guard',DubPCMGuard);

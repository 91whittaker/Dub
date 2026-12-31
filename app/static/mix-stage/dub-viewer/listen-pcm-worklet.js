// Read-only audio-thread sampling for the scrolling Listening view. No sound
// leaves this zero-output worklet and no source/take is changed.
class DubListenPCM extends AudioWorkletProcessor {
 constructor(){super();this.generation=0;this.enabled=false;this.blockSize=Math.round(sampleRate/15);this.at=0;this.buffer=new Float32Array(this.blockSize);this.first=0;this.port.onmessage=({data})=>{this.generation=data.generation;this.enabled=!!data.enabled;this.at=0;};}
 process(inputs,outputs){for(const ch of outputs[0]??[])ch.fill(0);if(!this.enabled)return true;const channels=inputs[0]??[];if(!channels.length){this.at=0;return true;}const l=channels[0],r=channels[1]??l;
  for(let i=0;i<l.length;i++){if(this.at===0)this.first=currentFrame+i;this.buffer[this.at++]=(l[i]+r[i])*.5;if(this.at===this.blockSize){const pcm=this.buffer;this.port.postMessage({generation:this.generation,first:this.first,end:currentFrame+i+1,rate:sampleRate,pcm},[pcm.buffer]);this.buffer=new Float32Array(this.blockSize);this.at=0;}}
  return true;
 }
}
registerProcessor('dub-listen-pcm-v1',DubListenPCM);

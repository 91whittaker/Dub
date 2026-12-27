class Capture extends AudioWorkletProcessor {
  constructor(){super();this.active=false;this.startFrame=0;this.size=0;this.buf=new Float32Array(4096);this.port.onmessage=({data})=>{if(data?.type==='start'){this.active=true;this.startFrame=data.frame||0;this.announced=false;this.size=0}if(data==='stop'){this.active=false;this.flush();this.port.postMessage({done:true})}}}
  flush(){if(!this.size)return;const samples=this.buf.slice(0,this.size);this.port.postMessage({samples},[samples.buffer]);this.size=0}
  process(inputs){if(this.active&&inputs[0]?.[0]){const input=inputs[0][0];for(let i=Math.max(0,this.startFrame-currentFrame);i<input.length;i++){if(!this.announced){this.announced=true;this.port.postMessage({started:true});}this.buf[this.size++]=input[i];if(this.size===this.buf.length)this.flush()}}return true}
}
registerProcessor('local-capture',Capture)

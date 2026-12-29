// Compatibility relay: mono PCM16 at 16 kHz; never writes to Dub's local take.
class SendRoomAudio extends AudioWorkletProcessor{
 constructor(){super();this.buf=new Int16Array(320);this.at=0;this.phase=0;this.sum=0;this.n=0;}
 process(inputs){
  const x=inputs[0]?.[0];if(!x)return true;
  for(const s of x){
   this.sum+=s;this.n++;this.phase+=16000;
   if(this.phase<sampleRate)continue;
   this.phase-=sampleRate;this.buf[this.at++]=Math.round(Math.min(1,Math.max(-1,this.sum/this.n))*32767);
   this.sum=0;this.n=0;
   if(this.at===320){this.port.postMessage(this.buf.buffer,[this.buf.buffer]);this.buf=new Int16Array(320);this.at=0;}
  }
  return true;
 }
}
class ReadRoomAudio extends AudioWorkletProcessor{
 constructor(){super();this.q=new Float32Array(5120);this.w=0;this.r=0;this.n=0;this.phase=0;this.play=false;
  this.port.onmessage=({data:d})=>{
   if(d==='clear'){this.w=this.r=this.n=this.phase=0;this.play=false;return;}
   if(!(d instanceof ArrayBuffer)||d.byteLength!==640)return;
   while(this.n>2560){this.r=(this.r+320)%5120;this.n-=320;}
   const x=new DataView(d);for(let i=0;i<320;i++){this.q[this.w]=x.getInt16(i*2,true)/32768;this.w=(this.w+1)%5120;this.n++;}
  };
 }
 process(_,out){
  const x=out[0]?.[0];if(!x)return true;
  if(this.n>=1600)this.play=true;
  for(let i=0;i<x.length;i++){
   if(this.n<2)this.play=false;
   if(!this.play){x[i]=0;continue;}
   const a=this.q[this.r],b=this.q[(this.r+1)%5120];x[i]=a+(b-a)*this.phase;
   this.phase+=16000/sampleRate;if(this.phase>=1){this.phase-=1;this.r=(this.r+1)%5120;this.n--;}
  }
  return true;
 }
}
registerProcessor('dub-room-send',SendRoomAudio);registerProcessor('dub-room-read',ReadRoomAudio);

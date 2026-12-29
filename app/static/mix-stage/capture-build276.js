class Capture extends AudioWorkletProcessor {
 constructor(){
  super();this.mode='idle';this.next=null;this.epoch=0;this.floor=0;
  this.size=0;this.frame=0;this.buf=new Float32Array(4096);this.announced=false;
  this.port.onmessage=({data})=>{
   if(data?.type==='buffer'){
    this.size=0;this.mode='buffer';this.epoch=data.epoch;this.floor=data.frame;this.next=null;this.announced=false;
   }else if(data?.type==='discard'){
    this.size=0;this.mode='idle';this.next=null;
   }else if(data?.type==='start'){
    if(this.mode==='buffer'&&data.epoch!==this.epoch){this.size=0;this.mode='idle';}
    this.next=data.frame;
   }else if(data==='stop'){
    if(this.mode==='take')this.flush();else this.size=0;
    this.mode='idle';this.next=null;this.port.postMessage({done:true});
   }
  };
 }
 flush(){
  if(!this.size)return;
  const samples=this.buf.slice(0,this.size);
  if(this.mode==='buffer')this.port.postMessage({preroll:samples,frame:this.frame,epoch:this.epoch},[samples.buffer]);
  if(this.mode==='take')this.port.postMessage({samples},[samples.buffer]);
  this.size=0;
 }
 process(inputs){
  const input=inputs[0]?.[0];if(!input||this.mode==='idle'&&this.next===null)return true;
  for(let i=0;i<input.length;i++){
   const frame=currentFrame+i;
   if(this.next!==null&&frame>=this.next){
    if(this.mode==='buffer')this.flush();
    this.mode='take';this.next=null;this.announced=true;this.port.postMessage({started:true,frame});
   }
   if(this.mode==='idle'||this.mode==='buffer'&&frame<this.floor)continue;
   if(this.size&&frame!==this.frame+this.size)this.flush();
   if(!this.size)this.frame=frame;
   if(this.mode==='buffer'&&!this.announced){this.announced=true;this.port.postMessage({buffering:true,epoch:this.epoch});}
   this.buf[this.size++]=input[i];if(this.size===this.buf.length)this.flush();
  }
  return true;
 }
}
registerProcessor('local-capture',Capture)

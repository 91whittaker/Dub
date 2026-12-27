// A user-agent permission prompt may never settle. Retire its result on timeout
// and immediately close any tracks that arrive late.
export function waitForMic(request,timeoutMs=11000){
 let active=true,rejectWait,clock;
 const promise=new Promise((resolve,reject)=>{
  rejectWait=reject;
  clock=setTimeout(()=>cancel('MicPromptTimeout'),timeoutMs);
  Promise.resolve(request).then(stream=>{
   if(!active){for(const track of stream.getTracks())track.stop();return;}
   active=false;clearTimeout(clock);resolve(stream);
  },error=>{
   if(!active)return;active=false;clearTimeout(clock);reject(error);
  });
 });
 function cancel(name='MicRequestCancelled'){
  if(!active)return;active=false;clearTimeout(clock);const e=new Error(name);e.name=name;rejectWait(e);
 }
 return {promise,cancel};
}

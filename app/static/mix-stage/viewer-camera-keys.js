// Key-held motion is scheduled by the display, not the OS key-repeat interval.
globalThis.DubViewerKeys=(apply,visible=()=>true,{stopOnRelease=false}={})=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const keys=new Map();let frame=0,prev=0,remaining=[];
 const cancel=()=>{cancelAnimationFrame(frame);keys.clear();frame=prev=0;remaining=[];};
 const wake=()=>{if(!frame)frame=requestAnimationFrame(step);};
 function step(now){
  frame=0;if(document.hidden||!visible()){cancel();return;}
  const dt=prev?Math.min(stopOnRelease?100:34,Math.max(1,now-prev)):16;prev=now;
  for(const [at,vector] of keys.values()){
   const age=now-at-85;if(age<0)continue;
   const speed=4+Math.min(1,age/400)*8;
   vector.forEach((d,i)=>{remaining[i]=(remaining[i]??0)+d*speed*dt/1000;});
  }
  const f=1-Math.exp(-dt/27);
  const motion=remaining.map(v=>Math.abs(v)<.00004?v:v*f);
  remaining=remaining.map((v,i)=>v-motion[i]);
  if(motion.some(Boolean))apply(...motion);
  if(keys.size||remaining.some(Boolean))wake();else prev=0;
 }
 return {cancel,release(key){
  const held=keys.get(key);keys.delete(key);
  if(stopOnRelease&&held&&!keys.size){
   // A tap still lands at its exact step. A held direction stops at
   // release rather than easing through several later stale redraws.
   const tail=remaining;remaining=[];cancelAnimationFrame(frame);frame=prev=0;
   if(performance.now()-held[0]<85&&tail.some(Boolean))apply(...tail);
  }
 },press(e,...motion){
  if(reduced.matches){if(!e.repeat)apply(...motion);return;}
  if(keys.has(e.key))return;
  keys.set(e.key,[performance.now(),motion]);
  remaining=motion.map((d,i)=>d+(remaining[i]??0));wake();
 }};
};

// A private monitor cue. Connect only to the device destination, not the mix.
// Use the device output clock where supported, not the arrangement/UI clock.
export function outputTime(ctx, frame){
 const stamp=ctx.getOutputTimestamp?.(), now=ctx.currentTime;
 if(stamp?.contextTime>0&&stamp.performanceTime>0)
  return Math.min(now,Math.max(0,stamp.contextTime+(frame-stamp.performanceTime)/1000));
 return Math.max(0,now-(ctx.outputLatency||0)-(ctx.baseLatency||0));
}
// The render clock drives sources; the output clock drives what the listener sees.
export function displayTime(ctx,frame,origin,offset,{running=false,capturing=false}={}){
 if(!running||!ctx)return offset;
 const heard=capturing?ctx.currentTime:outputTime(ctx,frame);
 return Math.max(offset,heard-origin,0);
}
// rAF's timestamp describes the previous presentation, not when our writes become visible.
export function makePresentationClock(){
 let previous=null,cadence=1000/60;
 return (frame,now)=>{
  if(!Number.isFinite(frame))return now;
  if(previous!==null){
   const gap=frame-previous;
   // Skip missed frames; respond to a stable display refresh change.
   if(gap>=5&&gap<=36&&(gap<=cadence*1.55||cadence<11&&gap>=15&&gap<=18))
    cadence=cadence*.75+gap*.25;
  }
  previous=frame;
  // Never add a fixed user offset. Estimate when this frame reaches the screen.
  return Math.max(now,Math.min(now+cadence,frame+cadence));
 };
}
export function presentationTime(ctx,target,now,origin,offset,flags){
 const actual=displayTime(ctx,now,origin,offset,flags);
 if(!flags.running||flags.capturing||!ctx||ctx.state!=='running')return actual;
 const stamp=ctx.getOutputTimestamp?.();
 if(stamp?.contextTime>0&&stamp.performanceTime>0)
  return Math.max(offset,stamp.contextTime+(target-stamp.performanceTime)/1000-origin);
 return actual+Math.max(0,target-now)/1000;
}
export function beatReadout(t,indexAt,count){
 const absolute=Math.floor(indexAt(t)+1e-8), index=((absolute%count)+count)%count;
 return {index,barNumber:Math.floor(absolute/count)+1,whole:absolute,pre:absolute<0};
}
export function beatStrike(age,spacing){
 return age>=-1e-8&&age<Math.min(.10,spacing*.30);
}
export function swingAt(events,time){
 let i=events.length-1;
 while(i>=0&&events[i].at>time)i--;
 if(i<0)return null;
 const hit=events[i],next=events[i+1]?.at??hit.nextAt,age=time-hit.at;
 return {angle:hit.index%2===0?-25:25,index:hit.index,accent:hit.strong,strike:beatStrike(age,next-hit.at)};
}
export function makeMetronome(){
 let next=null; let tone="click";const voices=new Set(),events=[];
 function clear(){
  next=null;events.length=0;
  for(const {osc,gain} of voices){try{osc.stop();gain.disconnect();}catch{}}
  voices.clear();
 }
 function tick(ctx,origin,indexAt,beatAt,beatsPerBar){
  const now=ctx.currentTime;
  while(events.length>2&&events[1].at<now-2)events.shift();
  const start=Math.ceil(indexAt(now-origin+.004)-1e-7);
  if(next===null||next<start)next=start;
  for(let i=0;i<12;i++){
   const at=origin+beatAt(next);if(!Number.isFinite(at)||at>now+.145)return;
   const index=(next++||0),strong=((index%beatsPerBar)+beatsPerBar)%beatsPerBar===0;
   if(at<now+.002)continue;
   const osc=ctx.createOscillator(),gain=ctx.createGain(),voice={osc,gain};
   const modes={click:['triangle',1350,1950,.027,.13,.24],knock:['triangle',360,540,.06,.17,.29],beep:['sine',850,1400,.095,.12,.23]};const [wave,regular,accent,decay,low,high]=modes[tone];osc.type=wave;osc.frequency.value=strong?accent:regular;
   gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(strong?high:low,at+.0015);gain.gain.exponentialRampToValueAtTime(.0001,at+decay+(strong?.012:0));
   osc.connect(gain).connect(ctx.destination);voices.add(voice);
   osc.onended=()=>{voices.delete(voice);try{osc.disconnect();gain.disconnect();}catch{}};
   osc.start(at);osc.stop(at+decay+(strong?.015:.003));
   events.push({at,index,strong,nextAt:origin+beatAt(next)});
  }
 }
 return {clear,tick,visual(ctx,frame){return swingAt(events,outputTime(ctx,frame));},setSound(v){tone=['click','knock','beep'].includes(v)?v:'click';clear();}};
}

// Keep the measured intervals when a user marks a different bar-one phase.
export function mappedBeatAt(values,i,step){
 const n=values.length;return i<0?values[0]+i*step:i>=n?values[n-1]+(i-n+1)*step:values[i];
}
export function mappedIndexAt(values,t,step){
 const n=values.length;
 if(t<=values[0])return (t-values[0])/step;
 if(t>=values[n-1])return n-1+(t-values[n-1])/step;
 let a=0,b=n-1;
 while(a+1<b){const m=(a+b)>>1;if(values[m]<=t)a=m;else b=m;}
 return a+(t-values[a])/(values[b]-values[a]);
}
export function pinMeasuredClock(values,at,step){
 const zero=Math.round(mappedIndexAt(values,at,step)),delta=at-mappedBeatAt(values,zero,step);
 return {map:values.map(x=>x+delta),zero,delta};
}
// Renumber the detected bar lattice near the session start without shifting
// its downbeat phase or any individual beat positions.
export function firstVisibleBarIndex(first,phase,count){
 return phase+Math.ceil((first-phase-1e-8)/count)*count;
}
export function activeCueClock(preview,indexAt,beatAt,count){return preview?.clock??{indexAt,beatAt,count};}

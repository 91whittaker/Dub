// Non-destructive linear envelopes anchored to the clip's source time.
export function clipFade(c){
 const f=c?.fade;
 if(c?.midi||!f||![f.start,f.end,f.in,f.out].every(Number.isFinite)||f.start<0||f.end<=f.start||f.in<0||f.out<0||f.in+f.out>f.end-f.start+1e-9||!(f.in||f.out))return null;
 return f;
}
export function fadeForRange(c,length,fadeIn,fadeOut){
 const start=c.from??0;
 if(!(fadeIn||fadeOut))return null;
 return {start,end:start+length,in:fadeIn,out:fadeOut};
}
export function resizeClipFade(c,previous,length){
 const f=clipFade(previous);
 if(!f)return c;
 const ratio=Math.min(1,length/(f.in+f.out));
 return {...c,fade:fadeForRange(c,length,f.in*ratio,f.out*ratio)};
}
export function fadeLevel(f,x){
 if(!f)return 1;
 return Math.max(0,Math.min(1,f.in?(x-f.start)/f.in:1,f.out?(f.end-x)/f.out:1));
}
// Playback and exports share one sample-timed schedule. The source offset
// matters when seeking, looping, splitting or previewing a subrange.
export function scheduleClipFade(param,c,at,from,length,speed=1){
 const f=clipFade(c);if(!f)return;
 param.setValueAtTime(fadeLevel(f,from),at);
 const until=from+length;
 for(const x of [...new Set([f.start,f.start+f.in,f.end-f.out,f.end,until])].sort((a,b)=>a-b)){
  if(x>from&&x<=until)param.linearRampToValueAtTime(fadeLevel(f,x),at+(x-from)/speed);
 }
}

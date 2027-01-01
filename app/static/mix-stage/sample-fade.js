import {clipFade} from './clip-fade.js';
import {sampleSeekWindow} from './sample-seek-window.js';
export const MAX_FRAME_FADE_BYTES=8*1024*1024,MAX_FRAME_FADE_CONTEXT_BYTES=64*1024*1024;
const budgets=new WeakMap(),integral=(seconds,rate)=>Number.isFinite(seconds)&&Math.abs(seconds*rate-Math.round(seconds*rate))<1e-6;
function geometry(clip,rate,window){
 const f=clipFade(clip);if(!f||!window||![f.start,f.end,f.in,f.out].every(v=>integral(v,rate)))return null;
 const start=Math.round(f.start*rate),end=Math.round(f.end*rate),fadeIn=Math.round(f.in*rate),fadeOut=Math.round(f.out*rate),lo=window.fromFrames,hi=lo+window.lengthFrames;
 const intervals=[];
 if(fadeIn>0){const right=Math.min(hi,start+fadeIn);if(right>lo)intervals.push([lo,right]);}
 if(fadeOut>0){const left=Math.max(lo,end-fadeOut);if(hi>left)intervals.push([left,hi]);}
 const bytes=4*intervals.reduce((n,[a,b])=>n+b-a,0);
 return {start,end,fadeIn,fadeOut,intervals,bytes};
}
export function frameFadeBytes(clip,rate){
 if(!clipFade(clip))return 0;
 const g=geometry(clip,rate,sampleSeekWindow(clip,rate,Math.round(clip.at*rate)));
 return g?g.bytes:Infinity;
}
export function canFrameFade(clip,rate){const bytes=frameFadeBytes(clip,rate);return Number.isFinite(bytes)&&bytes<=MAX_FRAME_FADE_BYTES;}
export function createFrameFade(ctx,param,clip,window){
 const g=geometry(clip,ctx.sampleRate,window);if(!g||g.bytes>MAX_FRAME_FADE_BYTES)return null;
 const used=budgets.get(ctx)??0;if(used+g.bytes>MAX_FRAME_FADE_CONTEXT_BYTES)return null;
 budgets.set(ctx,used+g.bytes);const rate=ctx.sampleRate,segments=[];let disposed=false,started=false;
 try{
  param.value=1;
  for(const [lo,hi] of g.intervals){
   const source=ctx.createBufferSource(),buffer=ctx.createBuffer(1,hi-lo,rate),lane=buffer.getChannelData(0);
   for(let frame=lo;frame<hi;frame++){
    // Delta modulation leaves the sustain segment at unity without allocating
    // a full-clip envelope. Integer source frames make every ramp sample
    // independent of context clock phase or a mid-ramp seek.
    const gain=Math.max(0,Math.min(1,g.fadeIn?(frame-g.start)/g.fadeIn:1,g.fadeOut?(g.end-frame)/g.fadeOut:1));
    lane[frame-lo]=gain-1;
   }
   source.buffer=buffer;source.connect(param);segments.push({source,offsetFrames:lo-window.fromFrames});
  }
 }catch(error){for(const segment of segments)segment.source.disconnect();budgets.set(ctx,Math.max(0,(budgets.get(ctx)??0)-g.bytes));throw error;}
 let disposeQueued=false;
 const doDispose=()=>{if(disposed)return;disposed=true;for(const segment of segments){try{if(started)segment.source.stop();}catch{}segment.source.disconnect();}budgets.set(ctx,Math.max(0,(budgets.get(ctx)??0)-g.bytes));};
 return {
  start(baseFrame){if(disposed||started)return;started=true;for(const segment of segments)segment.source.start((baseFrame+window.delayFrames+segment.offsetFrames)/rate);},
  dispose(){
   if(disposed||disposeQueued)return;
   // Offline render race: the clip source's onended can fire on the main
   // thread before the final offline quantum is rendered. Disconnecting the
   // delta lane here removes the (gain-1) term early, so the fade gain jumps
   // back toward unity for the last samples. Defer the actual teardown until
   // rendering completes; envelope/DSP math is unchanged. Explicit cleanup
   // before rendering (state suspended) or after it (state closed) and all
   // realtime contexts still dispose immediately.
   if(started&&typeof ctx.startRendering==='function'&&ctx.state==='running'){
    disposeQueued=true;
    if(typeof ctx.addEventListener==='function')ctx.addEventListener('complete',doDispose,{once:true});
    else{const prior=ctx.oncomplete;ctx.oncomplete=event=>{try{prior?.call(ctx,event);}finally{doDispose();}};}
    return;
   }
   doDispose();
  }
 };
}

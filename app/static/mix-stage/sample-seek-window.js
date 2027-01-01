// Exact clip-window arithmetic for already integral same-rate history seeks.
// Ordinary/fractional/resampled playback retains its existing scheduling.
const integral=(seconds,rate)=>Number.isFinite(seconds)&&Math.abs(seconds*rate-Math.round(seconds*rate))<1e-6;
export function sampleSeekWindow(clip,rate,playheadFrame){
 const duration=clip.length??clip.buffer?.duration,from=clip.from??0;
 if(clip.buffer?.sampleRate!==rate||!Number.isSafeInteger(playheadFrame)||![clip.at,from,duration].every(v=>integral(v,rate)))return null;
 const atFrame=Math.round(clip.at*rate),fromFrame=Math.round(from*rate),lengthFrames=Math.round(duration*rate);
 const over=Math.max(0,playheadFrame-atFrame);
 return {delayFrames:Math.max(0,atFrame-playheadFrame),fromFrames:fromFrame+over,lengthFrames:Math.max(0,lengthFrames-over)};
}
export function sampleWindowTimes(window,rate,baseFrame=0){
 return {when:(baseFrame+window.delayFrames)/rate,from:window.fromFrames/rate,length:window.lengthFrames/rate};
}
// AudioBufferSource duration in seconds can round infinitesimally above the
// integer count (even canonical n/rate), emitting one extra sample. Start
// at the exact offset, end strictly between last valid and first invalid
// sample; the quarter-frame margin avoids the floating boundary ambiguity.
export function scheduleSampleWindow(source,window,rate,baseFrame=0){
 const times=sampleWindowTimes(window,rate,baseFrame),endFrame=baseFrame+window.delayFrames+window.lengthFrames;
 source.start(times.when,times.from);
 source.stop((endFrame-.25)/rate);
 return times;
}
// Use explicit stop on ordinary aligned nonfade voices only when the
// original duration/source-end arithmetic overshoots an integer boundary.
// Exact history windows already always use scheduleSampleWindow.
export function needsSampleStop(window,rate,from,length){
 if(!window||window.lengthFrames<=0)return false;
 return length*rate>window.lengthFrames||(from+length)*rate>window.fromFrames+window.lengthFrames;
}

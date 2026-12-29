// A punch marks a visible region; it does not pause the rolling capture.
// Frames share the playback context clock, including clips pinned to an offset.
import {IMPORT_FILE_PCM,IMPORT_SESSION_PCM} from './import-budget.js';

// Borrow the existing per-file ceiling; leave room for the rolling PCM,
// provisional punched clips, and final backing while those copies overlap.
export function quickPunchMemoryLimit(retained){
 return Math.min(IMPORT_FILE_PCM,Math.max(0,Math.floor((IMPORT_SESSION_PCM-retained)/3)));
}

export function captureFrame(context){
 return Math.floor(context.currentTime*context.sampleRate+.00001);
}

export function keepPunchFrames(source,frame,channels){
 const n=channels?.[0]?.length;
 if(!Number.isSafeInteger(frame)||!n||channels.length!==source.channels||channels.some(c=>c.length!==n))return 0;
 if(source.endFrame!==null&&frame!==source.endFrame)return -1;
 source.parts.push({frame,channels});
 source.endFrame=frame+n;
 return n*channels.length*Float32Array.BYTES_PER_ELEMENT;
}

export function punchBuffer(context,source,first,last){
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||last<=first)return null;
 const buffer=context.createBuffer(source.channels,last-first,context.sampleRate);
 for(const {frame,channels} of source.parts){
  if(frame>=last)break;
  const start=Math.max(frame,first),end=Math.min(frame+channels[0].length,last);
  if(end<=start)continue;
  for(let ch=0;ch<source.channels;ch++)buffer.copyToChannel(channels[ch].subarray(start-frame,end-frame),ch,start-first);
 }
 return buffer;
}

import {sampleSeekWindow,scheduleSampleWindow,needsSampleStop} from './sample-seek-window.js?v=jan1-nonfade-stop-r1';
import {createFrameFade} from './sample-fade.js?v=jan1-deferred-dispose-r1';
import {clipFade,scheduleClipFade} from './clip-fade.js';
import {clipGainAmplitude} from './clip-gain.js';
import {createRouter,fxParams,prepareStockDynamics,resolveStripOutputs,trackSoloPlan,resolveStripSends,delayTempoMs,reverbGridTiming,reverbImpulseSeconds,prepareMixerAlignment,planMixerAlignment} from './routing-build407.js?v=jan1-tune-feature-r1';

export const MAX_MIX_BYTES=128*1024**2;
export function checkMixSize(frames,rate,{end,tailEnd},stage='render'){
 if(Number.isSafeInteger(frames)&&frames>0&&frames*8+44<=MAX_MIX_BYTES)return;
 const seconds=n=>Number.isFinite(n)?n.toFixed(1)+' seconds':'too long';
 const where=stage==='speed'?' at the selected speed':' at '+(rate/1000)+' kHz';
 if(tailEnd>end+1e-5)
  throw Error('The full stereo mix'+where+' would exceed 128 MiB, including '+seconds(tailEnd-end)+' of effect tails. Nothing was exported or shortened. Shorten the effect tails, or export the raw stems.');
 throw Error('The stereo mix'+where+' would exceed 128 MiB. Use a shorter session or export the raw stems.');
}
const amount=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
function insertTail(slot,bpm,meter){
 if(!slot?.on)return 0;
 const q=fxParams(slot.type,slot);
 if(slot.type==='multiband')return slot.params&&['low','mid','high'].some(b=>q[b+'Ratio']!==1||q[b+'Makeup']!==0)?.024:0;
 if(slot.type==='dubpitch')return q.amount>0?.07:0;
 if(slot.type==='delay')return amount(q.value,0,1000,250)/1000;
 if(slot.type==='reverb'){const t=reverbGridTiming(q,bpm,meter);return q.mix>0?reverbImpulseSeconds(t.decay)+t.predelay/1000:0;}
 if(slot.type==='dubdelay'&&q.wetLevel>0){
  const feedback=amount(q.feedback,0,85,42)/100,wet=q.wetLevel/100;
  // Include the first echo and conservative repeats down to −72 dBFS
  // for a unit impulse, not a fixed "eight echoes" estimate.
  const repeats=feedback>0?Math.max(1,1+Math.ceil(Math.log(.00025/wet)/Math.log(feedback))):1;
  return delayTempoMs(q,bpm)/1000*repeats;
 }
 return 0;
}
const chainTail=strip=>strip?.fx?.reduce((sum,effect)=>sum+insertTail(effect,strip.tempoBpm,strip.tempoMeter),0)??0;
const duration=c=>c.length??c.buffer.duration;
export function sessionMixBounds(strips){
 const tracks=strips.filter(s=>s.kind==='track'),routes=new Map(strips.map(s=>[s.id,s])),outputs=resolveStripOutputs(routes),sends=resolveStripSends(routes),audible=trackSoloPlan(strips,outputs);
 const main=routes.get('main')?.mute?-Infinity:chainTail(routes.get('main')),memo=new Map([['main',main],['none',-Infinity]]);
 const busOrAuxTail=id=>{
  if(memo.has(id))return memo.get(id);
  const d=routes.get(id);if(!d)return main;if(d.mute)return -Infinity;
  let after=d.kind==='aux'?busOrAuxTail(outputs.get(id)):main;
  for(const send of sends.get(id)??[])if(send)after=Math.max(after,busOrAuxTail(send.target));
  const tail=chainTail(d)+after;
  memo.set(id,tail);return tail;
 };
 function trackTail(id){
  const path=[];
  while(routes.get(id)?.kind==='track'&&!memo.has(id)){path.push(id);id=outputs.get(id);}
  let tail=memo.has(id)?memo.get(id):busOrAuxTail(id);
  for(let i=path.length-1;i>=0;i--){
   const d=routes.get(path[i]);
   if(!audible.outputs.has(d.id)||d.gain<=0){tail=-Infinity;memo.set(d.id,tail);continue;}
   for(const send of sends.get(d.id)??[])if(send)tail=Math.max(tail,busOrAuxTail(send.target));
   tail+=chainTail(d);memo.set(d.id,tail);
  }
  return tail;
 }
 let end=0,tailEnd=0;
 for(const t of tracks){
  const stop=Math.max(0,...(t.clips??[]).map(c=>c.at+duration(c)));end=Math.max(end,stop);
  if(!stop||!audible.sources.has(t.id)||t.gain<=0)continue;
  tailEnd=Math.max(tailEnd,stop+trackTail(t.id));
 }
 return {end,tailEnd:Math.max(end,tailEnd)};
}

export function previewMixWindow(strips,start,end,maxSeconds=60){
 const from=Math.max(0,start),until=Math.min(end,from+maxSeconds);
 return strips.map(d=>{
  const copy={...d,fx:d.fx?.map(f=>({...f,params:f.params?{...f.params}:undefined})),sends:d.sends?.map(s=>({...s}))};
  if(d.kind!=='track')return copy;
  copy.clips=(d.clips??[]).flatMap(c=>{
   const lo=Math.max(c.at,from),hi=Math.min(c.at+duration(c),until);
   return hi>lo?[{...c,at:lo-from,from:(c.from??0)+lo-c.at,length:hi-lo}]:[];
  });
  return copy;
 });
}
// Read-only analysis may request a bounded initial segment of the exact
// full render graph. The default export path is unchanged.
export async function renderSessionMix(strips,rate,{prefixFrames=null}={}){
 const bounds=sessionMixBounds(strips),{end,tailEnd}=bounds;
 if(!end)throw Error('Import audio before exporting a mix.');
 await prepareMixerAlignment(strips,rate);
 const fullFrames=Math.ceil(tailEnd*rate);
 if(prefixFrames!==null&&(!Number.isSafeInteger(prefixFrames)||prefixFrames<=0))throw Error('Invalid mix preview length');
 const frames=prefixFrames===null?fullFrames:Math.min(fullFrames,prefixFrames),alignment=planMixerAlignment(strips,rate);
 const paddedFrames=frames+alignment.outputSamples;
 checkMixSize(paddedFrames,rate,bounds);
 const context=new OfflineAudioContext(2,paddedFrames,rate);await prepareStockDynamics(context,strips);const router=createRouter(context,context.destination);
 router.rebuild(strips);const audible=trackSoloPlan(strips);
 for(const strip of strips){
  const n=router.node(strip);
  if(strip.kind!=='track'||!audible.sources.has(strip.id)||strip.gain<=0)continue;
  for(const clip of strip.clips??[]){
   const length=duration(clip);
   if(length<=0)continue;
   const source=context.createBufferSource();
   source.buffer=clip.buffer;const level=context.createGain();level.gain.value=clipGainAmplitude(clip);source.connect(level);
   let frameFade=null,window=null;
   if(clipFade(clip)){const f=context.createGain();level.connect(f).connect(n.clipInput);window=sampleSeekWindow(clip,rate,0);frameFade=window?createFrameFade(context,f.gain,clip,window):null;if(!frameFade)scheduleClipFade(f.gain,clip,clip.at,clip.from??0,length);}else{level.connect(n.clipInput);window=sampleSeekWindow(clip,rate,0);}
   if(frameFade){frameFade.start(0);source.onended=()=>frameFade.dispose();scheduleSampleWindow(source,window,rate);}
   else if(!clipFade(clip)&&needsSampleStop(window,rate,clip.from??0,length))scheduleSampleWindow(source,window,rate);
   else source.start(clip.at,clip.from??0,length);
  }
 }
 const rendered=await context.startRendering(), latency=router.alignment().outputSamples;
 if(!latency)return rendered;
 // Input is laid down at the original session times. Render enough extra
 // samples to drain the technical alignment delay, then discard only that
 // lead-in. Musical pre-delay, echoes, tails and output duration are preserved.
 const aligned=new AudioBuffer({numberOfChannels:2,length:frames,sampleRate:rate});
 for(let ch=0;ch<2;ch++)aligned.copyToChannel(rendered.getChannelData(ch).subarray(latency,latency+frames),ch);
 return aligned;
}

import {prepareStockDynamics,resolveStripOutputs} from './routing.js?v=dec30-batch1528-r1';
const RATE=48000;
// Cache ephemeral unmuted stereo contributions in the worker, limited by
// actual occupied span (not by the entire timeline for short clips).
export const CACHE_BYTES=80*1024*1024;
const linearFx=new Set(['trim','low','high','delay']);
const enabled=f=>f.type&&f.on;
function delaySeconds(strip){return strip.fx.reduce((n,f)=>n+(enabled(f)&&f.type==='delay'?f.value/1000:0),0);}
export function cachedPlan(data,length,clipId,sourceTime,clipTime,budget=CACHE_BYTES){
 // Shared nonlinear effects must see the actual summed input to preserve
 // dynamics. Unknown/third-party effects default to the full-render path.
 const outputs=resolveStripOutputs(data),trackIds=new Set(data.filter(t=>t.kind==='track').map(t=>t.id));
 // A downstream channel now mixes multiple tracks before its insert and
 // fader. An isolated cache entry cannot represent that shared stage.
 if(data.some(t=>t.kind==='track'&&trackIds.has(outputs.get(t.id))))return null;
 const shared=data.filter(x=>x.kind!=='track');
 if(shared.some(t=>t.fx.some(f=>enabled(f)&&!linearFx.has(f.type))))return null;
 const total=Math.ceil(length*RATE),width=Math.min(1536,Math.max(120,Math.ceil(length*24)));
 const sharedKey=JSON.stringify(shared.map(t=>[t.id,t.kind,t.level,t.output,t.fx,t.deskEq,t.sends]));
 const sharedDelay=shared.reduce((n,t)=>n+delaySeconds(t),0);
 // With no processing state, the waveform contribution is independent of
 // timeline placement. Cache each clip at zero and position it when summing.
 const tracks=data.filter(t=>t.kind==='track'&&t.clips.length);
 const dry=[...shared,...tracks].every(t=>!t.fx.some(enabled)&&!t.deskEq?.some(Boolean));
 if(dry){
  let bytes=0;const entries=[];
  for(const t of tracks)for(const c of t.clips){
   const duration=clipTime(c),placement=Math.max(0,Math.round(c.at*RATE));
   const frames=Math.ceil(duration*RATE)+2;
   bytes+=frames*8;if(frames<=0||bytes>budget)return null;
   const key=JSON.stringify(['clip',sharedKey,clipId(c),sourceTime(c),duration,t.format??'auto',t.output,t.sends,t.pan,t.orbitDepth,t.orbitWidth]);
   const track={...t,clips:[{...c,at:0}]};
   entries.push({track,key,start:0,frames,placement});
  }
  return {total,width,rate:RATE,shared,entries,
   topology:JSON.stringify(entries.map(t=>t.key)),movable:true};
 }
 let bytes=0;
 const entries=[];
 for(const t of data.filter(t=>t.kind==='track'&&t.clips.length)){
  if(t.fx.some(f=>enabled(f)&&!linearFx.has(f.type)&&f.type!=='comp'))return null;
  const from=Math.floor(Math.min(...t.clips.map(c=>c.at))*RATE);
  // Preserve IIR/compressor decay by retaining through the session end when
  // there is processing; a dry track only needs its actual clip span.
  const tail=shared.some(t=>t.fx.some(enabled)||t.deskEq?.some(Boolean))||t.fx.some(enabled)||t.deskEq?.some(Boolean)||sharedDelay>0;
  const to=tail?total:Math.min(total,Math.ceil(Math.max(...t.clips.map(c=>c.at+clipTime(c)))*RATE)+2);
  const start=Math.max(0,from-2),frames=to-start;
  bytes+=frames*8;
  if(frames<=0||bytes>budget)return null;
  const key=JSON.stringify([sharedKey,t.id,start,to,t.output,t.fx,t.deskEq,t.sends,t.pan,t.orbitDepth,t.orbitWidth,t.clips.map(c=>[clipId(c),c.at,sourceTime(c),clipTime(c)])]);
  entries.push({track:t,key,start,frames});
 }
 return {total,width,rate:RATE,shared,entries,topology:JSON.stringify(entries.map(t=>t.key))};
}

export async function renderTrackEntry(entry,shared,rate,createRouter,sourceTime,clipTime){
 const {track,start,frames}=entry,ctx=new OfflineAudioContext(2,frames,rate);await prepareStockDynamics(ctx,[...shared,track]);const router=createRouter(ctx,ctx.destination);
 router.rebuild([...shared,track]);
 for(const t of shared)router.node(t).output.gain.value=10**(t.level/20);
 const input=router.node(track).input,startTime=start/rate;
 for(const c of track.clips){
  const voice=ctx.createBufferSource();voice.buffer=c.buffer;
  voice.connect(input);voice.start(Math.max(0,c.at-startTime),sourceTime(c),clipTime(c));
 }
 const audio=await ctx.startRendering();
 return [audio.getChannelData(0),audio.getChannelData(1)];
}

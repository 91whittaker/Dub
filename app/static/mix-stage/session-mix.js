import {createRouter,fxParams,prepareStockDynamics,resolveStripOutputs,trackSoloPlan,resolveStripSends} from './routing.js?v=dec30-batch1528-r1';

export const MAX_MIX_BYTES=128*1024**2;
const gain=db=>10**(db/20);
const amount=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
function insertTail(slot){
 if(!slot?.on)return 0;
 const q=fxParams(slot.type,slot);
 if(slot.type==='delay')return amount(q.value,30,1000,250)/1000;
 if(slot.type==='reverb')return q.mix>0?amount(q.decay,.3,8,2.4)+amount(q.predelay,0,200,12)/1000:0;
 if(slot.type==='dubdelay'&&q.wetLevel>0){
  const feedback=amount(q.feedback,0,85,42)/100,wet=q.wetLevel/100;
  // Include the first echo and conservative repeats down to −72 dBFS
  // for a unit impulse, not a fixed "eight echoes" estimate.
  const repeats=feedback>0?Math.max(1,1+Math.ceil(Math.log(.00025/wet)/Math.log(feedback))):1;
  return amount(q.time,30,1500,375)/1000*repeats;
 }
 return 0;
}
const chainTail=strip=>strip?.fx?.reduce((sum,effect)=>sum+insertTail(effect),0)??0;
const duration=c=>c.length??c.buffer.duration;
export function sessionMixBounds(strips){
 const tracks=strips.filter(s=>s.kind==='track'),routes=new Map(strips.map(s=>[s.id,s])),outputs=resolveStripOutputs(routes),sends=resolveStripSends(routes),audible=trackSoloPlan(strips,outputs);
 const main=chainTail(routes.get('main')),memo=new Map([['main',main],['none',-Infinity]]);
 const busOrAuxTail=id=>{
  if(memo.has(id))return memo.get(id);
  const d=routes.get(id);if(!d)return main;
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
  tailEnd=Math.max(tailEnd,stop+Math.min(90,trackTail(t.id)));
 }
 return {end,tailEnd:Math.max(end,tailEnd)};
}

export async function renderSessionMix(strips,rate){
 const {end,tailEnd}=sessionMixBounds(strips);
 if(!end)throw Error('Import audio before exporting a mix.');
 const frames=Math.ceil(tailEnd*rate);
 if(!Number.isSafeInteger(frames)||frames*8+44>MAX_MIX_BYTES)
  throw Error('This stereo mix would exceed 128 MiB. Use a shorter session or export the raw track-outs.');
 const context=new OfflineAudioContext(2,frames,rate);await prepareStockDynamics(context,strips);const router=createRouter(context,context.destination);
 router.rebuild(strips);const audible=trackSoloPlan(strips);
 for(const strip of strips){
  const n=router.node(strip);
  n.output.gain.cancelScheduledValues(0);
  n.output.gain.value=strip.kind==='track'?(audible.outputs.has(strip.id)?strip.gain:0):gain(strip.level);
  if(strip.kind!=='track'||!audible.sources.has(strip.id)||strip.gain<=0)continue;
  for(const clip of strip.clips??[]){
   const length=duration(clip);
   if(length<=0)continue;
   const source=context.createBufferSource();
   source.buffer=clip.buffer;source.connect(n.clipInput);
   source.start(clip.at,clip.from??0,length);
  }
 }
 return context.startRendering();
}

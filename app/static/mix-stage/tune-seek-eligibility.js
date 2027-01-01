// Editable Tune history eligibility. Native unseeded stateful ancestors
// are deliberately excluded; no static PCM continuation.
import {planMixerAlignment,insertAlgorithmicLatencySamples,fxParams,resolveStripOutputs,resolveStripSends,deskEqValues,isNeutralInsert,INSERTS} from './routing-build407.js?v=jan1-combined-tune-arm-r1';
import {clipFade} from './clip-fade.js';
const duration=c=>c.length??c.buffer.duration;
export function routedTuneTargets(strips,rate,t){
 const alignment=planMixerAlignment(strips,rate),frame=Math.round(t*rate),targets=[];
 for(const d of strips){
  let inputSamples=alignment.byStrip.get(d.id)?.inputSamples??0;
  let channels=d.kind==='track'&&(d.format==='mono'||d.format==='midi'||((!d.format||d.format==='auto')&&d.clips?.length&&d.clips.every(c=>c.buffer?.numberOfChannels===1)))?1:2;
  for(const [slot,s] of (d.fx??[]).entries()){
   if(s.type==='dubpitch'&&s.on&&fxParams(s.type,s).amount>0)targets.push({id:d.id,slot,channels,inputSamples,captureAt:frame+inputSamples});
   // Router upgrades mono chain to stereo on nonneutral reverb.
   if(s.type==='reverb'&&s.on&&fxParams(s.type,s).mix>0)channels=2;
   inputSamples+=insertAlgorithmicLatencySamples(rate,s);
  }
 }
 return {targets,alignment,frame};
}
// A seed-only live path can remain fully editable if all ancestors have
// reconstructible state: exact Tune snapshots, static matrices/gains, and
// PDC paths initialized at their aligned input sample. Native stateful filters,
// compressors, delays and reverbs require the static PCM continuation path.
export function seedOnlyTuneTargets(strips,rate,t){
 const all=routedTuneTargets(strips,rate,t),outputs=resolveStripOutputs(strips),sends=resolveStripSends(strips,outputs),byId=new Map(strips.map(d=>[d.id,d]));
 const inputs=new Map(strips.map(d=>[d.id,[]]));
 for(const [id,out] of outputs)if(inputs.has(out))inputs.get(out).push(id);
 for(const [id,list] of sends)for(const send of list)if(send&&inputs.has(send.target))inputs.get(send.target).push(id);
 const frameAligned=x=>Math.abs(x*rate-Math.round(x*rate))<1e-6;
 const prefixSafe=(id,endSlot,seen=new Set())=>{
  const key=JSON.stringify([id,endSlot]);if(seen.has(key))return false;seen=new Set(seen);seen.add(key);
  const d=byId.get(id);if(!d||deskEqValues(d.deskEq).some(Boolean))return false;
  for(const clip of d.clips??[]){
   if(clip.buffer?.midiNotesOnly)continue;
   // Native resampler state across arbitrary source offsets is not guaranteed.
   if(clip.buffer?.sampleRate!==rate||![clip.at,clip.from??0,duration(clip)].every(frameAligned))return false;
   const f=clipFade(clip);if(f&&![f.start,f.end,f.in,f.out].every(frameAligned))return false;
  }
  for(const s of (d.fx??[]).slice(0,endSlot)){
   if(s.type==='multiband')return false; // even bypass has an actual filter.
   if(!s.on||!Object.hasOwn(INSERTS,s.type))continue;
   const p=fxParams(s.type,s);
   if(s.type==='dubpitch'||s.type==='trim'||s.type==='widener'||isNeutralInsert(s.type,p))continue;
   return false;
  }
  return (inputs.get(id)??[]).every(up=>prefixSafe(up,byId.get(up)?.fx?.length??0,seen));
 };
 return all.targets.filter(row=>prefixSafe(row.id,row.slot));
}

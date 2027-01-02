import {EQ_HISTORY_TYPES,eqHistoryStripSupported} from './native-eq-history-profile.js?v=1';
// Exact editable Tune history graph: supported custom upstream sample DSP
// can transfer state; native stateful/partition-phase ancestors excluded.
import {planMixerAlignment,insertAlgorithmicLatencySamples,fxParams,resolveStripOutputs,resolveStripSends,deskEqValues,isNeutralInsert,INSERTS,trackSoloPlan} from './routing-build407.js?v=jan1-tune-feature-r1';
import {frameFadeBytes,MAX_FRAME_FADE_BYTES,MAX_FRAME_FADE_CONTEXT_BYTES} from './sample-fade.js?v=jan1-deferred-dispose-r1';
import {clipFade} from './clip-fade.js';
const duration=c=>c.length??c.buffer.duration;
const CUSTOM=new Set(['dubpitch','dubcomp','comp','gate','limiter','proDeEsser','proSaturation']);
const rowKey=(id,slot)=>JSON.stringify([id,slot]);
function stateful(s,p,d){return s.type==='multiband'||s.on&&(CUSTOM.has(s.type)||eqHistoryStripSupported(d)&&EQ_HISTORY_TYPES.has(s.type))&&!isNeutralInsert(s.type,p)&&(s.type!=='proSaturation'||p.mix>0);}
// A graph revision has a stable set of potential audio sources, independent
// of the requested playhead/checkpoint. Empty plugin strips do not need
// historical reconstruction unless fed by another audible source.
function historyGraph(strips){
 const outputs=resolveStripOutputs(strips),sends=resolveStripSends(strips,outputs),byId=new Map(strips.map(d=>[d.id,d]));
 const solo=trackSoloPlan(strips,outputs);
 const inputs=new Map(strips.map(d=>[d.id,new Set()])),children=new Map(strips.map(d=>[d.id,new Set()]));
 const outputActive=d=>d.kind==='track'?solo.outputs.has(d.id)&&(Number.isFinite(d.gain)?d.gain:1)>0:!d.mute;
 const edge=(id,to)=>{if(inputs.has(to)&&outputActive(byId.get(id))){inputs.get(to).add(id);children.get(id).add(to);}};
 for(const [id,out] of outputs)edge(id,out);
 for(const [id,list] of sends)for(const send of list)if(send)edge(id,send.target);
 const sources=strips.filter(d=>d.kind==='track'&&solo.sources.has(d.id)&&outputActive(d)&&(d.clips??[]).some(c=>c.buffer&&!c.buffer.midiNotesOnly&&duration(c)>0)).map(d=>d.id);
 const walk=(seeds,edges)=>{const seen=new Set(seeds),queue=[...seen];for(let i=0;i<queue.length;i++)for(const id of edges.get(queue[i])??[])if(!seen.has(id)){seen.add(id);queue.push(id);}return seen;};
 const signal=walk(sources,children),audible=walk(strips.filter(d=>d.kind==='main'&&!d.mute).map(d=>d.id),inputs);
 const relevant=new Set([...signal].filter(id=>audible.has(id)));
 return {outputs,sends,byId,solo,inputs,children,relevant};
}
export function routedTuneTargets(strips,rate,t,graph=historyGraph(strips)){
 const alignment=planMixerAlignment(strips,rate),frame=Math.round(t*rate),targets=[],stateRows=[];
 for(const d of strips){
  let inputSamples=alignment.byStrip.get(d.id)?.inputSamples??0;
  let channels=d.kind==='track'&&(d.format==='mono'||d.format==='midi'||((!d.format||d.format==='auto')&&d.clips?.length&&d.clips.every(c=>c.buffer?.numberOfChannels===1)))?1:2;
  for(const [slot,s] of (d.fx??[]).entries()){
   const p=fxParams(s.type,s);
   if(graph.relevant.has(d.id)&&stateful(s,p,d)){
    const row={id:d.id,slot,type:s.type,channels,inputSamples,captureAt:frame+inputSamples};stateRows.push(row);
    if(s.type==='dubpitch')targets.push(row);
   }
   if(s.type==='reverb'&&s.on&&p.mix>0)channels=2;
   inputSamples+=insertAlgorithmicLatencySamples(rate,s);
  }
 }
 return {targets,stateRows,alignment,frame};
}
// Every restored node needs all of its incoming history, including co-parents
// unrelated to the original Tune. A safe local Tune can still be restored when
// the complete audible graph has native history, but never claim output parity.
export function tuneSeekDependencyPlan(strips,rate,t){
 const graph=historyGraph(strips),all=routedTuneTargets(strips,rate,t,graph);
 if(!all.targets.length)return {rows:[],eligibleTuneTargets:[],issues:[],fullOutput:false};
 const {byId,solo,inputs,children,relevant}=graph;
 const issues=[],required=new Set(),eligibleTuneTargets=[],memo=new Map();
 const issue=(id,slot,reason)=>({id,slot,reason});
 const merge=(into,from)=>{for(const key of from)into.add(key);};
 const frameAligned=x=>Number.isFinite(x)&&Math.abs(x*rate-Math.round(x*rate))<1e-6;
 const fadeBytes=strips.reduce((sum,d)=>sum+(d.clips??[]).reduce((n,c)=>{const bytes=frameFadeBytes(c,rate);return n+(bytes<=MAX_FRAME_FADE_BYTES?bytes:0);},0),0);
 if(strips.some(d=>d.kind==='aux'&&d.solo))return {rows:[],eligibleTuneTargets,issues:[issue(null,null,'Aux monitor history')],fullOutput:false};
 if(fadeBytes>MAX_FRAME_FADE_CONTEXT_BYTES)return {rows:[],eligibleTuneTargets,issues:[issue(null,null,'Frame fade memory limit')],fullOutput:false};
 // Prefix results carry exact row keys and explicit blockers. Recurse through
 // every active co-parent using its whole chain, not merely the Tune's ancestors.
 function prefix(id,endSlot,seen=new Set()){
  const key=rowKey(id,endSlot);
  if(seen.has(key))return {rows:new Set(),issues:[issue(id,null,'Routing cycle')]};
  if(memo.has(key))return memo.get(key);
  seen=new Set(seen);seen.add(key);
  const d=byId.get(id),found=new Set(),blocked=[];
  if(!d)return {rows:found,issues:[issue(id,null,'Missing strip')]};
  if(!relevant.has(id))return {rows:found,issues:blocked};
  if(deskEqValues(d.deskEq).some(Boolean))blocked.push(issue(id,null,'Desk EQ native history'));
  for(const clip of d.clips??[]){
   if(clip.buffer?.midiNotesOnly||d.kind!=='track'||!solo.sources.has(id))continue;
   if(clip.buffer?.sampleRate!==rate||![clip.at,clip.from??0,duration(clip)].every(frameAligned)){blocked.push(issue(id,null,'Nonintegral or resampled source'));break;}
   const f=clipFade(clip);
   if(f&&(![f.start,f.end,f.in,f.out].every(frameAligned)||frameFadeBytes(clip,rate)>MAX_FRAME_FADE_BYTES)){blocked.push(issue(id,null,'Unseedable source fade'));break;}
  }
  for(const [slot,s] of (d.fx??[]).slice(0,endSlot).entries()){
   if(s.type==='multiband'){found.add(rowKey(id,slot));continue;}
   if(!s.on||!Object.hasOwn(INSERTS,s.type))continue;
   const p=fxParams(s.type,s);
   if(stateful(s,p,d)){found.add(rowKey(id,slot));continue;}
   if(s.type==='trim'||s.type==='widener'||isNeutralInsert(s.type,p)||s.type==='proSaturation'&&p.mix===0)continue;
   blocked.push(issue(id,slot,s.type+' native history'));
  }
  for(const up of inputs.get(id)??[]){
   const ancestor=prefix(up,byId.get(up)?.fx?.length??0,seen);
   merge(found,ancestor.rows);blocked.push(...ancestor.issues);
  }
  const result={rows:found,issues:blocked};memo.set(key,result);return result;
 }
 for(const target of all.targets){
  const own=prefix(target.id,target.slot);
  if(own.issues.length){issues.push(...own.issues);continue;}
  eligibleTuneTargets.push(target);required.add(rowKey(target.id,target.slot));merge(required,own.rows);
 }
 // Do not restore unrelated custom graph rows with no eligible Tune.
 if(!eligibleTuneTargets.length)return {rows:[],eligibleTuneTargets,issues,fullOutput:false};
 const downstream=new Map();
 for(const target of eligibleTuneTargets){
  downstream.set(target.id,Math.min(downstream.get(target.id)??Infinity,target.slot+1));
  const visited=new Set(),queue=[...(children.get(target.id)??[])];
  for(let i=0;i<queue.length;i++){
   const id=queue[i];if(visited.has(id))continue;visited.add(id);
   downstream.set(id,0);queue.push(...(children.get(id)??[]));
  }
 }
 // Seed a downstream custom processor only if the complete prefix and all
 // active co-parent branches are reconstructible. Native blockers stay local.
 for(const row of all.stateRows){
  if(!downstream.has(row.id)||row.slot<downstream.get(row.id))continue;
  const complete=prefix(row.id,row.slot);
  if(complete.issues.length){issues.push(...complete.issues);continue;}
  required.add(rowKey(row.id,row.slot));merge(required,complete.rows);
 }
 // Full output parity is a stronger claim than safe Tune prefix restoration.
 // Inspect all audible Master dependencies, including unrelated branches.
 let fullOutput=true;
 const roots=strips.filter(d=>d.kind==='main'&&!d.mute&&relevant.has(d.id));
 for(const root of roots){
  const complete=prefix(root.id,root.fx?.length??0);
  if(complete.issues.length){fullOutput=false;issues.push(...complete.issues);}
  else merge(required,complete.rows);
 }
 const unique=[...new Map(issues.map(i=>[JSON.stringify(i),i])).values()];
 if(unique.length||eligibleTuneTargets.length!==all.targets.length)fullOutput=false;
 return {rows:all.stateRows.filter(row=>required.has(rowKey(row.id,row.slot))),eligibleTuneTargets,issues:unique,fullOutput};
}
export function seedOnlyTuneTargets(strips,rate,t){return tuneSeekDependencyPlan(strips,rate,t).rows;}

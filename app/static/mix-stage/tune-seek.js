import {nativeEqHistoryProfile} from './native-eq-history-profile.js?v=1';
// One immutable graph revision and bounded exact-history cache. No PCM
// substitution and no change to playback from zero; unsupported native-state
// ancestry remains on the ordinary existing reset path.
import {seedOnlyTuneTargets,routedTuneTargets,tuneSeekDependencyPlan} from './tune-seek-eligibility.js?v=jan1-tune-relevance-r1';
import {TuneCheckpoints} from './seed-checkpoints.js?v=jan1-tune-relevance-r1';
let seq=0,current=null;
const ids=new WeakMap(),assetId=b=>{if(!ids.has(b))ids.set(b,++seq);return ids.get(b);};
function revision(strips,rate){
 return JSON.stringify([rate,nativeEqHistoryProfile(),strips.map(d=>[
  d.id,d.kind,d.format,d.gain,d.level,d.mute,d.solo,d.pan,d.orbitWidth,d.orbitDepth,d.deskEq,d.output,d.sends,d.fx,d.tempoBpm,d.tempoMeter,
  (d.clips??[]).map(c=>[c.buffer?assetId(c.buffer):null,c.at,c.from,c.length,c.gainDb,c.fade,c.midi])
 ])]);
}
function cloneStrips(strips){
 return strips.map(d=>({...d,deskEq:d.deskEq?.slice(),tempoMeter:d.tempoMeter?.slice(),
  fx:d.fx?.map(f=>({...f,params:f.params?{...f.params}:undefined})),
  sends:d.sends?.map(s=>({...s})),
  clips:d.clips?.map(c=>({...c,fade:c.fade?{...c.fade}:undefined}))
 }));
}
function allowed(strips){
 // Aux-monitor solo uses a separate live audition source plan. Until its
 // exact input history is represented, don't seed from the export solo plan.
 return !strips.some(d=>d.kind==='aux'&&d.solo);
}
export function directTuneTargets(strips,rate,t){
 if(!allowed(strips)||!(t>0))return [];
 const key=JSON.stringify([revision(strips,rate),Math.round(t*rate)]);
 return seedOnlyTuneTargets(strips,rate,t).map(row=>({...row,key}));
}
export function complexTuneHistoryCount(strips,rate,t){
 if(!(t>0))return 0;
 const count=routedTuneTargets(strips,rate,t).targets.length;
 const missing=Math.max(0,count-directTuneTargets(strips,rate,t).filter(row=>row.type==='dubpitch').length);
 if(missing)return missing;
 return count>0&&!tuneSeekDependencyPlan(strips,rate,t).fullOutput?1:0;
}
function cache(strips,rate){
 const key=revision(strips,rate);
 if(current?.key!==key){current?.checkpoints.cancel();current={key,warmedThrough:-1,checkpoints:new TuneCheckpoints(cloneStrips(strips),rate)};}
 return current;
}
export async function prepareDirectTuneSeek(strips,rate,t){
 const targets=directTuneTargets(strips,rate,t);if(!targets.length)return [];
 const state=cache(strips,rate),frame=Math.round(t*rate),rows=await state.checkpoints.seek(frame);
 if(state!==current||state.key!==revision(strips,rate))throw Error('Tune history changed. Press Play again.');
 return rows.map(row=>({...row,key:targets[0].key}));
}
export function warmTuneHistory(strips,rate,endSeconds,shouldYield=()=>false){
 if(!allowed(strips)||!(endSeconds>0)||!seedOnlyTuneTargets(strips,rate,0).length||shouldYield())return;
 const state=cache(strips,rate);
 const endFrame=Math.ceil(endSeconds*rate),limit=Math.floor(endFrame/state.checkpoints.stride)*state.checkpoints.stride;
 if(state.warmedThrough>=limit)return;
 return state.checkpoints.buildIdleThrough(endFrame,()=>shouldYield()||current!==state||state.key!==revision(strips,rate)).then(done=>{if(done&&current===state)state.warmedThrough=limit;});
}

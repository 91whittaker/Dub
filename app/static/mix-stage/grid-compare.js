// Compare-grid candidates and correction learning.
// Timing numbers only: no audio, filenames, or personal data.
import {mappedBeatAt,mappedIndexAt} from './metronome.js?v=59';

export const GRID_LEARN_KEY='dub-grid-choice-learn-v1';
export const MAX_CORRECTIONS=100;
export const GRID_LEARN_URL='/api/mix-stage/grid-learn';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const countOf=n=>Number.isFinite(n)&&n>0?Math.floor(n):0;

export function emptyLearnStore(){
 return {version:1,counts:{toAlternative:0,toAutomatic:0},bySituation:{},corrections:[]};
}

export function readLearnStore(storage){
 try{
  const raw=JSON.parse(storage?.getItem?.(GRID_LEARN_KEY)||'null');
  if(!raw||raw.version!==1||typeof raw!=='object'||Array.isArray(raw))return emptyLearnStore();
  const counts=raw.counts&&typeof raw.counts==='object'?raw.counts:{};
  const bySituation=raw.bySituation&&typeof raw.bySituation==='object'&&!Array.isArray(raw.bySituation)?raw.bySituation:{};
  const corrections=Array.isArray(raw.corrections)?raw.corrections.filter(row=>row&&typeof row==='object').slice(-MAX_CORRECTIONS):[];
  return {version:1,counts:{toAlternative:countOf(counts.toAlternative),toAutomatic:countOf(counts.toAutomatic)},bySituation,corrections};
 }catch{return emptyLearnStore();}
}

export function writeLearnStore(storage,store){
 try{storage.setItem(GRID_LEARN_KEY,JSON.stringify(store));return true;}catch{return false;}
}

export function situationKey(offer){
 const meter=typeof offer?.meterValue==='string'&&offer.meterValue?offer.meterValue:'4/4';
 return meter+'|'+(offer?.downbeat?'downbeat':'unconfirmed')+'|'+(offer?.halfBeatCorrected?'halfbeat':'pulse');
}

export function alternativeKind(offer,store){
 const stats=store?.bySituation?.[situationKey(offer)];
 const half=countOf(stats?.halfBeat),bar=countOf(stats?.barPhase);
 if(half!==bar)return half>bar?'half-beat':'bar-phase';
 if(offer?.halfBeatCorrected)return 'half-beat';
 if(!offer?.downbeat)return 'bar-phase';
 return 'half-beat';
}

export function candidateFromOffer(r,which,{sessionMeter='4/4',cursorTime=0}={}){
 if(!r||!Number.isFinite(r.bpmValue)||r.bpmValue<=0)return null;
 const meter=r.meterValue||sessionMeter,[count,unit]=String(meter).split('/').map(Number);
 if(!count||!unit)return null;
 const step=60/r.bpmValue*4/unit,whichNum=which==='cursor'?NaN:+which;
 const nearest=r.map?.length>1?r.map[1]-r.map[0]:step;
 const compareBeatIndex=r.recalled?null:r.compareBeatIndex;
 let at=r.suggested+(whichNum===.5?nearest/2:(Number.isFinite(whichNum)?whichNum*nearest:0));
 let map=r.map?.slice()??null,zero=0;
 if(which==='cursor'&&r.fullMap?.length>=2){
  map=r.fullMap;zero=clamp(Math.round(mappedIndexAt(map,cursorTime,step)),0,map.length-1);at=map[zero];
 }else if(compareBeatIndex!=null&&whichNum===.5){
  map=r.fullMap.map(v=>v+nearest/2);zero=compareBeatIndex;at=map[zero];
 }else if(Number.isInteger(whichNum)&&r.fullMap?.length>=2&&Number.isInteger(r.barBeatIndex)){
  map=r.fullMap;zero=(compareBeatIndex??r.barBeatIndex)+whichNum;at=mappedBeatAt(map,zero,step);
 }else if(map?.length>1){
  if(whichNum>0&&Number.isInteger(whichNum)&&map.length>whichNum){map=map.slice(whichNum);at=map[0];}
  else if(whichNum<0){for(let i=1;i<=-whichNum;i++)map.unshift(r.suggested-i*nearest);at=map[0];}
  else if(whichNum===.5)map=map.map(v=>v+nearest/2);
  else at=map[0];
 }
 if(!Number.isFinite(at))return null;
 return {at,map,zero,meter,bpm:r.bpmValue,count,step,kind:which===.5||which==='0.5'?'half-beat':which===0||which==='0'?'detected':'candidate'};
}

export function detectedCandidate(offer,opts){
 const grid=candidateFromOffer(offer,0,opts);
 return grid?{...grid,kind:'detected',label:offer?.recalled?'Your saved start':offer?.downbeat?'Detected grid':'Detected grid (bar 1 unconfirmed)'}:null;
}

export function alternativeCandidate(offer,store,opts){
 const kind=alternativeKind(offer,store);
 const grid=kind==='half-beat'?candidateFromOffer(offer,.5,opts):candidateFromOffer(offer,1,opts);
 if(!grid)return null;
 return {...grid,kind,label:kind==='half-beat'?'Other half-beat':'Bar 1 one beat later'};
}

export function gridsDiffer(a,b,tol=.008){
 if(!a||!b)return true;
 return Math.abs((a.at??0)-(b.at??0))>tol||Math.abs((a.bpm??0)-(b.bpm??0))>.05||a.meter!==b.meter;
}

export function learnedOption(offer,localStore,sharedStore){
 const key=situationKey(offer);
 const local=localStore?.bySituation?.[key];
 if(typeof local?.option==='string'&&local.option)return local.option;
 const shared=sharedStore?.bySituation?.[key],options=shared?.options&&typeof shared.options==='object'?shared.options:{};
 let best='0',bestCount=countOf(options['0']??shared?.toAutomatic);
 for(const [option,count] of Object.entries(options)){
  const n=countOf(count);
  if(n>bestCount){best=option;bestCount=n;}
 }
 if(best!=='0'&&bestCount>countOf(shared?.toAutomatic))return best;
 if(countOf(shared?.toAlternative)>countOf(shared?.toAutomatic))
  return offer?.halfBeatCorrected||offer?.downbeat?'0.5':'1';
 return '0';
}

export function chooseDefaultKind(offer,store,sharedStore){
 return learnedOption(offer,store,sharedStore)==='0'?'detected':'alternative';
}

export function timingSnapshot(grid){
 if(!grid)return null;
 return {
  bpm:Number.isFinite(grid.bpm)?+Number(grid.bpm).toFixed(2):null,
  meter:typeof grid.meter==='string'?grid.meter:null,
  barOne:Number.isFinite(grid.at)?+Number(grid.at).toFixed(4):null,
  beatOffset:Number.isInteger(grid.zero)?grid.zero:0,
  kind:typeof grid.kind==='string'?grid.kind:null
 };
}

export function recordGridCorrection(store,entry){
 const next=emptyLearnStore();
 next.counts={toAlternative:countOf(store?.counts?.toAlternative),toAutomatic:countOf(store?.counts?.toAutomatic)};
 next.bySituation={...(store?.bySituation&&typeof store.bySituation==='object'?store.bySituation:{})};
 next.corrections=Array.isArray(store?.corrections)?store.corrections.slice():[];
 const toward=entry?.toward==='automatic'?'automatic':'alternative';
 next.counts[toward==='automatic'?'toAutomatic':'toAlternative']++;
 const situation=typeof entry?.situation==='string'&&entry.situation?entry.situation:'unknown';
 const sit={toAlternative:0,toAutomatic:0,halfBeat:0,barPhase:0,option:'0',...(next.bySituation[situation]||{})};
 sit[toward==='automatic'?'toAutomatic':'toAlternative']=countOf(sit[toward==='automatic'?'toAutomatic':'toAlternative'])+1;
 if(entry?.corrected?.kind==='half-beat')sit.halfBeat=countOf(sit.halfBeat)+1;
 if(entry?.corrected?.kind==='bar-phase')sit.barPhase=countOf(sit.barPhase)+1;
 if(typeof entry?.option==='string'&&entry.option)sit.option=entry.option;
 else sit.option=toward==='automatic'?'0':(entry?.corrected?.kind==='bar-phase'?'1':'0.5');
 next.bySituation[situation]=sit;
 next.corrections.push({situation,rejected:timingSnapshot(entry?.rejected),corrected:timingSnapshot(entry?.corrected),toward});
 next.corrections=next.corrections.slice(-MAX_CORRECTIONS);
 return next;
}

export function shouldAutoApplyGrid({offer,originEdit,barOneEstablished,manual,gridPinned}={}){
 if(!offer?.bpmValue||!Number.isFinite(offer.suggested)||offer.origin==null)return false;
 if(gridPinned)return false;
 if(barOneEstablished&&!manual)return false;
 if(offer.originWas!==originEdit)return false;
 return true;
}

export function defaultCandidate(offer,store,opts,sharedStore){
 const option=learnedOption(offer,store,sharedStore);
 if(option==='0'){
  const detected=detectedCandidate(offer,opts);
  return detected?{...detected,appliedKind:'detected',option:'0'}:null;
 }
 const grid=candidateFromOffer(offer,option,opts);
 return grid?{...grid,kind:option==='0.5'?'half-beat':option==='1'?'bar-phase':'candidate',appliedKind:'alternative',option}:null;
}

export async function fetchSharedLearn(fetchImpl=fetch){
 try{
  const response=await fetchImpl(GRID_LEARN_URL,{headers:{Accept:'application/json'}});
  if(!response.ok)return emptyLearnStore();
  const data=await response.json();
  return data&&data.version===1?data:emptyLearnStore();
 }catch{return emptyLearnStore();}
}

export async function postSharedCorrection(entry,fetchImpl=fetch){
 try{
  const response=await fetchImpl(GRID_LEARN_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(entry)});
  if(!response.ok)return null;
  return await response.json();
 }catch{return null;}
}

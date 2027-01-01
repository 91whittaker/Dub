// Private exact-history protocol for existing state-exportable sample DSP.
// Ordinary worklet process stays on its original path unless history requested.
const BASE=16777216;
export const historyParameters=()=>[
 {name:'seekFrameLo',defaultValue:-1,minValue:-1,maxValue:BASE-1,automationRate:'k-rate'},
 {name:'seekFrameHi',defaultValue:0,minValue:0,maxValue:BASE-1,automationRate:'k-rate'}
];
function copy(value){
 if(value===null||typeof value!=='object'){if(typeof value==='function')throw Error('Invalid history state');return value;}
 if(ArrayBuffer.isView(value))return value.slice();
 if(value instanceof ArrayBuffer)return value.slice(0);
 if(Array.isArray(value))return value.map(copy);
 if(Object.getPrototypeOf(value)!==Object.prototype)throw Error('Unexpected nested DSP state');
 return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,copy(v)]));
}
function sameShape(value,template,path='',id=''){
 if(ArrayBuffer.isView(template))return value?.constructor===template.constructor&&value.length===template.length&&(!value.length||value.every(Number.isFinite));
 if(Array.isArray(template))return Array.isArray(value)&&value.length===template.length&&value.every((v,i)=>sameShape(v,template[i],path+'['+i+']',id));
 if(template&&typeof template==='object')return !!value&&Object.getPrototypeOf(value)===Object.prototype&&Object.keys(value).length===Object.keys(template).length&&Object.keys(template).every(k=>Object.hasOwn(value,k)&&sameShape(value[k],template[k],path+'.'+k,id));
 if(template===undefined)return value===undefined||Number.isFinite(value);
 if(typeof template==='number')return typeof value==='number'&&(Number.isFinite(value)||id==='stock-gate'&&path.endsWith('.last')&&value===-Infinity);
 return typeof value===typeof template;
}
export function captureCore(core,id,optional=[]){
 const state=Object.fromEntries(Object.entries(core).map(([k,v])=>[k,copy(v)]));
 for(const key of optional)if(!Object.hasOwn(state,key))state[key]=undefined;
 return {version:1,id,rate:core.rate,state};
}
export function restoreCore(core,snapshot,id,optional=[]){
 if(snapshot?.version!==1||snapshot.id!==id||snapshot.rate!==core.rate)throw Error('Incompatible custom DSP history');
 const template=Object.fromEntries(Object.entries(core));for(const key of optional)template[key]=undefined;
 if(snapshot.state?.rate!==core.rate||Object.hasOwn(template,'type')&&snapshot.state?.type!==core.type||!sameShape(snapshot.state,template,'',id))throw Error('Invalid custom DSP history layout');
 for(const [key,value] of Object.entries(snapshot.state))core[key]=copy(value);
}
export function historyBytes(value){
 if(value===null||value===undefined)return 0;
 if(ArrayBuffer.isView(value))return value.byteLength;
 if(value instanceof ArrayBuffer)return value.byteLength;
 if(typeof value==='number')return 8;
 if(typeof value==='boolean')return 4;
 if(typeof value==='string')return value.length*2;
 if(Array.isArray(value))return value.reduce((n,x)=>n+historyBytes(x),0);
 if(typeof value==='object')return Object.entries(value).reduce((n,[k,v])=>n+k.length*2+historyBytes(v),0);
 return 0;
}
export class DspHistory{
 constructor(port,options,capture,restore){
  this.port=port;this.capture=capture;this.restore=restore;this.seed=options.seed??null;
  this.frames=[...new Set(options.captureFrames??(options.captureAt==null?[]:[options.captureAt]))].sort((a,b)=>a-b);this.index=0;
  if(this.frames.some(x=>!Number.isSafeInteger(x)||x<0))throw Error('Invalid custom DSP capture frame');
  this.at=null;this.ready=false;this.failed=false;
 }
 get active(){return this.failed||this.seed!==null||this.index<this.frames.length;}
 process(ins,outs,params,run){
  const frames=outs[0]?.[0]?.length??0;
  if(!this.active)return run(ins,outs,params);
  if(this.failed){for(const group of outs)for(const lane of group)lane.fill(0);return true;}
  try{
   if(this.seed!==null&&!this.ready){this.ready=true;this.port.postMessage({type:'seed-ready',at:currentFrame});}
   if(this.seed!==null&&this.at===null){const lo=params.seekFrameLo?.[0],hi=params.seekFrameHi?.[0];if(Number.isInteger(lo)&&lo>=0&&Number.isInteger(hi)&&hi>=0){this.at=hi*BASE+lo;this.port.postMessage({type:'restore-armed',at:this.at,seenAt:currentFrame});}}
   if(this.seed!==null&&this.at!==null&&this.at<currentFrame)throw Error('Custom DSP restore frame missed');
   let cursor=0;
   const until=end=>{
    if(end<=cursor)return;
    const slicedParams=Object.fromEntries(Object.entries(params).map(([key,lane])=>[key,lane.length===1?lane:lane.subarray(cursor,end)]));
    run(ins.map(group=>group.map(x=>x.subarray(cursor,end))),outs.map(group=>group.map(x=>x.subarray(cursor,end))),slicedParams);
    cursor=end;
   };
   for(;;){
    const captureAt=this.frames[this.index]??Infinity,restoreAt=this.seed!==null&&this.at!==null?this.at:Infinity,next=Math.min(captureAt,restoreAt);
    if(next<currentFrame)throw Error('Custom DSP capture frame missed');
    if(next>=currentFrame+frames)break;
    until(next-currentFrame);
    if(restoreAt===next){this.restore(this.seed);this.seed=null;this.at=null;this.port.postMessage({type:'restored',at:next});}
    if(captureAt===next){this.port.postMessage({type:'snapshot',at:next,state:this.capture()});this.index++;}
   }
   until(frames);return true;
  }catch(error){this.failed=true;for(const group of outs)for(const lane of group)lane.fill(0);this.port.postMessage({type:'history-error',error:String(error),at:currentFrame});return true;}
 }
}
// Main-thread exact-history facade. One node, one immutable seed/capture
// generation. Duplicate readers share the same promise/result; close/error
// settles every waiter and removes listeners. Never accept stale frame acks.
export function connectHistoryPort(node,seek,onData){
 const validFrame=x=>Number.isSafeInteger(x)&&x>=0&&x<BASE**2;
 const expected=new Set(seek?.captureFrames??(seek?.captureAt==null?[]:[seek.captureAt]));
 if([...expected].some(x=>!validFrame(x)))throw Error('Invalid history capture frame');
 const hasSeed=seek?.seed!=null,records=new Map(),initialization={constructor:null,firstQuantum:null};
 let readyResolve,armedResolve,restoreResolve,failure=null,closed=false,requestedRestore=null,readySeen=false,armedSeen=false,restoredSeen=false;
 const ready=new Promise(r=>readyResolve=r),armed=new Promise(r=>armedResolve=r),restored=new Promise(r=>restoreResolve=r);
 const fail=message=>{
  if(failure)return failure;
  failure=message instanceof Error?message:Error(message);
  readyResolve(-1);armedResolve({at:-1,seenAt:-1});restoreResolve(-1);
  for(const record of records.values())if(!record.settled){record.settled=true;record.reject(failure);}
  records.clear();return failure;
 };
 const processorError=()=>fail('DSP history processor error'),messageError=()=>fail('DSP history message error');
 node.addEventListener?.('processorerror',processorError);node.port.addEventListener?.('messageerror',messageError);
 node.port.onmessage=({data})=>{
  if(closed||failure)return;
  switch(data?.type){
   case 'history-init':{
    const stage=data.stage==='constructor'?'constructor':data.stage==='first-quantum'?'firstQuantum':null;
    if(!stage||initialization[stage]||data.rate!==node.context.sampleRate||seek?.channels!=null&&data.channels!==seek.channels||!['simd','scalar-wasm','scalar-js'].includes(data.backend)){fail('Invalid/stale saturation initialization telemetry');break;}
    if(stage==='firstQuantum'&&(!validFrame(data.at)||requestedRestore!==null&&data.at>requestedRestore||expected.size&&data.at>Math.min(...expected))){fail('Saturation first quantum missed requested history frame');break;}
    initialization[stage]={...data};break;
   }
   case 'seed-ready':
    if(!hasSeed||readySeen||!validFrame(data.at)){fail('Unexpected or stale DSP seed-ready');break;}
    readySeen=true;readyResolve(data.at);break;
   case 'restore-armed':
    if(!hasSeed||!readySeen||armedSeen||requestedRestore===null||data.at!==requestedRestore||!validFrame(data.seenAt)||data.seenAt>data.at){fail('Unexpected or stale DSP restore arm');break;}
    armedSeen=true;armedResolve({at:data.at,seenAt:data.seenAt});break;
   case 'restored':
    if(!hasSeed||restoredSeen||!armedSeen||data.at!==requestedRestore){fail('Unexpected or stale DSP restore confirmation');break;}
    restoredSeen=true;restoreResolve(data.at);break;
   case 'snapshot':{
    if(!expected.has(data.at)||data.state==null){fail('Unexpected or invalid DSP snapshot');break;}
    let record=records.get(data.at);
    if(record?.settled){fail('Duplicate DSP snapshot frame');break;}
    if(!record){record={promise:Promise.resolve(data.state),settled:true};records.set(data.at,record);}
    else {record.settled=true;record.resolve(data.state);}
    break;
   }
   case 'restore-missed':fail('DSP history restore frame missed');break;
   case 'history-error':fail(data.error||'DSP history failed');break;
   default:onData?.(data);
  }
 };
 function restorePitchFrame(frame){
  if(!validFrame(frame))throw Error('Invalid DSP history restore frame');
  if(closed||failure)throw failure??Error('DSP history port closed');
  if(!hasSeed)throw fail('DSP history restore requires a seed');
  if(requestedRestore!==null){if(requestedRestore===frame)return frame;throw fail('DSP history restore already armed for another frame');}
  requestedRestore=frame;
  node.parameters.get('seekFrameHi').value=Math.floor(frame/BASE);node.parameters.get('seekFrameLo').value=frame%BASE;return frame;
 }
 function capturePitch(at=seek?.captureAt){
  if(closed||failure)return Promise.reject(failure??Error('DSP history port closed'));
  if(!validFrame(at)||!expected.has(at))return Promise.reject(Error('DSP history capture frame was not requested'));
  let record=records.get(at);if(record)return record.promise;
  record={settled:false};record.promise=new Promise((resolve,reject)=>{record.resolve=resolve;record.reject=reject;});
  // Caller still receives the exact rejection; avoid a transient unhandled
  // rejection if close/error arrives before the caller attaches its timeout.
  record.promise.catch(()=>{});records.set(at,record);return record.promise;
 }
 function closeHistoryPort(){
  if(closed)return;closed=true;fail('DSP history port closed');
  node.port.onmessage=null;
  node.removeEventListener?.('processorerror',processorError);node.port.removeEventListener?.('messageerror',messageError);
  node.port.close();
 }
 return {restorePitchFrame,restorePitch:at=>restorePitchFrame(Math.round(at*node.context.sampleRate)),seedReadyFrame:()=>ready,armedPitchFrame:()=>armed,restoredPitchFrame:()=>restored,capturePitch,closeHistoryPort,historyInitialization:()=>({...initialization})};
}

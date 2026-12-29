// Local, bounded timeline history. Nothing here is a copy of the audio.
const KEY='dub-session-recovery-log-v1',MAX_SESSIONS=12,MAX_ENTRIES=24,MAX_TRACKS=24,MAX_CLIPS=96;
const str=(v,n=100)=>String(v??'').slice(0,n);
const num=v=>Number.isFinite(v)?Math.round(v*1000)/1000:0;
const fingerprint=x=>{
 const s=JSON.stringify(x);let h=2166136261;
 for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
 return (h>>>0).toString(36);
};
export function recoveryLogSnapshot(name,rows,{bpm,meter,barOne,markers}={}){
 let remaining=MAX_CLIPS,total=0;
 const tracks=rows.slice(0,MAX_TRACKS).map(t=>{
  const all=Array.isArray(t.clips)?t.clips:[];
  const clips=all.slice(0,remaining).map(c=>({name:str(c.name),at:num(c.at),length:Math.max(0,num(c.length??c.buffer?.duration)),from:num(c.from),change:str(JSON.stringify([c.gainDb,c.fade]),140)}));
  remaining-=clips.length;
  return {id:str(t.id,32),name:str(t.name),color:/^#[0-9a-f]{6}$/i.test(t.color??'')?t.color:'#7896ad',count:all.length,clips,
   mix:fingerprint([t.gain,t.level,t.pan,t.mute,t.solo,t.output,t.sends,t.fx])};
 });
 total=rows.reduce((s,t)=>s+(t.clips?.length??0),0);
 return {name:str(name)||'Unsaved Session',bpm:num(bpm),meter:str(meter,12),barOne:num(barOne),
  markers:(markers??[]).slice(0,24).map(m=>[str(m.name,60),num(m.at)]),total,trackCount:rows.length,tracks};
}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function changes(a,b){
 if(!a)return 'Session ready';
 const out=[];
 if(a.trackCount!==b.trackCount)out.push((b.trackCount>a.trackCount?'+':'')+(b.trackCount-a.trackCount)+' tracks');
 else if(!same(a.tracks.map(t=>[t.id,t.name]),b.tracks.map(t=>[t.id,t.name])))out.push('Track order or names changed');
 if(a.total!==b.total)out.push((b.total>a.total?'+':'')+(b.total-a.total)+' clips');
 else if(!same(a.tracks.map(t=>t.clips),b.tracks.map(t=>t.clips)))out.push('Clip edits');
 if(!same(a.tracks.map(t=>t.mix),b.tracks.map(t=>t.mix)))out.push('Mix, effects or routing changed');
 if(!same([a.bpm,a.meter,a.barOne,a.markers],[b.bpm,b.meter,b.barOne,b.markers]))out.push('Grid or markers changed');
 if(!same(a.tracks.map(t=>t.color),b.tracks.map(t=>t.color)))out.push('Track colors changed');
 return out.join(' · ')||'Session settings changed';
}

export function createSessionRecoveryLog(getStorage=()=>globalThis.localStorage){
 let memory={groups:{},aliases:{}},key=null,latest=null,storageOk=true;
 try{const x=JSON.parse(getStorage().getItem(KEY));if(x?.groups&&x?.aliases)memory=x;}catch{storageOk=false;}
 const actual=id=>Object.hasOwn(memory.aliases,id??'')?memory.aliases[id]:id;
 const group=(id=key)=>Object.hasOwn(memory.groups,actual(id)??'')?memory.groups[actual(id)]:null;
 function refresh(){
  try{
   const disk=JSON.parse(getStorage().getItem(KEY));
   if(disk?.groups&&disk?.aliases){
    for(const [id,box] of Object.entries(disk.groups))if(!Object.hasOwn(memory.groups,id)||memory.groups[id].time<box.time){
     Object.defineProperty(memory.groups,id,{value:box,enumerable:true,configurable:true,writable:true});
    }
    memory.aliases={...disk.aliases,...memory.aliases};
   }
  }catch{}
 }
 function persist(){
  refresh();
  const order=Object.entries(memory.groups).sort((a,b)=>b[1].time-a[1].time);
  memory.groups=Object.fromEntries(order.slice(0,MAX_SESSIONS));
  const accepted=new Set(order.slice(0,MAX_SESSIONS).map(([id])=>id));
  const aliases=Object.entries(memory.aliases).filter(([id,root])=>accepted.has(root)).slice(-MAX_SESSIONS*4);
  memory.aliases=Object.fromEntries(aliases);
  let data=JSON.stringify(memory);
  while(data.length>650000){
   const oldest=Object.values(memory.groups).filter(box=>box.entries.length>1).sort((a,b)=>a.entries.at(-1).time-b.entries.at(-1).time)[0];
   if(!oldest)break;oldest.entries.pop();data=JSON.stringify(memory);
  }
  try{getStorage().setItem(KEY,data);storageOk=true;}catch{storageOk=false;}
 }
 return {
  select(id,snapshot=null){refresh();key=actual(str(id,80));latest=snapshot??group()?.entries[0]?.snapshot??null;},
  link(id){id=str(id,80);if(key&&id){Object.defineProperty(memory.aliases,id,{value:key,enumerable:true,configurable:true,writable:true});persist();}},
  observe(snapshot){
   if(same(latest,snapshot))return false;
   this.note('Pending',changes(latest,snapshot),snapshot);
   return true;
  },
  note(state,label,snapshot){
   if(!key||['__proto__','prototype','constructor'].includes(key)||!snapshot)return;
   let box=group();if(!box){box={time:0,entries:[]};Object.defineProperty(memory.groups,key,{value:box,enumerable:true,configurable:true,writable:true});}
   const now=Date.now(),last=box.entries[0];
   if(last?.state==='Pending'&&state==='Pending'&&now-last.time<750)box.entries.shift();
   if(last?.state===state&&last?.label===label&&same(last.snapshot,snapshot)&&now-last.time<1200)return;
   box.time=now;box.entries.unshift({time:now,state:str(state,30),label:str(label,240),snapshot});
   box.entries.length=Math.min(box.entries.length,MAX_ENTRIES);
   if(state==='Pending'||state==='Opened'||state==='Recovered')latest=snapshot;
   persist();
  },
  selectedId:()=>key,
  sessions:()=>{refresh();return Object.entries(memory.groups).sort((a,b)=>b[1].time-a[1].time).map(([id,box])=>({id,name:box.entries[0]?.snapshot.name??'Session',time:box.time}));},
  entries:(id=key)=>group(id)?.entries??[],
  persisted:()=>storageOk
 };
}

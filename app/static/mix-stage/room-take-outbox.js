// Only finalized dry captures from a joined room are placed here. Local
// browser outbox is scoped by the exact expiring room and backing ID.
const DB='dub-room-take-outbox-v1',TTL=3600000;
let dbPromise;
const db=()=>dbPromise??=(new Promise((resolve,reject)=>{
 const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('jobs',{keyPath:'id'});
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
})).catch(e=>{dbPromise=null;throw e;});
async function action(mode,fn){
 const d=await db();return new Promise((resolve,reject)=>{
  const tx=d.transaction('jobs',mode),s=tx.objectStore('jobs'),r=fn(s);
  tx.oncomplete=()=>resolve(r.result);tx.onerror=tx.onabort=()=>reject(tx.error||Error('Room outbox unavailable.'));
 });
}
export const putRoomTake=job=>action('readwrite',s=>s.put(job));
export const removeRoomTake=id=>action('readwrite',s=>s.delete(id));
export async function listRoomTakes(room,guide){
 const jobs=await action('readonly',s=>s.getAll()),now=Date.now(),valid=[];
 for(const job of jobs){
  if(now-job.created>TTL){await removeRoomTake(job.id);continue;}
  if(job.room===room&&job.guide===guide)valid.push(job);
 }
 return valid.sort((a,b)=>a.created-b.created);
}

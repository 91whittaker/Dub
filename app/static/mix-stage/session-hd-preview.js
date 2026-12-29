// Derived spectrogram cache only; never stores media or edits.
const DB='dub-session-hd-preview',STORE='renders',RASTER_VERSION=2,MAX_ROWS=12,MAX_BYTES=20*1024*1024;
let pending;
function open(){
 if(!globalThis.indexedDB)return Promise.reject(Error('No preview storage'));
 return pending??=new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Preview cache unavailable'));
 });
}
const valid=(row,stamp)=>row?.id&&row.rasterVersion===RASTER_VERSION&&Number.isFinite(row.saved)&&row.saved===stamp&&row.pixels instanceof Uint16Array&&row.rows===256&&row.columns>0&&row.columns<=3072&&row.pixels.length===row.rows*row.columns;
export async function readSessionPreview(id,stamp){
 if(!id||!Number.isFinite(stamp))return null;
 try{const db=await open();return await new Promise(resolve=>{const q=db.transaction(STORE).objectStore(STORE).get(id);q.onsuccess=()=>resolve(valid(q.result,stamp)?q.result:null);q.onerror=()=>resolve(null);});}catch{return null;}
}
export async function writeSessionPreview(row){
 row={...row,rasterVersion:RASTER_VERSION};
 if(!valid(row,row?.saved))return false;
 try{const db=await open();return await new Promise(resolve=>{
  const t=db.transaction(STORE,'readwrite'),store=t.objectStore(STORE);
  t.oncomplete=()=>resolve(true);t.onerror=t.onabort=()=>resolve(false);
  const existing=store.get(row.id);
  existing.onsuccess=()=>{if((existing.result?.saved??0)>row.saved)return;store.put({...row,bytes:row.pixels.byteLength,at:Date.now()});};
  const records=store.openCursor();const entries=[];
  records.onsuccess=()=>{const c=records.result;if(c){if(c.key!==row.id)entries.push({id:c.key,bytes:c.value.bytes,at:c.value.at});c.continue();return;}
   let bytes=row.pixels.byteLength,count=1;entries.sort((a,b)=>b.at-a.at);
   for(const item of entries){bytes+=item.bytes||0;if(++count>MAX_ROWS||bytes>MAX_BYTES)store.delete(item.id);}
  };
 });}catch{return false;}
}

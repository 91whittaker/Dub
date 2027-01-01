import {assertFiniteAudioBuffer} from './pcm-integrity.js';
import {midiNotesBuffer} from './midi-track.js?v=keith-qa1';
import {clipFade} from './clip-fade.js';
import {clipGainDb} from './clip-gain.js';
import {normalizeSessionMarkers} from './session-markers.js';
import {checkedTemplate,templateName} from './session-templates-midi-picker.js?v=jan1-combined-tune-arm-r1';
const MAGIC='DUBSESS1',HEAD=12,META_LIMIT=12*1024**2,HISTORY_LIMIT=4;
const draftHistory=row=>Array.isArray(row?.draftHistory)?row.draftHistory.filter(v=>v&&typeof v.revision==='string'&&restoredBlob(v.draftHeader)&&Array.isArray(v.draftMedia)).slice(0,HISTORY_LIMIT):[];
function priorDraft(row){if(!row?.draftHeader||!Array.isArray(row.draftMedia))return null;const {draftHistory:history,pendingImport,...revision}=row;return {...revision,revision:row.revision??crypto.randomUUID()};}
function strictWrite(conn,stores){try{return conn.transaction(stores,'readwrite',{durability:'strict'});}catch{return conn.transaction(stores,'readwrite');}}
// The current workspace pointer lives in the SAME database as its audio.
// A committed draft and its recovery pointer therefore survive together.
const RECOVERY_CURSOR='@dub-workspace-recovery-v1';
const cursorValue=id=>({version:1,id:id??null,at:Date.now()});
export async function readRecoveryCursor(){
 const conn=await db();return new Promise((resolve,reject)=>{const t=conn.transaction('media'),r=t.objectStore('media').get(RECOVERY_CURSOR);r.onsuccess=()=>resolve(r.result?.version===1?r.result:null);r.onerror=()=>reject(r.error);});
}
export async function writeRecoveryCursor(id){
 const conn=await db();return new Promise((resolve,reject)=>{const t=strictWrite(conn,['media']);t.oncomplete=resolve;t.onabort=()=>reject(t.error??Error('Recovery cursor not saved'));t.objectStore('media').put(cursorValue(id),RECOVERY_CURSOR);});
}
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
let dbPromise,draftId;
const blobSupport=new WeakMap();
const mediaIdentity=new WeakMap(),recoveredIdentity=new WeakMap(),localDraftParts=new WeakMap();
function db(){
 return dbPromise??=new Promise((resolve,reject)=>{
  let req;try{req=indexedDB.open('dub-local-projects-v1');}catch(e){reject(e);return;}
  req.onupgradeneeded=()=>{
   const d=req.result;
   if(!d.objectStoreNames.contains('projects'))d.createObjectStore('projects',{keyPath:'id'});
   if(!d.objectStoreNames.contains('media'))d.createObjectStore('media');
  };
  req.onsuccess=()=>{const d=req.result;d.onversionchange=()=>{d.close();dbPromise=null;};resolve(d);};req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Close the other Dub tab and try again.'));
 }).catch(e=>{dbPromise=null;throw e;});
}
// Some storage backends reject even small Blob values while accepting bytes.
function canStoreBlob(conn){
 if(!blobSupport.has(conn))blobSupport.set(conn,new Promise((resolve,reject)=>{
  const tx=conn.transaction('media','readwrite'),store=tx.objectStore('media'),key='probe:'+crypto.randomUUID();
  let error;
  tx.oncomplete=()=>resolve(!error);
  tx.onabort=()=>{const failure=error??tx.error;if(failure?.name==='UnknownError'||failure?.name==='DataCloneError')resolve(false);else reject(failure??Error('Storage check did not complete.'));};
  try{store.put(new Blob([new Uint8Array(1)]),key).onerror=e=>{error=e.target.error;};store.delete(key);}
  catch(e){error=e;try{tx.abort();}catch{reject(e);}}
 }));
 return blobSupport.get(conn).catch(e=>{blobSupport.delete(conn);throw e;});
}
const storeBytes=(blob,native)=>native?blob:blob.arrayBuffer();
const restoredBlob=value=>value instanceof Blob?value:value instanceof ArrayBuffer?new Blob([value]):null;
function existingMediaKeys(conn,prefix){
 return new Promise((resolve,reject)=>{
  const tx=conn.transaction('media'),request=tx.objectStore('media').getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff'));
  request.onsuccess=()=>resolve(new Set(request.result));request.onerror=()=>reject(request.error);
 });
}
export async function listLocalSessions(){
 const conn=await db();return new Promise((resolve,reject)=>{
  const r=conn.transaction('projects').objectStore('projects').getAll();
  r.onsuccess=()=>resolve(r.result.sort((a,b)=>(b.recent??b.saved)-(a.recent??a.saved)));
  r.onerror=()=>reject(r.error);
 });
}
export function sessionDetails(value={},trackCount=null){
 const str=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,100):'';
 const time=v=>Number.isFinite(v)&&v>0&&v<=8640000000000000?v:null;
 const recordedAt=time(value?.recordedAt),finishedAt=time(value?.finishedAt);
 return {artist:str(value?.artist),song:str(value?.song),recordedAt,finishedAt:recordedAt&&finishedAt>=recordedAt?finishedAt:null,trackCount:Number.isInteger(trackCount)&&trackCount>=0&&trackCount<=4096?trackCount:null};
}
export async function writeLocalSession(id,name,blob,details=null){
 const title=templateName(name);if(!title)throw Error('Enter a session name.');
 const conn=await db(),now=Date.now(),row={id:id??crypto.randomUUID(),name:title,saved:now,recent:now,bytes:blob.size,...sessionDetails(details,details?.trackCount)};
 const payload=await storeBytes(blob,await canStoreBlob(conn));
 return new Promise((resolve,reject)=>{
  const tx=strictWrite(conn,['projects','media']);
  tx.oncomplete=()=>resolve(row);tx.onabort=()=>reject(tx.error??Error('Save did not complete.'));
  tx.objectStore('projects').put(row);tx.objectStore('media').put(payload,row.id);tx.objectStore('media').put(cursorValue(row.id),RECOVERY_CURSOR);
 });
}
export async function readLocalSession(id,{recoverDraft=false,revision=null}={}){
 const conn=await db();return new Promise((resolve,reject)=>{
  const tx=conn.transaction(['projects','media'],'readonly'),store=tx.objectStore('media'),meta=tx.objectStore('projects').get(id);
  let file,parts,source,row,pending;
  meta.onsuccess=()=>{
   const root=meta.result;row=revision?(root?.revision===revision?root:draftHistory(root).find(v=>v.revision===revision)):root;
   if(row?.draft&&restoredBlob(row.draftHeader)&&Array.isArray(row.draftMedia)){
    parts=row.draftMedia.map(key=>store.get(key));
    if(!revision&&Array.isArray(row.pendingImport?.files)&&row.pendingImport.files.length<=128&&row.pendingImport.files.every(f=>typeof f.key==='string'&&f.key.startsWith(id+'/pending-')))pending=row.pendingImport.files.map(f=>store.get(f.key));
   }
   else if(row?.draft&&row.queuedZip===id+'/source')source=store.get(row.queuedZip);
   else if(row)file=store.get(id);
  };
  tx.oncomplete=()=>{
   if(row?.draft&&parts&&(recoverDraft||parts.every(r=>restoredBlob(r.result)))){
    const header=restoredBlob(row.draftHeader),media=parts.map(r=>restoredBlob(r.result));
    const blob=recoverDraft?header:new Blob([header,...media],{type:'application/octet-stream'});
    recoveredIdentity.set(blob,row.draftMedia);
    if(recoverDraft)localDraftParts.set(blob,media);
    let pendingImport=null,pendingImportMissing=false;
    if(row.pendingImport&&!revision){
     if(pending?.length&&pending.every((r,i)=>restoredBlob(r.result)?.size===row.pendingImport.files[i].size)){
      try{pendingImport={...row.pendingImport,files:pending.map((r,i)=>{const f=row.pendingImport.files[i];return new File([restoredBlob(r.result)],f.name,{type:f.type,lastModified:f.lastModified});})};}catch{pendingImportMissing=true;}
     }else pendingImportMissing=true;
    }
    resolve({row,blob,pendingImport,pendingImportMissing});
   }else if(row?.draft&&restoredBlob(source?.result)){
    const queuedZip=new File([restoredBlob(source.result)],row.queuedName??'Trackouts.zip',{type:'application/zip'});resolve({row,queuedZip});
   }else if(!row||!restoredBlob(file?.result))reject(Error('That session is missing from this browser.'));
   else resolve({row,blob:restoredBlob(file.result)});
  };
  tx.onabort=()=>reject(tx.error??Error('Could not open the saved session.'));
 });
}
export async function markRecent(row){
 const conn=await db();return new Promise((resolve,reject)=>{
  const t=strictWrite(conn,['projects','media']),store=t.objectStore('projects'),r=store.get(row.id);
  r.onsuccess=()=>{if(r.result){store.put({...r.result,recent:Date.now()});t.objectStore('media').put(cursorValue(row.id),RECOVERY_CURSOR);}};
  t.oncomplete=resolve;t.onabort=()=>reject(t.error);
 });
}
const ok=n=>typeof n==='number'&&Number.isFinite(n);
export function packSession(name,setup,tracks,timing,details=null,compressed=null){
 return sessionParts(name,setup,tracks,timing,details,compressed).blob();
}
function sessionParts(name,setup,tracks,timing,details,compressed,checkpoint=false){
 const media=[],ref=new Map(),deferred=[];
 function mediaIndex(c){
  const buffer=c.buffer;
  if(ref.has(buffer))return ref.get(buffer);
  const i=media.length,{length,numberOfChannels:channels,sampleRate:rate}=buffer;
  ref.set(buffer,i);
  const z=compressed?.get(buffer);
  if(z){
   media.push({length,channels,rate,encoded:z.encoded,bytes:z.blob.size,rawSize:z.rawSize,compression:'gzip',...(z.encoded?{filename:z.filename,mime:z.mime}:{})});deferred.push(()=>z.blob);
  }else if(!checkpoint&&!c.midi&&c.original instanceof Blob&&c.original.size){
   const original=c.original;media.push({length,channels,rate,encoded:true,bytes:original.size,filename:String(original.name||c.name).slice(0,260),mime:String(original.type).slice(0,100)});deferred.push(()=>original);
  }else{media.push({length,channels,rate});deferred.push(()=>new Blob(Array.from({length:channels},(_,ch)=>buffer.getChannelData(ch))));}
  return i;
 }
 const clips=tracks.map(t=>t.clips.map(c=>({
  name:String(c.name).slice(0,260),...(/^#[0-9a-f]{6}$/i.test(c.color??'')?{color:c.color}:{}),...(/^[A-Za-z0-9_-]{24}$/.test(c.roomTakeId??'')?{roomTakeId:c.roomTakeId}:{}),...(/^[A-Za-z0-9_-]{24}$/.test(c.roomGuideId??'')?{roomGuideId:c.roomGuideId}:{}),at:c.at,from:c.from??0,length:c.length??c.buffer.duration,
  media:c.buffer.midiNotesOnly?null:mediaIndex(c),midi:c.midi??null,...(clipGainDb(c)?{gainDb:clipGainDb(c)}:{}),...(clipFade(c)?{fade:clipFade(c)}:{})
 })));
 const metadata=JSON.stringify({version:2,name:templateName(name),setup,media,clips,timing,details:sessionDetails(details,tracks.length)}),meta=encoder.encode(metadata);
 if(meta.length>META_LIMIT)throw Error('Project metadata is too large.');
 const head=new Uint8Array(HEAD);head.set(encoder.encode(MAGIC));new DataView(head.buffer).setUint32(8,meta.length,true);
 const header=new Blob([head,meta]);return {header,metadata,media,deferred,buffers:[...ref.keys()],blob:()=>new Blob([header,...deferred.map(read=>read())],{type:'application/octet-stream'})};
}
// This persists across reloads in the same browser tab, and is local-only.
export function localDraftId(){
 if(draftId)return draftId;
 try{
  const stored=sessionStorage.getItem('dub-local-draft-id');
  if(stored&&/^draft:[0-9a-f-]{36}$/.test(stored))return draftId=stored;
  draftId='draft:'+crypto.randomUUID();sessionStorage.setItem('dub-local-draft-id',draftId);
 }catch{draftId??='draft:'+crypto.randomUUID();}
 return draftId;
}
export function adoptLocalDraftId(id){
 if(typeof id!=='string'||!/^draft:[0-9a-f-]{36}$/.test(id))throw Error('Invalid draft ID.');
 draftId=id;try{sessionStorage.setItem('dub-local-draft-id',id);}catch{}return id;
}
export function resetLocalDraftId(){
 draftId=null;try{sessionStorage.removeItem('dub-local-draft-id');}catch{}
 return localDraftId();
}
export async function stageLocalZipRecovery(id,file,details=null){
 if(typeof id!=='string'||!id.startsWith('draft:')||!(file instanceof Blob)||!file.size)throw Error('Invalid archive for draft recovery.');
 const conn=await db(),now=Date.now(),key=id+'/source',payload=await storeBytes(file,await canStoreBlob(conn));
 return new Promise((resolve,reject)=>{
  const tx=strictWrite(conn,['projects','media']),projects=tx.objectStore('projects'),media=tx.objectStore('media');let saved=null;
  tx.oncomplete=()=>resolve(saved);tx.onabort=()=>reject(tx.error??Error('Archive recovery copy was not saved.'));
  const previous=projects.get(id);
  previous.onsuccess=()=>{
   if(previous.result?.draftHeader||previous.result&&!previous.result.draft)return;
   saved={id,name:'Unsaved Session',saved:now,recent:now,bytes:file.size,...sessionDetails(details),draft:true,queuedZip:key,queuedName:String(file.name??'Trackouts.zip').slice(0,260)};
   media.put(payload,key);projects.put(saved);media.put(cursorValue(id),RECOVERY_CURSOR);
  };
 });
}
export async function writeLocalDraft(id,name,setup,tracks,timing,details=null,options=null){
 const {pendingImport=null,completeImport=false,workspaceBaseId=null}=options??{};
 if(typeof id!=='string'||!id.startsWith('draft:'))throw Error('Invalid recovery draft ID.');
 const title=templateName(name)||'Untitled session',snapshot=sessionParts(title,setup,tracks,timing,details,null,true);
 const now=Date.now(), prefix=id+'/',draftMedia=snapshot.buffers.map(buffer=>{
  let byDraft=mediaIdentity.get(buffer);
  if(!byDraft)mediaIdentity.set(buffer,byDraft=new Map());
  if(!byDraft.has(id))byDraft.set(id,prefix+'pcm-'+crypto.randomUUID());
  return byDraft.get(id);
 });
 const conn=await db(),keep=new Set(draftMedia),native=await canStoreBlob(conn);
 const header=await snapshot.header.arrayBuffer(),prepared=new Map();
 let staged=null,sourcePayloads=[];
 if(pendingImport){
  const files=pendingImport.files,total=files.reduce((n,f)=>n+f.size,0);
  if(!files.length||files.length>128||files.some(f=>!(f instanceof Blob)||!f.size)||!Number.isSafeInteger(total)||total>(native?512:128)*1024**2)throw Error('The selected files are too large for an import recovery queue.');
  const token=crypto.randomUUID();
  staged={token,targetMode:pendingImport.targetMode,targetId:pendingImport.targetId,activeId:pendingImport.activeId,dropAt:pendingImport.dropAt,files:files.map((f,i)=>({key:prefix+'pending-'+token+'-'+i,name:String(f.name??'Audio').slice(0,260),type:String(f.type??'').slice(0,100),size:f.size,lastModified:Number(f.lastModified)||0}))};
  for(const f of files)sourcePayloads.push(await storeBytes(f,native));
 }
 if(!native){
  const existing=await existingMediaKeys(conn,prefix);
  // Convert only new media, not every reusable stem on each autosave.
  for(let i=0;i<draftMedia.length;i++)if(!existing.has(draftMedia[i]))prepared.set(draftMedia[i],await snapshot.deferred[i]().arrayBuffer());
 }
 const row={id,name:title,saved:now,recent:now,revision:crypto.randomUUID(),bytes:snapshot.header.size+snapshot.media.reduce((n,d)=>n+(d.encoded?d.bytes:d.channels*d.length*4),0),
  ...sessionDetails(details,tracks.length),draft:true,draftHeader:header,draftMedia,workspaceBaseId};
 return new Promise((resolve,reject)=>{
  const tx=strictWrite(conn,['projects','media']),projects=tx.objectStore('projects'),media=tx.objectStore('media');
  tx.oncomplete=()=>resolve(row);tx.onabort=()=>reject(tx.error??Error('Draft save did not complete.'));
  const previous=projects.get(id);
  previous.onsuccess=()=>{
   if(previous.result&&!previous.result.draft){tx.abort();return;}
   if(previous.result?.queuedZip===id+'/source')media.delete(id+'/source');
   const oldPending=previous.result?.pendingImport;
   // Replay sources and decoded manifest are committed in the same transaction.
   // Never discard an unfinished queue merely because a settings autosave ran.
   if(staged){
    if(oldPending&&!completeImport){tx.abort();return;}
    row.pendingImport=staged;staged.files.forEach((f,i)=>media.put(sourcePayloads[i],f.key));
   }else if(oldPending&&!completeImport)row.pendingImport=oldPending;
   if(oldPending&&completeImport)for(const f of oldPending.files??[])if(typeof f.key==='string'&&f.key.startsWith(prefix+'pending-'))media.delete(f.key);
   const prior=priorDraft(previous.result),history=draftHistory(previous.result);
   row.draftHistory=[...(prior?[prior]:[]),...history].slice(0,HISTORY_LIMIT);
   for(const version of row.draftHistory)for(const key of version.draftMedia)keep.add(key);
   for(const key of [ ...(previous.result?.draftMedia??[]), ...history.flatMap(v=>v.draftMedia) ])
    if(typeof key==='string'&&key.startsWith(prefix)&&!keep.has(key))media.delete(key);
   draftMedia.forEach((key,i)=>{
    const existing=media.get(key);
    existing.onsuccess=()=>{
     const d=snapshot.media[i],expected=d.channels*d.length*4;
     if(restoredBlob(existing.result)?.size===expected)return;
     try{
      const payload=native?snapshot.deferred[i]():prepared.get(key);
      if(!payload)throw Error('Recovery media changed before the draft could be saved.');
      media.put(payload,key);
     }catch(e){reject(e);try{tx.abort();}catch{}}
    };
   });
   projects.put(row);media.put(cursorValue(id),RECOVERY_CURSOR);
  };
 });
}
export async function archiveLocalDraft(id){
 if(typeof id!=='string'||!id.startsWith('draft:'))return;
 const conn=await db();return new Promise((resolve,reject)=>{
  const tx=strictWrite(conn,['projects']),projects=tx.objectStore('projects'),req=projects.get(id);
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  req.onsuccess=()=>{if(req.result?.draft)projects.put({...req.result,archived:true});};
 });
}
export async function clearLocalDraft(id){
 if(typeof id!=='string'||!id.startsWith('draft:'))return;
 const conn=await db();return new Promise((resolve,reject)=>{
  const tx=conn.transaction(['projects','media'],'readwrite'),projects=tx.objectStore('projects'),media=tx.objectStore('media');
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('Draft was not removed.'));
  const old=projects.get(id);
  old.onsuccess=()=>{if(old.result?.draft===true){if(old.result.queuedZip===id+'/source')media.delete(id+'/source');for(const f of old.result.pendingImport?.files??[])if(typeof f.key==='string'&&f.key.startsWith(id+'/pending-'))media.delete(f.key);for(const key of [...(old.result.draftMedia??[]),...draftHistory(old.result).flatMap(v=>v.draftMedia)])if(typeof key==='string'&&key.startsWith(id+'/'))media.delete(key);projects.delete(id);}};
 });
}
export async function packSessionCompact(name,setup,tracks,timing,details=null,onProgress=()=>{}){
 if(typeof CompressionStream!=='function')return packSession(name,setup,tracks,timing,details);
 const visited=new Set(),packed=new WeakMap();
 for(const t of tracks)for(const c of t.clips){
  const buffer=c.buffer;if(buffer.midiNotesOnly||visited.has(buffer))continue;visited.add(buffer);
  const source=!c.midi&&c.original instanceof Blob&&c.original.size?c.original:null;
  const filename=String(source?.name||c.name).slice(0,260);
  // Browsers would spend time recompressing MP3/FLAC/AAC with little benefit.
  if(source&&!/\.(?:wav|wave|aiff?|caf)$/i.test(filename))continue;
  const raw=source??new Blob(Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch)));
  if(raw.size<16384)continue;
  onProgress(filename);
  try{
   const blob=await new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob();
   if(blob.size+128<raw.size*.99)packed.set(buffer,{blob,rawSize:raw.size,encoded:!!source,filename,mime:String(source?.type??'').slice(0,100)});
  }catch{} // If this browser cannot compress it, preserve the unchanged source.
 }
 return packSession(name,setup,tracks,timing,details,packed);
}
async function inflateSessionEntry(part,size){
 if(typeof DecompressionStream!=='function')throw Error('This browser cannot decompress the saved session.');
 const reader=part.stream().pipeThrough(new DecompressionStream('gzip')).getReader(),chunks=[];let bytes=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>size){await reader.cancel();throw Error('Compressed session entry is damaged.');}chunks.push(value);}}
 finally{reader.releaseLock();}
 if(bytes!==size)throw Error('Compressed session entry is incomplete.');
 return new Blob(chunks);
}
// A portable session can arrive with a generic MIME type from Files or a cloud
// provider. Check both the filename and the format header, not the MIME type.
export async function checkDubSessionFile(file){
 if(!/\.dub$/i.test(file?.name??''))throw Error('Open Session takes .dub files only. Use Import Audio for WAVs and other audio files.');
 if(!file.size)throw Error('This .dub file is empty. If it is in a cloud drive, download it to this device and try again.');
 if(file.size<HEAD)throw Error('This file is not a complete Dub session.');
 let head;
 try{head=await file.slice(0,HEAD).arrayBuffer();}
 catch{throw Error('Could not read this .dub file. Download it from your drive and try again.');}
 const bytes=new Uint8Array(head),magic=encoder.encode(MAGIC);
 if(head.byteLength!==HEAD||magic.some((v,i)=>bytes[i]!==v))throw Error('This file is not a Dub session. Renaming an audio file to .dub does not convert it.');
 const size=new DataView(head).getUint32(8,true);
 if(!size||size>META_LIMIT||HEAD+size>file.size)throw Error('This file is not a complete Dub session.');
}
async function sessionMetadata(file){
 const fail=()=>{throw Error('That file is not a valid Dub session.');};
 if(file.size<HEAD)fail();
 const head=await file.slice(0,HEAD).arrayBuffer();
 if(decoder.decode(head.slice(0,8))!==MAGIC)fail();
 const size=new DataView(head).getUint32(8,true);
 if(!size||size>META_LIMIT||HEAD+size>file.size)fail();
 const m=JSON.parse(decoder.decode(await file.slice(HEAD,HEAD+size).arrayBuffer()));
 if(![1,2].includes(m?.version)||!Array.isArray(m.media)||!Array.isArray(m.clips))fail();
 return {m,size};
}
export async function sessionCatalogEntry(id){
 const {row,blob}=await readLocalSession(id);if(!blob)return sessionDetails(row,row?.trackCount);const {m}=await sessionMetadata(blob);
 return sessionDetails(m.details,m.setup?.tracks?.length);
}
export async function unpackSession(file,{decode=null,metadataOnly=false,progress=null,providedMedia=null}={}){
 const fail=()=>{throw Error('That file is not a valid Dub session.');};
 const {m,size}=await sessionMetadata(file);
 const storedParts=localDraftParts.get(file),headerOnly=!!(storedParts||providedMedia);
 const setup=checkedTemplate(m.setup,{maxTracks:Infinity});
 if(m.clips.length!==setup.tracks.length)fail();
 let end=HEAD+size;
 const mediaBytes=m.media.map(d=>{
  if(!d||!Number.isInteger(d.length)||d.length<1||!Number.isInteger(d.channels)||d.channels<1||d.channels>8||!ok(d.rate)||d.rate<8000||d.rate>192000)fail();
  const raw=d.length*d.channels*4,packed=m.version===2&&d.compression==='gzip';
  if(!Number.isSafeInteger(raw)||packed&&(!Number.isSafeInteger(d.rawSize)||d.rawSize<=0||(!d.encoded&&d.rawSize!==raw)))fail();
  const bytes=m.version===2&&(d.encoded||packed)?d.bytes:raw;if(!Number.isSafeInteger(bytes)||bytes<=0||!headerOnly&&end+bytes>file.size)fail();
  end+=bytes;return bytes;
 });
 if(headerOnly?file.size!==HEAD+size||(providedMedia??storedParts).length!==m.media.length:end!==file.size)fail();

 for(const [i,list] of m.clips.entries()){
  if(!Array.isArray(list))fail();
  for(const c of list){
   const d=c.media===null?null:m.media[c.media];
   if(c.media!==null&&(!Number.isInteger(c.media)||!d)||c.media===null&&!c.midi||typeof c.name!=='string'||![c.from,c.at,c.length].every(ok)||c.at<0||c.at>86400||c.from<0||c.length<=0||c.from+c.length>(d?d.length/d.rate:c.midi.duration)+.00001)fail();
   if(!!c.midi!==(setup.tracks[i].format==='midi'))fail();
   if(c.midi&&(!ok(c.midi.duration)||c.midi.duration<=0||!Number.isSafeInteger(Math.ceil(c.midi.duration*24000))||!Array.isArray(c.midi.events)||!c.midi.events.length||c.midi.events.length>60000||c.midi.events.some((e,j)=>![e.note,e.velocity,e.start,e.end].every(ok)||e.note<0||e.note>127||e.velocity<0||e.velocity>127||e.start<0||e.end<=e.start||e.end>c.midi.duration+.00001||(j&&e.start<c.midi.events[j-1].start))))fail();
  }
 }
 if(metadataOnly)return {name:templateName(m.name)||'Imported Session',details:sessionDetails(m.details,setup.tracks.length)};
 const buffers=[],originals=[],issues=[],frameDrift=new Set();let p=HEAD+size;
 for(const [i,d] of m.media.entries()){
  progress?.(i+1,m.media.length);
  const {length,channels,rate}=d;
  if(providedMedia){
   const entry=providedMedia[i],buffer=entry?.buffer;
   if(d.encoded||d.compression||!buffer||buffer.length!==length||buffer.numberOfChannels!==channels||buffer.sampleRate!==rate||typeof buffer.getChannelData!=='function')fail();
   buffers.push(buffer);originals.push(entry.original??null);continue;
  }
  const bytes=mediaBytes[i],part=storedParts?storedParts[i]:file.slice(p,p+bytes);
  p+=bytes;
  try{
   if(!part||part.size!==bytes)throw Error('Stored audio is missing or incomplete.');
   const payload=m.version===2&&d.compression==='gzip'?await inflateSessionEntry(part,d.rawSize):part;
   if(m.version===2&&d.encoded){
    if(typeof decode!=='function'||typeof d.filename!=='string'||!d.filename)fail();
    const original=new File([payload],d.filename.slice(0,260),{type:String(d.mime??'').slice(0,100)});
    const decoded=await decode(original,{rate});
    if(decoded.numberOfChannels!==channels||decoded.sampleRate!==rate)fail();
    if(decoded.length!==length){
     // Decode padding can differ across browser versions. Accept only a small
     // discrepancy on our own stored data, never synthesize missing samples.
     if(!storedParts||Math.abs(decoded.length-length)>Math.min(4096,Math.ceil(rate*.06)))fail();
     frameDrift.add(i);
    }
    buffers.push(decoded);originals.push(original);
   }else{
    const buffer=new AudioBuffer({length,numberOfChannels:channels,sampleRate:rate});
    for(let c=0;c<channels;c++){
     const ch=await payload.slice(c*length*4,(c+1)*length*4).arrayBuffer();
     if(ch.byteLength!==length*4)throw Error('Stored audio channel is incomplete.');
     buffer.copyToChannel(new Float32Array(ch),c);
    }
    buffers.push(assertFiniteAudioBuffer(buffer,'Stored session audio'));originals.push(null);
   }
  }catch(error){
   if(!storedParts)throw error;
   buffers.push(null);originals.push(null);
   issues.push({media:i,reason:error?.message||'This stored audio could not be read.'});
  }
 }
 const stored=recoveredIdentity.get(file);
 if(stored)buffers.forEach((buffer,i)=>{
  const key=stored[i];
  // Reuse only canonical PCM checkpoint parts with the same encoding. Legacy
  // compressed originals must get a fresh PCM key when saved again.
  if(buffer&&!m.media[i].encoded&&typeof key==='string'&&key.slice(key.lastIndexOf('/')+1).startsWith('pcm-'))mediaIdentity.set(buffer,new Map([[key.slice(0,key.lastIndexOf('/')),key]]));
 });
 let skipped=0,adjusted=0;const missingClips=[];
 const clips=m.clips.map((list,index)=>list.flatMap(c=>{
  const skip=()=>{skipped++;if(missingClips.length<8)missingClips.push(setup.tracks[index].name+': '+c.name.slice(0,100));return [];};
  const buffer=c.media===null?midiNotesBuffer(c.midi):buffers[c.media];
  if(!buffer)return skip();
  let length=c.length;
  if(frameDrift.has(c.media)){
   const available=buffer.duration-c.from;
   if(available<=0)return skip();
   if(length>available){length=available;adjusted++;}
  }
  return [{name:c.name.slice(0,260),...(/^#[0-9a-f]{6}$/i.test(c.color??'')?{color:c.color}:{}),...(/^[A-Za-z0-9_-]{24}$/.test(c.roomTakeId??'')?{roomTakeId:c.roomTakeId}:{}),...(/^[A-Za-z0-9_-]{24}$/.test(c.roomGuideId??'')?{roomGuideId:c.roomGuideId}:{}),at:c.at,from:c.from,length,buffer,gainDb:clipGainDb(c),...(clipFade(c)?{fade:clipFade(c)}:{}),...(originals[c.media]?{original:originals[c.media]}:{}),...(c.midi?{midi:c.midi}:{})}];
 }));
 if(storedParts&&skipped&&!clips.some(list=>list.length))throw Error('This recovery copy has no readable clips. The saved data was left untouched.');
 const t=m.timing??{},loopMark=n=>ok(n)&&n>=0&&n<=86400?n:null,loopStart=loopMark(t.loopStart),loopEnd=loopMark(t.loopEnd),beatMap=Array.isArray(t.beatMap)&&t.beatMap.length>=2&&t.beatMap.length<=32000&&t.beatMap.every((n,i)=>ok(n)&&Math.abs(n)<86400&&(!i||n>t.beatMap[i-1]))?t.beatMap:null;
 return {name:templateName(m.name)||'Imported Session',setup,details:sessionDetails(m.details,setup.tracks.length),clips,mediaBuffers:buffers,mediaOriginals:originals,
  recovery:storedParts&&(issues.length||frameDrift.size||skipped)?{issues,skipped,adjusted,decoderChanges:frameDrift.size,missingClips}:null,timing:{
  loopStart,loopEnd,loopEnabled:t.loopEnabled===true&&loopStart!==null&&loopEnd!==null&&loopEnd-loopStart>=.125-1e-9,
  timelineLayout:Array.isArray(t.timelineLayout)?t.timelineLayout.slice(0,139).filter(id=>typeof id==='string'&&/^(?:main|aux-[1-5]|bus-[1-5]|[1-9]\d{0,3})$/.test(id)):[],
  markers:normalizeSessionMarkers(t.markers),markerColorSerial:Number.isSafeInteger(t.markerColorSerial)&&t.markerColorSerial>=0&&t.markerColorSerial<1e7?t.markerColorSerial:0,
  beatMap,beatMapZero:Number.isInteger(t.beatMapZero)&&Math.abs(t.beatMapZero)<32000?t.beatMapZero:0,
  instrumentalImportUsed:typeof t.instrumentalImportUsed==='boolean'?t.instrumentalImportUsed:null,
  barOneEstablished:typeof t.barOneEstablished==='boolean'?t.barOneEstablished:null,
  gridOrigin:ok(t.gridOrigin)?t.gridOrigin:0,gridPinned:t.gridPinned===true,gridPinAt:ok(t.gridPinAt)?t.gridPinAt:null,
  followBeat:t.followBeat!==false,userMeterSet:t.userMeterSet===true,userTempoSet:typeof t.userTempoSet==='boolean'?t.userTempoSet:null,snap:t.snap!==false,
  editCursor:ok(t.editCursor)?t.editCursor:null,offset:ok(t.offset)?t.offset:0,
  zoom:ok(t.zoom)?t.zoom:92,fitView:t.fitView===true
 }};
}

// Small same-tab edit journal; audio itself always comes from a previously
// committed, validated manifest. Never place PCM in synchronous Web Storage.
export function makeLocalEditCheckpoint(name,setup,tracks,timing,details,baseIndices){
 const snapshot=sessionParts(name,setup,tracks,timing,details,null,true),indices=snapshot.buffers.map(b=>baseIndices?.get(b));
 if(indices.some(i=>!Number.isSafeInteger(i)||i<0)||snapshot.metadata.length>512*1024)return null;
 return {metadata:snapshot.metadata,indices};
}
export async function restoreLocalEditCheckpoint(checkpoint,base){
 if(typeof checkpoint?.metadata!=='string'||checkpoint.metadata.length>512*1024||!Array.isArray(checkpoint.indices)||checkpoint.indices.length>4096)throw Error('Invalid local edit checkpoint.');
 const media=checkpoint.indices.map(i=>{
  if(!Number.isSafeInteger(i)||i<0||!base?.mediaBuffers?.[i])throw Error('Checkpoint audio is not available.');
  return {buffer:base.mediaBuffers[i],original:base.mediaOriginals?.[i]};
 });
 const meta=encoder.encode(checkpoint.metadata),head=new Uint8Array(HEAD);head.set(encoder.encode(MAGIC));new DataView(head.buffer).setUint32(8,meta.length,true);
 return unpackSession(new Blob([head,meta]),{providedMedia:media});
}

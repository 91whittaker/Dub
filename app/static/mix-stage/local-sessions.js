import {checkedTemplate,templateName} from './session-templates.js?v=9';
const MAGIC='DUBSESS1',HEAD=12,META_LIMIT=12*1024**2;
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
let dbPromise;
function db(){
 return dbPromise??=new Promise((resolve,reject)=>{
  let req;try{req=indexedDB.open('dub-local-projects-v1',1);}catch(e){reject(e);return;}
  req.onupgradeneeded=()=>{req.result.createObjectStore('projects',{keyPath:'id'});req.result.createObjectStore('media');};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Close the other Dub tab and try again.'));
 }).catch(e=>{dbPromise=null;throw e;});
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
 return new Promise((resolve,reject)=>{
  const tx=conn.transaction(['projects','media'],'readwrite');
  tx.oncomplete=()=>resolve(row);tx.onabort=()=>reject(tx.error??Error('Save did not complete.'));
  tx.objectStore('projects').put(row);tx.objectStore('media').put(blob,row.id);
 });
}
export async function readLocalSession(id){
 const conn=await db();return new Promise((resolve,reject)=>{
  const tx=conn.transaction(['projects','media'],'readonly'),meta=tx.objectStore('projects').get(id),file=tx.objectStore('media').get(id);
  tx.oncomplete=()=>{if(!meta.result||!(file.result instanceof Blob))reject(Error('That session is missing from this browser.'));else resolve({row:meta.result,blob:file.result});};
  tx.onabort=()=>reject(tx.error??Error('Could not open the saved session.'));
 });
}
export async function markRecent(row){
 const conn=await db();return new Promise((resolve,reject)=>{
  const t=conn.transaction('projects','readwrite'),store=t.objectStore('projects'),r=store.get(row.id);
  r.onsuccess=()=>{if(r.result)store.put({...r.result,recent:Date.now()});};
  t.oncomplete=resolve;t.onabort=()=>reject(t.error);
 });
}
const ok=n=>typeof n==='number'&&Number.isFinite(n);
export function packSession(name,setup,tracks,timing,details=null,compressed=null){
 const parts=[],media=[],ref=new Map();
 function mediaIndex(c){
  const buffer=c.buffer;
  if(ref.has(buffer))return ref.get(buffer);
  const i=media.length,{length,numberOfChannels:channels,sampleRate:rate}=buffer;
  ref.set(buffer,i);
  const z=compressed?.get(buffer);
  if(z){
   media.push({length,channels,rate,encoded:z.encoded,bytes:z.blob.size,rawSize:z.rawSize,compression:'gzip',...(z.encoded?{filename:z.filename,mime:z.mime}:{})});parts.push(z.blob);
  }else if(!c.midi&&c.original instanceof Blob&&c.original.size){
   const original=c.original;media.push({length,channels,rate,encoded:true,bytes:original.size,filename:String(original.name||c.name).slice(0,260),mime:String(original.type).slice(0,100)});parts.push(original);
  }else{media.push({length,channels,rate});for(let ch=0;ch<channels;ch++)parts.push(buffer.getChannelData(ch));}
  return i;
 }
 const clips=tracks.map(t=>t.clips.map(c=>({
  name:String(c.name).slice(0,260),at:c.at,from:c.from??0,length:c.length??c.buffer.duration,
  media:mediaIndex(c),midi:c.midi??null
 })));
 const meta=encoder.encode(JSON.stringify({version:2,name:templateName(name),setup,media,clips,timing,details:sessionDetails(details,tracks.length)}));
 if(meta.length>META_LIMIT)throw Error('Project metadata is too large.');
 const head=new Uint8Array(HEAD);head.set(encoder.encode(MAGIC));new DataView(head.buffer).setUint32(8,meta.length,true);
 return new Blob([head,meta,...parts],{type:'application/octet-stream'});
}
export async function packSessionCompact(name,setup,tracks,timing,details=null,onProgress=()=>{}){
 if(typeof CompressionStream!=='function')return packSession(name,setup,tracks,timing,details);
 const visited=new Set(),packed=new WeakMap();
 for(const t of tracks)for(const c of t.clips){
  const buffer=c.buffer;if(visited.has(buffer))continue;visited.add(buffer);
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
 const {blob}=await readLocalSession(id),{m}=await sessionMetadata(blob);
 return sessionDetails(m.details,m.setup?.tracks?.length);
}
export async function unpackSession(file,{decode=null,metadataOnly=false}={}){
 const fail=()=>{throw Error('That file is not a valid Dub session.');};
 const {m,size}=await sessionMetadata(file);
 const setup=checkedTemplate(m.setup,{maxTracks:Infinity});
 if(m.clips.length!==setup.tracks.length)fail();
 let end=HEAD+size;
 for(const d of m.media){
  if(!Number.isInteger(d.length)||d.length<1||!Number.isInteger(d.channels)||d.channels<1||d.channels>8||!ok(d.rate)||d.rate<8000||d.rate>192000)fail();
  const raw=d.length*d.channels*4,packed=m.version===2&&d.compression==='gzip';
  if(packed&&(!Number.isSafeInteger(d.rawSize)||d.rawSize<=0||(!d.encoded&&d.rawSize!==raw)))fail();
  const bytes=m.version===2&&(d.encoded||packed)?d.bytes:raw;if(!Number.isSafeInteger(bytes)||bytes<=0||end+bytes>file.size)fail();
  end+=bytes;
 }
 if(end!==file.size)fail();

 for(const [i,list] of m.clips.entries()){
  if(!Array.isArray(list))fail();
  for(const c of list){
   const d=m.media[c.media];
   if(!Number.isInteger(c.media)||!d||typeof c.name!=='string'||![c.from,c.at,c.length].every(ok)||c.at<0||c.at>86400||c.from<0||c.length<=0||c.from+c.length>d.length/d.rate+.00001)fail();
   if(!!c.midi!==(setup.tracks[i].format==='midi'))fail();
   if(c.midi&&(!Array.isArray(c.midi.events)||c.midi.events.length>60000||c.midi.events.some((e,j)=>![e.note,e.velocity,e.start,e.end].every(ok)||e.note<0||e.note>127||e.velocity<0||e.velocity>127||e.start<0||e.end<=e.start||(j&&e.start<c.midi.events[j-1].start))))fail();
  }
 }
 if(metadataOnly)return {name:templateName(m.name)||'Imported Session',details:sessionDetails(m.details,setup.tracks.length)};
 const buffers=[],originals=[];let p=HEAD+size;
 for(const d of m.media){
  const {length,channels,rate}=d;
  let inflated=null;
  if(m.version===2&&d.compression==='gzip'){inflated=await inflateSessionEntry(file.slice(p,p+d.bytes),d.rawSize);p+=d.bytes;}
  if(m.version===2&&d.encoded){
   if(typeof decode!=='function'||typeof d.filename!=='string'||!d.filename)fail();
   const original=new File([inflated??file.slice(p,p+d.bytes)],d.filename.slice(0,260),{type:String(d.mime??'').slice(0,100)});if(!inflated)p+=d.bytes;
   const decoded=await decode(original);
   if(decoded.length!==length||decoded.numberOfChannels!==channels||decoded.sampleRate!==rate)fail();
   buffers.push(decoded);originals.push(original);
  }else{
   const buffer=new AudioBuffer({length,numberOfChannels:channels,sampleRate:rate});
   for(let c=0;c<channels;c++){
    const b=inflated?inflated.slice(c*length*4,(c+1)*length*4):file.slice(p,p+length*4);
    buffer.copyToChannel(new Float32Array(await b.arrayBuffer()),c);if(!inflated)p+=length*4;
   }
   buffers.push(buffer);originals.push(null);
  }
 }
 const t=m.timing??{},beatMap=Array.isArray(t.beatMap)&&t.beatMap.length>=2&&t.beatMap.length<=32000&&t.beatMap.every((n,i)=>ok(n)&&Math.abs(n)<86400&&(!i||n>t.beatMap[i-1]))?t.beatMap:null;
 return {name:templateName(m.name)||'Imported Session',setup,details:sessionDetails(m.details,setup.tracks.length),clips:m.clips.map(list=>list.map(c=>({
  name:c.name.slice(0,260),at:c.at,from:c.from,length:c.length,buffer:buffers[c.media],...(originals[c.media]?{original:originals[c.media]}:{}),...(c.midi?{midi:c.midi}:{})
 }))),timing:{
  beatMap,beatMapZero:Number.isInteger(t.beatMapZero)&&Math.abs(t.beatMapZero)<32000?t.beatMapZero:0,
  instrumentalImportUsed:typeof t.instrumentalImportUsed==='boolean'?t.instrumentalImportUsed:null,
  barOneEstablished:typeof t.barOneEstablished==='boolean'?t.barOneEstablished:null,
  gridOrigin:ok(t.gridOrigin)?t.gridOrigin:0,gridPinned:t.gridPinned===true,gridPinAt:ok(t.gridPinAt)?t.gridPinAt:null,
  followBeat:t.followBeat!==false,userMeterSet:t.userMeterSet===true,snap:t.snap!==false,
  editCursor:ok(t.editCursor)?t.editCursor:null,offset:ok(t.offset)?t.offset:0,
  zoom:ok(t.zoom)?t.zoom:92,fitView:t.fitView===true
 }};
}

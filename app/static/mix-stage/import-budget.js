const MiB=1024*1024;
export const IMPORT_RATE=48000, IMPORT_FILE_PCM=128*MiB, IMPORT_SESSION_PCM=1024*MiB, IMPORT_SOURCE_BYTES=200*MiB;
const tag=(d,p)=>String.fromCharCode(d.getUint8(p),d.getUint8(p+1),d.getUint8(p+2),d.getUint8(p+3));
const read=async(f,p,n)=>new DataView(await f.slice(p,p+n).arrayBuffer());
const damaged=()=>Error('damaged or incomplete audio header; export a new PCM WAV');
const validShape=(frames,rate,channels)=>Number.isSafeInteger(frames)&&frames>0&&Number.isInteger(rate)&&rate>=8000&&rate<=384000&&Number.isInteger(channels)&&channels>=1&&channels<=8;
export function bufferBytes(b){return b.length*b.numberOfChannels*4}
export function assertImportBudget(incoming,retained){
 if(!Number.isSafeInteger(incoming)||incoming<=0)throw Error('no decoded audio samples');
 if(incoming>IMPORT_FILE_PCM)throw Error('this file would use '+importMiB(incoming)+' of decoded audio, above the 128 MiB per-file safety budget; split or trim it before importing');
 if(retained+incoming>IMPORT_SESSION_PCM)throw Error('decoded audio needs '+importMiB(incoming)+'; '+importMiB(Math.max(0,IMPORT_SESSION_PCM-retained),false)+' remains in the 1 GiB session safety budget');
}
export function importMiB(bytes,roundUp=true){
 return (roundUp?Math.ceil(bytes/MiB):Math.floor(bytes/MiB))+' MiB';
}
export function assertImportSourceBytes(bytes){
 if(Number.isFinite(bytes)&&bytes>IMPORT_SOURCE_BYTES)throw Error('this file is '+importMiB(bytes)+' on disk, above the 200 MiB single-read safety budget; split or trim it before importing');
}
// A queue projection, not a reservation or an upload. Deferred items may
// change what fits; always run the live budget check before each decode.
export function planImportQueue(items,retained){
 let known=0,scheduled=retained,fit=0,deferred=0;
 const rows=items.map(item=>{
  if(item.error)return {name:item.name,state:'blocked',reason:item.error};
  if(!Number.isSafeInteger(item.estimated)||item.estimated<=0){
   deferred++;return {name:item.name,state:'deferred'};
  }
  known+=item.estimated;
  try{assertImportBudget(item.estimated,scheduled);}
  catch(e){return {name:item.name,state:'blocked',estimated:item.estimated,reason:e.message};}
  scheduled+=item.estimated;fit++;
  return {name:item.name,state:'fits',estimated:item.estimated};
 });
 return {retained,known,fit,deferred,blocked:rows.length-fit-deferred,rows};
}
export function peakImportEstimate(info){
 if(!validShape(info.frames,info.rate,info.channels))throw damaged();
 return (Math.ceil(info.frames*IMPORT_RATE/info.rate)+1)*info.channels*4;
}
async function chunked(f,h,kind){
 const little=kind==='wave',form=tag(h,8),end=8+h.getUint32(4,little);
 if(end>f.size||end<12)throw damaged();
 let info=null,payload=null,visited=0;
 for(let p=12;p+8<=end&&visited++<64;){
  const header=await read(f,p,8),name=tag(header,0),n=header.getUint32(4,little),start=p+8,stop=start+n;
  if(stop>end)throw damaged();
  if(name===(little?'fmt ':'COMM')){
   const minimum=little?16:form==='AIFC'?22:18;
   if(info||n<minimum)throw damaged();
   const d=await read(f,start,Math.min(40,n));
   if(little){
    let codec=d.getUint16(0,true);
    if(codec===65534&&n>=40&&d.getUint16(16,true)>=22){
     const tail=[0,0,16,0,128,0,0,170,0,56,155,113];
     if(tail.every((v,i)=>d.getUint8(28+i)===v))codec=d.getUint32(24,true);
    }
    const channels=d.getUint16(2,true),rate=d.getUint32(4,true),align=d.getUint16(12,true),bits=d.getUint16(14,true);
    if(!((codec===1&&[8,16,24,32].includes(bits))||(codec===3&&[32,64].includes(bits))))return {channels};
    if(align!==channels*bits/8)throw damaged();
    info={kind,channels,rate,align,bits};
   }else{
    const channels=d.getUint16(0),frames=d.getUint32(2),bits=d.getUint16(6),exp=d.getUint16(8);
    const hi=d.getUint32(10),lo=d.getUint32(14),rate=(hi+lo/4294967296)*2**(exp-16383-31);
    const codec=form==='AIFC'?tag(d,18):'NONE';
    if(!['NONE','twos','sowt'].includes(codec)||![8,16,24,32].includes(bits))return {channels};
    if(exp&0x8000||!(hi&0x80000000))throw damaged();
    info={kind,channels,rate,bits,frames,align:channels*bits/8,little:codec==='sowt'};
   }
  }else if(name===(little?'data':'SSND')){
   if(payload||!little&&n<8)throw damaged();
   const skip=little?0:8+(await read(f,start,8)).getUint32(0);
   if(start+skip>stop)throw damaged();
   payload={start:start+skip,bytes:n-skip};
  }
  if(info&&payload){
   if(little){
    if(!info.align||payload.bytes%info.align)throw damaged();
    info.frames=payload.bytes/info.align;
   }else if(info.frames*info.align>payload.bytes)throw damaged();
   if(!validShape(info.frames,info.rate,info.channels))throw damaged();
   return {...info,start:payload.start,dataBytes:info.frames*info.align};
  }
  p=stop+(n&1);
 }
 throw damaged();
}
export async function inspectImportHeader(f){
 const d=await read(f,0,Math.min(96,f.size));
 if(d.byteLength<12)return {};
 const a=tag(d,0),b=tag(d,8);
 if(a==='RIFF'&&b==='WAVE')return chunked(f,d,'wave');
 if(a==='FORM'&&(b==='AIFF'||b==='AIFC'))return chunked(f,d,'aiff');
 if(a==='fLaC'){
  if(d.byteLength<42||(d.getUint8(4)&127)!==0||d.getUint8(5)!==0||d.getUint16(6)!==34)throw damaged();
  const hi=d.getUint32(18),rate=hi>>>12,channels=((hi>>>9)&7)+1,frames=(hi&15)*2**32+d.getUint32(22);
  if(!frames&&rate>=8000&&rate<=384000)return {channels};
  if(!validShape(frames,rate,channels))throw damaged();
  return {kind:'flac',frames,rate,channels};
 }
 if(a==='OggS'&&d.byteLength>27){
  const start=27+d.getUint8(26);
  if(start+16<=d.byteLength){
   if(tag(d,start)==='Opus'&&tag(d,start+4)==='Head')return {channels:d.getUint8(start+9)};
   if(d.getUint8(start)===1&&tag(d,start+1)==='vorb'&&d.getUint16(start+5)===0x6973)return {channels:d.getUint8(start+11)};
  }
 }
 return {};
}
export async function aiffForDecode(file,h){
 const {frames,channels,align,bits,rate,little,start,dataBytes}=h,unit=bits/8;
 const x=new Uint8Array(await file.slice(start,start+dataBytes).arrayBuffer());
 if(x.length!==dataBytes||dataBytes!==frames*align)throw damaged();
 if(unit===1)for(let i=0;i<x.length;i++)x[i]^=128;
 else if(!little)for(let i=0;i<x.length;i+=unit)for(let a=i,b=i+unit-1;a<b;a++,b--){const v=x[a];x[a]=x[b];x[b]=v;}
 const head=new Uint8Array(44),d=new DataView(head.buffer),put=(p,s)=>{for(let i=0;i<s.length;i++)head[p+i]=s.charCodeAt(i)};
 put(0,'RIFF');d.setUint32(4,36+x.length+(x.length&1),true);put(8,'WAVE');put(12,'fmt ');d.setUint32(16,16,true);
 d.setUint16(20,1,true);d.setUint16(22,channels,true);d.setUint32(24,rate,true);d.setUint32(28,rate*align,true);
 d.setUint16(32,align,true);d.setUint16(34,bits,true);put(36,'data');d.setUint32(40,x.length,true);
 return new Blob([head,x,...(x.length&1?[new Uint8Array(1)]:[])]).arrayBuffer();
}
export function localMediaDuration(file){
 return new Promise((resolve,reject)=>{
  const probe=document.createElement('audio'),url=URL.createObjectURL(file);
  const clean=()=>{clearTimeout(timer);probe.onloadedmetadata=probe.onerror=null;probe.removeAttribute('src');probe.load();URL.revokeObjectURL(url)};
  const fail=()=>{clean();reject(Error('could not verify decoded size from this file; export a PCM WAV or FLAC first'))};
  const timer=setTimeout(fail,5000);
  probe.preload='metadata';probe.muted=true;
  probe.onerror=fail;probe.onloadedmetadata=()=>{
   const d=probe.duration;
   if(!Number.isFinite(d)||d<=0){fail();return}
   clean();resolve(d);
  };
  probe.src=url;
 });
}

// Some browser decoders scale positive 16-bit samples differently (one
// quantization step). Calibrate all 16-bit codes once in a tiny local WAV,
// then reuse that decoder's exact conversion (at most a 256 KiB table).
const native16Tables=new WeakMap();
function nativePcm16Table(context,header){
 if(!native16Tables.has(context))native16Tables.set(context,(async()=>{
  const frames=65536,probe=new ArrayBuffer(44+frames*2),d=new DataView(probe);
  new Uint8Array(probe,0,44).set(new Uint8Array(header.buffer));
  d.setUint32(4,probe.byteLength-8,true);d.setUint16(22,1,true);
  d.setUint32(28,IMPORT_RATE*2,true);d.setUint16(32,2,true);
  d.setUint32(40,frames*2,true);
  for(let i=0;i<frames;i++)d.setInt16(44+2*i,i-32768,true);
  const decoded=await context.decodeAudioData(probe);
  if(decoded.length!==frames||decoded.numberOfChannels!==1||decoded.sampleRate!==IMPORT_RATE)return false;
  const samples=decoded.getChannelData(0);
  for(let i=0;i<frames;i++)if(samples[i]!==i/32768-1)return samples;
  return null;
 })().catch(()=>false));
 return native16Tables.get(context);
}

// This exact-rate fast path needs no resampler and no encoded file copy.
// Keep other WAV layouts and codecs on the browser decoder; do not infer
// valid-bit width or channel layout from WAVE_FORMAT_EXTENSIBLE.
export async function decodeBoundedPcmWav(file,h,context){
 const {kind,rate,channels,bits,frames,align,start,dataBytes}=h;
 if(kind!=='wave'||rate!==IMPORT_RATE||context.sampleRate!==rate||
    (channels!==1&&channels!==2)||![16,24,32].includes(bits)||
    !validShape(frames,rate,channels)||start!==44||
    align!==channels*bits/8||dataBytes!==frames*align)return null;
 const head=await read(file,0,44);
 if(head.byteLength!==44||tag(head,0)!=='RIFF'||tag(head,8)!=='WAVE'||
    tag(head,12)!=='fmt '||head.getUint32(16,true)!==16||head.getUint16(20,true)!==1||
    head.getUint32(28,true)!==rate*align||tag(head,36)!=='data'||
    head.getUint32(40,true)!==dataBytes||
    head.getUint32(4,true)!==36+dataBytes+(dataBytes&1)||
    file.size!==start+dataBytes+(dataBytes&1))return null;
 const native16=bits===16?await nativePcm16Table(context,head):null;
 if(native16===false)return null;
 const buffer=context.createBuffer(channels,frames,rate);
 const planes=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));
 const unit=bits/8,scale=2**(1-bits),chunkFrames=Math.floor(262144/align);
 for(let first=0;first<frames;first+=chunkFrames){
  const count=Math.min(chunkFrames,frames-first),offset=start+first*align;
  const view=await read(file,offset,count*align);
  if(view.byteLength!==count*align)throw damaged();
  const bytes=new Uint8Array(view.buffer);
  let p=0;
  for(let i=first,end=first+count;i<end;i++){
   for(let c=0;c<channels;c++,p+=unit){
    const sample=unit===2?view.getInt16(p,true):unit===4?view.getInt32(p,true):
     (bytes[p]|bytes[p+1]<<8|bytes[p+2]<<16)<<8>>8;
    planes[c][i]=native16?native16[sample+32768]:sample*scale;
   }
  }
 }
 return buffer;
}

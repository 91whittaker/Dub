// Inspect ZIP entries locally. Only selected audio is expanded, at import time.
const MiB=1024*1024, MAX_ZIP=1024*MiB, MAX_STEM=200*MiB, MAX_AUDIO=1024*MiB;
const mime={wav:'audio/wav',wave:'audio/wav',flac:'audio/flac',m4a:'audio/mp4',mp3:'audio/mpeg',aif:'audio/aiff',aiff:'audio/aiff',aac:'audio/aac',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',caf:'audio/x-caf',wma:'audio/x-ms-wma'};
const textDecoder=new TextDecoder();
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n});
const bad=()=>Error('ZIP is incomplete or damaged');
const read=async (blob,start,end)=>new DataView(await blob.slice(start,end).arrayBuffer());
export const isStemZip=f=>/\.zip$/i.test(f.name)||/^(application\/zip|application\/x-zip-compressed)$/i.test(f.type);
export async function zipAudioEntries(file){
 if(file.size<22)throw bad();
 if(file.size>MAX_ZIP)throw Error('ZIP file exceeds 1 GiB; split it into smaller archives');
 const begin=Math.max(0,file.size-65557),tail=await read(file,begin,file.size);
 let e=tail.byteLength-22;
 for(;e>=0;e--)if(tail.getUint32(e,true)===0x06054b50&&e+22+tail.getUint16(e+20,true)===tail.byteLength)break;
 if(e<0)throw bad();
 const count=tail.getUint16(e+10,true),size=tail.getUint32(e+12,true),start=tail.getUint32(e+16,true);
 if(tail.getUint16(e+4,true)||tail.getUint16(e+6,true)||tail.getUint16(e+8,true)!==count||count===65535||size===4294967295||start===4294967295)throw Error('Split and ZIP64 archives aren’t supported');
 if(size>32*MiB)throw Error('ZIP directory exceeds 32 MiB');
 if(start+size!==begin+e)throw bad();
 const dir=await read(file,start,start+size);let p=0,total=0,ignored=0;
 const entries=[];for(let i=0;i<count;i++){
  if(p+46>dir.byteLength||dir.getUint32(p,true)!==0x02014b50)throw bad();
  const flags=dir.getUint16(p+8,true),method=dir.getUint16(p+10,true),crc=dir.getUint32(p+16,true),packed=dir.getUint32(p+20,true),bytes=dir.getUint32(p+24,true);
  const n=dir.getUint16(p+28,true),next=p+46+n+dir.getUint16(p+30,true)+dir.getUint16(p+32,true),offset=dir.getUint32(p+42,true);
  if(!n||next>dir.byteLength||dir.getUint16(p+34,true))throw bad();
  const path=textDecoder.decode(new Uint8Array(dir.buffer,p+46,n)).replaceAll('\\','/'),mode=dir.getUint32(p+38,true)>>>16;
  p=next;
  const parts=path.split('/'),name=parts.at(-1),ext=name.split('.').at(-1).toLowerCase();
  if(!name||!name.includes('.')||!Object.hasOwn(mime,ext)||parts.some(x=>!x||x==='..'||x.startsWith('.')||x==='__MACOSX')||(mode&0xf000)===0xa000||(mode&0xf000)===0x4000||name.includes('\0')){ignored++;continue;}
  if(flags&1||![0,8].includes(method))throw Error('Encrypted or unsupported compression for '+name);
  if(!bytes||bytes>MAX_STEM||packed>MAX_ZIP||offset+30>start)throw Error('Invalid size for '+name);
  if(method===0&&packed!==bytes)throw bad();
  total+=bytes;
  if(total>MAX_AUDIO)throw Error('ZIP audio expands past the 1 GiB limit (at least '+Math.ceil(total/MiB)+' MiB across '+(entries.length+1)+' audio files)');
  entries.push({name,type:mime[ext],read:async()=>{
   const local=await read(file,offset,offset+30);
   if(local.getUint32(0,true)!==0x04034b50||local.getUint16(8,true)!==method||local.getUint16(6,true)&1)throw bad();
   const from=offset+30+local.getUint16(26,true)+local.getUint16(28,true);
   if(from+packed>start)throw bad();
   let stream=file.slice(from,from+packed).stream();
   if(method===8){
    try{stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));}
    catch{throw Error('This browser cannot expand compressed ZIP audio; use a current Safari/Chrome or a stored ZIP');}
   }
   const reader=stream.getReader(),parts=[];let length=0,checksum=-1;
   try{
    while(true){
     const {done,value}=await reader.read();if(done)break;
     length+=value.byteLength;if(length>bytes){await reader.cancel();throw bad();}
     for(const byte of value)checksum=(checksum>>>8)^crcTable[(checksum^byte)&255];
     parts.push(value);
    }
   }finally{reader.releaseLock();}
   if(length!==bytes||(~checksum>>>0)!==crc)throw bad();
   return new File(parts,name,{type:mime[ext]});
  }});
 }
 if(p!==size)throw bad();
 return {entries,ignored};
}

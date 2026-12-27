const MiB=1024*1024;
export const IMPORT_RATE=48000, IMPORT_FILE_PCM=128*MiB, IMPORT_SESSION_PCM=1024*MiB;
const tag=(d,p)=>String.fromCharCode(d.getUint8(p),d.getUint8(p+1),d.getUint8(p+2),d.getUint8(p+3));
const read=async(f,p,n)=>new DataView(await f.slice(p,p+n).arrayBuffer());
const damaged=()=>Error('damaged or incomplete audio header; export a new PCM WAV');
const validShape=(frames,rate,channels)=>Number.isSafeInteger(frames)&&frames>0&&Number.isInteger(rate)&&rate>=8000&&rate<=384000&&Number.isInteger(channels)&&channels>=1&&channels<=8;
export function bufferBytes(b){return b.length*b.numberOfChannels*4}
export function assertImportBudget(incoming,retained){
 if(!Number.isSafeInteger(incoming)||incoming<=0)throw Error('no decoded audio samples');
 if(incoming>IMPORT_FILE_PCM)throw Error('decoded audio exceeds 128 MiB per file; trim the file or import a shorter portion');
 if(retained+incoming>IMPORT_SESSION_PCM)throw Error('this import needs '+Math.ceil(incoming/MiB)+' MiB of decoded audio; '+Math.max(0,Math.floor((IMPORT_SESSION_PCM-retained)/MiB))+' MiB remains in the 1 GiB session budget');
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

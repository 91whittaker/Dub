// Private pilot: transmit the local AudioBuffer's original finite float32 samples.
// No gain, clipping, PCM quantization or resampling at either endpoint.
export const ROOM_MEDIA_LIMIT=64*1024*1024;
const CHUNK_FRAMES=16384;
export function roomFloatWav(channels,rate){
 const k=channels.length,n=channels[0]?.length,bytes=n*k*4;
 if(![1,2].includes(k)||!Number.isInteger(rate)||rate<8000||rate>96000||!n||channels.some(c=>c.length!==n)||44+bytes>ROOM_MEDIA_LIMIT)
  throw Error('Room clips must be mono/stereo WAV up to 64 MiB (original rate 8–96 kHz).');
 const header=new ArrayBuffer(44),v=new DataView(header),tag=(p,s)=>Array.from(s,(x,i)=>v.setUint8(p+i,x.charCodeAt(0)));
 tag(0,'RIFF');v.setUint32(4,36+bytes,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,3,true);v.setUint16(22,k,true);v.setUint32(24,rate,true);v.setUint32(28,rate*k*4,true);
 v.setUint16(32,k*4,true);v.setUint16(34,32,true);tag(36,'data');v.setUint32(40,bytes,true);
 const parts=[header];
 for(let start=0;start<n;start+=CHUNK_FRAMES){
  const end=Math.min(n,start+CHUNK_FRAMES),block=new ArrayBuffer((end-start)*k*4),d=new DataView(block);
  let p=0;for(let i=start;i<end;i++)for(const c of channels){
   const sample=c[i];if(!Number.isFinite(sample))throw Error('Recording contains an invalid audio sample.');
   d.setFloat32(p,sample,true);p+=4;
  }parts.push(block);
 }
 return new Blob(parts,{type:'audio/wav'});
}
export async function decodeRoomWav(blob,assertBudget=()=>{}){
 if(!(blob instanceof Blob)||blob.size<=44||blob.size>ROOM_MEDIA_LIMIT)throw Error('Invalid room WAV size.');
 const v=new DataView(await blob.slice(0,44).arrayBuffer());
 const tag=(p,s)=>Array.from(s).every((c,i)=>v.getUint8(p+i)===c.charCodeAt(0));
 const fmt=v.getUint16(20,true),k=v.getUint16(22,true),rate=v.getUint32(24,true),bits=v.getUint16(34,true),
  bytes=v.getUint32(40,true),align=k*bits/8,n=bytes/align;
 if(!tag(0,'RIFF')||!tag(8,'WAVE')||!tag(12,'fmt ')||!tag(36,'data')||v.getUint32(16,true)!==16||
  v.getUint32(4,true)!==blob.size-8||bytes!==blob.size-44||![1,2].includes(k)||rate<8000||rate>96000||
  !(fmt===3&&bits===32||fmt===1&&[16,24].includes(bits))||v.getUint16(32,true)!==align||v.getUint32(28,true)!==rate*align||
  !Number.isSafeInteger(n)||n<=0)throw Error('Room WAV is unsupported or incomplete.');
 assertBudget(n*k*4);
 const out=new AudioBuffer({length:n,numberOfChannels:k,sampleRate:rate}),channels=Array.from({length:k},(_,i)=>out.getChannelData(i));
 for(let i=0;i<n;i+=CHUNK_FRAMES){
  const end=Math.min(n,i+CHUNK_FRAMES),d=new DataView(await blob.slice(44+i*align,44+end*align).arrayBuffer());
  let p=0;for(let j=i;j<end;j++)for(const c of channels){
   let x;if(fmt===3)x=d.getFloat32(p,true);else if(bits===16)x=d.getInt16(p,true)/32768;else {
    const u=d.getUint8(p)|d.getUint8(p+1)<<8|d.getUint8(p+2)<<16;x=(u&0x800000?u-0x1000000:u)/8388608;
   }
   if(!Number.isFinite(x))throw Error('Room WAV contains an invalid audio sample.');
   c[j]=x;p+=bits/8;
  }
 }
 return out;
}

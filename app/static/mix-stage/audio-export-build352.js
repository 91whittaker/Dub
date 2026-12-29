import {clipFade,scheduleClipFade} from './clip-fade.js';
import {clipGainAmplitude} from './clip-gain.js';
import {MAX_MIX_BYTES,renderSessionMix,sessionMixBounds} from './session-mix-build352.js?v=dry-defaults2-aux-monitor2-accuracy1';

const MAX_STEM_BYTES=240e6;
const clipLength=c=>c.length??c.buffer.duration;
const stemChannels=t=>Math.min(2,Math.max(...t.clips.map(c=>c.buffer.numberOfChannels)));
const crcTable=Uint32Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);
 return n;
});

export function floatWav(buffer){
 const {length:n,numberOfChannels:k,sampleRate}=buffer,b=new Uint8Array(44+n*k*4),v=new DataView(b.buffer);
 const tag=(p,s)=>{for(let i=0;i<s.length;i++)b[p+i]=s.charCodeAt(i);};
 tag(0,'RIFF');v.setUint32(4,b.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,3,true);v.setUint16(22,k,true);v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*k*4,true);
 v.setUint16(32,k*4,true);v.setUint16(34,32,true);tag(36,'data');v.setUint32(40,n*k*4,true);
 const channels=Array.from({length:k},(_,i)=>buffer.getChannelData(i));
 let off=44;for(let f=0;f<n;f++)for(const ch of channels){v.setFloat32(off,ch[f],true);off+=4;}
 return b;
}

function zip(files){
 let size=0,center=0;const directory=[],body=[],encoder=new TextEncoder();
 for(const [filename,data] of files){
  const name=encoder.encode(filename),b=new Uint8Array(30+name.length),v=new DataView(b.buffer),
   cb=new Uint8Array(46+name.length),c=new DataView(cb.buffer);
  let crc=-1;for(const x of data)crc=(crc>>>8)^crcTable[(crc^x)&255];crc=~crc;
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);
  v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);
  v.setUint16(26,name.length,true);b.set(name,30);
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);
  c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);
  c.setUint16(28,name.length,true);c.setUint32(42,size,true);cb.set(name,46);
  body.push(b,data);directory.push(cb);size+=b.length+data.length;center+=cb.length;
 }
 const e=new Uint8Array(22),v=new DataView(e.buffer);
 v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);
 v.setUint32(12,center,true);v.setUint32(16,size,true);
 return new Blob([...body,...directory,e],{type:'application/zip'});
}

function encodeMp3(buffer,progress){
 const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i).slice());
 return new Promise((resolve,reject)=>{
  let worker,timer;
  const done=(error,value)=>{clearTimeout(timer);worker?.terminate();error?reject(Error(error)):resolve(value);};
  try{
   worker=new Worker('./mp3-worker.js');
   worker.onerror=()=>done('MP3 encoder could not load.');
   worker.onmessage=({data})=>{
    if(Number.isFinite(data.pct)){progress?.(data.pct);return;}
    if(data.blob)done(null,data.blob);else done(data.error||'MP3 encoding failed.');
   };
   timer=setTimeout(()=>done('MP3 encoding timed out. Try WAV or a shorter session.'),180000);
   worker.postMessage({channels,rate:buffer.sampleRate},channels.map(ch=>ch.buffer));
  }catch(e){done(e?.message||'MP3 encoding failed.');}
 });
}

async function makeStem(track,frames,rate,speed){
 const offline=new OfflineAudioContext(stemChannels(track),frames,rate);
 for(const clip of track.clips){
  const length=clipLength(clip);
  if(length<=0)continue;
  const src=offline.createBufferSource();src.buffer=clip.buffer;src.playbackRate.value=speed;
  const level=offline.createGain();level.gain.value=clipGainAmplitude(clip);src.connect(level);
  if(clipFade(clip)){const f=offline.createGain();level.connect(f).connect(offline.destination);scheduleClipFade(f.gain,clip,clip.at/speed,clip.from??0,length,speed);}else level.connect(offline.destination);
  src.start(clip.at/speed,clip.from??0,length);
 }
 return offline.startRendering();
}

async function changeSpeed(buffer,speed){
 if(speed===1)return buffer;
 const offline=new OfflineAudioContext(buffer.numberOfChannels,Math.ceil(buffer.length/speed),buffer.sampleRate);
 const src=offline.createBufferSource();src.buffer=buffer;src.playbackRate.value=speed;src.connect(offline.destination);src.start();
 return offline.startRendering();
}

const safeStemName=(name,fallback)=>String(name??'').normalize('NFC').trim().replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,70).trim()||fallback;
const localExportDate=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export async function exportSession(strips,{mode,format,speed,rate,sessionName},progress){
 const date=localExportDate(new Date());
 if(!['mix','stems'].includes(mode)||!['wav','mp3'].includes(format))throw Error('Choose an export type and format.');
 if(!Number.isFinite(speed)||speed<.5||speed>2)throw Error('Enter a speed between 0.50× and 2.00×.');
 // Fixed supported rate for MP3, including when the audio device runs at 96 kHz.
 if(format==='mp3')rate=48000;
 const tracks=strips.filter(t=>t.kind==='track'&&t.clips?.length);
 if(!tracks.length)throw Error('Add audio or MIDI notes before exporting.');
 const {end,tailEnd}=sessionMixBounds(strips),tag=speed===1?'':'-'+String(+speed.toFixed(3))+'x';
 const encode=async (buffer,label)=>format==='wav'?new Blob([floatWav(buffer)],{type:'audio/wav'}):
  encodeMp3(buffer,pct=>progress?.(label+' · '+pct+'%'));
 if(mode==='mix'){
  if(Math.ceil(tailEnd*rate/speed)*8+44>MAX_MIX_BYTES)
   throw Error('The exported mix would exceed 128 MiB at this speed. Try fewer or shorter clips.');
  progress?.('Rendering stereo mix with effects…');
  const mix=await changeSpeed(await renderSessionMix(strips,rate),speed);
  progress?.(format==='mp3'?'Encoding mix MP3…':'Preparing mix WAV…');
  return {name:'mix-stage-stereo-mix'+tag+'.'+format,blob:await encode(mix,'Encoding mix MP3'),count:1};
 }
 const frames=Math.ceil(end*rate/speed);
 if(!Number.isSafeInteger(frames)||frames<=0||tracks.reduce((n,t)=>n+44+stemChannels(t)*frames*4,0)>MAX_STEM_BYTES)
  throw Error('This stem export would exceed 240 MB of audio. Try fewer or shorter tracks.');
 const files=[],used=new Set();
 for(const [i,t] of tracks.entries()){
  const label='Stem '+(i+1)+' of '+tracks.length;
  progress?.('Rendering '+label.toLowerCase()+'…');
  const buffer=await makeStem(t,frames,rate,speed);
  const base=safeStemName(t.name,'Track '+(i+1));
  let candidate=base,serial=2;
  while(used.has(candidate.toLocaleLowerCase('en-US')))candidate=base+'-'+serial++;
  used.add(candidate.toLocaleLowerCase('en-US'));
  const name='DUB-'+candidate+'-'+date+'.'+format;
  files.push([name,new Uint8Array(await (await encode(buffer,label)).arrayBuffer())]);
 }
 progress?.('Packing aligned stems…');
 return {name:'DUB-'+safeStemName(sessionName,'Stems')+'-'+date+'.zip',blob:zip(files),count:files.length};
}

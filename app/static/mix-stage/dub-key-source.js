// Only bounded windows of original session PCM are copied to a local worker.
// Nothing is rendered, uploaded, recorded, or permanently changed.
const SCAN_RATE=12000,MAX_WINDOWS=12,MAX_SECONDS=2.1;
export function makeKeyScanWindows(clips){
 const list=clips.filter(c=>c.buffer?.getChannelData&&!c.buffer.midiNotesOnly&&(c.length??c.buffer.duration)>=.35)
  .slice().sort((a,b)=>a.at-b.at);
 const span=list.reduce((a,c)=>a+(c.length??c.buffer.duration),0);
 if(span<1.7)return [];
 const targets=Math.min(MAX_WINDOWS,Math.ceil(span/MAX_SECONDS)),windows=[],used=new Set();
 for(let i=0;i<targets;i++){
  const fraction=targets===1?.5:i/(targets-1);
  let t=fraction*Math.max(0,span-.001),c=list[0];
  for(const clip of list){c=clip;const length=c.length??c.buffer.duration;if(t<length)break;t-=length;}
  const duration=c.length??c.buffer.duration,length=Math.min(duration,MAX_SECONDS);
  const start=Math.max(0,Math.min(duration-length,t-length/2)),key=list.indexOf(c)+':'+Math.round(start*10);
  if(used.has(key))continue;used.add(key);
  const rate=c.buffer.sampleRate,first=Math.floor(((c.from??0)+start)*rate),step=rate/SCAN_RATE;
  const l=c.buffer.getChannelData(0),r=c.buffer.numberOfChannels>1?c.buffer.getChannelData(1):null,out=new Float32Array(Math.floor(length*SCAN_RATE));
  let monoPower=0,lPower=0,rPower=0;
  for(let k=first;k<Math.min(l.length,first+length*rate);k+=37){const a=l[k]||0,b=r?.[k]??a;monoPower+=((a+b)/2)**2;lPower+=a*a;rPower+=b*b;}
  const useMono=!r||monoPower>=.21*Math.max(lPower,rPower),channel=rPower>lPower?r:l;
  for(let n=0;n<out.length;n++){
   const a=Math.floor(first+n*step),b=Math.min(l.length,Math.max(a+1,Math.floor(first+(n+1)*step)));let y=0;
   for(let k=a;k<b;k++)y+=useMono?((l[k]||0)+(r?.[k]??l[k]??0))/2:channel[k]||0;
   out[n]=y/Math.max(1,b-a);
  }
  windows.push(out);
 }
 return windows;
}
export async function scanDubKey(clips,vocal){
 const chunks=makeKeyScanWindows(clips);
 if(!chunks.length)return {state:'unclear',reason:'Add a longer instrumental or vocal clip first'};
 return new Promise((resolve,reject)=>{
  const w=new Worker(new URL('./dub-key-scan-worker.js?v=jan1-combined-tune-arm-r1',import.meta.url),{type:'module'});
  const timer=setTimeout(()=>finish(reject,Error('Key analysis did not finish. Try a shorter take.')),10000);
  function finish(done,value){clearTimeout(timer);w.terminate();done(value);}
  w.onmessage=e=>finish(resolve,e.data);
  w.onerror=()=>finish(reject,Error('Key analysis could not start in this browser.'));
  w.postMessage({chunks,vocal},chunks.map(x=>x.buffer));
 });
}

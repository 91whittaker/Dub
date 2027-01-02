import "./listening-hd.js?v=jan1-rainbow-calibrated-r1";
export const FFT_WINDOW=globalThis.DubListeningHD.FFT_SIZE, STEM_ROWS=256, STEM_CACHE_BYTES=24*1024*1024;
const MAX_WIDTH=1536, BATCH=16;
const widthFor=buffer=>Math.round(Math.max(8,Math.min(MAX_WIDTH,buffer.duration*24)));
export function stemWindowBatch(buffer,width,start,count){
 const channels=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,ch)=>{
  const pcm=buffer.getChannelData(ch),packed=new Float32Array(count*FFT_WINDOW);
  for(let x=0;x<count;x++){
   const at=Math.round((start+x+.5)*pcm.length/width)-FFT_WINDOW/2,low=Math.max(0,at),high=Math.min(pcm.length,at+FFT_WINDOW);
   if(high>low)packed.set(pcm.subarray(low,high),x*FFT_WINDOW+low-at);
  }
  return packed;
 });
 return channels;
}
// Visually stack pre-FX peaks; the result is not a phase sum or a post-FX meter.
export function compositeStemLayers(cache,placements,length,columns){
 const pixels=new Uint16Array(columns*STEM_ROWS),known=new Uint8Array(columns).fill(1),step=length/columns;
 let ready=0;
 for(const {key,at,from,duration,gain,sourceDuration} of placements){
  const layer=cache.get(key);
  if(!(gain>0)||!(duration>0))continue;
  if(layer?.done)ready++;
  const shift=20*Math.log10(gain)*4095/-globalThis.DubListeningHD.DB_FLOOR,first=Math.max(0,Math.ceil(at/step-.5)),
   last=Math.min(columns,Math.ceil((at+duration)/step-.5)),w=layer?.width??1,raw=layer?.pixels;
  for(let x=first;x<last;x++){
   const sourceX=Math.min(w-1,Math.max(0,Math.floor((from+(x+.5)*step-at)*w/sourceDuration)));
   if(!layer||!layer.done&&sourceX>=(layer.next??0)){known[x]=0;continue;}
   let row=x,start=sourceX*STEM_ROWS;
   for(let y=0;y<STEM_ROWS;y++,row+=columns){
    const p=raw[start+y];if(!p)continue;
    const v=Math.round(p*4095/255+shift);
    if(v>pixels[row])pixels[row]=Math.min(4095,v);
   }
  }
 }
 const measured=known.reduce((sum,x)=>sum+x,0);
 return {pixels,ready,known:measured===columns?null:known,measured};
}
export function createStemLayerOverview(onFrame,onError=()=>{}){
 const keys=new WeakMap(),progress=new Map();
 let capacity=64,seq=0,desired=new Map(),activeKeys=new Set(),placements=[],length=0,columns=0;
 let worker=null,revision=0,signature='',frame=0,timer=0,busy=null,stopped=false,lastPartialFrame=-Infinity;
 function keyFor(buffer){if(!keys.has(buffer))keys.set(buffer,++seq);return keys.get(buffer);}
 function fail(){
  worker?.terminate();worker=null;busy=null;progress.clear();stopped=true;
  if(timer)clearTimeout(timer);timer=0;onError();
 }
 function connect(){
  if(worker||stopped)return;
  try{
   worker=new Worker('./master-stem-layer-worker-hd.js?v=dec30-followup-r8',{type:'module'});
   worker.onerror=fail;
   worker.onmessage=({data:m})=>{
    if(m.error){fail();return;}
    if(m.op==='done'){
     if(busy===m.key)busy=null;
     if(desired.has(m.key)){
      progress.set(m.key,m.next);
      if(activeKeys.has(m.key)&&(m.complete||performance.now()-lastPartialFrame>=500)){lastPartialFrame=performance.now();queueFrame();}
     }
     queueBuild();
    }else if(m.op==='evict')progress.delete(m.key);
    else if(m.op==='frame'&&m.revision===revision)onFrame(m);
   };
  }catch{fail();}
 }
 function queueFrame(){
  if(frame||!worker)return;
  frame=requestAnimationFrame(()=>{
   frame=0;
   if(worker)worker.postMessage({op:'frame',revision,placements,length,columns});
  });
 }
 function queueBuild(){
  if(timer||busy!==null||!worker)return;
  // Let user input and a queued composite run before starting another FFT batch.
  timer=setTimeout(()=>{
   timer=0;
   const work=[...desired].filter(([k,d])=>(progress.get(k)??0)<d.width);
   const next=work.find(([k])=>activeKeys.has(k))??work[0];
   if(!next||!worker)return;
   const [key,d]=next,start=progress.get(key)??0,count=Math.min(BATCH,d.width-start);
   try{
    const channels=stemWindowBatch(d.buffer,d.width,start,count);busy=key;
    worker.postMessage({op:'build',key,width:d.width,start,count,channels,rate:d.buffer.sampleRate},channels.map(c=>c.buffer));
   }catch{fail();}
  },0);
 }
 function set(items,span,width,isPreview=false){
  if(stopped)return;
  if(!span||!items.length){
   if(length){length=0;desired.clear();activeKeys.clear();placements=[];signature='';revision++;worker?.terminate();worker=null;progress.clear();busy=null;if(timer)clearTimeout(timer);timer=0;}
   return;
  }
  connect();if(!worker)return;
  const unique=new Map();
  for(const item of items){const {buffer}=item;if(buffer?.duration>0)unique.set(keyFor(buffer),buffer);}
  capacity=Math.max(capacity,unique.size);
  const maxForSet=Math.max(8,Math.floor(STEM_CACHE_BYTES*.86/capacity/STEM_ROWS)),
   next=new Map([...unique].map(([id,buffer])=>{const w=Math.min(maxForSet,widthFor(buffer));return [id+':'+w,{width:w,buffer}];})),
   layers=items.filter(p=>p.gain>0&&p.buffer?.duration>0).map(({buffer,at,from,duration,gain})=>({
    at,from,duration,gain,sourceDuration:buffer.duration,key:keyFor(buffer)+':'+Math.min(maxForSet,widthFor(buffer))
   }));
  const retained=[...desired.keys()],keysNow=[...next.keys()];
  if(keysNow.length!==retained.length||keysNow.some((k,i)=>k!==retained[i])){
   worker.postMessage({op:'retain',keys:keysNow});
   for(const key of progress.keys())if(!next.has(key))progress.delete(key);
  }
  desired=next;activeKeys=new Set(layers.map(d=>d.key));
  const stamp=JSON.stringify([span,width,isPreview,layers]);
  if(stamp!==signature){signature=stamp;lastPartialFrame=-Infinity;placements=layers;length=span;columns=width;revision++;queueFrame();}
  queueBuild();
 }
 return {set};
}

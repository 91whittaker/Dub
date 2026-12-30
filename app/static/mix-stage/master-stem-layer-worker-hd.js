import {FFT_WINDOW,STEM_ROWS,STEM_CACHE_BYTES,compositeStemLayers} from './master-stem-layers-hd.js?v=dec30-followup-r8';
const cache=new Map();let bytes=0,batch=null;
const peakByte=(db,floor)=>!(db>floor)?0:Math.min(255,Math.round(255*(db-floor)/-floor));
const local={onmessage:null,postMessage:result=>{batch=result;}};
// Wire the same whole-track measurement into the incremental stem worker.
globalThis.DubListeningHD.engine(peakByte,globalThis.DubListeningHD.DB_FLOOR,STEM_ROWS,local,true);
self.onmessage=({data:m})=>{
 try{
  if(m.op==='retain'){
   const keep=new Set(m.keys);
   for(const [id,layer] of cache)if(!keep.has(id)){bytes-=layer.pixels.byteLength;cache.delete(id);}
   return;
  }
  if(m.op==='build'){
   let layer=cache.get(m.key);
   if(!layer){
    const need=m.width*STEM_ROWS;
    while(bytes+need>STEM_CACHE_BYTES&&cache.size){
     const key=cache.keys().next().value;bytes-=cache.get(key).pixels.byteLength;cache.delete(key);
     self.postMessage({op:'evict',key});
    }
    layer={width:m.width,pixels:new Uint8Array(need),done:false};cache.set(m.key,layer);bytes+=need;
   }
   const valid=new Uint8Array(m.count);valid.fill(1);
   local.onmessage({data:{left:m.channels[0],right:m.channels[1]??null,valid,W:m.count,rate:m.rate,total:m.count*FFT_WINDOW/m.rate}});
   const {out}=batch;batch=null;
   for(let x=0;x<m.count;x++)for(let y=0;y<STEM_ROWS;y++){const k=y*m.count+x;layer.pixels[(m.start+x)*STEM_ROWS+y]=out[k];}
   layer.next=m.start+m.count;layer.done=layer.next===m.width;
   self.postMessage({op:'done',key:m.key,next:m.start+m.count,complete:layer.done});return;
  }
  if(m.op==='frame'){
   const {pixels,ready,known,measured}=compositeStemLayers(cache,m.placements,m.length,m.columns);
   self.postMessage({op:'frame',pixels,ready,known,measured,length:m.length,columns:m.columns,revision:m.revision},[pixels.buffer,...(known?[known.buffer]:[])]);
  }
 }catch{self.postMessage({error:true});}
};

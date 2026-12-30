import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const dir=new URL('../app/static/mix-stage/dub-viewer/',import.meta.url),rate=48000;
let result;const ctx=vm.createContext({Float32Array,Float64Array,Uint32Array,Math,Map,Array,Promise,fetch:async()=>({ok:false}),self:{postMessage(v){result=v}}});
vm.runInContext(readFileSync(new URL('scrub-spectrum-worker.js',dir),'utf8'),ctx);
const signal=Float32Array.from({length:rate*3},(_,i)=>i<rate||i>=rate*2?0:1e-4*Math.sin(2*Math.PI*15000*i/rate)+3e-5*Math.sin(2*Math.PI*58.59375*i/rate));
const offset=-20*Math.log10(.42/2);
for(const t of [.8,1.8,2.8,1.8]){
 await ctx.self.onmessage({data:{id:t,channels:[signal],rate,base:0,target:t,stereo:false,revision:1,deep:false,nativeFlat:true,previewSpan:.01}});
 assert(!result.error,result.error); const bins=result.frames.at(-1).rows[0].nativeFlat;
 const best=(lo,hi)=>{let peak=-Infinity,hz;for(let i=0;i<bins.length;i+=2)if(bins[i]>=lo&&bins[i]<=hi&&bins[i+1]>peak){hz=bins[i];peak=bins[i+1]}return {hz,db:peak+offset}};
 const bass=best(45,75),treble=best(14980,15020);
 if(t===1.8){assert(Math.abs(bass.db-20*Math.log10(3e-5))<1);assert(Math.abs(treble.db-20*Math.log10(1e-4))<1);}
 else assert(bass.db===-Infinity&&treble.db===-Infinity);
 console.log({t,bass,treble});
}

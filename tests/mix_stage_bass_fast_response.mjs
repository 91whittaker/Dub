// Actual scrub worker: verify responsiveness with 80 Hz stepped PCM,
// absolute steady calibration, and separation of unequal adjacent tones.
import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import path from 'node:path';
const dir=path.resolve('app/static/mix-stage/dub-viewer');let out;const ctx=vm.createContext({Float32Array,Float64Array,Uint32Array,Math,Map,Array,Promise,performance,atob,Uint8Array,importScripts:url=>vm.runInContext(readFileSync(path.resolve(dir,url.split('?')[0]),'utf8'),ctx),fetch:async url=>({ok:true,arrayBuffer:async()=>{const b=readFileSync(path.resolve(dir,url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}}),self:{postMessage(v){out=v}}});vm.runInContext(readFileSync(dir+'/scrub-spectrum-worker.js','utf8'),ctx);let id=0;
async function measure(src,rate,target,stereo=false){const q={id:++id,channels:stereo?src:[src],rate,base:0,totalFrames:(stereo?src[0]:src).length,target,deep:true,stereo,nativeFlat:true,revision:id,previewSpan:0};await ctx.self.onmessage({data:q});assert(!out.error,out.error);return out.frames.at(-1).rows;}
const peak=(raw,f,width=5)=>{let v=-Infinity,hz=0;for(let j=0;j<raw.length;j+=2){if(Math.abs(raw[j]-f)<=width&&raw[j+1]>v){v=raw[j+1];hz=raw[j]}}return {v,hz}};
for(const rate of [44100,48000]){
 const samples=rate*2,base=Float32Array.from({length:samples},(_,j)=>.4*Math.sin(2*Math.PI*80*j/rate));const step=Float32Array.from(base,(x,i)=>i>=rate?x:0);const [steady]=await measure(base,rate,1.5);const full=peak(steady.nativeFlat,80);const [at300]=await measure(step,rate,1.3);const reach=peak(at300.nativeFlat,80);assert(Math.abs(full.v-(20*Math.log10(.4*.42/2)))<.7,{rate,full});assert(reach.v-full.v>-2.0,{rate,full,reach});console.log({rate,response300ms:reach.v-full.v,steady:full});
 for(let i=0;i<16;i++){
  const alpha=i*Math.PI/8,src=Float32Array.from({length:samples},(_,j)=>.65*Math.sin(2*Math.PI*93*j/rate)+.17*Math.sin(2*Math.PI*100*j/rate+alpha));const [row]=await measure(src,rate,1.5);assert(row.peaks.some(p=>Math.abs(p[0]-93)<3)&&row.peaks.some(p=>Math.abs(p[0]-100)<3),{rate,alpha,peaks:row.peaks});
 }
 const [L,R]=await measure([base,Float32Array.from(base,x=>x*.5)],rate,1.5,true);assert(Math.abs(peak(L.nativeFlat,80).v-peak(R.nativeFlat,80).v-6.0206)<.02);
 console.log('resolved 93/100 unequal pair in 16 distinct phases, speaker-independent 6.02 dB difference',rate);
}

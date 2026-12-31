import {readFileSync} from 'node:fs';import vm from 'node:vm';import {performance} from 'node:perf_hooks';import assert from 'node:assert/strict';
const dir=new URL('../app/static/mix-stage/dub-viewer/',import.meta.url),load=f=>readFileSync(new URL(f,dir),'utf8');
const correction=-20*Math.log10(.42/2);
function worker(filename){let rows=[],ctx=vm.createContext({Float32Array,Float64Array,Uint32Array,Uint8Array,Math,Map,Array,Promise,performance,atob,console,self:{postMessage(d){rows.push(d)}}});ctx.importScripts=f=>vm.runInContext(load(f.split('?')[0]),ctx);vm.runInContext(load(filename),ctx);return {send:data=>ctx.self.onmessage({data}),rows};}
const at=(row,lo,hi)=>{let best={db:-Infinity,hz:0};for(let i=0;i<row.length;i+=2)if(row[i]>=lo&&row[i]<=hi&&row[i+1]>best.db)best={db:row[i+1],hz:row[i]};return best;};
const peaks=(row,lo,hi)=>{let r=[];for(let i=2;i<row.length-2;i+=2)if(row[i]>=lo&&row[i]<=hi&&row[i+1]>=row[i-1]&&row[i+1]>row[i+3])r.push({hz:row[i],db:row[i+1]+correction});return r;};
for(const rate of [44100,48000,96000]){
 const duration=2.6,pcm=Float32Array.from({length:Math.floor(rate*duration)},(_,i)=>{const t=i/rate;return .22*Math.sin(2*Math.PI*93*t)+.10*Math.sin(2*Math.PI*100*t)+(t>=1.0&&t<1.12?.3*Math.sin(2*Math.PI*7010*t):0);});
 const stats=[];
 for(const hd of [false,true]){
  const w=worker('listen-history-worker.js'),hop=Math.round(rate/48);await w.send({reset:true,generation:1,rate,hd});const t=performance.now();
  for(let x=0;x+hop<=pcm.length;x+=hop)await w.send({generation:1,rate,first:x,end:x+hop,pcm:pcm.slice(x,x+hop)});
  const took=performance.now()-t;
  const steady=w.rows.filter(r=>r.end/rate>1.6),row=steady.at(-1).raw,peakRows=steady.map(r=>peaks(r.raw,87,107));
  const split=peakRows.filter(p=>p.some(x=>Math.abs(x.hz-93)<2)&&p.some(x=>Math.abs(x.hz-100)<2)).length;
  const above=w.rows.filter(r=>at(r.raw,6960,7060).db+correction>-18);
  const on=above[0]?.end/rate-1,off=above.at(-1)?.end/rate-1.12;
  const result={hd,frames:w.rows.length,msPerFrame:took/w.rows.length,split,phaseCases:steady.length,peakRows:peakRows.slice(0,3),trebleRiseMs:on*1000,trebleTailMs:off*1000,peak7010:at(w.rows.find(r=>r.end/rate>1.1).raw,6960,7060).hz,rawLength:row.length};
  stats.push(result);
  console.log(rate,JSON.stringify(result));
  // parity: identical trailing audio frames produce identical measurement arrays
  const offWorker=worker('scrub-spectrum-worker.js'),end=steady.at(-1).end,target=end/rate;
  await offWorker.send({id:1,channels:[pcm],rate,base:0,totalFrames:pcm.length,target,stereo:false,revision:1,deep:false,nativeFlat:true,hd,previewSpan:0});
  const a=offWorker.rows.at(-1).frames.at(-1).rows[0].nativeFlat;assert.equal(a.length,row.length);let max=0;for(let i=0;i<a.length;i++)if(Number.isFinite(a[i])&&Number.isFinite(row[i]))max=Math.max(max,Math.abs(a[i]-row[i]));assert(max<.00001,max);
 }
 // Confirm actual measured changes at normal browser sample rates.
 if(rate<56000){assert(stats[1].split>stats[0].split);assert(stats[1].trebleRiseMs<stats[0].trebleRiseMs);assert(stats[1].trebleTailMs<stats[0].trebleTailMs);}
}

import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {MultibandCompressor,multibandLatencySamples,multibandKernel,multibandNeutral,multibandParams,prepareMultibandCrossovers} from '../app/static/mix-stage/multiband-compressor.js';
const B=128, dB=x=>20*Math.log10(Math.max(1e-14,x));
function response(h,f,r){let a=0,b=0;for(let n=0;n<h.length;n++){let t=2*Math.PI*f*(n-(h.length-1)/2)/r;a+=h[n]*Math.cos(t);b+=h[n]*Math.sin(t);}return [a,b];}
for(const rate of [44100,48000,96000]){
 const delay=multibandLatencySamples(rate),N=Math.ceil(rate*1.8/B)*B;
 const p={lowCrossover:150,highCrossover:3000},lo=multibandKernel(rate,150),hi=multibandKernel(rate,3000);
 const edge=[75,100,150,200,300,1000,1500,3000,6000,12000].map(f=>{
  const [l,lp]=response(lo,f,rate),[h,hp]=response(hi,f,rate);assert(Math.abs(lp)<1e-10&&Math.abs(hp)<1e-10);
  return [f,[l,h-l,1-h].map(x=>+dB(Math.abs(x)).toFixed(2))];
 });
 console.log(rate,'latency',delay,delay/rate*1000,'ms edge dB',JSON.stringify(edge));
 assert(multibandNeutral(p));assert(!multibandNeutral({...p,midRatio:2}));
 assert.equal(multibandParams({lowCrossover:1000,highCrossover:100}).highCrossover,1500);
 const a=Float32Array.from({length:N},(_,i)=>.12*Math.sin(2*Math.PI*53*i/rate)+.07*Math.sin(2*Math.PI*851*i/rate)+.21*Math.sin(2*Math.PI*8000*i/rate));
 const b=Float32Array.from(a,x=>x*.31),o=[new Float32Array(N),new Float32Array(N)], fx=new MultibandCompressor(rate,{...p,lowRatio:1.1,lowThreshold:0});
 let ms=[];const start=performance.now();
 for(let n=0;n<N;n+=B){const t=performance.now();fx.process([a.subarray(n,n+B),b.subarray(n,n+B)],o.map(x=>x.subarray(n,n+B)));ms.push(performance.now()-t);}
 const elapsed=performance.now()-start;let err=0;
 for(let i=0;i<N;i++){err=Math.max(err,Math.abs(o[0][i]-(a[i-delay]??0)),Math.abs(o[1][i]-(b[i-delay]??0)));}assert(err<1e-6);
 ms.sort((a,b)=>a-b);console.log('unity residual',err,'render',elapsed.toFixed(1),'ms, p99',ms[Math.floor(.99*ms.length)].toFixed(4),'deadline',B/rate*1000,'misses',ms.filter(t=>t>B/rate*1000).length);
 const q={...p,lowRatio:4,lowThreshold:-24,lowAttack:2,lowRelease:100};
 const c=Float32Array.from({length:N},(_,i)=>.3*Math.sin(2*Math.PI*53*i/rate)),d=Float32Array.from(c,x=>x*.25), out=[new Float32Array(N),new Float32Array(N)],g=new MultibandCompressor(rate,q);
 for(let n=0;n<N;n+=B)g.process([c.subarray(n,n+B),d.subarray(n,n+B)],out.map(x=>x.subarray(n,n+B)));
 let linked=0,rms=0;for(let n=N-rate/2;n<N;n++){linked=Math.max(linked,Math.abs(out[0][n]*.25-out[1][n]));rms+=out[0][n]**2;}
 assert(linked<1e-7 && g.reductionDb[0]>8 && g.reductionDb[1]<1e-7 && g.reductionDb[2]<1e-7);console.log('single band compression',g.reductionDb,'stereo linked residual',linked,'tone RMS',Math.sqrt(2*rms/rate));
 const x=new Float32Array(N);x[0]=1;const y=new Float32Array(N);const t=new MultibandCompressor(rate,{...p,lowRatio:1.1,lowThreshold:0});
 for(let n=0;n<N;n+=B){if(n===8192)t.set(p,prepareMultibandCrossovers(rate,{...p,lowCrossover:250}));t.process([x.subarray(n,n+B)],[y.subarray(n,n+B)]);}
 assert.equal(y[delay],1);assert(Math.max(...y.subarray(0,delay).map(Math.abs))<1e-10);console.log('Impulse delay exact and crossover change unity reconstruction PASS');
}

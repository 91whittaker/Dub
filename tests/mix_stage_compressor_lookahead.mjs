import fs from 'node:fs';
const src=fs.readFileSync('./app/static/mix-stage/precision-compressor.js','utf8');
const {PrecisionCompressor}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
let max=0,cases=0;
for(const rate of [44100,48000,96000])for(const attack of [1,10,200])for(const release of [20,80,1000])for(const ratio of [1,4,20]){
 const q={threshold:-20,ratio,attack,release,knee:12};const c=new PrecisionCompressor(rate,q),N=7002;
 let seed=2;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
 const x=Float32Array.from({length:N},(_,i)=>i%1001===0?(rand()-.5)*4:(rand()-.5)*.4);
 const y=Float32Array.from({length:N},(_,i)=>i%971===0?(rand()-.5)*4:(rand()-.5)*.3);
 const a=new Float32Array(N),b=new Float32Array(N);
 let k=0;while(k<N){const end=Math.min(N,k+1+Math.floor(rand()*180));c.process([x.subarray(k,end),y.subarray(k,end)],[a.subarray(k,end),b.subarray(k,end)]);k=end;}
 const lag=Math.floor(.006*rate);let reduction=0;
 for(let i=0;i<N;i++){
   let peak=1e-12;for(let t=Math.max(0,i-lag);t<=i;t++)peak=Math.max(peak,Math.abs(x[t]),Math.abs(y[t]));
   const delta=20*Math.log10(peak)-q.threshold,adj=(1-1/ratio)*(delta>=6?delta:delta<=-6?0:(delta+6)**2/24);
   reduction=adj+(reduction-adj)*10**(-1000/(rate*(adj>reduction?attack:release)));
   for(const [src,dst] of [[x,a],[y,b]])max=Math.max(max,Math.abs(dst[i]-(src[i-lag]??0)*10**(-reduction/20)));
 }
 cases++;
}
console.log({cases,maxAbsoluteError:max});if(max>2e-7)process.exit(1);

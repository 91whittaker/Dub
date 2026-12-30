import fs from 'node:fs';
const src=fs.readFileSync('./app/static/mix-stage/stock-dynamics.js','utf8');
const {LinkedDynamics}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
let overshoot=0,n=0,seed=21;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
for(const rate of [44100,48000,96000])for(const ceiling of [0,-.1,-6,-24])for(const inputGain of [-24,0,24])for(const release of [5,80,2000]){
 const f=new LinkedDynamics(rate,'limiter',{ceiling,inputGain,release}),N=9039;
 const src=()=>Float32Array.from({length:N},(_,i)=>i%579===0?(rand()-.5)*16:(rand()-.5)*2);
 const x=src(),y=src(),a=new Float32Array(N),b=new Float32Array(N);
 f.process([x,y],[a,b]);
 for(let i=0;i<N;i++)overshoot=Math.max(overshoot,20*Math.log10(Math.max(Math.abs(a[i]),Math.abs(b[i]),1e-12))-ceiling);
 n++;
}
console.log({n,overshoot});if(overshoot>1e-6)process.exit(1);

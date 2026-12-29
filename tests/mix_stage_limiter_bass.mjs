// No user audio needed: exercise the exact worklet DSP on strong, clean bass.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const moduleBytes=await readFile(new URL('../app/static/mix-stage/stock-dynamics.js',import.meta.url));
const {LinkedDynamics}=await import('data:text/javascript;base64,'+moduleBytes.toString('base64'));
const rate=48000,N=rate*2,ceiling=10**(-6/20);
const cfg={ceiling:-6,inputGain:8,release:5};
for(const f of [20,40,100]){
 const x=Float32Array.from({length:N},(_,n)=>.65*Math.sin(2*Math.PI*f*n/rate));
 const a=new Float32Array(N),b=new Float32Array(N),right=x.map(v=>v*.13);
 const fx=new LinkedDynamics(rate,'limiter',cfg);
 for(let n=0;n<N;n+=128)fx.process([x.subarray(n,n+128),right.subarray(n,n+128)],[a.subarray(n,n+128),b.subarray(n,n+128)]);
 const harmonic=k=>{let r=0,i=0;for(let n=rate;n<N;n++){const t=2*Math.PI*k*f*n/rate;r+=Math.cos(t)*a[n];i+=Math.sin(t)*a[n];}return Math.hypot(r,i);};
 const distortion=Math.hypot(...Array.from({length:10},(_,k)=>harmonic(k+2)))/harmonic(1);
 assert.ok(distortion<.001,`${f} Hz THD ${distortion}`);
 assert.ok(a.every(v=>Math.abs(v)<=ceiling+1e-7),'Sample ceiling must remain a hard bound');
 assert.ok(b.every((v,i)=>Math.abs(v-a[i]*.13)<1e-7),'Stereo gain must stay linked');
 console.log(`${f} Hz THD ${(100*distortion).toFixed(6)}%`);
}
const impulse=new Float32Array(N);impulse[200]=.95;
const out=new Float32Array(N),fx=new LinkedDynamics(rate,'limiter',cfg);
fx.process([impulse],[out]);
assert.equal(out.findIndex(v=>v!==0),200,'Peak hold must not add audio delay');
assert.ok(Math.abs(out[200]-ceiling)<1e-7);
assert.ok(Math.abs(fx.gain-1)<1e-7,'Limiter must release after detector hold');
const neutral=new LinkedDynamics(rate,'limiter',{ceiling:0,inputGain:0,release:5});
const dry=Float32Array.from({length:1024},(_,n)=>.4*Math.sin(n*.048));
const clean=new Float32Array(dry.length);neutral.process([dry],[clean]);assert.deepEqual(clean,dry);
// Measure the actual ramp with a quiet witness which cannot trigger limiting.
// The selected exponential time constant starts after the detector hold.
for(const release of [5,80,400,2000]){
 const halfCycle=Math.ceil(rate*.025),tau=Math.round(rate*release/1000);
 const x=Float32Array.from({length:halfCycle+tau+3},(_,i)=>i===0?.95:.006);
 const y=new Float32Array(x.length);
 const processor=new LinkedDynamics(rate,'limiter',{...cfg,release});
 processor.process([x],[y]);
 const drive=10**(cfg.inputGain/20),start=ceiling/(x[0]*drive);
 const gainAt=i=>y[i]/(x[i]*drive);
 assert.ok(Math.abs(gainAt(halfCycle-1)-start)<1e-7);
 assert.ok(gainAt(halfCycle)>start,'Release must start at the end of detector hold');
 assert.ok(Math.abs(gainAt(halfCycle+tau-1)-(1+(start-1)*Math.exp(-1)))<1e-7);
 console.log(release+' ms release: starts at '+halfCycle/rate*1000+' ms, 63.21% recovery after '+tau/rate*1000+' ms');
}

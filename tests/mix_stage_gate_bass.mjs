// Synthetic audio only. Check actual gated samples and detector timing.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../app/static/mix-stage/stock-dynamics.js',import.meta.url));
const {LinkedDynamics}=await import('data:text/javascript;base64,'+code.toString('base64'));
const rate=48000,N=rate*2,p={threshold:-24,attack:.1,release:5,range:90,hold:0};
const db=x=>10**(x/20);
const mag=(a,f,n0=rate,n1=N)=>{let r=0,i=0;for(let n=n0;n<n1;n++){const v=2*Math.PI*f*n/rate;r+=Math.cos(v)*a[n];i+=Math.sin(v)*a[n];}return Math.hypot(r,i);};
for(const f of [20,40,100]){
 const left=Float32Array.from({length:N},(_,n)=>.002*Math.sin(2*Math.PI*333*n/rate));
 const right=Float32Array.from({length:N},(_,n)=>.12*Math.sin(2*Math.PI*f*n/rate));
 const a=new Float32Array(N),b=new Float32Array(N),fx=new LinkedDynamics(rate,'gate',p);
 for(let n=0;n<N;n+=128)fx.process([left.subarray(n,n+128),right.subarray(n,n+128)],[a.subarray(n,n+128),b.subarray(n,n+128)]);
 const thd=Math.hypot(...Array.from({length:10},(_,i)=>mag(b,(i+2)*f)))/mag(b,f);
 assert.ok(thd<.001, f+' Hz THD '+thd);
 assert.ok(a.subarray(rate).every((x,n)=>Math.abs(x-left[n+rate])<1e-8),'Right bass must also hold the linked left channel open');
 console.log(f+' Hz THD '+(thd*100).toFixed(6)+'% after detector has seen the period');
}
for(const hold of [0,5,35,80]){
 const settings={...p,hold,attack:2,release:120},fx=new LinkedDynamics(rate,'gate',settings);
 const signal=Float32Array.from({length:rate*2},(_,n)=>n<rate?.2:.005);
 const out=new Float32Array(signal.length);fx.process([signal],[out]);
 const close=rate+Math.round(hold/1000*rate),relTau=.12*rate,attTau=.002*rate;
 const g=i=>out[i]/signal[i];
 for(const i of [0,attTau-1,attTau*2-1]) assert.ok(Math.abs(g(i)-(1+(db(-90)-1)*Math.exp(-(i+1)/attTau)))<1e-6,'Attack knob changed');
 assert.ok(Math.abs(g(close-1)-1)<1e-6,'Hold ended early');
 assert.ok(g(close)<1,'Hold ran over the requested time');
 assert.ok(Math.abs(g(close+relTau-1)-(db(-90)+(1-db(-90))*Math.exp(-1)))<1e-6,'120 ms release changed');
 console.log(hold+' ms Hold and explicit Attack/Release unchanged on a threshold step');
}
const near=.062;
const weak=Float32Array.from({length:N},(_,n)=>near*Math.sin(2*Math.PI*40*n/rate));
const out=new Float32Array(N),gate=new LinkedDynamics(rate,'gate',p);gate.process([weak],[out]);
assert.ok(out.every((x,n)=>Math.abs(x-weak[n]*db(-90))<1e-9),'Low-frequency detector must not open below threshold');
// A steady bass cut to a quiet witness must release immediately, not hold
// the previous estimate after the slow oscillation disappears.
const input=Float32Array.from({length:N},(_,n)=>n<rate?.12*Math.sin(2*Math.PI*40*n/rate):.003);
const result=new Float32Array(N),stop=new LinkedDynamics(rate,'gate',p);stop.process([input],[result]);
assert.ok(result[rate]/input[rate]<1,'Detector must not extend Hold on a bass stop');
assert.ok(Math.abs(result[rate+239]/input[rate+239]-(db(-90)+(1-db(-90))*Math.exp(-1)))<1e-5,'5 ms Release after bass stop');
// Bass-like partials are not an ideal sine; verify the detector helps even
// when an asymmetric harmonic shape steepens the zero crossing.
const bass=Float32Array.from({length:N},(_,n)=>{
 const w=2*Math.PI*40*n/rate;return .12*(Math.sin(w)+.22*Math.sin(2*w)+.15*Math.sin(3*w));
});
const bassOut=new Float32Array(N);new LinkedDynamics(rate,'gate',p).process([bass],[bassOut]);
let error=0,power=0;for(let i=rate;i<N;i++){error+=(bass[i]-bassOut[i])**2;power+=bass[i]**2;}
assert.ok(Math.sqrt(error/power)<.04,'Harmonic bass waveform error exceeded 4%');
console.log('Harmonic bass waveform RMS error: '+(100*Math.sqrt(error/power)).toFixed(3)+'%');
// A quieter continuing note must still close the gate. Its measured past
// loud crest must not become a hold or a permanent synthetic opening.
const falling=Float32Array.from({length:N},(_,n)=>(n<rate?.12:.045)*Math.sin(2*Math.PI*40*n/rate));
const fallingOut=new Float32Array(N);new LinkedDynamics(rate,'gate',p).process([falling],[fallingOut]);
const endSample=rate+Math.floor(.035*rate)+100;
assert.ok(Math.abs(fallingOut[endSample]/falling[endSample]-db(-90))<.002,'Quiet continuing bass stayed open');

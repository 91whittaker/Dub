import assert from 'node:assert/strict';
import {LinkedDynamics} from '../app/static/mix-stage/stock-dynamics.js';
import {MultibandCompressor,multibandLatencySamples} from '../app/static/mix-stage/multiband-compressor.js';
const B=128, db=x=>20*Math.log10(Math.max(1e-15,x)),amp=10**(-18/20);
for(const rate of [44100,48000,96000]){
 // A corrupted sample is replaced by silence, not the whole block/channel.
 // Compare against an otherwise identical clean, zero-at-corrupt-position run.
 const n=128*64, l=Float32Array.from({length:n},(_,i)=>.95*Math.sin(2*Math.PI*1000*i/rate)),r=Float32Array.from(l,x=>.32*x),a=l.slice(),b=r.slice();a[2254]=NaN;b[2255]=Infinity;l[2254]=0;r[2255]=0;
 const out=[new Float32Array(n),new Float32Array(n)],expected=out.map(x=>x.slice()),fx=new LinkedDynamics(rate,'limiter',{ceiling:-6}),ref=new LinkedDynamics(rate,'limiter',{ceiling:-6});
 for(let i=0;i<n;i+=B){fx.process([a.subarray(i,i+B),b.subarray(i,i+B)],out.map(y=>y.subarray(i,i+B)));ref.process([l.subarray(i,i+B),r.subarray(i,i+B)],expected.map(y=>y.subarray(i,i+B)));}
 assert.deepEqual(out,expected);assert(out.every(ch=>ch.every(Number.isFinite)));assert(Math.max(...out[0].map(Math.abs))<=10**(-6/20)+1e-7);assert.equal(out[0][2254],0);assert.equal(out[1][2255],0);
 // 60/100 Hz low-band compression followed by 1 kHz mid-band compression.
 for(const [hz,band] of [[60,'low'],[100,'low'],[1000,'mid']]){const N=Math.ceil(rate*2/B)*B,p={[band+'Threshold']:-30,[band+'Ratio']:4,[band+'Attack']:5,[band+'Release']:20},m=new MultibandCompressor(rate,p);assert.equal(m.delay,multibandLatencySamples(rate));
  const x=Float32Array.from({length:N},(_,i)=>amp*Math.sin(2*Math.PI*hz*i/rate)),z=Float32Array.from(x,y=>.5*y),o=[new Float32Array(N),new Float32Array(N)];
  for(let i=0;i<N;i+=B)m.process([x.subarray(i,i+B),z.subarray(i,i+B)],o.map(y=>y.subarray(i,i+B)));
  let xs=0,ys=0,s1=0,c1=0,s3=0,c3=0,link=0;for(let i=N-rate;i<N;i++){const a=2*Math.PI*hz*i/rate,y=o[0][i];xs+=x[i-m.delay]**2;ys+=y*y;s1+=y*Math.sin(a);c1+=y*Math.cos(a);s3+=y*Math.sin(3*a);c3+=y*Math.cos(3*a);link=Math.max(link,Math.abs(o[1][i]-.5*y));}
  const gr=db(Math.sqrt(ys/xs)),harm=db(Math.hypot(s3,c3)/Math.hypot(s1,c1));assert(Math.abs(gr+9)<.05,`${rate} ${hz}: ${gr}`);assert(harm<-65,`${rate} ${hz}: ${harm}`);assert(link<1e-7);console.log(JSON.stringify({rate,hz,band,gr,thirdHarmonicDbc:harm,linkedError:link,delay:m.delay}));
  // A neutral control transition must clear held detector state.
  m.set({});assert(m.detectors.every(d=>d.frame===0&&d.head===d.tail));assert(m.reductionDb.every(v=>v===0));
 }
 console.log(`PASS limiter exact sanitized-reference match at ${rate}`);
}

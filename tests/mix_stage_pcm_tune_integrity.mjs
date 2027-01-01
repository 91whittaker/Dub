import assert from 'node:assert/strict';
import {assertFiniteAudioBuffer,sanitizeAudioBuffer} from '../app/static/mix-stage/pcm-integrity.js';
import {LinkedDynamics} from '../app/static/mix-stage/stock-dynamics.js';
import {MultibandCompressor} from '../app/static/mix-stage/multiband-compressor.js';
import {DeEsserCore} from '../app/static/mix-stage/mix-stage-pro-dsp.js';
import {DubPitch} from '../app/static/mix-stage/pitch-build417.js';
import {floatWav} from '../app/static/mix-stage/audio-export-build352.js';
const B=128,plane=Float32Array.from([0,NaN,.5,Infinity,-2,-0,2]),buf={length:plane.length,numberOfChannels:1,sampleRate:48000,getChannelData:()=>plane};
assert.throws(()=>assertFiniteAudioBuffer(buf,'Decoded audio'),/invalid PCM/);assert.throws(()=>floatWav(buf),/invalid PCM/);assert.equal(sanitizeAudioBuffer(buf),2);assert.deepEqual([...plane],[0,0,.5,0,-2,-0,2]);assert.equal(assertFiniteAudioBuffer(buf),buf);
const bytes=floatWav(buf),v=new DataView(bytes.buffer);assert.equal(v.getFloat32(44+4*4,true),-2);assert.equal(v.getFloat32(44+6*4,true),2);
for(const rate of [44100,48000,96000]){
 const N=128*120,src=Float32Array.from({length:N},(_,i)=>.3*Math.sin(2*Math.PI*440*i/rate)),bad=src.slice(),cle=src.slice();bad[1500]=NaN;bad[1501]=Infinity;cle[1500]=cle[1501]=0;
 const processors=[['gate',()=>new LinkedDynamics(rate,'gate',{threshold:-35,range:30})],['neutral gate',()=>new LinkedDynamics(rate,'gate',{range:0})],['multi',()=>new MultibandCompressor(rate,{lowThreshold:-30,lowRatio:4})],['deesser',()=>new DeEsserCore(rate,1,{range:9})],['pitch',()=>{const x=new DubPitch(rate);x.set({amount:85,speed:40,humanize:100});return x}]];
 for(const [name,create] of processors){const a=create(),b=create(),o=new Float32Array(N),ref=new Float32Array(N);for(let i=0;i<N;i+=B){a.process([bad.subarray(i,i+B)],[o.subarray(i,i+B)]);b.process([cle.subarray(i,i+B)],[ref.subarray(i,i+B)]);}assert(o.every(Number.isFinite),name+' nonfinite');assert.deepEqual(o,ref,`${name} at ${rate}: expected exact sanitized reference`);}
 const n=rate,signal=Float32Array.from({length:n},(_,i)=>.2*Math.sin(2*Math.PI*466*i/rate)+.04*Math.sin(2*Math.PI*932*i/rate));
 for(const params of [{amount:85,speed:40,humanize:100,tolerance:0},{amount:100,speed:8,humanize:0,tolerance:0},{amount:100,speed:2,humanize:0,tolerance:0},{amount:0,speed:40,humanize:100,tolerance:0}]){const clean=new DubPitch(rate),idle=new DubPitch(rate);clean.set(params);idle.set(params);idle.process([new Float32Array(1237)],[new Float32Array(1237)]);const a=new Float32Array(n),b=new Float32Array(n);clean.process([signal],[a]);idle.process([signal],[b]);assert.deepEqual(a,b,`Source-relative phase differs at ${rate}, speed ${params.speed}`);}
 console.log(`${rate}: invalid PCM clean reference, four pitch modes exact cold-start parity PASS`);
}

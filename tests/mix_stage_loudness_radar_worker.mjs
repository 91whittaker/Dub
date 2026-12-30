import {analyzeLoudness,createLoudnessAnalyzer,kWeighting} from '../app/static/mix-stage/loudness-radar-worker.js';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const near=(a,b,t=.08)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
const ff=(channels,rate)=>{
 const inter=new Float32Array(channels[0].length*channels.length);
 for(let i=0;i<channels[0].length;i++)for(let c=0;c<channels.length;c++)inter[i*channels.length+c]=channels[c][i];
 const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',String(rate),'-ac',String(channels.length),'-i','pipe:0','-af','ebur128=peak=none','-f','null','-'],{input:Buffer.from(inter.buffer),maxBuffer:16*1024*1024,encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
 const rows=[...r.stderr.matchAll(/t:\s*([\d.]+).*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)/g)].map(m=>({t:+m[1],m:+m[2],s:+m[3]}));
 const integrated=+r.stderr.match(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)/)[1];
 return {rows,integrated};
};
for(const rate of [44100,48000,96000]){
 const x=Float32Array.from({length:rate*12},(_,i)=>{let t=i/rate,db=t<3?-32:t<6?-12:t<8?-Infinity:-22;return 10**(db/20)*Math.sin(2*Math.PI*1000*t)});
 for(const channels of [[x],[x,x],[x,x.map(v=>-v)]]){
  const a=analyzeLoudness(channels,rate),b=ff(channels,rate);near(a.integrated,b.integrated);
  let maxM=0,maxS=0,nM=0,nS=0;
  for(const q of a.rows){const v=b.rows.find(v=>Math.abs((v.t+.00001)-q.t)<.002);if(!v)continue;
   if(q.mState==='measured'&&q.m>-100&&v.m>-100){maxM=Math.max(maxM,Math.abs(q.m-v.m));nM++;}
   if(q.sState==='measured'&&q.s>-100&&v.s>-100){maxS=Math.max(maxS,Math.abs(q.s-v.s));nS++;}
  }
  assert(nM>70&&nS>60);assert(maxM<.09&&maxS<.09,`FFmpeg trace discrepancy ${maxM}/${maxS}`);
  console.log(rate,channels.length,'I',a.integrated.toFixed(4),b.integrated,'M/S max error',maxM.toFixed(4),maxS.toFixed(4),'windows',nM,nS);
  const chunk=createLoudnessAnalyzer(rate,channels.length,x.length);for(let n=0;n<x.length;n+=12347)chunk.push(channels.map(v=>v.subarray(n,n+12347)));assert.deepEqual(chunk.finish(),a);
 }
 const mono=analyzeLoudness([x],rate),stereo=analyzeLoudness([x,x],rate),anti=analyzeLoudness([x,x.map(v=>-v)],rate);
 near(stereo.integrated-mono.integrated,10*Math.log10(2),1e-9);near(anti.integrated,stereo.integrated,1e-9);
 const silence=analyzeLoudness([new Float32Array(rate*4)],rate);
 assert.equal(silence.integratedState,'silence');assert.equal(silence.rows[0].mState,'unmeasured');assert.equal(silence.rows[3].mState,'silence');assert.equal(silence.rows[28].sState,'unmeasured');assert.equal(silence.rows[29].sState,'silence');
 const below=analyzeLoudness([x.map(v=>v*.00001)],rate);assert.equal(below.integratedState,'unmeasured');assert.match(below.integratedReason,/below/);assert(below.rows.some(r=>r.mState==='measured'&&r.m<-70));
 const short=analyzeLoudness([x.slice(0,rate*.2)],rate);assert.equal(short.integratedState,'unmeasured');assert(short.rows.every(r=>r.mState==='unmeasured'&&r.sState==='unmeasured'));
 const final=analyzeLoudness([x.slice(0,rate*4+1234)],rate);near(final.rows.at(-1).t,4+1234/rate,1e-12);assert.equal(final.rows.at(-1).mState,'measured');
 assert.throws(()=>analyzeLoudness([Float32Array.of(NaN)],rate),/non-finite/);
}
console.log('PASS 9 independent FFmpeg programme/time-trace comparisons; chunk invariance, stereo/antiphase, silence, below-gate, partial final, short and nonfinite guards');

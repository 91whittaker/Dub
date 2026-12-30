// Self-contained synthetic impulses: independent known 6/8, 120 quarter BPM,
// 80 dotted-quarter pulse, .18s opening. No downloaded or cached song needed.
import assert from 'node:assert/strict';
import {traceGrid,traceModelGrid} from '../app/static/mix-stage/beat-worker.js';
const rate=12000,ch=new Float32Array(32*rate);
for(let i=0,t=.18;t<31.9;i++,t=.18+i*.25){
 const start=Math.round(t*rate),bar=i%6===0,amp=bar?.8:.25,f=bar?80:120;
 for(let j=0;j<1200;j++)ch[start+j]+=amp*Math.sin(2*Math.PI*f*j/rate)*Math.exp(-j/250);
}
const src=[ch,ch],direct=traceGrid(src,rate,120,'6/8','6/8');
assert(direct?.lock?.strong);assert(Math.abs(direct.origin-.18)<.015);
const normalized=traceModelGrid(src,rate,80,'6/8','6/8','high');
assert.equal(normalized.bpm,120);assert.equal(normalized.rawBpm,80);assert.equal(normalized.compoundPulse,true);
assert(normalized.grid?.lock?.strong);assert(Math.abs(normalized.grid.origin-.18)<.015);
const uncertain=traceModelGrid(src,rate,80,'6/8','6/8','estimated');
assert.equal(uncertain.bpm,80);assert(!uncertain.grid?.lock?.strong);
console.log('PASS 6/8 independent quarter/dotted-quarter conversion, strong origin, and estimated-meter abstention');

import assert from 'node:assert/strict';
import {fitFamilySubdivision} from '../app/static/mix-stage/pulse-family-phase.js';
const family={ambiguous:true,lower:{bpm:71},higher:{bpm:141.85}};
const mk=(phase,period,n)=>Array.from({length:n},(_,i)=>({at:phase+i*period,w:2}));
const strong=fitFamilySubdivision([mk(.4,60/142,600),mk(.4,120/142,300),mk(.4,60/142,600)],240,family);
assert(strong);assert(Math.abs(strong.bpm-142)<.25);assert(Math.abs(strong.phase-.4)<.015);assert.equal(strong.barOne,false);
assert.equal(fitFamilySubdivision([mk(.4,60/71,300),mk(.4,60/71,300),mk(.4,60/71,300)],240,family),null);
assert.equal(fitFamilySubdivision([mk(.1,60/142,600),mk(.25,60/142,600),mk(.4,60/142,600)],240,family),null);
console.log('PASS independently known subdivision phase; rejects half-rate-only and conflicting phase; never establishes Bar 1');

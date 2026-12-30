import assert from 'node:assert/strict';
import {octaveFamilyEvidence} from '../app/static/mix-stage/tempo-meter-coverage.js';
import {fitFamilySubdivision} from '../app/static/mix-stage/pulse-family-phase.js';
const result=(bpm,meter=null,confidence=null)=>({bpm,experimental_preview:{meter,confidence}}),sec=(bpm,meter=null,conf=null)=>({length:40,result:result(bpm,meter,conf)});
const primary=result(141.8),rows=[sec(142),sec(141.7),sec(71,'4/4','estimated'),sec(71,'4/4','high'),sec(71,'4/4','high'),sec(null)];
const f=octaveFamilyEvidence(primary,rows);assert.equal(f.lower.bpm,71);assert.equal(f.higher.bpm,141.85);assert.equal(f.lower.meter,'4/4');assert.equal(f.higher.meter,null);
for(const bad of [
 [sec(142),sec(142),sec(142),sec(142)],
 [sec(142),sec(142),sec(71),sec(100),sec(100)],
 [sec(142),sec(142),sec(71,'6/8','high'),sec(71,'6/8','high')],
 [sec(142),sec(142),sec(71)],
])assert.equal(octaveFamilyEvidence(primary,bad),null);
const mk=(phase,period,n)=>Array.from({length:n},(_,i)=>({at:phase+i*period,w:2}));
const strong=fitFamilySubdivision([mk(.4,60/142,600),mk(.4,120/142,300),mk(.4,60/142,600)],240,f);
assert.ok(Math.abs(strong.bpm-142)<.05);assert.equal(strong.barOne,false);
assert.equal(fitFamilySubdivision([mk(.4,60/71,300),mk(.4,60/71,300),mk(.4,60/71,300)],240,f),null);
assert.equal(fitFamilySubdivision([mk(.1,60/142,600),mk(.25,60/142,600),mk(.4,60/142,600)],240,f),null);
console.log({f,strong,checks:10});
import {canAutoLockGrid} from '../app/static/mix-stage/auto-grid-lock.js';
const ready={instrumentalAuto:true,completeSource:true,bpmValue:120,meterValue:'4/4',meterConfidence:'high',downbeat:true,gridLock:{strong:true},origin:.18,suggested:.18,suggestionMeasured:true,fullMap:Array.from({length:24},(_,i)=>.18+i*.5),barBeatIndex:0,bpmWas:0,meterWas:0,originWas:0};
const current={editOK:true,tempoEdit:0,meterEdit:0,originEdit:0};
assert.equal(canAutoLockGrid(ready,current),true);assert.equal(canAutoLockGrid({...ready,tempoFamily:f},current),false);assert.equal(canAutoLockGrid(ready,{...current,gridPinned:true}),false);
console.log('auto-lock family veto and pin protection passed');

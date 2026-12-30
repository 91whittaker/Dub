import {traceGrid} from '../app/static/mix-stage/beat-worker.js';
import {canAutoLockGrid} from '../app/static/mix-stage/auto-grid-lock.js';
import assert from 'node:assert/strict';
const rate=12000,duration=32,R=rate;
const state={editOK:true,recording:false,running:false,gridPinned:false,barOneEstablished:false,userMeterSet:false,tempoEdit:0,meterEdit:0,originEdit:0};
function make(group,period,variant){
 const x=new Float32Array(R*duration),mark=.18,hit=(at,amp,f)=>{const start=Math.round(at*R);for(let j=0;j<Math.min(1200,x.length-start);j++)x[start+j]+=amp*Math.sin(2*Math.PI*f*j/R)*Math.exp(-j/240);};
 for(let k=0;mark+k*period<duration-.12;k++){const t=mark+k*period,accent=k%group===0;let amp=variant==='equal'?.30:accent?.8:.24;if(variant==='pickup'&&k<group*2)amp*=.08;if(variant==='conflict'&&k>30)amp=k%group===1?.8:.24;
 if(variant==='backbeat'){amp=k%group===1?.9:accent?.5:.22;hit(t,amp,k%group===1?1500:accent?70:180);}else hit(t,amp,variant==='same-shape'?120:accent&&variant!=='equal'?80:120);
 if(variant==='swing')hit(t+2*period/3,.18,2000);
 if(variant==='half')hit(t+period/2,amp,accent?80:120);}
 return x;
}
for(const [g,m,period,v] of [[4,'4/4',.5,'plain'],[5,'5/4',.5,'plain'],[7,'7/8',.25,'plain'],[4,'4/4',.5,'equal'],[4,'4/4',.5,'swing'],[4,'4/4',.5,'pickup'],[4,'4/4',.5,'conflict'],[4,'4/4',.5,'half'],[4,'4/4',.5,'backbeat'],[4,'4/4',.5,'same-shape']]){
 const q=make(g,period,v),bpm=60/period*4/Number(m.split('/')[1]),r=traceGrid([q,q],rate,bpm,m,m);
 const result={instrumentalAuto:true,bpmValue:bpm,meterValue:m,meterConfidence:'high',completeSource:true,downbeat:r?.downbeat,gridLock:r?.lock,origin:r?.origin,suggested:r?.origin,suggestionMeasured:true,fullMap:r?.fullMap,barBeatIndex:r?.barBeatIndex,clockFit:r?.clockFit,bpmWas:0,meterWas:0,originWas:0};
 const lock=canAutoLockGrid(result,state);console.log(g,m,v,JSON.stringify({origin:r?.origin,downbeat:r?.downbeat,uncertain:r?.uncertain,clock:r?.clockFit,lock:r?.lock,auto:lock}));
 if(['equal','half','conflict','backbeat','same-shape'].includes(v))assert.equal(lock,false);
 if(lock)for(const s of [{gridPinned:true},{barOneEstablished:true},{userMeterSet:true},{running:true},{tempoEdit:1},{meterEdit:1},{originEdit:1}])assert.equal(canAutoLockGrid(result,{...state,...s}),false);
}

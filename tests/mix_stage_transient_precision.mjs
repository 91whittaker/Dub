import * as patch from '../app/static/mix-stage/transient-navigation.js';import assert from 'node:assert/strict';
const R=48000,buf=x=>({sampleRate:R,length:x.length,numberOfChannels:1,getChannelData:()=>x});
for(const scenario of ['bursts','quiet after loud tail','steady sine','steady bass','tight double']){
const x=new Float32Array(R*2),marks=[];const hit=(at,amp,f,dec)=>{marks.push(at);for(let i=0;i<Math.min(dec*9,x.length-at*R);i++)x[Math.round(at*R)+i]+=amp*Math.sin(i*2*Math.PI*f/R)*Math.exp(-i/dec)};
if(scenario==='bursts')for(const [at,a] of [[.12,.65],[.5,.1],[1.2,.02],[1.5,.006]])hit(at,a,2200,150);
if(scenario==='quiet after loud tail'){hit(.2,.8,65,9000);for(const t of [.218,.246,.3,.5])hit(t,.055,3500,60);}
if(scenario==='steady sine'||scenario==='steady bass'){const f=scenario==='steady sine'?1000:50;marks.push(.1);for(let i=R/10;i<x.length;i++)x[i]=.4*Math.sin((i-R/10)*2*Math.PI*f/R);}
if(scenario==='tight double')for(const t of [.2,.218,.24,.265,.7,.73])hit(t,.09,2100,50);
for(const [k,m] of [['new',patch]]){const a=await m.sourceTransients(buf(x));const hits=marks.filter(t=>a.some(v=>Math.abs(v-t)<.006)).length;const extras=a.filter(t=>!marks.some(v=>Math.abs(v-t)<.006)).length;console.log(scenario,k,hits,marks.length,extras,a.slice(0,12));assert.equal(hits,marks.length);assert.equal(extras,0);}}

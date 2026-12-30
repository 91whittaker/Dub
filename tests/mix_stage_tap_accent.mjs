import {fitTapAudioPhase,tapEvidence,inferTapAccent,alignTappedOrigin,analyzeBeatTaps} from '../app/static/mix-stage/beat-tap.js';
import assert from 'node:assert/strict';
const R=48000,period=.5,phase=.18;
for(const group of [4,5,7])for(const equal of [false,true]){
 const seconds=group*period*9, data=new Float32Array(Math.ceil(seconds*R));
 const trueAccent=group-2;
 for(let k=0;k<group*8;k++){const at=Math.round((phase+k*period)*R),strong=k%group===trueAccent,amp=equal?.35:strong?.8:.28,f=equal?90:strong?70:380;
 for(let i=0;i<2400;i++)data[at+i]+=amp*Math.sin(2*Math.PI*i*f/R)*Math.exp(-i/700);}
 const clips=[{at:0,from:0,length:data.length/R,buffer:{sampleRate:R,numberOfChannels:1,length:data.length,getChannelData:()=>data}}];
 const v=tapEvidence(clips,phase+.014,period,group);
 const correction=fitTapAudioPhase(clips,phase+.014,period);console.log("phase correction",correction);assert.ok(Math.abs(correction+.014)<.006);
 console.log("v",group,equal,v,phase+.014+trueAccent*period);
 if(equal)assert.equal(v,null);else assert.ok(Math.abs(v-(phase+.014+trueAccent*period))<1e-8);
 const o=alignTappedOrigin({phase:phase+.014,period,oldOrigin:phase,group,audioAccentAt:v});
 if(!equal)assert.ok(Math.abs((o-v)/(group*period)-Math.round((o-v)/(group*period)))<1e-8);
 else assert.ok(Math.abs(o-(phase+.014))<1e-8);
 console.log({group,equal,accent:v,origin:o});
}
const input=Array.from({length:12},(_,i)=>({ms:1000+i*500,at:2.76+i*.5}));
const b=analyzeBeatTaps(input);assert.equal(b.pulseBpm,120);assert.ok(Math.abs(b.phase-.26)<1e-9);
const out=alignTappedOrigin({phase:b.phase,period:.5,oldOrigin:0,group:4,markedAt:3.26});assert.ok(Math.abs(out-1.26)<1e-9);
console.log('explicit mark',out,b);
// A deliberately loud swung subdivision at 2/3 of a beat is not allowed
// to steal the primary tapped pulse or alter BPM.
{
 const data=new Float32Array(R*18),hit=(t,a,f)=>{const start=Math.round(t*R);for(let j=0;j<1200;j++)data[start+j]+=a*Math.sin(2*Math.PI*f*j/R)*Math.exp(-j/280);};
 for(let k=0;k<34;k++){hit(.18+k*.5,.28,100);hit(.18+k*.5+1/3,.8,1200);}
 const clips=[{at:0,from:0,length:18,buffer:{sampleRate:R,numberOfChannels:1,length:data.length,getChannelData:()=>data}}];
 const correction=fitTapAudioPhase(clips,.194,.5);assert.ok(Math.abs(correction+.014)<.006);assert.equal(tapEvidence(clips,.18,.5,4),null);
 console.log('swing holds tapped pulse; equal accented beats remain ambiguous',correction);
}

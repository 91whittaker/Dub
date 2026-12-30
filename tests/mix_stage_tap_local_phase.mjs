import assert from 'node:assert/strict';
import {analyzeBeatTaps,fitTapAudioPhase,wrappedTap} from '../app/static/mix-stage/beat-tap.js';
const rate=48000,period=.5;
function pulseBuffer(beats,ambiguous=false){
 const length=Math.floor((beats.at(-1)+.5)*rate),pcm=new Float32Array(length);
 for(const t of beats.flatMap(t=>ambiguous?[t,t+.23]:[t]))
  for(let j=0,at=Math.round(t*rate);j<500;j++)pcm[at+j]+=.55*Math.sin(j*.083)*Math.exp(-j/146);
 return {sampleRate:rate,numberOfChannels:1,length,getChannelData:()=>pcm};
}
const prior=Array.from({length:125},(_,i)=>.02+i*period);
const actual=Array.from({length:12},(_,i)=>62.17+i*period);
const taps=actual.map((t,i)=>({ms:(t+.13+[0,.008,-.011,.018,-.005,.009,-.009,0,-.002,.01,-.006,.002][i])*1000,at:t+.13+[0,.008,-.011,.018,-.005,.009,-.009,0,-.002,.01,-.006,.002][i]}));
const {pulseBpm,phase}=analyzeBeatTaps(taps),step=60/pulseBpm;
assert(Math.abs(pulseBpm-120)<.25,{pulseBpm});
const buf=pulseBuffer([...prior,...actual]),clips=[{buffer:buf,at:0,from:0,length:buf.length/rate}];
const correction=fitTapAudioPhase(clips,phase,step,taps.map(x=>x.at));
assert(Number.isFinite(correction)&&Math.abs(correction+.13)<.007,{correction,phase,pulseBpm});
assert(Math.abs(wrappedTap(actual[0]-phase-correction,step))<.009);
const ambiguity=pulseBuffer(actual,true);
assert.equal(fitTapAudioPhase([{buffer:ambiguity,at:0,from:0,length:ambiguity.length/rate}],phase,step,taps.map(x=>x.at)),null);
console.log({pulseBpm,correction,alignmentErrorMs:Math.abs(wrappedTap(actual[0]-phase-correction,step))*1000,ambiguousEqualAttacks:'abstained'});

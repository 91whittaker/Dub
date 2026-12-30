import {midiPreview} from './midi-track.js?v=keith-qa1';

export const MIDI_INSTRUMENTS=Object.freeze([
 ['piano','Piano'],['electric-piano','Electric Piano'],['organ','Organ'],['bass','Bass'],
 ['guitar','Guitar'],['strings','Strings'],['synth','Synth'],['drum-kit','Drum Kit'],['basic','Basic Tone']
]);
const allowed=new Set(MIDI_INSTRUMENTS.map(([id])=>id));
export const midiInstrument=(id,fallback='basic')=>allowed.has(id)?id:fallback;
export const midiInstrumentName=id=>MIDI_INSTRUMENTS.find(([key])=>key===id)?.[1]??'Basic Tone';
const TAU=Math.PI*2;
// Preserve the established 24 kHz timbre except where the upper notes exceed
// its oscillator anti-alias guard (note 126 as well as the Nyquist-limited 127).
export const midiRenderRate=data=>data.events.some(n=>440*2**((n.note-69)/12)>=24000*.47)?48000:24000;
export function renderMidiInstrument(data,choice,rate=midiRenderRate(data)){
 const kind=midiInstrument(choice);
 if(kind==='basic')return midiPreview(data,rate);
 if(data.duration>900)throw Error('MIDI audio preview is limited to 15 minutes');
 const frames=Math.ceil((data.duration+.015)*rate);
 const work=data.events.reduce((sum,n)=>sum+Math.ceil((n.end-n.start)*rate),0);
 if(work>24000000)throw Error('MIDI arrangement is too dense for the built-in preview');
 const output=new Float32Array(frames);
 for(const n of data.events){
  const from=Math.max(0,Math.round(n.start*rate)),to=Math.min(frames,Math.round(n.end*rate));
  const hz=440*2**((n.note-69)/12),step=TAU*hz/rate;
  if(step>=Math.PI||to<=from)continue;
  const duration=(to-from)/rate,vel=n.velocity/127,gain=.13*vel,drums=kind==='drum-kit';
  const kick=n.note===35||n.note===36,snare=[37,38,39,40].includes(n.note),hat=[42,44,46].includes(n.note),cymbal=hat||[49,51,52,55,57,59].includes(n.note);
  const end=drums?Math.min(to,from+Math.ceil(rate*(cymbal?.42:kick?.32:snare?.24:.35))):to;
  const attack=kind==='strings'?.13:kind==='synth'?.024:kind==='organ'?.017:.004;
  const release=kind==='strings'?.08:kind==='organ'?.045:.018;
  let seed=(Math.imul(n.note+1,0x9e3779b1)^from^n.velocity)>>>0,lastNoise=0;
  for(let i=from;i<end;i++){
   const t=(i-from)/rate,p=(i-from)*step;
   const h=(k)=>hz*k<rate*.47?Math.sin(p*k):0;
   let value=0;
   if(drums){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/2147483648-1, bright=(noise-lastNoise)*.65;lastNoise=noise;
    if(kick)value=Math.sin(TAU*(49*t+2*(1-Math.exp(-t*39))))*Math.exp(-t*17);
    else if(snare)value=(noise*.69+Math.sin(TAU*183*t)*.31)*Math.exp(-t*24);
    else if(cymbal)value=(bright*.82+Math.sin(TAU*6181*t)*.18)*Math.exp(-t*(n.note===46?11:hat?42:10));
    else value=(Math.sin(TAU*((75+n.note*1.8)*t+.5*(1-Math.exp(-t*31))))*.68+noise*.32)*Math.exp(-t*17);
   } else {
    switch(kind){
     case 'piano':value=h(1)*Math.exp(-t*1.9)+h(2)*(.44+vel*.12)*Math.exp(-t*6)+h(3)*.19*Math.exp(-t*9)+h(4)*.09*Math.exp(-t*13);break;
     case 'electric-piano':value=h(1)*Math.exp(-t*2.3)+h(2)*.18*Math.exp(-t*5.6)+h(5)*.22*vel*Math.exp(-t*12);value*=.89+.11*Math.sin(TAU*4.1*t);break;
     case 'organ':value=.57*h(1)+.29*h(2)+.16*h(3)+.13*h(4)+.1*h(.5);break;
     case 'bass':value=.74*h(1)+.24*h(2)+.16*h(3)*Math.exp(-t*7)+.08*h(4)*Math.exp(-t*13);break;
     case 'guitar':value=(.56*h(1)+.34*h(2)+.21*h(3)+.15*h(5)*Math.exp(-t*5)-.08*h(7))*Math.exp(-t*3.8);break;
     case 'strings':value=.49*h(1)+.23*h(2)+.14*h(3)+.15*Math.sin(p+.22*Math.sin(TAU*5.3*t));break;
     case 'synth':value=(.55*h(1)+.26*h(2)+.18*h(3)+.13*h(4)+.08*h(5))*(.77+.23*Math.cos(TAU*2.6*t));break;
    }
   }
   const env=Math.min(1,t/(drums?.001:Math.min(attack,duration*.42)),(to-i)/(rate*(drums?.009:release)));
   output[i]+=value*gain*env;
  }
 }
 for(let i=0;i<frames;i++){const x=output[i];output[i]=x/(1+Math.abs(x));}
 return output;
}

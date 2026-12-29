// Master-output diagnostic for an isolated, known test tone only.
// THD = RMS of harmonics 2–10 / RMS of the fundamental; not THD+N.
export const THD_ORDER=10;
export const THD_MIN_HZ=80;
export const THD_MAX_HZ=2000;
export const THD_DISPLAY_FLOOR=.01; // percent; never present a numeric zero
const MIN_FUNDAMENTAL=1e-4; // minimum sine peak, -80 dBFS
const MAX_RESIDUAL=.01; // reject when non-harmonic RMS exceeds -40 dBc
export function toneTHDAnalyzer(sampleRate,frequency,length){
 if(!Number.isFinite(sampleRate)||!Number.isFinite(frequency)||!Number.isSafeInteger(length)||length<1024||length>32768||
    frequency<THD_MIN_HZ||frequency>THD_MAX_HZ||frequency*THD_ORDER>=sampleRate*.48||length*frequency/sampleRate<12)return null;
 // Four-term Blackman–Harris reduces fractional-cycle leakage below
 // the displayed reporting floor without assuming bin-centered tones.
 const weights=Float64Array.from({length},(_,i)=>{const t=2*Math.PI*i/(length-1);return .35875-.48829*Math.cos(t)+.14128*Math.cos(2*t)-.01168*Math.cos(3*t);});
 const windowSum=weights.reduce((a,b)=>a+b,0), bases=[];
 for(let h=1;h<=THD_ORDER;h++){
  const phase=2*Math.PI*h*frequency/sampleRate;
  const sin=Float32Array.from({length},(_,i)=>Math.sin(i*phase));
  const cos=Float32Array.from({length},(_,i)=>Math.cos(i*phase));
  bases.push({sin,cos});
 }
 const signal=new Float32Array(length);
 return {
  read(samples){
   if(samples.length!==length)return null;
   let dc=0;
   for(let i=0;i<length;i++){
    if(!Number.isFinite(samples[i]))return null;
    dc+=samples[i]*weights[i];
   }
   dc/=windowSum;
   for(let i=0;i<length;i++)signal[i]=samples[i]-dc;
   // A full-band residual prevents a mixed, sweeping or unstable signal
   // from being mislabeled as isolated-tone distortion.
   let fundamental=0,harmonics=0;
   for(let h=0;h<bases.length;h++){
    const {sin,cos}=bases[h];
    let s=0,c=0;
    for(let i=0;i<length;i++){
     const v=signal[i]*weights[i];
     s+=v*sin[i];c+=v*cos[i];
    }
    s*=2/windowSum;c*=2/windowSum;
    const energy=(s*s+c*c)*.5;
    if(h===0){
     fundamental=energy;
     if(fundamental<MIN_FUNDAMENTAL**2*.5)return null;
    }else harmonics+=energy;
    for(let i=0;i<length;i++)signal[i]-=s*sin[i]+c*cos[i];
   }
   let residualEnergy=0;
   for(let i=0;i<length;i++)residualEnergy+=weights[i]*signal[i]**2;
   const residual=Math.sqrt(residualEnergy/windowSum/fundamental);
   const ratio=Math.sqrt(harmonics/fundamental);
   if(residual>MAX_RESIDUAL||residual>Math.max(THD_DISPLAY_FLOOR/100,ratio/3))return null;
   return {percent:100*ratio,residualPercent:100*residual};
  }
 };
}

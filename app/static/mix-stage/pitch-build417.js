// Monophonic note detection and linked-channel pitch shift; no audio leaves the graph.
export const PITCH_ROOTS=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const PITCH_LIMITS=[[62,1050],[160,3000]];
export const PITCH_SCALES=['Chromatic','Major','Natural minor','Major pentatonic','Minor pentatonic','Harmonic minor','Melodic minor','Dorian','Mixolydian','Blues','Whole tone'];
const tones=[null,[0,2,4,5,7,9,11],[0,2,3,5,7,8,10],[0,2,4,7,9],[0,3,5,7,10],[0,2,3,5,7,8,11],[0,2,3,5,7,9,11],[0,2,3,5,7,9,10],[0,2,4,5,7,9,10],[0,3,5,6,7,10],[0,2,4,6,8,10]];
const clip=(v,a,b,d)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;
const wrap=n=>(n%12+12)%12;
const note=hz=>69+12*Math.log2(hz/440);
export const pitchName=n=>Number.isFinite(n)?PITCH_ROOTS[wrap(Math.round(n))]+(Math.floor(Math.round(n)/12)-1):'—';
export function allowedNote(midi,root,scale,prior=null,mask=0){
 const set=tones[scale];if(!set&&!mask)return Math.round(midi);
 let best=Math.round(midi),cost=Infinity;
 for(let n=Math.floor(midi)-6;n<=Math.ceil(midi)+6;n++){
  if(mask?!(mask&(1<<wrap(n))):!set.includes(wrap(n-root)))continue;
  const d=Math.abs(n-midi)-(n===prior?0.08:0);
  if(d<cost){cost=d;best=n;}
 }
 return best;
}
export class DubPitch {
 constructor(rate){
  this.rate=rate;this.mask=16383;this.rings=[new Float32Array(16384),new Float32Array(16384)];
  this.down=Math.max(2,Math.round(rate/12000));this.dm=1023;this.dec=new Float32Array(1024);
  this.yin=new Float32Array(352);this.n=0;this.d=0;this.lp=0;this.pitchChannel=0;this.inputPower=[0,0];this.phase=0;this.ratio=1;this.blend=0;this.target=null;this.center=null;this.gap=0;
  this.halfPeriods=null;this.periodWarm=0;this.span=rate*.032;const nominalDelay=rate*.025;this.dry=Math.round(nominalDelay);this.guard=rate*.009+(this.dry-nominalDelay);this.tick=0;
  this.transientUntil=0;this.smoothTransient=1-Math.exp(-1/(rate*.0025));
  this.smoothSpan=1-Math.exp(-1/(rate*.025));this.smoothBlend=1-Math.exp(-1/(rate*.010));
  this.snapOffset=0;this.snapPeriod=rate/180;this.snapJump=0;this.snapFade=0;this.snapInputAt=null;
  this.detectEvery=Math.max(1,Math.round(rate*.012));this.set({});
 }
 set(p){
  const range=p.pitchRange===1?1:0,rangeChanged=range!==this.pitchRange,wasHardSnap=this.hardSnap;
  if(rangeChanged){
   this.pitchRange=range;this.down=range?Math.max(1,Math.round(this.rate/48000)):Math.max(2,Math.round(this.rate/12000));
   this.d=0;this.snapInputAt=null;this.detected=null;this.center=null;this.target=null;this.gap=0;this.halfPeriods=null;this.periodWarm=0;this.highLast=null;this.highJump=null;this.highCount=0;
  }
  this.root=Math.round(clip(p.root,0,11,0));this.scale=Math.round(clip(p.scale,0,10,0));
  this.amount=clip(p.amount,0,100,85)/100;this.speed=clip(p.speed,1,200,40);
  if(this.n===0)this.directMix=this.amount===0?1:0;
  this.humanize=clip(p.humanize,0,100,100)/100;
  this.tolerance=clip(p.tolerance,0,35,0);
  // Zero transition links it to Retune, preserving all previously saved settings exactly.
  this.transition=clip(p.transition,0,800,0);this.vibrato=clip(p.vibrato,0,100,0)/100;
  if(!this.transition||rangeChanged)this.transitioning=false;
  this.transitionStrength=this.transition>0?1-Math.exp(-1000/(this.rate*this.transition)):0;
  this.noteMask=Math.round(clip(p.noteMask,0,4095,0));
  this.fastSnap=this.amount>0&&this.speed<=12&&this.humanize<=.25;
  this.hardSnap=this.fastSnap&&this.amount>=.999&&this.speed<=3&&this.humanize===0&&this.tolerance===0;
  this.detectEvery=Math.max(1,Math.round(this.rate*(this.hardSnap?(range?.009:.006):.012)));
  if(this.hardSnap&&(!wasHardSnap||rangeChanged))this.snapInputAt=null;
  if(!this.fastSnap)this.transientUntil=0;
  this.strength=1-Math.exp(-1000/(this.rate*this.speed));
 }
 protectTransition(){
  // The two wet read heads can straddle a break in voicing or a large note
  // jump. Use the time-aligned dry head until both wet heads have cleared it.
  this.transientUntil=Math.max(this.transientUntil,Math.ceil(this.n+this.guard+Math.max(this.span,this.targetSpan??this.span)));
 }
 clearPitch(){if(this.fastSnap&&!this.hardSnap&&this.detected!=null)this.protectTransition();this.detected=null;this.confidence=0;if(++this.gap>=5){this.center=null;this.target=null;this.highLast=null;this.highJump=null;this.highCount=0;}}
 detect(){
  // Check short periods first; otherwise an out-of-range note can masquerade as its lower octave.
  const high=this.pitchRange===1,r=this.rate/this.down,[lo,hi]=PITCH_LIMITS[this.pitchRange];
  const min=Math.max(2,Math.floor(r/(high?11000:2400))),legacyMax=high?Math.min(340,Math.ceil(r/lo)+1):Math.min(244,Math.ceil(r/65)),win=high?Math.min(680,Math.round(r*.013)):Math.min(300,Math.max(144,Math.round(r*.019)));
  const stride=high?2:1;
  // Match the measurement to the voiced segment already in the delay
  // buffer, not the newer input. Do not add delay to the output path.
  // The High detector already uses almost the entire decimation ring.
  const lookback=this.hardSnap&&!high?Math.round(r*.008):0;
  // Retain the legacy startup cadence for normal signals; extend only the
  // available low-frequency lag search to honor the advertised 62 Hz floor.
  if(this.d<win+legacyMax+lookback){this.clearPitch();return;}
  const max=high?legacyMax:Math.min(244,Math.ceil(r/lo)+1,this.d-win-lookback);
  const pos=this.d-win-lookback,buf=this.dec,mask=this.dm;let energy=0;
  for(let j=0;j<win;j++){const v=buf[(pos+j)&mask];energy+=v*v;}
  if(energy/win<.000006){this.clearPitch();return;}
  const y=this.yin;let total=0,tau=-1;
  for(let i=1;i<=max;i++){
   let e=0;for(let j=0;j<win;j+=stride){const delta=buf[(pos+j)&mask]-buf[(pos+j-i)&mask];e+=delta*delta;}
   total+=e;y[i]=total>1e-15?e*i/total:1;
   if(i>min+1&&y[i-1]<.16&&y[i-1]<=y[i-2]&&y[i-1]<=y[i]){tau=i-1;break;}
  }
  if(tau<0){this.clearPitch();return;}
  const a=y[tau-1],b=y[tau],c=y[tau+1],den=2*(2*b-a-c);
  let fitted=tau+(Math.abs(den)>1e-9?clip((c-a)/den,-.5,.5,0):0);
  if(high){
   // Check the longer candidate against the observed waveform, after interpolation.
   // Strong even harmonics can make half the actual period look deceptively good.
   const mismatch=lag=>{
    const k=Math.floor(lag),f=lag-k;let e=0,s=0;
    for(let j=0;j<win;j+=2){
     const v=buf[(pos+j)&mask],z=buf[(pos+j-k)&mask]*(1-f)+buf[(pos+j-k-1)&mask]*f;
     e+=(v-z)**2;s+=v*v+z*z;
    }
    return e/Math.max(1e-12,s);
   };
   const first=mismatch(fitted);
   // A longer fit is evidence only if it clearly beats the shorter period.
   if(first>.006&&fitted*2+2+win<buf.length){
    const base=fitted*2;let best=base,diff=mismatch(base);
    for(const shift of [-1,-.5,.5,1]){const v=mismatch(base+shift);if(v<diff){best=base+shift;diff=v;}}
    if(diff<first*.36&&first-diff>.006)fitted=best;
   }
  }
  const period=fitted*this.down,hz=this.rate/period,midi=note(hz);
  // The low range floor is an estimated frequency: allow 0.01 Hz
  // of numeric interpolation error at 62 Hz, keeping high range unchanged.
  if(!Number.isFinite(midi)||hz<lo-(high?0:.01)||hz>hi){this.clearPitch();return;}
  if(high){
   // One subharmonic frame during a sustained note can look like a register jump.
   // Withhold only octave-like jumps until they persist, rather than snapping there.
   const jump=this.highLast!==null&&Math.abs(Math.abs(midi-this.highLast)-12)<.8;
   if(jump){
    this.highCount=this.highJump!==null&&Math.abs(midi-this.highJump)<.6?this.highCount+1:1;
    this.highJump=midi;
    if(this.highCount<3){this.clearPitch();return;}
   }
   this.highLast=midi;this.highJump=null;this.highCount=0;
  }
  this.gap=0;
  this.confidence=clip((.16-b)/.115,0,1,0);
  const delta=this.center===null?0:midi-this.center;
  const k=Math.abs(delta)>.85?.7:1-Math.exp(-.012/.108);
  this.center=this.center===null?midi:this.center+delta*k;
  const base=midi+this.humanize*(this.center-midi);
  let dest=allowedNote(base,this.root,this.scale,this.target,this.noteMask);
  // A small hysteresis band keeps vibrato near a note boundary from
  // making the hard preset rapidly swap targets.
  if(this.hardSnap&&this.target!==null&&dest!==this.target&&
    allowedNote(this.target,this.root,this.scale,null,this.noteMask)===this.target&&
    Math.abs(base-this.target)-Math.abs(base-dest)<.14)dest=this.target;
  if(this.target!==null&&dest!==this.target){
   if(this.transition>0)this.transitioning=true;
   this.periodWarm=3;
   // Protect abrupt target changes without disturbing slow glides and vibrato
   // around a note boundary. The detector updates every 12 ms in these modes.
   const abrupt=this.detected!=null&&Math.abs(midi-this.detected)>.24;
   // Let substantially detuned arrivals keep correcting instead of holding an off-target dry note.
   // A tolerant Natural-style target can change only after the smoothed
   // center catches up. If the actual pitch has already arrived cleanly,
   // use the existing aligned dry guard instead of correcting a stale center.
   const centeredSlowArrival=this.tolerance>0&&this.detected!=null&&this.confidence>=.98&&Math.abs(midi-dest)<.035&&Math.abs(this.detected-dest)>.18;
   if(!this.fastSnap&&this.humanize>=.75&&(abrupt&&Math.abs(midi-dest)<.22||centeredSlowArrival))this.protectTransition();
  }
  if(this.fastSnap&&!this.hardSnap&&this.target!==null&&Math.abs(dest-this.target)>=2)this.protectTransition();
  // During the existing dry transition guard, discard stale center/ratio
  // only when two successive readings confirm an already centered arrival.
  const centeredArrival=!this.fastSnap&&this.humanize>=.75&&this.n<this.transientUntil&&
    this.target===dest&&this.detected!=null&&Math.abs(midi-dest)<.035&&
    Math.abs(this.detected-dest)<.035&&Math.abs(this.center-midi)>.12;
  if(centeredArrival)this.center=midi;
  this.target=dest;this.detected=midi;
  const desired=this.vibrato>0?dest+this.vibrato*(midi-(this.center??midi)):dest;
  const error=desired-(centeredArrival?midi:base),correction=Math.sign(error)*Math.max(0,Math.abs(error)-this.tolerance/100);
  const conf=this.confidence;
  const confidenceWeight=this.hardSnap&&conf>=.55?1:.30+.70*conf*conf*(3-2*conf);
  this.targetRatio=2**(correction*this.amount*confidenceWeight/12);
  if(centeredArrival)this.ratio=this.targetRatio;
  if(this.hardSnap){this.snapPeriodGoal=period;}
  // Keep the delay heads a whole number of periods apart. Vibrato can barely
  // cross a rounding boundary and repeatedly change the spacing by a full
  // period. Hold that count until the change is clear; allow fresh spacing
  // briefly on a genuine target-note change.
  const halfPeriods=this.rate*.016/period;
  if(this.halfPeriods===null||this.periodWarm>0||Math.abs(halfPeriods-this.halfPeriods)>.75)this.halfPeriods=Math.round(halfPeriods);
  this.periodWarm=Math.max(0,this.periodWarm-1);
  this.targetSpan=2*period*Math.max(1,this.halfPeriods);
 }
 read(r,d){const at=this.n-d,i=Math.floor(at),f=at-i;return r[i&this.mask]*(1-f)+r[(i+1)&this.mask]*f;}
 process(src,out){
  if(!out.length)return;
  for(let i=0;i<out[0].length;i++){
   const rawL=src[0]?.[i],rawR=src[1]?.[i],l=Number.isFinite(rawL)?rawL:0,rr=rawR===undefined?l:Number.isFinite(rawR)?rawR:0;
   this.rings[0][this.n&this.mask]=l;this.rings[1][this.n&this.mask]=rr;
   // Use the clearer side, not a stereo sum that can cancel a voiced input.
   this.inputPower[0]+=.012*(l*l-this.inputPower[0]);this.inputPower[1]+=.012*(rr*rr-this.inputPower[1]);
   const other=this.pitchChannel^1;if(this.inputPower[other]>1.8*this.inputPower[this.pitchChannel]+1e-8)this.pitchChannel=other;
   this.lp+=.25*((this.pitchChannel?rr:l)-this.lp);
   // Anchor every mode to the first real input, rather than the AudioWorklet
   // graph idle time. Live and offline analysis cadence then share a phase.
   if(this.snapInputAt===null&&(l!==0||rr!==0)){
    this.snapInputAt=this.n;this.d=0;this.tick=0;
   }
   const measureAt=this.snapInputAt===null?0:this.n-this.snapInputAt;
   if(this.snapInputAt!==null&&measureAt%this.down===0)this.dec[this.d++&this.dm]=this.lp;
   if(this.snapInputAt!==null&&++this.tick>=this.detectEvery){this.tick=0;this.detect();}
   this.span+=((this.targetSpan??this.rate*.032)-this.span)*this.smoothSpan;
   const ratio=this.detected===null||this.detected===undefined?1:this.targetRatio;
   this.ratio+=(ratio-this.ratio)*(this.transitioning&&this.transition>0?this.transitionStrength:this.strength);
   if(this.transitioning&&(this.detected==null||Math.abs(ratio-this.ratio)<.0005))this.transitioning=false;
   const transient=!this.hardSnap&&this.n<this.transientUntil;
   const voiced=this.detected!=null&&this.amount>0;
   const wet=!transient&&voiced&&(this.hardSnap||Math.abs(this.ratio-1)>.0004)?1:0;
   this.blend+=(wet-this.blend)*(transient||this.hardSnap?this.smoothTransient:this.smoothBlend);
   // Preserve the live analysis at Amount 0, but do not delay unchanged audio.
   // Crossfade only across the zero/nonzero boundary; static zero is bit exact.
   const directTarget=this.amount===0?1:0;
   this.directMix+=(directTarget-this.directMix)*this.smoothBlend;
   if(Math.abs(this.directMix-directTarget)<1e-4)this.directMix=directTarget;
   let d0,d1,mix;
   if(this.hardSnap){
    // Shift one local voiced period at a time, not two long grains that
    // can span different syllables. Only crossfade across a period wrap.
    const goal=this.snapPeriodGoal??this.snapPeriod;
    this.snapPeriod+=(goal-this.snapPeriod)*this.smoothTransient;
    if(voiced)this.snapOffset+=1-this.ratio;
    if(this.snapFade===0){
     const p=this.snapPeriod,wrap=Math.round(this.snapOffset/p);
     if(wrap){
      this.snapJump=p*wrap;this.snapOffset-=this.snapJump;
      this.snapFade=this.snapFadeLength=Math.max(2,Math.min(Math.round(p*.65),Math.round(this.rate*.003)));
     }
    }
    const fade=this.snapFade>0?this.snapFade--/this.snapFadeLength:0;
    mix=fade*fade*(3-2*fade);
    d1=this.dry+this.snapOffset;d0=d1+this.snapJump;
    if(!voiced&&this.blend<.002){this.snapOffset=0;this.snapFade=0;this.snapJump=0;}
   }else{
    this.phase+=(1-this.ratio)/this.span;this.phase-=Math.floor(this.phase);
    const phaseB=(this.phase+.5)%1;
    mix=.5-.5*Math.cos(2*Math.PI*this.phase);
    d0=this.guard+this.phase*this.span;d1=this.guard+phaseB*this.span;
   }
   for(let k=0;k<out.length;k++){
    const r=this.rings[Math.min(k,1)],dry=this.read(r,this.dry);
    const immediate=k===0?l:rr;
    if(this.directMix===1){out[k][i]=immediate;continue;}
    const processed=dry+((mix===0?this.read(r,d1):this.read(r,d0)*mix+this.read(r,d1)*(1-mix))-dry)*this.blend;
    out[k][i]=processed+(immediate-processed)*this.directMix;
   }
   this.n++;
  }
 }
 // Versioned complete continuation state, including absolute detector/ring indices.
 snapshot(){
  const state={};
  for(const [key,value] of Object.entries(this)){
   if(ArrayBuffer.isView(value))state[key]=value.slice();
   else if(Array.isArray(value))state[key]=value.map(v=>ArrayBuffer.isView(v)?v.slice():v);
   else state[key]=value;
  }
  return {version:1,rate:this.rate,state};
 }
 restore(snapshot){
  if(snapshot?.version!==1||snapshot.rate!==this.rate)throw Error('Incompatible Dub Tune snapshot');
  const clone={};
  for(const [key,value] of Object.entries(snapshot.state??{})){
   if(ArrayBuffer.isView(value))clone[key]=value.slice();
   else if(Array.isArray(value))clone[key]=value.map(v=>ArrayBuffer.isView(v)?v.slice():v);
   else clone[key]=value;
  }
  if(clone.rings?.length!==2||clone.rings.some(r=>!(r instanceof Float32Array)||r.length!==16384)
    ||!(clone.dec instanceof Float32Array)||clone.dec.length!==1024||!(clone.yin instanceof Float32Array)||clone.yin.length!==352
    ||!Number.isSafeInteger(clone.n)||clone.n<0)throw Error('Invalid Dub Tune snapshot');
  for(const key of Object.keys(this))delete this[key];
  Object.assign(this,clone);
  // Version-1 snapshots created before this feature have no new fields.
  this.transition=Number.isFinite(this.transition)?clip(this.transition,0,800,0):0;
  this.vibrato=Number.isFinite(this.vibrato)?clip(this.vibrato,0,1,0):0;
  this.transitionStrength=this.transition>0?1-Math.exp(-1000/(this.rate*this.transition)):0;
  this.transitioning=this.transition>0&&this.transitioning===true;
 }
 meter(){
  return this.detected==null?null:{inNote:pitchName(this.detected),targetNote:pitchName(this.target),
   cents:Math.round((this.target-this.detected)*100),confidence:Math.round(this.confidence*100),applied:Math.round(1200*Math.log2(this.ratio))};
 }
}

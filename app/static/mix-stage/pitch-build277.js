// Monophonic note detection and linked-channel pitch shift; no audio leaves the graph.
export const PITCH_ROOTS=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const PITCH_SCALES=['Chromatic','Major','Natural minor','Major pentatonic','Minor pentatonic'];
const tones=[null,[0,2,4,5,7,9,11],[0,2,3,5,7,8,10],[0,2,4,7,9],[0,3,5,7,10]];
const clip=(v,a,b,d)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;
const wrap=n=>(n%12+12)%12;
const note=hz=>69+12*Math.log2(hz/440);
export const pitchName=n=>Number.isFinite(n)?PITCH_ROOTS[wrap(Math.round(n))]+(Math.floor(Math.round(n)/12)-1):'—';
export function allowedNote(midi,root,scale,prior=null){
 const set=tones[scale];if(!set)return Math.round(midi);
 let best=Math.round(midi),cost=Infinity;
 for(let n=Math.floor(midi)-6;n<=Math.ceil(midi)+6;n++){
  if(!set.includes(wrap(n-root)))continue;
  const d=Math.abs(n-midi)-(n===prior?0.08:0);
  if(d<cost){cost=d;best=n;}
 }
 return best;
}
export class DubPitch {
 constructor(rate){
  this.rate=rate;this.mask=16383;this.rings=[new Float32Array(16384),new Float32Array(16384)];
  this.down=Math.max(2,Math.round(rate/12000));this.dm=1023;this.dec=new Float32Array(1024);
  this.yin=new Float32Array(256);this.n=0;this.d=0;this.lp=0;this.phase=0;this.ratio=1;this.blend=0;this.target=null;
  this.span=rate*.032;this.dry=rate*.025;this.guard=rate*.009;this.tick=0;
  this.smoothSpan=1-Math.exp(-1/(rate*.025));this.smoothBlend=1-Math.exp(-1/(rate*.010));
  this.detectEvery=Math.max(1,Math.round(rate*.012));this.set({});
 }
 set(p){
  this.root=Math.round(clip(p.root,0,11,0));this.scale=Math.round(clip(p.scale,0,4,0));
  this.amount=clip(p.amount,0,100,85)/100;this.speed=clip(p.speed,1,200,40);
  this.strength=1-Math.exp(-1000/(this.rate*this.speed));
 }
 detect(){
  const r=this.rate/this.down,min=Math.max(2,Math.floor(r/1000)),max=Math.min(244,Math.ceil(r/65)),win=Math.min(300,Math.max(144,Math.round(r*.019)));
  if(this.d<win+max){this.detected=null;return;}
  const pos=this.d-win,buf=this.dec,mask=this.dm;let energy=0;
  for(let j=0;j<win;j++){const v=buf[(pos+j)&mask];energy+=v*v;}
  if(energy/win<.000006){this.detected=null;return;}
  const y=this.yin;let total=0,tau=-1;
  for(let i=1;i<=max;i++){
   let e=0;for(let j=0;j<win;j++){const delta=buf[(pos+j)&mask]-buf[(pos+j-i)&mask];e+=delta*delta;}
   total+=e;y[i]=total>1e-15?e*i/total:1;
   if(i>min+1&&y[i-1]<.16&&y[i-1]<=y[i-2]&&y[i-1]<=y[i]){tau=i-1;break;}
  }
  if(tau<0){this.detected=null;return;}
  const a=y[tau-1],b=y[tau],c=y[tau+1],den=2*(2*b-a-c);
  const period=(tau+(Math.abs(den)>1e-9?clip((c-a)/den,-.5,.5,0):0))*this.down;
  const hz=this.rate/period,midi=note(hz);
  if(!Number.isFinite(midi)||hz<62||hz>1050){this.detected=null;return;}
  const dest=allowedNote(midi,this.root,this.scale,this.target);
  this.target=dest;this.detected=midi;
  this.targetRatio=2**((dest-midi)*this.amount/12);
  // Half-cycle head separation stays near a whole source-period multiple.
  this.targetSpan=2*period*Math.max(1,Math.round(this.rate*.016/period));
 }
 read(r,d){const at=this.n-d,i=Math.floor(at),f=at-i;return r[i&this.mask]*(1-f)+r[(i+1)&this.mask]*f;}
 process(src,out){
  if(!out.length)return;
  for(let i=0;i<out[0].length;i++){
   const l=src[0]?.[i]||0,rr=src[1]?.[i]??l;
   this.rings[0][this.n&this.mask]=l;this.rings[1][this.n&this.mask]=rr;
   this.lp+=.25*(l-this.lp);
   if(this.n%this.down===0)this.dec[this.d++&this.dm]=this.lp;
   if(++this.tick>=this.detectEvery){this.tick=0;this.detect();}
   this.span+=((this.targetSpan??this.rate*.032)-this.span)*this.smoothSpan;
   const ratio=this.detected===null||this.detected===undefined?1:this.targetRatio;
   this.ratio+=(ratio-this.ratio)*this.strength;
   const wet=this.detected!=null&&this.amount>0&&Math.abs(this.ratio-1)>.0004?1:0;
   this.blend+=(wet-this.blend)*this.smoothBlend;
   this.phase+=(1-this.ratio)/this.span;this.phase-=Math.floor(this.phase);
   const phaseB=(this.phase+.5)%1,mix=.5-.5*Math.cos(2*Math.PI*this.phase);
   const d0=this.guard+this.phase*this.span,d1=this.guard+phaseB*this.span;
   for(let k=0;k<out.length;k++){
    const r=this.rings[Math.min(k,1)],dry=this.read(r,this.dry);
    out[k][i]=dry+(this.read(r,d0)*mix+this.read(r,d1)*(1-mix)-dry)*this.blend;
   }
   this.n++;
  }
 }
 meter(){
  return this.detected==null?null:{inNote:pitchName(this.detected),targetNote:pitchName(this.target),
   cents:Math.round((this.target-this.detected)*100),applied:Math.round(1200*Math.log2(this.ratio))};
 }
}

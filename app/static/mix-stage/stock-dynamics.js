const db=x=>10**(x/20), clamp=(v,a,b,d)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;
export class LinkedDynamics {
 constructor(rate,type,params={}){this.rate=rate;this.type=type;this.gain=1;this.clock=0;
  if(type==='limiter'){
   this.peakWindow=Math.max(1,Math.ceil(rate*.025));
   this.peakLevel=new Float64Array(this.peakWindow+1);
   this.peakTime=new Float64Array(this.peakWindow+1);
   this.peakHead=this.peakTail=this.peakFrame=0;
  }
  if(type==='gate'){
   this.gateTime=0;this.bassHalfMin=Math.floor(rate*.004);this.bassHalfMax=Math.ceil(rate*.027);
   this.bassTracks=Array.from({length:2},()=>({prev:0,step:0,last:-Infinity,half:0,high:0,peak:0,cycles:0,cos:1,invSin:0}));
  }
  this.set(params);if(type==='gate'&&!this.gateNeutral)this.gain=this.floor;}
 set(p){
  const pole=ms=>Math.exp(-1000/(ms*this.rate));
  this.release=pole(clamp(p.release,5,2000,this.type==='gate'?120:80));
  this.attack=pole(clamp(p.attack,.1,100,2));
  this.hold=Math.round(this.rate*clamp(p.hold,0,500,35)/1000);
  const threshold=clamp(p.threshold,-90,0,-45),range=clamp(p.range,0,90,60);
  this.threshold=db(threshold);this.floor=db(-range);
  if(this.type==='gate'){
   const neutral=threshold===-90||range===0;
   // A live threshold/range edit must not create a new audio node. Reset
   // only the detector when returning to unity; preserve unity gain when
   // leaving neutral, so a loud sound never gets a second fade-in.
   if(neutral&&!this.gateNeutral){
    this.clock=this.gateTime=0;this.gain=1;
    for(const track of this.bassTracks)Object.assign(track,{prev:0,step:0,last:-Infinity,half:0,high:0,peak:0,cycles:0,cos:1,invSin:0});
   }
   this.gateNeutral=neutral;
  }
  this.ceiling=db(clamp(p.ceiling,-24,0,-1));this.inputGain=db(clamp(p.inputGain,-24,24,0));
 }
 bassGatePeak(input,at,peak){
  const n=this.gateTime++;
  // The normal Hold is already long enough to cover a sub-bass zero crossing.
  // Leave that detector path and its timing untouched.
  if(this.hold>=this.bassHalfMax)return peak;
  for(let ch=0;ch<Math.min(input.length,2);ch++){
   const q=this.bassTracks[ch],raw=input[ch][at],x=Number.isFinite(raw)?raw:0,prev=q.prev;
   const step=x-prev,priorStep=q.step;
   q.prev=x;q.step=step;
   if((x>0&&prev<=0)||(x<0&&prev>=0)){
    const half=n-q.last;
    if(half>=this.bassHalfMin&&half<=this.bassHalfMax&&q.high>0){
     const steady=q.half&&Math.abs(q.half-half)<=Math.max(2,.18*half)&&q.peak&&Math.abs(q.high-q.peak)<=.4*q.high;
     q.cycles=steady?q.cycles+1:1;
     const w=Math.PI/half;q.cos=Math.cos(w);q.invSin=1/Math.sin(w);
     q.half=half;q.peak=q.high;
    }else{q.cycles=0;q.half=0;q.peak=0;}
    q.high=0;q.last=n;
   }
   q.high=Math.max(q.high,Math.abs(x));
   if(q.cycles<2||n-q.last>Math.min(this.bassHalfMax+1,1.4*q.half)||q.peak<this.threshold)continue;
   // With a proven slow half-cycle, reconstruct its envelope from instantaneous
   // amplitude plus slope. Clamp to a measured crest: a prediction cannot
   // open the gate above an amplitude already observed on this channel.
   const phase=(x-prev*q.cos)*q.invSin,e=x*x+phase*phase;
   // Reject sudden jumps rather than treating the derivative of a transient
   // as continued bass. We only need a threshold decision, not a new peak.
   const steadySlope=step*priorStep>0&&Math.abs(step-priorStep)<=.35*Math.max(Math.abs(step),Math.abs(priorStep));
   if(e>=this.threshold*this.threshold&&(e<=q.peak*q.peak*1.96||steadySlope))peak=Math.max(peak,this.threshold);
  }
  return peak;
 }
 limiterPeak(current){
  // Hold the detector's peak across a half-cycle at 20 Hz. Releasing
  // between bass peaks modulates every cycle; the audio itself is not delayed.
  const level=this.peakLevel,time=this.peakTime,cap=level.length,n=this.peakFrame++;
  let h=this.peakHead,t=this.peakTail;
  while(h!==t&&n-time[h]>=this.peakWindow)h=(h+1)%cap;
  while(h!==t){const last=(t+cap-1)%cap;if(level[last]>current)break;t=last;}
  level[t]=current;time[t]=n;t=(t+1)%cap;
  if(t===h)h=(h+1)%cap;
  this.peakHead=h;this.peakTail=t;return level[h];
 }
 process(a,b,scope){
  if(this.type==='gate'&&this.gateNeutral){for(let c=0;c<b.length;c++){const src=a[c],dst=b[c];dst.set(src);for(let i=0;i<dst.length;i++)if(!Number.isFinite(dst[i]))dst[i]=0;}return;}
  for(let i=0;i<b[0].length;i++){
   let peak=0;
   for(let c=0;c<a.length;c++){const sample=a[c][i];if(!Number.isFinite(sample))continue;peak=Math.max(peak,Math.abs(sample));}
   if(this.type==='gate'){
    if(this.bassGatePeak(a,i,peak)>=this.threshold)this.clock=this.hold+1;
    else if(this.clock>0)this.clock--;
    const target=this.clock>0?1:this.floor,p=target>this.gain?this.attack:this.release;
    this.gain=target+(this.gain-target)*p;
   }else{
    // Invalid PCM must not poison the linked detector or persist in gain state.
    if(!Number.isFinite(this.gain)){this.gain=1;this.peakHead=this.peakTail=0;}
    const desired=Math.min(1,this.ceiling/Math.max(1e-18,this.limiterPeak(peak*this.inputGain)));
    this.gain=Math.min(desired,1+(this.gain-1)*this.release);
   }
   for(let c=0;c<a.length;c++){const sample=a[c][i];b[c][i]=!Number.isFinite(sample)?0:sample*this.gain*(this.type==='gate'?1:this.inputGain);}
   if(scope){
    const n=4*Math.min(9,Math.floor((scope.offset+i)/scope.window*10));
    for(let ch=0;ch<a.length;ch++){
     const raw=a[ch][i],driven=(!Number.isFinite(raw)?0:raw)*this.inputGain,rendered=b[ch][i];
     if(driven>scope.points[n]){scope.points[n]=driven;scope.points[n+2]=rendered;}
     if(driven<scope.points[n+1]){scope.points[n+1]=driven;scope.points[n+3]=rendered;}
    }
   }
  }
 }
 get gateOpen(){return this.gateNeutral||this.clock>0;}
 get reductionDb(){return -20*Math.log10(Math.max(1e-12,this.gain));}
}

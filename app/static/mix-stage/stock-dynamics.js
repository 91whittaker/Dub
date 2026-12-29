const db=x=>10**(x/20), clamp=(v,a,b,d)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;
export class LinkedDynamics {
 constructor(rate,type,params={}){this.rate=rate;this.type=type;this.gain=1;this.clock=0;this.set(params);if(type==='gate')this.gain=this.floor;}
 set(p){
  const pole=ms=>Math.exp(-1000/(ms*this.rate));
  this.release=pole(clamp(p.release,5,2000,this.type==='gate'?120:80));
  this.attack=pole(clamp(p.attack,.1,100,2));
  this.hold=Math.round(this.rate*clamp(p.hold,0,500,35)/1000);
  this.threshold=db(clamp(p.threshold,-90,0,-45));this.floor=db(-clamp(p.range,0,90,60));
  this.ceiling=db(clamp(p.ceiling,-24,0,-1));this.inputGain=db(clamp(p.inputGain,-24,24,0));
 }
 process(a,b,scope){
  for(let i=0;i<b[0].length;i++){
   let peak=0;
   for(let c=0;c<a.length;c++)peak=Math.max(peak,Math.abs(a[c][i]));
   if(this.type==='gate'){
    if(peak>=this.threshold)this.clock=this.hold+1;
    else if(this.clock>0)this.clock--;
    const target=this.clock>0?1:this.floor,p=target>this.gain?this.attack:this.release;
    this.gain=target+(this.gain-target)*p;
   }else{
    const desired=Math.min(1,this.ceiling/Math.max(1e-18,peak*this.inputGain));
    this.gain=Math.min(desired,1+(this.gain-1)*this.release);
   }
   for(let c=0;c<a.length;c++)b[c][i]=a[c][i]*this.gain*(this.type==='gate'?1:this.inputGain);
   if(scope){
    const n=4*Math.min(9,Math.floor((scope.offset+i)/scope.window*10));
    for(let ch=0;ch<a.length;ch++){
     const driven=a[ch][i]*this.inputGain,rendered=b[ch][i];
     if(driven>scope.points[n]){scope.points[n]=driven;scope.points[n+2]=rendered;}
     if(driven<scope.points[n+1]){scope.points[n+1]=driven;scope.points[n+3]=rendered;}
    }
   }
  }
 }
 get reductionDb(){return -20*Math.log10(Math.max(1e-12,this.gain));}
}

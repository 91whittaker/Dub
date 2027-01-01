// Exact overlap-save history transfer without changing the original FFT processor.
// Absolute checkpoint frame A can lie inside its 128-frame render quantum.
// Store state BEFORE the quantum and the real input prefix [0,A%128).
// At restore R, reconstruct that same quantum with the saved prefix and actual
// input suffix. R%128 must equal A%128; all post-R samples are then bit-identical.
const B=128,BASE=16777216;
const validInt=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const floatLane=(a,n)=>a instanceof Float64Array&&a.length===n&&a.every(Number.isFinite);
const copyPair=p=>p.map(x=>x.slice());
export function captureMultibandCore(fx){
 if(fx.pendingFilters||fx.queuedFilters||fx.fade)throw Error('Multiband checkpoint cannot capture crossover transition');
 return {cursor:fx.cursor,head:fx.head,reductionDb:[...fx.reductionDb],
  channels:fx.channels.map(c=>({ring:c.ring.map(copyPair),prior:c.prior.slice(),dry:c.dry.slice()})),
  detectors:fx.detectors.map(d=>({head:d.head,tail:d.tail,frame:d.frame,level:d.level.slice(),time:d.time.slice()}))};
}
export function restoreMultibandCore(fx,s){
 const goodPair=p=>Array.isArray(p)&&p.length===2&&p.every(a=>floatLane(a,256));
 const goodChannel=(c,t)=>c&&Array.isArray(c.ring)&&c.ring.length===t.ring.length&&c.ring.every(goodPair)&&floatLane(c.prior,B)&&floatLane(c.dry,fx.delay);
 const goodDetector=(d,t)=>d&&validInt(d.head,0,t.level.length-1)&&validInt(d.tail,0,t.level.length-1)&&validInt(d.frame,0,Number.MAX_SAFE_INTEGER)&&floatLane(d.level,t.level.length)&&floatLane(d.time,t.time.length);
 if(fx.pendingFilters||fx.queuedFilters||fx.fade||!s||!validInt(s.cursor,0,fx.delay-1)||s.cursor%B!==0||!validInt(s.head,0,fx.count-1)||!Array.isArray(s.reductionDb)||s.reductionDb.length!==3||!s.reductionDb.every(Number.isFinite)||!Array.isArray(s.channels)||s.channels.length!==fx.channels.length||!s.channels.every((c,k)=>goodChannel(c,fx.channels[k]))||!Array.isArray(s.detectors)||s.detectors.length!==fx.detectors.length||!s.detectors.every((d,k)=>goodDetector(d,fx.detectors[k])))throw Error('Invalid multiband quantum checkpoint state');
 fx.cursor=s.cursor;fx.head=s.head;fx.reductionDb.splice(0,3,...s.reductionDb);
 for(let k=0;k<fx.channels.length;k++){
  const c=fx.channels[k],q=s.channels[k];c.prior.set(q.prior);c.dry.set(q.dry);
  for(let p=0;p<c.ring.length;p++)for(let lane=0;lane<2;lane++)c.ring[p][lane].set(q.ring[p][lane]);
  // FFT output scratch is overwritten on the next active process; clear for
  // neutral state too, where the original processor ignores these values.
  for(const pair of [c.low,c.upper,c.swapLow,c.swapUpper])for(const a of pair)a.fill(0);
 }
 for(let k=0;k<fx.detectors.length;k++){const a=fx.detectors[k],b=s.detectors[k];a.head=b.head;a.tail=b.tail;a.frame=b.frame;a.level.set(b.level);a.time.set(b.time);}
}
function prefixInput(a,width,phase){
 return Array.from({length:width},(_,k)=>{const source=a[k]??a[0],p=new Float32Array(phase);for(let i=0;i<phase;i++){const v=source?.[i];p[i]=Number.isFinite(v)?v:0;}return p;});
}
function reconstructedInput(a,prefix,width,phase){
 const input=Array.from({length:width},(_,k)=>{const lane=new Float32Array(B),source=a[k]??a[0];lane.set(prefix[k]);for(let i=phase;i<B;i++){const v=source?.[i];lane[i]=Number.isFinite(v)?v:0;}return lane;});return input;
}
export class MultibandPartitionHistory{
 constructor(port,options,fx,signature){
  this.port=port;this.fx=fx;this.signature=signature;this.seed=options.seed??null;
  this.frames=[...new Set(options.captureFrames??(options.captureAt==null?[]:[options.captureAt]))].sort((a,b)=>a-b);this.index=0;
  if(this.frames.some(x=>!validInt(x,0,Number.MAX_SAFE_INTEGER)))throw Error('Invalid multiband capture frame');
  this.at=null;this.ready=false;this.failed=false;
 }
 get active(){return this.failed||this.seed!==null||this.index<this.frames.length;}
 process(frame,a,b,params){
  if(!this.active){this.fx.process(a,b);return true;}
  try{
   if(!b.length)return true;
   if(b[0].length!==B||frame%B!==0)throw Error('Multiband partition phase requires 128-frame quantum');
   if(this.failed){for(const lane of b)lane.fill(0);return true;}
   if(this.seed!==null&&!this.ready){this.ready=true;this.port.postMessage({type:'seed-ready',at:frame});}
   if(this.seed!==null&&this.at===null){const lo=params.seekFrameLo?.[0],hi=params.seekFrameHi?.[0];if(validInt(lo,0,BASE-1)&&validInt(hi,0,BASE-1)){this.at=hi*BASE+lo;this.port.postMessage({type:'restore-armed',at:this.at,seenAt:frame});}}
   if(this.seed!==null&&this.at!==null&&this.at<frame)throw Error('Multiband restore frame missed');
   const restoring=this.seed!==null&&this.at!==null&&this.at<frame+B;
   let input=a,phase=-1,restoredAt=null;
   if(restoring){
    phase=this.at-frame;const s=this.seed;
    if(s?.version!==1||s.id!=='multiband-partition'||s.rate!==this.fx.rate||s.signature!==this.signature||s.width!==b.length||s.phase!==phase||!Array.isArray(s.prefix)||s.prefix.length!==b.length||!s.prefix.every(p=>p instanceof Float32Array&&p.length===phase&&p.every(Number.isFinite)))throw Error('Multiband restore partition phase or configuration mismatch');
    restoreMultibandCore(this.fx,s.state);input=reconstructedInput(a,s.prefix,b.length,phase);
    restoredAt=this.at;this.seed=null;this.at=null;
   }
   let before=null;
   for(;this.index<this.frames.length;this.index++){
    const at=this.frames[this.index];if(at>=frame+B)break;
    if(at<frame||restoring&&at<restoredAt)throw Error('Multiband capture frame missed');
    const p=at-frame;before??=captureMultibandCore(this.fx);
    this.port.postMessage({type:'snapshot',at,state:{version:1,id:'multiband-partition',rate:this.fx.rate,signature:this.signature,width:b.length,phase:p,state:before,prefix:prefixInput(input,b.length,p)}});
   }
   this.fx.process(input,b);
   if(restoring){for(const lane of b)lane.fill(0,0,phase);this.port.postMessage({type:'restored',at:restoredAt});}
   return true;
  }catch(error){this.failed=true;for(const lane of b)lane.fill(0);this.port.postMessage({type:'history-error',error:String(error),at:frame});return true;}
 }
}

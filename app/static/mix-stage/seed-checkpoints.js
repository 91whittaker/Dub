// Experimental bounded live-editable history checkpoints. Uses actual router,
// not repeated warm-up or frozen PCM. Static native-state ancestry excluded.
import {createRouter,prepareStockDynamics,prepareMixerAlignment,trackSoloPlan} from './routing-build407.js?v=jan1-combined-tune-arm-r1';
import {seedOnlyTuneTargets} from './tune-seek-eligibility.js?v=1';
import {clipGainAmplitude} from './clip-gain.js';
import {clipFade,scheduleClipFade} from './clip-fade.js';
const duration=c=>c.length??c.buffer.duration;
const rowKey=r=>JSON.stringify([r.id,r.slot]);
const timeout=(promise,ms=2000,label='Tune checkpoint missing')=>{let timer;return Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error(label)),ms))]).finally(()=>clearTimeout(timer));};
export async function checkpointWindow(strips,rate,fromFrame,toFrame,priorRows=[]){
 if(!Number.isInteger(fromFrame)||!Number.isInteger(toFrame)||toFrame<fromFrame)throw Error('Invalid Tune checkpoint interval');
 const targets=seedOnlyTuneTargets(strips,rate,toFrame/rate);
 if(!targets.length)return [];
 const prior=new Map(priorRows.map(row=>[rowKey(row),row.seed]));
 if(fromFrame>0&&targets.some(row=>!prior.has(rowKey(row))))throw Error('Missing predecessor Tune checkpoint');
 const capture=targets.map(row=>({...row,captureAt:toFrame-fromFrame+row.inputSamples,seed:prior.get(rowKey(row))??null}));
 const frames=Math.max(...capture.map(row=>row.captureAt))+128;
 if(frames*8>128*1024*1024)throw Error('Tune checkpoint interval too long');
 await timeout(prepareMixerAlignment(strips,rate),10000,'Tune alignment preparation timed out');const ctx=new OfflineAudioContext(2,frames,rate);await timeout(prepareStockDynamics(ctx,strips),10000,'Tune worklet preparation timed out');
 const router=createRouter(ctx,ctx.destination,undefined,undefined,{pitchCapture:capture});router.rebuild(strips);
 for(const row of capture)if(row.seed)router.insertEffect(row.id,row.slot,'dubpitch').restorePitchFrame(row.inputSamples);
 const start=fromFrame/rate,audible=trackSoloPlan(strips);
 for(const d of strips){
  if(d.kind!=='track'||!audible.sources.has(d.id)||d.gain<=0)continue;
  for(const c of d.clips??[]){
   const over=Math.max(0,start-c.at),len=duration(c)-over;if(!(len>0)||c.buffer.midiNotesOnly)continue;
   const when=Math.max(0,c.at-start),srcFrom=(c.from??0)+over;
   const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=c.buffer;g.gain.value=clipGainAmplitude(c);
   src.connect(g);
   if(clipFade(c)){const env=ctx.createGain();g.connect(env).connect(router.node(d).clipInput);scheduleClipFade(env.gain,c,when,srcFrom,len);}
   else g.connect(router.node(d).clipInput);
   src.start(when,srcFrom,len);
  }
 }
 try{
  await timeout(ctx.startRendering(),10000,'Tune history render timed out');
  for(const row of capture)if(row.seed&&(await timeout(router.insertEffect(row.id,row.slot,'dubpitch').restoredPitchFrame()))!==row.inputSamples)throw Error('Tune checkpoint restored at wrong frame');
  return await Promise.all(capture.map(async row=>({id:row.id,slot:row.slot,inputSamples:row.inputSamples,frame:toFrame,seed:await timeout(router.insertEffect(row.id,row.slot,'dubpitch').capturePitch(row.captureAt))})));
 }finally{for(const row of capture)router.insertEffect(row.id,row.slot,'dubpitch')?.closeHistoryPort?.();}
}
export class TuneCheckpoints{
 constructor(strips,rate,{spacingSeconds=5,maxBytes=64*1024*1024}={}){
  // Caller must create a fresh immutable revision on any graph/source edit.
  this.strips=strips;this.rate=rate;this.stride=Math.max(128,Math.round(spacingSeconds*rate));this.maxBytes=maxBytes;
  this.rows=new Map();this.bytes=0;this.cancelled=false;this.builder=null;this.queue=Promise.resolve();this.urgent=0;this.seekGeneration=0;
 }
 cancel(){this.cancelled=true;this.seekGeneration++;this.rows.clear();this.bytes=0;}
 anchor(frame){
  const pending=this.queue.then(()=>this.buildAnchor(frame));
  this.queue=pending.catch(()=>{});return pending;
 }
 async buildAnchor(frame,isCurrent=()=>!this.cancelled){
  if(!isCurrent())throw Error('Tune history superseded');
  if(this.rows.has(frame))return this.rows.get(frame);
  let last=-1,prior=[];
  for(const [at,rows] of this.rows)if(at<=frame&&at>last){last=at;prior=rows;}
  if(last<0){last=0;prior=await checkpointWindow(this.strips,this.rate,0,0);if(this.cancelled)throw Error('Tune history revision canceled');this.save(0,prior);if(!isCurrent())throw Error('Tune history superseded');}
  while(last<frame){
   if(!isCurrent())throw Error('Tune history superseded');
   const next=Math.min(frame,last+this.stride);
   prior=await checkpointWindow(this.strips,this.rate,last,next,prior);
   if(this.cancelled)throw Error('Tune history revision canceled');
   last=next;this.save(last,prior);
   if(!isCurrent())throw Error('Tune history superseded');
  }
  return prior;
 }
 save(frame,rows){
  if(this.rows.has(frame))return;
  const bytes=rows.length*(2*16384+1024+352)*4;
  // Keep zero and newest anchor. LRU oldest interior points to cap memory.
  while(this.bytes+bytes>this.maxBytes&&this.rows.size>1){
   const key=[...this.rows.keys()].find(k=>k!==0);
   if(key===undefined)break;
   const old=this.rows.get(key);this.bytes-=old.length*(2*16384+1024+352)*4;this.rows.delete(key);
  }
  if(this.bytes+bytes<=this.maxBytes){this.rows.set(frame,rows);this.bytes+=bytes;}
 }
 seek(frame){
  const request=++this.seekGeneration;this.urgent++;
  const isCurrent=()=>!this.cancelled&&request===this.seekGeneration;
  // Serialize the ENTIRE seek window, not just anchor lookup. Superseded
  // targets must not start competing OfflineAudioContexts in the same graph.
  const pending=this.queue.then(async()=>{
   if(!isCurrent())throw Error('Tune history superseded');
   const lower=Math.floor(frame/this.stride)*this.stride,anchor=await this.buildAnchor(lower,isCurrent);
   if(!isCurrent())throw Error('Tune history superseded');
   const rows=frame===lower?anchor:await checkpointWindow(this.strips,this.rate,lower,frame,anchor);
   if(!isCurrent())throw Error('Tune history superseded');
   return rows;
  });
  this.queue=pending.catch(()=>{});
  return pending.finally(()=>{this.urgent--;});
 }
 async buildIdleThrough(endFrame,shouldYield=()=>false){
  if(this.builder)return this.builder;
  this.builder=(async()=>{
   for(let next=0;next<=endFrame;next+=this.stride){
    if(this.cancelled||this.urgent||shouldYield())return false;
    await this.anchor(next);
    await new Promise(resolve=>setTimeout(resolve,0)); // yield UI between windows
   }
   return true;
  })().finally(()=>this.builder=null);
  return this.builder;
 }
}

// Experimental bounded live-editable history checkpoints. Uses actual router,
// not repeated warm-up or frozen PCM. Static native-state ancestry excluded.
import {createRouter,prepareStockDynamics,prepareMixerAlignment,trackSoloPlan} from './routing-build407.js?v=jan1-tune-feature-r1';
import {seedOnlyTuneTargets} from './tune-seek-eligibility.js?v=jan1-tune-relevance-r1';
import {historyBytes} from './dsp-history.js?v=custom-history1';
import {createFrameFade} from './sample-fade.js?v=jan1-deferred-dispose-r1';
import {sampleSeekWindow,sampleWindowTimes,scheduleSampleWindow} from './sample-seek-window.js?v=jan1-nonfade-stop-r1';
import {clipGainAmplitude} from './clip-gain.js';
import {clipFade,scheduleClipFade} from './clip-fade.js';
const duration=c=>c.length??c.buffer.duration;
const rowKey=r=>JSON.stringify([r.id,r.slot,r.type??'dubpitch']);
const timeout=(promise,ms=2000,label='Tune checkpoint missing')=>{let timer;return Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error(label)),ms))]).finally(()=>clearTimeout(timer));};
export async function checkpointWindow(strips,rate,fromFrame,toFrame,priorRows=[],signal=null){
 const check=()=>{if(signal?.aborted)throw Error('Tune history revision canceled');};
 check();
 if(!Number.isInteger(fromFrame)||!Number.isInteger(toFrame)||toFrame<fromFrame)throw Error('Invalid Tune checkpoint interval');
 const targets=seedOnlyTuneTargets(strips,rate,toFrame/rate);
 if(!targets.length)return [];
 const prior=new Map(priorRows.map(row=>[rowKey(row),row]));
 if(prior.size!==priorRows.length)throw Error('Duplicate predecessor Tune checkpoint');
 for(const row of targets){const old=prior.get(rowKey(row));if(fromFrame>0&&!old)throw Error('Missing predecessor Tune checkpoint');if(old&&(old.frame!==fromFrame||old.inputSamples!==row.inputSamples||old.seed==null))throw Error('Stale predecessor Tune checkpoint');}
 // Preserve original FFT partition phase in all rows/sources of this window.
 const phase=targets.some(row=>row.type==='multiband')?fromFrame%128:0;
 const capture=targets.map(row=>({...row,captureAt:phase+toFrame-fromFrame+row.inputSamples,seed:prior.get(rowKey(row))?.seed??null}));
 const frames=Math.max(...capture.map(row=>row.captureAt))+128;
 if(frames*8>128*1024*1024)throw Error('Tune checkpoint interval too long');
 let ctx=null,router=null;const parts=[],sources=[],fades=[];
 const closeParts=()=>{for(const part of parts)try{part.closeHistoryPort?.();}catch{}};
 // A canceled revision never returns state. Closing ports settles outstanding
 // history promises immediately; an in-progress offline render is still awaited
 // by this serialized builder before any subsequent window can begin.
 signal?.addEventListener('abort',closeParts,{once:true});
 try{
  await timeout(prepareMixerAlignment(strips,rate),10000,'Tune alignment preparation timed out');check();
  ctx=new OfflineAudioContext(2,frames,rate);await timeout(prepareStockDynamics(ctx,strips),10000,'Tune worklet preparation timed out');check();
  router=createRouter(ctx,ctx.destination,undefined,undefined,{pitchCapture:capture});router.rebuild(strips);
  for(const row of capture){const part=router.insertEffect(row.id,row.slot,row.type??'dubpitch');if(!part?.capturePitch||!part?.closeHistoryPort)throw Error('Missing DSP history processor '+rowKey(row));parts.push(part);if(row.seed)part.restorePitchFrame(phase+row.inputSamples);}
  check();
  const start=fromFrame/rate,audible=trackSoloPlan(strips);
  for(const d of strips){
   if(d.kind!=='track'||!audible.sources.has(d.id)||d.gain<=0)continue;
   for(const c of d.clips??[]){
    const window=sampleSeekWindow(c,rate,fromFrame),times=window?sampleWindowTimes(window,rate,phase):null;
    const over=Math.max(0,start-c.at),len=times?times.length:duration(c)-over;if(!(len>0)||c.buffer.midiNotesOnly)continue;
    const when=times?times.when:phase/rate+Math.max(0,c.at-start),srcFrom=times?times.from:(c.from??0)+over;
    const src=ctx.createBufferSource(),g=ctx.createGain();sources.push(src,g);src.buffer=c.buffer;g.gain.value=clipGainAmplitude(c);
    src.connect(g);
    if(clipFade(c)){const env=ctx.createGain();sources.push(env);g.connect(env).connect(router.node(d).clipInput);const fade=window?createFrameFade(ctx,env.gain,c,window):null;if(fade){fades.push(fade);fade.start(phase);src.onended=()=>fade.dispose();}else scheduleClipFade(env.gain,c,when,srcFrom,len);}
    else g.connect(router.node(d).clipInput);
    if(window)scheduleSampleWindow(src,window,rate,phase);else src.start(when,srcFrom,len);
   }
  }
  check();await timeout(ctx.startRendering(),10000,'Tune history render timed out');check();
  for(let i=0;i<capture.length;i++){const row=capture[i];if(row.seed){const got=await timeout(parts[i].restoredPitchFrame(),2000,'Tune checkpoint missing restore '+rowKey(row)+' at '+(phase+row.inputSamples));check();if(got!==phase+row.inputSamples)throw Error('Tune checkpoint restored at wrong frame '+rowKey(row));}check();}
  const rows=await Promise.all(capture.map(async(row,i)=>({id:row.id,slot:row.slot,type:row.type??'dubpitch',inputSamples:row.inputSamples,frame:toFrame,seed:await timeout(parts[i].capturePitch(row.captureAt),2000,'Tune checkpoint missing snapshot '+rowKey(row)+' at '+row.captureAt)})));
  check();return rows;
 }catch(error){check();const statuses=capture.map((row,i)=>({key:rowKey(row),initialization:parts[i]?.historyInitialization?.()})).filter(x=>x.initialization);if(statuses.length)throw Error(String(error)+'; initialization '+JSON.stringify(statuses),{cause:error});throw error;}finally{
  signal?.removeEventListener('abort',closeParts);closeParts();
  for(const fade of fades)try{fade.dispose();}catch{}
  for(const node of sources)try{node.disconnect();}catch{}
  try{router?.rebuild([]);}catch{}
 }
}
export class TuneCheckpoints{
 constructor(strips,rate,{spacingSeconds=5,maxBytes=64*1024*1024}={}){
  // Caller must create a fresh immutable revision on any graph/source edit.
  this.strips=strips;this.rate=rate;this.stride=Math.max(128,Math.round(spacingSeconds*rate));this.maxBytes=maxBytes;
  this.controller=new AbortController();this.rows=new Map();this.bytes=0;this.cancelled=false;this.builder=null;this.queue=Promise.resolve();this.urgent=0;this.seekGeneration=0;
 }
 cancel(){this.cancelled=true;this.controller.abort();this.seekGeneration++;this.rows.clear();this.bytes=0;}
 anchor(frame){
  const pending=this.queue.then(()=>this.buildAnchor(frame));
  this.queue=pending.catch(()=>{});return pending;
 }
 async buildAnchor(frame,isCurrent=()=>!this.cancelled){
  if(!isCurrent())throw Error('Tune history superseded');
  if(this.rows.has(frame))return this.rows.get(frame);
  let last=-1,prior=[];
  for(const [at,rows] of this.rows)if(at<=frame&&at>last){last=at;prior=rows;}
  if(last<0){last=0;prior=await checkpointWindow(this.strips,this.rate,0,0,[],this.controller.signal);if(this.cancelled)throw Error('Tune history revision canceled');this.save(0,prior);if(!isCurrent())throw Error('Tune history superseded');}
  while(last<frame){
   if(!isCurrent())throw Error('Tune history superseded');
   const next=Math.min(frame,last+this.stride);
   prior=await checkpointWindow(this.strips,this.rate,last,next,prior,this.controller.signal);
   if(this.cancelled)throw Error('Tune history revision canceled');
   last=next;this.save(last,prior);
   if(!isCurrent())throw Error('Tune history superseded');
  }
  return prior;
 }
 save(frame,rows){
  if(this.rows.has(frame))return;
  const bytes=historyBytes(rows);
  // Keep zero and newest anchor. LRU oldest interior points to cap memory.
  while(this.bytes+bytes>this.maxBytes&&this.rows.size>1){
   const key=[...this.rows.keys()].find(k=>k!==0);
   if(key===undefined)break;
   const old=this.rows.get(key);this.bytes-=historyBytes(old);this.rows.delete(key);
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
   const rows=frame===lower?anchor:await checkpointWindow(this.strips,this.rate,lower,frame,anchor,this.controller.signal);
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

import {midiInstrument,midiRenderRate} from './midi-instruments.js?v=midi-render-recovery2';
let worker,sequence=0;
const jobs=new Map(),cache=new WeakMap();
function offlineWorker(){
 if(worker)return worker;
 worker=new Worker(new URL('./midi-instrument-worker.js?v=midi-render-recovery2',import.meta.url),{type:'module'});
 worker.onmessage=({data:{id,samples,error}})=>{
  const job=jobs.get(id);if(!job)return;
  jobs.delete(id);
  if(error)job.reject(Error(error));else job.resolve(samples);
 };
 worker.onerror=worker.onmessageerror=()=>{
  worker?.terminate();worker=null;
  for(const job of jobs.values())job.reject(Error('The MIDI instrument could not start.'));
  jobs.clear();
 };
 return worker;
}
export function prepareMidiInstrument(notes,instrument,rate=midiRenderRate(notes)){
 const choice=midiInstrument(instrument), key=choice+'@'+rate, prior=cache.get(notes);
 if(prior?.key===key)return prior.promise;
 // Keep only the latest voice per source in the cache, to limit decoded PCM use.
 const promise=new Promise((resolve,reject)=>{
  const w=offlineWorker(),id=++sequence;jobs.set(id,{resolve,reject});
  try{w.postMessage({id,notes,instrument:choice,rate});}
  catch(error){jobs.delete(id);reject(error);}
 }).then(samples=>{
  const buffer=new AudioBuffer({length:samples.length,numberOfChannels:1,sampleRate:rate});
  buffer.copyToChannel(samples,0);return buffer;
 });
 cache.set(notes,{key,promise});
 promise.catch(()=>{if(cache.get(notes)?.promise===promise)cache.delete(notes);});
 return promise;
}

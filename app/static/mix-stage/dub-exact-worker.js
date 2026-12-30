/* Original Dub analysis in a private, local worker. Runtime assets are GET only. */
import {traceGrid,traceModelGrid,shortPulseTempo,shortBarSupport,MAX_GRID_SECONDS} from './beat-worker.js?v=60-auto-grid-private2-silent-entrance1';
import {familyBandEvents,fitFamilySubdivision} from './pulse-family-phase.js?v=1';
import {coverageWindows,coverageConflict,octaveFamilyEvidence} from './tempo-meter-coverage.js?v=2';
const engineRoot=new URL('./dub-runtime/',self.location.href).href;
const modules=['tempo','frequency','meter_preview','beat_bars','golden_tempo_preview','anchor_r7'];
const input=['-protocol_whitelist','file','-format_whitelist','wav,mp3,flac,mov,aac,aiff,ogg,matroska,webm'];
let boot=null;
async function start(){
 self.postMessage({stage:'Loading the Dub engine on this device…'});
 const [{loadPyodide},{default:createFFmpegCore}]=await Promise.all([import(engineRoot+'pyodide.mjs'),import(engineRoot+'ffmpeg-core.js')]);
 const [py,ff,source]=await Promise.all([
  loadPyodide({indexURL:engineRoot,lockFileURL:engineRoot+'pyodide-lock.json'}).then(async p=>{self.postMessage({stage:'Loading Dub’s analysis libraries…'});await p.loadPackage(['numpy','scipy']);return p;}),
  createFFmpegCore({mainScriptUrlOrBlob:engineRoot+'ffmpeg-core.js#'+btoa(JSON.stringify({wasmURL:engineRoot+'ffmpeg-core.wasm'}))}).then(f=>{self.postMessage({stage:'Audio decoder ready; loading Dub…'});return f;}),
  Promise.all([...modules,'local_files','runner'].map(async f=>{
   const r=await fetch('./dub-source/'+f+'.txt'+(f==='runner'?'?v=4':''));if(!r.ok)throw Error('Dub runtime source is unavailable.');return [f,await r.text()];
  }))
 ]);
 py.FS.mkdir('/app');py.FS.mkdir('/dubjob');py.FS.writeFile('/app/__init__.py','');
 for(const [name,contents] of source)py.FS.writeFile((modules.includes(name)?'/app/':'/dubjob/')+name+'.py',contents);
 py.runPython("import sys; sys.path.insert(0, '/'); exec(open('/dubjob/runner.py').read(), globals()); import scipy; assert scipy.__version__ == '1.17.0'");
 return {py,ff};
}
function command(ff,name,args){
 const out=[];ff.reset();ff.setLogger(x=>{if(x.type==='stdout')out.push(x.message)});ff.setTimeout(20000);
 const code=ff[name](...args);if(name==='ffprobe'?code>0:code!==0)throw Error('Dub could not read this audio file.');
 return out.join('\n');
}
export async function analyze(file,{ff,py},useGolden=false,includeGrid=false,sessionMeter=null){
 const src='/source',pcm='/master48.raw',standard='/standard8.raw',gold='/golden.wav',grid='/grid12.raw';
 ff.FS.writeFile(src,new Uint8Array(await file.arrayBuffer()));
 try{
  const json=command(ff,'ffprobe',['-v','error',...input,'-show_entries','format=format_name,duration:stream=index,codec_type,width,height:stream_disposition=attached_pic','-of','json',src]);
  const meta=JSON.parse(json.slice(json.indexOf('{'),json.lastIndexOf('}')+1));
  const duration=Number(meta.format?.duration);
  if(!meta.streams?.some(s=>s.codec_type==='audio')||meta.streams.some(s=>s.codec_type==='video'&&!s.disposition?.attached_pic))throw Error('Choose an audio file, not a video.');
  if(!Number.isFinite(duration)||duration<=0)throw Error('Dub could not read the file duration.');
  if(duration>MAX_GRID_SECONDS)throw Error('Dub analyzes files up to five minutes. Select a shorter section.');
  const start=minStart(duration);
  const common=['-hide_banner','-v','error','-nostdin','-y','-threads','1','-filter_threads','1'];
  const model=(at,length,golden=false,section=false)=>{
   command(ff,'exec',[...common,...input,'-ss',String(at),'-i',src,'-t',String(length),'-map','0:a:0','-vn','-ac','1','-ar','48000','-map_metadata','-1','-c:a','pcm_s16le','-f','s16le',pcm]);
   command(ff,'exec',[...common,'-f','s16le','-ar','48000','-ac','1','-i',pcm,'-t',String(length),'-map','0:a:0','-vn','-ac','1','-ar','8000','-f','s16le',standard]);
   if(golden)command(ff,'exec',[...common,...input,'-i',src,'-t','24','-map','0:a:0','-vn','-ac','1','-ar','8000','-map_metadata','-1','-c:a','pcm_s16le','-f','s16le',gold]);
   for(const p of golden?[pcm,standard,gold]:[pcm,standard])py.FS.writeFile('/dubjob'+p,ff.FS.readFile(p));
   py.globals.set('input_duration',at===start&&length===60?duration:length);
   py.globals.set('use_golden',golden);
   return JSON.parse(py.runPython(section?'run_dub_section()':'run_dub(input_duration, use_golden)'));
  };
  const result=model(start,60,useGolden);
  if(includeGrid&&!useGolden){
   const windows=coverageWindows(duration),sections=[];
   for(const w of windows){
    self.postMessage({stage:'Checking tempo and meter across the file · '+(sections.length+1)+'/'+windows.length+'…'});
    let measured=null;
    try{measured=model(w.start,w.length,false,true);}catch{}
    sections.push({...w,result:measured});
   }
   if(windows.length){
    result.modelCoverage={windows:windows.length,read:sections.filter(s=>s.result).length,
     // Auto lock must not silently choose one side of a half/double tempo
     // disagreement that is acceptable for a manual review candidate.
     exactAgreement:sections.every(s=>Number.isFinite(s.result?.bpm)&&Number.isFinite(result.bpm)&&Math.abs(s.result.bpm-result.bpm)/result.bpm<=.035&&
      s.result.experimental_preview?.meter===result.experimental_preview?.meter&&s.result.experimental_preview?.confidence==='high')};
    const reason=coverageConflict(result,sections);
    if(!reason)result.tempoFamily=octaveFamilyEvidence(result,sections);
    if(reason){result.grid={uncertain:true,reason};return result;}
    if(!sections.every(s=>s.result)){result.grid={uncertain:true,reason:'Tempo and meter could not be checked across the full file'};return result;}
   }
  }
  if(includeGrid&&(Number.isFinite(result.bpm)||(duration>=4.8&&duration<=12)))try{
   self.postMessage({stage:'Mapping the beats across the file…'});
   command(ff,'exec',[...common,...input,'-i',src,'-t',String(MAX_GRID_SECONDS),'-map','0:a:0','-vn','-ac','2','-ar','12000','-map_metadata','-1','-c:a','pcm_s16le','-f','s16le',grid]);
   const b=ff.FS.readFile(grid),pcm=new Int16Array(b.buffer,b.byteOffset,Math.floor(b.length/2)),count=Math.floor(pcm.length/2);
   const channels=[new Float32Array(count),new Float32Array(count)];
   for(let i=0;i<count;i++){channels[0][i]=pcm[2*i]/32768;channels[1][i]=pcm[2*i+1]/32768;}
   const meter=result.experimental_preview?.meter??null;
   // A missing model meter must not change the beat clock's unit. For bar
   // grouping, only fall back to the current session meter in quarter notes.
   const fallback=/^[2-9]\/4$/.test(sessionMeter??'')?sessionMeter:null;
   const detected=Number.isFinite(result.bpm),bpm=detected?result.bpm:shortPulseTempo(channels,12000);
   const candidate=detected?null:traceGrid(channels,12000,bpm,meter,meter??fallback);
   if(detected){const validated=traceModelGrid(channels,12000,bpm,meter,meter??fallback,result.experimental_preview?.confidence);result.bpm=validated.bpm;result.grid=validated.grid;if(validated.compoundPulse){result.rawBpm=validated.rawBpm;result.compoundPulse=true;}}
   else if(shortBarSupport(channels,12000,candidate,meter??fallback)){
    result.bpm=bpm;result.grid=candidate;result.tempo_model='dub-short-pulse';result.shortPulse=true;
   }
   if(result.tempoFamily){const lattice=fitFamilySubdivision(familyBandEvents(channels,12000),count/12000,result.tempoFamily);if(lattice)result.tempoFamily.lattice=lattice;}
   result.gridAnalysisSeconds=count/12000;
  }catch{result.grid=null;}
  return result;
 }finally{
  for(const p of [src,pcm,standard,gold,grid])try{ff.FS.unlink(p)}catch{}
  for(const p of [pcm,standard,gold])try{py.FS.unlink('/dubjob'+p)}catch{}
 }
}
const minStart=d=>Math.min(30,Math.max(0,(d-60)/2));
function openEngine(){
 if(!boot){
  const pending=start().catch(err=>{if(boot===pending)boot=null;throw err;});
  boot=pending;
 }
 return boot;
}
self.onmessage=async({data})=>{
 if(data.warm){void openEngine().catch(()=>{});return;}
 try{
  if(!(data.file instanceof Blob)||!data.file.size||data.file.size>25*1024*1024)throw Error('Dub analyzes audio files up to 25 MB.');
  const engine=await openEngine();self.postMessage({stage:'Analyzing with Dub on this device…',ticket:data.ticket});
  const r=await analyze(data.file,engine,false,true,data.sessionMeter);self.postMessage({result:r,ticket:data.ticket});
 }catch(e){boot=null;self.postMessage({error:e?.message||'Dub could not start on this device.',ticket:data.ticket});}
};

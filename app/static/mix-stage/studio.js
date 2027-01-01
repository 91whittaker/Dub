import {installRoomSession} from './room-session.js?v=1';
import {buildTrackoutReference} from './stem-grid-mix.js?v=2';
import {auditStemGrid} from './stem-grid-audit.js?v=1';
import {isStemZip,zipAudioEntries} from './stem-zip.js?v=3';
import {exportSession} from './audio-export.js?v=dec30-batch1528-r1';
import {listLocalSessions,markRecent,packSession,packSessionCompact,readLocalSession,sessionDetails,unpackSession,writeLocalSession,localDraftId,resetLocalDraftId,writeLocalDraft,clearLocalDraft,stageLocalZipRecovery} from './local-sessions.js?v=dec30-batch1528-r1';
import {isMidiFile,readMidi,midiPreview,paintMidi} from './midi-track.js?v=1';
import {IMPORT_RATE,bufferBytes,assertImportBudget,peakImportEstimate,inspectImportHeader,aiffForDecode,localMediaDuration} from './import-budget.js?v=2';
import {sessionMixBounds,renderSessionMix} from './session-mix.js?v=dec30-batch1528-r1';
import {captureTemplate,checkedTemplate,readTemplates,saveTemplate} from './session-templates.js?v=dec30-batch1528-r1';
import {cachedPlan,renderTrackEntry} from './master-spec-cache.js?v=dec30-batch1528-r1';
import {mountOrbit} from './dub-orbit.js?v=3';
import {newCapturePeaks,paintCaptureWave} from './capture-wave.js';
import {listPluginPackages} from './plugin-inventory.js';
import {waitForMic} from './mic-permission.js';
import {makeMetronome,outputTime,displayTime,makePresentationClock,presentationTime,beatReadout,mappedBeatAt,mappedIndexAt,activeCueClock,beatStrike,firstVisibleBarIndex} from './metronome.js?v=59';
import {createMasterSpectrogram,spectrogramWindow} from './master-spectrogram.js?v=54';
import {paintWave,prepareWaveform} from './waveform.js?v=49';
import {SLOT_COUNT,INSERTS,stripData,createRouter,fxParams,fxTailSeconds,prepareStockDynamics,DESK_EQ_BANDS,deskEqValues,canRouteTrackOutput,trackSoloPlan,canRouteAuxSend} from './routing.js?v=dec30-batch1528-r1';
import {renderPremiumFxRack,refreshPremiumFx} from './fx-rack.js?v=dec30-batch1528-r1';
// Keep browser magnification distinct from the editor's timeline zoom.
function pageZoomed(){return (window.visualViewport?.scale??1)>1.015;}
function lockWorkspaceGestures(doc){
 const stop=e=>{if(e.cancelable)e.preventDefault();};
 const viewport=window.visualViewport,root=doc.documentElement;
 const sync=()=>root.toggleAttribute('data-page-zoomed',pageZoomed());
 const dist=t=>{
  if(t.length<2)return null;
  const [a,b]=[t[0],t[1]];
  const screen=Math.hypot(a.screenX-b.screenX,a.screenY-b.screenY);
  return screen||Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)*(viewport?.scale??1);
 };
 let closest=null,gestureClosest=1;
 viewport?.addEventListener('resize',sync,{passive:true});window.addEventListener('pageshow',sync);sync();
 doc.addEventListener('gesturestart',e=>{gestureClosest=1;if(!pageZoomed())stop(e);},{passive:false,capture:true});
 doc.addEventListener('gesturechange',e=>{
  const value=Number(e.scale);
  if(!pageZoomed()||!Number.isFinite(value)||value>gestureClosest+.004)stop(e);
  else gestureClosest=Math.min(gestureClosest,value);
 },{passive:false,capture:true});
 doc.addEventListener('touchstart',e=>{if(e.touches.length===2)closest=dist(e.touches);},{passive:true,capture:true});
 doc.addEventListener('touchmove',e=>{
  if(e.touches.length<2)return;
  const value=dist(e.touches);
  if(!pageZoomed()||value===null||closest===null||value>closest+1)stop(e);
  else closest=Math.min(closest,value);
 },{passive:false,capture:true});
 for(const kind of ['touchend','touchcancel'])doc.addEventListener(kind,e=>{if(e.touches.length<2)closest=null;},{passive:true,capture:true});
 doc.addEventListener('wheel',e=>{if(e.ctrlKey&&e.deltaY<0)stop(e);},{passive:false,capture:true});
 doc.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['+','=','Add'].includes(e.key))stop(e);},true);
}
lockWorkspaceGestures(document);
document.addEventListener('dragstart',e=>{
 const target=e.target;
 if(target instanceof Element&&target.closest('.studio,#insertFlyout')&&!target.closest('input,textarea,[contenteditable]:not([contenteditable="false"])'))e.preventDefault();
});
const $=id=>document.getElementById(id), E=(tag,cl)=>{const n=document.createElement(tag);if(cl)n.className=cl;return n};
const palette=['#83b7ff','#88e2cc','#ceabff','#f3ad89','#f3d878','#95d69b'];
let importing=false, decoder, router, analysisWorker, analysisTicket=0, tempoEdit=0, meterEdit=0, originEdit=0, gridOrigin=0, barOneEstablished=false, pendingBeat=null, beatMap=null, beatMapZero=0, followBeat=true, gridPinned=false, gridPinAt=null, userMeterSet=false, gridOffer=null, gridPreview=null, beatBusy=false, analysisRun=0;
const mainStrip=stripData('main','Main Master','main'), auxes=[], buses=[];
const routingData=()=>[mainStrip,...buses,...auxes,...tracks];
let timelineTouchPair=null,suppressTimelineTapUntil=0,cancelTouchClipDrag=null;
const TIMELINE_HOLD_MS=320,TOUCH_CLIP_HOLD_MS=185, TOUCH_ROW_HOLD_MS=205, TOUCH_SCROLL_SLOP=3;
let playGeneration=0,tailUntil=0,ringingTail=false;
let tracks=[], instrumentalTrackId=1, active=0, audio, master, monoNode, analyserL, analyserR, mic, worklet, running=false, recording=null, saving=false, origin=0, offset=0, scheduled=new Map(), nodes=new Map(), snap=true, id=0, outlines=[], headBars=[];
let rulerMode='bars';try{if(localStorage.getItem('mix-stage-ruler')==='time')rulerMode='time'}catch{}
function clockTime(t,places=2){const f=10**places,total=Math.max(0,Math.floor(t*f+1e-7)),mins=Math.floor(total/(60*f)),sec=Math.floor(total/f)%60;return String(mins).padStart(2,'0')+':'+String(sec).padStart(2,'0')+(places?'.'+String(total%f).padStart(places,'0'):'')}
const signedGridTime=(t,places=3)=>(t<0?'−':'')+clockTime(Math.abs(t),places);
function gridSpec(){if(rulerMode==='bars')return {major:bar(),minor:beat(),places:0,origin:gridOrigin};const major=[.25,.5,1,2,5,10,15,30,60,120,300,600].find(s=>s*px()>=68)||600;const minor=major===2||major===.5||major===.25?major/4:major/5;return {major,minor,places:major<1?2:0,origin:0}}
const pearl=['#234c91','#146853','#603eb0','#92482c','#755600','#26673e'];
let noticeTimer;
let statusText='',copyActive=false;
function renderStatus(){
 const o=$('status'),text=recording?(saving?'Saving recording…':recording.confirmed?'Recording…':'Starting recording…'):
  importing?'Importing audio':saving?'Preparing audio…':copyActive?'Making MP3 copy…':statusText||(beatBusy?'Analyzing audio…':running?'Playing…':gridOffer?.needsBarOneReview?'Bar 1 needs a tap · current grid kept':'Ready');
 if(o.textContent!==text)o.textContent=text;
 const dots=$('importDots');if(dots.hidden===importing)dots.hidden=!importing;
}
function status(s){statusText=s;clearTimeout(noticeTimer);if(s)noticeTimer=setTimeout(()=>{statusText='';renderStatus()},5200);renderStatus();}
const bpm=()=>Math.min(320,Math.max(30,+$('bpm').value||120));
const sig=()=>$('meter').value.split('/').map(Number);
const beat=()=>60/bpm()*4/sig()[1], bar=()=>sig()[0]*beat();
const clipTime=c=>c.length??c.buffer.duration, sourceTime=c=>c.from??0;
const sessionTail=()=>Math.max(0,...tracks.flatMap(t=>t.clips.map(c=>c.at+clipTime(c))));
let editCursor=null, instrumentalImportUsed=false;
let fitView=false, dragging=false, selection=null, groupSelection=new Set(), clipSequence=0, clipboard=null, undoStack=[], redoStack=[];
const zoomStops=[23,46,92,180,320,640,1280];
const end=()=>Math.max(bar()*(fitView?4:16),sessionTail()+bar()*.25,recording?.gridEnd??0);
function trackWidth(){return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--col'))||274}
const px=()=>fitView?Math.max(26,$('scroll').clientWidth-trackWidth()-2)/end():+$('zoom').value/bar();
const clipId=c=>c.cid??=(++clipSequence);
const selectClip=()=>{for(const t of tracks){const c=t.clips.find(c=>clipId(c)===selection);if(c)return {t,c}}return null};
const isSelected=id=>id===selection||groupSelection.has(id);
const selectedClips=()=>tracks.flatMap(t=>t.clips.filter(c=>isSelected(clipId(c))).map(c=>({t,c})));
function setSelection(ids){selection=ids[0]??null;groupSelection=new Set(ids.slice(1));}
function paintSelection(){
 for(const el of $('tracks').querySelectorAll('[data-clip-id]')){
  const selected=isSelected(Number(el.dataset.clipId));
  el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',String(selected));
 }
 syncEdit();
}
function toggleClipSelection(id){
 const ids=selectedClips().map(h=>clipId(h.c));setSelection(ids.includes(id)?ids.filter(x=>x!==id):[id,...ids]);paintSelection();
}

function clipDragOK(){return !recording&&!saving&&!importing&&!recStarting}
function editOK(){return clipDragOK()}
const instrumentalTrack=()=>tracks.find(t=>t.id===instrumentalTrackId&&t.format!=='midi')||tracks.find(t=>t.format!=='midi');
const instrumentalIndex=()=>Math.max(0,tracks.indexOf(instrumentalTrack()));
function editPosition(){return running?audiblePosition():offset}
function nextLiveEditBoundary(){
 const play=Math.max(0,audio.currentTime+.085-origin);
 return Math.max(play,beatAt(Math.ceil(indexAt(play)-1e-7)));
}
function liveEditPoint(){
 if(editCursor===null)return running?(pendingLiveEdit?.at??nextLiveEditBoundary()):offset;
 return Math.max(0,running&&editCursor>=editPosition()?beatAt(Math.round(indexAt(editCursor))):editCursor);
}
let pendingLiveEdit=null;
function queueLiveEdit(prior){
 if(!pendingLiveEdit)pendingLiveEdit={prior,at:nextLiveEditBoundary()};
}
const railTools=[...document.querySelectorAll("#editRail [data-tool]")];
function syncEditRail(){for(const b of railTools){const source=$(b.dataset.tool),pressed=source.getAttribute("aria-pressed");b.disabled=source.disabled;if(pressed!==null)b.setAttribute("aria-pressed",pressed);}}
function syncEdit(){
 const hit=selectedClips().length,safe=editOK();for(const n of ['split','cut','copy','del'])$(n).disabled=!safe||!hit;
 $('paste').disabled=!safe||!clipboard;$('undo').disabled=!safe||!undoStack.length;$('redo').disabled=!safe||!redoStack.length;
 $('zoomFit').setAttribute('aria-pressed',fitView);$('zoomValue').textContent=fitView?'All':(+((+$('zoom').value/92).toFixed(1)))+'×';syncEditRail();
}
function editSnapshot(){return {tracks:new Map(tracks.map(t=>[t.id,t.clips.map(c=>({...c,cid:clipId(c)}))])),selection,groupSelection:[...groupSelection],active,editCursor}}
function restore(s){for(const t of tracks){const clips=s.tracks.get(t.id);if(clips)t.clips=clips.map(c=>({...c}))}selection=s.selection;groupSelection=new Set(s.groupSelection??[]);active=tracks.some(t=>t.id===s.active)?s.active:tracks[0]?.id;editCursor=s.editCursor??null;homeViewPending=false;}
function pushEditHistory(prior){undoStack.push(prior);if(undoStack.length>40)undoStack.shift();redoStack=[];}
function edit(act,message){if(!editOK())return;const prior=editSnapshot();pushEditHistory(prior);act();if(running)queueLiveEdit(prior);draw();status(message)}
function insertSnapshot(t,i){
 const f=t.fx[i];return {insert:{id:t.id,i,state:{...f,params:f.params?{...f.params}:undefined}}};
}
function editInsert(t,i,act){
 if(!editOK()||!t.fx[i])return false;
 const prior=insertSnapshot(t,i);act(t.fx[i]);
 if(JSON.stringify(prior.insert.state)!==JSON.stringify(t.fx[i]))pushEditHistory(prior);
 return true;
}
function toggleInsert(t,i){
 if(!editInsert(t,i,f=>{f.on=!f.on;}))return;
 syncRouting();draw();if($('mixerDialog').open)renderMixer();
}
function clipTrimDraft(c,side,time){
 const rate=c.buffer.sampleRate,from=Math.round(sourceTime(c)*rate),endSample=Math.min(c.buffer.length,Math.round((sourceTime(c)+clipTime(c))*rate));
 const originalEnd=c.at+clipTime(c);
 if(side==='start'){
  const delta=limit(Math.round((time-c.at)*rate),Math.max(-from,Math.ceil(-c.at*rate)),endSample-from-1);
  return {...c,at:c.at+delta/rate,from:(from+delta)/rate,length:(endSample-from-delta)/rate};
 }
 const delta=limit(Math.round((time-originalEnd)*rate),from+1-endSample,c.buffer.length-endSample);
 return {...c,from:from/rate,length:(endSample+delta-from)/rate};
}
function addClipTrimHandles(clip,c,track,wave){
 const resize=(draft)=>{clip.style.left=draft.at*px()+'px';clip.style.width=Math.max(2,clipTime(draft)*px())+'px';};
 for(const side of ['start','end']){
  const handle=E('i','clip-trim-edge '+side);handle.setAttribute('aria-hidden','true');
  handle.title=side==='start'?'Drag to trim the clip start':'Drag to trim the clip end';
  clip.append(handle);
  handle.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||!editOK()||timelineTouchPair)return;
   const touch=e.pointerType==='touch',rect=clip.getBoundingClientRect();
   if(touch&&(rect.width<32||Math.abs(e.clientX-(side==='start'?rect.left:rect.right))>6))return;
   e.preventDefault();e.stopPropagation();
   const id=e.pointerId,base=e.clientX,y=e.clientY,sc=$('scroll'),left=sc.scrollLeft,top=sc.scrollTop,scale=px(),at=side==='start'?c.at:c.at+clipTime(c),pan=beginTouchPan(e);
   let draft=null,finished=false,panning=false;
   const cancel=()=>finish(null,false);
   function finish(ev,apply){
    if(finished||ev&&ev.pointerId!==id)return;
    if(apply&&ev&&editOK()){move(ev);if(panning)coastTouchPan(pan,ev);}
    finished=true;
    handle.onpointermove=handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=null;
    if(cancelTouchClipDrag===cancel)cancelTouchClipDrag=null;
    if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
    wave.preview=null;resize(c);clip.classList.remove('trimming');invalidateFullWaves();
    if(apply&&draft&&editOK()&&(Math.abs(draft.at-c.at)>1e-8||Math.abs(draft.length-clipTime(c))>1e-8)){
     edit(()=>{Object.assign(c,{at:draft.at,from:draft.from,length:draft.length});active=track.id;setSelection([clipId(c)]);},'Clip '+side+' trimmed');
    }
   }
   function move(v){
    if(v.pointerId!==id||!editOK()||timelineTouchPair)return;
    const moveX=v.clientX-base,dy=v.clientY-y;
    if(touch&&(panning||(!draft&&Math.abs(dy)>=TOUCH_SCROLL_SLOP&&Math.abs(dy)>Math.abs(moveX)*1.1))){
     panning=true;sc.scrollTop=top-dy;sc.scrollLeft=left-moveX;sampleTouchPan(pan,v);suppressTimelineTapUntil=performance.now()+300;v.preventDefault();return;
    }
    const dx=moveX+sc.scrollLeft-left;
    if(!draft&&Math.abs(dx)<(touch?5:3))return;
    const raw=at+dx/scale;
    draft=clipTrimDraft(c,side,v.altKey?raw:quantize(raw));
    clip.classList.add('trimming');wave.preview=draft;resize(draft);invalidateFullWaves();v.preventDefault();
   }
   if(e.pointerType!=='mouse')cancelTouchClipDrag=cancel;
   handle.setPointerCapture(id);
   handle.onpointermove=move;handle.onpointerup=v=>finish(v,true);
   handle.onpointercancel=handle.onlostpointercapture=v=>finish(v,false);
  };
 }
}

function splitClip(){
 if(!editOK())return;
 const time=liveEditPoint(),jobs=selectedClips().flatMap(({t,c})=>{
  const point=time-c.at,at=Math.round(point*c.buffer.sampleRate)/c.buffer.sampleRate,length=clipTime(c);
  return at>0&&at<length?[{t,c,at,length}]:[];
 });
 if(!jobs.length){status('Put the edit cursor inside a selected clip first.');return}
 edit(()=>{const ids=[];for(const {t,c,at,length} of jobs){
  const first={...c,length:at},second={...c,cid:++clipSequence,at:c.at+at,from:sourceTime(c)+at,length:length-at};
  t.clips.splice(t.clips.indexOf(c),1,first,second);ids.push(second.cid);
 }setSelection(ids);},jobs.length===1?'Clip split at the edit cursor':jobs.length+' clips split at the playhead');
}
function copyClip(cut){
 const hits=selectedClips();if(!hits.length||!editOK())return;
 const base=Math.min(...hits.map(h=>h.c.at)),row=Math.min(...hits.map(h=>tracks.indexOf(h.t)));
 clipboard=hits.map(({t,c})=>({clip:{...c},dt:c.at-base,di:tracks.indexOf(t)-row,track:t.id}));
 if(cut)edit(()=>{for(const {t,c} of hits)t.clips.splice(t.clips.indexOf(c),1);setSelection([]);},hits.length===1?'Clip cut. Choose a track and Paste.':hits.length+' clips cut');
 else{status(hits.length===1?'Clip copied':hits.length+' clips copied');syncEdit();}
}
function pasteClip(){
 if(!clipboard||!editOK())return;
 const row=tracks.findIndex(t=>t.id===active);if(row<0)return;
 const fits=clipboard.every(h=>tracks[row+h.di]);
 if(clipboard.some(h=>{const t=fits?tracks[row+h.di]:tracks.find(t=>t.id===h.track);return t&&(t.format==='midi')!==!!h.clip.midi;})){status('Paste MIDI on a MIDI track and audio on an audio track.');return;}
 const base=Math.max(0,editCursor!==null||running?liveEditPoint():quantize(offset));
 edit(()=>{const ids=[];for(const h of clipboard){
  const target=fits?tracks[row+h.di]:tracks.find(t=>t.id===h.track);if(!target)continue;
  const c={...h.clip,cid:++clipSequence,at:base+h.dt};target.clips.push(c);ids.push(c.cid);
 }setSelection(ids);},clipboard.length===1?'Pasted onto '+tracks[row].name:clipboard.length+' clips pasted');
}
function deleteClip(){const hits=selectedClips();if(hits.length)edit(()=>{for(const {t,c} of hits)t.clips.splice(t.clips.indexOf(c),1);setSelection([])},hits.length===1?'Clip removed':hits.length+' clips removed')}
function stepHistory(back){
 const src=back?undoStack:redoStack,dest=back?redoStack:undoStack;
 if(!editOK()||!src.length)return;
 const prior=src.at(-1);
 if(prior.trackOrder){
  src.pop();dest.push({trackOrder:tracks.map(t=>t.id)});
  const order=new Map(prior.trackOrder.map((id,i)=>[id,i]));
  tracks.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
  draw();status(back?'Track order undone.':'Track order redone.');return;
 }
 if(prior.aux){
  const {entry,index,present}=prior.aux;
  if(present&&(auxes.length>=SLOT_COUNT||auxes.some(a=>a.id===entry.id))){status('Free an aux slot before restoring '+entry.name+'.');return;}
  if(!present&&auxRemovalReason(entry)){status('Disconnect any sends and remove inserts before removing '+entry.name+'.');return;}
  src.pop();dest.push({aux:{entry,index,present:!present}});
  if(present){auxes.splice(Math.min(index,auxes.length),0,entry);mixSelected=entry.id;}
  else detachAux(entry);
  syncRouting();draw();if($('mixerDialog').open)renderMixer();
  status(present?entry.name+' restored.':entry.name+' removed.');return;
 }
 src.pop();
 if(prior.insert){
  const {id,i,state}=prior.insert,t=routingData().find(c=>c.id===id),f=t?.fx[i];
  if(!f){syncEdit();status('That insert is no longer in this session.');return;}
  dest.push(insertSnapshot(t,i));
  if(f.type!==state.type){closePluginWindow(pluginKey(t,i));collapsedViewerPlugins.delete(f);}
  Object.assign(f,state);syncRouting();draw();
  if($('mixerDialog').open)renderMixer();
  if($('slotDialog').open&&focusedSlot?.[0]===id&&focusedSlot[2]===i)$('slotDialog').close();
  status((back?'Undid':'Redid')+' insert '+(i+1)+' on '+t.name+'.');
 }else{
  const before=editSnapshot();dest.push(before);restore(prior);
  if(running)queueLiveEdit(before);draw();status(back?'Edit undone':'Edit redone');
 }
}
function zoomBy(dir){stopTouchCoast();const sc=$('scroll'),width=trackWidth(),oldPx=px(),center=(sc.scrollLeft+Math.max(0,sc.clientWidth-width)/2)/oldPx,mouse=timeX(position(),oldPx);const pivot=mouse>=sc.scrollLeft&&mouse<sc.scrollLeft+sc.clientWidth-width?position():center;const screen=oldPx*pivot-sc.scrollLeft;
 const current=oldPx*bar(),next=dir>0?zoomStops.find(v=>v>current+.001):zoomStops.findLast(v=>v<current-.001);
 fitView=false;$('zoom').value=next??(dir>0?zoomStops.at(-1):zoomStops[0]);draw();sc.scrollLeft=Math.max(0,pivot*px()-screen)}
const timeX=(p,z)=>p*z;
let waveItems=[],waveFrame=0,transportScale=0,transportTrackWidth=0,transportX=0,beatCells=[],lastBeat=-1;
const masterSpecCanvas=$('masterSpecCanvas'),masterSpecSeek=$('masterSpecSeek'),masterSpecZoom=$('masterSpecZoom');
const masterSpectrogram=createMasterSpectrogram(), metronome=makeMetronome();
let metroEnabled=false,metroPractice=null;
function tickMetro(){if(!metroEnabled||ringingTail||audio?.state!=='running')return;if(running){const q=activeCueClock(gridPreview,indexAt,beatAt,sig()[0]);metronome.tick(audio,origin,q.indexAt,q.beatAt,q.count);}else if(metroPractice!==null)metronome.tick(audio,metroPractice,t=>t/beat(),i=>i*beat(),sig()[0]);}
const arranged=()=>tracks.flatMap(t=>t.clips);
const playable=()=>{const {sources}=trackSoloPlan(routingData());return tracks.filter(t=>sources.has(t.id)&&t.gain>0).flatMap(t=>t.clips);};
function trackBeat(t,practiceTime=null,animate=running){
 const transport=activeCueClock(gridPreview,indexAt,beatAt,sig()[0]),state=beatReadout(t,transport.indexAt,transport.count);
 const q=practiceTime===null?transport:{indexAt:t=>t/beat(),beatAt:i=>i*beat(),count:sig()[0]};
 const n=q.count,display=practiceTime===null?state:beatReadout(practiceTime,q.indexAt,n),active=display.pre?-1:display.index;
 if(beatCells.length!==n){const holder=$('beatCount');holder.replaceChildren();beatCells=[];for(let j=0;j<n;j++){const cell=E('span');cell.textContent=j+1;holder.append(cell);beatCells.push(cell)}lastBeat=-2;}
 if(lastBeat!==active){for(let j=0;j<n;j++)beatCells[j].classList.toggle('on',j===active);lastBeat=active;}
 const clock=practiceTime??t,at=q.beatAt(display.whole),next=q.beatAt(display.whole+1);
 const holder=$('beatCount'),moving=animate||practiceTime!==null;
 holder.classList.toggle('moving',moving);
 holder.classList.toggle('striking',moving&&active>=0&&beatStrike(clock-at,next-at));
 holder.classList.toggle('downstrike',moving&&active===0);
 return state;
}
let fullWaveCursor=0;
function refreshWaves(){
 const sc=$('scroll');waveFrame=0;const start=performance.now(),scale=px();
 const maxPixels=waveItems.length>=150?384:waveItems.length>=40?768:2048;
 for(;fullWaveCursor<waveItems.length;fullWaveCursor++){
  const {cv,c:original,color,preview}=waveItems[fullWaveCursor],c=preview??original;
  if(c.midi)continue;
  const w=Math.max(2,clipTime(c)*scale),key=[w,sourceTime(c),clipTime(c),color,devicePixelRatio||1,maxPixels].join('|');
  if(cv.dataset.tile!==key){
   cv.hidden=false;
   paintWave(cv,c.buffer,sourceTime(c),clipTime(c),w,0,w,color,maxPixels);
   cv.dataset.tile=key;cv.dataset.fullWave='true';
  }
  if(performance.now()-start>7){fullWaveCursor++;queueWaves();return;}
 }
 const box=sc.getBoundingClientRect(),minimum=box.left+trackWidth(),maximum=minimum+Math.max(0,sc.clientWidth-trackWidth());
 const pinchScale=timelineTouchPair?.zoom!=null?(timelineTouchPair.zoom/bar())/timelineTouchPair.scale:1;
 for(const {el,cv,c:original,color,preview} of waveItems){
  if(!original.midi)continue;
  const c=preview??original,rect=el.getBoundingClientRect();if(rect.bottom<box.top||rect.top>box.bottom)continue;
  const width=rect.width/pinchScale,left=Math.max(0,Math.floor((minimum-rect.left)/pinchScale)),right=Math.min(width,Math.ceil((maximum-rect.left)/pinchScale));
  if(right<=left){cv.hidden=true;continue;}
  cv.hidden=false;const key=width+'|'+left+'|'+right+'|'+color+'|'+(devicePixelRatio||1);
  if(cv.dataset.tile!==key){paintMidi(cv,c.midi,sourceTime(c),clipTime(c),width,left,right,color);cv.dataset.tile=key;}
 }
}
function invalidateFullWaves(){fullWaveCursor=0;queueWaves();}
async function finishImportWaves(){
 // Keep the import state animated while painting batches for offscreen rows.
 while(fullWaveCursor<waveItems.length){queueWaves();await new Promise(requestAnimationFrame);}
}

function queueWaves(){if(!waveFrame)waveFrame=requestAnimationFrame(refreshWaves)}


const position=()=>running?Math.max(offset,audio.currentTime-origin):offset;
const audiblePosition=(frame=performance.now())=>displayTime(audio,frame,origin,offset,{running,capturing:!!recording});
const predictPresentation=makePresentationClock();
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
function mapped(){return followBeat&&beatMap?.length>=2}
function beatAt(i){return mapped()?mappedBeatAt(beatMap,i+beatMapZero,beat()):gridOrigin+i*beat();}
function indexAt(t){return mapped()?mappedIndexAt(beatMap,t,beat())-beatMapZero:(t-gridOrigin)/beat();}
const quantize=t=>snap?Math.max(0,beatAt(Math.round(indexAt(t)))):t;
function linesFor(endTime){const minor=[],major=[],per=sig()[0];for(let i=Math.ceil(indexAt(0));i<Math.min(16000,Math.ceil(indexAt(endTime))+1);i++){const t=beatAt(i);if(t<0)continue;(i%per===0?major:minor).push(Math.round(t*px())+.5);}
 return {minor,major};}
function appendGrid(lane,width,lines,preview=false){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class',preview?'trackedGrid candidateGrid':'trackedGrid');svg.setAttribute('aria-hidden','true');svg.setAttribute('width',width);svg.setAttribute('height','100%');for(const k of ['minor','major']){const g=document.createElementNS('http://www.w3.org/2000/svg','path');g.setAttribute('class',k);g.setAttribute('d',lines[k].map(x=>'M'+x+' 0v200').join(' '));svg.append(g);}lane.append(svg);}

const validGain=t=>t.mute?0:!tracks.some(x=>x.solo)||trackSoloPlan(routingData()).outputs.has(t.id)?t.gain:0;
const trackSamples=new Float32Array(8192), trackHolds=new Map();
const peakDb=amplitude=>amplitude>0?20*Math.log10(amplitude):-Infinity;
const meterPct=db=>limit((db+60)/60,0,1)*100;
function samplePeak(analyser){if(!analyser)return 0;analyser.getFloatTimeDomainData(trackSamples);let peak=0;for(const sample of trackSamples)peak=Math.max(peak,Math.abs(sample));return peak}
function trackMeterChannels(t){
 if(t.kind!=='track')return 2;
 if(t.format==='mono'||t.format==='midi')return 1;
 if(t.format==='stereo')return 2;
 return (t.clips.length?t.clips.every(c=>c.buffer.numberOfChannels===1):t.arm)?1:2;
}
function trackDisplay(t,passive=false){
 const count=trackMeterChannels(t),u=E('div','trackdb'), rails=E('div','dbrails'), ticks=E('div','dbticks'), gr=E('output','track-gr'), parts=[];
 u.dataset.channels=String(count);u.setAttribute('role','group');u.setAttribute('aria-label',t.name+(count===1?' mono':' stereo')+' peak meter, dBFS');
 for(let i=0;i<count;i++){const rail=E('div','dbrail'),fill=E('div','dbfill'),hold=E('div','dbhold');rail.append(fill,hold);rails.append(rail);parts.push({fill,hold});}
 for(const x of [0,-12,-30,-60]){const n=E('span');n.textContent=String(x);n.style.top=(100-meterPct(x))+'%';ticks.append(n)}
 const value=E('output','dbvalue');value.textContent='−∞';value.title='Current sample peak in dBFS; ticks hold recent peaks';
 const reset=control('PK','Reset held peak and clip indicator on '+t.name,()=>{trackHolds.delete(t.id);paint()});reset.classList.add('dbreset');reset.setAttribute('aria-pressed','false');
 const footer=E('div','dbfooter');footer.append(value);if(!passive)footer.append(reset);else {u.classList.add('db-passive');u.onmousedown=e=>e.preventDefault();}u.append(rails,ticks,footer,gr);
 gr.hidden=true;gr.setAttribute('aria-label',t.name+' compressor gain reduction');
 return {u,parts,value,reset,gr,track:t};

}
function drawTrackDb(id,e){
 const n=id==='main'?{meters:[analyserL,analyserR]}:typeof id==='string'?auxMeter(id):nodes.get(id),t=performance.now(), state=trackHolds.get(id)||{hold:[-Infinity,-Infinity],until:[0,0],clip:false,last:t};
 const dt=Math.min(1,(t-state.last)/1000), armed=micTap&&tracks.some(x=>x.id===id&&x.arm);
 const micDb=armed?peakDb(samplePeak(micTap)):-Infinity;
 const measured=armed?[micDb,-Infinity]:running&&n?n.meters.map(a=>peakDb(samplePeak(a))):[-Infinity,-Infinity];
 // A mono strip reports the louder post-insert/fader output rather than summing
 // the panned branches, which would make level and phase appear to change.
 const peaks=e.parts.length===1?[Math.max(...measured)]:measured;
 peaks.forEach((db,i)=>{if(db>=state.hold[i]){state.hold[i]=db;state.until[i]=t+1000;}else if(t>=state.until[i]){state.hold[i]=Math.max(db,state.hold[i]-24*dt);if(state.hold[i]<-80)state.hold[i]=-Infinity;}
 const p=e.parts[i];const h=meterPct(db).toFixed(1)+'%',held=meterPct(state.hold[i]).toFixed(1)+'%',hidden=!Number.isFinite(state.hold[i]);
 if(p.h!==h){p.h=h;p.fill.style.height=h;}if(p.held!==held){p.held=held;p.hold.style.bottom=held;}if(p.hold.hidden!==hidden)p.hold.hidden=hidden;
 if(db>=0)state.clip=true;});
 const instant=Math.max(...peaks),readout=Number.isFinite(instant)?instant.toFixed(1):'−∞';if(e.value.textContent!==readout)e.value.textContent=readout;
 const enabled=e.track.fx.flatMap((slot,i)=>slot.on&&slot.type==='dubcomp'?[i]:[]);
 if(e.gr.hidden!==!enabled.length)e.gr.hidden=!enabled.length;
 if(enabled.length){
  const db=running&&audio?.state==='running'?Math.max(0,...enabled.map(i=>router?.insertEffect(id,i)?.readReduction?.()||0)):0;
  const text=db>.05?'−'+db.toFixed(1)+' dB':'0.0 dB';
  if(e.gr.textContent!==text)e.gr.textContent=text;
  e.gr.classList.toggle('is-reducing',db>.05);
  e.gr.title=e.track.name+' compressor gain reduction: '+text;
 }
 const clip=String(state.clip);if(e.reset.isConnected&&e.reset.getAttribute('aria-pressed')!==clip)e.reset.setAttribute('aria-pressed',clip);if(e.u.dataset.clip!==clip)e.u.dataset.clip=clip;state.last=t;trackHolds.set(id,state);
}
const auxMeterBank=new Map();
function auxMeter(id){
 if(!audio||!router)return null;
 if(auxMeterBank.has(id))return auxMeterBank.get(id);
 const d=[...auxes,...buses].find(x=>x.id===id);if(!d)return null;
 const split=audio.createChannelSplitter(2);router.node(d).post.connect(split);
 const meters=[0,1].map(i=>{const a=audio.createAnalyser();a.fftSize=8192;split.connect(a,i);return a});
 const tap={meters,split};auxMeterBank.set(id,tap);return tap;
}
function paintOutputMeter(el,a){
 const db=peakDb(samplePeak(a)),state=db>=0?'clip':db>=-3?'near':'normal';
 el.value=meterPct(db)/100;
 if(el.dataset.level!==state)el.dataset.level=state;
}
function setAudioMode(wanted){try{if(navigator.audioSession&&navigator.audioSession.type!==wanted)navigator.audioSession.type=wanted;}catch{}}
const micActive=()=>!!mic?.getAudioTracks().some(t=>t.readyState==='live');
let micTap=null,micSource=null,micMute=null,micLoading=null,micPending=null,micModule=null,recWanted=0,recStarting=false;
function makeMonoCheck(ctx){const input=ctx.createGain(),output=ctx.createGain(),split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2),g=[];
 input.connect(split);for(let i=0;i<4;i++){const n=ctx.createGain();n.gain.value=i===0||i===3?1:0;split.connect(n,i%2);n.connect(merge,0,i>>1);g.push(n)}
 merge.connect(output);return{input,output,set(on){g.forEach((n,i)=>n.gain.setTargetAtTime(on?.5:(i===0||i===3?1:0),ctx.currentTime,.01))}}}
let audioSetup=null, playbackHeart=null, stalledPlaybackContext=null;
function resetPlaybackGraphIfStalled(){
 const ctx=stalledPlaybackContext;stalledPlaybackContext=null;
 // Keep microphone worklets and active takes on their original audio graph.
 if(!ctx||audio!==ctx||recording||saving||recStarting||micLoading||micActive())return;
 audio=master=monoNode=analyserL=analyserR=router=audioSetup=null;
 nodes.clear();auxMeterBank.clear();trackHolds.clear();
 void ctx.close().catch(()=>{});
}
function checkPlaybackClock(now=performance.now()){
 if(!running||!audio||recording||saving||recStarting||document.hidden){playbackHeart=null;return false;}
 const ctx=audio,t=ctx.currentTime;
 if(!Number.isFinite(t))return false;
 if(!playbackHeart||playbackHeart.ctx!==ctx||t!==playbackHeart.t){
  playbackHeart={ctx,t,now};return false;
 }
 if(now-playbackHeart.now<1500)return false;
 stalledPlaybackContext=ctx;playbackHeart=null;stop();
 status('Audio stopped advancing. Tap Play to restart playback.');return true;
}

async function init(forMic=false){
 setAudioMode(forMic||micLoading||micActive()?'play-and-record':'playback');
 if(!audio){
  const ctx=new AudioContext({latencyHint:'interactive'});audio=ctx;
  ctx.addEventListener('statechange',()=>{
   if(audio!==ctx||ctx.state==='running'||!running||recording)return;
   stop();status('Audio was interrupted. Tap Play to resume.');
  });
  // Keep the gesture-driven resume ahead of any asynchronous worklet load.
  void ctx.resume().catch(()=>{});
  audioSetup=(async()=>{
   try{await prepareStockDynamics(ctx);}catch(err){
    if(routingData().some(t=>t.fx.some(f=>f.on&&['gate','limiter'].includes(f.type))))throw err;
   }
   if(audio!==ctx)throw Error('Session changed before audio started.');
   master=ctx.createGain();monoNode=makeMonoCheck(ctx);master.connect(monoNode.input);monoNode.output.connect(ctx.destination);
   router=createRouter(ctx,master);router.rebuild(routingData());
   const s=ctx.createChannelSplitter(2);monoNode.output.connect(s);analyserL=ctx.createAnalyser();analyserR=ctx.createAnalyser();analyserL.fftSize=analyserR.fftSize=8192;s.connect(analyserL,0);s.connect(analyserR,1);
  })().catch(err=>{if(audio===ctx){audio=null;router=null;audioSetup=null;}void ctx.close().catch(()=>{});throw err;});
 }
 let timeout;
 try{
  await Promise.race([Promise.all([audioSetup,audio.resume()]),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Browser did not start audio. Open this link in Safari or Chrome and tap Play again.')),3200);})]);
  if(audio?.state!=='running')throw Error('Browser audio did not resume. Tap Play again.');
  return audio;
 }finally{clearTimeout(timeout);}
}
function newTrack(name,format='auto'){const t={format,...stripData(++id,name||'Track '+(tracks.length+1),'track'),color:palette[tracks.length%palette.length],clips:[],gain:1,pan:0,mute:false,solo:false,arm:false};tracks.push(t);if(router&&!importing)router.rebuild(routingData());return t}
function trackNode(t){if(nodes.has(t.id))return nodes.get(t.id);const route=router.node(t),gain=route.output,tap=audio.createGain(),splitter=audio.createChannelSplitter(2);tap.channelCount=2;tap.channelCountMode='explicit';gain.gain.value=validGain(t);route.post.connect(tap);tap.connect(splitter);const meters=[0,1].map(i=>{const a=audio.createAnalyser();a.fftSize=8192;splitter.connect(a,i);return a});const n={gain,meters,pan:route.pan,input:route.clipInput};nodes.set(t.id,n);return n}
let mixOverviewTimer=0;
function mixSwitch(t,k){
 const button=control(k==='solo'?'S':'M',(k==='solo'?'Solo ':'Mute ')+t.name,()=>toggleMix(t,k));
 button.dataset.mixTrack=t.id;button.dataset.mixAction=k;
 button.setAttribute('aria-pressed',String(t[k]));return button;
}
function toggleMix(t,k){
 t[k]=!t[k];
 router?.syncTrackGains(routingData());
 for(const button of document.querySelectorAll('[data-mix-track="'+t.id+'"][data-mix-action="'+k+'"]'))button.setAttribute('aria-pressed',String(t[k]));
 clearTimeout(mixOverviewTimer);mixOverviewTimer=setTimeout(queueMasterOverview,85);
}
function disposeVoice(v,when,fade=0){
 if(!v)return;
 try{if(fade){v.g.gain.cancelScheduledValues(when);v.g.gain.setValueAtTime(1,when);v.g.gain.linearRampToValueAtTime(0,when+fade);}
 v.s.stop(when+fade);}catch{}
 if(!fade){v.s.disconnect();v.g.disconnect();}
}
function prepareVoice(t,c,playhead,fade=0){
 const over=Math.max(0,playhead-c.at);if(over>=clipTime(c))return null;
 const s=audio.createBufferSource(),g=audio.createGain(),id=clipId(c),v={s,g};s.buffer=c.buffer;
 const delay=Math.max(0,c.at-playhead),len=clipTime(c)-over,from=sourceTime(c)+over;
 s.connect(g).connect(trackNode(t).input);
 s.onended=()=>{s.disconnect();g.disconnect();if(scheduled.get(id)===v)scheduled.delete(id);};
 return when=>{
  const at=when+delay;
  if(fade){g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(1,at+Math.min(fade,len));}
  scheduled.set(id,v);s.start(at,from,len);
 };
}
function startVoice(t,c,when,playhead,fade=0){prepareVoice(t,c,playhead,fade)?.(when);}
function tickLiveEdit(){
 const pending=pendingLiveEdit;
 if(!pending||!running||audio.state!=='running'||origin+pending.at>audio.currentTime+.070)return;
 pendingLiveEdit=null;reconcileLiveEdit(pending.prior,Math.max(audio.currentTime+.005,origin+pending.at));
}
// Leave unaffected voices (and transport/metronome clocks) untouched during edits.
function reconcileLiveEdit(previous,when){
 const playhead=Math.max(0,when-origin),prior=new Map();
 for(const [id,clips] of previous.tracks)for(const c of clips)prior.set(c.cid,{id,c});
 const unchanged=(old,t,c)=>old.id===t.id&&old.c.at===c.at&&old.c.buffer===c.buffer&&sourceTime(old.c)===sourceTime(c)&&clipTime(old.c)===clipTime(c);
 const retire=id=>{const voice=scheduled.get(id);if(voice){scheduled.delete(id);disposeVoice(voice,when,.008)}};
 for(const t of tracks)for(const c of t.clips){
  const id=clipId(c),old=prior.get(id);
  if(!old||!unchanged(old,t,c)){retire(id);startVoice(t,c,when,playhead,.008);}
  prior.delete(id);
 }
 for(const id of prior.keys())retire(id);
}
function stopSources(){pendingLiveEdit=null;metronome.clear();for(const v of scheduled.values())disposeVoice(v,audio.currentTime);scheduled.clear();}
const playedAudioContexts=new WeakSet();
function engine(t){
 homeViewPending=false;metroPractice=null;stopSources();ringingTail=false;tailUntil=0;
 if(playedAudioContexts.has(audio))router?.resetTimeEffects?.(routingData());
 const voices=[];for(const tr of tracks)for(const c of tr.clips){const voice=prepareVoice(tr,c,t);if(voice)voices.push(voice);}
 // Build the graph before taking the clock stamp; give the audio worker
 // two render blocks without a device-independent 35 ms start penalty.
 playbackHeart=null;offset=t;const now=audio.currentTime,block=audio.renderQuantumSize||128,when=now+Math.max(.008,2*block/audio.sampleRate);origin=when-t;
 master.gain.cancelScheduledValues(now);master.gain.setValueAtTime(0,now);master.gain.setValueAtTime(1,when);
 for(const start of voices)start(when);
 playedAudioContexts.add(audio);running=true;tickMetro();buttons();paintTransport();}
// Rows stay sorted vertically. Resolve the current pointer in the actual
// scrolled layout without measuring every track on every touch frame.
function timelineRowAt(y){
 const rows=$('tracks').children;
 let lo=0,hi=rows.length;
 while(lo<hi){
  const mid=(lo+hi)>>>1;
  if(rows[mid].getBoundingClientRect().bottom<=y)lo=mid+1;else hi=mid;
 }
 return {rows,row:rows[lo]??null,index:lo};
}
function trackDropTarget(x,y){
 const sc=$('scroll'), b=sc.getBoundingClientRect(), ruler=sc.querySelector('.ruler').getBoundingClientRect();
 if(x<b.left||x>=b.right||y<Math.max(b.top,ruler.bottom)||y>=b.bottom)return null;
 const {rows,row}=timelineRowAt(y);
 if(row){
  const lane=row.children[1];
  if(row.classList.contains('aux-track-row')||row.classList.contains('master-track-row'))return null;
  if(lane?.matches('.lane[data-track]')&&y>=row.getBoundingClientRect().top)
   return {track:tracks.find(t=>t.id===Number(lane.dataset.track)),left:lane.getBoundingClientRect().left,header:x<b.left+trackWidth()};
 }
 const last=rows[tracks.length-1]?.children[1];
 if(last&&y>=last.getBoundingClientRect().bottom)return {track:null,left:last.getBoundingClientRect().left,header:x<b.left+trackWidth()};
 return null;
}
function choose(t){if(active!==t.id)setSelection([]);active=t.id;stripOverride=null;draw()}
let homeViewPending=false,specCue=false,specFollow=false;
function loc(t,fromSpec=false){viewerEpoch++;homeViewPending=false;specCue=specFollow=fromSpec;offset=limit(t,0,end());if(running){engine(offset);paintTransport();}paint()}
function stop(){playGeneration++;homeViewPending=false;recWanted++;recStarting=false;if(!recording)micPending?.cancel();if(running)offset=audiblePosition();running=false;metroPractice=null;ringingTail=false;tailUntil=0;stopSources();if(master&&audio){master.gain.cancelScheduledValues(audio.currentTime);master.gain.setTargetAtTime(0,audio.currentTime,.003);}if(recording&&!saving){recording.finishedAt=Date.now();saving=true;worklet.port.postMessage('stop');status('Finishing local recording…')}else if(pendingBeat&&!recording)applyBeatResult(pendingBeat);buttons();paint();if(heavyOverviewDeferred)queueMasterOverview();if(trackoutAnalysisPending&&!recording)setTimeout(()=>{if(trackoutAnalysisPending&&!running)void analyzeTrackouts();},600)}
function paintEditCursor(){
 const sc=$('scroll');sc.style.setProperty('--edit-cursor-x',(editCursor??0)*transportScale+'px');clipPlayhead(sc);
}
function setEditCursor(at,announce=true){
 editCursor=limit(quantize(at),0,end());paintEditCursor();
 if(announce)status('Edit cursor at '+clockTime(editCursor,3));
 return editCursor;
}
function appendEditMarker(container){
 const marker=E('div','edit-cursor');marker.setAttribute('aria-hidden','true');container.append(marker);
}
function selectLaneTime(track,at){
 active=track;stripOverride=null;setSelection([]);setEditCursor(at);draw();
}
function control(name,label,fn){const b=E('button');b.textContent=name;b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;return b}
function buttons(){
 const captureOn=!!recording?.confirmed&&!saving;
 $('rec').disabled=saving||recStarting;$('rec').setAttribute('aria-pressed',String(captureOn));$('rec').setAttribute('aria-label',recording?'Stop recording':'Record');
 $('play').disabled=saving||recStarting||!!recording;$('play').dataset.running=String(running);$('play').dataset.capture=String(captureOn);$('play').setAttribute('aria-label',captureOn?'Recording':running?'Stop':'Play');$('play').title=captureOn?'Recording · press Enter to finish':running?'Stop (Enter)':'Play (Space)';
 $('recordState').hidden=!captureOn;document.querySelector('.glass-transport').classList.toggle('has-recording',captureOn);
 for(const strip of document.querySelectorAll('[data-track-strip]'))strip.classList.toggle('is-recording',captureOn&&Number(strip.dataset.trackStrip)===recording.track.id);
 $('home').disabled=!!recording;$('import').disabled=$('importBtn').disabled=!!recording||saving||importing;$('signalGenBtn').disabled=!editOK();$('mic').disabled=!!micLoading||!!worklet||saving;$('export').disabled=!editOK();
 $('analyzeBtn').disabled=beatBusy;$('reviewGrid').disabled=!!recording;$('applyGrid').disabled=!!recording;$('beatFollow').setAttribute('aria-pressed',String(followBeat));$('beatFollow').textContent=gridPinned?'Unpin grid':followBeat?'Follow beat':'Fixed grid';syncEdit();
}

function reorderTrack(t,idx,focus){
 if(!editOK())return;
 const from=tracks.indexOf(t);
 if(from<0||idx<0||idx>=tracks.length||idx===from)return;
 pushEditHistory({trackOrder:tracks.map(row=>row.id)});
 tracks.splice(from,1);tracks.splice(idx,0,t);
 draw();if(focus)$('tracks').querySelector('[data-track-strip="'+t.id+'"]')?.focus({preventScroll:true});
 status(t.name+' moved to track '+(idx+1)+'.');
}
let trackHeaderDrag=null;
function wireTrackReorder(left,row,t){
 const action='.clip,button,input,select,textarea,a,[role=slider],[contenteditable]';
 const sc=$('scroll');
 function begin(e,fromLane=false){
  if(trackHeaderDrag||!e.isPrimary||e.button!==0||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey||!editOK()||pageZoomed()||(!fromLane&&e.target.closest(action))||tracks.length<2)return;
  const touch=e.pointerType==='touch',pan=touch&&!fromLane?beginTouchPan(e):null,startLeft=sc.scrollLeft,startTop=sc.scrollTop;
  let started=false,marked=null,lift=null,targetIndex=-1,x=e.clientX,y=e.clientY,frame=0,lastScroll=0,armed=!touch,panning=false,holdTimer=0;
  if(touch)holdTimer=setTimeout(()=>{armed=true;row.setAttribute('data-touch-reorder-ready','');},TOUCH_ROW_HOLD_MS);
  const initial=row.getBoundingClientRect(),grabOffset=e.clientY-initial.top;
  function liftRow(){
   const box=sc.getBoundingClientRect(),header=left.getBoundingClientRect(),lane=row.children[1],laneBox=lane.getBoundingClientRect();
   lift=E('div','track-row-lift');lift.setAttribute('aria-hidden','true');lift.inert=true;
   const strip=left.cloneNode(true);strip.removeAttribute('data-track-strip');
   const view=E('div','track-lift-window'),visual=lane.cloneNode(true);
   const originals=lane.querySelectorAll('canvas');
   visual.querySelectorAll('canvas').forEach((copy,i)=>{
    const src=originals[i],bounds=src.getBoundingClientRect();
    if(bounds.left<box.right&&bounds.right>header.right&&src.width&&src.height)copy.getContext('2d').drawImage(src,0,0);
   });
   strip.style.width=header.width+'px';visual.style.marginLeft=(laneBox.left-header.right)+'px';
   for(const node of [strip,visual])for(const el of [node,...node.querySelectorAll('[id]')])el.removeAttribute('id');
   view.append(visual);lift.append(strip,view);document.body.append(lift);
   lift.style.left=header.left+'px';lift.style.width=Math.max(header.width,box.right-header.left)+'px';
   moveLift();
  }
  function moveLift(){if(lift)lift.style.transform='translateY('+(y-grabOffset)+'px)';}
  const from=tracks.indexOf(t);
  function mark(){
   marked?.removeAttribute('data-track-drop');marked=null;targetIndex=-1;
   const bounds=sc.getBoundingClientRect(),top=Math.max(bounds.top,sc.querySelector('.ruler').getBoundingClientRect().bottom);
   if(x<bounds.left||x>bounds.right||y<top-4||y>bounds.bottom+8)return;
   const {rows,row,index}=timelineRowAt(y),n=tracks.length;
   const r=row?.getBoundingClientRect();
   const slot=Math.min(n,index+(r&&y>=(r.top+r.bottom)/2?1:0));
   targetIndex=slot>from?slot-1:slot;
   if(targetIndex===from||!n)return;
   marked=rows[Math.min(slot,n-1)];marked?.setAttribute('data-track-drop',slot===n?'after':'before');
  }
  function scrollTrack(now){
   if(!started)return;
   const box=sc.getBoundingClientRect(),top=Math.max(box.top,sc.querySelector('.ruler').getBoundingClientRect().bottom);
   if(x>=box.left&&x<=box.right&&y>=top-4&&y<=box.bottom+8&&now-lastScroll>=16){
    const n=y<top+24?-9:y>box.bottom-24?9:0;
    if(n){sc.scrollTop+=n;mark();}
    lastScroll=now;
   }
   frame=requestAnimationFrame(scrollTrack);
  }
  function move(v){
   if(v.pointerId!==e.pointerId)return;
   x=v.clientX;y=v.clientY;
   if(!started){
    const dx=Math.abs(x-e.clientX),dy=Math.abs(y-e.clientY);
    if(touch&&(panning||(!armed&&Math.hypot(dx,dy)>=TOUCH_SCROLL_SLOP))){
     if(fromLane){finish(null,false);return;}
     if(!panning){panning=true;clearTimeout(holdTimer);row.removeAttribute('data-touch-reorder-ready');try{left.setPointerCapture(e.pointerId);}catch{}}
     sc.scrollLeft=startLeft+e.clientX-x;sc.scrollTop=startTop+e.clientY-y;sampleTouchPan(pan,v);
     suppressTimelineTapUntil=performance.now()+350;if(v.cancelable)v.preventDefault();return;
    }
    if(fromLane&&dx>=7&&dx>dy){finish(null,false);return;}
    if(!armed||dy<6||dy<dx)return;
    if(fromLane&&marquee?.id===e.pointerId){
     marquee.box?.remove();marquee=null;
     if(sc.hasPointerCapture(e.pointerId))sc.releasePointerCapture(e.pointerId);
    }
    started=true;liftRow();row.classList.add('track-reorder-source');
    try{left.setPointerCapture(e.pointerId)}catch{}
    frame=requestAnimationFrame(scrollTrack);
   }
   if(v.cancelable)v.preventDefault();moveLift();mark();
  }
  function finish(v,commit){
   if(v?.pointerId!==undefined&&v.pointerId!==e.pointerId||v?.type==='lostpointercapture'&&v.target!==left)return;
   const applied=started;
   if(applied&&commit){x=v.clientX;y=v.clientY;mark();}
   const dest=targetIndex;
   if(panning&&commit&&v)coastTouchPan(pan,v);
   clearTimeout(holdTimer);row.removeAttribute('data-touch-reorder-ready');
   started=false;lift?.remove();cancelAnimationFrame(frame);row.classList.remove('track-reorder-source');marked?.removeAttribute('data-track-drop');
   window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerup',up,true);
   window.removeEventListener('pointercancel',cancel,true);window.removeEventListener('keydown',escape,true);
   window.removeEventListener('blur',cancel);left.removeEventListener('lostpointercapture',cancel);
   trackHeaderDrag=null;
   if(left.hasPointerCapture(e.pointerId))left.releasePointerCapture(e.pointerId);
   if(applied||panning){
    const block=(click)=>{click.preventDefault();click.stopImmediatePropagation();};
    window.addEventListener('click',block,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',block,true),0);
    if(applied&&commit&&dest>=0)reorderTrack(t,dest,true);
   }
  }
  const up=v=>finish(v,true),cancel=v=>finish(v,false);
  const escape=v=>{if(v.key==='Escape'&&started){v.preventDefault();finish(v,false);}};
  trackHeaderDrag={cancel:()=>finish(null,false)};
  window.addEventListener('pointermove',move,{capture:true,passive:false});window.addEventListener('pointerup',up,true);
  window.addEventListener('pointercancel',cancel,true);window.addEventListener('keydown',escape,true);
  window.addEventListener('blur',cancel);left.addEventListener('lostpointercapture',cancel);
 }
 left.addEventListener('pointerdown',begin);
 row.beginEmptyTrackDrag=e=>begin(e,true);
}
function paintZoomRuler(w,grid,tracing){
 const ticks=$('ticks');ticks.style.cssText='width:'+w+'px;position:relative';ticks.replaceChildren();headBars=[];
 ticks.dataset.barOneSeconds=String(beatAt(0));ticks.setAttribute('aria-label',rulerMode==='time'?'Timeline ruler in minutes and seconds':'Timeline ruler in bars and beats');ticks.style.borderTop='1px solid var(--border)';
 for(let i=0;i<16000;i++){const time=tracing&&rulerMode==='bars'?beatAt(i*sig()[0]):grid.origin+i*grid.major;if(time*transportScale>=w)break;const n=E('span','mark');n.style.left=(time*transportScale+5)+'px';n.textContent=rulerMode==='time'?clockTime(time,grid.places):String(i+1).padStart(3,'0');ticks.append(n)}
 if(gridPinned&&Number.isFinite(gridPinAt)&&gridPinAt>=0&&gridPinAt*transportScale<w){
  const flag=E('span','grid-anchor-flag');flag.style.left=gridPinAt*transportScale+'px';
  flag.dataset.time=String(gridPinAt);flag.setAttribute('role','img');flag.setAttribute('aria-label','Grid anchor at '+clockTime(gridPinAt,3));ticks.append(flag);
 }
 const h=E('div','head');ticks.append(h);headBars.push(h);appendEditMarker(ticks);
}
function relayoutTimelineZoom(){
 transportScale=px();transportTrackWidth=trackWidth();
 const grid=gridSpec(),duration=end(),w=Math.ceil(duration*transportScale),tracing=mapped()||gridPinned;
 const lines=tracing?linesFor(duration):null,preview=gridPreview?makeCandidateLines(gridPreview.clock,duration):null;
 const step=transportScale,barW=grid.major*step;
 paintZoomRuler(w,grid,tracing);
 function gridPaths(lane,values,alternate){
  const svg=lane.querySelector(alternate?'svg.candidateGrid':'svg.trackedGrid:not(.candidateGrid)');
  if(!svg||!values)return;
  svg.setAttribute('width',w);
  for(const k of ['minor','major'])svg.querySelector('.'+k+' path')?.setAttribute('d',values[k].map(x=>'M'+x+' 0v200').join(' '));
 }
 for(const lane of $('tracks').querySelectorAll('.lane[data-track]')){
  lane.style.cssText='width:'+w+'px;--beat:'+step*grid.minor+'px;--bar:'+barW+'px;--origin:'+grid.origin*step+'px';
  gridPaths(lane,lines,false);gridPaths(lane,preview,true);
 }
 for(const wave of waveItems){
  const w=Math.max(2,clipTime(wave.c)*step);wave.el.style.left=wave.c.at*step+'px';wave.el.style.width=w+'px';
  // Stretch the already rendered image immediately; refine in chunks later.
  if(!wave.c.midi&&wave.cv.dataset.fullWave)wave.cv.style.width=w+'px';
 }
 paintEditCursor();syncEdit();invalidateFullWaves();scheduleLocalRecovery();
}
function draw(){
 transportScale=px();transportTrackWidth=trackWidth();
 const w=Math.ceil(end()*transportScale),grid=gridSpec(),majorWidth=grid.major*transportScale,tracing=mapped()||gridPinned,lines=tracing?linesFor(end()):null,previewLines=gridPreview?makeCandidateLines(gridPreview.clock,end()):null;
 outlines=[];paintZoomRuler(w,grid,tracing);
 const wrap=$('tracks'),priorWaves=new Map(waveItems.map(w=>[clipId(w.c),w]));trackHeaderDrag?.cancel();wrap.replaceChildren();waveItems=[];fullWaveCursor=0;
 for(const t of tracks){
  const row=E('div','row');row.id='track-'+t.id;if(t.format==='midi')row.dataset.midiTrack='true';const left=E('div','track'+(active===t.id?' sel':'')), mix=E('div','mix'), name=E('input'), nameLabel=E('span','track-name-label');
  const selectTrack=()=>{
   if(active!==t.id){setSelection([]);for(const c of $('tracks').querySelectorAll('.clip.selected'))c.classList.remove('selected');syncEdit();}
   active=t.id;stripOverride=null;renderViewerStrip();
   for(const strip of $('tracks').querySelectorAll('.track[data-track-strip]')){
    const on=strip===left;strip.classList.toggle('sel',on);if(on)strip.setAttribute('aria-current','true');else strip.removeAttribute('aria-current');
   }
  };
  left.dataset.trackStrip=t.id;left.tabIndex=0;left.setAttribute('aria-label','Select '+t.name);if(active===t.id)left.setAttribute('aria-current','true');
  left.onclick=e=>{if(!e.target.closest('button,input,select'))selectTrack();};
  left.setAttribute('aria-keyshortcuts','Alt+ArrowUp Alt+ArrowDown F2');
  left.onkeydown=e=>{
   if(e.target!==left)return;
   if(e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();reorderTrack(t,tracks.indexOf(t)+(e.key==='ArrowUp'?-1:1),true);return;
   }
   if(e.key==='F2'){e.preventDefault();renameTrack();return;}
   if(e.key==='Enter'||e.key===' '){e.preventDefault();selectTrack();}
  };
  wireTrackReorder(left,row,t);
  name.type='text';name.value=t.name;name.hidden=true;name.setAttribute('aria-label','Track name: '+t.name);
  nameLabel.textContent=t.name;
  function renameTrack(){if(!editOK())return;selectTrack();nameLabel.hidden=true;name.hidden=false;name.focus();name.select();}
  nameLabel.ondblclick=e=>{e.preventDefault();renameTrack();};
  name.onblur=()=>{
   t.name=name.value.trim()||'Track '+t.id;name.value=t.name;nameLabel.textContent=t.name;
   name.setAttribute('aria-label','Track name: '+t.name);left.setAttribute('aria-label','Select '+t.name);
   name.hidden=true;nameLabel.hidden=false;renderViewerStrip();
  };
  name.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();if(e.key==='Escape')name.value=t.name;name.blur();left.focus();}};
  const m=mixSwitch(t,'mute'),s=mixSwitch(t,'solo');
  const a=control('R',(t.arm?'Disarm ':'Arm ')+t.name,()=>{void armTrack(t)});a.classList.add('record');
  for(const [btn,on] of [[m,t.mute],[s,t.solo],[a,t.arm]])btn.setAttribute('aria-pressed',on);
  const pan=rotary(t,'Pan',-100,100,1,()=>Math.round(t.pan*100),v=>v===0?'C':Math.abs(v)+(v<0?' L':' R'),v=>{t.pan=v/100;if(nodes.has(t.id))router.setPan(t.id,t.pan);queueMasterOverview()},0);
  const vol=verticalFader(t,3.5,()=>Math.max(-60,20*Math.log10(t.gain)),v=>{t.gain=v<=-60?0:10**(v/20);router?.syncTrackGains(routingData());refreshChannelFaders(t.id);queueMasterOverview()},true);
  const db=trackDisplay(t), strip=E('div','chstrip'), knobs=E('div','knobs');outlines.push([t.id,db]);mix.append(m,s);if(t.format!=='midi')mix.append(a);knobs.append(pan);
  strip.append(nameLabel,name,mix);left.append(strip,knobs,inlineSlots(t),vol,db.u);
  const lane=E('div','lane'+(tracing?' mapped':''));lane.dataset.track=t.id;lane.style.cssText='width:'+w+'px;--beat:'+px()*grid.minor+'px;--bar:'+majorWidth+'px;--origin:'+grid.origin*px()+'px';lane.onclick=e=>{if(e.target!==lane||recording||performance.now()<suppressTimelineTapUntil)return;selectLaneTime(t.id,(e.clientX-lane.getBoundingClientRect().left)/px())};
  if(tracing)appendGrid(lane,w,lines);if(previewLines)appendGrid(lane,w,previewLines,true);
  for(const c of t.clips){const clip=E('div','clip'+(isSelected(clipId(c))?' selected':''));clip.dataset.clipId=clipId(c);clip.tabIndex=0;clip.setAttribute('role','button');clip.setAttribute('aria-pressed',String(isSelected(clipId(c))));clip.setAttribute('aria-label',c.midi?'MIDI clip '+c.name+', '+c.midi.events.length+' notes':'Audio clip '+c.name+' · '+(c.buffer.numberOfChannels===1?'Mono':'Stereo, left and right'));if(c.midi)clip.classList.add('midi-clip');const light=pearl[(t.id-1)%pearl.length];clip.style.cssText='left:'+c.at*px()+'px;width:'+Math.max(2,clipTime(c)*px())+'px;--clip-dark:'+t.color+';--clip-light:'+light;const n=E('span');n.textContent=c.name;const previousWave=priorWaves.get(clipId(c));const cv=previousWave?.c.buffer===c.buffer?previousWave.cv:E('canvas','clipwave');const color=document.documentElement.dataset.finish==='pearl'?light:t.color;const wave={el:clip,cv,c,color,preview:null};waveItems.push(wave);clip.append(n,cv);addClipTrimHandles(clip,c,t,wave);
   function focusClip(redraw){setSelection([clipId(c)]);active=t.id;stripOverride=null;if(redraw)draw();else{paintSelection();renderViewerStrip();}}
   clip.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(e.shiftKey)toggleClipSelection(clipId(c));else focusClip(false);}};
   clip.onpointerdown=e=>{
    if(e.button!==0||!clipDragOK()||timelineTouchPair)return;e.stopPropagation();
    if(e.shiftKey){toggleClipSelection(clipId(c));return}
    const multiTouchEligible=e.pointerType==='touch';
    let cohort=selectedClips(),inGroup=isSelected(clipId(c))&&cohort.length>1;
    const x=e.clientX,y=e.clientY,start=c.at,p=px(),rect=clip.getBoundingClientRect(),grip=(x-rect.left)/p,sc=$('scroll'),left=sc.scrollLeft;
    const pressed=performance.now(),top=sc.scrollTop,hold=multiTouchEligible?TOUCH_CLIP_HOLD_MS:TIMELINE_HOLD_MS,travel=multiTouchEligible?TOUCH_SCROLL_SLOP:6;
    let moved=false,navigating=false;const pan=beginTouchPan(e);clip.setPointerCapture(e.pointerId);
    const ready=multiTouchEligible?setTimeout(()=>{
     if(!navigating&&!moved&&clip.hasPointerCapture(e.pointerId)&&clipDragOK())clip.classList.add('drag-ready');
    },hold):null;
    function endDrag(){
     clearTimeout(ready);clip.classList.remove('drag-ready');
     clip.onpointermove=null;clip.onlostpointercapture=null;dragging=false;
     if(multiTouchEligible&&cancelTouchClipDrag===cancelForSwipe)cancelTouchClipDrag=null;
     lane.classList.remove('clip-in-flight');clip.style.transform='';clip.classList.remove('dragging');queueWaves();clearSpectrogramMovePreview();
    }
    function cancelForSwipe(){
     clip.onpointerup=null;endDrag();
     try{if(clip.hasPointerCapture(e.pointerId))clip.releasePointerCapture(e.pointerId);}catch{}
    }
    if(multiTouchEligible)cancelTouchClipDrag=cancelForSwipe;
    clip.onlostpointercapture=endDrag;
    clip.onpointermove=v=>{
     if(timelineTouchPair)return;
     const dx=v.clientX-x,dy=v.clientY-y;
     if(!moved&&!navigating&&Math.hypot(dx,dy)>=travel){
      const quickSideways=multiTouchEligible&&Math.abs(dx)>=5&&Math.abs(dx)>=Math.abs(dy)*1.3;
      const held=performance.now()-pressed>=hold;
      const vertical=multiTouchEligible&&Math.abs(dy)>=TOUCH_SCROLL_SLOP&&Math.abs(dy)>=Math.abs(dx)*1.1;
      if(multiTouchEligible&&!held&&!quickSideways&&!vertical&&Math.hypot(dx,dy)<8)return;
      clearTimeout(ready);clip.classList.remove('drag-ready');
      if(multiTouchEligible&&!held&&!quickSideways)navigating=true;
      else{if(!isSelected(clipId(c)))focusClip(false);cohort=selectedClips();inGroup=cohort.length>1;moved=true;}
     }
     if(navigating){suppressTimelineTapUntil=performance.now()+350;sc.scrollLeft=left-dx;sc.scrollTop=top-dy;sampleTouchPan(pan,v);return;}
     if(!moved)return;dragging=true;lane.classList.add('clip-in-flight');const shift=v.clientX-x+sc.scrollLeft-left;clip.style.transform='translate('+shift+'px,'+(v.clientY-y)+'px)';clip.classList.add('dragging');queueWaves();if(!inGroup){const dest=trackDropTarget(v.clientX,v.clientY);if(dest?.track){const raw=(v.clientX-dest.left)/p-grip,keep=dest.header||Math.abs(shift)<5;const at=keep?start:Math.max(0,running&&Math.max(start+clipTime(c),raw+clipTime(c))>editPosition()?beatAt(Math.round(indexAt(raw))):quantize(raw));previewSpectrogramMove(t,c,dest.track,at);}}};
    clip.onpointerup=v=>{endDrag();
      if(navigating||timelineTouchPair){if(!timelineTouchPair)coastTouchPan(pan,v);return;}
      if(moved){
       if(!clipDragOK())return;
       const dest=trackDropTarget(v.clientX,v.clientY);
       if(!dest){status('Drop on an audio row or below the last audio track');return;}
       const raw=(v.clientX-dest.left)/p-grip,keepTime=dest.header||Math.abs(v.clientX-x+sc.scrollLeft-left)<5;
       const next=keepTime?start:Math.max(0,running&&Math.max(start+clipTime(c),raw+clipTime(c))>editPosition()?beatAt(Math.round(indexAt(raw))):quantize(raw));
       if(dest.track===t&&Math.abs(next-start)<1e-7)return;
       if(inGroup){
        const changeRow=dest.track?tracks.indexOf(dest.track)-tracks.indexOf(t):Infinity;
        if(!cohort.every(h=>{const target=tracks[tracks.indexOf(h.t)+changeRow];return target&&(target.format==='midi')===!!h.c.midi;})){status('That move would put a selected clip outside the audio tracks.');return}
        let delta=next-start;
        const first=Math.min(...cohort.map(h=>h.c.at));if(first+delta<0){status('That move would put a selected clip before the timeline start.');return}
        edit(()=>{for(const h of cohort){
         const target=tracks[tracks.indexOf(h.t)+changeRow];h.t.clips.splice(h.t.clips.indexOf(h.c),1);
         target.clips.push({...h.c,at:h.c.at+delta});
        }active=dest.track.id;},cohort.length+' clips moved together');
        return;
       }
       let movedClip,target=dest.track;
       if(target&&(target.format==='midi')!==!!c.midi){status('Move MIDI to a MIDI track and audio to an audio track.');return;}
       if(!target)target=newTrack(undefined,c.midi?'midi':'auto');
       const move=()=>{t.clips.splice(t.clips.indexOf(c),1);movedClip={...c,at:next};target.clips.push(movedClip);active=target.id;};
       edit(move,'Moved to '+target.name+(running?' · playback continues':''));
       if(target===instrumentalTrack()&&t!==target&&!barOneEstablished&&!gridPinned)void beatCheck(movedClip);
      }else{if(!inGroup)focusClip(false);setEditCursor(c.at+grip);}
    };
    clip.onpointercancel=endDrag;
   };
   lane.append(clip);}
  if(recording?.confirmed&&!saving&&recording.track===t){const region=E('div','capture-region');region.setAttribute('aria-hidden','true');region.style.left=recording.at*px()+'px';const text=E('span','capture-label');text.textContent='RECORDING';region.append(text,E('canvas','capture-wave'));lane.append(region);}
  const line=E('div','head');lane.append(line);headBars.push(line);appendEditMarker(lane);row.append(left,lane);wrap.append(row);
 }
 for(const aux of auxes){
  const row=E('div','row aux-track-row'),left=E('div','track masterrow'),strip=E('div','chstrip'),label=E('strong'),knobs=E('div','knobs'),db=trackDisplay(aux),lane=E('div','masterLane aux-return-lane');
  row.id=aux.id;label.textContent=aux.name;strip.append(label,control('Mixer','Open '+aux.name+' mixer controls',()=>openMixer(aux.id)));
  const fader=verticalFader(aux,12,()=>aux.level,v=>{aux.level=v;syncRouting();refreshChannelFaders(aux.id)});
  left.append(strip,knobs,inlineSlots(aux),fader,db.u);outlines.push([aux.id,db]);
  lane.style.width=w+'px';const hint=E('span');hint.textContent='Aux return · receives post-fader sends';lane.append(hint);row.append(left,lane);wrap.append(row);
 }
 const mainRow=E('div','row master-track-row'), mast=E('div','track masterrow'), group=E('div','chstrip'), lab=E('strong'), controls=E('div','knobs'), db=trackDisplay(mainStrip), area=E('div','masterLane');
 lab.textContent=mainStrip.name;group.append(lab,control('Mixer','Open Main Master mixer controls',()=>openMixer('main')));
 const gain=verticalFader(mainStrip,3.5,()=>mainStrip.level,v=>{mainStrip.level=v;syncRouting();refreshChannelFaders(mainStrip.id)});
 mast.append(group,controls,inlineSlots(mainStrip),gain,db.u);outlines.push(['main',db]);
 area.style.width=w+'px';area.setAttribute('aria-hidden','true');mainRow.append(mast,area);wrap.append(mainRow);
 renderViewerStrip();renderFxRack();for(const w of pluginWindows.values())renderPluginWindow(w);buttons();paintEditCursor();paint();queueWaves();queueMasterOverview();queueStemGridAudit();scheduleLocalRecovery();
}
function paintMasterSpecPlayhead(t){
 const span=overviewSpan||sessionTail();
 const selected=masterSpecZoom.value==='custom'?specZoomSeconds:+masterSpecZoom.value;
 if(running&&!specWasRunning&&specPin&&!specPinch&&(t<specPin.start||t>specPin.start+selected))specPin=null;
 specWasRunning=running;
 const pinned=specScrub?.start??specPinch?.start??(specPin?specPin.start+t-specPin.time:undefined);
 const view=spectrogramWindow(span,selected,t,masterSpecCanvas.clientWidth,pinned);
 masterSpectrogram.paint(masterSpecCanvas,span,masterOverviewNote,view);
 const ready=masterSpecCanvas.dataset.ready==='true'&&view.span>0;
 if(masterSpecSeek.hidden!==!ready)masterSpecSeek.hidden=!ready;
 if(!ready)return;
 const ahead=t<view.start-.02||t>view.start+view.span+.02,seconds=limit(t,0,span);
 $('masterSpecPlayhead').hidden=ahead;
 $('masterSpecPlayhead').style.left=(limit((seconds-view.start)/view.span,0,1)*100)+'%';
 if(masterSpecSeek.getAttribute('aria-valuemax')!==String(span))masterSpecSeek.setAttribute('aria-valuemax',String(span));
 const value=seconds.toFixed(1);
 if(masterSpecSeek.getAttribute('aria-valuenow')!==value){
  masterSpecSeek.setAttribute('aria-valuenow',String(Math.min(span,+value)));
  masterSpecSeek.setAttribute('aria-valuetext',clockTime(seconds));
 }
}
let specScrub=null,specZoomSeconds=0,specPinch=null,specPin=null,specTouchBlocked=false,specWasRunning=false;
const specTouches=new Map();
function specPair(){
 const [a,b]=[...specTouches.values()];
 if(!a||!b)return null;
 const rect=masterSpecSeek.getBoundingClientRect();
 return {gap:Math.hypot(a.x-b.x,a.y-b.y),fraction:rect.width?limit(((a.x+b.x)*.5-rect.left)/rect.width,0,1):.5};
}
function setPinchZoom(span,total,start){
 const option=masterSpecZoom.querySelector('option[value=custom]');
 specZoomSeconds=span;
 if(total-span<.015){masterSpecZoom.value='0';return;}
 option.textContent=(span>=10?span.toFixed(0):span.toFixed(1))+' s';
 masterSpecZoom.value='custom';
 specPinch.start=limit(start,0,total-span);
}
function specTime(e){
 if(recording||recStarting||masterSpecSeek.hidden)return null;
 const r=masterSpecSeek.getBoundingClientRect(),span=Number(masterSpecCanvas.dataset.windowSpan),start=Number(masterSpecCanvas.dataset.timelineOffset)||0;
 return r.width&&span>0?limit(start+limit((e.clientX-r.left)/r.width,0,1)*span,0,end()):null;
}
masterSpecSeek.onpointerdown=e=>{
 if(e.button!==0||recording||recStarting||masterSpecSeek.hidden)return;
 if(e.pointerType==='touch'){
  specTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  masterSpecSeek.setPointerCapture(e.pointerId);
  if(specTouches.size>=2){
   specScrub=null;specTouchBlocked=true;
   if(specTouches.size===2&&!specPinch){
    const pair=specPair(),span=Number(masterSpecCanvas.dataset.windowSpan),start=Number(masterSpecCanvas.dataset.timelineOffset)||0;
    if(pair&&span>0)specPinch={gap:Math.max(12,pair.gap),span,start,anchor:start+pair.fraction*span};
   }
   paintTransport();return;
  }
  if(specTouchBlocked)return;
 }else if(!e.isPrimary||specTouches.size)return;
 if(specScrub)return;
 const time=specTime(e);if(time===null)return;
 if(e.pointerType!=='touch')masterSpecSeek.setPointerCapture(e.pointerId);
 specScrub={id:e.pointerId,time,start:Number(masterSpecCanvas.dataset.timelineOffset)||0};paintTransport();
};
masterSpecSeek.onpointermove=e=>{
 if(specTouches.has(e.pointerId)){
  specTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(specTouchBlocked){
   const pair=specPair(),p=specPinch,total=Number(masterSpecCanvas.dataset.span);
   if(!pair||!p||total<=0||specTouches.size!==2)return;
   const span=limit(p.span*p.gap/Math.max(12,pair.gap),Math.min(3,total),total);
   setPinchZoom(span,total,p.anchor-pair.fraction*span);
   paintTransport();return;
  }
 }
 if(specScrub?.id!==e.pointerId)return;
 const time=specTime(e);if(time===null)return;
 specScrub.time=time;specScrub.moved=true;paintTransport();
};
function finishSpecScrub(e,commit){
 if(specTouches.delete(e.pointerId)&&specTouchBlocked){
  if(specTouches.size<2&&specPinch){
   const t=audiblePosition(),span=specZoomSeconds,start=specPinch.start;
   if(masterSpecZoom.value==='custom'){
    // Keep the point under the fingers on release. If playback is already
    // outside that window, resume normal follow as soon as it is running.
    specPin=running&&(t<start||t>start+span)?null:{start,time:t};
   }else specPin=null;
   specPinch=null;
  }
  if(!specTouches.size)specTouchBlocked=false;
  paintTransport();return;
 }
 if(specScrub?.id!==e.pointerId)return;
 const time=commit?specScrub.time:null;
 specScrub=null;
 if(time!==null)cueSpecTime(time);else paintTransport();
}
function cueSpecTime(time){
 // Seek a playing transport immediately without changing its Play/Pause
 // state. The exact last frame of the song has no source audio left.
 if(running&&sessionTail()>0&&time>=sessionTail()-1e-6)stop();
 specPin=null;loc(time,true);revealScrubTime(time);
}
masterSpecSeek.onpointerup=e=>finishSpecScrub(e,true);
masterSpecSeek.onpointercancel=masterSpecSeek.onlostpointercapture=e=>finishSpecScrub(e,false);
masterSpecSeek.onkeydown=e=>{
 if(recording||recStarting||masterSpecSeek.hidden)return;
 const span=Number(masterSpecCanvas.dataset.span),step=e.shiftKey?5:1,t=audiblePosition();
 const next={Home:0,End:span,ArrowLeft:t-step,ArrowRight:t+step,ArrowDown:t-step,ArrowUp:t+step}[e.key];
 if(next===undefined)return;e.preventDefault();e.stopPropagation();cueSpecTime(limit(next,0,span));
};
masterSpecZoom.onchange=()=>{specPin=null;paintMasterSpecPlayhead(specScrub?.time??audiblePosition());};
function paintTransport(frame=performance.now(),now=performance.now()){
 const target=running?predictPresentation(frame,now):now;
 // Interpolate the moving heads for the next frame, but do not forecast
 // discrete beat changes. The counter follows the audio already at output.
 const flags={running,capturing:!!recording};
 const endVisible=!recording&&(ringingTail||specCue)?sessionTail():Infinity;
 const heard=specScrub?.time??Math.min(endVisible,displayTime(audio,now,origin,offset,flags));
 const t=specScrub?.time??Math.min(endVisible,presentationTime(audio,target,now,origin,offset,flags));
 const practice=!running&&metroEnabled&&metroPractice!==null&&audio?.state==='running'?outputTime(audio,now)-metroPractice:null;
 const {index,barNumber,pre}=trackBeat(heard,practice,running&&!specScrub),elapsed=clockTime(heard);
 const barLabel=(gridPreview?'~':'')+String(barNumber).padStart(3,'0');
 const txt=rulerMode==='time'?elapsed:pre?'PRE · '+elapsed:barLabel+'.'+(index+1)+' · '+elapsed;
 if($('clock').textContent!==txt)$('clock').textContent=txt;
 transportX=t*transportScale;
 const sc=$('scroll');sc.style.setProperty('--playhead-x',transportX+'px');if(specScrub?.moved||(running&&specFollow&&!specPinch))revealScrubTime(t);clipPlayhead(sc);paintMasterSpecPlayhead(t);
}
function revealScrubTime(time){
 const sc=$('scroll'),width=sc.clientWidth-transportTrackWidth,x=time*transportScale;
 if(width<=0||trackHeaderDrag||timelineTouchPair||specTouchBlocked)return;
 // Master HD shows the whole song when fitted, even if the upper timeline is
 // zoomed in. Keep the clicked time centered there exactly as the finger moves.
 const max=Math.max(0,sc.scrollWidth-sc.clientWidth),next=Math.round(limit(x-width*.5,0,max));
 if(Math.abs(next-sc.scrollLeft)<1)return;
 stopTouchCoast();sc.scrollLeft=next;clipPlayhead(sc);
}
function clipPlayhead(sc=$('scroll')){
 const first=sc.scrollLeft,last=first+sc.clientWidth-transportTrackWidth;
 const hidden=transportX<first-.25||transportX>=last;
 if(sc.hasAttribute('data-playhead-offscreen')!==hidden)sc.toggleAttribute('data-playhead-offscreen',hidden);
 const ex=(editCursor??0)*transportScale,editHidden=editCursor===null||ex<first-.25||ex>=last;
 if(sc.hasAttribute('data-edit-cursor-offscreen')!==editHidden)sc.toggleAttribute('data-edit-cursor-offscreen',editHidden);
}
function transportFrame(frame){const now=performance.now();paintMetroMotion(now);if(!timelineTouchPair&&(running||metroPractice!==null))paintTransport(frame,now);requestAnimationFrame(transportFrame);}
function paintTimelineMeters(){
 if(outlines.length<=24){for(const [key,meter] of outlines)drawTrackDb(key,meter);return;}
 const box=$('scroll').getBoundingClientRect();
 const visible=outlines.filter(([key,meter])=>{
  if(key==='main'||meter.track.arm)return true;
  const row=meter.u.getBoundingClientRect();
  return row.height>0&&row.bottom>box.top&&row.top<box.bottom;
 });
 for(const [key,meter] of visible)drawTrackDb(key,meter);
}
function paint(){renderStatus();if(!running)paintTransport();const t=position();const region=document.querySelector('.capture-region');if(region){region.hidden=!recording?.confirmed||saving;if(!region.hidden){const p=px(),span=Math.max(5,(t-recording.at)*p);region.style.width=span+'px';const a=region.getBoundingClientRect(),b=$('scroll').getBoundingClientRect(),first=Math.max(0,b.left+trackWidth()-a.left),last=Math.min(span,b.right-a.left);if(last>first)paintCaptureWave(region.querySelector('canvas'),recording.peaks,audio.sampleRate,p,first,last-first);}}paintOutputMeter($('left'),analyserL);paintOutputMeter($('right'),analyserR);if(!paintViewerLower())paintTimelineMeters();paintSpectrum()}
function revealAddedRow(id){
 const sc=$('scroll'),row=$(id);if(!row)return;
 const b=sc.getBoundingClientRect(),r=row.getBoundingClientRect();
 if(r.bottom>b.bottom)sc.scrollTop+=r.bottom-b.bottom;
}
$('add').onclick=()=>{
 const dialog=$('addTrackDialog');$('add').setAttribute('aria-expanded','true');
 dialog.querySelector('[data-track-kind="aux"]').disabled=auxes.length>=SLOT_COUNT;
 if(!dialog.open)dialog.showModal();
};
$('add').setAttribute('aria-haspopup','dialog');$('add').setAttribute('aria-expanded','false');
$('addTrackDialog').addEventListener('close',()=>{$('add').setAttribute('aria-expanded','false')});
for(const button of $('addTrackDialog').querySelectorAll('[data-track-kind]'))button.onclick=()=>{
 const format=button.dataset.trackKind;const dialog=$('addTrackDialog');dialog.close();
 if(format==='aux'){
  nameAuxReturn(aux=>{syncRouting();draw();revealAddedRow(aux.id);status(aux.name+' added');openMixer(aux.id);});return;
 }
 const t=newTrack(format==='midi'?'MIDI '+(tracks.filter(t=>t.format==='midi').length+1):undefined,format);choose(t);revealAddedRow('track-'+t.id);
 status(format==='midi'?'MIDI track added · import a .mid or .midi file.':(format==='mono'?'Mono':'Stereo')+' audio track added');
};

const templateDialog=$('settingsTemplates'),templateList=$('templateList'),templateMessage=$('templateMessage');
function cleanTemplateTarget(){return !audio&&!importing&&!recording&&!recStarting&&!saving&&!tracks.some(t=>t.clips.length)&&!clipboard&&!undoStack.length&&!redoStack.length;}
function drawTemplateList(){
 const selected=templateList.value;
 let list=[];
 try{list=readTemplates(localStorage);}catch(e){templateMessage.textContent=e.message||'Templates are unavailable in this browser.';}
 templateList.replaceChildren();
 for(const row of list){const o=E('option');o.value=row.name;o.textContent=row.name;templateList.append(o);}
 if(list.some(x=>x.name===selected))templateList.value=selected;
 templateList.disabled=!list.length;
 $('loadTemplate').disabled=!list.length||!cleanTemplateTarget();
 $('templateLoadHelp').textContent=cleanTemplateTarget()?'Loading replaces the blank setup.':'Open a new Mix Stage tab to load a template without touching this session.';
}
function openTemplates(){templateMessage.textContent='';drawTemplateList();templateDialog.showModal();}
$('templateSaveForm').onsubmit=e=>{
 e.preventDefault();
 try{
  const name=$('templateName').value, setup=captureTemplate({tracks,auxes,buses,main:mainStrip,bpm:bpm(),meter:$('meter').value,instrumentalIndex:instrumentalIndex()});
  const saved=saveTemplate(localStorage,name,setup).at(-1);
  $('templateName').value='';drawTemplateList();templateList.value=saved.name;
  templateMessage.textContent=saved.name+' saved in this browser.';
 }catch(e){templateMessage.textContent=e.message||'Template could not be saved.';}
};
function loadNamedTemplate(name){
 if(!cleanTemplateTarget()){drawTemplateList();templateMessage.textContent='This session wasn’t changed.';return;}
 try{
  const item=readTemplates(localStorage).find(row=>row.name===name);
  if(!item)throw Error('Choose a saved template.');
  const data=checkedTemplate(item.setup);
  tracks=data.tracks.map((t,i)=>({...t,color:t.color||palette[i%palette.length],clips:[],arm:false}));
  instrumentalTrackId=tracks[data.instrumentalIndex??0]?.id;
  auxes.splice(0,auxes.length,...data.auxes);buses.splice(0,buses.length,...data.buses);
  Object.assign(mainStrip,data.main);id=tracks.length;active=tracks[0].id;mixSelected='main';stripOverride=null;
  offset=0;specCue=specFollow=false;editCursor=null;instrumentalImportUsed=false;setSelection([]);gridOrigin=0;gridPinned=false;gridPinAt=null;barOneEstablished=false;gridOffer=null;gridPreview=null;beatMap=null;beatMapZero=0;
  $('bpm').value=data.bpm;$('meter').value=data.meter;lastMeterUnit=sig()[1];userMeterSet=true;
  draw();$('scroll').scrollLeft=$('scroll').scrollTop=0;templateDialog.close();status(item.name+' template loaded · no audio copied.');
 }catch(e){templateMessage.textContent=e.message||'Template could not be loaded.';if(!templateDialog.open)status(templateMessage.textContent);}
}
$('loadTemplate').onclick=()=>loadNamedTemplate(templateList.value);

const projectHub=$('projectHub'),projectMessage=$('projectMessage');
let projectDetails=sessionDetails();
let currentProject=null,projectBusy=false,projectMode='start',projectLeaving=false,projectAction=null,projectNameDone=null,projectSavedStamp=null,projectFreshStamp=null;
const projectBufferKeys=new WeakMap();let projectBufferSeq=0;
function projectSetup(){return captureTemplate({tracks,auxes,buses,main:mainStrip,bpm:bpm(),meter:$('meter').value,instrumentalIndex:instrumentalIndex()},{maxTracks:Infinity});}
function projectTiming(){
 return {beatMap,beatMapZero,gridOrigin,gridPinned,gridPinAt,barOneEstablished,followBeat,userMeterSet,snap,instrumentalImportUsed,editCursor,offset:audiblePosition(),zoom:+$('zoom').value,fitView};
}
function projectStamp(){
 try{return JSON.stringify([projectSetup(),tracks.map(t=>t.clips.map(c=>{
  if(!projectBufferKeys.has(c.buffer))projectBufferKeys.set(c.buffer,++projectBufferSeq);
  return [projectBufferKeys.get(c.buffer),c.name,c.at,c.from,c.length];
 })),beatMap,gridOrigin,gridPinAt,beatMapZero,followBeat,snap,instrumentalImportUsed,projectDetails]);}catch{return null;}
}
function projectIsDirty(){const now=projectStamp();return now===null||now!==(projectSavedStamp??projectFreshStamp);}
function quietProjectAction(){
 if(recording||recStarting||saving||importing||projectBusy){status('Finish recording, importing, or saving first.');return false;}
 return true;
}
function showProjectHub(which,title,caption){
 projectMode=which;
 $('projectHubTitle').textContent=title;$('projectHubCaption').textContent=caption;
 $('projectHubLibrary').hidden=which!=='start'&&which!=='open';
 $('projectNameForm').hidden=which!=='name';$('projectLeaveActions').hidden=which!=='leave';
 $('projectHubClose').hidden=which==='start';
 projectMessage.textContent='';
 if(!projectHub.open)projectHub.showModal();
}
async function openProjectHub(start=false){
 showProjectHub(start?'start':'open',start?'Mix Stage':'Open Session','Sessions stay in this browser. No login required.');
 const recent=$('projectRecent'),all=$('projectAll');
 recent.replaceChildren();all.replaceChildren();$('projectAllOpen').disabled=true;
 try{
  const rows=await listLocalSessions();
  if(projectMode!==(start?'start':'open')||!projectHub.open)return;
  for(const row of rows){
   const o=E('option');o.value=row.id;o.textContent=row.name;all.append(o);
  }
  $('projectAllOpen').disabled=all.disabled=!rows.length;
  for(const row of rows.slice(0,5)){
   const li=E('li'),b=control(row.name,'Open '+row.name,()=>requestProjectOpen({id:row.id}));
   const d=E('time');d.textContent=new Date(row.saved).toLocaleDateString();li.append(b,d);recent.append(li);
  }
  if(!rows.length){const li=E('li');li.textContent='No saved sessions yet.';recent.append(li);}
 }catch{projectMessage.textContent='Browser storage is unavailable. You can still open or download a session file.';}
}
function closeProjectHub(){projectHub.close();projectAction=null;projectNameDone=null;}
function askProjectName(then){
 showProjectHub('name','Save As','Create a named local copy of this session.');
 projectNameDone=then;$('projectName').value=currentProject?.name&&!currentProject.draft?currentProject.name+' Copy':projectDetails.song||'Untitled Session';
 $('projectArtist').value=projectDetails.artist;$('projectSong').value=projectDetails.song;
 $('projectName').focus();$('projectName').select();
}
const TAB_SAVED_PROJECT='dub-tab-saved-project';
function rememberProjectTab(row){try{if(row?.id)sessionStorage.setItem(TAB_SAVED_PROJECT,row.id);else sessionStorage.removeItem(TAB_SAVED_PROJECT);}catch{}}
let recoveryDraftId=localDraftId(),recoveryStamp=null,recoveryTimer=0,recoveryWrite=null,recoveryEpoch=0,recoveryWarned=false;
function recoveryUi(text){const node=$('recoveryState');node.hidden=!text;node.textContent=text??'';}
function resetRecoveryWorkspace(row=null){
 recoveryEpoch++;clearTimeout(recoveryTimer);recoveryWarned=false;
 recoveryDraftId=row?.draft?row.id:resetLocalDraftId();recoveryStamp=row?.draft?projectStamp():null;
 recoveryUi(row?.draft?'Draft saved':null);
}
function scheduleLocalRecovery(ms=700){
 clearTimeout(recoveryTimer);recoveryTimer=setTimeout(()=>{recoveryTimer=0;void saveLocalRecovery();},ms);
}
async function saveLocalRecovery(){
 if(recoveryWrite||projectBusy||recording||recStarting||importing||saving||dragging||timelineTouchPair||!tracks.some(t=>t.clips.length))return;
 const stamp=projectStamp();
 if(!stamp||stamp===projectSavedStamp||stamp===recoveryStamp)return;
 const draftId=recoveryDraftId,epoch=recoveryEpoch;
 const snapshot=tracks.map(t=>({...t,clips:t.clips.map(c=>({...c}))}));
 recoveryUi('Saving draft…');
 try{
  const first=!recoveryStamp;
  recoveryWrite=writeLocalDraft(draftId,'Unsaved Session',projectSetup(),snapshot,projectTiming(),sessionDetails(projectDetails,snapshot.length));
  const row=await recoveryWrite;
  if(epoch!==recoveryEpoch)return;
  recoveryStamp=stamp;rememberProjectTab(row);recoveryWarned=false;recoveryUi('Draft saved');
  if(first&&!running&&!beatBusy)status('Unsaved Session saved in this browser.');
 }catch(e){
  if(epoch!==recoveryEpoch)return;
  recoveryUi('Draft not saved');
  if(!recoveryWarned){recoveryWarned=true;status(e?.name==='QuotaExceededError'?'Draft not saved: browser storage is full.':'Draft not saved. Keep this tab open and try File → Save.');}
 }finally{recoveryWrite=null;}
}
setInterval(()=>{if(!document.hidden&&!recoveryTimer)void saveLocalRecovery();},1800);
document.addEventListener('visibilitychange',()=>{if(document.hidden)void saveLocalRecovery();});

async function saveProject(name,id,then){
 if(!quietProjectAction())return;projectBusy=true;
 try{
  const stamp=projectStamp(),file=await packSessionCompact(name,projectSetup(),tracks.map(t=>({...t,clips:t.clips.map(c=>({...c}))})),projectTiming(),projectDetails,()=>{if(projectHub.open)projectMessage.textContent='Compressing stems losslessly…';else status('Compressing stems losslessly…');});
  const row=await writeLocalSession(id,name,file,sessionDetails(projectDetails,tracks.length));
  currentProject=row;projectSavedStamp=stamp;rememberProjectTab(row);
  const oldDraft=recoveryDraftId,oldWrite=recoveryWrite;resetRecoveryWorkspace();recoveryStamp=stamp;
  // A verified named save supersedes the recovery copy, never the reverse.
  void Promise.resolve(oldWrite).catch(()=>{}).then(()=>clearLocalDraft(oldDraft)).catch(()=>{});
  projectHub.close();status(row.name+' saved in this browser.');if(then)then();
 }catch(e){
  const why=e?.name==='QuotaExceededError'?'Browser storage is full. Download a session file instead.':e?.message||'Save failed.';
  if(projectHub.open)projectMessage.textContent=why;else status(why);
 }finally{projectBusy=false;}
}
async function installProject(data,row){
 stop();stopTouchCoast();analysisTicket++;clearTimeout(dubTimer);
 analysisWorker?.terminate();analysisWorker=null;pendingBeat=null;beatBusy=false;lastDub=null;
 if(!viewerDock.hidden)hideViewer();for(const key of [...pluginWindows.keys()])closePluginWindow(key);
 releaseMic();if(audio)void audio.close().catch(()=>{});
 audio=master=monoNode=analyserL=analyserR=router=audioSetup=null;nodes.clear();auxMeterBank.clear();trackHolds.clear();
 undoStack=[];redoStack=[];clipboard=null;copyJobs.splice(0);
 const {setup,timing}=data;projectDetails=sessionDetails(data.details);
 tracks=setup.tracks.map((t,i)=>({...t,color:t.color||palette[i%palette.length],clips:data.clips[i],arm:false}));
 instrumentalTrackId=tracks[setup.instrumentalIndex??0]?.id;
 auxes.splice(0,auxes.length,...setup.auxes);buses.splice(0,buses.length,...setup.buses);
 Object.assign(mainStrip,setup.main);id=tracks.length;active=tracks[0].id;mixSelected='main';stripOverride=null;viewerMixerKey='';
 offset=Math.max(0,timing.offset);specCue=specFollow=false;editCursor=timing.editCursor;setSelection([]);
 instrumentalImportUsed=timing.instrumentalImportUsed??!!instrumentalTrack()?.clips.length;
 gridOrigin=timing.gridOrigin;gridPinned=timing.gridPinned;gridPinAt=timing.gridPinAt;
 beatMap=timing.beatMap;beatMapZero=timing.beatMapZero;barOneEstablished=timing.barOneEstablished??(!!beatMap||gridPinned||gridOrigin!==0||instrumentalImportUsed);followBeat=timing.followBeat;userMeterSet=timing.userMeterSet;
 offerGrid(null);snap=timing.snap;$('snap').setAttribute('aria-pressed',String(snap));$('snap').textContent=snap?'Snap on':'Snap off';
 $('bpm').value=setup.bpm;$('meter').value=setup.meter;lastMeterUnit=sig()[1];
 $('zoom').value=limit(timing.zoom,zoomStops[0],zoomStops.at(-1));fitView=timing.fitView;
 offset=limit(offset,0,end());editCursor=editCursor===null?null:limit(editCursor,0,end());
 currentProject=row??{id:null,name:data.name};projectSavedStamp=row&&!row.draft?projectStamp():null;resetRecoveryWorkspace(row);rememberProjectTab(row);
 draw();await finishImportWaves();closeProjectHub();$('scroll').scrollLeft=$('scroll').scrollTop=0;
 status(data.name+' opened'+(row?' · saved in this browser.':' · Save to keep a browser copy.'));
 if(arranged().length)prewarmPlayback();
 if(row)void markRecent(row).catch(()=>{});
 if(stemGridInput().tracks.length>=2){trackoutAnalysisPending=true;setTimeout(()=>{if(trackoutAnalysisPending&&!running)void analyzeTrackouts();},1100);}
}
function blankDraftProject(){
 const tracks=[{...stripData(1,'Instrumental','track'),format:'auto',gain:1},{...stripData(2,'Track 2','track'),format:'mono',gain:1}];
 return {name:'Unsaved Session',setup:captureTemplate({tracks,auxes:[],buses:[],main:stripData('main','Main Master','main'),bpm:120,meter:'4/4'}),clips:[[],[]],details:{},timing:{gridOrigin:0,gridPinned:false,gridPinAt:null,beatMap:null,beatMapZero:0,followBeat:true,snap:true,offset:0,editCursor:null,zoom:92,fitView:false}};
}
function prepareZipRecovery(list){
 if(list.length!==1||!isStemZip(list[0])||tracks.some(t=>t.clips.length))return;
 const epoch=recoveryEpoch,id=recoveryDraftId;
 recoveryUi('Saving archive for recovery…');
 void stageLocalZipRecovery(id,list[0],projectDetails).then(row=>{
  if(row&&epoch===recoveryEpoch&&!recoveryStamp){rememberProjectTab(row);recoveryUi('Archive saved for recovery');}
 }).catch(()=>{
  if(epoch===recoveryEpoch&&!recoveryStamp)recoveryUi('Archive not saved yet');
 });
}
async function loadProject(input){
 if(projectBusy)return;projectBusy=true;projectMessage.textContent='Reading the session…';
 try{
  const {row,blob,queuedZip}=input.file?{row:null,blob:input.file}:await readLocalSession(input.id);
  if(queuedZip){
   await installProject(blankDraftProject(),row);
   recoveryUi('Recovering saved archive…');
   await importFiles([queuedZip]);
   return;
  }
  const parsed=await unpackSession(blob,{decode:f=>decodeFile(f,{stem:true})});
  const primed=new Set();for(const list of parsed.clips)for(const c of list){if(!c.midi&&!primed.has(c.buffer)){primed.add(c.buffer);await prepareWaveform(c.buffer);}}
  await installProject(parsed,row);
 }catch(e){projectMessage.textContent=e?.message||'Session could not be opened.';}
 finally{projectBusy=false;}
}
function needProjectLeave(next,description){
 if(!projectIsDirty()){next();return;}
 showProjectHub('leave','Save your changes?',description);
 $('projectLeaveText').textContent='Save this session before continuing, or continue without saving.';
 projectAction=next;
}
function requestProjectOpen(input){
 if(!quietProjectAction())return;
 const next=()=>{showProjectHub('open','Opening Session','Loading the session on this device.');void loadProject(input);};
 if(projectMode==='start'){next();return;}
 needProjectLeave(next,'Opening another session replaces the one on screen.');
}
function newBlankProject(){
 if(projectMode==='start'){closeProjectHub();status('New Session · ready');return;}
 needProjectLeave(()=>{rememberProjectTab(null);resetRecoveryWorkspace();projectLeaving=true;location.reload();},'A new session starts with a blank workspace.');
}
$('projectNew').onclick=newBlankProject;
$('projectAllOpen').onclick=()=>{if($('projectAll').value)requestProjectOpen({id:$('projectAll').value});};
$('projectImportBtn').onclick=()=>$('projectImportFile').click();
$('projectImportFile').onchange=e=>{const file=e.target.files?.[0];e.target.value='';if(file)requestProjectOpen({file});};
$('projectHubClose').onclick=()=>{if(!projectBusy)closeProjectHub();};
projectHub.addEventListener('cancel',e=>{if(projectMode==='start'||projectBusy)e.preventDefault();});
$('projectTemplates').onclick=()=>{
 if(projectBusy)return;
 const next=()=>{closeProjectHub();openTemplates();};
 if(projectMode==='start')next();else needProjectLeave(next,'Templates can load only into a blank session.');
};
$('projectOpen').onclick=()=>{if(quietProjectAction())void openProjectHub();};
$('projectSave').onclick=()=>{
 if(!quietProjectAction())return;
 if(currentProject?.id&&!currentProject.draft)void saveProject(currentProject.name,currentProject.id);
 else askProjectName((name)=>void saveProject(name,null));
};
$('projectSaveAs').onclick=()=>{if(quietProjectAction())askProjectName((name)=>void saveProject(name,null));};
$('projectNameForm').onsubmit=e=>{e.preventDefault();const name=$('projectName').value.trim();if(name&&!projectBusy){projectDetails=sessionDetails({...projectDetails,artist:$('projectArtist').value,song:$('projectSong').value});projectNameDone?.(name);}};
$('projectNameCancel').onclick=()=>{if(!projectBusy)closeProjectHub();};
$('projectQuit').onclick=()=>{
 if(!quietProjectAction())return;
 needProjectLeave(()=>{rememberProjectTab(null);projectLeaving=true;location.href='./sessions.html?v=jan1-tune-feature-r1';},'Quit Session opens the separate Sessions page.');
};
$('projectCancelLeave').onclick=()=>{if(!projectBusy)closeProjectHub();};
$('projectDiscardLeave').onclick=()=>{const next=projectAction;if(!projectBusy&&next)next();};
$('projectSaveLeave').onclick=()=>{
 if(!quietProjectAction())return;const next=projectAction;
 if(currentProject?.id&&!currentProject.draft)void saveProject(currentProject.name,currentProject.id,next);
 else askProjectName((name)=>void saveProject(name,null,next));
};
$('projectBackup').onclick=()=>{
 if(!quietProjectAction())return;
 try{
  const name=(currentProject?.draft?null:currentProject?.name)||projectDetails.song||'Untitled Session',blob=packSession(name,projectSetup(),tracks,projectTiming(),projectDetails),url=URL.createObjectURL(blob),a=E('a');
  a.href=url;a.download=name.replace(/[^\p{L}\p{N} _-]/gu,'_')+'.dub';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  const message='Session file prepared · includes takes and MIDI. Browser Save is separate.';status(message);if($('exportDialog').open)$('exportProgress').textContent=message;
 }catch(e){const message=e?.message||'Could not prepare a session file.';status(message);if($('exportDialog').open)$('exportProgress').textContent=message;}
};
document.addEventListener('keydown',e=>{
 if(e.key.toLowerCase()!=='s'||!(e.ctrlKey||e.metaKey)||e.altKey||e.isComposing||document.querySelector('dialog[open]'))return;
 e.preventDefault();e.stopPropagation();
 if(!e.repeat)$(e.shiftKey?'projectSaveAs':'projectSave').click();
},true);
addEventListener('beforeunload',e=>{
 if(!projectLeaving&&(tracks.some(t=>t.clips.length)||recording)&&projectIsDirty()&&(!recoveryStamp||recoveryStamp!==projectStamp())){e.preventDefault();e.returnValue='';}
});

const homeButton=$('home');
homeButton.title='Return playhead to start. Press again to show the timeline start.';
homeButton.onclick=()=>{
 if(recording)return;
 const sc=$('scroll');
 if(homeViewPending){
  homeViewPending=false;
  sc.scrollLeft=0;
  return;
 }
 loc(0);
 homeViewPending=sc.scrollLeft>0;
};
homeButton.addEventListener('keydown',e=>{
 if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
});
function transportStop(){
 const wasRecording=!!recording;
 stopTouchCoast();stop();loc(0);$('scroll').scrollLeft=0;if(!wasRecording)status('Stopped · returned to start.');
}
async function transportPlay(){
 if(running||recording||saving||recStarting)return;
 if(importing){status('Finish importing before playback starts.');return;}
 resetPlaybackGraphIfStalled();
 const ticket=++playGeneration;
 $('previewAudio').pause();pauseViewer();
 const clips=arranged();
 if(!clips.length&&!metroEnabled){status('Import audio to play, or press Record to capture a take.');return;}
 try{
  if(deferHeavyMasterOverview())pauseHeavyMasterOverview();
  await init();if(ticket!==playGeneration||running||recording||saving||recStarting)return;
  if(deferHeavyMasterOverview())pauseHeavyMasterOverview();
  if(!clips.length){engine(offset);status('Playing metronome · not part of the mix.');return;}
  const head=Math.min(...clips.map(c=>c.at)),tail=Math.max(...clips.map(c=>c.at+clipTime(c)));
  const prior=offset;
  if(specCue&&prior>=tail-1e-6){status('At the end of the audio. Scrub back to play from there.');return;}
  const start=specCue?prior:(prior>=tail||prior<head?head:prior);
  engine(start);status(!playable().length?'Playing silently · raise a fader or check Mute and Solo.':start!==prior?'Playing from the start of the audio.':'Playing session · watch the output meters.');
 }catch(e){if(ticket===playGeneration)status(e.message||'Playback could not start');if(!running&&heavyOverviewDeferred)queueMasterOverview();}
}
function prewarmPlayback(){
 if(recording||recStarting||saving||micLoading||micActive()||audio?.state==='running')return;
 if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;
 void init().catch(()=>{});
}
$('play').addEventListener('pointerdown',()=>{if(arranged().length||metroEnabled)prewarmPlayback();});
$('play').onclick=()=>running?transportStop():void transportPlay();
$('stop').onclick=transportStop;
const metroButton=$('metro'),soundMenu=$('metroSound'),metroSounds=[...soundMenu.querySelectorAll('[data-metro-sound]')];
let metroType='click',metroHold=0,metroSuppress=0;
try{metroType=localStorage.getItem('dub-metro-sound')||'click'}catch{}
function setMetroSound(v){metroType=['click','knock','beep'].includes(v)?v:'click';metronome.setSound(metroType);for(const b of metroSounds)b.setAttribute('aria-pressed',String(b.dataset.metroSound===metroType));}
setMetroSound(metroType);
function openMetroSound(){soundMenu.hidden=false;metroSounds.find(b=>b.dataset.metroSound===metroType)?.focus();}
function closeMetroSound(focus=false){soundMenu.hidden=true;if(focus)metroButton.focus();}
metroButton.oncontextmenu=e=>{e.preventDefault();clearTimeout(metroHold);openMetroSound();};
metroButton.onkeydown=e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openMetroSound();}};
metroButton.onpointerdown=e=>{if(e.pointerType==='touch')metroHold=setTimeout(()=>{metroSuppress=performance.now()+800;openMetroSound();},520)};
for(const type of ['pointerup','pointercancel','pointerleave'])metroButton.addEventListener(type,()=>clearTimeout(metroHold));
soundMenu.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();closeMetroSound(true);}};
document.addEventListener('pointerdown',e=>{if(!soundMenu.hidden&&!metroButton.parentElement.contains(e.target))closeMetroSound();},true);
for(const b of metroSounds)b.onclick=()=>{setMetroSound(b.dataset.metroSound);try{localStorage.setItem('dub-metro-sound',metroType)}catch{}closeMetroSound(true);if(metroPractice!==null){metroPractice=audio.currentTime+.022;}tickMetro();};
metroButton.onclick=async()=>{
 if(performance.now()<metroSuppress)return;
 metroEnabled=!metroEnabled;metroButton.setAttribute('aria-pressed',String(metroEnabled));
 metroButton.title=(metroEnabled?'Metronome on':'Metronome off')+' · right-click for sound';
 metronome.clear();
 if(metroEnabled){
  try{await init();if(metroEnabled){if(!running)metroPractice=audio.currentTime+.022;tickMetro();}}
  catch(e){metroEnabled=false;metroPractice=null;metroButton.setAttribute('aria-pressed','false');status(e.message||'The browser could not play the metronome');}
 }else{metroPractice=null;if(running&&!recording&&!arranged().length)stop();}
 paint();
};
$('snap').onclick=()=>{snap=!snap;$('snap').setAttribute('aria-pressed',snap);$('snap').textContent=snap?'Snap on':'Snap off';syncEditRail()};
let lastMeterUnit=sig()[1];
for(const n of ['meter','bpm'])$(n).onchange=()=>{if(n==='bpm'){$('bpm').value=bpm();tempoEdit++;beatMap=null}if(n==='meter'){const previous=lastMeterUnit;lastMeterUnit=sig()[1];meterEdit++;userMeterSet=true;if(lastMeterUnit!==previous){beatMap=null;beatMapZero=0;}}if(metroPractice!==null)metroPractice=audio.currentTime+.022;metronome.clear();tickMetro();recordDubCorrection();draw()};
function beatStatus(text,state,label){
 const out=$('analysis');out.textContent=text;out.dataset.state=state;
 const btn=$('analyzeBtn');btn.textContent=label||(state==='busy'?'Analyzing…':'Analyze Beat');btn.setAttribute('aria-busy',String(state==='busy'));
}
const localGridChoiceKey='dub-local-cyan-choices-v1';
function readCyanChoices(){try{return JSON.parse(localStorage.getItem(localGridChoiceKey)||'{}')||{};}catch{return {};}}
function localLearnedGrid(r){
 if(!feedbackOn||!r?.identity)return null;
 const choice=readCyanChoices().choices?.[r.identity];
 if(!choice||choice.meter!==r.meterValue||Math.abs(choice.bpm-r.bpmValue)>.5)return null;
 return resolveGridChoice(r,choice.option);
}
function countCyanSwitch(r,p){
 const data=readCyanChoices(),choices=Object.fromEntries(Object.entries(data.choices??{}).slice(-99));
 if(feedbackOn&&r?.identity&&p.option!=='cursor'&&!/^(tempo|meter)-/.test(p.option))choices[r.identity]={option:p.option,bpm:p.bpm,meter:p.meter};
 const total=(Number.isSafeInteger(data.total)?data.total:0)+1;
 try{localStorage.setItem(localGridChoiceKey,JSON.stringify({total,choices}));}catch{}
 return total;
}
function commitActiveGrid(p){
 originEdit++;tempoEdit++;meterEdit++;barOneEstablished=true;gridOrigin=p.at;beatMap=p.map;beatMapZero=p.zero??0;followBeat=true;gridPinned=true;gridPinAt=p.at;
 $('bpm').value=p.bpm;
 if([...$('meter').options].some(o=>o.value===p.meter)){$('meter').value=p.meter;lastMeterUnit=sig()[1];}
 metronome.clear();
}
function applyBeatResult(result){
 pendingBeat=null;
 result=recallGridCorrection(result);
 const {bpmValue,meterValue,source,name,run,meterEstimated}=result;
 const untouched=result.bpmWas===tempoEdit&&result.meterWas===meterEdit&&result.originWas===originEdit;
 const verified=untouched&&bpmValue&&meterValue&&result.downbeat===true&&!result.gridReason&&Number.isFinite(result.origin)&&(result.map?.length>=8||result.fullMap?.length>=8);
 if(verified){
  const chosen=localLearnedGrid(result)??{at:result.origin,map:result.fullMap??result.map,zero:result.fullMap?(result.barBeatIndex??0):0,bpm:bpmValue,meter:meterValue};
  commitActiveGrid(chosen);result.autoApplied=true;status('Grid detected and applied · Bar 1 at '+clockTime(chosen.at,3));
 }else if(result.gridReason)status(result.gridReason+' · current grid kept.');
 else if(bpmValue&&result.downbeat!==true)status('Current grid kept · Bar 1 needs a tap. Open Compare Grids to review.');
 offerGrid(result);
 const timing=verified?' · Bar 1 applied at '+clockTime(beatAt(0),3)+' · Compare grids':result.downbeat!==true?' · Bar 1 needs a tap · current grid kept · Compare grids':' · Bar 1 kept at '+clockTime(beatAt(0),3)+' · Compare grids';
 beatStatus(bpmValue?name+' · '+bpmValue+' BPM'+(source==='windows'||result.shortPulse?' estimated':'')+(source==='dub-original'?' · original file':'')+' · '+(meterValue?(meterValue+(meterEstimated?' estimated':'')):'meter unclear')+(result.recalled?' · your saved start recalled':'')+timing:name+' · tempo unclear; try a steady section of at least 6 seconds',bpmValue?'done':'unclear',run?'Analyze Again':'Analyze Beat');
 tickMetro();draw();
}
function candidateClock(at,values,step,count,zero=0){
 const have=values?.length>=2;
 return {beatAt:i=>have?mappedBeatAt(values,i+zero,step):at+i*step,
  indexAt:t=>have?mappedIndexAt(values,t,step)-zero:(t-at)/step,count};
}
function makeCandidateLines(clock,endTime){
 const minor=[],major=[];
 for(let i=Math.ceil(clock.indexAt(0));i<Math.min(16000,Math.ceil(clock.indexAt(endTime))+1);i++){
  const at=clock.beatAt(i);if(at>=0)(i%clock.count===0?major:minor).push(Math.round(at*px())+.5);
 }return {minor,major};
}
function offerGrid(r){
 closeGridReview(false);gridOffer=r?.bpmValue&&Number.isFinite(r?.suggested)?r:null;
 if(gridOffer)gridOffer.needsBarOneReview=gridOffer.downbeat!==true;
 const button=$('reviewGrid');button.hidden=!gridOffer;button.textContent=gridOffer?.needsBarOneReview?'Compare Grids · Bar 1 needs a tap':'Compare Grids';renderStatus();
}
function resolveGridChoice(r,option){
 if(!r||typeof option!=='string')return null;
 const meter=r.meterValue||$('meter').value,[count,unit]=meter.split('/').map(Number);
 const step=60/r.bpmValue*4/unit,which=+option;
 if(option.startsWith('meter-')){
  const alternate=option.slice(6),[beats,den]=alternate.split('/').map(Number);
  if(alternate===meter||![3,4,6].includes(beats)||![4,8].includes(den)||!['3/4','4/4','6/8'].includes(alternate))return null;
  const base=resolveGridChoice(r,'0');
  if(!base)return null;
  // A simple beat becomes one dotted-quarter pulse in a compound audition.
  // Show three eighth-note subdivisions for each observed pulse, not one.
  if(alternate==='6/8'&&meter!=='6/8'){
   const pulse=base.map?.length>=2?base.map[1]-base.map[0]:step, eighth=pulse/3;
   const tempo=Math.round(30/eighth*100)/100;
   if(!Number.isFinite(tempo)||tempo<30||tempo>320)return null;
   const ticks=base.map?.flatMap((time,i)=>i+1===base.map.length?[time]:[time,time+(base.map[i+1]-time)/3,time+2*(base.map[i+1]-time)/3])??null;
   const zero=base.zero*3;
   return {option,at:base.at,map:ticks,zero,meter:alternate,bpm:tempo,clock:candidateClock(base.at,ticks,eighth,beats,zero)};
  }
  const tempo=Math.round(r.bpmValue*unit/den*100)/100;
  if(tempo<30||tempo>320)return null;
  return {...base,option,meter:alternate,bpm:tempo,clock:candidateClock(base.at,base.map,step,beats,base.zero)};
 }
 if(option==='tempo-half'||option==='tempo-double'){
  const base=resolveGridChoice(r,'0'),tempo=r.bpmValue*(option==='tempo-half'?.5:2);
  if(!base||tempo<30||tempo>320)return null;
  // These are manual auditions only. Starting from the actual suggested beat
  // avoids showing an extrapolated downbeat as evidence for an alternate tempo.
  const alt=60/tempo*4/unit;
  return {option,at:base.at,map:null,zero:0,meter,bpm:tempo,clock:candidateClock(base.at,null,alt,count)};
 }
 if(option!=='cursor'&&(!Number.isFinite(which)||Math.abs(which)>12))return null;
 const nearest=r.map?.length>1?r.map[1]-r.map[0]:step;
 const compareBeatIndex=r.recalled?null:r.compareBeatIndex;
 let at=r.suggested+(which===.5?nearest/2:which*nearest),map=r.map?.slice()??null,zero=0;
 if(option==='cursor'&&r.fullMap?.length>=2){
  map=r.fullMap;zero=Math.round(mappedIndexAt(map,editCursor??audiblePosition(),step));zero=limit(zero,0,map.length-1);at=map[zero];
 }else if(compareBeatIndex!=null&&which===.5){
  map=r.fullMap.map(v=>v+nearest/2);zero=compareBeatIndex;at=map[zero];
 }else if(Number.isInteger(which)&&r.fullMap?.length>=2&&Number.isInteger(r.barBeatIndex)){
  map=r.fullMap;zero=(compareBeatIndex??r.barBeatIndex)+which;at=mappedBeatAt(map,zero,step);
 }else if(map?.length>1){
  if(which>0&&Number.isInteger(which)&&map.length>which){map=map.slice(which);at=map[0];}
  else if(which<0){for(let i=1;i<=-which;i++)map.unshift(r.suggested-i*nearest);at=map[0];}
  else if(which===.5)map=map.map(v=>v+nearest/2);
  else at=map[0];
 }
 return {option,at,map,zero,meter,bpm:r.bpmValue,clock:candidateClock(at,map,step,count,zero)};
}
let gridCompareAnchor=null;
function selectGridPreview(){
 gridPreview=resolveGridChoice(gridOffer,$('gridChoice').value);if(!gridPreview)return;
 if(gridCompareAnchor!==null){
  const p=gridPreview,delta=gridCompareAnchor-p.at,at=gridCompareAnchor;
  const map=p.map?.map(v=>v+delta)??null,step=60/p.bpm*4/Number(p.meter.split('/')[1]),count=Number(p.meter.split('/')[0]);
  gridPreview={...p,option:'cursor',at,map,clock:candidateClock(at,map,step,count,p.zero)};
 }
 $('gridBarOne').value=String(Math.round(gridPreview.at*1000)/1000);
 $('gridHint').textContent='Cyan: '+gridPreview.bpm+' BPM · '+gridPreview.meter+' · Bar 1 '+signedGridTime(gridPreview.at)+' · turn on the metronome to audition. The active grid stays in place until you switch.';
 metronome.clear();tickMetro();draw();
}
function closeGridReview(refresh=true){
 gridCompareAnchor=null;gridPreview=null;$('gridReview').hidden=true;$('reviewGrid').setAttribute('aria-expanded','false');
 if(refresh){metronome.clear();tickMetro();draw();}
}
$('reviewGrid').onclick=()=>{
 if(!gridOffer||recording)return;
 if(gridPreview){closeGridReview();return;}
 const bars=Number((gridOffer.meterValue||$('meter').value).split('/')[0])||4;
 const items=[[0,gridOffer.suggestionMeasured?'Dub candidate':'Clip start (not detected)'],[.5,'Other half-beat (cyan)'],[-2,'Bar 1 two beats earlier'],[-1,'Bar 1 one beat earlier'],[1,'Bar 1 one beat later'],[2,'Bar 1 two beats later'],[-bars,'Bar 1 one bar earlier'],[bars,'Bar 1 one bar later']];
 if(gridOffer.fullMap?.length>=2)items.push(['cursor','Nearest beat to edit cursor']);
 for(const [option,label] of [['tempo-half','Half tempo'],['tempo-double','Double tempo']]){const p=resolveGridChoice(gridOffer,option);if(p)items.push([option,label+' · '+p.bpm+' BPM']);}
 if(gridOffer.recalled)items[0][1]='Your saved start';
 else if(gridOffer.compareBeatIndex!=null)items[0][1]='First detected beat (bar 1 unconfirmed)';
 else if(gridOffer.suggestionMeasured&&!gridOffer.downbeat)items[0][1]='Grid phase (bar 1 unconfirmed)';
 for(const meter of ['3/4','4/4','6/8']){const option='meter-'+meter;if(resolveGridChoice(gridOffer,option))items.push([option,meter+(meter==='6/8'?' · compound pulse':' · keep beat spacing')]);}
 const s=$('gridChoice');s.replaceChildren(...items.map(([v,name])=>{const o=E('option');o.value=v;o.textContent=name;return o;}));
 s.value='0';gridCompareAnchor=null;
 $('gridReview').hidden=false;$('reviewGrid').setAttribute('aria-expanded','true');selectGridPreview();
};
$('gridChoice').onchange=selectGridPreview;
$('gridBarOne').onchange=()=>{
 if(!gridPreview)return;
 const entered=$('gridBarOne').valueAsNumber;
 if(Number.isFinite(entered)&&Math.abs(entered)<=86400)gridCompareAnchor=entered;
 selectGridPreview();
};
$('gridUseCursor').onclick=()=>{
 if(!gridPreview)return;
 gridCompareAnchor=Math.max(0,editCursor??audiblePosition());selectGridPreview();
};
$('cancelGrid').onclick=()=>closeGridReview();
$('applyGrid').onclick=()=>{
 const p=gridPreview;if(!p||recording)return;
 const proposal=gridOffer;
 if(Math.abs(p.at-beatAt(0))<.001&&Math.abs(p.bpm-bpm())<.001&&p.meter===$('meter').value){if(proposal)proposal.needsBarOneReview=false;$('reviewGrid').textContent='Compare Grids';closeGridReview();renderStatus();return;}
 const n=countCyanSwitch(proposal,p);commitActiveGrid(p);if(proposal)proposal.needsBarOneReview=false;$('reviewGrid').textContent='Compare Grids';
 closeGridReview();status('Cyan grid applied · correction '+n+' on this device');
};
function originalForDub(c){
 const b=c.buffer,start=Math.floor(sourceTime(c)*b.sampleRate),n=Math.min(b.length-start,Math.ceil(clipTime(c)*b.sampleRate)),k=Math.min(2,b.numberOfChannels);
 if(c.original)return c.original; // Match Analyze Beat on the public Dub file picker, not a trimmed DAW export.
 if(n*k*2+44>25*1024**2)throw Error('Select a shorter section: Dub analyzes files up to 25 MB.');
 return new File([pcm16(Array.from({length:k},(_,i)=>b.getChannelData(i).subarray(start,start+n)),b.sampleRate)],'Dub selection.wav',{type:'audio/wav'});
}
let dubTimer;
function dubWorker(){return analysisWorker??=new Worker('./dub-exact-worker.js?v=61',{type:'module'});}
function warmDub(){
 if(analysisWorker||beatBusy)return;
 try{
  const w=dubWorker();
  w.addEventListener('error',()=>{if(!beatBusy&&analysisWorker===w){w.terminate();analysisWorker=null;}},{once:true});
  w.postMessage({warm:true});
 }catch{}
}
async function beatCheck(c,manual=false){
 const ticket=++analysisTicket,bpmWas=tempoEdit,meterWas=meterEdit,originWas=originEdit, name=c.name||'Audio clip',run=manual?++analysisRun:0;
 clearTimeout(dubTimer);lastDub=null;if(beatBusy&&analysisWorker){analysisWorker.terminate();analysisWorker=null;}pendingBeat=null;
 const fail=message=>{if(ticket!==analysisTicket)return;clearTimeout(dubTimer);beatBusy=false;analysisWorker?.terminate();analysisWorker=null;beatStatus(message+' No estimate substituted.','unclear');if(manual)status('Could not analyze this audio.');buttons();setTimeout(nextCopy,0)};
 try{
  const file=c.generatedAnalysisFile??originalForDub(c),original=!!c.original;if(!file.size||file.size>25*1024**2)throw Error('Dub analyzes audio files up to 25 MB.');
  status('');beatBusy=true;beatStatus('Starting Dub on this device…','busy');buttons();
  const identityPromise=(original||c.generatedAnalysisFile)&&feedbackOn?fileCorrectionIdentity(file):Promise.resolve(null);
  const w=dubWorker();
  w.onerror=()=>fail('Dub could not start on this device.');
  const deadline=performance.now()+480000;
  const armAnalysisWatchdog=()=>{
   clearTimeout(dubTimer);
   dubTimer=setTimeout(()=>fail('The local Dub runtime timed out.'),Math.max(0,Math.min(150000,deadline-performance.now())));
  };
  armAnalysisWatchdog();
  w.onmessage=async({data})=>{
   if(ticket!==analysisTicket||(data.ticket!=null&&data.ticket!==ticket))return;
   if(data.stage){armAnalysisWatchdog();beatStatus(data.stage,'busy');return;}
   if(data.error)return fail(data.error);
   clearTimeout(dubTimer);
   const identity=await identityPromise;
   if(ticket!==analysisTicket)return;
   const r=data.result, bpmValue=Number.isFinite(r?.bpm)?+r.bpm.toFixed(2):null,meterValue=r?.experimental_preview?.meter??null;
   const grid=r?.grid??null;
   const current=c.generatedAnalysisFile?(c.sameGridInputs()?c:null):arranged().find(v=>clipId(v)===clipId(c));
   const shift=current?current.at-(original?sourceTime(current):0):0;
   if(c.generatedAnalysisFile&&!current){beatBusy=false;beatStatus('Trackouts changed during analysis. Run Analyze Trackout Grid again.','unclear');buttons();return;}
   const compatible=current&&current.buffer===c.buffer&&(original||sourceTime(current)===sourceTime(c));
   const suggested=compatible&&Number.isFinite(grid?.origin)?shift+grid.origin:null;
   const origin=grid?.uncertain?null:suggested;
   const validMap=values=>suggested!==null&&Array.isArray(values)&&values.length>=8&&values.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=c.buffer.duration&&(!i||v>values[i-1]));
   const map=validMap(grid?.map)?grid.map.map(v=>v+shift):null;
   const barBeatIndex=grid?.barBeatIndex??0;
   const fullMap=validMap(grid?.fullMap)&&Number.isInteger(barBeatIndex)&&barBeatIndex>=0&&Math.abs(grid.fullMap[barBeatIndex]-grid.origin)<1e-6?grid.fullMap.map(v=>v+shift):null;
   const observed=grid?.firstObservedBeatIndex,firstObservedAt=fullMap?.[observed];
   const compareBeatIndex=!grid?.downbeat&&!grid?.uncertain&&Number.isInteger(observed)&&Number.isFinite(firstObservedAt)&&current&&firstObservedAt>=current.at-.001&&firstObservedAt<current.at+clipTime(current)?observed:null;
   if(meterValue&&/^[2-9]\/([248]|16)$/.test(meterValue)&&!Array.from($('meter').options).some(o=>o.value===meterValue)){const option=E('option');option.value=meterValue;option.textContent=meterValue;$('meter').append(option);}
   $('analysis').title=[file.name,file.size+' bytes',(original?'Original file':'Recorded take'),r?.tempo_model||'Dub',r?.bpm==null?'Raw BPM unclear':'Raw BPM '+r.bpm,Number.isFinite(r?.gridAnalysisSeconds)?'Grid scanned '+clockTime(r.gridAnalysisSeconds):null,r?.modelCoverage?'Tempo/meter windows '+r.modelCoverage.read+'/'+r.modelCoverage.windows:null].filter(Boolean).join(' · ');
   lastDub={bpm:bpmValue,meter:meterValue,model:r?.tempo_model||'dub-original',feedbackId:Math.random().toString(36).slice(2)};
   beatBusy=false;setTimeout(nextCopy,0);const found={shortPulse:r?.shortPulse===true,compareBeatIndex,identity,feedbackFile:original?file:null,shift,bpmValue,meterValue,origin,bpmWas,meterWas,originWas,map,fullMap,barBeatIndex,gridReason:grid?.uncertain?grid.reason:null,name:original?file.name:name,run,suggested:suggested??current?.at??c.at,suggestionMeasured:suggested!==null,clockFit:grid?.clockFit??null,downbeat:!!grid?.downbeat,source:c.generatedAnalysisFile?'dub-all-trackouts':original?'dub-original':'dub-recorded-take',meterEstimated:r?.experimental_preview?.confidence==='estimated'};
   if(recording){pendingBeat=found;beatStatus(bpmValue?name+' · '+bpmValue+' BPM · applies when stopped':name+' · tempo unclear','done','Analyze Again');buttons();}
   else applyBeatResult(found);
  };
  w.postMessage({ticket,file,sessionMeter:$('meter').value});
 }catch(e){fail(e?.message||'Dub could not analyze this clip.');}
}
let lastDub=null;
const stemGridDialog=$('stemGridDialog'),stemGridSummary=$('stemGridSummary'),stemGridRows=$('stemGridRows');
let stemGridKey='',stemGridTimer=0,stemGridRun=0,stemGridPending=null,stemGridBusy=false,stemGridResult=null;
function stemGridInput(){
 const audioTracks=tracks.map(t=>({id:t.id,name:t.name,clips:t.clips.filter(c=>!c.midi&&c.buffer).map(c=>({id:clipId(c),at:c.at,sourceStart:sourceTime(c),duration:clipTime(c),buffer:c.buffer}))})).filter(t=>t.clips.length);
 const duration=Math.max(0,...audioTracks.flatMap(t=>t.clips.map(c=>c.at+c.duration)));
 const first=Math.max(-8192,Math.floor(indexAt(0))),last=Math.min(first+4095,Math.ceil(indexAt(duration)));
 const beats=[];for(let n=first;n<=last;n++){const time=beatAt(n);if(Number.isFinite(time)&&time>=0&&time<=duration)beats.push(time);}
 const key=JSON.stringify([audioTracks.map(t=>[t.id,t.name,t.clips.map(c=>[c.id,c.at,c.sourceStart,c.duration])]),beats]);
 return {tracks:audioTracks,beats,key,limited:last===first+4095};
}
function paintStemGrid(){
 if(!stemGridResult){
  stemGridRows.replaceChildren();stemGridSummary.textContent=stemGridPending||stemGridBusy?'Checking trackouts…':'Import audio onto at least two tracks to compare the grid.';return;
 }
 const {rows,limited,error}=stemGridResult;
 if(error){stemGridRows.replaceChildren();stemGridSummary.textContent=error;return;}
 const timed=rows.filter(r=>r.offsetMs!=null);
 stemGridSummary.textContent=rows.length+' audio '+(rows.length===1?'track':'tracks')+' checked · '+timed.length+' with measurable beat evidence'+(limited?' · first 4,096 beats':'');
 stemGridRows.replaceChildren(...rows.map(r=>{
  const line=E('div','stem-grid-result'),name=E('strong'),meta=E('small');name.textContent=r.name;
  const ms=(n)=>Math.abs(Math.round(n))+' ms';
  const offset=r.offsetMs==null?'Weak beat evidence':Math.abs(r.offsetMs)<8?'On the grid':ms(r.offsetMs)+(r.offsetMs>0?' late':' early');
  const drift=r.driftMs!=null&&Math.abs(r.driftMs)>=8?' · changes by '+ms(r.driftMs):'';
  meta.textContent=offset+drift+(r.matchedBeats?' · '+r.matchedBeats+' beat hits':'');
  line.append(name,meta);return line;
 }));
}
function queueStemGridAudit(force=false){
 clearTimeout(stemGridTimer);
 if(importing||recording||saving){if(force){stemGridResult={error:'Finish importing or recording first.'};paintStemGrid();}return;}
 // Changing a fader, solo, palette, or zoom does not invalidate the dry
 // trackout evidence; actual clip, tempo and grid changes do.
 const input=stemGridInput();
 if(!force&&input.key===stemGridKey){if(stemGridPending&&!stemGridBusy)stemGridTimer=setTimeout(runStemGridAudit,650);return;}
 stemGridKey=input.key;const run=++stemGridRun;
 stemGridResult=null;stemGridPending=input.tracks.length>=2&&input.beats.length>=4?{input,run}:null;
 if(stemGridPending&&!stemGridBusy)stemGridTimer=setTimeout(runStemGridAudit,force?0:650);
 if(!stemGridDialog.hidden&&stemGridDialog.open)paintStemGrid();
}
async function runStemGridAudit(){
 if(stemGridBusy||!stemGridPending)return;
 if(importing||recording||saving||dragging||(running&&!stemGridDialog.open&&deferHeavyMasterOverview())){stemGridTimer=setTimeout(runStemGridAudit,650);return;}
 const {input,run}=stemGridPending;stemGridPending=null;stemGridBusy=true;
 if(stemGridDialog.open)paintStemGrid();
 try{
  const result=await auditStemGrid(input);
  if(run===stemGridRun)stemGridResult={...result,limited:input.limited};
 }catch{
  if(run===stemGridRun)stemGridResult={error:'Could not compare these trackouts on this device.'};
 }finally{stemGridBusy=false;if(stemGridDialog.open)paintStemGrid();if(stemGridPending)stemGridTimer=setTimeout(runStemGridAudit,650);}
}
$('stemGridBtn').onclick=()=>{if(!stemGridDialog.open)stemGridDialog.showModal();queueStemGridAudit();paintStemGrid();};
let trackoutAnalysisGeneration=0,trackoutAnalysisPending=false,trackoutPreparing=false;
async function analyzeTrackouts(manual=false){
 if(importing||recording||saving||trackoutPreparing)return;
 if(running){trackoutAnalysisPending=true;if(manual)status('Trackout analysis will start when playback stops.');return;}
 const input=stemGridInput(),ticket=++trackoutAnalysisGeneration;
 trackoutAnalysisPending=false;trackoutPreparing=true;
 beatStatus('Combining trackouts for grid analysis…','busy');
 const sameGridInputs=()=>stemGridInput().key===input.key;
 try{
  const r=await buildTrackoutReference(input.tracks,{cancel:()=>ticket!==trackoutAnalysisGeneration||running});
  if(running){trackoutAnalysisPending=true;return;}
  if(!sameGridInputs())throw Error('Trackouts changed. Run Analyze Trackout Grid again.');
  const name='Combined '+r.used+' trackouts'+(r.limited?' · first 4:59':'');
  const file=new File([pcm16(r.channels,r.rate)],'Trackout analysis.wav',{type:'audio/wav'});
  void beatCheck({name,at:r.start,buffer:{duration:r.seconds},generatedAnalysisFile:file,sameGridInputs},manual);
 }catch(e){
  if(running)trackoutAnalysisPending=true;
  else beatStatus(e.message||'Trackout analysis failed.','unclear');
 }finally{trackoutPreparing=false;}
}
$('analyzeTrackoutsBtn').onclick=()=>void analyzeTrackouts(true);

function targetClip(){const hit=selectClip(),a=tracks.find(t=>t.id===active);return hit&&hit.t===a?hit.c:a?.clips.length===1?a.clips[0]:undefined}
const multitrackAudio=()=>tracks.filter(t=>t.clips.some(c=>!c.midi&&c.buffer)).length>=2;
$('analyzeBtn').onclick=()=>{
 if(multitrackAudio()){void analyzeTrackouts(true);return;}
 const c=targetClip();if(!c||c.midi){status('Select an audio clip to analyze its beat.');return;}
 void beatCheck(c,true);
};
const viewerDock=$('dubViewDock'),viewerFrame=$('dubMixView');
let viewerEpoch=0,viewerLinked=false,viewerSyncKey="",viewerControlsOff=null;
const viewerView=$('dubDockView'),viewerCyan=$('dubDockCyan'),viewerColor=$('dubDockColor'),viewerColorWrap=$('dubDockColorWrap');
const viewerScope=$('dubDockScopeMode'),viewerScopeWrap=$('dubDockScopeWrap');
const isScopeView=mode=>mode==='scope'||mode==='scope-trace';
const orbitPanel=$('dubOrbit'),stripPanel=$('dubChannelStrip'),stripSelect=$('viewerStripSelect');
let stripOverride=null,stripKey='';
const viewerLowerMode=$('viewerLowerMode'),viewerFaderBank=$('viewerFaderBank');
const viewerFaderMeters=[],viewerFaders=new Map();
const consolePanel=$('dubMixerConsole'), consoleBank=$('consoleBank'), consoleTransport=$('consoleTransport');
const studioTransport=document.querySelector('.glass-transport'),transportHome=document.createComment('transport home');
studioTransport.before(transportHome);
const consoleControls=new Map();
let consoleKey='',consolePatchSource=null,consolePatchIndex=null,consoleDragPoint=null,consoleCordFrame=0;
const deskSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
deskSvg.classList.add('desk-cords');deskSvg.setAttribute('aria-hidden','true');
const movingDeskSvg=document.createElementNS(deskSvg.namespaceURI,'svg'),movingDeskPath=document.createElementNS(deskSvg.namespaceURI,'path');
movingDeskSvg.classList.add('desk-cords','desk-drag-cords');movingDeskSvg.setAttribute('aria-hidden','true');movingDeskSvg.append(movingDeskPath);
movingDeskPath.setAttribute('visibility','hidden');movingDeskPath.setAttribute('stroke-width','4.5');
let movingDeskFrame=0,cordMotion=null;
const steadyDeskCord=matchMedia('(prefers-reduced-motion: reduce)');
function stepDeskCord(state,point,now){
 if(!state||steadyDeskCord.matches)return {x:point.x,y:point.y,t:now,v:0};
 const dt=Math.min(.032,Math.max(.004,(now-state.t)/1000));
 const kick=Math.max(-36,Math.min(36,(point.y-state.y)*.42+(point.x-state.x)*.19));
 const v=(state.v+kick)*Math.exp(-8*dt);
 return {x:point.x,y:point.y,t:now,v:Math.abs(v)>.14?v:0};
}
const consoleCableColor=t=>/^#[0-9a-f]{6}$/i.test(t?.color??'')?t.color:'#148974';
function deskCordD(a,b,bounce=0){
 const sag=Math.min(33,9+Math.abs(a[0]-b[0])*.09)+bounce;
 return 'M '+a.join(' ')+' C '+a[0]+' '+(a[1]+sag)+' '+b[0]+' '+(b[1]+sag)+' '+b.join(' ');
}
function drawMovingDeskCord(){
 if(!consolePatchSource||!consoleDragPoint){cordMotion=null;movingDeskPath.setAttribute('visibility','hidden');return;}
 if(movingDeskFrame)return;
 movingDeskFrame=requestAnimationFrame(now=>{
  movingDeskFrame=0;
  const source=consolePatchSource,point=consoleDragPoint;
  if(!source||!point){cordMotion=null;movingDeskPath.setAttribute('visibility','hidden');return;}
  const view=consoleControls.get(source.id),jack=consolePatchIndex===null?view?.patch:view?.sendButtons[consolePatchIndex]?.sendJack;
  const a=deskJackCoords(jack),box=movingDeskSvg.getBoundingClientRect();
  if(!a){movingDeskPath.setAttribute('visibility','hidden');return;}
  cordMotion=stepDeskCord(cordMotion,point,now);
  movingDeskPath.setAttribute('d',deskCordD([a[0]-box.left,a[1]-box.top],[point.x-box.left,point.y-box.top],cordMotion.v));
  movingDeskPath.setAttribute('stroke',consoleCableColor(source));
  if(consolePatchIndex===null)movingDeskPath.removeAttribute('stroke-dasharray');
  else movingDeskPath.setAttribute('stroke-dasharray','7 5');
  movingDeskPath.setAttribute('visibility','visible');
  if(cordMotion.v)drawMovingDeskCord();
 });
}

const deskScroll=E('div','muse-desk-scroll'),deskChassis=E('div','muse-console');
const deskHeader=E('div','muse-io');deskHeader.setAttribute('aria-hidden','true');
const ioLeft=E('div','muse-io-group'),ioRight=E('div','muse-io-group'),plate=E('div','muse-plate');
for(let i=0;i<2;i++){const port=E('span','muse-xlr');port.append(E('i'),E('i'),E('i'));ioLeft.append(port);ioRight.append(E('span','muse-trs'));}
const maker=E('div','muse-maker'),model=E('div','muse-model'),gold=E('span'),subtitle=E('div','muse-sub');
maker.textContent='WHO GOT BARZ';gold.textContent='MIX STAGE';model.append('DUB ',gold);subtitle.textContent='CHANNEL MIXER';plate.append(maker,model,subtitle);
const leds=E('span','muse-io-leds'),power=E('i','muse-led muse-on-green');
leds.append(power);ioRight.append(leds);deskHeader.append(ioLeft,plate,ioRight);
for(const corner of ['tl','tr','bl','br']){const screw=E('i','muse-screw muse-'+corner);screw.setAttribute('aria-hidden','true');deskChassis.append(screw);}
consoleBank.before(deskScroll);deskScroll.append(deskChassis);deskChassis.append(deskHeader,consoleTransport,deskSvg,movingDeskSvg,consoleBank);
const auxOnDesk=control('+ Aux Return','Add an aux return for patching',()=>nameAuxReturn(aux=>{
 syncRouting();draw();scheduleLocalRecovery();status(aux.name+' ready for patching');
}));
auxOnDesk.type='button';auxOnDesk.className='desk-add-aux';deskChassis.insertBefore(auxOnDesk,deskSvg);

const deskJackCoords=node=>{if(!node)return null;const r=node.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];};
function drawDeskCords(){
 if(consoleCordFrame)return;
 consoleCordFrame=requestAnimationFrame(()=>{
  consoleCordFrame=0;
  if(!consoleBank.getClientRects().length)return;
  const box=deskSvg.getBoundingClientRect(),visible=deskScroll.getBoundingClientRect();
  const midpoint=node=>{const p=deskJackCoords(node);return p?[p[0]-box.left,p[1]-box.top]:null;};
  const visibleJack=node=>{const p=deskJackCoords(node);return p&&p[0]>=visible.left-32&&p[0]<=visible.right+32;};
  const pending=document.createDocumentFragment();
  const wire=(a,b,color,isSend=false)=>{
   if(!a||!b)return;
   const path=deskCordD(a,b);
   for(const [stroke,w,opacity,shift] of [['#34343a',6,'.36',2],[color,4,'1',0],['#fff',1,'.55',-1]]){
    const el=document.createElementNS(deskSvg.namespaceURI,'path');el.setAttribute('d',path);el.setAttribute('stroke',stroke);el.setAttribute('stroke-width',isSend?Math.max(1,w-1):w);if(isSend)el.setAttribute('stroke-dasharray','7 5');el.setAttribute('opacity',opacity);el.setAttribute('transform','translate(0 '+shift+')');pending.append(el);
   }
  };
  const all=[...consoleControls.values()];let count=0;
  for(const {t,patch,sendButtons} of all){
   const from=midpoint(patch);if(!from)continue;
   const target=t.output||'main',dest=consoleControls.get(target)?.jack,to=midpoint(dest);
   if(to&&(visibleJack(patch)||visibleJack(dest))&&count++<48)wire(from,to,consoleCableColor(t));
   for(const [i,send] of (t.sends||[]).entries()){
    const dest=consoleControls.get(send.target)?.jack,origin=sendButtons?.[i]?.sendJack,input=midpoint(dest);
    if(origin&&input&&(visibleJack(origin)||visibleJack(dest))&&count++<48)wire(midpoint(origin),input,consoleCableColor(t),true);
   }

  }
  deskSvg.replaceChildren(pending);
 });
}
deskScroll.addEventListener('scroll',()=>{drawDeskCords();drawMovingDeskCord();},{passive:true});
new ResizeObserver(drawDeskCords).observe(consoleBank);
const patchToast=E('div','desk-patch-toast');patchToast.setAttribute('role','status');patchToast.hidden=true;
consolePanel.append(patchToast);
let blockedJack=null,patchToastTimer;
function showPatchFeedback(id){
 blockedJack?.classList.remove('desk-patch-blocked');
 blockedJack=consoleControls.get(id)?.jack??null;blockedJack?.classList.add('desk-patch-blocked');
 patchToast.textContent='Feedback detected';patchToast.hidden=false;clearTimeout(patchToastTimer);
 patchToastTimer=setTimeout(()=>{blockedJack?.classList.remove('desk-patch-blocked');blockedJack=null;patchToast.hidden=true;},2100);
}
function paintConsolePatch(){
 for(const {t,patch,sendButtons,jack} of consoleControls.values()){
  if(jack){
   jack.classList.toggle('desk-send-target',consolePatchIndex!==null&&t.kind==='aux'&&canRouteAuxSend(consolePatchSource,t,routingData()));
   const source=consolePatchSource;
   jack.classList.toggle('desk-output-target',consolePatchIndex===null&&!!source&&(t.id==='main'||t.kind==='bus'||t.kind==='track'&&canRouteTrackOutput(source.id,t.id,routingData())));
  }
  for(const [i,{sendJack}] of sendButtons.entries())sendJack.setAttribute('aria-pressed',String(consolePatchSource===t&&consolePatchIndex===i));
  if(!patch)continue;
  patch.setAttribute('aria-pressed',String(consolePatchSource===t&&consolePatchIndex===null));
  patch.title='OUT · '+(t.output==='none'?'No Output':outputChannelName(routingData().find(b=>b.id===t.output)||mainStrip));
 }
 drawDeskCords();drawMovingDeskCord();
}
const outputChannelName=channel=>channel.id==='main'&&channel.name==='Main Master'?'Master':channel.name;
function trackOutputChoices(t){
 const strips=routingData();
 return [['main',outputChannelName(mainStrip)],...buses.map(b=>[String(b.id),b.name]),...tracks.filter(d=>canRouteTrackOutput(t.id,d.id,strips)).map(d=>[String(d.id),d.name]),['none','No Output']];
}
function setTrackOutput(t,value){
 if(!editOK()||!routingData().includes(t))return false;
 if(value==='none'){
  t.output='none';consolePatchSource=null;consolePatchIndex=null;consoleDragPoint=null;
  syncRouting();draw();scheduleLocalRecovery();status(t.name+' · No Output (sends still active)');return true;
 }
 return patchConsoleOutput(t,value);
}
function patchConsoleOutput(t,dest){
 if(!editOK()||!t||!routingData().includes(t)||!['track','aux'].includes(t.kind))return false;
 const target=routingData().find(c=>String(c.id)===String(dest));if(!target)return false;
 dest=target.id;
 if(target.kind==='aux'){status('Use a Send jack to patch into an Aux Return.');return false;}
 if(target.kind==='track'){if(!canRouteTrackOutput(t.id,dest,routingData())){showPatchFeedback(dest);return false;}}
 else if(dest!=='main'&&target.kind!=='bus')return false;
 t.output=dest;consolePatchSource=null;consolePatchIndex=null;consoleDragPoint=null;syncRouting();draw();scheduleLocalRecovery();
 status(t.name+' OUT → '+outputChannelName(target));return true;
}
let deskDragScroll=0;
function scrollDeskDuringPatch(){
 if(deskDragScroll)return;
 function tick(){
  deskDragScroll=0;if(!consoleDragPoint)return;
  const b=deskScroll.getBoundingClientRect(),x=consoleDragPoint.x;
  if(x>b.right-38)deskScroll.scrollLeft+=Math.min(24,Math.max(0,(x-b.right+38)*.55));
  else if(x<b.left+38)deskScroll.scrollLeft-=Math.min(24,Math.max(0,(b.left+38-x)*.55));
  const y=consoleDragPoint.y;
  if(y>b.bottom-24&&y<=b.bottom+16)deskScroll.scrollTop+=Math.min(12,Math.max(0,(y-b.bottom+24)*.4));
  else if(y<b.top+24&&y>=b.top-16)deskScroll.scrollTop-=Math.min(12,Math.max(0,(b.top+24-y)*.4));
  deskDragScroll=requestAnimationFrame(tick);
 }
 deskDragScroll=requestAnimationFrame(tick);
}
function patchArmedConsoleInput(t,dest,index=consolePatchIndex){
 if(index===null)return patchConsoleOutput(t,dest);
 const aux=auxes.find(a=>String(a.id)===String(dest)),slot=t?.sends[index];
 if(!slot||!routingData().includes(t)||!['track','aux'].includes(t.kind)||!editOK())return false;
 if(!aux){status('Drop a send on an Aux Return input.');return false;}
 if(!canRouteAuxSend(t.id,aux.id,routingData())){showPatchFeedback(aux.id);return false;}
 slot.target=aux.id;consolePatchSource=null;consolePatchIndex=null;consoleDragPoint=null;
 syncRouting();draw();scheduleLocalRecovery();status(t.name+' Send '+String.fromCharCode(65+index)+' → '+aux.name);return true;
}
function locateConsoleDrop(x,y,pointerType){
 const direct=document.elementFromPoint(x,y)?.closest('[data-console-input],[data-console-input-label]');
 if(direct)return direct.dataset.consoleInput??direct.dataset.consoleInputLabel;
 const board=deskScroll.getBoundingClientRect();
 if(x<board.left||x>board.right||y<board.top||y>board.bottom)return null;
 let target=null,distance=pointerType==='touch'?28:14;
 for(const {jack} of consoleControls.values()){
  if(!jack)continue;
  const p=deskJackCoords(jack);if(!p||p[0]<board.left||p[0]>board.right||p[1]<board.top||p[1]>board.bottom)continue;
  const d=Math.hypot(x-p[0],y-p[1]);
  if(d<distance){distance=d;target=jack.dataset.consoleInput;}
 }
 return target;
}
function wireConsolePatch(plug,t,index=null){
 let held=null,swallow=false;
 plug.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  swallow=false;held={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,slop:e.pointerType==='touch'?4:7};
  plug.setPointerCapture(e.pointerId);
 });
 plug.addEventListener('pointermove',e=>{
  if(held?.id!==e.pointerId)return;
  if(!held.drag&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>=held.slop){
   held.drag=true;consolePatchSource=t;consolePatchIndex=index;paintConsolePatch();
  }
  if(held.drag){
   const points=e.getCoalescedEvents?.(),p=points?.at(-1)??e;
   consoleDragPoint={x:p.clientX,y:p.clientY};drawMovingDeskCord();scrollDeskDuringPatch();
  }
 });
 const end=(e,commit)=>{
  if(held?.id!==e.pointerId)return;
  if(held.drag){
   const lastPoint=consoleDragPoint;
   swallow=true;consoleDragPoint=null;drawMovingDeskCord();
   const point=(e.clientX||e.clientY||!lastPoint)?{x:e.clientX,y:e.clientY}:lastPoint;
   const destination=commit?locateConsoleDrop(point.x,point.y,e.pointerType):null;
   if(destination==null||!patchArmedConsoleInput(t,destination,index)){
    consolePatchSource=null;consolePatchIndex=null;paintConsolePatch();
   }
  }
  held=null;
 };
 plug.addEventListener('pointerup',e=>end(e,true));
 plug.addEventListener('pointercancel',e=>end(e,false));
 plug.addEventListener('lostpointercapture',e=>end(e,false));
 plug.addEventListener('click',e=>{
  if(swallow&&e.detail){swallow=false;return;}
  const clear=consolePatchSource===t&&consolePatchIndex===index;consolePatchSource=clear?null:t;consolePatchIndex=clear?null:index;paintConsolePatch();
 });
}
consoleBank.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&consolePatchSource){e.preventDefault();consolePatchSource=null;consolePatchIndex=null;consoleDragPoint=null;paintConsolePatch();}
});

function renderMixerConsole(){
 if(viewerDock.hidden||viewMode!=='mixer-console')return;
 const channels=[...tracks,...auxes,...buses,mainStrip];
 const key=JSON.stringify(channels.map(t=>[t.id,t.name,t.color,trackMeterChannels(t)]));
 if(key!==consoleKey||channels.some(t=>consoleControls.get(t.id)?.t!==t)){
  consoleKey=key;consoleControls.clear();
  const left=deskScroll.scrollLeft;consoleBank.replaceChildren();if(!channels.includes(consolePatchSource)){consolePatchSource=null;consolePatchIndex=null;}
  const counts={};
  for(const t of channels){
   const isTrack=t.kind==='track',isMaster=t.id==='main',strip=E('section','console-strip');
   strip.dataset.channel=String(t.id);strip.dataset.bankKind=isMaster?'master':t.kind;
   const stripColor=/^#[0-9a-f]{6}$/i.test(t.color??'')?t.color:isMaster?'#cb641a':'#148974';
   strip.style.setProperty('--console-accent',stripColor);

   const label=E('header','console-label'),kind=E('span'),name=E('strong');
   const group=isTrack?'CH':isMaster?'MAIN':t.kind==='aux'?'AUX':'BUS';
   kind.textContent=isMaster?'MAIN':group+' '+String(counts[group]=(counts[group]||0)+1).padStart(2,'0');
   name.textContent=t.name;name.title=t.name;
   const color=E('label','desk-color-hit'),bar=E('i','desk-channel-color'),picker=E('input');
   picker.type='color';picker.value=stripColor;picker.setAttribute('aria-label','Change '+t.name+' color');
   picker.onchange=()=>{
    if(!editOK()||!/^#[0-9a-f]{6}$/i.test(picker.value))return;
    t.color=picker.value;strip.style.setProperty('--console-accent',t.color);draw();scheduleLocalRecovery();status(t.name+' color changed');
   };
   color.title='Change '+t.name+' color';bar.setAttribute('aria-hidden','true');color.append(bar,picker);label.append(kind,name,color);

   label.classList.add('muse-ch-head');kind.classList.add('muse-ch-num');name.classList.add('muse-ch-name');
   const eqBank=E('div','desk-eq');
   eqBank.setAttribute('role','group');eqBank.setAttribute('aria-label',t.name+' four-band EQ');
   const eqKnobs=DESK_EQ_BANDS.map((band,i)=>{
    const row=E('div','desk-eq-row'),caption=E('span','desk-eq-label'),hz=E('small');caption.textContent=band.label;
    hz.textContent=band.hz>=1000?(band.hz/1000)+' kHz':band.hz+' Hz';caption.append(hz);
    row.style.setProperty('--desk-band-color',band.color);
    const knob=rotary(t,band.label+' EQ',-12,12,.5,()=>t.deskEq?.[i]??0,v=>(v>0?'+':'')+v.toFixed(1)+' dB',v=>{
     if(!editOK())return;
     const values=deskEqValues(t.deskEq);if(values[i]===v)return;
     values[i]=v;t.deskEq=values;router?.setDeskEq(t);queueMasterOverview();scheduleLocalRecovery();
    },0);
    row.append(caption,knob);knob.classList.add('muse-dial');knob.querySelector('.rotary').classList.add('muse-knob');eqBank.append(row);return knob;
   });
   const switches=E('div','console-switches');
   const pan=isTrack?rotary(t,'Pan',-100,100,1,()=>Math.round(t.pan*100),v=>v===0?'C':Math.abs(v)+(v<0?' L':' R'),v=>{
    t.pan=v/100;if(nodes.has(t.id))router.setPan(t.id,t.pan);queueMasterOverview();
   },0):null;
   if(pan){
    const knobs=E('div','desk-knobs'),panRow=E('div','desk-knob-line'),panLabel=E('span');panLabel.textContent='PAN';
    pan.classList.add('muse-dial');pan.querySelector('.rotary').classList.add('muse-knob');panRow.append(panLabel,pan);knobs.append(panRow);switches.append(knobs);
   }
   const mix=E('div','console-mix-switches');
   const mute=isTrack?mixSwitch(t,'mute'):null;
   const solo=isTrack?mixSwitch(t,'solo'):null;
   if(mute){mute.classList.add('muse-mute');solo.classList.add('muse-solo');mix.append(mute,solo);}
   else{const tag=E('span');tag.textContent=isMaster?'MAIN OUT':channelTag(t);mix.append(tag);}
   switches.append(mix);
   const hardware=E('div','console-hardware'),inserts=E('div','console-inserts'),patchBay=E('div','console-patch');
   const insLabel=E('div','desk-inserts-label');insLabel.textContent='INSERTS';
   if(isMaster){const line=E('div','muse-power'),led=E('i','muse-led muse-on-green');line.append(led,'POWER');hardware.append(line);}
   inserts.setAttribute('aria-label',t.name+' inserts');inserts.setAttribute('role','group');
   const slots=t.fx.map((_,i)=>{
    const row=E('div','console-insert');
    const slot=control('',t.name+' insert '+(i+1),e=>activateInsert(t,i,slot,e));
    const bypass=control('⏻',t.name+' insert '+(i+1)+' bypass',()=>toggleInsert(t,i));
    slot.setAttribute('aria-haspopup','dialog');
    row.append(slot,bypass);inserts.append(row);return {slot,bypass};
   });
   const sendRack=E('div','desk-sends'),sendLabel=E('div','desk-inserts-label');
   sendLabel.textContent='SENDS';sendRack.setAttribute('role','group');sendRack.setAttribute('aria-label',t.name+' sends');sendRack.append(sendLabel);
   const sendButtons=(isTrack||t.kind==='aux')?Array.from({length:SLOT_COUNT},(_,i)=>{
    const slot=E('select','desk-send-slot');slot.setAttribute('aria-label',t.name+' send '+(i+1)+' destination');slot.dataset.consoleSend=String(i);
    const letter=E('span','desk-send-letter');letter.textContent=String.fromCharCode(65+i);
    const level=E('input','desk-inline-send-level');level.type='number';level.min='-60';level.max='0';level.step='.5';level.inputMode='decimal';level.setAttribute('aria-label',t.name+' send '+(i+1)+' level in decibels');
    const sendControl=E('label','desk-send-select');sendControl.append(letter,slot);
    slot.onchange=()=>{
     if(!editOK()){slot.value=t.sends[i]?.target||'';return;}
     if(!slot.value){
      t.sends[i].target='';syncRouting();draw();scheduleLocalRecovery();return;
     }
     if(!patchArmedConsoleInput(t,slot.value,i))slot.value=t.sends[i]?.target||'';
    };
    level.onchange=()=>{
     const send=t.sends[i];if(!editOK()||!send?.target||!Number.isFinite(level.valueAsNumber)){level.value=send?.db??-18;return;}
     send.db=limit(Math.round(level.valueAsNumber*2)/2,-60,0);level.value=send.db;
     syncRouting();renderMixerConsole();scheduleLocalRecovery();
    };
    const row=E('div','desk-send-row');
    const sendJack=control('',t.name+' patch Send '+String.fromCharCode(65+i));
    sendJack.type='button';sendJack.className='desk-send-jack';sendJack.title='Drag to an Aux Return input';sendJack.dataset.sendJack=String(i);
    wireConsolePatch(sendJack,t,i);row.append(sendControl,level,sendJack);sendRack.append(row);return {slot,level,sendJack,row};
   }):[];
   if(!sendButtons.length){sendRack.setAttribute('aria-hidden','true');sendRack.classList.add('desk-sends-spacer');}
   const outputSelect=(isTrack||t.kind==='aux')?selectField('Output',t.output,trackOutputChoices(t),(v,select)=>{
    if(!setTrackOutput(t,v))select.value=String(t.output||'main');
   }):null;
   if(outputSelect){
    switches.append(outputSelect);outputSelect.classList.add('desk-output-control');
    outputSelect.querySelector('select').setAttribute('aria-label',t.name+' output destination');
   }


   let patch=null,jack=null;
   const jackWrap=(button,label,direction)=>{
    const wrap=E('div','desk-jack-wrap desk-jack-'+direction),tag=E('span');tag.textContent=label;
    button.classList.add('desk-jack');if(direction==='in')wrap.dataset.consoleInputLabel=button.dataset.consoleInput;wrap.append(...(direction==='out'?[tag,button]:[button,tag]));return wrap;
   };
   if(isTrack||t.kind==='aux'){
    patch=control('','Patch '+t.name+' output');patch.setAttribute('data-console-out','');
    wireConsolePatch(patch,t);patchBay.append(jackWrap(patch,'OUT','out'));
   }
   if(isMaster||t.kind==='bus'||t.kind==='aux'||isTrack){
    jack=control('','Patch into '+t.name,()=>patchArmedConsoleInput(consolePatchSource,t.id));
    jack.dataset.consoleInput=t.id;patchBay.append(jackWrap(jack,isMaster?'MASTER IN':t.kind==='aux'?'SEND IN':t.kind==='bus'?'BUS IN':'IN','in'));
   }
   hardware.append(insLabel,inserts);
   const deck=E('div','console-deck'),db=trackDisplay(t,true);
   const fader=verticalFader(t,isTrack||isMaster?3.5:12,
    ()=>isTrack?Math.max(-60,20*Math.log10(t.gain)):t.level,
    v=>{
     if(isTrack){
      t.gain=v<=-60?0:Math.pow(10,v/20);
      router?.syncTrackGains(routingData());
      queueMasterOverview();
     }else{t.level=v;syncRouting();}
     refreshChannelFaders(t.id);
    },isTrack);
   deck.append(fader,db.u);strip.append(patchBay,label,hardware,sendRack,eqBank,switches,deck);consoleBank.append(strip);
   consoleControls.set(t.id,{t,db,fader,pan,mute,solo,slots,patch,jack,eqKnobs,sendButtons,outputSelect});
  }
  deskScroll.scrollLeft=left;
 }
 auxOnDesk.disabled=auxes.length>=SLOT_COUNT;paintConsolePatch();
 for(const {t,fader,pan,mute,solo,slots,eqKnobs,sendButtons,outputSelect} of consoleControls.values()){
  for(const [i,{slot,bypass}] of slots.entries()){
   const f=t.fx[i],name=INSERTS[f.type]?.title;
   const short={peq:'EQ',nodeEq:'DUB EQ',graphicEq:'GRAPHIC EQ',dubcomp:'COMP',comp:'COMP',dubdelay:'DLY',delay:'DLY',reverb:'VERB',widener:'WIDE',gate:'GATE',limiter:'LIMIT',high:'HPF',low:'LPF'}[f.type];
   slot.textContent=name?(short||name):'—';slot.title=t.name+' · '+(name||('Insert '+(i+1)));slot.dataset.slotColor=({peq:'mint',nodeEq:'mint',graphicEq:'mint',dubcomp:'amber',comp:'amber',reverb:'violet',widener:'cyan',dubdelay:'violet'})[f.type]||'mint';
   slot.dataset.loaded=String(!!name);slot.dataset.bypassed=String(!!name&&!f.on);
   bypass.disabled=!name;bypass.setAttribute('aria-pressed',String(!!name&&!f.on));
  }
  if(outputSelect){
   const select=outputSelect.querySelector('select'),choices=trackOutputChoices(t),signature=JSON.stringify(choices);
   if(select.dataset.choices!==signature){
    select.replaceChildren(...choices.map(([id,name])=>{const o=E('option');o.value=id;o.textContent=name;return o;}));select.dataset.choices=signature;
   }
   const out=String(t.output||'main');select.value=choices.some(([id])=>id===out)?out:'main';
  }
  const sendTargets=sendButtons.length?sendChoices(t).filter(([id])=>id!==NEW_AUX):[],sig=JSON.stringify(sendTargets);
  for(const [i,{slot,level,sendJack,row}] of sendButtons.entries()){
   const item=t.sends[i],target=auxes.find(a=>a.id===item?.target);
   if(slot.dataset.choices!==sig){
    slot.replaceChildren(...sendTargets.map(([id,label])=>{const opt=E('option');opt.value=id;opt.textContent=id?label:'No Send';return opt;}));
    slot.dataset.choices=sig;
   }
   const chosen=target?.id??'';if(slot.value!==chosen)slot.value=chosen;
   slot.dataset.active=String(!!target);sendJack.dataset.active=slot.dataset.active;row.dataset.active=slot.dataset.active;
   if(document.activeElement!==level)level.value=item?.db??-18;
   level.hidden=!target;level.title=(item?.db??-18)+' dB';
   slot.title=target?target.name:'No Send';
  }
  for(const knob of eqKnobs)knob.refreshLevel();
  fader.refreshLevel?.();pan?.refreshLevel?.();mute?.setAttribute('aria-pressed',String(t.mute));solo?.setAttribute('aria-pressed',String(t.solo));
 }
}

let viewerMixerKey='',viewerSpectrumLast=-Infinity;
const viewerFFT=[new Float32Array(4096),new Float32Array(4096)];
function renderViewerFaders(channels,selected){
 const key=JSON.stringify(channels.map(t=>[t.id,t.name,trackMeterChannels(t)]));
 if(key!==viewerMixerKey){
  viewerMixerKey=key;viewerFaders.clear();viewerFaderMeters.length=0;
  const x=viewerFaderBank.scrollLeft;viewerFaderBank.replaceChildren();
  for(const t of channels){
   const isTrack=t.kind==='track',cell=E('div','viewer-channel-fader');
   const label=control(t.name,'Show '+t.name+' inserts',()=>{stripSelect.value=String(t.id);stripSelect.onchange();});
   const db=trackDisplay(t),fader=verticalFader(t,isTrack||t.id==='main'?3.5:12,
    ()=>isTrack?Math.max(-60,20*Math.log10(t.gain)):t.level,
    v=>{
     if(isTrack){
      t.gain=v<=-60?0:Math.pow(10,v/20);
      router?.syncTrackGains(routingData());
      queueMasterOverview();
     }else{t.level=v;syncRouting();}
     refreshChannelFaders(t.id);
    },isTrack);
   cell.append(label,fader,db.u);viewerFaderBank.append(cell);viewerFaders.set(t.id,{label,fader,cell});viewerFaderMeters.push([t.id,db]);
  }
  viewerFaderBank.scrollLeft=x;
 }
 for(const [id,v] of viewerFaders){
  v.label.setAttribute('aria-pressed',String(id===selected.id));
  v.cell.classList.toggle('selected',id===selected.id);v.fader.refreshLevel?.();
 }
}
function refreshChannelFaders(id){
 for(const f of [$('track-'+id)?.querySelector('.track-fader'),$(String(id))?.querySelector('.track-fader'),document.querySelector('.master-track-row .track-fader')].filter((f,i)=>i<2||id==='main'))f?.refreshLevel?.();
 viewerFaders.get(id)?.fader.refreshLevel?.();
 consoleControls.get(id)?.fader.refreshLevel?.();
}
viewerLowerMode.onchange=()=>{
 const spectrum=viewerLowerMode.value==='spectrum';
 viewerFaderBank.hidden=spectrum;$('viewerLowerSpectrum').hidden=!spectrum;
 viewerSpectrumLast=-Infinity;paint();
};
function paintViewerLower(){
 if(viewerDock.hidden)return false;
 if(viewMode==='mixer-console'){
  const routedInputs=running&&router?new Set(tracks.filter(t=>typeof t.output==='number').map(t=>t.output)):null;
  for(const [id,e] of consoleControls){if(routedInputs?.has(id)&&!nodes.has(id))trackNode(e.t);drawTrackDb(id,e.db);}
  return true;
 }
 if(viewMode!=='channel-strip')return false;
 if(viewerLowerMode.value==='faders'){for(const [id,e] of viewerFaderMeters)drawTrackDb(id,e);return true;}
 const now=performance.now();if(now-viewerSpectrumLast<38)return true;viewerSpectrumLast=now;
 const canvas=$('viewerSpectrumCanvas'),g=canvas.getContext('2d'),d=Math.min(2,devicePixelRatio||1);
 const w=Math.round(canvas.clientWidth*d),h=Math.round(canvas.clientHeight*d);
 if(!w||!h)return true;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 g.clearRect(0,0,w,h);g.strokeStyle='#4f657e';g.lineWidth=d;
 g.beginPath();for(let j=1;j<5;j++){const y=j*h/5;g.moveTo(0,y);g.lineTo(w,y);}
 for(let j=1;j<=9;j++){const x=j*w/10;g.moveTo(x,0);g.lineTo(x,h);}g.stroke();
 if(!running||!analyserL||!analyserR||!audio){canvas.dataset.live='false';return true;}
 analyserL.getFloatFrequencyData(viewerFFT[0]);analyserR.getFloatFrequencyData(viewerFFT[1]);
 const fftHz=audio.sampleRate/analyserL.fftSize,n=Math.min(480,Math.max(32,Math.floor(w/d))),range=Math.min(20000,audio.sampleRate*.5)/20;
 let peak=-Infinity,peakHz=0;g.beginPath();for(let i=0;i<n;i++){
  const first=Math.max(1,Math.floor(20*Math.pow(range,i/n)/fftHz)),last=Math.min(viewerFFT[0].length-1,Math.max(first,Math.ceil(20*Math.pow(range,(i+1)/n)/fftHz)-1));
  let db=-Infinity;for(let k=first;k<=last;k++){
   const power=(Math.pow(10,viewerFFT[0][k]/10)+Math.pow(10,viewerFFT[1][k]/10))/2,bin=10*Math.log10(power);
   if(bin>peak){peak=bin;peakHz=k*fftHz;}db=Math.max(db,bin);
  }
  const x=i*w/(n-1),y=h-2-limit((db+90)/90,0,1)*(h-4);
  if(i===0)g.moveTo(x,y);else g.lineTo(x,y);
 }
 g.strokeStyle='#77e6f7';g.lineWidth=1.5*d;g.stroke();canvas.dataset.live='true';canvas.dataset.peakHz=peakHz.toFixed(1);return true;
}

const dockLocalView=mode=>mode==='orbit'||mode==='channel-strip'||mode==='mixer-console';
function renderViewerStrip(){
 if(viewerDock.hidden)return;
 if(viewMode==='mixer-console'){renderMixerConsole();return;}
 if(viewMode!=='channel-strip')return;
 if(stripOverride&&stripOverride.track!==active)stripOverride=null;
 const channels=[...tracks,...auxes,...buses,mainStrip];
 const selected=channels.find(c=>c.id===(stripOverride?.id??active))||mainStrip;
 renderViewerFaders(channels,selected);
 const sampleRate=audio?.sampleRate??48000;
 const key=JSON.stringify([selected.id,channels.map(c=>[c.id,c.name]),selected.fx.map(f=>[f.type,f.on]),sampleRate,bpm()]);if(key===stripKey)return;stripKey=key;
 $('viewerStripTitle').textContent=selected.name;$('viewerStripKind').textContent=channelTag(selected);
 const opts=channels.map(c=>{const o=E('option');o.value=c.id;o.textContent=c.name;return o;});
 stripSelect.replaceChildren(...opts);stripSelect.value=String(selected.id);
 const rack=$('viewerStripEffects'),slots=$('viewerStripSlots');
 rack.dataset.channel=String(selected.id);
 slots.replaceChildren();rack.replaceChildren();
 for(const [i,f] of selected.fx.entries()){
  const def=INSERTS[f.type],cell=E('div','viewer-fit-slot');
  cell.dataset.fitInsert=i; rack.append(cell);
  const open=control(def?def.title:'＋ Insert '+(i+1),
   def?('Open '+def.title+' at full size, insert '+(i+1)):('Add effect to '+selected.name+' insert '+(i+1)),
   ()=>def?openPluginWindow(selected,i):openInsertMenu(selected,i,open));
  open.classList.add('viewer-fit-open');open.setAttribute('aria-haspopup','dialog');cell.append(open);
  if(!def){cell.classList.add('viewer-fit-empty');continue;}
  const shell=createPluginShell(selected,i,{embedded:true});cell.append(shell.root);
  const {body,actionFooter}=shell;
  renderPremiumFxRack({rack:body,loaded:[[selected,f,i]],INSERTS,fxParams,sync:syncRackRouting,draw,toggleInsert,showSlot,channelTag,bpm,sampleRate,fxMeterSource,E,control,single:true,actionFooter});
 }
 fitViewerInserts();
}
function fitViewerInserts(){
 for(const cell of $('viewerStripEffects').querySelectorAll('.viewer-fit-slot')){
  const face=cell.querySelector('.viewer-plugin');
  if(!face||cell.clientWidth===0)continue;
  // offsetWidth uses the panel's own CSS pixels, not its scaled screen width.
  const rack=$('viewerStripEffects'),open=cell.querySelector('.viewer-fit-open');
  const remaining=Math.max(1,rack.clientHeight-(open?.offsetHeight??0)-15);
  const scale=Math.max(.05,Math.min(1,(cell.clientWidth-1)/Math.max(1,face.offsetWidth),remaining/Math.max(1,face.offsetHeight)));
  face.style.setProperty('--viewer-insert-scale',scale.toFixed(4));
 }
}
new ResizeObserver(fitViewerInserts).observe($('viewerStripEffects'));
stripSelect.onchange=()=>{
 const track=tracks.find(t=>String(t.id)===stripSelect.value);
 if(track)choose(track);
 else{stripOverride={id:stripSelect.value,track:active};renderViewerStrip();}
};

let viewMode='depth',orbitLast=0,orbitLevels=new Map(),orbitRedraw=0,orbitMasterImage={balance:0,side:0,energy:0};
const orbitMasterL=new Float32Array(4096),orbitMasterR=new Float32Array(4096);
function readOrbitMaster(){
 if(!running||!analyserL||!analyserR)return {balance:0,side:0,energy:0};
 analyserL.getFloatTimeDomainData(orbitMasterL);analyserR.getFloatTimeDomainData(orbitMasterR);
 let l2=0,r2=0,s2=0;
 for(let i=0;i<orbitMasterL.length;i++){const l=orbitMasterL[i],r=orbitMasterR[i];l2+=l*l;r2+=r*r;s2+=(l-r)**2;}
 const total=l2+r2;
 return {balance:total?(r2-l2)/total:0,side:total?Math.sqrt(s2/(2*total)):0,energy:Math.min(1,Math.sqrt(total/(2*orbitMasterL.length)))};
}
const orbit=mountOrbit(orbitPanel,{
 select:id=>{const t=tracks.find(t=>t.id===id);if(t)choose(t);},
 change:(id,key,value)=>{
  const t=tracks.find(t=>t.id===id);if(!t)return;
  const n=nodes.get(id);
  if(key==='mute'){if(t.mute!==value)toggleMix(t,'mute');return;}
  if(!Number.isFinite(value))return;
  if(key==='x'){t.pan=limit(value,-100,100)/100;router?.setPan(t.id,t.pan);}
  if(key==='y'){t.gain=value<=-60?0:10**(limit(value,-60,3.5)/20);router?.syncTrackGains(routingData());}
  if(key==='z'||key==='width'){const prop=key==='z'?'orbitDepth':'orbitWidth';t[prop]=limit(value,0,key==='z'?100:150)/100;router?.setSpace(t);}
  updateOrbit();
  if(!orbitRedraw)orbitRedraw=requestAnimationFrame(()=>{orbitRedraw=0;draw();});
 }
});
function updateOrbit(){
 if(viewerDock.hidden||orbitPanel.hidden)return;
 const now=performance.now();
 if(!running||now-orbitLast>66){
  orbitLast=now;orbitMasterImage=readOrbitMaster();orbitLevels=new Map(tracks.map(t=>[t.id,running&&nodes.has(t.id)?Math.min(1,Math.max(...nodes.get(t.id).meters.map(samplePeak))):0]));
 }
 orbit.update(tracks.map(t=>({id:t.id,name:t.name,color:t.color,x:Math.round(t.pan*100),y:t.gain>0?Math.round(20*Math.log10(t.gain)*10)/10:-60,z:Math.round((t.orbitDepth??0)*100),width:Math.round((t.orbitWidth??1)*100),mute:t.mute,loaded:!!t.clips.length,level:orbitLevels.get(t.id)||0})),active,orbitMasterImage);
}
function syncViewerControls(state){
 viewerView.disabled=false;
 if(state&&!dockLocalView(viewMode))viewMode=state.view;
 const scope=isScopeView(viewMode);
 viewerView.value=scope?'scope':viewMode;
 viewerScopeWrap.hidden=!scope;
 if(scope)viewerScope.value=viewMode;
 if(dockLocalView(viewMode)||!state){viewerCyan.hidden=true;viewerColorWrap.hidden=true;return;}
 viewerCyan.hidden=!state.cyanVisible;
 viewerCyan.setAttribute('aria-pressed',String(state.cyan));
 viewerColorWrap.hidden=!state.colorVisible;viewerColor.value=state.color;
}
function registerViewerControls(){
 viewerControlsOff?.();viewerControlsOff=null;
 const api=viewerApi();
 if(!api?.watchControls){syncViewerControls(null);return;}
 viewerControlsOff=api.watchControls(syncViewerControls);
}
let viewerInert=[];
function syncViewerWorkspace(){
 const expanded=!viewerDock.hidden,useConsole=expanded&&viewMode==='mixer-console';
 // Move the original transport, not a duplicate: state, handlers and meters
 // stay attached when the console opens or switches to another view.
 if(useConsole&&studioTransport.parentNode!==consoleTransport)consoleTransport.append(studioTransport);
 else if(!useConsole&&studioTransport.parentNode===consoleTransport)transportHome.after(studioTransport);
 viewerDock.toggleAttribute('data-expanded',expanded);
 if(expanded&&!viewerInert.length){
  viewerInert=[...viewerDock.parentElement.children].filter(el=>el!==viewerDock&&!el.inert);
  for(const el of viewerInert)el.inert=true;
 }else if(!expanded){
  for(const el of viewerInert)el.inert=false;
  viewerInert=[];
 }
}
viewerDock.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!viewerDock.hasAttribute('data-expanded')||e.defaultPrevented||fly||document.querySelector('dialog[open]'))return;
 e.preventDefault();e.stopPropagation();hideViewer();$('dubViewBtn').focus();
});
viewerView.onchange=()=>{
 viewMode=viewerView.value==='scope'?viewerScope.value:viewerView.value;syncViewerWorkspace();
 if(viewMode!=='channel-strip'){stripKey='';$('viewerStripEffects').replaceChildren();}
 orbitPanel.hidden=viewMode!=='orbit';stripPanel.hidden=viewMode!=='channel-strip';consolePanel.hidden=viewMode!=='mixer-console';viewerFrame.hidden=dockLocalView(viewMode);
 if(dockLocalView(viewMode)){
  viewerApi()?.detach();viewerLinked=false;viewerSyncKey='';syncViewerControls(null);if(viewMode==='orbit')updateOrbit();else{orbit.hide();renderViewerStrip();paint();}
 }else{
  orbit.hide();syncViewerControls(null);linkDubViewer();viewerApi()?.setView(viewMode);
 }
};
viewerScope.onchange=()=>{if(viewerView.value==='scope')viewerView.onchange();};
// A committed pointer selection hands the shortcut keys back to the
// workspace; keep focus during keyboard stepping through a native select.
function returnMenuFocusOnChange(select,returnFocus){
 let stepping=false;
 select.addEventListener('pointerdown',()=>{stepping=false});
 select.addEventListener('keydown',e=>{
  stepping=!e.ctrlKey&&!e.metaKey&&!e.altKey&&
   (['ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key)||e.key.length===1&&e.key!==' ');
 });
 select.addEventListener('keyup',()=>{stepping=false});
 select.addEventListener('blur',()=>{stepping=false});
 select.addEventListener('change',()=>{
  if(!stepping&&document.activeElement===select&&!document.querySelector('dialog[open]'))returnFocus();
 });
}
const focusViewerWorkspace=()=>{if(!viewerDock.hidden){viewerDock.tabIndex=-1;viewerDock.focus({preventScroll:true});}};
for(const select of [viewerView,viewerScope])returnMenuFocusOnChange(select,focusViewerWorkspace);
for(const name of ['masterSpecZoom','masterSpecPalette'])returnMenuFocusOnChange($(name),()=>$('play').focus({preventScroll:true}));

viewerColor.onchange=()=>viewerApi()?.setColor(viewerColor.value);
viewerCyan.onclick=()=>viewerApi()?.toggleCyan();

function syncEmbeddedViewerFinish(){
 try{
  const root=viewerFrame.contentDocument?.documentElement;
  if(!root)return;
  const host=document.documentElement;
  const pearl=host.dataset.finish==='pearl';
  root.toggleAttribute('data-mix-stage-pearl',pearl);
  if(pearl){
   const style=getComputedStyle(host);
   for(const token of ['ink','muted','bed','sub','strip-top','track-edge','btn-top','btn-bottom','btn-border','accent','accent-bg']){
    root.style.setProperty('--mix-stage-'+token,style.getPropertyValue('--'+token));
   }
  }
 }catch{} // The frame may not yet exist or be accessible.
}
function viewerApi(){try{return viewerFrame.contentWindow?.dubMixViewer;}catch{return null;}}
function linkDubViewer(){
 if(viewerDock.hidden||dockLocalView(viewMode)||!audio||!master||!viewerApi())return;
 if(!viewerLinked){viewerApi().attach({tap:master,clock:()=>({seconds:audiblePosition(),duration:sessionTail(),running:running&&audio.state==='running',epoch:viewerEpoch})});viewerLinked=true;}
 const key=[viewerEpoch,running,sessionTail(),audio.state,running?0:position()].join("|");
 if(key!==viewerSyncKey){viewerSyncKey=key;viewerApi().sync();}
}
function pauseViewer(){} // a passive visualizer, never an independent transport
function hideViewer(){
 stripKey='';$('viewerStripEffects').replaceChildren();
 viewerApi()?.detach();viewerLinked=false;viewerSyncKey='';viewerDock.hidden=true;syncViewerWorkspace();orbit.hide();$('dubViewBtn').setAttribute('aria-expanded','false');
}
$('dubViewClose').onclick=()=>{hideViewer();$('dubViewBtn').focus();};
viewerFrame.onload=()=>{try{const doc=viewerFrame.contentDocument;if(doc){
 syncEmbeddedViewerFinish();
 lockWorkspaceGestures(doc);
 doc.addEventListener('keydown',viewerTransportKeys,true);
 doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!viewerDock.hidden&&!doc.querySelector('dialog[open]')){e.preventDefault();hideViewer();$('dubViewBtn').focus();}});
 }}catch{}
 viewerLinked=false;viewerSyncKey='';
 // Restore the latest user choice before subscribing to the frame's
 // defaults; loading must never override a tap made on the host.
 const wanted=viewMode,api=viewerApi();
 if(!dockLocalView(wanted))api?.setView(wanted);
 registerViewerControls();linkDubViewer();
};
$('dubViewBtn').onclick=()=>{
 if(!viewerDock.hidden){hideViewer();return;}
 closeCommands();closeInsertMenu(false);
 if(!$('fxRack').hidden)setFxRack(false);
 viewerDock.hidden=false;syncViewerWorkspace();$('dubViewBtn').setAttribute('aria-expanded','true');
 if(!viewerFrame.getAttribute('src'))viewerFrame.src='./dub-viewer/embed.html?v=19';
 else linkDubViewer();
 updateOrbit();renderViewerStrip();if(viewerDock.hasAttribute('data-expanded')){viewerDock.tabIndex=-1;viewerDock.focus({preventScroll:true});}
};
function paintSpectrum(){if(!viewerDock.hidden){if(viewMode==='orbit')updateOrbit();else linkDubViewer();}}
const gridFeedbackKey='dub-grid-corrections-v1',gridFeedbackOpt='dub-grid-feedback-enabled-v1';
let feedbackOn=false, corrections=[],gridCorrections={};
try{
 feedbackOn=localStorage.getItem(gridFeedbackOpt)==='yes';
 const saved=JSON.parse(localStorage.getItem(gridFeedbackKey)||'{}');
 if(saved&&typeof saved==='object'&&!Array.isArray(saved))gridCorrections=saved;
}catch{}
$('feedbackOpt').checked=feedbackOn;
// Exact file identity is used only for local matching, never exported with examples.
const correctionIdentities=new WeakMap();
function fileCorrectionIdentity(file){
 if(!correctionIdentities.has(file)){
  const result=(async()=>{
   const buf=await file.arrayBuffer(),sum=await crypto.subtle.digest('SHA-256',buf);
   return Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join('');
  })().catch(()=>null);
  correctionIdentities.set(file,result);
 }
 return correctionIdentities.get(file);
}
function ownGridCorrection(r){
 return feedbackOn&&r?.identity&&Object.hasOwn(gridCorrections,r.identity)?gridCorrections[r.identity]:null;
}
function recallGridCorrection(r){
 const c=ownGridCorrection(r);
 if(!c||r.origin===null||r.fullMap?.length<2||!r.fullMap||!Number.isFinite(r.shift)||!Number.isFinite(c.correctedStart)||c.meter!==r.meterValue||Math.abs(c.bpm-r.bpmValue)>.5)return r;
 const t=c.correctedStart+r.shift,[,unit]=c.meter.split('/').map(Number),step=60/r.bpmValue*4/unit;
 const i=Math.round(mappedIndexAt(r.fullMap,t,step)),at=r.fullMap[i];
 if(!Number.isFinite(at)||Math.abs(at-t)>.075)return r;
 return {...r,origin:at,suggested:at,barBeatIndex:i,recalled:true,originalStart:r.suggested};
}
function rememberGridCorrection(r,p){
 if(!feedbackOn||!r?.identity||!Number.isFinite(r.shift)||!r.fullMap||r.fullMap!==p.map||r.meterValue!==p.meter)return false;
 const base=r.originalStart??r.suggested,old=ownGridCorrection(r);
 if(!Number.isFinite(base)||!Number.isFinite(p.at)||Math.abs(p.at-(r.suggested??base))<.001)return false;
 if(Math.abs(base-p.at)<.001&&!old)return false;
 const next={...gridCorrections};delete next[r.identity];
 next[r.identity]={kind:'grid-start',originalStart:base-r.shift,correctedStart:p.at-r.shift,bpm:p.bpm,meter:p.meter,beatOffset:p.zero-(Number.isInteger(r.barBeatIndex)?r.barBeatIndex:0)+(old&&r.recalled?old.beatOffset:0)};
 const entries=Object.entries(next).slice(-100);
 try{localStorage.setItem(gridFeedbackKey,JSON.stringify(Object.fromEntries(entries)));gridCorrections=Object.fromEntries(entries);feedbackUI();return true;}catch{return false;}
}
function feedbackUI(){
 const count=corrections.length+Object.keys(gridCorrections).length;
 $('feedbackInfo').textContent=count+' example'+(count===1?'':'s')+' on this device';
 $('feedbackDownload').disabled=!count;$('forgetGridFeedback').disabled=!Object.keys(gridCorrections).length;
}
$('feedbackDownload').onclick=()=>{
 const clean=[...corrections.map(({analysis,...record})=>record),...Object.values(gridCorrections)];if(!clean.length)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(clean,null,2)],{type:'application/json'})),a=E('a');
 a.href=url;a.download='dub-timing-feedback.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('dubFeedbackBtn').onclick=()=>{feedbackUI();$('dubFeedbackDialog').showModal();};
$('feedbackOpt').onchange=()=>{
 feedbackOn=$('feedbackOpt').checked;
 try{if(feedbackOn)localStorage.setItem(gridFeedbackOpt,'yes');else localStorage.removeItem(gridFeedbackOpt);}catch{}
 if(!feedbackOn)corrections=[];feedbackUI();
};
$('forgetGridFeedback').onclick=()=>{
 try{localStorage.removeItem(gridFeedbackKey);localStorage.removeItem(localGridChoiceKey);gridCorrections={};feedbackUI();}catch{}
};
function recordDubCorrection(){
 if(!feedbackOn||!lastDub||(!lastDub.bpm&&!lastDub.meter))return;
 const changedBpm=lastDub.bpm&&lastDub.bpm!==bpm()?bpm():null, changedMeter=lastDub.meter&&lastDub.meter!==$('meter').value?$('meter').value:null;
 if(!changedBpm&&!changedMeter)return;
 const v={analysis:lastDub.feedbackId,originalBpm:lastDub.bpm,originalMeter:lastDub.meter,changedBpm,changedMeter,engine:lastDub.model};
 const i=corrections.findIndex(c=>c.analysis===v.analysis);if(i>=0)corrections[i]=v;else corrections.push(v);
 feedbackUI();
}

$('beatFollow').onclick=()=>{
 if(gridPinned){gridPinned=false;gridPinAt=null;followBeat=true;originEdit++;draw();status('Grid unpinned. Bar 1 stays put until you apply a different grid.');return;}
 followBeat=!followBeat;metronome.clear();tickMetro();draw();status(followBeat?(beatMap?'Grid follows detected beats':'Follow beat is on; waiting for a reliable Instrumental map'):'Fixed BPM grid; audio unchanged');
};
const dialPosition=(value,min,max,center)=>value<=center?(value-center)/(center-min):(value-center)/(max-center);
const dialValue=(position,min,max,center)=>center+position*(position<=0?center-min:max-center);
function rotary(track,label,min,max,step,read,format,update,reset){
 const wrap=E('div','knob'), caption=E('span'), face=E('button','rotary fx-knob'), value=E('output','rotaryvalue');caption.textContent=label;face.type='button';face.setAttribute('role','slider');face.setAttribute('aria-label',track.name+' '+label);face.setAttribute('aria-valuemin',min);face.setAttribute('aria-valuemax',max);face.title='Drag up/down or sideways · arrow keys · double-tap, Ctrl-click or Command-click to reset';const marker=E('i','fx-knob-indicator');marker.setAttribute('aria-hidden','true');face.append(marker);wrap.append(caption,face,value);
 const paint=()=>{const v=limit(read(),min,max),a=dialPosition(v,min,max,reset)*135;face.style.setProperty('--turn',a+'deg');face.style.setProperty('--p',String((a/135+1)/2));face.style.setProperty('--pan-start',(Math.min(a,0)+135)+'deg');face.style.setProperty('--pan-end',(Math.max(a,0)+135)+'deg');face.style.setProperty('--pan-lit',a===0?'0':'1');value.textContent=format(v);face.setAttribute('aria-valuenow',String(+v.toFixed(2)));face.setAttribute('aria-valuetext',value.textContent)};
 const set=v=>{update(limit(Math.round(v/step)*step,min,max));paint()};
 let lastTouch=0;
 face.onpointerdown=e=>{
  if(e.button!==0)return;e.preventDefault();face.focus();
  if(e.ctrlKey||e.metaKey){lastTouch=0;set(reset);return;}
  const y=e.clientY,x=e.clientX,start=dialPosition(limit(read(),min,max),min,max,reset);let moved=false;
  face.setPointerCapture(e.pointerId);
  face.onpointermove=p=>{if(!moved&&Math.hypot(p.clientX-x,p.clientY-y)<3)return;moved=true;const p0=limit(start+(y-p.clientY+(p.clientX-x)*.65)/82,-1,1);set(dialValue(p0,min,max,reset));};
  face.onpointerup=p=>{face.onpointermove=null;if(p.pointerType!=='mouse'&&!moved){const now=performance.now();if(lastTouch&&now-lastTouch<325){set(reset);lastTouch=0;}else lastTouch=now;}else if(moved)lastTouch=0;};
  face.onpointercancel=()=>{face.onpointermove=null;lastTouch=0;};
 };
 face.oncontextmenu=e=>{if(e.ctrlKey||e.metaKey)e.preventDefault()};
 face.ondblclick=e=>{e.preventDefault();set(reset)};
 face.onkeydown=e=>{const add={ArrowUp:step,ArrowRight:step,ArrowDown:-step,ArrowLeft:-step,PageUp:step*10,PageDown:-step*10}[e.key];if(add!==undefined||['Home','End','0'].includes(e.key)){e.preventDefault();set(e.key==='0'?reset:e.key==='Home'?min:e.key==='End'?max:read()+add)}};
 wrap.refreshLevel=paint;paint();return wrap;
}
let closePrecisionFader=null;
function verticalFader(track,max,read,update,hardMute=false,precision=false){
 function openPrecision(){
  closePrecisionFader?.();
  const overlay=E('section','mobile-precision-fader'),heading=E('strong'),close=E('button');
  heading.textContent=track.name+' Volume';close.type='button';close.textContent='Close';
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-label',heading.textContent);
  overlay.style.cssText='position:fixed;z-index:2147483000;inset:auto 10px 16px auto;max-width:calc(100vw - 20px);padding:10px;background:var(--sub,#20252c);color:var(--ink,#fff);border:1px solid var(--track-edge,#777);border-radius:8px;display:grid;justify-items:center;gap:7px';
  close.style.minHeight='44px';
  const large=verticalFader(track,max,read,v=>{update(v);paint();},hardMute,true);
  const slider=large.querySelector('[role=slider]');large.style.gridTemplateRows='min(42dvh,230px) 20px';slider.style.cssText='height:100%;min-height:0;width:64px;touch-action:none';
  const listeners=new AbortController();
  function exit(){listeners.abort();overlay.remove();if(closePrecisionFader===exit)closePrecisionFader=null;}
  closePrecisionFader=exit;close.onclick=exit;
  document.addEventListener('pointerdown',e=>{if(!overlay.contains(e.target))exit();},{capture:true,signal:listeners.signal});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopImmediatePropagation();exit();}},{capture:true,signal:listeners.signal});
  window.addEventListener('pagehide',exit,{signal:listeners.signal});
  overlay.append(heading,large,close);document.body.append(overlay);
 }
 const wrap=E('div','track-fader'),ctl=E('button','track-fader-control'),slot=E('i','track-fader-slot'),cap=E('i','track-fader-cap'),zero=E('i','track-fader-unity'),value=E('output','track-fader-value');
 const top=.25,min=-60;
 const position=db=>db>=0?top*(1-db/max):top+(1-top)*(-db/-min);
 const level=y=>y<=top?max*(1-y/top):min*(y-top)/(1-top);
 ctl.type='button';ctl.setAttribute('role','slider');ctl.setAttribute('aria-label',track.name+' Volume');
 ctl.setAttribute('aria-orientation','vertical');ctl.setAttribute('aria-valuemin',min);ctl.setAttribute('aria-valuemax',max);
 if(!precision&&matchMedia('(pointer:coarse)').matches)ctl.style.touchAction='pan-x';
 ctl.title='Volume fader · drag vertically · double-click, double-tap, or 0 to reset';
 slot.append(zero,cap);ctl.append(slot);wrap.append(ctl,value);
 function paint(){
  const db=limit(read(),min,max),shown=hardMute&&db<=min?'−∞':(db>0?'+':'')+db.toFixed(1);
  cap.style.top=(position(db)*100)+'%';value.textContent=shown;
  ctl.setAttribute('aria-valuenow',String(+db.toFixed(2)));ctl.setAttribute('aria-valuetext',shown+' dB');
 }
 function set(v){update(limit(Math.round(v*10)/10,min,max));paint();}
 let drag=null,lastTap=null;
 const setAt=(p,y)=>set(level(limit((y-p.top)/p.h-p.grab,0,1)));
 ctl.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;e.preventDefault();e.stopPropagation();
  ctl.focus({preventScroll:true});if(e.ctrlKey||e.metaKey){lastTap=null;set(0);return;}
  const r=slot.getBoundingClientRect(),initial=(e.clientY-r.top)/Math.max(1,r.height);
  const from=position(limit(read(),min,max)),grab=Math.abs(initial-from)*r.height<=10?initial-from:0;
  drag={id:e.pointerId,top:r.top,h:Math.max(1,r.height),grab,x:e.clientX,y:e.clientY,moved:false};
  ctl.setPointerCapture(e.pointerId);
 };
 ctl.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
  if(!precision&&e.pointerType!=='mouse'&&!drag.moved&&Math.abs(e.clientX-drag.x)>Math.abs(e.clientY-drag.y)){drag=null;return;}
  drag.moved=true;lastTap=null;setAt(drag,e.clientY);
 };
 ctl.onpointerup=e=>{
  const p=drag;if(p?.id!==e.pointerId)return;
  drag=null;
  if(p.moved)return;
  if(!precision&&(e.pointerType!=='mouse'||matchMedia('(pointer:coarse)').matches)){openPrecision();return;}
  const now=performance.now(),same=lastTap?.type===e.pointerType&&now-lastTap.time<380&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<20;
  if(same){lastTap=null;set(0);return;}
  lastTap={x:e.clientX,y:e.clientY,time:now,type:e.pointerType};
  setAt(p,e.clientY);
 };
 ctl.onlostpointercapture=()=>{drag=null};ctl.onpointercancel=()=>{drag=null;lastTap=null};
 ctl.ondblclick=e=>{e.preventDefault();lastTap=null;set(0)};
 ctl.onkeydown=e=>{
  const delta={ArrowUp:.5,ArrowRight:.5,ArrowDown:-.5,ArrowLeft:-.5,PageUp:3,PageDown:-3}[e.key];
  if(delta!==undefined||['0','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();set(e.key==='0'?0:e.key==='Home'?min:e.key==='End'?max:read()+delta);}
 };
 wrap.refreshLevel=paint;paint();return wrap;
}
const copyJobs=[];
function drawCopies(){
 const count=copyJobs.filter(j=>j.url).length;$('copiesBtn').textContent=count?'MP3 copies ('+count+')':'MP3 copies';
 if(!$('copiesDialog').open)return;
 const list=$('copiesList');list.replaceChildren();
 if(!copyJobs.length){const e=E('p');e.textContent='Import an audio file to start.';list.append(e);return}
 for(const j of copyJobs){const row=E('div','copyrow'), title=E('strong');title.textContent=j.name;row.append(title);
 if(j.url){const link=E('a');link.href=j.url;link.download=j.name.replace(/\.[^.]+$/,'')+'.mp3';link.textContent='Download MP3';row.append(link);}
 else{const e=E('span');e.textContent=j.state;row.append(e);}list.append(row);}
}
function queueCopy(clip,file){
 const j={name:file.name,clip,state:'Queued'};copyJobs.push(j);
 if(/\.mp3$/i.test(file.name)||file.type==='audio/mpeg'){j.url=URL.createObjectURL(file);j.clip=null;}
 else if(clip.buffer.duration>900){j.state='Over the 15-minute copy limit';j.clip=null;}
 drawCopies();nextCopy();
}
function nextCopy(){
 if(copyActive||((importing||beatBusy)&&!$('copiesDialog').open))return;const j=copyJobs.find(x=>x.clip);
 if(!j)return;copyActive=true;j.state='Converting…';drawCopies();
 const b=j.clip.buffer, data=Array.from({length:Math.min(2,b.numberOfChannels)},(_,i)=>b.getChannelData(i).slice());
 let w=null,timer;
 function finish(out){clearTimeout(timer);w?.terminate();if(out?.blob)j.url=URL.createObjectURL(out.blob);else j.state=out?.error||'MP3 copy unavailable';j.clip=null;copyActive=false;drawCopies();setTimeout(nextCopy,10)}
 try{w=new Worker('./mp3-worker.js');w.onmessage=({data})=>{if(data.pct!==undefined){j.state='Converting '+data.pct+'%';if($('copiesDialog').open)drawCopies();}else finish(data)};
 w.onerror=()=>finish({error:'MP3 copy failed; original still in session'});timer=setTimeout(()=>finish({error:'MP3 copy timed out; original still in session'}),180000);w.postMessage({channels:data,rate:b.sampleRate},data.map(d=>d.buffer));}
 catch{finish({error:'MP3 copy unavailable; original still in session'});}
}
$('copiesBtn').onclick=()=>{$('copiesDialog').showModal();drawCopies();nextCopy()};
$('pluginLibraryBtn').onclick=()=>$('pluginLibrary').showModal();
const pluginFolder=$('pluginFolder'),pluginFiles=$('pluginFiles');
if(!('webkitdirectory' in pluginFolder)){$('pickPluginFolder').disabled=true;$('pluginLibraryStatus').textContent='This browser can choose individual files, but not folders.';}
$('pickPluginFolder').onclick=()=>pluginFolder.click();
$('pickPluginFiles').onclick=()=>pluginFiles.click();
for(const input of [pluginFolder,pluginFiles])input.onchange=()=>{
 const packages=listPluginPackages(input.files||[]), list=$('pluginInventory');input.value='';list.replaceChildren();
 for(const p of packages){const item=E('li'),name=E('strong'),info=E('span');name.textContent=p.name;info.textContent=p.format+' · not loaded';item.append(name,info);list.append(item);}
 $('pluginLibraryStatus').textContent=packages.length?packages.length+' plug-in package'+(packages.length===1?' found':'s found')+'. Nothing was loaded.':'No VST, VST3, or AAX packages were found in the selected items.';
};
function isImportAudio(f){
 const type=(f.type||'').toLowerCase(),ext=f.name.split('.').at(-1).toLowerCase();
 return !type.startsWith('video/')&&!['mp4','mov','mkv','avi','m4v'].includes(ext)&&(type.startsWith('audio/')||['wav','wave','flac','m4a','mp3','aif','aiff','aac','ogg','opus','caf','webm','wma'].includes(ext));
}
function retainedImportBytes(){
 const seen=new Set();let total=0;
 const add=b=>{if(b&&!seen.has(b)){seen.add(b);total+=bufferBytes(b)}};
 const clips=list=>{for(const c of list??[])add(c.buffer)};
 for(const t of tracks)clips(t.clips);
 for(const history of [...undoStack,...redoStack,pendingLiveEdit?.prior])if(history?.tracks)for(const list of history.tracks.values())clips(list);
 for(const row of clipboard??[])add(row.clip?.buffer);
 for(const job of copyJobs)add(job.clip?.buffer);
 for(const voice of scheduled.values())add(voice.s?.buffer);
 return total;
}
let pendingImportDecode=null;
async function decodeFile(f,{stem=false}={}){
 if(!f.size)throw Error('empty file');
 if(!stem&&f.size>200*1024*1024)throw Error('over 200 MB');
 if(!isImportAudio(f))throw Error('choose an audio file, not a video or document');
 // A timeout does not cancel decodeAudioData. Do not start a second decode
 // while the browser still retains working memory for the first one.
 if(pendingImportDecode)throw Error('the previous audio decode is still finishing; try again shortly');
 const info=await inspectImportHeader(f);
 let estimated;
 if(info.frames)estimated=peakImportEstimate(info);
 else {
  // Platform metadata is an estimate for compressed files, not a guarantee.
  // Add one quarter second for encoder delay and decoder rounding.
  const channels=info.channels||2;
  if(channels>8)throw Error('more than eight audio channels');
  estimated=Math.ceil(((await localMediaDuration(f))+.25)*IMPORT_RATE)*channels*4;
 }
 if(!stem)assertImportBudget(estimated,retainedImportBytes());
 if(!decoder)decoder=new OfflineAudioContext(2,1,IMPORT_RATE);
 const bytes=info.kind==='aiff'?await aiffForDecode(f,info):await f.arrayBuffer();let timer;
 const work=decoder.decodeAudioData(bytes);
 pendingImportDecode=work;
 const unlock=()=>{if(pendingImportDecode===work)pendingImportDecode=null};
 work.then(unlock,unlock);
 try{
  const buffer=await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('decoding timed out; try a shorter PCM WAV')),25000)})]);
  if(buffer.numberOfChannels>8)throw Error('more than eight decoded audio channels');
  if(!stem)assertImportBudget(bufferBytes(buffer),retainedImportBytes());
  return buffer;
 }finally{clearTimeout(timer)}
}
async function importFiles(list,targetId,dropAt=null){
 if(!list.length||recording||saving||importing)return;
 const start=targetId===null?null:tracks.find(t=>t.id===(targetId??active));const fail=[];let count=0,stems=0,ignored=0,shown='',initialInstrumental=null;
 const instrumental=instrumentalTrack();
 importing=true;buttons();$('importBtn').textContent='Importing…';
 try{
  const queue=[];
  for(const file of list){
   if(!isStemZip(file)){queue.push({file,stem:false});continue;}
   status('Looking for audio in '+file.name+'…');
   try{
    const zip=await zipAudioEntries(file);ignored+=zip.ignored;
    if(!zip.entries.length)fail.push(file.name+' (no audio files found)');
    for(const entry of zip.entries)queue.push({entry,stem:true});
   }catch(e){fail.push(file.name+' ('+(e.message||'could not open ZIP')+')');}
  }
  for(const item of queue){
   const stem=item.stem,name=item.entry?.name??item.file.name;
   status('Importing '+name+'…');
   try{
    const f=stem?await item.entry.read():item.file,midi=!stem&&isMidiFile(f);
    if(!stem&&targetId!==undefined&&start&&(start.format==='midi')!==midi)throw Error(midi?'drop MIDI onto a MIDI track':'drop audio onto an audio track');
    const target=stem?null:targetId!==undefined
     ? (count===0?start:null)
     : midi
      ? (count===0&&start?.format==='midi'?start:null)
      : (!instrumentalImportUsed&&instrumental&&instrumental.format!=='midi'?instrumental:null);
    if(!midi&&!instrumentalImportUsed&&target===instrumental&&f.size>0&&f.size<=25*1024**2&&isImportAudio(f))warmDub();
    let buffer,notes=null;
    if(midi){
     if(f.size>2*1024*1024)throw Error('MIDI files must be 2 MB or smaller');
     notes=readMidi(await f.arrayBuffer());
     const rate=24000;
     assertImportBudget(Math.ceil((notes.duration+.015)*rate)*8,retainedImportBytes());
     const rendered=midiPreview(notes,rate);
     buffer=new AudioBuffer({length:rendered.length,numberOfChannels:1,sampleRate:rate});buffer.copyToChannel(rendered,0);
    }else {buffer=await decodeFile(f,{stem});await prepareWaveform(buffer);}
    if(recording||saving)throw Error('stop recording and try again');
    const t=target||newTrack(f.name.replace(/\.[^.]+$/,''),midi?'midi':'auto');
    const at=dropAt??(target&&t.clips.length?Math.max(...t.clips.map(c=>c.at+clipTime(c))):0);
    const isFirstInstrumental=!midi&&t===instrumental&&!instrumentalImportUsed;
    if(!midi&&t===instrumental)instrumentalImportUsed=true;
    const c={at,buffer,name:f.name,original:f,...(notes?{midi:notes}:{})};t.clips.push(c);t.rowId='track-'+t.id;active=t.id;setSelection([clipId(c)]);shown=t.name;count++;if(stem)stems++;
    // Appending another take must not re-anchor all existing tracks.
    // A deliberate Analyze Beat can still use the newly selected clip.
    if(!midi){if(isFirstInstrumental)initialInstrumental=c;if(!stem)queueCopy(c,f);}
   }catch(e){const reason=e?.name==='EncodingError'?'unsupported or damaged audio; try a PCM WAV':(e?.message||'could not decode audio');fail.push(name+' ('+reason+')');}
  }
  if(count){undoStack=[];redoStack=[];if(router)router.rebuild(routingData());}if(count&&running)engine(position());draw();
  if(count)await finishImportWaves();
  if(count){const sc=$('scroll');sc.scrollLeft=0;const row=document.getElementById('track-'+active);if(row){const top=sc.getBoundingClientRect(),box=row.getBoundingClientRect();if(box.bottom>top.bottom||box.top<top.top+28)sc.scrollTop+=box.top-top.top-32;}}
  status((count&&stems===count?stems+' '+(stems===1?'stem':'stems')+' added':count===1?'Imported to '+shown:count?count+' files added':'Import failed')+(ignored?' · '+ignored+' non-audio '+(ignored===1?'entry':'entries')+' skipped':'')+(fail.length?' · '+fail.slice(0,2).join('; ')+(fail.length>2?' +' +(fail.length-2)+' more':''):''));
 }finally{
  importing=false;$('importBtn').textContent='Import';buttons();renderStatus();queueMasterOverview();queueStemGridAudit();if(count)scheduleLocalRecovery(100);
  if((stems||count>1||initialInstrumental)&&multitrackAudio()){
   trackoutAnalysisPending=true;
   if(!running)setTimeout(()=>{if(trackoutAnalysisPending&&!running&&!importing)void analyzeTrackouts();},1100);
  }else if(initialInstrumental)void beatCheck(initialInstrumental);
  setTimeout(nextCopy,0);
 }
 return {count,fail};
}
$('signalGenBtn').onclick=()=>{
 if(!editOK())return;
 const list=$('signalTrack'),options=tracks.filter(t=>t.format!=='midi').map(t=>new Option(t.name,String(t.id)));
 list.replaceChildren(...options);
 if(options.some(o=>Number(o.value)===active))list.value=String(active);
 if(!options.length){status('Add an audio track first.');return;}
 $('signalGenDialog').showModal();prewarmPlayback();
};
$('signalGenForm').onsubmit=e=>{
 e.preventDefault();
 if(!editOK())return;
 const t=tracks.find(t=>t.id===Number($('signalTrack').value)&&t.format!=='midi');
 if(!t)return;
 const hz=$('signalHz').valueAsNumber,seconds=$('signalSeconds').valueAsNumber,db=$('signalDb').valueAsNumber;
 if(![hz,seconds,db].every(Number.isFinite)||hz<1||hz>20000||seconds<.05||seconds>60||db< -90||db> -6)return;
 try{
  const rate=IMPORT_RATE,length=Math.round(seconds*rate);
  assertImportBudget(length*4,retainedImportBytes());
  const buffer=new AudioBuffer({length,sampleRate:rate,numberOfChannels:1}),samples=buffer.getChannelData(0);
  const amp=10**(db/20),step=2*Math.PI*hz/rate,fade=Math.round(.005*rate);
  for(let i=0;i<length;i++)samples[i]=amp*Math.sin(step*i)*Math.min(1,i/fade,(length-1-i)/fade);
  const c={at:Math.max(0,editCursor??audiblePosition()),buffer,name:hz+' Hz sine'};
  $('signalGenDialog').close();
  edit(()=>{t.clips.push(c);active=t.id;setSelection([clipId(c)]);},'Added '+c.name+' to '+t.name);
 }catch(err){$('signalGenDialog').close();status(err.message||'Could not create test tone.');}
};
$('importBtn').onclick=()=>{$('import').click();prewarmPlayback();};
function importTransportFocus(){
 if(fly||document.querySelector('dialog[open]'))return;
 const a=document.activeElement, importControl=a?.matches('#import,#importBtn,[aria-controls="commands-file"]');
 if(activeCommand?.panel.id==='commands-file')closeCommands();
 if(!importControl&&a!==document.body&&a?.isConnected)return;
 const workspace=document.querySelector('.studio');workspace.tabIndex=-1;workspace.focus({preventScroll:true});
}
$('import').onchange=async e=>{
 const list=[...e.target.files];e.target.value='';if(!list.length)return;
 importTransportFocus();prepareZipRecovery(list);
 try{await importFiles(list);}finally{importTransportFocus();}
};
$('scroll').ondragover=e=>{
 if(!e.dataTransfer?.types.includes('Files')||!trackDropTarget(e.clientX,e.clientY))return;
 e.preventDefault();e.dataTransfer.dropEffect='copy';
};
$('scroll').ondrop=e=>{
 if(!e.dataTransfer?.files.length)return;
 e.preventDefault();const dest=trackDropTarget(e.clientX,e.clientY);
 if(!dest){status('Drop audio on a track row or below the last audio track');return;}
 const t=dest.track, at=dest.header?(t?.clips.length?Math.max(...t.clips.map(c=>c.at+clipTime(c))):0):quantize((e.clientX-dest.left)/px());
 const files=[...e.dataTransfer.files];prepareZipRecovery(files);void importFiles(files,t?.id??null,at);
};
function micHelp(state){
 const box=$('micHelp');box.hidden=!state;
 if(!state)return;
 const pending=state==='waiting';
 $('micHelpTitle').textContent=pending?'Waiting for microphone access':'Microphone needs permission';
 $('micHelpText').textContent=pending?'If no prompt appears in this preview, open the same link directly in Safari.':'In Safari, open Website Settings and set Microphone to Allow. Then tap R or Retry mic.';
 $('micRetry').hidden=pending;$('micCancel').textContent=pending?'Cancel':'Dismiss';
}
$('micCancel').onclick=()=>{
 if(micPending)micPending.cancel();else micHelp(null);
 // Dismissing a permission request must not leave a red, unusable arm.
 if(!micActive()&&!recording){for(const t of tracks){t.arm=false;trackHolds.delete(t.id);}draw();}
};
$('micRetry').onclick=()=>{const t=tracks.find(t=>t.arm)||tracks.find(t=>t.id===active)||tracks[0];if(t)void armTrack(t,true)};
function releaseMic(){
 for(const n of [micSource,micTap,worklet,micMute])try{n?.disconnect()}catch{}
 mic?.getTracks().forEach(t=>t.stop());
 micSource=micTap=worklet=micMute=mic=null;
 setAudioMode('playback');$('mic').textContent='Enable mic';
}
function finishTake(data){
 if(!recording)return;
 if(data.started&&!saving&&!recording.confirmed){
  clearTimeout(recording.timer);recording.confirmed=true;recording.recordedAt=Date.now();
  status('Recording to '+recording.track.name);draw();
 }
 if(data.samples){recording.parts.push(data.samples);recording.peaks.append(data.samples);}
 if(!data.done)return;
 const r=recording,n=r.parts.reduce((v,c)=>v+c.length,0);clearTimeout(r.timer);recording=null;saving=false;
 if(pendingBeat)applyBeatResult(pendingBeat);
 if(n){
  const buffer=audio.createBuffer(1,n,audio.sampleRate),d=buffer.getChannelData(0);let j=0;
  for(const c of r.parts){d.set(c,j);j+=c.length}
  const finishedAt=r.finishedAt??Date.now();
  projectDetails=sessionDetails({...projectDetails,recordedAt:projectDetails.recordedAt??r.recordedAt??finishedAt-n/audio.sampleRate*1000,finishedAt});
  r.track.clips.push({at:r.at,buffer,name:'Vocal take'});undoStack=[];redoStack=[];
  status('Take added to '+r.track.name+' · export before closing');
 }else status(r.emptyHint||'No microphone samples captured.');
 draw();
}
function ensureMic(){
 if(worklet&&micActive())return init(true).then(()=>true);
 if(micLoading)return micLoading;
 if(!navigator.mediaDevices?.getUserMedia){status('Microphone access is unavailable in this browser. Open Dub Mix Stage in Safari or Chrome.');return Promise.resolve(false);}
 // WebKit checks the audio category synchronously at getUserMedia entry.
 setAudioMode('play-and-record');
 let request;try{request=navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});}catch(e){request=Promise.reject(e);}
 micPending=waitForMic(request);const streamPromise=micPending.promise.finally(()=>{micPending=null});
 const audioReady=init(true);status('Waiting for microphone permission…');micHelp('waiting');
 micLoading=Promise.allSettled([streamPromise,audioReady]).then(async ([stream,ready])=>{
  if(stream.status==='fulfilled')mic=stream.value;
  if(stream.status==='rejected')throw stream.reason;
  if(ready.status==='rejected')throw ready.reason;
  if(!tracks.some(t=>t.arm)){releaseMic();return false;}
  if(!audio.audioWorklet)throw Error('This browser does not support local recording.');
  micModule??=audio.audioWorklet.addModule('./capture.js?v=32').catch(e=>{micModule=null;throw e});await micModule;
  if(!tracks.some(t=>t.arm)||!micActive()){releaseMic();return false;}
  worklet=new AudioWorkletNode(audio,'local-capture',{channelCount:1,channelCountMode:'explicit'});
  micSource=audio.createMediaStreamSource(mic);
  micTap=audio.createAnalyser();micTap.fftSize=8192;micMute=audio.createGain();micMute.gain.value=0;
  micSource.connect(micTap).connect(worklet).connect(micMute).connect(audio.destination);
  worklet.port.onmessage=({data})=>finishTake(data);
  for(const source of mic.getAudioTracks())source.addEventListener('ended',()=>{if(recording)stop();else releaseMic();buttons();status('Microphone disconnected. Tap R again to reconnect.');},{once:true});
  micHelp(null);$('mic').textContent='Mic ready';const t=tracks.find(t=>t.arm);if(t)status('Mic input on '+t.name+' · press Play or Record to start.');return true;
 }).catch(e=>{
  releaseMic();if(e?.name==='MicRequestCancelled'){micHelp(null);status('Microphone request canceled. Tap R or Play to try again.');return false;}
  const blocked=['NotAllowedError','MicPromptTimeout','InvalidStateError','NotFoundError'].includes(e?.name);
  if(blocked)micHelp('blocked');else micHelp(null);
  status(e?.name==='MicPromptTimeout'?'No microphone prompt appeared. Open Dub Mix Stage directly in Safari or retry.':e?.name==='NotAllowedError'?'Microphone permission not granted. Check the website’s microphone settings.':/AudioSession category/i.test(e?.message||'')?'This preview could not switch to recording. Open Dub Mix Stage directly in Safari.':'Mic unavailable: '+(e?.message||'could not start input'));return false;
 }).finally(()=>{micLoading=null;buttons();paint()});
 buttons();return micLoading;
}
async function armTrack(t,force=false){
 if(t.format==='midi'){status('MIDI tracks import notes. Choose an audio track to record the microphone.');return;}
 if(recording||saving||recStarting)return;
 const wanted=force||!t.arm;for(const x of tracks){x.arm=wanted&&x===t;trackHolds.delete(x.id);}
 choose(t);
 if(!wanted){micPending?.cancel();micHelp(null);releaseMic();status('Track disarmed · microphone off.');buttons();return;}
 await ensureMic();
}
$('mic').onclick=()=>{const t=tracks.find(t=>t.arm)||tracks.find(t=>t.id===active)||tracks[0];if(t)void armTrack(t,true);};
async function startTake(){
 $('previewAudio').pause();pauseViewer();if(recording){stop();return}if(saving||recStarting)return;
 let track=tracks.find(t=>t.arm);
 if(!track){track=tracks.find(t=>t.id===active)||tracks[0];if(!track)return;for(const t of tracks)t.arm=t===track;choose(track);}
 const ticket=++recWanted;recStarting=true;buttons();
 try{
  const ready=await ensureMic();if(!ready||ticket!==recWanted||!track.arm||recording||saving)return;
  const at=position(),startFrame=Math.ceil((audio.currentTime+(running?.008:.035))*audio.sampleRate);
  // Preserve the zoom at take start; growing the capture grid must not
  // pull the current viewport away while the take is rolling.
  const oldPx=px(),gridEnd=Math.max(end(),at+8*bar());
  if(fitView){fitView=false;$('zoom').value=(oldPx*bar()).toFixed(3);}
  const take=recording={track,at,parts:[],peaks:newCapturePeaks(),gridEnd,confirmed:false,timer:null};worklet.port.postMessage({type:'start',frame:startFrame});
  if(!running)engine(at);
  status('Starting recording on '+track.name+'…');buttons();
  take.timer=setTimeout(()=>{if(recording===take&&!take.confirmed&&!saving){take.emptyHint='No microphone input reached the recorder. Check mic permission or select another input in your device settings.';stop();}},2500);
 }catch(e){status('Could not start recording: '+(e?.message||'microphone not ready'));}
 finally{if(ticket===recWanted){recStarting=false;buttons();}}
}
$('rec').onclick=()=>void startTake();
const exportDialog=$('exportDialog'),exportForm=$('exportForm'),exportNote=$('exportNote'),exportProgress=$('exportProgress');
function describeExport(){
 const hasAudio=!!arranged().length;$('exportFields').disabled=!hasAudio||saving;
 if(!hasAudio){exportNote.textContent='Add a clip to export audio. You can still download the session file below.';return;}
 const stems=$('exportMode').value==='stems',mp3=$('exportFormat').value==='mp3';
 exportNote.textContent=(stems?'One aligned file per track in a ZIP. Raw clip levels, no effects or faders.':'One stereo file with the mixer, effects, and tails.')+(mp3?' MP3 uses 192 kbps. Choose WAV for lossless audio.':' WAV uses 32-bit float.');
}
for(const field of [$('exportMode'),$('exportFormat')])field.onchange=describeExport;
$('export').onclick=()=>{
 if(!editOK())return;
 describeExport();exportProgress.textContent='';exportDialog.showModal();
};
exportDialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
exportForm.onsubmit=async event=>{
 event.preventDefault();
 if(!editOK()||!arranged().length)return;
 const mode=$('exportMode').value,format=$('exportFormat').value,speed=$('exportSpeed').valueAsNumber;
 const snapshot=routingData().map(t=>({...t,fx:t.fx.map(e=>({...e,params:e.params?{...e.params}:undefined})),sends:t.sends.map(s=>({...s})),clips:t.clips?.map(c=>({...c}))}));
 const rate=audio?.sampleRate||decoder?.sampleRate||48000;
 saving=true;buttons();$('exportFields').disabled=$('exportClose').disabled=$('projectBackup').disabled=$('copiesBtn').disabled=true;
 try{
  const result=await exportSession(snapshot,{mode,format,speed,rate},message=>{exportProgress.textContent=message;status(message);});
  const link=E('a');link.href=URL.createObjectURL(result.blob);link.download=result.name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  exportDialog.close();
  status((mode==='mix'?'Stereo mix exported':result.count+' aligned stems exported')+' · '+format.toUpperCase()+' · '+speed+'×.');
 }catch(e){exportProgress.textContent='Export failed: '+e.message;status(exportProgress.textContent);}
 finally{saving=false;$('exportClose').disabled=$('projectBackup').disabled=$('copiesBtn').disabled=false;describeExport();buttons();}
};

let previewUrl=null, renderBusy=false, outputEpoch=0;
function pcm16(channels,rate){const k=channels.length,n=channels[0].length,b=new ArrayBuffer(44+n*k*2),v=new DataView(b);
 const tag=(p,w)=>[...w].forEach((x,i)=>v.setUint8(p+i,x.charCodeAt(0)));
 tag(0,'RIFF');v.setUint32(4,b.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,k,true);v.setUint32(24,rate,true);v.setUint32(28,rate*k*2,true);v.setUint16(32,k*2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,n*k*2,true);
 let p=44;for(let j=0;j<n;j++)for(const c of channels){const x=limit(c[j],-1,1);v.setInt16(p,Math.round(x*(x<0?32768:32767)),true);p+=2;}return new Blob([b],{type:'audio/wav'});}
function setNative(blob){const a=$('previewAudio');a.pause();if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(blob);a.src=previewUrl;a.hidden=false;return a}
function outputSafe(){if(recording||saving){$('outputNote').textContent='Stop recording or wait for export before testing output.';return false;}if(running)stop();setAudioMode(micActive()?'play-and-record':'playback');return true}
$('outputBtn').onclick=()=>{$('outputDialog').showModal()};
$('outputDialog').onclose=()=>{outputEpoch++;$('previewAudio').pause()};
$('previewAudio').onplay=()=>{pauseViewer();if(recording||saving){$('previewAudio').pause();return;}if(running)stop()};
$('speakerTest').onclick=async()=>{if(!outputSafe())return;outputEpoch++;const rate=24000,length=rate*.65;const signal=Float32Array.from({length},(_,i)=>.16*Math.max(0,Math.min(1,i/600,(length-i)/900))*Math.sin(i/rate*440*2*Math.PI));const a=setNative(pcm16([signal],rate));try{await a.play();$('outputNote').textContent='Speaker test: one quiet tone. If you hear nothing, check the device’s audio output.';}catch{$('outputNote').textContent='Tap Play on the audio player. If it still won’t start, try the link in a fresh Safari or Chrome tab.';}};
$('renderListen').onclick=async()=>{
 if(renderBusy||!outputSafe())return;const used=playable(), message=$('outputNote');
 if(!used.length){message.textContent='Import an audio file and unmute its track before preparing playback.';return}
 const end=Math.max(...used.map(c=>c.at+clipTime(c))),first=Math.min(...used.map(c=>c.at));
 const start=offset<end?Math.max(offset,first):first, tail=fxTailSeconds(routingData().flatMap(t=>t.fx)), seconds=Math.min(60,end-start+tail),rate=44100;
 if(seconds<=0)return;
 renderBusy=true;const epoch=++outputEpoch;$('renderListen').disabled=true;$('previewAudio').pause();message.textContent='Rendering a local playback copy…';
 try{
  const ctx=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate);await prepareStockDynamics(ctx,routingData());const r=createRouter(ctx,ctx.destination);r.rebuild(routingData());
  for(const t of tracks){
   const strip=r.node(t);
   for(const c of t.clips){const over=Math.max(0,start-c.at),position=Math.max(0,c.at-start),len=Math.min(clipTime(c)-over,seconds-position);if(len<=0)continue;
    const src=ctx.createBufferSource();src.buffer=c.buffer;src.connect(strip.clipInput);src.start(position,sourceTime(c)+over,len);}
  }
  const mix=await ctx.startRendering();if(epoch!==outputEpoch)return;setNative(pcm16([mix.getChannelData(0),mix.getChannelData(1)],rate));
  message.textContent='Ready. Tap Play below to hear up to 60 seconds from '+clockTime(start)+'. This is a snapshot, not live monitoring.';
 }catch(e){if(epoch===outputEpoch)message.textContent='Could not render the preview: '+e.message;}
 finally{renderBusy=false;$('renderListen').disabled=false}
};
let mixSelected='main';
const channel=()=>routingData().find(c=>c.id===mixSelected)||mainStrip;
const channelTag=c=>({track:'Track',bus:'Master bus',aux:'Aux return',main:'Output'})[c.kind];
function selectField(label,value,values,change){
 const root=E('label','mixfield'), l=E('span');l.textContent=label;const s=E('select');s.setAttribute('aria-label',label);
 for(const [k,v] of values){const o=E('option');o.value=k;o.textContent=v;s.append(o)}
 s.value=value;s.onchange=()=>change(s.value,s);root.append(l,s);return root;
}
function valueField(label,value,min,max,step,unit,write){
 const wrap=E('label','mixfield'), text=E('span'), d=E('input');text.textContent=label+(unit?' ('+unit+')':'');d.type='number';d.min=min;d.max=max;d.step=step;d.value=value;d.setAttribute('aria-label',text.textContent);
 d.onchange=()=>{d.value=limit(Number.isFinite(d.valueAsNumber)?d.valueAsNumber:value,min,max);write(+d.value);};wrap.append(text,d);return wrap;
}
function syncRouting(){if(router)router.rebuild(routingData());renderViewerStrip();queueMasterOverview()}
const NEW_AUX='__new-aux';
let auxSerial=0;
function nextAuxNumber(){return Math.max(auxSerial,0,...auxes.map(a=>Number(a.id.split('-').at(-1))||0))+1;}
function addAuxReturn(name){
 if(auxes.length>=SLOT_COUNT)return null;
 const i=auxSerial=nextAuxNumber(),a=stripData('aux-'+i,name||'Aux Bus '+i,'aux');
 auxes.push(a);return a;
}
function auxRemovalReason(d){
 if(d.kind!=='aux'||!auxes.includes(d))return 'Aux return is unavailable.';
 if(tracks.some(t=>t.sends.some(s=>s.target===d.id)))return 'Set its sends to Off before removing this aux.';
 if(d.fx.some(f=>f.type))return 'Remove its inserts before removing this aux.';
 return '';
}
function detachAux(d){
 for(const i of d.fx.keys())closePluginWindow(pluginKey(d,i));
 auxes.splice(auxes.indexOf(d),1);
 if(mixSelected===d.id)mixSelected='main';
 if(stripOverride?.id===d.id)stripOverride=null;
 auxMeterBank.get(d.id)?.split.disconnect();auxMeterBank.delete(d.id);trackHolds.delete(d.id);
}
function removeEmptyAux(d){
 const reason=auxRemovalReason(d);if(!editOK()||reason){if(reason)status(reason);return;}
 pushEditHistory({aux:{entry:d,index:auxes.indexOf(d),present:true}});
 detachAux(d);syncRouting();draw();renderMixer();
 $('addAux').focus({preventScroll:true});status(d.name+' removed. Undo restores it.');
}
function nameAuxReturn(confirmed){
 if(auxes.length>=SLOT_COUNT)return;
 const returnFocus=document.activeElement,d=E('dialog','aux-name-dialog'),form=E('form'),title=E('h2'),label=E('label'),name=E('input'),err=E('output'),actions=E('div','aux-name-actions'),cancel=E('button'),ok=E('button');
 title.textContent='New Aux Return';title.id='aux-name-title';d.setAttribute('aria-labelledby',title.id);
 label.textContent='Aux name';name.type='text';name.maxLength=56;name.required=true;name.autocomplete='off';name.value='Aux Bus '+nextAuxNumber();label.append(name);
 err.setAttribute('role','alert');cancel.type='button';cancel.textContent='Cancel';cancel.onclick=()=>d.close();ok.type='submit';ok.textContent='OK';actions.append(cancel,ok);
 form.append(title,label,err,actions);d.append(form);document.body.append(d);
 form.onsubmit=e=>{
  e.preventDefault();const value=name.value.trim();
  if(!value){err.textContent='Enter a name for the aux return.';name.focus();return;}
  if(auxes.some(a=>a.name.toLowerCase()===value.toLowerCase())){err.textContent='An aux return already has that name.';name.focus();return;}
  const aux=addAuxReturn(value);if(!aux){err.textContent='All five aux returns are already in use.';return;}
  d.close();confirmed(aux);
 };
 d.onclose=()=>{d.remove();if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});};d.showModal();name.focus();name.select();
}
function sendChoices(t){return [['','Off'],...auxes.filter(a=>canRouteAuxSend(t.id,a.id,routingData())).map(a=>[a.id,a.name]),...(auxes.length<SLOT_COUNT?[[NEW_AUX,'+ New Aux Return…']]:[])];}
function sendDestination(t,slot,label,updated){
 return selectField(label,slot.target,sendChoices(t),(id,select)=>{
  if(id===NEW_AUX){
   select.value=slot.target;
   nameAuxReturn(aux=>{slot.target=aux.id;updated();status('Send loaded · '+aux.name);});
  }else{
   if(id&&!canRouteAuxSend(t.id,id,routingData())){select.value=slot.target;showPatchFeedback(id);return;}
   slot.target=id;updated();
   if(id)status('Send loaded · '+(auxes.find(a=>a.id===id)?.name||'Aux return'));
  }
 });
}
const nextEmptySend=(track,except=-1)=>track.sends.findIndex((s,i)=>i!==except&&!s.target);

function renderMixer(){
 const d=channel(), list=$('mixChannels'), detail=$('mixDetails');list.replaceChildren();detail.replaceChildren();
 for(const c of [...tracks,...auxes,...buses,mainStrip]){const btn=control(c.name,channelTag(c)+' '+c.name,()=>{mixSelected=c.id;renderMixer()});btn.setAttribute('aria-pressed',c.id===d.id);const k=E('span');k.textContent=channelTag(c);btn.append(k);list.append(btn)}
 const title=E('h3');title.textContent=d.name;detail.append(title);
 if(d.kind==='aux'){
  const actions=E('div','aux-remove-row'),reason=auxRemovalReason(d),remove=control('Remove empty aux','Remove empty aux '+d.name,()=>removeEmptyAux(d));
  remove.disabled=!!reason||!editOK();actions.append(remove);
  if(reason){const why=E('small');why.textContent=reason;actions.append(why);}
  detail.append(actions);
 }
 const top=E('div','mixsettings');const name=E('input');name.type='text';name.value=d.name;name.maxLength=56;name.setAttribute('aria-label','Channel name');
 name.onchange=()=>{d.name=name.value.trim()||d.name;draw();renderMixer()};const label=E('label','mixfield'),l=E('span');l.textContent='Channel name';label.append(l,name);top.append(label);
 if(d.kind==='track'||d.kind==='aux')top.append(selectField('Output',d.output,trackOutputChoices(d),v=>{if(setTrackOutput(d,v))renderMixer()}));
 if(d.kind!=='track')top.append(valueField('Fader',d.level,-60,12,.5,'dB',v=>{d.level=v;syncRouting()}));detail.append(top);
 const ihead=E('h4');ihead.textContent='Inserts';detail.append(ihead);
 for(const [i,f] of d.fx.entries()){
  const row=E('div','mixslot');
  const pick=control('Insert '+(i+1)+' · '+(INSERTS[f.type]?.title||'Empty'),'Choose effect for insert '+(i+1),e=>activateInsert(d,i,pick,e));pick.setAttribute('aria-haspopup','dialog');row.append(pick);
  const def=INSERTS[f.type];if(def){row.append(...fxFields(f,syncRouting));const b=control(f.on?'Bypass':'Enable','Toggle insert '+(i+1)+' bypass',()=>toggleInsert(d,i));b.setAttribute('aria-pressed',!f.on);row.append(b)}
  detail.append(row);
 }
 if(d.kind==='track'||d.kind==='aux'){const h=E('h4','mix-sends-head');h.textContent='Sends';
 const plus=control('+','Add another send',()=>{
  const next=nextEmptySend(d);if(next>=0)detail.querySelectorAll('select[data-send-destination]')[next]?.focus();
 });
 plus.disabled=nextEmptySend(d)<0;h.append(plus);detail.append(h);
 for(const [i,s] of d.sends.entries()){const row=E('div','mixslot');const destination=sendDestination(d,s,'Send '+(i+1),()=>{syncRouting();draw();renderMixer();detail.querySelectorAll('select[data-send-destination]')[i]?.focus({preventScroll:true});});destination.querySelector('select').dataset.sendDestination='';row.append(destination);
  const v=valueField('Send level '+(i+1),s.db,-60,0,.5,'dB',v=>{s.db=v;syncRouting()});v.querySelector('input').disabled=!s.target;row.append(v);detail.append(row);}
 }
 $('addAux').disabled=auxes.length>=SLOT_COUNT;$('addBus').disabled=buses.length>=SLOT_COUNT;
 $('mixNote').textContent=auxes.length+'/5 aux · '+buses.length+'/5 buses';
}
function shortFx(k){return {trim:'TR',low:'LP',high:'HP',peq:'EQ',graphicEq:'GE',nodeEq:'DEQ',widener:'WD',comp:'CP',dubcomp:'DC',gate:'NG',limiter:'PL',reverb:'RV',delay:'DL',dubdelay:'DD'}[k]||''}
function inlineSlots(t){
 const bank=E('div','inlineSlots');
 for(const key of (t.kind==='track'||t.kind==='aux'?['insert','send']:['insert'])){
  const row=E('div','slotRail'),label=E('span');label.textContent=key==='insert'?'INS':'SEND';row.append(label);
  (key==='insert'?t.fx:t.sends).forEach((slot,i)=>{
   const target=key==='insert'?INSERTS[slot.type]?.title:auxes.find(a=>a.id===slot.target)?.name;
   const short=key==='insert'?shortFx(slot.type):target?'A'+(auxes.findIndex(a=>a.id===slot.target)+1):'';
   const title=t.name+' '+key+' '+(i+1)+': '+(target||'empty')+(key==='insert'&&target&&!slot.on?' (bypassed)':'');
   const b=control(short||String(i+1),title,e=>key==='insert'?activateInsert(t,i,b,e):showSlot(t,key,i));if(key==='insert'){b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');}b.dataset.slotTrack=t.id;b.dataset.slotKind=key;b.dataset.slotIndex=i;
   b.className='inlineSlot'+(target?' assigned':'')+(key==='insert'&&target&&!slot.on?' bypassed':'');row.append(b);
  });bank.append(row);
 }
 return bank;
}
let fxRackKey=null,fxRackFocus=null,fxRackFrame=0;
function setFxRack(open,restore=false){
 const rack=$('fxRack'),toggle=$('fxRackToggle');
 if(open){fxRackFocus=document.activeElement;if(!viewerDock.hidden)hideViewer()}
 rack.hidden=!open;toggle?.setAttribute('aria-expanded',String(open));
 if(open){renderFxRack();if(restore)$('fxRackClose').focus()}
 else if(restore){const view=document.querySelector('[aria-controls="commands-view"]');
   const target=fxRackFocus?.isConnected&&!fxRackFocus.closest('[hidden]')?fxRackFocus:view;
   target?.focus();fxRackFocus=null}
}
function syncRackRouting(){
 if(fxRackFrame)return;
 fxRackFrame=requestAnimationFrame(()=>{fxRackFrame=0;syncRouting()});
}
function fxMeterSource(channel,i){
 const effect=router?.insertEffect(channel.id,i,channel.fx[i]?.type);
 return effect&&audio&&audio.state==='running'&&(running||recording?.confirmed)?{audio,effect}:null;
}
function renderFxRack(){
 if($('fxRack').hidden)return;
 const loaded=[];
 for(const c of [...tracks,...auxes,...buses,mainStrip])c.fx.forEach((f,i)=>{if(INSERTS[f.type])loaded.push([c,f,i])});
 const sampleRate=audio?.sampleRate??48000;
 const key=JSON.stringify([sampleRate,bpm(),loaded.map(([c,f,i])=>[c.id,c.name,i,f])]);
 if(key===fxRackKey)return;fxRackKey=key;
 renderPremiumFxRack({rack:$('fxRackContent'),loaded,INSERTS,fxParams,sync:syncRackRouting,draw,toggleInsert,showSlot,channelTag,bpm,sampleRate,fxMeterSource,E,control});
}
$('fxRackClose').onclick=()=>setFxRack(false,true);
$('fxRack').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();setFxRack(false,true)}});
const pluginWindows=new Map();
let pluginWindowDepth=0;
function pluginWorkspace(){
 const shell=document.querySelector('.studio').getBoundingClientRect(),gap=6;
 const top=Math.max(0,shell.top)+gap,bottom=Math.max(top+32,Math.min(innerHeight,shell.bottom)-gap);
 const dockTopLimit=Math.max(top,document.querySelector('.command-bar').getBoundingClientRect().bottom+gap);
 const left=Math.max(0,shell.left)+gap,right=Math.max(left+32,Math.min(document.documentElement.clientWidth,shell.right)-gap);
 const dock=$('pluginWindows');
 dock.style.setProperty('--plugin-top',dockTopLimit+'px');dock.style.setProperty('--plugin-bottom',Math.max(0,innerHeight-bottom)+'px');
 dock.style.setProperty('--plugin-right',Math.max(0,document.documentElement.clientWidth-right)+'px');
 dock.style.setProperty('--plugin-left',left+'px');dock.style.setProperty('--plugin-height',(bottom-top)+'px');
 // Dock beside the strip when there is room, otherwise above or below
 // its insert buttons. Floating windows keep their manual placement.
 if(viewerDock.hidden&&pluginWindows.size){
  const rows=[...pluginWindows.values()].map(w=>pluginSlot(w.t,w.i)?.closest('.slotRail')).filter(Boolean);
  const rects=rows.map(el=>el.getBoundingClientRect()).filter(r=>r.width>0&&r.bottom>top&&r.top<bottom);
  if(rects.length){
   const gap=7,railRight=Math.max(...rects.map(r=>r.right)),railTop=Math.min(...rects.map(r=>r.top)),railBottom=Math.max(...rects.map(r=>r.bottom));
   const side=right-Math.max(left,railRight+gap),above=Math.max(0,railTop-gap-dockTopLimit),below=Math.max(0,bottom-railBottom-gap);
   const dockLeft=side>=280?Math.max(left,railRight+gap):left;
   const dockTop=side>=280||above>below?dockTopLimit:Math.max(dockTopLimit,railBottom+gap);
   const dockHeight=side>=280?bottom-dockTopLimit:Math.max(64,above>below?above:below);
   dock.dataset.laneSafe='true';
   dock.style.setProperty('--plugin-dock-top',dockTop+'px');
   dock.style.setProperty('--plugin-dock-width',Math.min(660,right-dockLeft)+'px');
   dock.style.setProperty('--plugin-dock-height',dockHeight+'px');
   return {top,bottom,left,right};
  }
 }
 delete dock.dataset.laneSafe;
 return {top,bottom,left,right};
}
function placePluginWindow(root,x,y,width,area=pluginWorkspace()){
 if(!root.classList.contains('plugin-window-floated'))root.dataset.floatWidth=String(width);
 root.classList.add('plugin-window-floated');
 root.style.width=Math.min(width,area.right-area.left)+'px';
 const rect=root.getBoundingClientRect();
 root.style.left=limit(x,area.left,Math.max(area.left,area.right-rect.width))+'px';
 root.style.top=limit(y,area.top,Math.max(area.top,area.bottom-rect.height))+'px';
}
function fitPluginWindows(){
 if(!pluginWindows.size)return;
 const area=pluginWorkspace();
 for(const w of pluginWindows.values())if(w.root.classList.contains('plugin-window-floated')){
  const r=w.root.getBoundingClientRect();placePluginWindow(w.root,r.left,r.top,Number.parseFloat(w.root.dataset.floatWidth)||r.width,area);
 }
}
function enablePluginDrag(root,head){
 let drag=null;
 const raise=()=>{root.style.zIndex=++pluginWindowDepth;};
 root.addEventListener('pointerdown',raise);
 root.addEventListener('focusin',raise);
 head.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||e.target.closest('button,input,select,a'))return;
  const r=root.getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,width:r.width};
  head.setPointerCapture(e.pointerId);
 });
 head.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!root.classList.contains('plugin-window-floated')&&Math.hypot(dx,dy)<3)return;
  placePluginWindow(root,drag.left+dx,drag.top+dy,drag.width);
  e.preventDefault();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])
  head.addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null});
 head.tabIndex=0;head.setAttribute('aria-label','Move plug-in window; use arrow keys');
 head.addEventListener('keydown',e=>{
  if(e.target!==head||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  const r=root.getBoundingClientRect(),step=e.shiftKey?32:8;
  placePluginWindow(root,r.left+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),r.top+step*((e.key==='ArrowDown')-(e.key==='ArrowUp')),r.width);
  e.preventDefault();
 });
}
let previousPluginScrollTop=0;
$('scroll').addEventListener('scroll',e=>{
 const y=e.currentTarget.scrollTop;if(y!==previousPluginScrollTop){previousPluginScrollTop=y;fitPluginWindows();}
},{passive:true});
window.addEventListener('resize',fitPluginWindows);
window.visualViewport?.addEventListener('resize',fitPluginWindows);
if(typeof ResizeObserver!=='undefined'){
 const observer=new ResizeObserver(fitPluginWindows);
 for(const el of [document.querySelector('.studio'),document.querySelector('.command-bar')])observer.observe(el);
}


const pluginKey=(t,i)=>String(t.id)+':'+i;
const pluginSlot=(t,i)=>document.querySelector('[data-slot-track="'+t.id+'"][data-slot-kind="insert"][data-slot-index="'+i+'"]');
function closePluginWindow(k,restore=false){
 const w=pluginWindows.get(k);if(!w)return;
 if(fly&&w.root.contains(fly.anchor))closeInsertMenu(false);
 pluginWindows.delete(k);w.root.remove();
 if(restore)(pluginSlot(w.t,w.i)||$('mixerBtn'))?.focus({preventScroll:true});
}
function renderPluginWindow(w){
 const f=w.t.fx[w.i], def=INSERTS[f?.type];
 if(!def){closePluginWindow(w.key);return}
 const sampleRate=audio?.sampleRate??48000, key=JSON.stringify([w.t.name,f,bpm(),sampleRate]);
 if(w.last===key)return;w.last=key;
 const focused=w.root.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
 w.title.textContent=def.title;
 w.where.textContent=w.t.name+' · Insert '+(w.i+1);
 renderPremiumFxRack({rack:w.body,loaded:[[w.t,f,w.i]],INSERTS,fxParams,sync:syncRackRouting,draw,toggleInsert,showSlot,channelTag,bpm,sampleRate,fxMeterSource,E,control,single:true,actionFooter:w.actionFooter});
 if(focused)Array.from(w.root.querySelectorAll('[aria-label]')).find(el=>el.getAttribute('aria-label')===focused)?.focus({preventScroll:true});
}
const collapsedViewerPlugins=new WeakMap();
function createPluginShell(t,i,{embedded=false}={}){
 const root=E('section','plugin-window'+(embedded?' viewer-plugin':'')),head=E('header','plugin-window-head'),title=E('strong'),where=E('span'),body=E('div','plugin-window-body');
 const key=pluginKey(t,i),def=INSERTS[t.fx[i]?.type];
 if(['reverb','dubdelay'].includes(t.fx[i]?.type))root.classList.add('time-effect-window');

 title.textContent=def?.title||'Plug-in';where.textContent=t.name+' · Insert '+(i+1);
 title.id=(embedded?'viewer-plugin-title-':'plugin-window-title-')+String(t.id)+'-'+i;
 root.setAttribute('role',embedded?'region':'dialog');root.setAttribute('aria-labelledby',title.id);
 if(embedded)root.dataset.viewerInsert=i;
 const tools=E('div','plugin-window-tools'),actionFooter=E('div','plugin-window-preset-actions');
 tools.setAttribute('role','group');tools.setAttribute('aria-label','Plug-in actions');

 const setCollapsed=on=>{
  if(on)collapsedViewerPlugins.set(t.fx[i],def?.title);else collapsedViewerPlugins.delete(t.fx[i]);
  root.classList.toggle('viewer-plugin-collapsed',on);body.hidden=tools.hidden=on;
  close.textContent=on?'＋':'×';close.title=on?'Show plug-in controls':'Hide plug-in controls';close.setAttribute('aria-label',close.title);
 };
 const close=control('×','Close plug-in window',()=>embedded?setCollapsed(!body.hidden):closePluginWindow(key,true));
 const change=control('Change','Change effect',()=>openInsertMenu(t,i,change));change.setAttribute('aria-haspopup','dialog');
 tools.append(actionFooter,change,control('Remove','Remove effect',()=>{
  if(!editInsert(t,i,f=>initFx(f,'')))return;collapsedViewerPlugins.delete(t.fx[i]);closePluginWindow(key,!embedded);syncRouting();draw();
  if(embedded)$('viewerStripSlots').querySelector('button')?.focus({preventScroll:true});else pluginSlot(t,i)?.focus({preventScroll:true});
 }));
 head.append(title,where,close);root.append(head,body,tools);
 if(embedded)setCollapsed(collapsedViewerPlugins.get(t.fx[i])===def?.title);
 else enablePluginDrag(root,head);
 return {root,title,where,body,close,actionFooter};
}
function openPluginWindow(t,i,keep=false){
 if(!INSERTS[t.fx[i]?.type])return;
 const key=pluginKey(t,i);
 if(!keep)for(const k of [...pluginWindows.keys()])if(k!==key)closePluginWindow(k);
 if($('mixerDialog').open)$('mixerDialog').close();
 closeInsertMenu(false);
 let w=pluginWindows.get(key);
 if(!w){
  w={key,t,i,...createPluginShell(t,i),last:null};pluginWindows.set(key,w);
 }
 $('pluginWindows').append(w.root);
 renderPluginWindow(w);fitPluginWindows();w.close.focus({preventScroll:true});
}
function activateInsert(t,i,anchor,e){
 if(INSERTS[t.fx[i]?.type])openPluginWindow(t,i,!!(e?.shiftKey||e?.ctrlKey||e?.metaKey));
 else openInsertMenu(t,i,anchor);
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||fly||document.querySelector('dialog[open]'))return;
 const windows=[...$('pluginWindows').children],target=windows.find(w=>w.contains(document.activeElement))||windows.at(-1);
 const w=[...pluginWindows.values()].find(w=>w.root===target);
 if(w){e.preventDefault();closePluginWindow(w.key,true)}
});
const effectCatalog=[
 {name:'EQ & Filters',lines:[{name:'Mix Stage Filters',items:['peq','graphicEq','nodeEq','high','low']}]},
 {name:'Dynamics',lines:[{name:'Mix Stage Dynamics',items:['dubcomp','gate','limiter']}]},
 {name:'Reverb & Delay',lines:[{name:'Mix Stage Time',items:['reverb','dubdelay']}]},
 {name:'Stereo',lines:[{name:'Mix Stage Image',items:['widener']}]},
 {name:'Utility',lines:[{name:'Mix Stage Essentials',items:['trim']}]}
];
function fxFields(f,write){const def=INSERTS[f.type];if(!def)return[];
 if(!def.params)return[valueField(def.param,f.value,def.min,def.max,def.step,def.unit,v=>{f.value=v;refreshPremiumFx(f);write()})];
 Object.assign(f.params??={},fxParams(f.type,f));
 return def.params.map(q=>valueField(q.param,f.params[q.key],q.min,q.max,q.step,q.unit,v=>{f.params[q.key]=v;f.value=f.params[def.params[0].key];refreshPremiumFx(f);write()}));}
function initFx(f,type){f.type=type;f.value=INSERTS[type]?.init??0;f.on=true;
 f.params=INSERTS[type]?.params?Object.fromEntries(INSERTS[type].params.map(q=>[q.key,q.init])):undefined;}
let fly=null;
function closeInsertMenu(restoreFocus=true){
 if(!fly)return;const {anchor}=fly;fly=null;const root=$('insertFlyout');root.hidden=true;root.replaceChildren();
 anchor.setAttribute('aria-expanded','false');if(restoreFocus&&anchor.isConnected)anchor.focus();
}
function applyFlyout(type,action){
 if(!fly)return;const {track,i,anchor}=fly, name=track.name, inMixer=!!anchor.closest('#mixerDialog'), f=track.fx[i];
 if(!editInsert(track,i,slot=>{if(action==='bypass')slot.on=!slot.on;else initFx(slot,type);}))return;
 const keepWindows=!!anchor.closest('.plugin-window'),inViewer=!!anchor.closest('#dubChannelStrip');
 closeInsertMenu(false);syncRouting();draw();if(inMixer)renderMixer();
 if(inViewer){
  $('viewerStripEffects').querySelector('[data-viewer-insert="'+i+'"] .plugin-window-tools button[aria-label="Change effect"]')?.focus({preventScroll:true});
 }else if(action==='choose'&&f.type)openPluginWindow(track,i,keepWindows);
 else if(!inMixer)document.querySelector('[data-slot-track="'+track.id+'"][data-slot-kind="insert"][data-slot-index="'+i+'"]')?.focus();
 status(name+' · Insert '+(i+1)+(f.type?' · '+INSERTS[f.type].title+(f.on?'':' bypassed'):' · cleared'));
}
function positionInsertMenu(){
 if(!fly)return;const root=$('insertFlyout'),anchor=fly.anchor;if(!anchor.isConnected){closeInsertMenu(false);return}
 const r=anchor.getBoundingClientRect(),viewW=document.documentElement.clientWidth,viewH=document.documentElement.clientHeight;
 const panelTop=anchor.closest('dialog[open],#dubViewDock')?7:Math.max(7,document.querySelector('.command-bar').getBoundingClientRect().bottom+5);
 root.style.maxHeight=Math.max(70,viewH-panelTop-7)+'px';
 const w=root.offsetWidth,h=root.offsetHeight;
 const x=Math.max(7,Math.min(r.left,viewW-w-7));
 const y=r.bottom+5+h<=viewH-7?r.bottom+5:Math.max(panelTop,Math.min(r.top-h-5,viewH-h-7));
 root.style.left=x+'px';root.style.top=y+'px';
}
function renderInsertMenu(){
 const {track,i,anchor,category,line}=fly,root=$('insertFlyout'),f=track.fx[i],cat=effectCatalog[category],family=cat?.lines[line];
 root.replaceChildren();root.hidden=false;root.dataset.depth=family?'3':cat?'2':'1';
 const header=E('div','fx-head'),title=E('strong');title.textContent=track.name+' · Insert '+(i+1);header.append(title);header.append(control('×','Close effect menu',()=>closeInsertMenu()));root.append(header);
 if(f.type){const current=E('div','fx-current'),name=E('span');name.textContent=INSERTS[f.type].title+(f.on?'':' · bypassed');current.append(name);
  current.append(control(f.on?'Bypass':'Enable','Toggle selected insert bypass',()=>applyFlyout('', 'bypass')),control('Controls','Open effect controls',()=>{closeInsertMenu(false);openPluginWindow(track,i,true)}),control('Remove','Remove effect from this insert',()=>applyFlyout('','clear')));root.append(current);}
 const columns=E('div','fx-columns');
 function pane(label,crumb){const el=E('div','fx-pane'),h=E('div','fx-label');h.textContent=label;if(crumb){const back=control('‹ '+crumb,'Back to '+crumb,()=>{if(fly.line!==null)fly.line=null;else fly.category=null;renderInsertMenu()});back.classList.add('fx-back');el.append(back)}el.append(h);columns.append(el);return el;}
 function row(el,label,fn,selected=false,forward=false){const b=control(label,label,fn);b.className='fx-choice';if(selected)b.setAttribute('aria-pressed','true');
 if(forward){const badge=E('span');badge.textContent='›';badge.setAttribute('aria-hidden','true');b.append(badge);}el.append(b);}
 const c=pane('Effect type');effectCatalog.forEach((x,n)=>row(c,x.name,()=>{fly.category=n;fly.line=null;renderInsertMenu()},category===n,true));
 if(cat){const l=pane('Product line','effect type');cat.lines.forEach((x,n)=>row(l,x.name,()=>{fly.line=n;renderInsertMenu()},line===n,true));}
 if(family){const e=pane('Effect name','product line');for(const id of family.items)row(e,INSERTS[id].title,()=>applyFlyout(id,'choose'),f.type===id);}
 root.append(columns);
 let help=E('div','fx-help');help.textContent='Built-in Mix Stage effects';root.append(help);positionInsertMenu();
 const focused=columns.lastElementChild?.querySelector('.fx-choice');focused?.focus({preventScroll:true});
}
function openInsertMenu(track,i,anchor){
 if(fly?.anchor===anchor){closeInsertMenu();return}closeInsertMenu(false);
 fly={track,i,anchor,category:null,line:null};anchor.setAttribute('aria-expanded','true');
 (anchor.closest('dialog[open]')||document.body).append($('insertFlyout'));renderInsertMenu();
}
document.addEventListener('pointerdown',ev=>{if(fly&&!$('insertFlyout').contains(ev.target)&&!fly.anchor.contains(ev.target))closeInsertMenu(false)},true);
document.addEventListener('keydown',ev=>{if(fly&&ev.key==='Escape'){ev.stopImmediatePropagation();ev.preventDefault();closeInsertMenu();}},true);
document.addEventListener('scroll',ev=>{if(fly&&!$('insertFlyout').contains(ev.target))positionInsertMenu()},true);
window.addEventListener('resize',positionInsertMenu);
$('mixerDialog').addEventListener('close',()=>{if(fly?.anchor.closest('#mixerDialog'))closeInsertMenu(false)});
$('sendStemsBtn').onclick=e=>{window.open(e.currentTarget.dataset.href,'_blank','noopener');};
let activeCommand=null;
function closeCommands(restore=false){
 if(!activeCommand)return;const {panel,button}=activeCommand;activeCommand=null;
 panel.hidden=true;button.setAttribute('aria-expanded','false');if(restore)button.focus();
}
function positionCommands(){
 if(!activeCommand)return;const {panel,button}=activeCommand, width=panel.offsetWidth;
 const r=button.getBoundingClientRect(),vw=document.documentElement.clientWidth;
 panel.style.left=(Math.max(6,Math.min(r.left,vw-width-6))-r.left)+'px';
}
function openCommand(button,focusFirst=false){
 if(activeCommand?.button===button){closeCommands();return;}
 closeCommands();const panel=$(button.getAttribute('aria-controls'));activeCommand={button,panel};panel.hidden=false;
 button.setAttribute('aria-expanded','true');positionCommands();
 if(focusFirst)panel.querySelector('button:not(:disabled),select')?.focus();
}
for(const trigger of document.querySelectorAll('.command-bar .menu-trigger[aria-controls]')){
 trigger.onclick=()=>openCommand(trigger);
 trigger.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openCommand(trigger,true)}};
 const panel=$(trigger.getAttribute('aria-controls'));
 if(!panel)continue;
 const focusTimelineTransport=()=>{closeCommands();$('play').focus({preventScroll:true});};
 panel.onclick=e=>{
  const b=e.target.closest('button');if(!b||b.closest('.zoomdeck'))return;
  if(document.querySelector('dialog[open]')||fly){closeCommands();return;}
  if(panel.contains(document.activeElement)||document.activeElement===trigger||document.activeElement===document.body)focusTimelineTransport();
  else closeCommands();
 };
 for(const select of panel.querySelectorAll('select'))returnMenuFocusOnChange(select,focusTimelineTransport);
 panel.onkeydown=e=>{
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp'||e.target instanceof HTMLSelectElement)return;
  const elements=[...panel.querySelectorAll('button:not(:disabled),select')],index=elements.indexOf(document.activeElement);
  if(!elements.length)return;e.preventDefault();elements[(index+(e.key==='ArrowDown'?1:-1)+elements.length)%elements.length].focus();
 };
}
document.addEventListener('pointerdown',e=>{if(activeCommand&&!activeCommand.panel.contains(e.target)&&!activeCommand.button.contains(e.target))closeCommands()},true);
document.addEventListener('keydown',e=>{if(activeCommand&&e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();closeCommands(true)}},true);
window.addEventListener('resize',positionCommands);
let focusedSlot=null;
function showSlot(t,key,i){
 if(key==='insert'&&INSERTS[t.fx[i]?.type]){openPluginWindow(t,i,true);return}
 const d=$('slotDialog'), box=$('slotDetails');focusedSlot=[t.id,key,i];box.replaceChildren();
 $('slotTitle').textContent=t.name+' · '+(key==='insert'?'Insert ':'Send ')+(i+1);
 const update=()=>{syncRouting();draw();if(key==='send')scheduleLocalRecovery();showSlot(t,key,i)};
 if(key==='insert'){
  const f=t.fx[i];box.append(selectField('Effect',f.type,[['','Empty'],...Object.entries(INSERTS).filter(([k])=>!['comp','delay'].includes(k)||f.type===k).map(([k,v])=>[k,v.title])],v=>{if(editInsert(t,i,slot=>initFx(slot,v)))update()}));
  const def=INSERTS[f.type];if(def){box.append(...fxFields(f,syncRouting));
  const b=control(f.on?'Bypass':'Enable','Toggle insert bypass',()=>{if(editInsert(t,i,slot=>{slot.on=!slot.on;}))update()});b.setAttribute('aria-pressed',!f.on);box.append(b)}
 }else{
  const f=t.sends[i],row=E('div','send-destination-actions');
  row.append(sendDestination(t,f,'Aux destination',()=>{update();box.querySelector('select')?.focus({preventScroll:true});}));
  const next=nextEmptySend(t,i),plus=control('+','Add another send',()=>{
   if(next>=0){showSlot(t,'send',next);box.querySelector('select')?.focus();}
  });
  plus.disabled=next<0;row.append(plus);box.append(row);
  if(f.target)box.append(valueField('Send level',f.db,-60,0,.5,'dB',v=>{f.db=v;syncRouting();renderMixerConsole();scheduleLocalRecovery()}));
 }
 if(!d.open)d.showModal();
}
$('slotDialog').onclose=()=>{if(focusedSlot){const [t,k,i]=focusedSlot;const slot=viewerDock.hidden||viewMode!=='mixer-console'?null:consoleControls.get(t)?.sendButtons?.[i]?.slot;(slot??document.querySelector('[data-slot-track="'+t+'"][data-slot-kind="'+k+'"][data-slot-index="'+i+'"]'))?.focus({preventScroll:true})}};
function openMixer(id){mixSelected=id;renderMixer();const dialog=$('mixerDialog');if(!dialog.open)dialog.showModal();dialog.scrollTop=0;}
$('mixerBtn').onclick=()=>openMixer(active);
$('addAux').onclick=()=>nameAuxReturn(d=>{mixSelected=d.id;syncRouting();draw();renderMixer()});
$('addBus').onclick=()=>{if(buses.length>=SLOT_COUNT)return;const i=buses.length+1,d=stripData('bus-'+i,'Master '+i,'bus');buses.push(d);mixSelected=d.id;syncRouting();renderMixer()};

$('rulerMode').value=rulerMode;
$('rulerMode').onchange=()=>{rulerMode=$('rulerMode').value==='time'?'time':'bars';try{localStorage.setItem('mix-stage-ruler',rulerMode)}catch{}draw()};
$('snap').title='Snap seeks and clip moves to the nearest musical beat in either ruler view';
$('finish').value=document.documentElement.dataset.finish==='pearl'?'pearl':'glass';
$('finish').onchange=()=>{const v=$('finish').value==='pearl'?'pearl':'glass';document.documentElement.dataset.finish=v;try{localStorage.setItem('mix-stage-finish',v)}catch{}syncEmbeddedViewerFinish();applyMasterPaletteForFinish();draw()};
$('split').onclick=splitClip;$('copy').onclick=()=>copyClip(false);$('cut').onclick=()=>copyClip(true);$('paste').onclick=pasteClip;$('del').onclick=deleteClip;$('undo').onclick=()=>stepHistory(true);$('redo').onclick=()=>stepHistory(false);
$('zoomOut').onclick=()=>zoomBy(-1);$('zoomIn').onclick=()=>zoomBy(1);$('zoomFit').onclick=()=>{fitView=true;$('scroll').scrollLeft=0;draw()};
const boxScroll=$('scroll');
let coastFrame=0;
function stopTouchCoast(){cancelAnimationFrame(coastFrame);coastFrame=0;}
function panEventTime(e){
 const now=performance.now(),t=e.timeStamp;
 return Number.isFinite(t)&&Math.abs(t-now)<60000?t:now;
}
function beginTouchPan(e){
 if(e.pointerType!=='touch')return null;
 const p={samples:[]};sampleTouchPan(p,e);return p;
}
function sampleTouchPan(p,e,x=e.clientX,y=e.clientY){
 if(!p)return;
 const t=panEventTime(e),last=p.samples.at(-1);
 if(last&&t<=last.t){if(t===last.t)Object.assign(last,{x,y});return;}
 p.samples.push({x,y,t});
 // Keep the release motion, plus one point before the window when available.
 while(p.samples.length>2&&p.samples[1].t<t-64)p.samples.shift();
}
function coastTouchPan(p,e){
 if(!p||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const b=p.samples.at(-1),a=p.samples[0];
 if(!a||!b)return;
 const age=Math.max(0,panEventTime(e)-b.t),dt=b.t-a.t;
 if(age>84||dt<5||dt>145)return;
 const tail=b.t-62,second=p.samples[1];
 const f=a.t<tail&&second.t>a.t?limit((tail-a.t)/(second.t-a.t),0,1):0;
 const ax=a.x+(second.x-a.x)*f,ay=a.y+(second.y-a.y)*f,span=dt-(second.t-a.t)*f;
 if(span<5)return;
 const speed=Math.hypot(b.x-ax,b.y-ay)/span*Math.exp(-Math.max(0,age-18)/45);
 if(speed<.31||Math.hypot(b.x-ax,b.y-ay)<10)return;
 const cap=Math.min(speed,7.5),factor=cap/Math.hypot(b.x-ax,b.y-ay);
 let vx=(ax-b.x)*factor,vy=(ay-b.y)*factor;
 const tau=125+Math.min(5,cap)*21;
 stopTouchCoast();
 const start=performance.now();
 let last=0,x=boxScroll.scrollLeft,y=boxScroll.scrollTop;
 function step(now){
  const elapsed=Math.max(last,now-start);
  const decay=Math.exp(-elapsed/tau),area=tau*(Math.exp(-last/tau)-decay);
  last=elapsed;
  const maxX=Math.max(0,boxScroll.scrollWidth-boxScroll.clientWidth),maxY=Math.max(0,boxScroll.scrollHeight-boxScroll.clientHeight);
  x=limit(x+vx*area,0,maxX);y=limit(y+vy*area,0,maxY);
  if((x<=0&&vx<0)||(x>=maxX&&vx>0))vx=0;
  if((y<=0&&vy<0)||(y>=maxY&&vy>0))vy=0;
  boxScroll.scrollLeft=x;boxScroll.scrollTop=y;
  coastFrame=elapsed<720&&Math.hypot(vx,vy)*decay>.08?requestAnimationFrame(step):0;
 }
 coastFrame=requestAnimationFrame(step);
}
boxScroll.addEventListener('pointerdown',stopTouchCoast,true);
boxScroll.addEventListener('wheel',stopTouchCoast,{passive:true});
masterSpecSeek.addEventListener('pointerdown',stopTouchCoast,true);
let marquee=null;
function drawMarquee(e){
 const v=marquee;if(!v?.box)return;
 const x=limit(e.clientX,v.bounds.left,v.bounds.right),y=limit(e.clientY,v.bounds.top,v.bounds.bottom);
 const r={left:Math.min(x,v.x),top:Math.min(y,v.y),right:Math.max(x,v.x),bottom:Math.max(y,v.y)};
 Object.assign(v.box.style,{left:r.left+'px',top:r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});
 return r;
}
let recordPan=null;
function endRecordPan(){
 const p=recordPan;if(!p)return;recordPan=null;
 if(boxScroll.hasPointerCapture(p.id))boxScroll.releasePointerCapture(p.id);
}
boxScroll.addEventListener('pointerdown',e=>{
 if(!(recording||recStarting)||e.button!==0||!e.isPrimary||timelineTouchPair||pageZoomed())return;
 const hit=document.elementFromPoint(e.clientX,e.clientY);
 if(!hit?.closest('.lane[data-track],#ticks')||hit.closest('button,input,select,textarea'))return;
 const bounds=boxScroll.getBoundingClientRect();if(e.clientX<bounds.left+trackWidth())return;
 recordPan={id:e.pointerId,x:e.clientX,y:e.clientY,left:boxScroll.scrollLeft,top:boxScroll.scrollTop,pan:beginTouchPan(e)};
 e.preventDefault();e.stopImmediatePropagation();boxScroll.setPointerCapture(e.pointerId);
},true);
boxScroll.addEventListener('pointermove',e=>{
 const p=recordPan;if(!p||p.id!==e.pointerId||timelineTouchPair)return;
 if(!(recording||recStarting)){endRecordPan();return;}
 boxScroll.scrollLeft=p.left+p.x-e.clientX;boxScroll.scrollTop=p.top+p.y-e.clientY;sampleTouchPan(p.pan,e);
 suppressTimelineTapUntil=performance.now()+350;e.preventDefault();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])boxScroll.addEventListener(event,e=>{
 if(recordPan?.id===e.pointerId){if(event==='pointerup')coastTouchPan(recordPan.pan,e);endRecordPan();}
});
boxScroll.addEventListener('pointerdown',e=>{
 const hit=document.elementFromPoint(e.clientX,e.clientY),lane=hit?.closest('.lane[data-track]');
 if(!editOK()||e.button!==0||!e.isPrimary||timelineTouchPair||!lane)return;
 const actualClip=hit.closest('.clip');
 if(actualClip){
  if(e.pointerType==='touch'&&e.target.closest('.clip')!==actualClip){
   // iPad hit slop can hand a fresh touch to a neighboring control after
   // momentum stops. Use the clip at the actual finger coordinates.
   e.stopPropagation();actualClip.onpointerdown?.(e);
  }
  return;
 }
 const pane=boxScroll.getBoundingClientRect(),bounds={left:pane.left+trackWidth(),right:pane.left+boxScroll.clientWidth,top:Math.max(pane.top,boxScroll.querySelector('.ruler').getBoundingClientRect().bottom),bottom:pane.top+boxScroll.clientHeight};
 if(e.clientX<bounds.left||e.clientY<bounds.top)return;
 const redirected=!!e.target.closest('.clip');
 const holdToSelect=!e.shiftKey;
 marquee={id:e.pointerId,x:e.clientX,y:e.clientY,bounds,box:null,add:e.shiftKey,lane,redirected,holdToSelect,pan:beginTouchPan(e),time:performance.now(),scrollLeft:boxScroll.scrollLeft,scrollTop:boxScroll.scrollTop};
 // Touch targets can be expanded by the browser into a neighboring clip
 // even when the finger is objectively on the empty lane.
 if(redirected||holdToSelect){e.preventDefault();e.stopPropagation();boxScroll.setPointerCapture(e.pointerId);}
 if(!redirected)lane.parentElement?.beginEmptyTrackDrag?.(e);
},true);
boxScroll.addEventListener('pointermove',e=>{
 const v=marquee;if(!v||v.id!==e.pointerId||timelineTouchPair)return;
 const dx=e.clientX-v.x,dy=e.clientY-v.y;
 if(v.panning||(!v.box&&v.holdToSelect&&Math.hypot(dx,dy)>=(e.pointerType==='touch'?TOUCH_SCROLL_SLOP:6)&&(e.pointerType==='touch'||performance.now()-v.time<TIMELINE_HOLD_MS))){
  v.panning=true;suppressTimelineTapUntil=performance.now()+350;boxScroll.scrollLeft=v.scrollLeft-dx;boxScroll.scrollTop=v.scrollTop-dy;sampleTouchPan(v.pan,e);return;
 }
 if(!v.box){
  if(Math.hypot(dx,dy)<6)return;
  v.box=E('div','clip-marquee');v.box.setAttribute('aria-hidden','true');document.body.append(v.box);
  boxScroll.setPointerCapture(e.pointerId);
 }
 e.preventDefault();drawMarquee(e);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,e=>{
 if(marquee?.id!==e.pointerId||(type==='lostpointercapture'&&e.target!==boxScroll))return;
 const v=marquee,r=type==='pointerup'?drawMarquee(e):null;marquee=null;v.box?.remove();
 if(!r){
  if(type==='pointerup'&&v.panning&&!timelineTouchPair)coastTouchPan(v.pan,e);
  if(type==='pointerup'&&!v.panning&&!timelineTouchPair&&(v.redirected||v.holdToSelect)){selectLaneTime(Number(v.lane.dataset.track),(v.x-v.lane.getBoundingClientRect().left)/px());suppressTimelineTapUntil=performance.now()+280;}
  return;
 }
 e.preventDefault();
 const ids=new Set(v.add?selectedClips().map(h=>clipId(h.c)):[]);
 for(const el of $('tracks').querySelectorAll('[data-clip-id]')){
  const a=el.getBoundingClientRect();if(a.left<r.right&&a.right>r.left&&a.top<r.bottom&&a.bottom>r.top)ids.add(Number(el.dataset.clipId));
 }
 setSelection([...ids]);paintSelection();status(ids.size+' clip'+(ids.size===1?'':'s')+' selected');
});
// Two-finger pan or timeline pinch. Keep existing DOM during the touch
// sequence so a redraw cannot remove the gesture's original target.
const pairPoints=e=>Array.from(e.touches).filter(t=>boxScroll.contains(t.target)).slice(0,2);
const pairGap=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
function setPinchLanes(p,y){
 const first=Math.max(0,Math.floor(y/p.rowHeight)-3);
 const last=Math.min(p.lanes.length,Math.ceil((y+p.height)/p.rowHeight)+4);
 if(p.visible?.[0]===first&&p.visible[1]===last)return;
 for(let i=p.visible?.[0]??0;i<(p.visible?.[1]??0);i++)if(i<first||i>=last)p.lanes[i]?.removeAttribute('data-pinch-lane');
 for(let i=first;i<last;i++)p.lanes[i]?.setAttribute('data-pinch-lane','');
 p.visible=[first,last];
}
function paintPinchFrame(p){
 p.frame=0;if(timelineTouchPair!==p||!p.pending)return;
 const {x,y,gap}=p.pending,top=Math.max(0,p.top+p.y-y);p.pending=null;
 if(p.zoom!==null||Math.abs(gap-p.gap)>=Math.max(8,p.gap*.075)){
  p.zoom=limit(p.first*gap/p.gap,Math.min(p.first,zoomStops[0]),zoomStops.at(-1));p.finalX=x;
  const scale=p.zoom/p.barSeconds,max=Math.max(0,p.header+Math.ceil(p.duration*scale)-p.width);
  setPinchLanes(p,top);
  boxScroll.style.setProperty('--timeline-pinch-scale',scale/p.scale);
  if(!boxScroll.hasAttribute('data-timeline-pinch'))boxScroll.setAttribute('data-timeline-pinch','');
  boxScroll.scrollLeft=limit(p.pivot*scale-p.relative(x),0,max);
 }else boxScroll.scrollLeft=p.left+p.x-x;
 boxScroll.scrollTop=top;
}
boxScroll.addEventListener('touchstart',e=>{
 const pair=pairPoints(e);if(pair.length<2)return;
 if(!pair.some(t=>t.target.closest?.('.lane,#ticks')))return;
 suppressTimelineTapUntil=performance.now()+400;
 stopTouchCoast();trackHeaderDrag?.cancel();cancelTouchClipDrag?.();endRecordPan();
 if(marquee){const previous=marquee;marquee=null;previous.box?.remove();try{if(boxScroll.hasPointerCapture(previous.id))boxScroll.releasePointerCapture(previous.id);}catch{}}
 if(pageZoomed())return;
 if(e.cancelable)e.preventDefault();
 const x=(pair[0].clientX+pair[1].clientX)/2,y=(pair[0].clientY+pair[1].clientY)/2,left=boxScroll.scrollLeft,gap=Math.max(20,pairGap(pair)),scale=px();
 const box=boxScroll.getBoundingClientRect(),header=trackWidth(),relative=clientX=>Math.max(0,clientX-box.left-header);
 const lanes=[...boxScroll.querySelectorAll('.lane[data-track]')],rowHeight=lanes[0]?.getBoundingClientRect().height||88;
 timelineTouchPair={ids:pair.map(t=>t.identifier),x,y,left,top:boxScroll.scrollTop,gap,scale,relative,header,rowHeight,lanes,
  first:scale*bar(),barSeconds:bar(),duration:Math.max(end(),bar()*16),width:boxScroll.clientWidth,height:boxScroll.clientHeight,
  pivot:(left+relative(x))/scale,zoom:null,finalX:x,frame:0,pending:null,pan:{samples:[{x,y,t:panEventTime(e)}]}};
 if(deferHeavyMasterOverview())pauseHeavyMasterOverview();
},{capture:true,passive:false});
boxScroll.addEventListener('touchmove',e=>{
 const p=timelineTouchPair;if(!p)return;if(e.cancelable)e.preventDefault();
 const pair=Array.from(e.touches).filter(t=>p.ids.includes(t.identifier));if(pair.length!==2)return;
 suppressTimelineTapUntil=performance.now()+400;
 const x=(pair[0].clientX+pair[1].clientX)/2,y=(pair[0].clientY+pair[1].clientY)/2;
 p.pending={x,y,gap:pairGap(pair)};
 if(!p.frame)p.frame=requestAnimationFrame(()=>paintPinchFrame(p));
 if(p.zoom===null)sampleTouchPan(p.pan,e,x,y);
},{capture:true,passive:false});
for(const kind of ['touchend','touchcancel'])boxScroll.addEventListener(kind,e=>{
 const p=timelineTouchPair;if(!p)return;if(e.cancelable)e.preventDefault();suppressTimelineTapUntil=performance.now()+400;
 cancelAnimationFrame(p.frame);if(kind==='touchend')paintPinchFrame(p);
 const scrollY=boxScroll.scrollTop;timelineTouchPair=null;
 for(let i=p.visible?.[0]??0;i<(p.visible?.[1]??0);i++)p.lanes[i]?.removeAttribute('data-pinch-lane');
 boxScroll.removeAttribute('data-timeline-pinch');boxScroll.style.removeProperty('--timeline-pinch-scale');
 if(p.zoom!==null){
  if(kind==='touchend'){fitView=false;$('zoom').value=p.zoom.toFixed(3);relayoutTimelineZoom();boxScroll.scrollLeft=Math.max(0,p.pivot*px()-p.relative(p.finalX));boxScroll.scrollTop=scrollY;paint();}
  else boxScroll.scrollLeft=p.left;
 }else if(kind==='touchend')coastTouchPan(p.pan,e);
 queueMasterOverview();
},{capture:true,passive:false});
for(const button of railTools)button.onclick=()=>$(button.dataset.tool).click();
const protectedTransportInput='input:not([type=range]),select,textarea,[contenteditable]:not([contenteditable="false"]),[role=combobox],#metroSound';
// A bare Shift tap reveals playback without seeking. Any other key or
// pointer action while Shift is held makes this a regular modifier chord.
let revealShift=null;
const shiftRevealAllowed=e=>!e.defaultPrevented&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&
 !activeCommand&&!fly&&viewerDock.hidden&&!document.querySelector('dialog[open]')&&
 !e.target?.closest?.(protectedTransportInput+',input,[role=slider],.plugin-window');
document.addEventListener('keydown',e=>{
 if(e.key==='Shift'&&!e.repeat&&revealShift===null&&shiftRevealAllowed(e))revealShift=e.code||'Shift';
 else if(e.key!=='Shift'||(!e.repeat&&revealShift!==null))revealShift=null;
},true);
document.addEventListener('keyup',e=>{
 if(e.key!=='Shift')return;
 const fire=revealShift===(e.code||'Shift');revealShift=null;
 if(!fire||!shiftRevealAllowed(e))return;
 const sc=$('scroll'),visible=Math.max(0,sc.clientWidth-trackWidth());
 stopTouchCoast();
 sc.scrollLeft=limit(audiblePosition()*px()-visible*.5,0,Math.max(0,sc.scrollWidth-sc.clientWidth));
 clipPlayhead(sc);
},true);
for(const ev of ['pointerdown','wheel','blur'])window.addEventListener(ev,()=>{revealShift=null;},true);

// A pointer press makes a one-shot command; it should not leave Space
// activating the same button. Keyboard focus and modal menus stay native.
document.addEventListener('click',e=>{
 if(!e.detail||!(e.target instanceof Element))return;
 const button=e.target.closest('button:not([role=slider])');
 if(!button||!e.composedPath().some(el=>el instanceof Element&&el.matches('.studio,#pluginWindows,#insertFlyout')))return;
 queueMicrotask(()=>{
  if((document.activeElement!==button&&document.activeElement!==document.body)||fly||activeCommand||document.querySelector('dialog[open]'))return;
  if(!viewerDock.hidden)focusViewerWorkspace();
  else{
   const workspace=document.querySelector('.studio');
   workspace.tabIndex=-1;workspace.focus({preventScroll:true});
  }
 });
});
function handleTransportKeys(e,viewer=false){
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||activeCommand||fly||document.querySelector('dialog[open]'))return false;
 if(e.key!==' '&&e.key!=='Enter')return false;
 const target=e.target,native=target?.closest?.('button,a,summary');
 const staleImportFocus=(e.code==='Space'||e.code==='Enter')&&!importing&&target?.matches?.('#import,#importBtn');
 if(native?.closest('#dubMixerConsole')||(!staleImportFocus&&target?.closest?.(protectedTransportInput))||target?.ownerDocument?.querySelector('dialog[open]'))return false;
 if(native&&!viewer&&!staleImportFocus&&!native.matches('#play,#stop'))return false;
 e.preventDefault();e.stopPropagation();
 if(!e.repeat){
  if(e.key==='Enter')transportStop();
  else if(running&&!recording){stop();status('Paused at '+clockTime(offset));}
  else if(!running)void transportPlay();
 }
 return true;
}
function viewerTransportKeys(e){
 if(!viewerDock.hidden&&!viewerFrame.hidden)handleTransportKeys(e,true);
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||activeCommand||fly||document.querySelector('dialog[open]'))return;
 const target=e.target instanceof Element?e.target:null;
 if(handleTransportKeys(e,!!target?.closest('#dubViewDock,.plugin-window')))return;
 if(target?.closest('input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role=slider],#dubViewDock,#metroSound'))return;
 const key=e.key,mod=e.ctrlKey||e.metaKey;
 if(!mod&&!e.altKey&&!e.shiftKey){
  if((key==='ArrowUp'||key==='ArrowDown')&&viewerDock.hidden&&!target?.closest('#masterSpecSeek,button')){
   e.preventDefault();e.stopPropagation();
   const sc=$('scroll');
   const rowHeight=sc.querySelector('#tracks > .row')?.getBoundingClientRect().height??88;
   sc.scrollTop+=rowHeight*(key==='ArrowUp'?-1:1);return;
  }
  if((key==='ArrowLeft'||key==='ArrowRight')&&editOK()){
   e.preventDefault();e.stopPropagation();
   const position=indexAt(audiblePosition()),direction=key==='ArrowRight'?1:-1;
   const nearest=direction>0?Math.floor(position+1e-6)+1:Math.ceil(position-1e-6)-1;
   loc(beatAt(nearest));return;
  }
 }
 if(!editOK()||e.altKey)return;
 const k=key.toLowerCase(),fn=mod?{x:()=>copyClip(true),c:()=>copyClip(false),v:pasteClip,z:()=>stepHistory(!e.shiftKey),y:()=>stepHistory(false)}[k]:{s:splitClip,delete:deleteClip,'+':()=>zoomBy(1),'=':()=>zoomBy(1),'-':()=>zoomBy(-1)}[k];
 if(fn){e.preventDefault();fn();}
},true);
if(typeof ResizeObserver!=='undefined'){let width=0;new ResizeObserver(()=>{const w=$('scroll').clientWidth;if(fitView&&w!==width&&!dragging)draw();width=w}).observe($('scroll'));}
const timelineScroller=$('scroll');
let timelineScrollPaint=0;
timelineScroller.addEventListener('scroll',()=>{
 if(timelineScrollPaint||timelineTouchPair)return;
 timelineScrollPaint=requestAnimationFrame(()=>{timelineScrollPaint=0;clipPlayhead();queueWaves();if(!running||recording)paint();});
},{passive:true});
timelineScroller.addEventListener('wheel',()=>{specFollow=false;},{passive:true});
// The numbered ruler seeks the transport, while the lanes keep their edit
// cursor. Handle a touch tap directly rather than relying on a synthetic click.
let rulerTap=null;
function seekTimelineRuler(x,ticks){
 if(!ticks||recording||recStarting||timelineTouchPair||performance.now()<suppressTimelineTapUntil)return;
 const t=limit((x-ticks.getBoundingClientRect().left)/px(),0,end());
 stopTouchCoast();loc(t);
}
timelineScroller.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 specFollow=false;
 const ticks=e.target.closest?.('#ticks');if(!ticks)return;
 if(e.pointerType==='mouse'){seekTimelineRuler(e.clientX,ticks);return;}
 rulerTap={id:e.pointerId,x:e.clientX,y:e.clientY};
},true);
timelineScroller.addEventListener('pointerup',e=>{
 if(rulerTap?.id!==e.pointerId)return;
 const tap=rulerTap;rulerTap=null;
 if(Math.hypot(tap.x-e.clientX,tap.y-e.clientY)<9)seekTimelineRuler(e.clientX,$('ticks'));
},true);
timelineScroller.addEventListener('pointercancel',e=>{if(rulerTap?.id===e.pointerId)rulerTap=null;},true);

setAudioMode('playback');
addEventListener('pageshow',()=>{if(!micActive()&&!micLoading){try{if(navigator.audioSession)navigator.audioSession.type='auto';}catch{}setAudioMode('playback');}});

const masterSpecPalette=$('masterSpecPalette');
function applyMasterPaletteForFinish(){
 const pearl=document.documentElement.dataset.finish==='pearl';
 let value=pearl?'blue':'warm';
 if(pearl)try{
  const saved=localStorage.getItem('dub-master-spec-palette-pearl')??localStorage.getItem('dub-master-spec-palette');
  if([...masterSpecPalette.options].some(o=>o.value===saved))value=saved;
 }catch{}
 masterSpecPalette.value=value;masterSpectrogram.setPalette(value);
}
applyMasterPaletteForFinish();
masterSpecPalette.onchange=()=>{
 masterSpectrogram.setPalette(masterSpecPalette.value);
 if(document.documentElement.dataset.finish==='pearl')try{localStorage.setItem('dub-master-spec-palette-pearl',masterSpecPalette.value);}catch{}
 paint();
};
let masterOverviewNote='Import audio to build the master spectrogram',overviewTimer,overviewKey='',overviewToken=0,overviewSpan=0,overviewWorker;
let specCacheWorker=null,specCacheEntries=new Set(),pendingOverview=null,cacheBusy=false,cacheDisabled=false;
let specMovePreview='',specPreviewAt=0;
function clearSpectrogramMovePreview(){
 if(!specMovePreview)return;
 specMovePreview='';overviewKey='';
 queueMasterOverview();
}
function previewSpectrogramMove(track,clip,target,at){
 if(!overviewSpan||!specCacheWorker||cacheDisabled||importing||recording)return;
 const now=performance.now(),key=[clipId(clip),target.id,Math.round(at*48000)].join(':');
 if(specMovePreview===key)return;
 if(specMovePreview&&now-specPreviewAt<42)return;
 const data=routingData().map(t=>t!==track&&t!==target?t:{...t,clips:[
  ...t.clips.filter(c=>c!==clip),...(t===target?[{...clip,at}]:[]),
 ]});
 const length=Math.max(0,...data.flatMap(t=>t.clips?.map(c=>c.at+clipTime(c))??[]));
 const plan=cachedPlan(data,length,clipId,sourceTime,clipTime);
 if(!plan?.movable||!plan.entries.every(e=>specCacheEntries.has(e.key)))return;
 specMovePreview=key;specPreviewAt=now;
 const token=++overviewToken;
 clearTimeout(overviewTimer);
 const audible=new Map(tracks.map(t=>[t.id,validGain(t)]));
 pendingOverview={plan:{...plan,width:Math.min(128,Math.max(64,Math.ceil(length*5)))},token,length,drag:true,weights:plan.entries.map(e=>[e.key,audible.get(e.track.id)??0,e.placement??null]).filter(([,gain])=>gain!==0)};
 void runCachedOverview();
}

function clearSpecCache(){
 specCacheWorker?.terminate();specCacheWorker=null;specCacheEntries.clear();
}
const MASTER_SPEC_ROWS=512;
function masterSpecColumns(length){
 const pixels=Math.ceil(masterSpecCanvas.clientWidth*Math.min(2,devicePixelRatio||1));
 return Math.min(3072,Math.max(384,Math.ceil(pixels/128)*128,Math.ceil(length*48)));
}
let heavyOverviewDeferred=false;
function deferHeavyMasterOverview(){
 let n=0,samples=0;
 for(const tr of tracks)for(const c of tr.clips){
  if(++n>24||(samples+=c.buffer.length*c.buffer.numberOfChannels)>32000000)return true;
 }
 return false;
}
function pauseHeavyMasterOverview(){
 if(heavyOverviewDeferred)return;
 heavyOverviewDeferred=true;clearTimeout(overviewTimer);overviewToken++;overviewKey='';pendingOverview=null;
 if(!overviewSpan)masterOverviewNote='Master overview resumes when playback stops';
}
function queueMasterOverview(){
 if(importing||recording||timelineTouchPair)return;
 const heavy=deferHeavyMasterOverview();
 if(heavy&&running){pauseHeavyMasterOverview();return;}
 heavyOverviewDeferred=false;
 const length=sessionTail(),data=routingData();
 const skin=data.map(t=>[t.id,t.level,t.output,t.fx,t.sends,t.pan,t.gain,t.orbitDepth,t.orbitWidth,t.mute,t.solo,t.clips?.map(c=>[clipId(c),c.at,sourceTime(c),clipTime(c)])]);
 const columns=masterSpecColumns(length),key=JSON.stringify([columns,skin]);
 if(key===overviewKey)return;overviewKey=key;
 const token=++overviewToken;clearTimeout(overviewTimer);
 if(!length){pendingOverview=null;overviewSpan=0;masterSpectrogram.set(null,0);masterOverviewNote='Import audio to build the master spectrogram';if(!cacheBusy)clearSpecCache();paint();return;}
 // Keep the last completed drawing visible. Don't flash a loading overlay
 // over it while the cached worker is switching the audible combination.
 masterOverviewNote=overviewSpan?'':'Preparing master overview…';
 const plan=cacheDisabled?null:cachedPlan(data,length,clipId,sourceTime,clipTime);
 if(plan){
  plan.width=columns;
  pendingOverview={plan,token,length,weights:plan.entries.map(e=>[e.key,validGain(e.track),e.placement??null]).filter(([,gain])=>gain!==0)};
  const hot=plan.entries.every(e=>specCacheEntries.has(e.key));
  if(hot)void runCachedOverview();else overviewTimer=setTimeout(()=>void runCachedOverview(),heavy?1600:160);
 }else{
  pendingOverview=null;if(!cacheBusy)clearSpecCache();
  overviewTimer=setTimeout(()=>void buildMasterOverview(length,token,columns),heavy?1600:200);
 }
 paint();
}
new ResizeObserver(()=>{queueMasterOverview();paint();}).observe(masterSpecCanvas);
async function runCachedOverview(){
 if(cacheBusy||!pendingOverview)return;
 cacheBusy=true;
 try{
  const worker=specCacheWorker??=new Worker('./spectrogram-worker.js?v=61',{type:'module'});
  while(pendingOverview){
   const target=pendingOverview, {plan}=target, keep=new Set(plan.entries.map(e=>e.key));
   const drop=[...specCacheEntries].filter(k=>!keep.has(k));
   if(drop.length){worker.postMessage({op:'drop',ids:drop});drop.forEach(k=>specCacheEntries.delete(k));}
   for(const entry of plan.entries){
    if(specCacheEntries.has(entry.key))continue;
    const channels=await renderTrackEntry(entry,plan.shared,plan.rate,createRouter,sourceTime,clipTime);
    if(pendingOverview?.plan.topology!==plan.topology)break;
    worker.postMessage({op:'put',id:entry.key,start:entry.start,channels},channels.map(c=>c.buffer));
    specCacheEntries.add(entry.key);
   }
   if(!pendingOverview)break;
   if(pendingOverview.plan.topology!==plan.topology)continue;
   const current=pendingOverview;pendingOverview=null;
   const result=await new Promise((ok,fail)=>{
    worker.onmessage=({data})=>data.error?fail(Error(data.error)):ok(data);worker.onerror=fail;
    worker.postMessage({op:'mix',weights:current.weights,rate:plan.rate,total:plan.total,width:current.plan.width,rows:MASTER_SPEC_ROWS});
   });
   if(current.token!==overviewToken)continue;
   masterOverviewNote=current.drag?'Move preview':'';overviewSpan=current.length;masterSpecCanvas.dataset.dragPreview=String(!!current.drag);masterSpecCanvas.dataset.reusedTiles=String(result.reused??0);masterSpecCanvas.dataset.computedTiles=String(result.computed??0);masterSpectrogram.set(result.pixels,current.plan.width,MASTER_SPEC_ROWS);paint();
  }
 }catch{
  pendingOverview=null;cacheDisabled=true;overviewKey='';clearSpecCache();queueMasterOverview();
 }finally{
  cacheBusy=false;
  if(!pendingOverview&&!sessionTail())clearSpecCache();
 }
}
async function buildMasterOverview(length,token,width){
 const rate=48000,total=Math.ceil(length*rate),pxs=new Uint16Array(width*MASTER_SPEC_ROWS),chunk=Math.min(width,Math.max(1,Math.floor(width*24/length)));
 const snapshot=routingData().map(t=>({...t,fx:t.fx.map(f=>({...f})),sends:t.sends.map(f=>({...f})),clips:t.clips?.map(c=>({...c}))}));
 const maxDelay=fxTailSeconds(snapshot.flatMap(t=>t.fx));
 const preroll=Math.min(25,maxDelay+2);
 let worker;
 try{
  worker=new Worker('./spectrogram-worker.js?v=61',{type:'module'});overviewWorker=worker;
  for(let from=0;from<width;from+=chunk){
   if(token!==overviewToken)return;
   const to=Math.min(width,from+chunk),startSample=Math.max(0,Math.floor(from*total/width-rate*preroll)),endSample=Math.min(total,Math.ceil(to*total/width)+2048),o=new OfflineAudioContext(2,endSample-startSample,rate);await prepareStockDynamics(o,snapshot);const r=createRouter(o,o.destination);
   const first=startSample/rate,last=endSample/rate;r.rebuild(snapshot);
   for(const t of snapshot){
    if(t.kind!=='track')continue;const n=r.node(t);
    for(const c of t.clips){const left=Math.max(first,c.at),right=Math.min(last,c.at+clipTime(c));if(right<=left)continue;const s=o.createBufferSource();s.buffer=c.buffer;s.connect(n.clipInput);s.start(left-first,sourceTime(c)+left-c.at,right-left);}
   }
   const rendered=await o.startRendering();if(token!==overviewToken)return;
   const channels=[rendered.getChannelData(0).slice(),rendered.getChannelData(1).slice()];
   const pixels=await new Promise((ok,fail)=>{worker.onmessage=({data})=>data.error?fail(Error(data.error)):ok(data.pixels);worker.onerror=fail;worker.postMessage({channels,rate,from,to,total,width,startSample,rows:MASTER_SPEC_ROWS},channels.map(c=>c.buffer));});
   if(token!==overviewToken)return;
   for(let y=0;y<MASTER_SPEC_ROWS;y++)pxs.set(pixels.subarray(y*(to-from),(y+1)*(to-from)),y*width+from);
   if(to<width&&!overviewSpan){masterOverviewNote='Building full master overview · '+Math.round(to/width*100)+'%';paint();}
  }
  if(token===overviewToken){masterOverviewNote='';overviewSpan=length;masterSpectrogram.set(pxs,width,MASTER_SPEC_ROWS);paint();}
 }catch{if(token===overviewToken){masterOverviewNote='Master overview unavailable for this session';paint();}}
 finally{worker?.terminate();if(overviewWorker===worker)overviewWorker=null;}
}
const metroMotion=$('metro');
let lastMetroAngle=null,lastMetroAccent=null;
function paintMetroMotion(frame){
 const state=(running||metroPractice!==null)&&metroEnabled&&audio?.state==='running'?metronome.visual(audio,frame):null;
 metroMotion.classList.toggle('striking',!!state?.strike);
 const degrees=state?state.angle.toFixed(2):'0';
 if(degrees!==lastMetroAngle){metroMotion.style.setProperty('--metro-angle',degrees+'deg');lastMetroAngle=degrees;}
 const accent=state?String(state.accent):null;
 if(accent!==lastMetroAccent){if(accent===null)delete metroMotion.dataset.accent;else metroMotion.dataset.accent=accent;lastMetroAccent=accent;}
}
requestAnimationFrame(transportFrame);
newTrack('Instrumental');newTrack('Track 2','mono');
projectFreshStamp=projectStamp();
// The explicit demo is the only startup path that changes the mix.
const fxDemo=new URLSearchParams(location.search).get('fx-demo')==='1';
if(fxDemo){
 initFx(tracks[0].fx[0],'peq');initFx(tracks[0].fx[1],'dubcomp');
 const aux=addAuxReturn();initFx(aux.fx[0],'reverb');initFx(aux.fx[1],'dubdelay');
 tracks[0].sends[0].target=aux.id;
 initFx(mainStrip.fx[0],'widener');
}
active=tracks[0].id;draw();if(fxDemo)setFxRack(true);
try{
 const k='dub-session-handoff-v1',handoff=JSON.parse(sessionStorage.getItem(k)||'null');sessionStorage.removeItem(k);
 if(handoff?.session){showProjectHub('open','Opening Session','Loading the session on this device.');void loadProject({id:handoff.session});}
 else if(handoff?.template)loadNamedTemplate(handoff.template);
 else if(handoff?.newSession){rememberProjectTab(null);projectDetails=sessionDetails(handoff.details);projectFreshStamp=projectStamp();if(projectDetails.artist||projectDetails.song)status('New Session · details set');}
 else if(performance.getEntriesByType('navigation')[0]?.type==='reload'){
  const prior=sessionStorage.getItem(TAB_SAVED_PROJECT);
  if(prior){showProjectHub('open','Reopening saved session','Loading your saved stems.');void loadProject({id:prior});}
 }
}catch{status('Could not restore the selected session.');}
if(new URLSearchParams(location.search).get('view')==='mixer-console'){
 viewerView.value='mixer-console';viewerView.onchange();$('dubViewBtn').click();
}

setInterval(()=>{if(checkPlaybackClock())return;tickLiveEdit();
 if(recording?.confirmed&&!saving&&!fitView&&position()+2*bar()>=recording.gridEnd){
  recording.gridEnd=Math.max(recording.gridEnd,position())+8*bar();draw();
 }
 if(running&&!recording&&!pendingLiveEdit){
 const tail=sessionTail(),now=audiblePosition();
 if(now>=tail&&(!metroEnabled||tail>0)){
  if(!ringingTail){
   tailUntil=sessionMixBounds(routingData()).tailEnd;
   if(tailUntil>now){ringingTail=true;metronome.clear();status('Playing effects tail…');}
  }
  if(!ringingTail||now>=tailUntil){
   const clips=arranged(),endCue=specCue&&clips.length>0;stop();
   if(endCue){offset=tail;revealScrubTime(tail);paintTransport();status('End of audio. Scrub back to play from there.');}
   else{offset=clips.length?Math.min(...clips.map(c=>c.at)):0;specCue=specFollow=false;status(clips.length?'End of audio. Play returns to the start.':'No audio on the timeline.');}
  }
 }else if(ringingTail){ringingTail=false;tailUntil=0;}
 }tickMetro();paint()},45);
addEventListener('pagehide',()=>{micPending?.cancel();releaseMic()});

void installRoomSession(()=>tracks.some(t=>t.arm)&&micActive()?mic:null).catch(()=>{});

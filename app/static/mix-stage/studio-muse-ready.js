import {createWorkspaceFocus} from './workspace-focus.js?v=jan1-focus-r2';
import {createFrameFade,canFrameFade} from './sample-fade.js?v=jan1-deferred-dispose-r1';
import {sampleSeekWindow,sampleWindowTimes,scheduleSampleWindow,needsSampleStop} from './sample-seek-window.js?v=jan1-nonfade-stop-r1';
import {prepareDirectTuneSeek,directTuneTargets,warmTuneHistory,complexTuneHistoryCount} from './tune-seek.js?v=jan1-tune-relevance-r1';
import {assertFiniteAudioBuffer,sanitizeAudioBuffer} from './pcm-integrity.js';
import {makeVst3TestPilot} from './vst3-test-pilot.js?v=hosted-fixture1';
import {canAutoLockGrid,autoGridHoldReason} from './auto-grid-lock.js?v=2-apply-manual';
import {HOSTED_SESSION_RATE,hostedRenderRate,createHostedAudioContext} from './hosted-rate.js?v=1';
import {sourceTransients,nextClipTransient,previousClipTransient} from './transient-navigation.js?v=3-keith-backward';
import {createSessionRecoveryLog,recoveryLogSnapshot} from './session-recovery-log.js?v=1';
import {roomFloatWav,decodeRoomWav,ROOM_MEDIA_LIMIT} from './room-lossless-wav.js';
import {installRoomCollaboration} from './room-collaboration.js?v=room-engineer-owner1';
import {installRoomSession} from './room-session.js?v=online-sessions-finish2';
import {pushStripSpectrum} from './strip-spectrogram.js?v=history';
import {toneTHDAnalyzer,THD_MIN_HZ,THD_MAX_HZ,THD_DISPLAY_FLOOR} from './tone-thd.js';
import {scanDubKey} from './dub-key-source.js?v=jan1-tune-feature-r1';
import {PITCH_ROOTS as AUTO_KEY_NOTES} from './pitch-build417.js?v=jan1-tune-feature-r1';
import {PRO_SUITE,proInsert,insertTitle} from './mix-stage-pro-catalog.js?v=jan1-tune-feature-r1';
import {readSessionPreview,writeSessionPreview} from './session-hd-preview.js?v=2';
import {eqComparisonTap} from './eq-overlap.js';
import {meterEnvelope,meterWindowSamples,METER_CLIP_HOLD_MS,formatMeterPeak} from './meter-ballistics.js?v=clear-clip-peak';
import {quickPunchMemoryLimit,captureFrame,keepPunchFrames,punchBuffer} from './quick-punch-pass.js';
import {resolvedPrintInput,attachPrintInput} from './printed-input.js?v=pdc1';
import {clipFade,fadeForRange,resizeClipFade,scheduleClipFade} from './clip-fade.js';
import {clipGainDb,clipGainAmplitude,clipGainLabel} from './clip-gain.js';
import {DEFAULT_CLOCK_FORMAT,validClockFormat,displayClockTime,CLOCK_FORMATS} from './clock-formats-build297.js';
import {analyzeBeatTaps,medianTap,wrappedTap,alignTappedOrigin,tapEvidence,fitTapAudioPhase,MIN_TAP_INTERVAL_MS} from './beat-tap.js?v=dec30-batch1528-r1';
import {chooseMarkerColor,MARKER_LIMIT,markerColor,markerName,markerTime,normalizeSessionMarkers} from './session-markers.js?v=285';
import {CAPTURE_LOOKBACK_SECONDS,createLeadIn,keepLeadInChunk,takeLeadIn} from './capture-lead-in.js';
import {buildTrackoutReference} from './stem-grid-mix.js?v=2';
import {auditStemGrid} from './stem-grid-audit.js?v=1';
import {isStemZip,zipAudioEntries} from './stem-zip.js?v=3';
import {exportSession,floatWav} from './audio-export-build352.js?v=jan1-tune-feature-r1';
import {checkDubSessionFile,listLocalSessions,markRecent,packSession,packSessionCompact,readLocalSession,sessionDetails,unpackSession,writeLocalSession,localDraftId,resetLocalDraftId,adoptLocalDraftId,writeLocalDraft,archiveLocalDraft,stageLocalZipRecovery,makeLocalEditCheckpoint,restoreLocalEditCheckpoint,readRecoveryCursor,writeRecoveryCursor} from './local-sessions-midi-picker.js?v=jan1-tune-feature-r1';
import {isMidiFile,readMidi,paintMidi,midiNotesBuffer} from './midi-track.js?v=keith-qa1';
import {MIDI_INSTRUMENTS,midiInstrument,midiInstrumentName,midiRenderRate} from './midi-instruments.js?v=midi-render-recovery2';
import {prepareMidiInstrument} from './midi-instrument-client.js?v=midi-render-recovery2';
import {IMPORT_RATE,bufferBytes,assertImportBudget,assertImportSourceBytes,planImportQueue,peakImportEstimate,inspectImportHeader,aiffForDecode,localMediaDuration,decodeBoundedPcmWav} from './import-budget.js?v=bounded-wav';
import {sessionMixBounds,renderSessionMix,previewMixWindow} from './session-mix-build352.js?v=jan1-loudness-prefix-r1';
import {captureTemplate,checkedTemplate,readTemplates,saveTemplate,validSessionMeter} from './session-templates-midi-picker.js?v=jan1-tune-feature-r1';
import {createStemLayerOverview,STEM_ROWS} from './master-stem-layers-hd.js?v=jan1-rainbow-calibrated-r1';
import {mountOrbit} from './dub-orbit-build378.js?v=dec31-dense-cloud-r1';
import {newCapturePeaks,paintCaptureWave} from './capture-wave.js?v=dec30-followup-r8';
import {listPluginPackages} from './plugin-inventory.js';
import {waitForMic} from './mic-permission.js';
import {makeMetronome,outputTime,displayTime,makePresentationClock,presentationTime,beatReadout,mappedBeatAt,mappedIndexAt,activeCueClock,beatStrike,firstVisibleBarIndex} from './metronome.js?v=jan1-ahead400-r1';
import {createMasterSpectrogram,spectrogramWindow,followSpectrogramWindow,isSpectrogramZoomed} from './master-spectrogram.js?v=jan1-rainbow-calibrated-r1';
import {paintWave,paintWaveFallback,prepareWaveform,waveformReady} from './waveform-scroll-cache.js?v=dec30-followup-r8';
import {SLOT_COUNT,INSERTS,stripData,createRouter,fxParams,fxTailSeconds,prepareStockDynamics,deskEqValues,canRouteTrackOutput,trackSoloPlan,auxMonitorPlan,canRouteAuxSend,resolveStripOutputs,resolveStripSends,factoryFxParams} from './routing-build407.js?v=jan1-tune-feature-r1';
import {renderPremiumFxRack,refreshPremiumFx} from './fx-rack-muse.js?v=jan1-tune-feature-r1';
// Keep browser magnification distinct from the editor's timeline zoom.
function pageZoomed(){return (window.visualViewport?.scale??1)>1.015;}
function editKeyDirection(e){
 if(['-','−','Subtract'].includes(e.key)||e.code==='NumpadSubtract')return -1;
 if(['+','=','Add'].includes(e.key)||e.code==='NumpadAdd')return 1;
 return 0;
}
function lockWorkspaceGestures(doc){
 const stop=e=>{if(e.cancelable)e.preventDefault();};
 // Cancel browser gestures without suppressing dispatch to the waveform
 // pinch handlers. The viewport meta also covers the first paint.
 doc.addEventListener('gesturestart',stop,{passive:false,capture:true});
 doc.addEventListener('gesturechange',stop,{passive:false,capture:true});
 doc.addEventListener('gestureend',stop,{passive:false,capture:true});
 doc.addEventListener('touchmove',e=>{if(e.touches.length>1)stop(e);},{passive:false,capture:true});
 doc.addEventListener('wheel',e=>{if((e.ctrlKey||e.metaKey)&&e.deltaY)stop(e);},{passive:false,capture:true});
 doc.addEventListener('keydown',e=>{
  const step=editKeyDirection(e);
  if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
  if(!step){if(e.key==='0'||e.code==='Numpad0')stop(e);return;}
  stop(e);
  if(doc===document)zoomTimelineFromKey(e,step);
 },true);
}
lockWorkspaceGestures(document);
function zoomTimelineFromKey(e,step){
 if(e.isComposing||activeCommand||fly||document.querySelector('dialog[open]')||!viewerDock.hidden||!editOK())return;
 const target=e.composedPath?.()[0]??e.target;
 if(!target?.closest?.('input,select,textarea,[contenteditable]:not([contenteditable="false"]),.plugin-window'))zoomBy(step);
}
document.addEventListener('dragstart',e=>{
 const target=e.target;
 if(target instanceof Element&&target.closest('.studio,#insertFlyout')&&!target.closest('input,textarea,[contenteditable]:not([contenteditable="false"])'))e.preventDefault();
});
const $=id=>document.getElementById(id), E=(tag,cl)=>{const n=document.createElement(tag);if(cl)n.className=cl;return n};
// Live readouts (clock, position, meter dB, knob value) update many times a
// second. Writing textContent replaces the child text node, and that childList
// mutation invalidates style document-wide through the ~150 :has() rules in
// the console/plugin sheets (measured 6.6-8.1ms per write at 7 clips, far
// more under load), which is what made the Mixer Console stutter in playback.
// Mutating the existing text node's nodeValue is a characterData change: same
// rendered text, no childList invalidation (measured ~0.001ms). Fall back to
// textContent when the element does not hold exactly one text node yet.
function setLiveText(el,text){const n=el.firstChild;if(n&&n.nodeType===3&&el.childNodes.length===1){if(n.nodeValue!==text)n.nodeValue=text;}else if(el.textContent!==text)el.textContent=text;}
// The artist room is a playback/capture surface, not the engineer's editor.
// Backend role authorization is the security boundary for shared mutations.
let roomSeatRole=null,artistRoomTrack=null,artistArmControl=null;
const ownArtistTrack=t=>roomSeatRole!=='artist'||!!t&&t===artistRoomTrack&&tracks.includes(t)&&printInput(t).kind==='mic';
const artistSafeTarget=target=>target instanceof Element&&!!target.closest('#play,#stop,#home,#rec,#artistRoomArm,#roomLeaveSession,#dubRoomFloat,#dubRoomCollab,#micHelp');
function protectArtistInteraction(e){
 if(roomSeatRole!=='artist')return;
 const keyboard=e.type==='keydown'||e.type==='keyup';
 if(!keyboard&&artistSafeTarget(e.target))return;
 if(keyboard&&e.target instanceof Element&&e.target.closest('#dubRoomFloat input,#dubRoomFloat textarea'))return;
 if(e.type==='keydown'){
  if(e.key==='Tab'){e.stopImmediatePropagation();return;}
  if(artistSafeTarget(e.target)&&e.key==='Enter'&&e.target instanceof HTMLButtonElement){e.stopImmediatePropagation();return;}
  if(artistSafeTarget(e.target)&&e.key===' '&&e.target instanceof HTMLButtonElement){e.stopImmediatePropagation();return;}
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){
   if(e.key===' '){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){if(running)transportPause();else void transportPlay();}return;}
   if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)transportStop();return;}
   if(e.key.toLowerCase()==='r'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)void startTake();return;}
  }
 }
 if(e.type==='keyup'&&artistSafeTarget(e.target)&&(e.key===' '||e.key==='Enter')){e.stopImmediatePropagation();return;}
 if((e.type==='touchstart'||e.type==='touchend')&&e.target instanceof Element&&e.target.closest('#scroll')){e.stopImmediatePropagation();return;}
 if(e.type==='wheel'&&e.target instanceof Element&&e.target.closest('#scroll')&&!e.ctrlKey&&!e.metaKey){e.stopImmediatePropagation();return;}
 // A pointer on the read-only timeline updates only the local cue/presence.
 if(e.type==='pointerdown'&&e.button===0&&!recording&&!saving&&!recStarting&&e.target instanceof Element&&e.target.closest('#scroll .lane,#scroll .ruler')){
  const lane=$('scroll').querySelector('.lane'),box=lane?.getBoundingClientRect();
  if(box&&Number.isFinite(transportScale)&&transportScale>0){const at=limit((e.clientX-box.left)/transportScale,0,end());setEditCursor(at,false,false);loc(at,true);}
 }
 // No record-arm, mixer, clip/marker edit, import, project, drag/drop or
 // shortcut commands may reach the engineer's shared legacy UI from artist.
 e.preventDefault();e.stopImmediatePropagation();
}
for(const type of ['keydown','keyup','pointerdown','pointerup','mousedown','mouseup','click','dblclick','contextmenu','dragstart','dragover','drop','change','input','wheel','touchstart','touchend'])window.addEventListener(type,protectArtistInteraction,{capture:true,passive:false});
function updateArtistArmControl(){if(!artistArmControl)return;const armed=ownArtistTrack(artistRoomTrack)&&!!artistRoomTrack?.arm;artistArmControl.textContent=armed?'Disarm my recording':'Arm my recording';artistArmControl.setAttribute('aria-pressed',String(armed));}
function setRoomSeatRole(role){
 roomSeatRole=['artist','engineer'].includes(role)?role:null;
 document.documentElement.toggleAttribute('data-room-artist-readonly',roomSeatRole==='artist');
 if(!document.getElementById('artistRoomRoleStyle')){const style=E('style');style.id='artistRoomRoleStyle';style.textContent='html[data-room-artist-readonly] .command-bar > .menu-root{display:none!important}html[data-room-artist-readonly] #bpm,html[data-room-artist-readonly] #meter{pointer-events:none;opacity:.65}html[data-room-artist-readonly] #artistRoomArm{width:auto;min-width:120px;font-size:11px}';document.head.append(style);}
 if(roomSeatRole!=='artist'){artistRoomTrack=null;artistArmControl?.remove();artistArmControl=null;return;}
 for(const dlg of document.querySelectorAll('dialog[open]'))if(dlg.id!=='dub-room-dialog')dlg.close();
 if(!artistArmControl){artistArmControl=E('button','transport-key record');artistArmControl.type='button';artistArmControl.id='artistRoomArm';artistArmControl.title='Only your own recording track';artistArmControl.onclick=()=>{if(!ownArtistTrack(artistRoomTrack)){prepareArtistTrack();return;}toggleTrackRecordArm(artistRoomTrack);};$('rec').insertAdjacentElement('beforebegin',artistArmControl);}
 updateArtistArmControl();
}

// Cycle the full hue range before moving to another shade in each family.
const palette=[
 '#ad95f4','#83b7ff','#55d7ed','#76d68b','#f2d257','#ffad61','#f25659',
 '#9170e7','#4189ed','#32c0ca','#43b766','#d9b82d','#f47d39','#df3e50',
 '#6849bc','#2d6bc8','#139eac','#30954f','#ae881f','#cc5d21','#ad293c',
];
function nextTrackColor(existing){
 const counts=new Map(palette.map(color=>[color,0]));
 for(const {color} of existing){const key=color?.toLowerCase();if(counts.has(key))counts.set(key,counts.get(key)+1);}
 const start=existing.length%palette.length,min=Math.min(...counts.values());
 return Array.from({length:palette.length},(_,i)=>palette[(start+i)%palette.length]).find(color=>counts.get(color)===min);
}
let importing=false, playAfterImport=false, decoder, router, analysisWorker, analysisTicket=0, tempoEdit=0, meterEdit=0, originEdit=0, gridOrigin=0, barOneEstablished=false, pendingBeat=null, beatMap=null, beatMapZero=0, followBeat=true, gridPinned=false, gridPinAt=null, userMeterSet=false, userTempoSet=false, gridOffer=null, gridPreview=null, beatBusy=false, analysisRun=0;
const mainStrip=stripData('main','Master','main'), auxes=[], buses=[];
const routingData=()=>[mainStrip,...buses,...auxes,...tracks];
const printInput=t=>resolvedPrintInput(routingData(),t,resolveStripOutputs);
const hasMicArm=()=>tracks.some(t=>t.format!=='midi'&&(t.arm||micArmRequest?.track===t)&&printInput(t).kind==='mic');
const printModules=new WeakMap(),quickPrintReady=new WeakSet();
async function preparePrintModule(ctx){
 if(!ctx?.audioWorklet)throw Error('This browser does not support routed recording.');
 if(!printModules.has(ctx))printModules.set(ctx,ctx.audioWorklet.addModule('./routed-print-worklet.js?v=quick-pass1').then(()=>{quickPrintReady.add(ctx);}).catch(e=>{printModules.delete(ctx);throw e;}));
 return printModules.get(ctx);
}

let timelineTouchPair=null,suppressTimelineTapUntil=0,cancelTouchClipDrag=null;
const TOUCH_CLIP_HOLD_MS=185, TOUCH_ROW_HOLD_MS=205, TOUCH_SCROLL_SLOP=3, PEN_EDIT_HOLD_MS=230;
const isDirectTimelinePointer=e=>e.pointerType==='touch'||e.pointerType==='pen';
function timelineClipIntent(kind,dx,dy,elapsed){
 const distance=Math.hypot(dx,dy);
 if(kind==='pen')return distance<TOUCH_SCROLL_SLOP?'wait':elapsed<PEN_EDIT_HOLD_MS?'pan':'drag';
 if(kind!=='touch')return distance<6?'wait':'drag';
 if(distance<TOUCH_SCROLL_SLOP)return 'wait';
 const sideways=Math.abs(dx)>=5&&Math.abs(dx)>=Math.abs(dy)*1.3;
 const vertical=Math.abs(dy)>=TOUCH_SCROLL_SLOP&&Math.abs(dy)>=Math.abs(dx)*1.1;
 const held=elapsed>=TOUCH_CLIP_HOLD_MS;
 if(!held&&!sideways&&!vertical&&distance<8)return 'wait';
 return held?'drag':'pan';
}
let playGeneration=0,playStartPending=null,tailUntil=0,ringingTail=false,playbackClockHealth=null,tuneWarmTimer=null;
let midiAccess=null,midiCapture=null,midiArming=null;
let activePrecisionDismiss=null,activePrecisionStrip=null,precisionOverviewPending=false,precisionRecoveryPending=false,precisionSpecFramePending=null,precisionSpecPaintPending=false;
let tracks=[], instrumentalTrackId=1, active=0, audio, master, viewerTap, monoNode, analyserL, analyserR, mic, worklet, running=false, recording=null, saving=false, origin=0, offset=0, scheduled=new Map(), nodes=new Map(), snap=true, id=0, outlines=[];
let rulerMode='bars';try{if(localStorage.getItem('mix-stage-ruler')==='time')rulerMode='time'}catch{}
let timelineClockFormat=DEFAULT_CLOCK_FORMAT;
try{timelineClockFormat=validClockFormat(localStorage.getItem('mix-stage-time-format'));}catch{}
const timelineClock=(t,places=2)=>displayClockTime(t,timelineClockFormat,places);
function clockTime(t,places=2){const f=10**places,total=Math.max(0,Math.floor(t*f+1e-7)),mins=Math.floor(total/(60*f)),sec=Math.floor(total/f)%60;return String(mins).padStart(2,'0')+':'+String(sec).padStart(2,'0')+(places?'.'+String(total%f).padStart(places,'0'):'')}
const signedGridTime=(t,places=3)=>(t<0?'−':'')+clockTime(Math.abs(t),places);
function gridSpec(){if(rulerMode==='bars')return {major:bar(),minor:beat(),places:0,origin:gridOrigin};const major=[.25,.5,1,2,5,10,15,30,60,120,300,600].find(s=>s*px()>=68)||600;const minor=major===2||major===.5||major===.25?major/4:major/5;return {major,minor,places:major<1?2:0,origin:0}}
const channelAccent=t=>/^#[0-9a-f]{6}$/i.test(t?.color??'')?t.color:t?.id==='main'?'#cb641a':'#148974';
const clipPaintColor=(clip,track)=>/^#[0-9a-f]{6}$/i.test(clip.color??'')?clip.color:channelAccent(track);
function clipContrastInk(hex){
 const r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5,7),16)/255;
 const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
 return .2126*linear(r)+.7152*linear(g)+.0722*linear(b)>.179?'#000000':'#ffffff';
}
function neonTrackInk(hex){
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const lo=Math.min(...rgb),hi=Math.max(...rgb),range=hi-lo;
 if(range<.02)return '#dce9f8';
 // Preserve the RGB hue; raise the luminance and keep a saturated accent.
 const neon=rgb.map(v=>Math.round(255*(.26+.73*(v-lo)/range)));
 return '#'+neon.map(v=>v.toString(16).padStart(2,'0')).join('');
}
let noticeTimer;
let statusText='',roomStatus='',roomStatusTimer,copyActive=false;
function announceRoom(value){roomStatus=value;clearTimeout(roomStatusTimer);roomStatusTimer=setTimeout(()=>{roomStatus='';renderStatus()},5200);renderStatus();}
function renderStatus(){
 const o=$('status'),text=recording?(saving?'Saving recording…':recording.confirmed?'Recording…':'Starting recording…'):
  importing?(playAfterImport?'Importing audio · Play queued':'Importing audio'):saving?'Preparing audio…':playStartPending!==null&&!running?'Starting playback…':copyActive?'Making MP3 copy…':roomStatus||statusText||(beatBusy?'Analyzing audio…':running?'Now playing':gridOffer?.needsBarOneReview?'Grid not applied · Compare Grids':'Ready');
 if(o.textContent!==text)o.textContent=text;
 const dots=$('importDots');if(dots.hidden===importing)dots.hidden=!importing;
}
function status(s){statusText=s;clearTimeout(noticeTimer);if(s)noticeTimer=setTimeout(()=>{statusText='';renderStatus()},5200);renderStatus();}
const bpm=()=>Math.min(320,Math.max(30,+$('bpm').value||120));
let committedTimelineBpm=bpm();
const sig=()=>$('meter').value.split('/').map(Number);
function ensureSessionMeterOption(value){
 if(!validSessionMeter(value))return false;
 const picker=$('meter');
 if(!Array.from(picker.options).some(option=>option.value===value)){
  const option=E('option');option.value=value;option.textContent=value;picker.append(option);
 }
 return true;
}
function restoreSessionMeter(value){
 const chosen=ensureSessionMeterOption(value)?value:'4/4';
 $('meter').value=chosen;return chosen;
}
const beat=()=>60/bpm()*4/sig()[1], bar=()=>sig()[0]*beat();
const clipTime=c=>c.length??c.buffer.duration, sourceTime=c=>c.from??0;
function sessionTail(){let tail=0;for(const t of tracks)for(const c of t.clips)tail=Math.max(tail,c.at+clipTime(c));return tail;}
let editCursor=null, instrumentalImportUsed=false;
let loopStart=null,loopEnd=null,loopEnabled=false,loopPlayback=null;
const LOOP_MIN=.125,loopVoices=new Set();
const validLoop=()=>loopStart!==null&&loopEnd!==null&&loopEnd-loopStart>=LOOP_MIN-1e-9;
const loopLocalTime=t=>loopPlayback&&t>=loopPlayback.end?loopPlayback.start+((t-loopPlayback.start)%loopPlayback.span):t;
function syncLoopControls(){
 const toggle=$('loopPlayback');
 if(!toggle)return;
 toggle.disabled=!!(running||recording||recStarting||saving)||!validLoop();
 toggle.setAttribute('aria-pressed',String(loopEnabled));
 toggle.textContent=loopEnabled?'Loop on':'Loop off';
 $('loopStartHere').disabled=$('loopEndHere').disabled=!!(running||recording||recStarting||saving);
 $('loopClearMarks').disabled=!!(running||recording||recStarting||saving)||(loopStart===null&&loopEnd===null);
 if(loopStart!==null)$('loopStartHere').textContent='Set loop start · '+clockTime(loopStart,3);
 else $('loopStartHere').textContent='Set loop start here';
 if(loopEnd!==null)$('loopEndHere').textContent='Set loop end · '+clockTime(loopEnd,3);
 else $('loopEndHere').textContent='Set loop end here';
}
function paintLoopRange(){
 const ticks=$('ticks');
 ticks.querySelector('.timeline-loop-range')?.remove();
 if(!validLoop())return;
 const band=E('div','timeline-loop-range');
 band.setAttribute('aria-hidden','true');band.dataset.on=String(loopEnabled);
 band.style.left=(loopStart*transportScale)+'px';band.style.width=((loopEnd-loopStart)*transportScale)+'px';
 ticks.append(band);
}
const loopMarkSnapshot=()=>({loopMarks:{start:loopStart,end:loopEnd,enabled:loopEnabled}});
function refreshLoopMarks(){syncLoopControls();paintLoopRange();syncEdit();scheduleLocalRecovery(0);}
function clearLoopMarks(){
 if(running||recording||recStarting||saving||loopStart===null&&loopEnd===null)return false;
 pushEditHistory(loopMarkSnapshot());loopStart=loopEnd=null;loopEnabled=false;
 refreshLoopMarks();status('Loop marks cleared.');return true;
}
function setLoopBoundary(side){
 if(running||recording||recStarting||saving)return false;
 const here=Math.max(0,editCursor??audiblePosition());
 if((side==='start'?loopStart:loopEnd)===here)return validLoop();
 pushEditHistory(loopMarkSnapshot());
 if(side==='start')loopStart=here;
 else loopEnd=here;
 if(!validLoop())loopEnabled=false;
 refreshLoopMarks();status((side==='start'?'Loop start':'Loop end')+' · '+clockTime(here,3)+(validLoop()?'':' · set a range of at least 0.125 s'));
 return validLoop();
}
function setLoopEnabled(on){
 if(running||recording||recStarting||saving||!validLoop())return false;
 loopEnabled=!!on;refreshLoopMarks();
 status(loopEnabled?'Loop on · '+clockTime(loopStart,3)+' – '+clockTime(loopEnd,3):'Loop off');
 return true;
}
function resetSessionLoop(){loopStart=loopEnd=null;loopEnabled=false;loopPlayback=null;}
let shiftEditAnchor=null,shiftEditLastPaint=0;
function releaseShiftEdit(){
 shiftEditAnchor=null;
}
let fitView=false, dragging=false, selection=null, groupSelection=new Set(), clipSequence=0, clipboard=null, undoStack=[], redoStack=[];
const zoomStops=[23,46,92,180,320,640,1280];
let timelineMarkers=[],markerSerial=0,markerColorSerial=0,editingMarker=null;
const noMarkerOverlays=[];let showSessionMarkers=true;try{showSessionMarkers=localStorage.getItem('dub-session-markers-visible')!=='false';}catch{}
let timelineOpenEnd=0;
const contentEnd=()=>Math.max(timelineMarkers.reduce((end,m)=>Math.max(end,m.at+bar()*.25),0),bar()*(fitView?4:16),sessionTail()+bar()*.25,recording?.gridEnd??0);
const end=()=>Math.max(contentEnd(),timelineOpenEnd);
function trackWidth(){return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--col'))||274}
const px=()=>timelineTouchPair?.layoutScale??(fitView?Math.max(26,$('scroll').clientWidth-trackWidth()-2)/contentEnd():+$('zoom').value/bar());
function timelineWidth(scale){
 const page=Math.max(26,$('scroll').clientWidth-trackWidth()),base=contentEnd();
 // Fit derives only from content. Keep one empty viewport available beyond it.
 if(!timelineTouchPair)timelineOpenEnd=Math.max(timelineOpenEnd,Math.min(86400,base+page/scale));
 return Math.max(page,Math.ceil(end()*scale),1);
}
function timelineGridRange(w,scale=px()){
 const sc=$('scroll'),page=Math.max(26,sc.clientWidth-trackWidth());
 return [Math.max(0,(sc.scrollLeft-page*2)/scale),Math.min(w/scale,(sc.scrollLeft+page*4)/scale)];
}
function growTimelineNearEdge(sc,wanted=sc.scrollLeft){
 if(timelineTouchPair||!transportScale||wanted<=0||dragging)return false;
 const page=Math.max(26,sc.clientWidth-trackWidth()),right=sc.scrollWidth-sc.clientWidth;
 if(wanted+page*.7<right)return false;
 const cap=Math.min(86400,Math.max(contentEnd(),12000000/transportScale));
 const desired=Math.min(cap,Math.max(end()+2*page/transportScale,(wanted+3*page)/transportScale));
 if(!(desired>end()+.01))return false;
 timelineOpenEnd=desired;relayoutTimelineZoom(true);return true;
}
const clipId=c=>c.cid??=(++clipSequence);
const selectClip=()=>{for(const t of tracks){const c=t.clips.find(c=>clipId(c)===selection);if(c)return {t,c}}return null};
const isSelected=id=>id===selection||groupSelection.has(id);
const selectedClips=()=>tracks.flatMap(t=>t.clips.filter(c=>timelineTrackSelection?.has(String(t.id))||isSelected(clipId(c))).map(c=>({t,c})));
function nudgeAudioClipGain(step,hits=selectedClips()){
 if(!editOK())return false;
 const jobs=hits.filter(h=>!h.c.midi).map(h=>({...h,gainDb:clipGainDb({gainDb:clipGainDb(h.c)+step})})).filter(h=>h.gainDb!==clipGainDb(h.c));
 if(!jobs.length)return false;
 pushEditHistory(editSnapshot());
 const when=running&&audio?audio.currentTime:null;
 for(const {c,gainDb} of jobs){
  c.gainDb=gainDb;const level=scheduled.get(clipId(c))?.level.gain;
  if(when!==null&&level){level.cancelScheduledValues(when);level.setTargetAtTime(clipGainAmplitude(c),when,.008);}
  if(when!==null&&loopPlayback)for(const v of loopVoices)if(v.id===clipId(c)){v.level.gain.cancelScheduledValues(when);v.level.gain.setTargetAtTime(clipGainAmplitude(c),when,.008);}
 }
 const {t,c}=jobs[0];
 if(jobs.length===1&&!isSelected(clipId(c))){setSelection([clipId(c)]);active=t.id;timelineTrackSelection=null;stripOverride=null;}
 draw();status(jobs.length===1?c.name+' · Clip gain '+clipGainLabel(clipGainDb(c)):jobs.length+' clips · Gain '+(step>0?'+':'')+step+' dB');
 return true;
}

function setSelection(ids){selection=ids[0]??null;groupSelection=new Set(ids.slice(1));}
const timelineGroupModifier=e=>!!(e?.ctrlKey&&!e.metaKey);
const trackSelectionModifier=e=>!!((e?.ctrlKey||e?.metaKey)&&!e.altKey);
const faderResetModifier=e=>!!((e?.ctrlKey||e?.metaKey)&&!e.altKey&&!e.shiftKey);
let timelineTrackSelection=null,timelineLayout=[];
function orderedDisplayRows(){
 const base=[...tracks,...auxes,...buses,mainStrip],byId=new Map(base.map(d=>[String(d.id),d])),rows=[];
 for(const id of timelineLayout)if(byId.has(id)){rows.push(byId.get(id));byId.delete(id);}
 for(const d of byId.values()){
  // Preserve existing positions; put a newly added audio track beside the
  // current audio tracks and a new return beside its peers.
  const last=rows.findLastIndex(r=>r.kind===d.kind);
  if(last>=0)rows.splice(last+1,0,d);
  else if(d.id!=='main'&&rows.at(-1)===mainStrip)rows.splice(rows.length-1,0,d);
  else rows.push(d);
 }
 return rows;
}
// Timeline has no standalone bus lane; all visible shared strips still use
// the same canonical mixer order and channel number.
function orderedTimelineRows(){return orderedDisplayRows().filter(d=>d.kind!=='bus');}
const channelDisplayNumber=(d,rows=orderedDisplayRows())=>rows.indexOf(d)+1;
const channelDisplayText=(d,rows)=>String(channelDisplayNumber(d,rows)).padStart(2,'0');
function applyTimelineRowOrder(ids){
 const wanted=ids.map(String),known=new Set(wanted),current=orderedDisplayRows();
 // A vertical timeline reorder cannot move a hidden bus lane. Keep its
 // existing canonical slot while changing the visible rows around it.
 if(current.some(d=>d.kind==='bus'&&!known.has(String(d.id)))){
  const queue=wanted.slice();
  timelineLayout=current.map(d=>d.kind==='bus'&&!known.has(String(d.id))?String(d.id):queue.shift()).filter(Boolean).concat(queue);
 }else timelineLayout=wanted;
 const rank=new Map(timelineLayout.map((id,i)=>[id,i]));
 tracks.sort((a,b)=>(rank.get(String(a.id))??Infinity)-(rank.get(String(b.id))??Infinity));
}
function savedTimelineLayout(){
 const ids=new Map([['main','main'],...tracks.map((t,i)=>[String(t.id),String(i+1)]),...auxes.map((t,i)=>[String(t.id),'aux-'+(i+1)]),...buses.map((t,i)=>[String(t.id),'bus-'+(i+1)])]);
 return orderedDisplayRows().map(d=>ids.get(String(d.id)));
}
function selectAllTimelineTracks(){
 const selectable=[...tracks,...auxes];
 if(!editOK()||!selectable.length)return;
 timelineTrackSelection=new Set(selectable.map(t=>String(t.id)));stripOverride=null;
 setSelection([]);paintSelection();
 status(selectable.length+' '+(selectable.length===1?'track':'tracks')+' selected');
}
function toggleTimelineTrack(channel){
 const id=String(channel.id);
 timelineTrackSelection??=new Set([String(stripOverride?.id??active)]);
 if(timelineTrackSelection.has(id))timelineTrackSelection.delete(id);
 else timelineTrackSelection.add(id);
 setSelection([]);paintSelection();
 status(timelineTrackSelection.size?timelineTrackSelection.size+' tracks selected':'Track selection cleared');
}
function stripIsSelected(id){
 return timelineTrackSelection?timelineTrackSelection.has(String(id)):String(stripOverride?.id??active)===String(id);
}
function chooseRoutingStrip(channel){
 if(viewMode==='mixer-console'&&deskSelectedCableId)selectDeskCable(null);
 if(!timelineTrackSelection&&String(stripOverride?.id??active)===String(channel.id)&&selection===null)return;
 timelineTrackSelection=null;setSelection([]);
 if(channel.kind==='track'){active=channel.id;stripOverride=null;}
 else stripOverride={id:channel.id,track:active};
 // Selecting a strip changes only selection/focus, not mixer routing or
 // insert/send metadata. The Console already receives its highlight below.
 paintSelection();if(viewMode!=='mixer-console'||!consoleControls.has(channel.id))renderViewerStrip();
}
function paintTimelineRowSelection(){
 const id=String(stripOverride?.id??active);
 for(const row of $('tracks').children){
  if(row.dataset.timelineStrip===undefined)continue;
  const current=row.dataset.timelineStrip===id,head=row.firstElementChild;
  const selected=stripIsSelected(row.dataset.timelineStrip);
  row.toggleAttribute('data-row-current',selected);
  head.classList.toggle('sel',selected);
  if(current)head.setAttribute('aria-current','true');else head.removeAttribute('aria-current');
 }
}
function paintSelection(){
 for(const el of $('tracks').querySelectorAll('[data-clip-id]')){
  const selected=isSelected(Number(el.dataset.clipId))||!!timelineTrackSelection?.has(el.closest('.lane')?.dataset.track);
  el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',String(selected));
 }
 paintTimelineRowSelection();paintMixerTrackSelection();syncEdit();
}
function paintMixerTrackSelection(){
 for(const strip of $('consoleBank').querySelectorAll('.console-strip[data-channel]')){
  strip.toggleAttribute('data-group-selected',stripIsSelected(strip.dataset.channel));
 }
}
function toggleClipSelection(id){
 timelineTrackSelection=null;
 const ids=selectedClips().map(h=>clipId(h.c));
 const next=ids.includes(id)?ids.filter(x=>x!==id):[id,...ids];
 setSelection(next);
 const leader=selectClip();
 if(leader){active=leader.t.id;stripOverride=null;}
 paintSelection();renderViewerStrip();
 status(next.length?next.length+' '+(next.length===1?'clip':'clips')+' selected':'Clip selection cleared');
}
function groupedClipGrab(c,e){
 return !e.altKey&&isSelected(clipId(c))&&groupSelection.size>0;
}
function groupedClipMove(cohort,source,target,next){
 if(!target)return null;
 const shift=tracks.indexOf(target)-tracks.indexOf(source.t),delta=next-source.c.at;
 const plan=cohort.map(({t,c})=>({t,c,target:tracks[tracks.indexOf(t)+shift],at:c.at+delta}));
 if(plan.some(p=>!p.target||(p.target.format==='midi')!==!!p.c.midi||p.at< -1e-7))return null;
 return plan;
}
// A MIDI clip takes on its destination track's instrument, but is not
// committed until the worker's new buffer is ready.
function midiMoveBuffers(jobs,commit){
 const required=jobs.filter(({c,from,target})=>c.midi&&!c.buffer.midiNotesOnly&&midiInstrument(from)!==midiInstrument(target.midiInstrument));
 if(!required.length){commit(new Map());return;}
 const views=new Map(jobs.flatMap(({source,target})=>[source,target]).filter(Boolean).map(track=>[track,{clips:track.clips.slice(),instrument:track.midiInstrument}]));
 const valid=()=>editOK()&&[...views].every(([t,before])=>tracks.includes(t)&&t.midiInstrument===before.instrument&&t.clips.length===before.clips.length&&t.clips.every((c,i)=>c===before.clips[i]));
 status('Preparing the destination MIDI instrument…');
 void (async()=>{
  try{
   const converted=new Map(),retained=retainedImportBytes();let pendingBytes=0;
   for(const job of required){
    const rate=midiRenderRate(job.c.midi);
    assertImportBudget(Math.ceil((job.c.midi.duration+.015)*rate)*8,retained+pendingBytes);
    const buffer=await prepareMidiInstrument(job.c.midi,job.target.midiInstrument,rate);
    pendingBytes+=bufferBytes(buffer);converted.set(job,buffer);
   }
   if(!valid()){status('The track changed while preparing the move. Try again.');return;}
   commit(converted);
  }catch(e){status('MIDI clip not moved: '+e.message);}
 })();
}
// The stock second lane was originally a mono recording lane. When a
// stereo clip is intentionally moved onto that untouched default lane,
// make its playback format adaptive; keep true user-created mono tracks
// mono and prevent an accidental destructive-sounding channel fold.
function legacyDefaultMono(t){return Number(t?.id)===2&&t.name==='Track 2'&&t.format==='mono';}
function stereoAudioClip(c){return !c?.midi&&(c?.buffer?.numberOfChannels??0)>1;}
function stereoMoveAllowed(jobs){
 const blocked=jobs.find(j=>j.target!==j.t&&j.target!==j.source&&j.target?.format==='mono'&&stereoAudioClip(j.c)&&!legacyDefaultMono(j.target));
 if(blocked){status('That destination is an explicit Mono track. Use a Stereo track to keep both channels.');return false;}
 return true;
}
function preserveLegacyStereoDestination(t,c){if(legacyDefaultMono(t)&&stereoAudioClip(c))t.format='auto';}
function applyGroupedClipMove(plan,converted=new Map()){
 for(const {t,c} of plan){const i=t.clips.indexOf(c);if(i>=0)t.clips.splice(i,1);}
 for(const item of plan){const {target,t,c,at}=item;if(target!==t)preserveLegacyStereoDestination(target,c);target.clips.push({...c,...(target!==t?{color:clipPaintColor(c,t)}:{}),buffer:converted.get(item)??c.buffer,at:Math.max(0,at)});}
}
function nudgeSelectedClips(dx,dy){
 // Row selection alone must not accidentally move every clip on a track.
 if(timelineTrackSelection||!clipDragOK())return false;
 const leader=selectClip(),hits=selectedClips();
 if(!leader||!hits.length)return false;
 const rows=orderedTimelineRows().filter(t=>t.kind==='track');
 const grid=indexAt(leader.c.at);
 const delta=dx?(snap?beatAt(grid+dx)-leader.c.at:dx*beat()):0;
 const jobs=hits.map(({t,c})=>({t,c,source:t,from:t.midiInstrument,
  target:dy?rows[rows.indexOf(t)+dy]:t,at:c.at+delta}));
 if(jobs.some(j=>!j.target||(j.target.format==='midi')!==!!j.c.midi||j.at< -1e-7||j.at+clipTime(j.c)>86400)){
  status(dy?'No compatible track in that direction for this selection.':'The selection cannot move farther in that direction.');
  return true;
 }
 if(!stereoMoveAllowed(jobs))return true;
 const head=jobs.find(j=>j.c===leader.c),ids=[clipId(leader.c),...hits.filter(h=>h.c!==leader.c).map(h=>clipId(h.c))];
 midiMoveBuffers(jobs,converted=>{
  edit(()=>{
   applyGroupedClipMove(jobs,converted);active=head.target.id;stripOverride=null;timelineTrackSelection=null;
   setSelection(ids);
  },jobs.length===1?'Moved '+head.c.name:jobs.length+' clips moved together');
  const row=$('track-'+head.target.id);
  if(row){
   revealTimelineRow(row,false);revealEditCursorIfNeeded(head.at);
   row.querySelector('[data-clip-id="'+ids[0]+'"]')?.focus({preventScroll:true});
  }
 });
 return true;
}
function removeSelectedClips(hits){
 const byTrack=new Map();
 for(const {t,c} of hits){if(!byTrack.has(t))byTrack.set(t,new Set());byTrack.get(t).add(c);}
 for(const [t,items] of byTrack)t.clips=t.clips.filter(c=>!items.has(c));
 timelineTrackSelection=null;setSelection([]);
}

function clipDragOK(){return !midiCapture&&!recording&&!saving&&!importing&&!recStarting}
function editOK(){return clipDragOK()}
const instrumentalTrack=()=>tracks.find(t=>t.id===instrumentalTrackId&&t.format!=='midi')||tracks.find(t=>t.format!=='midi');
function tuneKeySources(channel){
 const result=[],instrumental=instrumentalTrack();
 const add=(track,vocal,label)=>{
  if(!track)return;
  const audioClips=()=>track.clips.filter(c=>c.buffer?.getChannelData&&!c.buffer.midiNotesOnly),clips=audioClips(),stamp=clips.map(c=>[c,c.buffer,c.at,c.from,c.length]);
  if(!clips.length)return;
  const valid=()=>{const current=audioClips();return tracks.includes(track)&&(track!==instrumental||instrumentalTrack()===track)&&current.length===stamp.length&&stamp.every(([c,b,at,from,length],i)=>current[i]===c&&c.buffer===b&&c.at===at&&c.from===from&&c.length===length);};
  result.push({label,clips,vocal,valid,instrumental:track===instrumental});
 };
 add(instrumental,false,instrumental?.name??'Instrumental');
 for(const track of tracks)if(track!==instrumental&&track.format!=='midi')add(track,track===channel,track.name);
 return result;
}
// Cache only this session's suggestion; audio stays in the browser worker.
let autoSongKey={source:null,result:null,timer:0,busy:false};
const tuneKeyName=k=>AUTO_KEY_NOTES[k.root]+' '+(k.scale===2?'minor':'major');
function autoTuneKey(){
 const {source,result,busy}=autoSongKey;
 if(!source?.valid())return {label:'Find key',result:null};
 return {label:busy?'Finding key…':result?.state==='estimate'?tuneKeyName(result.primary)+' detected':result?.state==='ambiguous'?'Compare keys':'Find key',result};
}
function paintSongKey(){
 const out=$('songKeyReadout'),{source,result,busy}=autoSongKey;
 if(!out)return;
 const valid=!!source?.valid(),finding=valid&&busy;
 const key=valid&&!finding&&result?.state==='estimate'?result.primary:null;
 const known=!!(key&&AUTO_KEY_NOTES[key.root]&&(key.scale===1||key.scale===2));
 const display=known?tuneKeyName(key):finding?'…':'—';
 const tip=known?'Detected from '+source.label:finding?'Finding the key…':valid&&result?.state==='ambiguous'?'More than one key fits. No single key reported.':'No confident key detected';
 if(out.textContent!==display)out.textContent=display;
 out.dataset.state=known?'detected':finding?'finding':'idle';
 out.title=tip;
}
function refreshAutoTuneKeyButtons(){
 paintSongKey();
 for(const b of document.querySelectorAll('[data-tune-key-find]'))b.refreshSongKey?.();
}
function analyzeNewInstrumentalClip(clip){
 const track=instrumentalTrack();
 if(!track||!clip||clip.midi||!track.clips.includes(clip))return false;
 const sameInput=()=>instrumentalTrack()===track&&track.clips.some(c=>c===clip);
 trackoutAnalysisPending=false;
 queueAutomaticSongKey();
 void beatCheck(clip,false,sameInput);
 return true;
}
function applySongKeyToInsert(f){
 if(f.type!=='dubpitch'||f.followSongKey!==true)return false;
 const current=autoTuneKey(),key=current.result?.state==='estimate'?current.result.primary:null;
 // An ambiguous result must never pick a tonic. Use chromatic until a key is known.
 const q=f.params??={};
 const root=key?.root??0,scale=key?.scale??0;
 if(q.root===root&&q.scale===scale&&q.noteMask===0)return false;
 Object.assign(q,{root,scale,noteMask:0});return true;
}
function followTuneSongKey(channel,slot,f){
 const prior=snapshotFxControls(channel,slot);
 f.followSongKey=true;applySongKeyToInsert(f);recordFxControls(channel,slot,prior);refreshPremiumFx(f);syncRackRouting(channel,slot);
}
function updateFollowingTuneInserts(){
 for(const c of routingData())c.fx.forEach((f,i)=>{
  if(applySongKeyToInsert(f)){refreshPremiumFx(f);syncRackRouting(c,i);}
 });
}
function queueAutomaticSongKey(){
 if(importing||recording||importHdPriority||autoSongKey.source?.valid())return;
 const source=tuneKeySources(null).find(x=>x.instrumental);
 if(!source&&!autoSongKey.source)return;
 clearTimeout(autoSongKey.timer);
 const job={source,result:null,timer:0,busy:!!source};autoSongKey=job;refreshAutoTuneKeyButtons();
 if(!source){updateFollowingTuneInserts();return;}
 job.timer=setTimeout(async()=>{
  if(autoSongKey!==job||!source.valid())return;
  try{job.result=await scanDubKey(source.clips,false);}catch{job.result=null;}
  if(autoSongKey!==job||!source.valid())return;
  job.busy=false;updateFollowingTuneInserts();refreshAutoTuneKeyButtons();
 },250);
}
const instrumentalIndex=()=>Math.max(0,tracks.indexOf(instrumentalTrack()));
function editPosition(){return running?audiblePosition():offset}
function nextLiveEditBoundary(){
 const play=loopLocalTime(Math.max(0,audio.currentTime+.085-origin+playbackAlignment));
 return Math.max(play,beatAt(Math.ceil(indexAt(play)-1e-7)));
}
function liveEditPoint(){
 if(editCursor===null)return running?(pendingLiveEdit?.at??nextLiveEditBoundary()):offset;
 return Math.max(0,running&&editCursor>=editPosition()?beatAt(Math.round(indexAt(editCursor))):editCursor);
}
let pendingLiveEdit=null;
function queueLiveEdit(prior,immediate=false){
 if(!pendingLiveEdit)pendingLiveEdit={prior,at:immediate?loopLocalTime(Math.max(0,audio.currentTime+.018-origin+playbackAlignment)):nextLiveEditBoundary()};
}
const railTools=[...document.querySelectorAll("#editRail [data-tool]")];
function syncEditRail(){for(const b of railTools){const source=$(b.dataset.tool),pressed=source.getAttribute("aria-pressed");b.disabled=source.disabled;if(pressed!==null)b.setAttribute("aria-pressed",pressed);}}
const fadeDialog=$('clipFadeDialog');
let fadeTargets=[];
$('clipFadeEdit').onclick=()=>{
 const hits=selectedClips().filter(({c})=>!c.midi);
 if(!editOK()||!hits.length||fadeDialog.open)return;
 fadeTargets=hits.map(({c})=>c);
 const shortest=Math.min(...fadeTargets.map(clipTime)),max=Math.floor(shortest*1000);
 const fades=fadeTargets.map(c=>clipFade(c)),common=key=>fades.every(f=>(f?.[key]??0)===(fades[0]?.[key]??0))?Math.min(max,Math.round((fades[0]?.[key]??0)*1000)):0;
 $('clipFadeTitle').textContent=fadeTargets.length===1?'Clip Fades':'Fades · '+fadeTargets.length+' clips';
 $('clipFadeIn').max=$('clipFadeOut').max=String(max);
 $('clipFadeIn').value=common('in');$('clipFadeOut').value=common('out');
 $('clipFadeError').textContent=fadeTargets.length>1?'Apply these fade lengths to all selected audio clips.':'';
 fadeDialog.showModal();$('clipFadeIn').focus();$('clipFadeIn').select();
};
$('clipFadeCancel').onclick=()=>fadeDialog.close();
$('clipFadeForm').onsubmit=e=>{
 e.preventDefault();
 const targets=fadeTargets.filter(c=>tracks.some(t=>t.clips.includes(c))),fi=$('clipFadeIn').valueAsNumber/1000,fo=$('clipFadeOut').valueAsNumber/1000;
 if(!targets.length||targets.length!==fadeTargets.length||!editOK()){fadeDialog.close();return;}
 if(!Number.isFinite(fi)||!Number.isFinite(fo)||fi<0||fo<0||targets.some(c=>fi+fo>clipTime(c))){
  $('clipFadeError').textContent='The two fades must fit within every selected clip.';return;
 }
 const changes=targets.map(c=>[c,fadeForRange(c,clipTime(c),fi,fo)]).filter(([c,f])=>JSON.stringify(f)!==JSON.stringify(clipFade(c)));
 fadeDialog.close();if(!changes.length)return;
 edit(()=>{for(const [c,f] of changes)c.fade=f;},targets.length+' clip fade'+(targets.length===1?'':'s')+' · in '+Math.round(fi*1000)+' ms · out '+Math.round(fo*1000)+' ms');
};
function syncClipGainControls(hits,safe){
 $('clipFadeEdit').hidden=!hits.some(({c})=>!c.midi);
 $('clipFadeEdit').disabled=!safe;
 const clips=hits.filter(({c})=>!c.midi).map(({c})=>clipGainDb(c));
 $('clipGainControl').hidden=!clips.length;
 if(!clips.length)return;
 $('clipGainReadout').textContent=clips.every(db=>db===clips[0])?clipGainLabel(clips[0]):'Mixed';
 $('clipGainDown').disabled=!safe||clips.every(db=>db<=-60);
 $('clipGainUp').disabled=!safe||clips.every(db=>db>=24);
}
$('clipGainDown').onclick=()=>nudgeAudioClipGain(-1);
$('clipGainUp').onclick=()=>nudgeAudioClipGain(1);
$('setBarOneHere').onclick=()=>{
 if(!editOK())return;
 const at=Math.max(0,audiblePosition());
 if(!Number.isFinite(at))return;
 if(mapped()){
  const nearest=Math.round(indexAt(at)),shift=at-beatAt(nearest);
  beatMap=beatMap.map(t=>t+shift);beatMapZero+=nearest;
 }else{
  beatMap=null;beatMapZero=0;
 }
 gridOrigin=at;barOneEstablished=true;gridPinned=true;gridPinAt=at;
 originEdit++;pendingBeat=null;
 if(gridPreview)closeGridReview(false);
 metronome.clear();tickMetro();draw();
 status('Bar 1 at '+clockTime(at,3)+' · audio unchanged');
};
function paintCompactBpm(){
 const rounded=String(Math.round(bpm())),out=$('compactBpmReadout');
 if(out.textContent!==rounded)out.textContent=rounded;
}
$('bpm').addEventListener('input',paintCompactBpm);
function syncEdit(){
 paintCompactBpm();
 const picked=selectedClips(),hit=picked.length,safe=editOK();syncClipGainControls(picked,safe);$('setBarOneHere').disabled=!safe;for(const n of ['split','cut','copy','del'])$(n).disabled=!safe||!hit;
 $('addMarker').disabled=!safe||timelineMarkers.length>=MARKER_LIMIT;
 $('paste').disabled=!safe||!clipboard;$('undo').disabled=!safe||!undoStack.length;$('redo').disabled=!safe||!redoStack.length;
 $('zoomFit').setAttribute('aria-pressed',fitView);$('zoomValue').textContent=fitView?'All':(+((+$('zoom').value/92).toFixed(1)))+'×';syncEditRail();
}
function editSnapshot(){return {tracks:new Map(tracks.map(t=>[t.id,t.clips.map(c=>({...c,cid:clipId(c)}))])),trackFormats:new Map(tracks.map(t=>[t.id,t.format])),selection,groupSelection:[...groupSelection],trackSelection:timelineTrackSelection?[...timelineTrackSelection]:null,active,editCursor}}
function restore(s){releaseShiftEdit();for(const t of tracks){const clips=s.tracks.get(t.id);if(clips)t.clips=clips.map(c=>({...c}));if(s.trackFormats?.has(t.id))t.format=s.trackFormats.get(t.id);}selection=s.selection;groupSelection=new Set(s.groupSelection??[]);timelineTrackSelection=s.trackSelection?new Set(s.trackSelection):null;active=tracks.some(t=>t.id===s.active)?s.active:tracks[0]?.id;editCursor=s.editCursor??null;homeViewPending=false;}
function pushEditHistory(prior){undoStack.push(prior);if(undoStack.length>40)undoStack.shift();redoStack=[];}
const midiVoiceRequests=new WeakMap(),expandedMidiRows=new WeakSet();
function midiVoiceHistory(t){return {midiVoice:{id:t.id,instrument:midiInstrument(t.midiInstrument),clips:t.clips.map(c=>({id:clipId(c),buffer:c.buffer,length:c.length}))}};}
async function setMidiVoice(t,value,{renderTake=false}={}){
 const choice=midiInstrument(value),same=choice===midiInstrument(t.midiInstrument);
 const needsRender=c=>c.midi&&(!same||c.buffer.midiNotesOnly);
 if(!editOK()||!tracks.includes(t)||t.format!=='midi'||(same&&!t.clips.some(needsRender))||midiVoiceRequests.has(t))return;
 const ticket={},initial=t.clips.slice();
 midiVoiceRequests.set(t,ticket);draw();status('Preparing '+midiInstrumentName(choice)+' for '+t.name+'…');
 try{
  const replacements=new Map(),retained=retainedImportBytes();
  let pendingBytes=0;
  for(const c of initial)if(needsRender(c)){
   const rate=midiRenderRate(c.midi),estimated=Math.ceil((c.midi.duration+.015)*rate)*8;
   assertImportBudget(estimated,retained+pendingBytes);
   const buffer=await prepareMidiInstrument(c.midi,choice,rate);
   pendingBytes+=bufferBytes(buffer);replacements.set(c,buffer);
  }
  if(!editOK()||!tracks.includes(t)||midiVoiceRequests.get(t)!==ticket||t.clips.length!==initial.length||t.clips.some((c,i)=>c!==initial[i])){
   if(tracks.includes(t))status('Track changed while the instrument was loading. Try again.');return;
  }
  if(!renderTake)pushEditHistory(midiVoiceHistory(t));
  const before=editSnapshot();
  t.midiInstrument=choice;
  t.clips=t.clips.map(c=>{const buffer=replacements.get(c);return buffer?{...c,length:Math.min(clipTime(c),buffer.duration-sourceTime(c)),buffer}:c;});
  if(running)queueLiveEdit(before,true);
  scheduleLocalRecovery(0);status(t.name+' · '+midiInstrumentName(choice)+(same?' · MIDI audio rendered':''));
 }catch(error){if(tracks.includes(t))status((same?'MIDI audio could not be rendered: ':'Instrument not changed: ')+error.message);}
 finally{if(midiVoiceRequests.get(t)===ticket)midiVoiceRequests.delete(t);if(tracks.includes(t))draw();}
}
let clipFormatRouter=null,clipFormatRoutingKey='';
function syncClipFormatRouting(){
 if(!router)return;
 const key=JSON.stringify(tracks.map(t=>[t.id,t.format,t.format==='auto'||!t.format?Boolean(t.clips.length&&t.clips.every(c=>c.buffer?.numberOfChannels===1)):null]));
 if(router===clipFormatRouter&&key===clipFormatRoutingKey)return;
 if(router.rebuild(routingData())){clipFormatRouter=router;clipFormatRoutingKey=key;}
}
function edit(act,message){if(!editOK())return;const prior=editSnapshot();pushEditHistory(prior);act();if(running)queueLiveEdit(prior);else syncClipFormatRouting();draw();status(message)}
function insertSnapshot(t,i){
 const f=t.fx[i];return {insert:{id:t.id,i,state:{...f,params:f.params?{...f.params}:undefined}}};
}
// Store only fields changed by a control, so Undo can't revert an unrelated
// parameter or an automatic song-key update that happened later.
function snapshotFxControls(t,i){
 const f=t.fx[i];
 return {value:f.value,followSongKey:f.followSongKey,params:{...f.params}};
}
function recordFxControls(t,i,before,gesture=null){
 const f=t.fx[i],after=snapshotFxControls(t,i);
 const changes=(a,b)=>Object.fromEntries(Object.keys({...a,...b}).filter(k=>!Object.is(a[k],b[k])).map(k=>[k,a[k]]));
 const {params:a,...fieldsA}=before,{params:b,...fieldsB}=after;
 const params=changes(a,b),fields=changes(fieldsA,fieldsB);
 if(!Object.keys(params).length&&!Object.keys(fields).length)return;
 const last=undoStack.at(-1)?.fxControls;
 if(gesture&&last?.gesture===gesture&&last.id===t.id&&last.i===i&&last.type===f.type){
  for(const [old,next] of [[last.params,params],[last.fields,fields]])for(const [k,v] of Object.entries(next))
   if(!Object.hasOwn(old,k))old[k]=v;
 }else pushEditHistory({fxControls:{id:t.id,i,type:f.type,params,fields,gesture}});
 syncEdit();
}
function restoreFxControls(t,i,entry){
 const f=t.fx[i];
 const swap=(obj,values)=>Object.fromEntries(Object.entries(values).map(([key,value])=>{
  const previous=obj[key];if(value===undefined)delete obj[key];else obj[key]=value;
  return [key,previous];
 }));
 const params=Object.keys(entry.params).length?swap(f.params??={},entry.params):{};
 const fields=swap(f,entry.fields);
 if(f.followSongKey===true)applySongKeyToInsert(f);
 refreshPremiumFx(f);syncRackRouting(t,i);
 return {fxControls:{id:t.id,i,type:f.type,params,fields,gesture:null}};
}
function editInsert(t,i,act){
 if(!editOK()||!t.fx[i])return false;
 const prior=insertSnapshot(t,i),before=prior.insert.state;act(t.fx[i]);
 if(running&&(before.type==='multiband')!==(t.fx[i].type==='multiband')){
  const slot=t.fx[i];for(const key of Object.keys(slot))delete slot[key];Object.assign(slot,before);
  status('Pause playback before adding or removing a latency-bearing Multiband insert.');return false;
 }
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
  return resizeClipFade({...c,at:c.at+delta/rate,from:(from+delta)/rate,length:(endSample-from-delta)/rate},c,(endSample-from-delta)/rate);
 }
 const delta=limit(Math.round((time-originalEnd)*rate),from+1-endSample,c.buffer.length-endSample);
 return resizeClipFade({...c,from:from/rate,length:(endSample+delta-from)/rate},c,(endSample+delta-from)/rate);
}
function clipTrimSideAt(clip,e){
 const rect=clip.getBoundingClientRect(),x=e.clientX-rect.left;
 const touch=isDirectTimelinePointer(e),inside=Math.min(touch?23:12,rect.width*.28),outside=touch?18:8;
 if(!inside)return null;
 if(x>=-outside&&x<=inside)return 'start';
 if(x>=rect.width-inside&&x<=rect.width+outside)return 'end';
 return null;
}
function timelineTrimTarget(lane,hit,e){
 const direct=hit?.closest('.clip');
 if(direct){
  const side=clipTrimSideAt(direct,e);
  return side?{clip:direct,side}:null;
 }
 if(hit?.closest('button,input,select,textarea,.gain-node,.clip-fade-handle'))return null;
 let best=null,distance=Infinity;
 for(const clip of lane.querySelectorAll('.clip[data-clip-id]')){
  const rect=clip.getBoundingClientRect();
  if(e.clientY<rect.top||e.clientY>rect.bottom)continue;
  const side=clipTrimSideAt(clip,e);
  if(!side)continue;
  const d=Math.abs(e.clientX-(side==='start'?rect.left:rect.right));
  if(d<distance){best={clip,side};distance=d;}
 }
 return best;
}
function addClipTrimHandles(clip,c,track,wave){
 const resize=(draft)=>{clip.style.left=draft.at*px()+'px';clip.style.width=Math.max(2,clipTime(draft)*px())+'px';};
 for(const side of ['start','end']){
  const handle=E('i','clip-trim-edge '+side);handle.setAttribute('aria-hidden','true');
  handle.title=side==='start'?'Drag to trim the clip start':'Drag to trim the clip end';
  clip.append(handle);
  handle.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||!editOK()||timelineTouchPair)return;
   if(e.shiftKey||timelineGroupModifier(e)||groupedClipGrab(c,e)||clipTrimSideAt(clip,e)!==side)return;
   const touch=isDirectTimelinePointer(e);
   stopTouchCoast();e.preventDefault();e.stopPropagation();clip.dataset.trimActive=side;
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
    wave.preview=null;resize(c);delete clip.dataset.trimActive;clip.classList.remove('trimming');invalidateFullWaves();
    if(apply&&draft&&editOK()&&(Math.abs(draft.at-c.at)>1e-8||Math.abs(draft.length-clipTime(c))>1e-8)){
     edit(()=>{Object.assign(c,{at:draft.at,from:draft.from,length:draft.length,fade:draft.fade});active=track.id;setSelection([clipId(c)]);},'Clip '+side+' trimmed');
    }
   }
   function move(v){
    if(v.pointerId!==id||!editOK()||timelineTouchPair)return;
    const moveX=v.clientX-base,dy=v.clientY-y;
    if(touch&&(panning||(!draft&&Math.abs(dy)>=TOUCH_SCROLL_SLOP&&Math.abs(dy)>Math.abs(moveX)*1.15))){
     panning=true;if(Math.abs(moveX)>1)releaseShiftEdit();sc.scrollTop=top-dy;sc.scrollLeft=left-moveX;sampleTouchPan(pan,v);suppressTimelineTapUntil=performance.now()+300;v.preventDefault();return;
    }
    const dx=moveX+sc.scrollLeft-left;
    if(!draft&&Math.abs(dx)<(touch?4:3))return;
    const raw=at+dx/scale;
    draft=clipTrimDraft(c,side,v.altKey?raw:quantize(raw));
    clip.classList.add('trimming');wave.preview=draft;resize(draft);invalidateFullWaves();v.preventDefault();
   }
   if(e.pointerType!=='mouse')cancelTouchClipDrag=cancel;
   handle.setPointerCapture(id);
   handle.onpointermove=v=>{v.stopPropagation();move(v);};
   handle.onpointerup=v=>{v.stopPropagation();finish(v,true);};
   handle.onpointercancel=handle.onlostpointercapture=v=>{v.stopPropagation();finish(v,false);};
  };
 }
}

function trimTrackAtCursor(side){
 const selected=tracks.filter(t=>stripIsSelected(t.id));
 if(!selected.length||editCursor===null){
  status('Select a track and put the edit cursor inside a clip.');return;
 }
 const time=editCursor,edge=Math.min(.05,2/Math.max(1,px())),clips=new Map();
 for(const track of selected)for(const c of track.clips){
  const start=c.at,end=start+clipTime(c);
  if(!(time>start&&time<end))continue;
  if((side==='start'?end-time:time-start)<=edge)continue;
  const draft=clipTrimDraft(c,side,time);
  if(draft.at!==c.at||draft.length!==clipTime(c))clips.set(c,draft);
 }
 if(!clips.size){status('Put the edit cursor inside a clip on the selected track.');return;}
 edit(()=>{for(const track of selected)track.clips=track.clips.map(c=>clips.get(c)??c);},
  (clips.size===1?'Clip':clips.size+' clips')+' trimmed to the edit cursor');
}

function splitClip(hits=selectedClips(),cursor=liveEditPoint()){
 if(!editOK())return;
 // The renderer gives even sub-pixel audio a two-pixel clip target.
 // Near an edge, leave the take intact rather than manufacture that sliver.
 const time=cursor,edgeTolerance=Math.min(.05,2/Math.max(1,px()));
 let nearEdge=false;
 const jobs=hits.flatMap(({t,c})=>{
  const point=time-c.at,at=Math.round(point*c.buffer.sampleRate)/c.buffer.sampleRate,length=clipTime(c);
  if(at<=0||at>=length)return [];
  if(Math.min(at,length-at)<=edgeTolerance){nearEdge=true;return [];}
  return [{t,c,at,length}];
 });
 if(!jobs.length){status(nearEdge?'Too close to the clip edge. Zoom in or move the cursor to split.':'Put the edit cursor inside a selected clip first.');return}
 edit(()=>{const ids=[];for(const {t,c,at,length} of jobs){
  const color=clipPaintColor(c,t),first={...c,color,length:at},second={...c,color,cid:++clipSequence,at:c.at+at,from:sourceTime(c)+at,length:length-at};
  t.clips.splice(t.clips.indexOf(c),1,first,second);ids.push(second.cid);
 }timelineTrackSelection=null;setSelection(ids);},jobs.length===1?'Clip split at the edit cursor':jobs.length+' clips split');
}
function copyClip(cut){
 const hits=selectedClips();if(!hits.length||!editOK())return;
 const base=Math.min(...hits.map(h=>h.c.at)),row=Math.min(...hits.map(h=>tracks.indexOf(h.t)));
 clipboard=hits.map(({t,c})=>({clip:{...c,color:clipPaintColor(c,t)},dt:c.at-base,di:tracks.indexOf(t)-row,track:t.id,instrument:t.midiInstrument}));
 if(cut)edit(()=>{for(const {t,c} of hits)t.clips.splice(t.clips.indexOf(c),1);timelineTrackSelection=null;setSelection([]);},hits.length===1?'Clip cut. Choose a track and Paste.':hits.length+' clips cut');
 else{status(hits.length===1?'Clip copied':hits.length+' clips copied');syncEdit();}
}
function pasteClip(){
 if(!clipboard||!editOK())return;
 const row=timelineTrackSelection?tracks.findIndex(t=>timelineTrackSelection.has(String(t.id))):tracks.findIndex(t=>t.id===active);if(row<0)return;
 const fits=clipboard.every(h=>tracks[row+h.di]);
 if(clipboard.some(h=>{const t=fits?tracks[row+h.di]:tracks.find(t=>t.id===h.track);return t&&(t.format==='midi')!==!!h.clip.midi;})){status('Paste MIDI on a MIDI track and audio on an audio track.');return;}
 const base=Math.max(0,editCursor!==null||running?liveEditPoint():quantize(offset));
 const jobs=clipboard.flatMap(h=>{
  const target=fits?tracks[row+h.di]:tracks.find(t=>t.id===h.track);
  return target?[{target,c:h.clip,from:h.instrument,dt:h.dt}]:[];
 });
 midiMoveBuffers(jobs,converted=>edit(()=>{const ids=[];for(const item of jobs){
  const {target,c,dt}=item,clip={...c,buffer:converted.get(item)??c.buffer,cid:++clipSequence,at:base+dt};target.clips.push(clip);ids.push(clip.cid);
 }timelineTrackSelection=null;setSelection(ids);},jobs.length===1?'Pasted onto '+jobs[0].target.name:jobs.length+' clips pasted'));
}
function deleteClip(){const hits=selectedClips();if(hits.length)edit(()=>removeSelectedClips(hits),hits.length===1?'Clip removed':hits.length+' clips removed')}
function mixerLevelTarget(t,key){
 if(typeof key!=='number')return {object:t,field:key,target:null};
 const send=t.sends[key];return send?.target?{object:send,field:'db',target:send.target}:null;
}
function applyMixerGesture(t,key,update,gesture=null){
 if(key===null){update();return;}
 const control=mixerLevelTarget(t,key);
 if(!control)return;
 const before=control.object[control.field];
 update();
 if(Object.is(before,control.object[control.field]))return;
 if(gesture?.entry!==undoStack.at(-1)||!gesture?.entry){
  const entry={mixerLevel:{id:t.id,key,target:control.target,value:before}};
  pushEditHistory(entry);
  if(gesture)gesture.entry=entry;
  syncEdit();
 }
 scheduleLocalRecovery();
}
function stepHistory(back){
 const src=back?undoStack:redoStack,dest=back?redoStack:undoStack;
 if(!editOK()||!src.length)return;
 const prior=src.at(-1);
 if(prior.patchRoute){
  const {source,index,value}=prior.patchRoute,rows=routingData(),target=rows.find(t=>String(t.id)===String(value));
  if(!rows.includes(source)||(index!==null&&!source.sends?.[index])){status('That patch point is no longer available.');return;}
  if(index===null?value!=='none'&&(!target||!deskCableCanMove({source,index},target,rows)):
      value!==''&&(!target||!deskCableCanMove({source,index},target,rows))){
   status('That route is unavailable or would cause feedback.');return;
  }
  src.pop();dest.push({patchRoute:{source,index,value:deskRouteValue(source,index)}});
  setDeskRouteValue(source,index,value);clearDeskPatchGesture();selectDeskCable(null);
  syncRouting();draw();scheduleLocalRecovery();if($('mixerDialog').open)renderMixer();
  status((back?'Undid ':'Redid ')+source.name+(index===null?' output patch.':' Send '+String.fromCharCode(65+index)+' patch.'));
  return;
 }
 if(prior.loopMarks){
  // Loop playback owns scheduled sources until Stop. Undoing a stopped
  // marker edit must never seek the playhead or restart the engine.
  if(running){status('Stop playback to undo or redo loop marks.');return;}
  src.pop();dest.push(loopMarkSnapshot());
  loopStart=prior.loopMarks.start;loopEnd=prior.loopMarks.end;loopEnabled=prior.loopMarks.enabled&&validLoop();
  refreshLoopMarks();status(back?'Loop mark edit undone.':'Loop mark edit redone.');return;
 }
 if(prior.markers){
  src.pop();dest.push(markerSnapshot());timelineMarkers=normalizeSessionMarkers(prior.markers);
  refreshSessionMarkers();status(back?'Marker edit undone.':'Marker edit redone.');return;
 }
 if(prior.midiVoice){
  const t=tracks.find(t=>t.id===prior.midiVoice.id);
  if(!t||midiVoiceRequests.has(t))return;
  const before=editSnapshot(),buffers=new Map(prior.midiVoice.clips.map(c=>[c.id,c]));
  src.pop();dest.push(midiVoiceHistory(t));
  t.midiInstrument=prior.midiVoice.instrument;
  t.clips=t.clips.map(c=>{const saved=buffers.get(clipId(c));return saved?{...c,buffer:saved.buffer,length:saved.length}:c;});
  if(running)queueLiveEdit(before,true);
  scheduleLocalRecovery();draw();status(t.name+' · '+midiInstrumentName(t.midiInstrument));return;
 }
 if(prior.tempo){
  const anchor=captureTempoAnchor(committedTimelineBpm),current=tempoUndoState();
  src.pop();dest.push({tempo:current});const t=prior.tempo;
  $('bpm').value=committedTimelineBpm=t.value;gridOrigin=t.origin;beatMap=t.map;beatMapZero=t.zero;
  tempoEdit++;originEdit++;pendingBeat=null;
  if(gridPreview)closeGridReview(false);
  if(metroPractice!==null)metroPractice=audio.currentTime+.022;
  metronome.clear();tickMetro();restoreTempoAnchor(anchor);scheduleLocalRecovery();
  status((back?'Tempo undone · ':'Tempo redone · ')+t.value+' BPM');return;
 }
 if(prior.trackCreation){
  const {entry,index,present,previous}=prior.trackCreation,now=tracks.indexOf(entry);
  if(present&&now!==-1||!present&&now===-1){status('That track history is no longer available.');return;}
  if(running){status('Pause playback before undoing or redoing track creation.');return;}
  if(!present&&(entry.clips.length||routingData().some(t=>t!==entry&&String(t.output)===String(entry.id)))){
   status('Move the clips or reconnect the inputs before undoing this track.');return;
  }
  src.pop();dest.push({trackCreation:{entry,index,present:!present,previous}});
  if(present){tracks.splice(Math.min(index,tracks.length),0,entry);active=entry.id;}
  else{
   for(const i of entry.fx.keys())closePluginWindow(pluginKey(entry,i));
   if(entry.arm){entry.arm=false;cancelMicArmRequest();micHelp(null);releaseMic();}
   tracks.splice(now,1);nodes.delete(entry.id);trackHolds.delete(entry.id);
   if(active===entry.id)active=tracks.find(t=>t.id===previous)?.id??tracks[Math.max(0,now-1)]?.id??0;
   if(mixSelected===entry.id)mixSelected='main';
   if(stripOverride?.id===entry.id)stripOverride=null;
   timelineTrackSelection=null;setSelection([]);
  }
  syncRouting();draw();scheduleLocalRecovery();
  status(present?entry.name+' restored.':entry.name+' creation undone.');return;
 }
 if(prior.trackOrder){
  src.pop();dest.push({trackOrder:orderedDisplayRows().map(t=>String(t.id))});
  applyTimelineRowOrder(prior.trackOrder);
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
 if(prior.mixerLevel){
  const entry=prior.mixerLevel,t=routingData().find(x=>x.id===entry.id),control=t&&mixerLevelTarget(t,entry.key);
  if(!control||control.target!==entry.target){status('That mixer control is no longer available.');return;}
  src.pop();dest.push({mixerLevel:{...entry,value:control.object[control.field]}});
  control.object[control.field]=entry.value;
  if(entry.key==='pan'){
   router?.setPan(t.id,t.pan??0);
   for(const view of panViews.get(t)??[])if(view.isConnected)view.refreshLevel();
  }else if(typeof entry.key==='number'){
   router?.setSendLevel(t.id,entry.key,entry.value);
   for(const knob of $('mixerDialog').querySelectorAll('[data-mixer-send-level]'))if(knob.dataset.mixerSendLevel===t.id+':'+entry.key)knob.refreshLevel();
  }else router?.syncTrackGains(routingData());
  refreshChannelFaders(t.id);queueMasterOverview();scheduleLocalRecovery();syncEdit();
  status((back?'Undid ':'Redid ')+t.name+' '+(entry.key==='pan'?'pan':typeof entry.key==='number'?'send level':'volume')+'.');return;
 }
 if(prior.fxControls){
  const entry=prior.fxControls,t=routingData().find(c=>c.id===entry.id);
  if(t?.fx[entry.i]?.type!==entry.type){status('That plug-in is no longer in this slot.');return;}
  src.pop();const current=restoreFxControls(t,entry.i,entry);dest.push(current);
  syncEdit();status(back?'Plug-in setting undone.':'Plug-in setting redone.');return;
 }
 if(prior.sendCopy){
  const {id,i,state}=prior.sendCopy,rows=routingData(),t=rows.find(d=>d.id===id),slot=t?.sends[i];
  if(!slot||state.target&&!canRouteAuxSend(id,state.target,rows)){status('That send slot or route is unavailable.');return;}
  src.pop();dest.push({sendCopy:{id,i,state:{...slot}}});Object.assign(slot,state);
  syncRouting();draw();scheduleLocalRecovery();if($('mixerDialog').open)renderMixer();
  status(back?'Send copy undone.':'Send copy redone.');return;
 }
 if(prior.insertTransfer){
  const rows=routingData(),targets=prior.insertTransfer.map(x=>({t:rows.find(t=>t.id===x.id),i:x.i,state:x.state}));
  if(targets.some(x=>!x.t?.fx[x.i])){status('Those insert slots are no longer available.');return;}
  if(running&&targets.some(({t,i,state})=>state.type==='multiband'||t.fx[i].type==='multiband')){status('Pause playback before moving a latency-bearing Multiband insert.');return;}
  src.pop();dest.push({insertTransfer:targets.map(x=>insertSnapshot(x.t,x.i).insert)});
  for(const {t,i,state} of targets){closePluginWindow(pluginKey(t,i));t.fx[i]=structuredClone(state);}
  syncRouting();draw();if($('mixerDialog').open)renderMixer();status(back?'Insert transfer undone.':'Insert transfer redone.');return;
 }
 if(running&&prior.insert){const t=routingData().find(c=>c.id===prior.insert.id);if((t?.fx[prior.insert.i]?.type==='multiband')!==(prior.insert.state.type==='multiband')){status('Pause playback before adding or removing a latency-bearing Multiband insert.');return;}}
 src.pop();
 if(prior.insert){
  const {id,i,state}=prior.insert,t=routingData().find(c=>c.id===id),f=t?.fx[i];
  if(!f){syncEdit();status('That insert is no longer in this session.');return;}
  dest.push(insertSnapshot(t,i));
  if(f.type!==state.type){closePluginWindow(pluginKey(t,i));collapsedViewerPlugins.delete(f);}
  for(const key of Object.keys(f))if(!Object.hasOwn(state,key))delete f[key];
  Object.assign(f,state);syncRouting();draw();
  if($('mixerDialog').open)renderMixer();
  if($('slotDialog').open&&focusedSlot?.[0]===id&&focusedSlot[2]===i)$('slotDialog').close();
  status((back?'Undid':'Redid')+' insert '+(i+1)+' on '+t.name+'.');
 }else{
  const before=editSnapshot();dest.push(before);restore(prior);
  if(running)queueLiveEdit(before);else syncClipFormatRouting();draw();status(back?'Edit undone':'Edit redone');
 }
}
function zoomBy(dir){stopTouchCoast();const sc=$('scroll'),width=trackWidth(),oldPx=px(),center=(sc.scrollLeft+Math.max(0,sc.clientWidth-width)/2)/oldPx,mouse=timeX(position(),oldPx);const pivot=mouse>=sc.scrollLeft&&mouse<sc.scrollLeft+sc.clientWidth-width?position():center;const screen=oldPx*pivot-sc.scrollLeft;
 const current=oldPx*bar(),next=dir>0?zoomStops.find(v=>v>current+.001):zoomStops.findLast(v=>v<current-.001);
 fitView=false;$('zoom').value=next??(dir>0?zoomStops.at(-1):zoomStops[0]);draw();sc.scrollLeft=Math.max(0,pivot*px()-screen)}
const timeX=(p,z)=>p*z;
let waveItems=[],waveFrame=0,transportScale=0,transportTrackWidth=0,transportX=0,transportTime=0,beatCells=[],lastBeat=-1;
const masterSpecCanvas=$('masterSpecCanvas'),masterSpecSeek=$('masterSpecSeek'),masterSpecZoom=$('masterSpecZoom');
const masterSpectrogram=createMasterSpectrogram(),liveMasterSpectrogram=createMasterSpectrogram({rainbowFloor:-95,rainbowOffset:-20*Math.log10(.42/2)}),metronome=makeMetronome();
const liveSpecWidth=92,liveSpecRows=128,liveSpecPixels=new Uint16Array(liveSpecWidth*liveSpecRows);
const liveSpecLeft=new Float32Array(4096),liveSpecRight=new Float32Array(4096);
let liveSpecOwner=null,liveSpecLast=-Infinity,liveSpecFrames=0;
function paintMasterLiveInput(){
 const live=(!overviewSpan&&!sessionTail()&&analyserL&&analyserR&&audio?.state==='running')?sweepVoice:null;
 const label=$('masterSpecCaption');
 if(!live){
  if(liveSpecOwner){liveSpecOwner=null;liveMasterSpectrogram.set(null,0);masterSpectrogram.invalidate?.();masterSpecCanvas.removeAttribute('data-live-preview');label.textContent='MASTER · HD SPECTROGRAM';masterSpecCanvas.setAttribute('aria-label','Zoomable pre-effects energy layers for audible stems');masterSpecZoom.disabled=false;}
  return false;
 }
 if(live!==liveSpecOwner){liveSpecOwner=live;liveSpecLast=-Infinity;liveSpecFrames=0;liveSpecPixels.fill(0);liveMasterSpectrogram.setPalette(masterSpecPalette.value);}
 const now=performance.now();
 if(now-liveSpecLast>=48){
  liveSpecLast=now;liveSpecFrames++;
  analyserL.getFloatFrequencyData(liveSpecLeft);analyserR.getFloatFrequencyData(liveSpecRight);
  for(let row=0;row<liveSpecRows;row++){
   const hz=20000*1000**(-row/(liveSpecRows-1)),i=Math.round(hz*analyserL.fftSize/audio.sampleRate),db=i<liveSpecLeft.length?Math.max(liveSpecLeft[i],liveSpecRight[i]):-Infinity,k=row*liveSpecWidth;
   liveSpecPixels.copyWithin(k,k+1,k+liveSpecWidth);
   liveSpecPixels[k+liveSpecWidth-1]=Number.isFinite(db)?Math.round(4095*limit((db+95)/95,0,1)):0;
  }
  liveMasterSpectrogram.set(liveSpecPixels,liveSpecWidth,liveSpecRows);
 }
 label.textContent='MASTER · LIVE SPECTROGRAM';
 masterSpecCanvas.dataset.livePreview=String(liveSpecFrames);
 masterSpecCanvas.setAttribute('aria-label','Live Master spectrum history for the signal generator');
 masterSpecSeek.hidden=true;masterSpecZoom.disabled=true;paintMarkerSpectrum(null);
 liveMasterSpectrogram.paint(masterSpecCanvas,liveSpecWidth*.048,'');
 return true;
}
let metroEnabled=false,metroPractice=null;
function tickMetro(){if(!metroEnabled||ringingTail||arrowScrub?.grains||audio?.state!=='running')return;if(running){const q=activeCueClock(gridPreview,indexAt,beatAt,sig()[0]);metronome.tick(audio,origin,q.indexAt,loopPlayback?i=>{const t=q.beatAt(i);return t<loopPlayback.end?t:Infinity;}:q.beatAt,q.count);}else if(metroPractice!==null)metronome.tick(audio,metroPractice,t=>t/beat(),i=>i*beat(),sig()[0]);}
const arranged=()=>tracks.flatMap(t=>t.clips);
const playable=()=>{const {sources}=trackSoloPlan(routingData());return tracks.filter(t=>sources.has(t.id)&&t.gain>0).flatMap(t=>t.clips.filter(c=>!c.buffer.midiNotesOnly));};
const audioRenderRouting=()=>{const tempoBpm=bpm(),tempoMeter=sig();return routingData().map(t=>({...t,tempoBpm,tempoMeter,...(t.clips?{clips:t.clips.filter(c=>!c.buffer.midiNotesOnly)}:{})}));};
// A natural tail is a source-relative deadline, not another duration added
// to the current playhead. Preserve the largest committed bound so a later
// parameter reduction can't truncate history already ringing in a delay.
function extendNaturalTailBound(){
 if(!running||!ringingTail||recording||midiCapture||loopPlayback)return;
 const current=sessionMixBounds(audioRenderRouting()).tailEnd;
 if(Number.isFinite(current)&&current>tailUntil)tailUntil=current;
}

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
let fullWaveCursor=0,waveRows=[],waveIndexBusy=false;
const waveDetails=new Set();
const waveIndexQueue=new Set(),waveIndexErrors=new WeakSet();
async function drainWaveIndexes(){
 if(waveIndexBusy)return;
 waveIndexBusy=true;
 try{
  while(waveIndexQueue.size){
   const buffer=waveIndexQueue.values().next().value;
   await new Promise(r=>setTimeout(r,0));
   if(waveItems.some(w=>w.c.buffer===buffer)){
    try{await prepareWaveform(buffer);}catch{waveIndexErrors.add(buffer);}
   }
   waveIndexQueue.delete(buffer);
   fullWaveCursor=0;queueWaves();
  }
 }finally{waveIndexBusy=false;}
}
function clearWaveDetail(item){
 if(item.detail){item.detail.remove();item.detail.width=0;item.detail.height=0;}item.detail=null;item.detailKey='';item.detailBase='';
 item.cv.style.maskImage='';item.cv.style.webkitMaskImage='';waveDetails.delete(item);
}
function audioWaveHeight({cv,el}){return Math.max(16,cv.clientHeight||el.clientHeight-26)}
// Draw clip gain with visual headroom; audio gain remains linear and independent.
function paintAudioWave(item,scale,maxPixels,firstPaint=false){
 const {cv,c:original,color,preview}=item,c=preview??original;
 if(c.midi)return;
 const waveHeight=audioWaveHeight(item);
 const duration=clipTime(c),w=Math.max(2,duration*scale),key=[w,sourceTime(c),duration,color,clipGainDb(c),devicePixelRatio||1,maxPixels,waveHeight,document.documentElement.dataset.finish].join('|');
 if(item.detail&&item.detailBase!==key)clearWaveDetail(item);
 item.waveBase=key;
 if(cv.dataset.tile===key)return;
 const ready=waveformReady(c.buffer);
 if(ready){
  const gain=clipGainAmplitude(c);
  const painted=!item.fallback&&paintWave(cv,c.buffer,sourceTime(c),duration,w,0,w,color,maxPixels,gain,false,1,waveHeight);
  if(!painted){
   clearWaveDetail(item);cv.hidden=true;cv.width=0;cv.height=0;
   if(!item.fallback){
    item.fallback=document.createElementNS('http://www.w3.org/2000/svg','svg');
    item.fallback.classList.add('clipwave','clipwave-vector');item.fallback.setAttribute('aria-hidden','true');
    item.fallback.style.cssText='position:absolute;left:0;top:50%;transform:translateY(-50%);pointer-events:none;z-index:1';
    cv.after(item.fallback);
   }
   paintWaveFallback(item.fallback,c.buffer,sourceTime(c),duration,w,color,gain,waveHeight);
  }else cv.hidden=false;
  cv.dataset.tile=key;cv.dataset.fullWave='true';
 }else{
  const frames=Math.ceil(duration*c.buffer.sampleRate)*Math.min(2,c.buffer.numberOfChannels);
  if(!cv.dataset.fullWave&&cv.dataset.previewWave!==key&&frames<=250000){
   if(paintWave(cv,c.buffer,sourceTime(c),duration,w,0,w,color,96,clipGainAmplitude(c),true,1,waveHeight)){cv.hidden=false;cv.dataset.previewWave=key;}
  }
  if(!waveIndexErrors.has(c.buffer)){
   if(firstPaint&&waveIndexQueue.has(c.buffer)){
    waveIndexQueue.delete(c.buffer);const queued=[...waveIndexQueue];waveIndexQueue.clear();waveIndexQueue.add(c.buffer);for(const b of queued)waveIndexQueue.add(b);
   }else waveIndexQueue.add(c.buffer);
   void drainWaveIndexes();
  }
 }
}
function paintWaveDetail(item,rect,minimum,maximum,scale,maxPixels,pinch=1){
 const {c:base,preview,color,cv}=item,c=preview??base,duration=clipTime(c),w=Math.max(2,duration*scale),dpr=Math.min(3,devicePixelRatio||1);
 if(c.midi||item.fallback||(pinch===1&&w*dpr<=maxPixels))return clearWaveDetail(item);
 // Snap detail to fixed screen tiles, then convert back to unscaled clip coordinates.
 const step=128/pinch,left=Math.max(0,step*Math.floor((minimum-rect.left-128)/128)),right=Math.min(w,step*Math.ceil((maximum-rect.left+128)/128));
 if(right<=left)return clearWaveDetail(item);
 const ready=waveformReady(c.buffer),frames=Math.ceil(duration*(right-left)/w*c.buffer.sampleRate)*Math.min(2,c.buffer.numberOfChannels);
 if(!ready&&frames>180000)return clearWaveDetail(item);
 const key=[item.waveBase,left,right,pinch,ready].join('|');
 if(key===item.detailKey)return;
 const detail=item.detail??E('canvas','clipwave clipwave-detail');
 if(!paintWave(detail,c.buffer,sourceTime(c),duration,w,left,right,color,Math.min(8192,Math.ceil((right-left)*dpr*pinch)),clipGainAmplitude(c),!ready,pinch,audioWaveHeight(item)))return clearWaveDetail(item);
 if(!item.detail){item.detail=detail;cv.after(detail);waveDetails.add(item);}
 // Never punch holes in the full clip canvas. A completed detail tile paints over
 // its own measured region; the overview remains intact if that tile is evicted.
 if(document.documentElement.dataset.finish==='glass'){
  const gap='linear-gradient(to right,#000 0 '+left+'px,transparent '+left+'px '+right+'px,#000 '+right+'px)';
  cv.style.maskImage=gap;cv.style.webkitMaskImage=gap;
 }
 item.detailBase=item.waveBase;item.detailKey=key;
}
function refreshWaves(){
 const sc=$('scroll');waveFrame=0;const start=performance.now(),scale=px();
 const maxPixels=waveItems.length>=150?384:waveItems.length>=40?768:2048;
 if(!viewerDock.hidden&&viewerDock.hasAttribute('data-expanded')&&!importing){
  for(;fullWaveCursor<waveItems.length;fullWaveCursor++){
   paintAudioWave(waveItems[fullWaveCursor],scale,maxPixels);
   if(performance.now()-start>7){fullWaveCursor++;queueWaves();return;}
  }
  return;
 }
 const box=sc.getBoundingClientRect(),minimum=box.left+trackWidth(),visible=Math.max(0,sc.clientWidth-trackWidth()),maximum=minimum+visible;
 const pinchScale=timelineTouchPair?.zoom!=null?(timelineTouchPair.zoom/bar())/timelineTouchPair.scale:1;
 function firstRow(y){
  let a=0,b=waveRows.length;while(a<b){const m=(a+b)>>1;if(waveRows[m][0].getBoundingClientRect().bottom<y)a=m+1;else b=m;}return a;
 }
 const mid=firstRow(box.top),touched=new Set(),detailsSeen=new Set();
 function rows(from,until,firstPaint=false){
  let count=0;
  for(let i=from;i<waveRows.length&&(firstPaint?count<40:performance.now()-start<5);i++){
   const [row,items]=waveRows[i];if(row.getBoundingClientRect().top>until)break;
   if(touched.has(row))continue;touched.add(row);
   for(const item of items){
    if(firstPaint?count>=40:performance.now()-start>=5)break;
    count++;
    if(!item.c.midi){
     if(!timelineTouchPair)paintAudioWave(item,scale,maxPixels,firstPaint);
     if(firstPaint&&(!timelineTouchPair||timelineTouchPair.zoom!==null)){
      const rect=item.el.getBoundingClientRect();
      if(rect.left<maximum&&rect.right>minimum){
       detailsSeen.add(item);
       if(!timelineTouchPair||performance.now()-start<7)paintWaveDetail(item,rect,minimum,maximum,scale,maxPixels,pinchScale);
      }
     }
     continue;
    }
    const {el,cv,c:original,color,preview}=item,c=preview??original,rect=el.getBoundingClientRect();
    const width=rect.width/pinchScale,left=Math.max(0,Math.floor((minimum-visible*.65-rect.left)/pinchScale)),right=Math.min(width,Math.ceil((maximum+visible*.65-rect.left)/pinchScale));
    if(right<=left)continue;
    cv.hidden=false;const height=el.closest('[data-midi-expanded=true]')?102:Math.max(16,el.clientHeight-26);const key=[width,left,right,color,height,sourceTime(c),clipTime(c),devicePixelRatio||1].join('|');
    if(cv.dataset.tile!==key){paintMidi(cv,c.midi,sourceTime(c),clipTime(c),width,left,right,color,height);cv.dataset.tile=key;}
   }
  }
 }
 rows(mid,box.bottom,true);if(timelineTouchPair)return;
 for(const item of waveDetails)if(!detailsSeen.has(item))clearWaveDetail(item);
 const band=box.bottom-box.top;
 rows(firstRow(box.top-band),box.bottom+band);
 for(;fullWaveCursor<waveItems.length;fullWaveCursor++){
  paintAudioWave(waveItems[fullWaveCursor],scale,maxPixels);
  if(performance.now()-start>7){fullWaveCursor++;queueWaves();return;}
 }
}
function invalidateFullWaves(){fullWaveCursor=0;queueWaves();}
async function finishImportWaves(){
 // Keep the import state animated while painting batches for offscreen rows.
 while(fullWaveCursor<waveItems.length){queueWaves();await new Promise(requestAnimationFrame);}
}

function queueWaves(){if(!waveFrame)waveFrame=requestAnimationFrame(refreshWaves)}


const position=()=>running?loopLocalTime(Math.max(offset,audio.currentTime-origin)):offset;
const audiblePosition=(frame=performance.now())=>loopLocalTime(displayTime(audio,frame,origin,offset,{running,capturing:!!recording}));
const predictPresentation=makePresentationClock();
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
function mapped(){return followBeat&&beatMap?.length>=2}
function beatAt(i){return mapped()?mappedBeatAt(beatMap,i+beatMapZero,beat()):gridOrigin+i*beat();}
function indexAt(t){return mapped()?mappedIndexAt(beatMap,t,beat())-beatMapZero:(t-gridOrigin)/beat();}
const quantize=t=>snap?Math.max(0,beatAt(Math.round(indexAt(t)))):t;
function clipMoveTime(raw,start,keepTime,free){
 if(keepTime)return start;
 return Math.max(0,free?raw:beatAt(Math.round(indexAt(raw))));
}
function linesFor(endTime,startTime=0){const minor=[],major=[],per=sig()[0],first=Math.ceil(indexAt(startTime));for(let i=first;i<Math.min(first+16000,Math.ceil(indexAt(endTime))+1);i++){const t=beatAt(i);if(t<startTime)continue;(i%per===0?major:minor).push(Math.round(t*px())+.5);}
 return {minor,major};}
function appendGrid(lane,width,lines,preview=false){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class',preview?'trackedGrid candidateGrid':'trackedGrid');svg.setAttribute('aria-hidden','true');svg.setAttribute('width',width);svg.setAttribute('height','100%');for(const k of ['minor','major']){const g=document.createElementNS('http://www.w3.org/2000/svg','path');g.setAttribute('class',k);g.setAttribute('d',lines[k].map(x=>'M'+x+' 0v200').join(' '));svg.append(g);}lane.append(svg);}

const trackSamples=new Float32Array(8192), trackHolds=new Map();
const peakDb=amplitude=>amplitude>0?20*Math.log10(amplitude):-Infinity;
const meterPct=db=>limit((db+60)/60,0,1)*100;
// During one visual tick the transport OUT and Console Master read the same
// analysers. Take one snapshot per channel; preserve each meter's own recent
// window, smoothing and clip hold, without duplicate audio-thread copies.
const masterMeterSnapshots=[new Float32Array(8192),new Float32Array(8192)];
let masterMeterSnapshotFlags=null;
function samplePeak(analyser,recent=Infinity){
 if(!analyser)return 0;
 const channel=masterMeterSnapshotFlags?(analyser===analyserL?0:analyser===analyserR?1:-1):-1;
 const samples=channel>=0?masterMeterSnapshots[channel]:trackSamples;
 if(channel<0||!masterMeterSnapshotFlags[channel]){
  analyser.getFloatTimeDomainData(samples);
  if(channel>=0)masterMeterSnapshotFlags[channel]=true;
 }
 let peak=0;for(let n=Math.min(samples.length,analyser.fftSize),i=Math.max(0,n-recent);i<n;i++){const sample=Math.abs(samples[i]);if(sample>peak)peak=sample;}
 return peak;
}
function trackMeterChannels(t){
 if(t.kind!=='track')return 2;
 if(t.format==='mono'||t.format==='midi')return 1;
 if(t.format==='stereo')return 2;
 return (t.clips.length?t.clips.every(c=>c.buffer.numberOfChannels===1):t.arm)?1:2;
}
function timelineHardwareDeck(t,fader,meter,parent){
 parent.classList.add('has-timeline-hardware');
 const deck=E('div','console-deck timeline-hardware-deck');
 deck.style.setProperty('--console-accent',channelAccent(t));
 const ticks=meter.querySelector('.dbticks');
 ticks.replaceChildren(...[0,-15,-30,-45,-60].map(meterScaleLabel));
 deck.append(fader,meter);return deck;
}
function wireMeterFaderReset(meter,fader){
 meter.dataset.faderReset='';
 meter.title='Control-click or Command-click to reset this fader';
 meter.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||!faderResetModifier(e)||e.target.closest('button'))return;
  e.preventDefault();e.stopPropagation();fader.resetLevel();
 };
 meter.ondblclick=e=>{if(!e.target.closest('button')){e.preventDefault();e.stopPropagation();fader.resetLevel();}};
 meter.oncontextmenu=e=>{if(faderResetModifier(e)&&!e.target.closest('button')){e.preventDefault();e.stopPropagation();fader.resetLevel();}};
}
function meterScaleLabel(db){
 const label=E('span');label.textContent=String(db);label.style.top=(100-meterPct(db))+'%';return label;
}
function trackDisplay(t,passive=false,consoleMeter=false){
 const count=trackMeterChannels(t),u=E('div','trackdb'), rails=E('div','dbrails'), ticks=E('div','dbticks'), gr=E('output','track-gr'), parts=[];
 u.dataset.channels=String(count);u.setAttribute('role','group');u.setAttribute('aria-label',t.name+(count===1?' mono':' stereo')+' peak meter, dBFS');
 for(let i=0;i<count;i++){
  const rail=E('div','dbrail'),fill=E('div','dbfill'),hold=E('div','dbhold'),cap=E('div','dbclip-cap');
  cap.setAttribute('aria-hidden','true');rail.append(cap);
  if(consoleMeter)rail.classList.add('console-db-layer');rail.append(fill,hold);
  rails.append(rail);parts.push({rail,fill,hold});
 }
 ticks.append(...[0,-12,-30,-60].map(meterScaleLabel));
 const value=E('output','dbvalue');value.textContent='−∞';value.title='Smoothed peak level in dBFS; ticks hold raw recent peaks';
 const reset=control('PK','Reset held peak and clip indicator on '+t.name,()=>{trackHolds.delete(t.id);trackHolds.delete('input:'+t.id);paint()});reset.classList.add('dbreset');reset.setAttribute('aria-pressed','false');
 const footer=E('div','dbfooter');footer.append(value);if(!passive)footer.append(reset);else {u.classList.add('db-passive');u.onmousedown=e=>e.preventDefault();}u.append(rails,ticks,footer,gr);
 gr.hidden=true;gr.setAttribute('aria-label',t.name+' compressor gain reduction');
 return {u,parts,value,reset,gr,track:t,consoleMeter};

}
function drawTrackDb(id,e){
 const n=id==='main'?{meters:[analyserL,analyserR]}:typeof id==='string'?auxMeter(id):nodes.get(id),t=performance.now();
 const sendIndex=e.consoleMeter&&deskHasFlip(e.track)?selectedDeskSend.get(id):null;
 const send=sendIndex==null?null:router?.node(e.track)?.sendGains?.get(sendIndex);
 const armed=Boolean(micTap&&e.track.arm&&sendIndex==null&&(!running||recordLane(e.track.id)?.input?.kind==='mic'||recording?.track===e.track&&!recording.capture));
 const lane=sendIndex!=null?'send:'+sendIndex:armed?'input':'output',meterKey=lane==='output'?id:lane+':'+id;
 const state=trackHolds.get(meterKey)||{hold:[-Infinity,-Infinity],until:[0,0],clipUntil:[0,0],last:t-16,readAt:0};
 const dt=Math.max(0,Math.min(1,(t-state.last)/1000)),live=!!(armed||(running||sweepVoice)&&n);
 if(e.lane!==lane){
  e.lane=lane;
  for(const p of e.parts)p.db=-60;
  const label=sendIndex!=null?' Send '+String.fromCharCode(65+sendIndex)+' post-fader':armed?' mic input':' post-fader';
  e.u.setAttribute('aria-label',e.track.name+label+' peak meter, dBFS');
 }
 const recent=a=>a?meterWindowSamples(a.context?.sampleRate??audio?.sampleRate??48000,dt,a.fftSize):0;
 const read=(a,gain=1)=>peakDb(samplePeak(a,recent(a))*gain);
 const measured=armed?[read(micTap),-Infinity]:(running||sweepVoice)&&n?n.meters.map(a=>read(a,sendIndex==null?1:send?.node.gain.value??0)):[-Infinity,-Infinity];
 // Mono reflects the louder branch, not a sum of two panned outputs.
 const peaks=e.parts.length===1?[Math.max(...measured)]:measured;
 let instant=-Infinity;
 for(const [i,db] of peaks.entries()){
  if(db>=state.hold[i]){state.hold[i]=db;state.until[i]=t+1000;}
  else if(t>=state.until[i]){state.hold[i]=Math.max(db,state.hold[i]-24*dt);if(state.hold[i]<-80)state.hold[i]=-Infinity;}
  if(db>=0)state.clipUntil[i]=t+METER_CLIP_HOLD_MS;
  if(!live)state.clipUntil[i]=0;
  const p=e.parts[i],clipped=live&&t<state.clipUntil[i];
  if(p.clipped!==clipped){p.clipped=clipped;p.rail.toggleAttribute('data-clipped',clipped);}p.db=meterEnvelope(p.db,db,dt,live);
  instant=Math.max(instant,p.db);
  const h=meterPct(p.db).toFixed(1)+'%',held=meterPct(state.hold[i]).toFixed(1)+'%',hidden=!Number.isFinite(state.hold[i]);
  if(p.h!==h){p.h=h;p.fill.style.setProperty('--db-level',h);}
  if(p.held!==held){p.held=held;p.hold.style.bottom=held;}
  if(p.hold.hidden!==hidden)p.hold.hidden=hidden;
 }
 if(!live||t-state.readAt>=95||e.meterText===undefined||e.meterText==='−∞'){
  const readout=formatMeterPeak(instant,e.parts.some(part=>part.clipped));
  if(e.meterText!==readout){e.meterText=readout;setLiveText(e.value,readout);}
  state.readAt=t;
 }
 let compressor=false,db=0;
 const reductionLive=running&&audio?.state==='running';
 for(const [i,slot] of e.track.fx.entries())if(slot.on&&slot.type==='dubcomp'){
  compressor=true;
  if(reductionLive)db=Math.max(db,router?.insertEffect(id,i)?.readReduction?.()||0);
 }
 if(e.grEnabled!==compressor){e.grEnabled=compressor;e.gr.hidden=!compressor;}
 if(compressor){
  const text=db>.05?'−'+db.toFixed(1)+' dB':'0.0 dB';
  if(e.grTitle!==text)setLiveText(e.gr,text);
  if(e.grRed!==(db>.05)){e.grRed=db>.05;e.gr.classList.toggle('is-reducing',e.grRed);}
  if(e.grTitle!==text){e.grTitle=text;e.gr.title=e.track.name+' compressor gain reduction: '+text;}
 }
 const clip=String(e.parts.some(part=>part.clipped));if(e.meterClip!==clip){e.meterClip=clip;if(e.reset.isConnected)e.reset.setAttribute('aria-pressed',clip);e.u.dataset.clip=clip;}state.last=t;trackHolds.set(meterKey,state);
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
const outputMeterState=new WeakMap();
function paintOutputMeter(el,a){
 const now=performance.now(),state=outputMeterState.get(el)||{t:now-16,db:-60,clipUntil:0,hold:-Infinity,holdUntil:0};
 const dt=Math.max(0,Math.min(1,(now-state.t)/1000)),live=Boolean(a&&(running||sweepVoice||recording||metroPractice!==null||micTap));
 const raw=live?peakDb(samplePeak(a,meterWindowSamples(a.context?.sampleRate??48000,dt,a.fftSize))):-Infinity;
 if(raw>=state.hold){state.hold=raw;state.holdUntil=now+1000;}
 else if(now>=state.holdUntil){state.hold=Math.max(raw,state.hold-24*dt);if(state.hold<-80)state.hold=-Infinity;}
 state.db=meterEnvelope(state.db,raw,dt,live);state.t=now;
 if(raw>=0)state.clipUntil=now+METER_CLIP_HOLD_MS;
 if(!live)state.clipUntil=0;
 const pct=meterPct(state.db),rail=el.parentElement,clip=now<state.clipUntil,hasSignal=Number.isFinite(state.hold);
 const value=+pct.toFixed(2)/100;if(state.value!==value){state.value=value;el.value=value;}
 const pos=meterPct(state.hold).toFixed(2)+'%';if(state.pos!==pos){state.pos=pos;rail.style.setProperty('--out-pos',pos);}
 if(rail.hasAttribute('data-signal')!==hasSignal)rail.toggleAttribute('data-signal',hasSignal);
 if(rail.hasAttribute('data-clip')!==clip)rail.toggleAttribute('data-clip',clip);
 outputMeterState.set(el,state);
}
function setAudioMode(wanted){try{if(navigator.audioSession&&navigator.audioSession.type!==wanted)navigator.audioSession.type=wanted;}catch{}}
const micActive=()=>!!mic?.getAudioTracks().some(t=>t.readyState==='live');
let micArmRequest=null,micRetryTrack=null;
let micTap=null,micSource=null,micMute=null,micLoading=null,micPending=null,micModule=null,recWanted=0,recStarting=false,micLeadIn=null,micLeadInEpoch=0;
function makeMonoCheck(ctx){const input=ctx.createGain(),output=ctx.createGain(),split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2),g=[];
 input.connect(split);for(let i=0;i<4;i++){const n=ctx.createGain();n.gain.value=i===0||i===3?1:0;split.connect(n,i%2);n.connect(merge,0,i>>1);g.push(n)}
 merge.connect(output);return{input,output,set(on){g.forEach((n,i)=>n.gain.setTargetAtTime(on?.5:(i===0||i===3?1:0),ctx.currentTime,.01))}}}
let audioSetup=null,quickPass=null,quickPassBlocked='',playbackAlignment=0,playbackAlignmentKey='';
const mixerAlignmentSeconds=()=>router?.alignment?.().outputSeconds??0;
async function init(forMic=false){
 setAudioMode(forMic||micLoading||micActive()?'play-and-record':'playback');
 if(!audio){
  const ctx=createHostedAudioContext();audio=ctx;
  ctx.addEventListener('statechange',()=>{
   if(audio!==ctx||ctx.state==='running'||!running||recording&&!recording.continuous)return;
   stop();status('Audio was interrupted. Tap Play to resume.');
  });
  // Keep the gesture-driven resume ahead of any asynchronous worklet load.
  void ctx.resume().catch(()=>{});
  audioSetup=(async()=>{
   // Load only processors already in this session. Include installed bypassed
   // inserts so their immediate bypass shortcuts still work mid-playback.
   const installed=routingData().map(t=>({fx:t.fx.filter(s=>s.type).map(s=>({on:true,type:s.type}))}));
   try{await prepareStockDynamics(ctx,installed);}
   catch{await prepareStockDynamics(ctx,routingData());}
   if(audio!==ctx)throw Error('Session changed before audio started.');
   master=ctx.createGain();monoNode=makeMonoCheck(ctx);master.connect(monoNode.input);
   // The same-origin viewer owns only this unity measurement branch. Its
   // detach/disconnect operations must never touch the audible Master edge.
   viewerTap=ctx.createGain();master.connect(viewerTap);compareMonitor=ctx.createGain();monoNode.output.connect(compareMonitor);compareMonitor.connect(ctx.destination);
   router=createRouter(ctx,master,bpm,sig,{canReconfigure:()=>!recording&&!saving});router.rebuild(routingData());if(auxes.some(a=>a.solo))router.setAuxMonitorExclusions(routingData(),auxMonitorExcluded);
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
function newTrack(name,format='auto'){const t={format,...(format==='midi'?{midiInstrument:'piano'}:{}),...stripData(++id,name||'Track '+(tracks.length+1),'track'),color:nextTrackColor(tracks),clips:[],gain:1,pan:0,mute:false,solo:false,arm:false};tracks.push(t);if(router&&!importing)router.rebuild(routingData());return t}
function trackNode(t){if(nodes.has(t.id))return nodes.get(t.id);const route=router.node(t),gain=route.output,tap=audio.createGain(),splitter=audio.createChannelSplitter(2);tap.channelCount=2;tap.channelCountMode='explicit';route.post.connect(tap);tap.connect(splitter);const meters=[0,1].map(i=>{const a=audio.createAnalyser();a.fftSize=8192;splitter.connect(a,i);return a});const n={gain,meters,pan:route.pan,input:route.clipInput};nodes.set(t.id,n);return n}
const auxMonitorExcluded=new Set();
function auxMonitorUI(){return auxes.some(a=>a.solo)?auxMonitorPlan(routingData(),undefined,auxMonitorExcluded):null;}
function mixValue(t,k,monitor=auxMonitorUI()){
 return Boolean(t[k])||Boolean(k==='solo'&&t.kind==='track'&&monitor?.feeders.has(t.id)&&!auxMonitorExcluded.has(t.id));
}
function syncAuxMonitorUI(){
 const monitor=auxMonitorUI(),channels=new Map(routingData().map(t=>[String(t.id),t]));
 if(!monitor)auxMonitorExcluded.clear();
 router?.setAuxMonitorExclusions(routingData(),auxMonitorExcluded);
 for(const button of document.querySelectorAll('[data-mix-track][data-mix-action="solo"]')){
  const t=channels.get(button.dataset.mixTrack);if(t)button.setAttribute('aria-pressed',String(mixValue(t,'solo',monitor)));
 }
}
function mixSwitch(t,k){
 const button=control(k==='solo'?'S':'M',(k==='solo'?'Solo ':'Mute ')+t.name,e=>toggleMix(t,k,t.kind==='track'&&timelineGroupModifier(e)));
 button.dataset.mixTrack=t.id;button.dataset.mixAction=k;
 button.setAttribute('aria-pressed',String(mixValue(t,k)));
 if(t.kind==='track')button.title+=(k==='solo'?' · Ctrl-click to solo all tracks':' · Ctrl-click to mute all tracks');
 return button;
}
function toggleMonitorTrackSolos(tracksToChange,monitor){
 const enable=tracksToChange.some(t=>!mixValue(t,'solo',monitor));
 for(const t of tracksToChange){
  if(monitor.feeders.has(t.id)){
   if(enable)auxMonitorExcluded.delete(t.id);
   else{auxMonitorExcluded.add(t.id);t.solo=false;}
  }else t.solo=enable;
 }
 syncAuxMonitorUI();queueMasterOverview();scheduleLocalRecovery();
}
function toggleMix(t,k,all=false){
 if(k==='solo'&&t.kind==='aux'){toggleSelectedSolos([t],false);return;}
 const monitor=k==='solo'?auxMonitorUI():null;
 if(monitor&&t.kind==='track'){
  toggleMonitorTrackSolos(all?tracks:[t],monitor);return;
 }
 applyMixTargets(all?tracks:[t],k,!t[k],all);
}
// Group Solo is one transition over selected tracks AND aux returns.
function toggleSelectedSolos(targets,announce=true){
 if(!targets.length)return;
 const before=auxMonitorUI(),enable=targets.some(t=>!mixValue(t,'solo',before));
 const returns=targets.filter(t=>t.kind==='aux'),selectedTracks=targets.filter(t=>t.kind==='track');
 if(!returns.length&&before){toggleMonitorTrackSolos(selectedTracks,before);return;}
 if(!returns.length){applyMixTargets(selectedTracks,'solo',enable,announce);return;}
 // A disconnected aux is still soloable. Connected returns keep the
 // upstream feeder paths in auxMonitorPlan, even when feeders are not selected.
 for(const t of returns)t.solo=enable;
 for(const t of selectedTracks){t.solo=enable;auxMonitorExcluded.delete(t.id);}
 syncAuxMonitorUI();queueMasterOverview();scheduleLocalRecovery();
 if(announce)status((enable?'Solo enabled on':'Solo cleared on')+' '+targets.length+' selected '+(targets.length===1?'channel':'channels'));
}
function applyMixTargets(targets,k,next=targets.some(t=>!t[k]),announce=false){
 if(!targets.length)return;
 const ids=new Set(targets.map(x=>String(x.id)));
 for(const t of targets)t[k]=next;
 router?.syncTrackGains(routingData());
 for(const button of document.querySelectorAll('[data-mix-track][data-mix-action="'+k+'"]')){
  if(ids.has(button.dataset.mixTrack))button.setAttribute('aria-pressed',String(next));
 }
 if(targets.some(t=>t.kind!=='track')&&!viewerDock.hidden&&viewMode==='mixer-console')renderMixerConsole();
 queueMasterOverview();scheduleLocalRecovery();
 if(announce)status((k==='mute'?(next?'Muted':'Unmuted'):(next?'Solo enabled on':'Solo cleared on') )+' '+targets.length+' selected '+(targets.length===1?'track':'tracks'));
}
const retiringVoices=new Set();
function disposeVoice(v,when,fade=0){
 if(!v)return;
 try{if(fade){retiringVoices.add(v);v.g.gain.cancelScheduledValues(when);v.g.gain.setValueAtTime(1,when);v.g.gain.linearRampToValueAtTime(0,when+fade);}
 v.s.stop(when+fade);}catch{}
 if(!fade){retiringVoices.delete(v);v.frameFade?.dispose();v.s.disconnect();v.level.disconnect();v.envelope?.disconnect();v.g.disconnect();}
}
// Native looping is sample-exact for clips covering the entire loop, with no
// source envelope and integral source/context frame boundaries. Let Web Audio
// repeat these voices without waiting for the UI timer. All other clips keep
// the original bounded scheduling path.
function nativeLoopRange(c,playhead,start,end){
 if(c.buffer.midiNotesOnly||clipFade(c)||c.buffer.sampleRate!==audio.sampleRate||c.at>start||c.at+clipTime(c)<end)return null;
 const from=sourceTime(c),a=from+start-c.at,b=from+end-c.at,p=from+playhead-c.at,rate=audio.sampleRate;
 const integral=v=>Number.isFinite(v)&&Math.abs(v*rate-Math.round(v*rate))<1e-6;
 if(a<0||b>c.buffer.duration+1e-9||p<a||p>=b||![a,b,p,end-start,end-playhead].every(integral))return null;
 return [Math.round(a*rate)/rate,Math.round(b*rate)/rate];
}
function prepareVoice(t,c,playhead,fade=0,regionEnd=Infinity,nativeRange=null,exactSeek=false){
 if(c.buffer.midiNotesOnly)return null;
 const frameAlignedPlayhead=Math.abs(playhead*audio.sampleRate-Math.round(playhead*audio.sampleRate))<1e-6;
 const over=Math.max(0,playhead-c.at),ordinaryLength=clipTime(c)-over,ordinaryFrom=sourceTime(c)+over;
 const alignedWindow=(exactSeek||frameAlignedPlayhead)&&!nativeRange&&regionEnd===Infinity?sampleSeekWindow(c,audio.sampleRate,Math.round(playhead*audio.sampleRate)):null;
 const frameWindow=exactSeek||clipFade(c)&&canFrameFade(c,audio.sampleRate)||!fade&&!clipFade(c)&&needsSampleStop(alignedWindow,audio.sampleRate,ordinaryFrom,ordinaryLength)?alignedWindow:null;
 const times=frameWindow?sampleWindowTimes(frameWindow,audio.sampleRate):null;
 if(!times&&over>=clipTime(c))return null;
 const delay=times?times.when:Math.max(0,c.at-playhead),len=times?times.length:Math.min(clipTime(c)-over,regionEnd-Math.max(playhead,c.at)),from=times?times.from:sourceTime(c)+over;
 if(len<=0)return null;
 const s=audio.createBufferSource(),g=audio.createGain(),level=audio.createGain(),id=clipId(c),v={s,g,level,id};s.buffer=c.buffer;level.gain.value=clipGainAmplitude(c);
 if(nativeRange){s.loop=true;[s.loopStart,s.loopEnd]=nativeRange;}
 const envelope=clipFade(c)?audio.createGain():null;v.envelope=envelope;const frameFade=envelope&&frameWindow?createFrameFade(audio,envelope.gain,c,frameWindow):null;v.frameFade=frameFade;
 s.connect(level);if(envelope)level.connect(envelope).connect(g);else level.connect(g);g.connect(trackNode(t).input);
 s.onended=()=>{frameFade?.dispose();s.disconnect();level.disconnect();envelope?.disconnect();g.disconnect();if(scheduled.get(id)===v)scheduled.delete(id);loopVoices.delete(v);retiringVoices.delete(v);};
 let startAttempted=false,canceled=false;
 const start=when=>{
  if(canceled)return;
  const at=frameWindow?sampleWindowTimes(frameWindow,audio.sampleRate,Math.round(when*audio.sampleRate)).when:when+delay;
  if(fade){g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(1,at+Math.min(fade,len));}
  if(regionEnd===Infinity)scheduled.set(id,v);else loopVoices.add(v);
  if(frameFade)frameFade.start(Math.round(when*audio.sampleRate));else if(envelope)scheduleClipFade(envelope.gain,c,at,from,len);
  startAttempted=true;
  if(nativeRange)s.start(at,from);else if(frameWindow)scheduleSampleWindow(s,frameWindow,audio.sampleRate,Math.round(when*audio.sampleRate));else s.start(at,from,len);
 };
 start.cancel=()=>{
  if(canceled)return;canceled=true;s.onended=null;
  if(scheduled.get(id)===v)scheduled.delete(id);loopVoices.delete(v);retiringVoices.delete(v);
  // Own only this source. A superseding seek may already own the same clip id.
  // stop() can throw if start() failed before scheduling; still disconnect.
  if(startAttempted)try{s.stop();}catch{}
  try{frameFade?.dispose();}catch{}
  for(const node of [s,level,envelope,g])try{node?.disconnect();}catch{}
 };
 return start;
}
function startVoice(t,c,when,playhead,fade=0){prepareVoice(t,c,playhead,fade)?.(when);}
function tickLiveEdit(){
 const pending=pendingLiveEdit;
 if(!pending||!running||audio.state!=='running')return;
 if(loopPlayback){engine(audiblePosition());return;}
 const sourceOrigin=origin-playbackAlignment;
 if(sourceOrigin+pending.at>audio.currentTime+.070)return;
 pendingLiveEdit=null;reconcileLiveEdit(pending.prior,Math.max(audio.currentTime+.005,sourceOrigin+pending.at));
}
// Leave unaffected voices (and transport/metronome clocks) untouched during edits.
function reconcileLiveEdit(previous,when){
 syncClipFormatRouting();
 const playhead=Math.max(0,when-origin+playbackAlignment),prior=new Map();
 for(const [id,clips] of previous.tracks)for(const c of clips)prior.set(c.cid,{id,c});
 const unchanged=(old,t,c)=>old.id===t.id&&old.c.at===c.at&&old.c.buffer===c.buffer&&sourceTime(old.c)===sourceTime(c)&&clipTime(old.c)===clipTime(c)&&old.c.fade===c.fade;
 const retire=id=>{const voice=scheduled.get(id);if(voice){scheduled.delete(id);disposeVoice(voice,when,.008)}};
 for(const t of tracks)for(const c of t.clips){
  const id=clipId(c),old=prior.get(id);
  if(!old||!unchanged(old,t,c)){retire(id);startVoice(t,c,when,playhead,.008);}
  else if(clipGainDb(old.c)!==clipGainDb(c)){
   const level=scheduled.get(id)?.level.gain;
   if(level){level.cancelScheduledValues(when);level.setTargetAtTime(clipGainAmplitude(c),when,.008);}
  }
  prior.delete(id);
 }
 for(const id of prior.keys())retire(id);
}
function stopSources(){
 pendingLiveEdit=null;metronome.clear();
 for(const v of scheduled.values())disposeVoice(v,audio.currentTime);
 for(const v of loopVoices)disposeVoice(v,audio.currentTime);
 for(const v of retiringVoices)disposeVoice(v,audio.currentTime);
 retiringVoices.clear();scheduled.clear();loopVoices.clear();loopPlayback=null;
}
function scheduleLoopPass(when,start,end){
 for(const tr of tracks)for(const c of tr.clips)if(!loopPlayback?.nativeClips.has(clipId(c)))prepareVoice(tr,c,start,0,end)?.(when);
}
function maintainLoopPlayback(){
 const loop=loopPlayback;
 if(!loop||!running||!audio||audio.state!=='running')return;
 const now=audio.currentTime;
 // Ahead of time, queue the next bounded slices at the same audio-clock
 // frame. Do not restart the main router or effects on a repeat.
 if(!loop.scheduledCount&&loop.next<now+loop.lookAhead){
  loop.next+=Math.ceil((now+loop.lookAhead-loop.next)/loop.span)*loop.span;
 }
 while(loop.next<now+loop.lookAhead){
  if(loop.next+loop.span>now+.008){
   const late=Math.max(0,now+.008-loop.next);
   scheduleLoopPass(loop.next+late,loop.start+late,loop.end);
  }
  loop.next+=loop.span;
 }
 // Keep tools that read the live clock origin in the current cycle. The
 // presentation clock also wraps independently between scheduler ticks.
 const audible=outputTime(audio,performance.now())-origin;
 if(audible>=loop.end){
  origin+=loop.span*(Math.floor((audible-loop.end)/loop.span)+1);
  offset=loop.start;metronome.clear();
 }
}
const playableQuickInputs=()=>tracks.some(t=>t.arm&&t.format!=='midi'&&(micActive()||printInput(t).kind==='route'));
const playedAudioContexts=new WeakSet();
// Reset the same time-effect histories while the stopped transport is muted,
// not on the next Play click. The generation guard keeps rapid Stop→Play and
// active capture on the original synchronous reset path.
function scheduleTuneHistoryIdle(){
 if(!audio||running||recording||saving||recStarting||playStartPending!==null||micActive()||document.hidden)return;
 if(tuneWarmTimer!==null)return;
 const ctx=audio,ticket=playGeneration;
 tuneWarmTimer=setTimeout(()=>{
  tuneWarmTimer=null;
  const blocked=()=>audio!==ctx||ticket!==playGeneration||running||recording||saving||recStarting||playStartPending!==null||micActive()||document.hidden;
  if(blocked())return;
  void warmTuneHistory(routingData(),ctx.sampleRate,sessionTail(),blocked)?.catch(()=>{});
 },450);
}
function prewarmStoppedEffects(){
 scheduleTuneHistoryIdle();
 const ctx=audio,ticket=playGeneration;
 if(!ctx||!playedAudioContexts.has(ctx)||recording||saving||recStarting||micActive()||sweepVoice)return;
 const work=()=>{
  if(audio!==ctx||ticket!==playGeneration||running||playStartPending!==null||recording||saving||recStarting||micActive()||sweepVoice||sweepGesture)return;
  router?.resetTimeEffects?.(routingData());playedAudioContexts.delete(ctx);
 };
 if(typeof requestIdleCallback==='function')requestIdleCallback(work,{timeout:250});else setTimeout(work,0);
}
function prepareEngine(t,tuneSeeds=[]){
 endQuickPass();
 timelineEnded=false;homeViewPending=false;metroPractice=null;stopSources();ringingTail=false;tailUntil=0;
 router?.flushPendingRouting?.(routingData());syncClipFormatRouting();
 if(playedAudioContexts.has(audio)||tuneSeeds.length)router?.resetTimeEffects?.(routingData(),tuneSeeds);
 const looping=loopEnabled&&validLoop()&&!recording&&!recStarting;
 if(looping&&(t<loopStart||t>=loopEnd))t=loopStart;
 const voices=[],nativeClips=new Set();
 try{for(const tr of tracks)for(const c of tr.clips){
  const range=looping?nativeLoopRange(c,t,loopStart,loopEnd):null;
  const voice=prepareVoice(tr,c,t,0,looping?loopEnd:Infinity,range,tuneSeeds.length>0);
  if(voice){voices.push(voice);if(range)nativeClips.add(clipId(c));}
 }}catch(error){for(const voice of voices)try{voice.cancel?.();}catch{}throw error;}
 offset=t;
 return {t,voices,nativeClips,looping,readyForPunch:!looping&&!recording&&!recStarting&&quickPrintReady.has(audio)&&playableQuickInputs()};
}
function cancelPreparedVoices(prepared){for(const start of prepared.voices)start.cancel?.();}
function waitTuneFrames(promise,ms,label){let timer;return Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error(label)),ms))]).finally(()=>clearTimeout(timer));}
function commitPreparedEngine(prepared,onSchedule,sourceFrame,seeded=false){
 const {t,voices,nativeClips,looping,readyForPunch}=prepared,rate=audio.sampleRate,block=audio.renderQuantumSize||128,sourceWhen=sourceFrame/rate,now=audio.currentTime;
 if(seeded){
  // Keep Master muted until every voice is queued with at least one block
  // of source-clock headroom. If scheduling ran late, discard and retry.
  for(const start of voices)start(sourceWhen);
  if(sourceFrame-Math.ceil(audio.currentTime*rate)<block){stopSources();return false;}
 }
 playbackAlignment=mixerAlignmentSeconds();
 playbackAlignmentKey=router?.alignment?.().key??'';
 // Disk clips can enter the mixer early; audible cues, the playhead and
 // recording still follow the common arrival time at Master.
 const outputFrame=sourceFrame+(router?.latencySamples?.()??Math.round(playbackAlignment*rate));
 const when=outputFrame/rate;origin=when-t;
 quickPassBlocked='';
 if(readyForPunch)startQuickPass(when,origin);
 onSchedule?.(when,origin);
 // Open in the interval immediately before the intended aligned sample.
 // An event at sourceWhen+latency can round infinitesimally beyond that
 // sample, delaying the first audible frame; the interior quarter-sample
 // time avoids ambiguity without opening on the previous sample.
 master.gain.cancelScheduledValues(now);master.gain.setValueAtTime(0,now);master.gain.setValueAtTime(1,(outputFrame-.25)/rate);
 if(!seeded)for(const start of voices)start(sourceWhen);
 if(looping){
  const span=loopEnd-loopStart;
  let loopVoiceCount=0;
  for(const tr of tracks)for(const c of tr.clips)
   if(!c.buffer.midiNotesOnly&&c.at<loopEnd&&c.at+clipTime(c)>loopStart&&!nativeClips.has(clipId(c)))loopVoiceCount++;
  // Keep at most ~128 additional source starts queued across a busy loop.
  // A longer audio-clock horizon survives visual/background scheduling stalls
  // while retaining the existing baseline for unusually dense short loops.
  const lookAhead=Math.max(.28,Math.min(.95,128*span/Math.max(1,loopVoiceCount)));
  loopPlayback={start:loopStart,end:loopEnd,span,lookAhead,next:sourceWhen+loopEnd-t,nativeClips,scheduledCount:loopVoiceCount};
 }
 playedAudioContexts.add(audio);playbackClockHealth=null;running=true;if(!recording&&!recStarting&&!looping)restartMicLeadIn();maintainLoopPlayback();tickMetro();buttons();paintTransport();return true;}
async function engineSeeded(t,onSchedule,tuneSeeds){
 const ticket=playGeneration,ctx=audio,rate=ctx.sampleRate,block=ctx.renderQuantumSize||128;
 const liveState=()=>ticket===playGeneration&&audio===ctx&&!running&&!recording&&!saving&&!recStarting&&!micActive()&&!playableQuickInputs()&&!(loopEnabled&&validLoop());
 if(!liveState())return false;offset=t;
 const current=()=>liveState()&&offset===t;
 const revisionCurrent=()=>{const latest=directTuneTargets(routingData(),rate,t);return latest.length===tuneSeeds.length&&latest.every((row,i)=>row.key===tuneSeeds[i].key&&row.id===tuneSeeds[i].id&&row.slot===tuneSeeds[i].slot&&row.type===tuneSeeds[i].type);};
 let lastError=null;
 for(let attempt=0;attempt<3;attempt++){
  if(!current()||!revisionCurrent())return false;
  // The fresh nodes must actually run before an integer restore is armed.
  let prepared=null,committed=false,started=false;
  try{
   prepared=prepareEngine(t,tuneSeeds);const parts=tuneSeeds.map(row=>({row,part:router?.insertEffect?.(row.id,row.slot,row.type??'dubpitch')}));
   if(parts.some(({part})=>!part?.restorePitchFrame||!part?.seedReadyFrame||!part?.armedPitchFrame))throw Error('Tune seek target changed. Press Play again.');
   const readiness=await waitTuneFrames(Promise.all(parts.map(({part})=>part.seedReadyFrame())),1500,'Tune history processor did not become ready');if(readiness.some(frame=>frame<0))throw Error('Custom DSP history processor failed to initialize');
   if(!current()||!revisionCurrent())return false;
   const margin=Math.max(2*block,Math.ceil(rate*Math.min(.12,.008+prepared.voices.length*.00015)));
   const earliest=Math.ceil(ctx.currentTime*rate)+margin+Math.ceil(rate*.025*(attempt+1));
   const partitioned=tuneSeeds.some(row=>row.type==='multiband');
   if(partitioned&&block!==128)throw Error('Multiband history requires 128-frame render quantum');
   const sourceFrame=partitioned?earliest+(Math.round(t*rate)%128-earliest%128+128)%128:earliest;
   for(const {row,part} of parts)part.restorePitchFrame(sourceFrame+(row.inputSamples??0));
   const acks=await waitTuneFrames(Promise.all(parts.map(({part})=>part.armedPitchFrame())),1500,'Tune history arm was not acknowledged');
   if(!current()||!revisionCurrent())return false;
   if(acks.some((ack,i)=>ack.at!==sourceFrame+(parts[i].row.inputSamples??0)||ack.seenAt>=ack.at)||sourceFrame-Math.ceil(ctx.currentTime*rate)<margin)continue;
   for(const {row,part} of parts){const wanted=sourceFrame+(row.inputSamples??0);void part.restoredPitchFrame().then(got=>{if(got!==wanted&&ticket===playGeneration&&audio===ctx&&running&&router?.insertEffect?.(row.id,row.slot,row.type??'dubpitch')===part){stop();status('Playback interrupted. Tap Play to retry.');}});}
   started=true;
   if(commitPreparedEngine(prepared,onSchedule,sourceFrame,true)){committed=true;return true;}
   // Sources were queued too close to their deadline; they remained muted
   // and were stopped by commitPreparedEngine. Rebuild fresh seeds/voices.
  }catch(error){
   lastError=error;
   // Only this generation owns the Master and transport. A late exception
   // can occur after commit set running=true but before its final return.
   if(started&&ticket===playGeneration&&audio===ctx){
    const partiallyCommitted=running;
    running=false;offset=t;playbackClockHealth=null;ringingTail=false;tailUntil=0;
    try{stopSources();}catch{}
    try{master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setValueAtTime(0,ctx.currentTime);}catch{}
    if(partiallyCommitted){try{buttons();paintTransport();}catch{}throw error;}
   }
   if(!current())return false;
  }finally{if(!committed&&prepared)for(const voice of prepared.voices)try{voice.cancel?.();}catch{}}
 }
 throw Error(lastError?.message??'Tune history could not find a safe playback deadline. Press Play again.');
}
function engine(t,onSchedule=null,tuneSeeds=[]){
 if(tuneSeeds.length)return engineSeeded(t,onSchedule,tuneSeeds);
 const ordinaryTransport=!recording&&!saving&&!recStarting&&!midiCapture&&!micActive()&&!playableQuickInputs()&&!onSchedule;
 let prepared=null;
 try{
  prepared=prepareEngine(t);const now=audio.currentTime,block=audio.renderQuantumSize||128,rate=audio.sampleRate;
  const sourceFrame=Math.ceil((now+Math.max(onSchedule||prepared.readyForPunch ? .08 : .008,2*block/rate))*rate-1e-7);
  return commitPreparedEngine(prepared,onSchedule,sourceFrame);
 }catch(error){
  // Rebuilding may already have retired every source. Do not leave the
  // playhead falsely running on silence. No automatic resume or user mute changes.
  if(ordinaryTransport&&!recording&&!saving&&!recStarting&&!midiCapture&&!micActive()){
   try{stop();}catch{}finally{
    running=false;offset=t;playbackClockHealth=null;
    try{stopSources();}catch{}
    if(prepared)for(const voice of prepared.voices)try{voice.cancel?.();}catch{}
    try{if(master&&audio){master.gain.cancelScheduledValues(audio.currentTime);master.gain.setValueAtTime(0,audio.currentTime);}}catch{}
    try{buttons();paintTransport();}catch{}
    try{status('Playback interrupted. Tap Play to retry. '+String(error?.message??error));}catch{}
   }
  }
  throw error;
 }
}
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
function choose(t){timelineTrackSelection=null;if(active!==t.id)setSelection([]);active=t.id;stripOverride=null;draw()}
let homeViewPending=false,specCue=false,timelineEnded=false;
let tuneSeekPending=null;
async function resumeDirectTuneSeek(prior,rate,ticket,ctx){
 try{
  const seeds=await prepareDirectTuneSeek(routingData(),rate,prior);
  if(ticket!==playGeneration||audio!==ctx||running||recording||saving||recStarting||offset!==prior)return;
  const latest=directTuneTargets(routingData(),rate,prior);
  if(latest.length!==seeds.length||latest.some((row,i)=>row.key!==seeds[i].key||row.id!==seeds[i].id||row.slot!==seeds[i].slot||row.type!==seeds[i].type))throw Error('Playback settings changed. Tap Play to retry.');
  if(!await engine(prior,null,seeds)||ticket!==playGeneration||audio!==ctx||!running)return;status(complexTuneHistoryCount(routingData(),rate,prior)?'Playing · some effects restarted at this position.':'Now playing');paintTransport();paint();
 }catch(e){if(ticket===playGeneration)status('Playback could not start. Tap Play to retry.');}
 finally{if(tuneSeekPending===ticket)tuneSeekPending=null;if(playStartPending===ticket){playStartPending=null;syncPlayButton();renderStatus();}}
}
function loc(t,fromSpec=false){
 // On ordinary running transport, silence the old timeline before graph
 // history eligibility/signature work and before retiring scheduled sources.
 // A superseding pending seek is already held muted. Do not interrupt mic,
 // capture, looping or scrub-grain monitoring.
 const pending=tuneSeekPending!==null&&tuneSeekPending===playGeneration&&playStartPending===tuneSeekPending;
 const earlyMute=running&&audio&&master&&!recording&&!recStarting&&!saving&&!midiCapture&&!micActive()&&!playableQuickInputs()&&!(loopEnabled&&validLoop())&&!arrowScrub;
 let seekAt=t;
 try{
 if(earlyMute){const now=audio.currentTime;master.gain.cancelScheduledValues(now);master.gain.setValueAtTime(0,now);}
 releaseShiftEdit();timelineEnded=false;viewerEpoch++;homeViewPending=false;specCue=fromSpec;offset=limit(t,0,end());seekAt=offset;specSeekAt=offset;specWheelUntil=0;
 if(running||pending){
  // Only normal playback; never intervene in recording, punch, loop or scrub-grain transport.
  const eligible=audio&&!recording&&!recStarting&&!saving&&!midiCapture&&!micActive()&&!playableQuickInputs()&&!(loopEnabled&&validLoop())&&!arrowScrub;
  const q=eligible?Math.round(offset*audio.sampleRate)/audio.sampleRate:offset;
  if(eligible&&q>0&&directTuneTargets(routingData(),audio.sampleRate,q).length){
   const ticket=++playGeneration;tuneSeekPending=playStartPending=ticket;
   // Do not let the old timeline continue behind the requested new cursor.
   endQuickPass();running=false;playbackClockHealth=null;ringingTail=false;tailUntil=0;stopSources();
   if(!earlyMute&&!pending){master.gain.cancelScheduledValues(audio.currentTime);master.gain.setValueAtTime(0,audio.currentTime);}
   offset=q;seekAt=q;specSeekAt=q;buttons();status('Starting playback…');
   void resumeDirectTuneSeek(q,audio.sampleRate,ticket,audio);
  }else{
   if(pending){playGeneration++;tuneSeekPending=null;playStartPending=null;}
   engine(offset);if(audio&&complexTuneHistoryCount(routingData(),audio.sampleRate,offset))status('Playing · some effects restarted at this position.');paintTransport();
  }
 }
 paint(); }catch(error){
  // A fault before engine() may occur after the early output mute. Stop
  // ordinary playback rather than leave a moving playhead with no sources.
  // engine() already handles its own interruption; do not stop twice.
  if((earlyMute||pending)&&(running||tuneSeekPending!==null||playStartPending!==null)&&!recording&&!recStarting&&!saving&&!midiCapture&&!micActive()&&!playableQuickInputs()){
   try{stop();}catch{}finally{
    running=false;offset=seekAt;playbackClockHealth=null;tuneSeekPending=playStartPending=null;
    try{stopSources();}catch{}
    try{if(master&&audio){master.gain.cancelScheduledValues(audio.currentTime);master.gain.setTargetAtTime(0,audio.currentTime,.003);}}catch{}
    try{buttons();paintTransport();}catch{}
    try{status('Playback interrupted. Tap Play to retry. '+String(error?.message??error));}catch{}
   }
  }
  throw error;
 }
}
function stop(){finishMidiCapture();if(arrowScrub){closeScrubGrains(arrowScrub);clearTimeout(arrowScrub.timer);cancelAnimationFrame(arrowScrub.frame);arrowScrub=null;}endQuickPass();endSweep();stopCompareAudition();timelineEnded=false;playGeneration++;playStartPending=null;playAfterImport=false;homeViewPending=false;recWanted++;recStarting=false;if(!recording){cancelMicArmRequest();discardMicLeadIn();}if(running){offset=audiblePosition();if(shiftEditAnchor!==null)editCursor=offset;}running=false;playbackClockHealth=null;metroPractice=null;ringingTail=false;quietVisualUntil=performance.now()+420;tailUntil=0;stopSources();if(master&&audio){master.gain.cancelScheduledValues(audio.currentTime);master.gain.setTargetAtTime(0,audio.currentTime,.003);}if(recording&&!saving){recording.finishedAt=Date.now();saving=true;if(recording.batch)stopMultitrack(recording);else stopSingleCapture(recording);status('Finishing local recording…')}else if(pendingBeat&&!recording)applyBeatResult(pendingBeat);prewarmStoppedEffects();buttons();paint();if(trackoutAnalysisPending&&!recording)setTimeout(()=>{if(trackoutAnalysisPending&&!running)void analyzeTrackouts();},600)}
function paintEditCursor(){
 const sc=$('scroll');sc.style.setProperty('--edit-cursor-x',(editCursor??0)*transportScale+'px');clipPlayhead(sc);
}
function setEditCursor(at,announce=true,snapToGrid=true){
 releaseShiftEdit();
 editCursor=limit(snapToGrid?quantize(at):at,0,end());paintEditCursor();
 if(announce)status('Edit cursor at '+clockTime(editCursor,3));
 return editCursor;
}
function appendTimelineHeads(container){
 const h=E('div','head');h.setAttribute('aria-hidden','true');container.append(h);appendEditMarker(container);
}
function appendEditMarker(container){
 const marker=E('div','edit-cursor');marker.setAttribute('aria-hidden','true');container.append(marker);
}
function revealEditCursorIfNeeded(at){
 const sc=$('scroll'),x=at*transportScale;
 if(x<sc.scrollLeft||x>=sc.scrollLeft+sc.clientWidth-transportTrackWidth)revealScrubTime(at);
}
function stepEditCursor(direction){
 const current=indexAt(editCursor??audiblePosition());
 const next=direction>0?Math.floor(current+1e-7)+1:Math.ceil(current-1e-7)-1;
 revealEditCursorIfNeeded(setEditCursor(beatAt(next)));
}
let clipEdgeSelection=null;
function selectNextWholeClip(direction){
 const previous=clipEdgeSelection;
 const selected=previous?.tracks.filter(t=>tracks.includes(t))??tracks.filter(t=>stripIsSelected(t.id));
 if(!selected.length){status('Select an audio track to select clips.');return;}
 const entries=selected.flatMap(t=>t.clips.map(c=>({t,c}))).sort((a,b)=>a.c.at-b.c.at);
 const run=previous??{tracks:selected,anchor:editCursor??audiblePosition(),direction,clips:[]};
 const last=run.clips.at(-1);
 if(last&&direction!==run.direction){
  run.clips.pop();
 }else{
  let next;
  if(last){
   const i=entries.findIndex(({c})=>c===last);
   if(i>=0)next=entries[i+direction]?.c;
  }else{
   run.direction=direction;
   const epsilon=1e-7,ordered=direction>0?entries:[...entries].reverse();
   next=ordered.find(({c})=>direction>0?c.at+clipTime(c)>run.anchor+epsilon:c.at<run.anchor-epsilon)?.c;
  }
  if(!next){status('No '+(direction<0?'earlier':'later')+' clip.');return;}
  run.clips.push(next);
 }
 const edge=run.clips.at(-1),to=edge?(run.direction>0?edge.at+clipTime(edge):edge.at):run.anchor;
 revealEditCursorIfNeeded(setEditCursor(to,false,false));
 timelineTrackSelection=null;if(!selected.some(t=>t.id===active))active=selected[0].id;
 stripOverride=null;setSelection(run.clips.map(clipId));clipEdgeSelection=run;paintSelection();
 const n=run.clips.length;status(n?n+' '+(n===1?'clip':'clips')+' selected':'Clip selection cleared');
}
function jumpToClipEdge(direction,extend=false){
 if(extend){selectNextWholeClip(direction);return;}
 const selected=tracks.filter(t=>stripIsSelected(t.id));
 if(selected.length!==1){status('Select one track to use clip edges.');return;}
 const from=editCursor??audiblePosition();
 let next=direction<0?-Infinity:Infinity;
 const consider=edge=>{
  if(direction<0&&edge<from-1e-7)next=Math.max(next,edge);
  if(direction>0&&edge>from+1e-7)next=Math.min(next,edge);
 };
 for(const c of selected[0].clips){consider(c.at);consider(c.at+clipTime(c));}
 if(!Number.isFinite(next)){status('No '+(direction<0?'earlier':'later')+' clip edge.');return;}
 revealEditCursorIfNeeded(setEditCursor(next,false,false));
 status('Clip edge · edit cursor at '+clockTime(next,3));
}
function alignEditAndPlay(at){
 const here=setEditCursor(at,false);stopTouchCoast();loc(here);scheduleLocalRecovery();
 status('Edit and playhead aligned at '+clockTime(here,3));return here;
}
function selectLaneTime(track,at,align=false){
 timelineTrackSelection=null;active=track;stripOverride=null;setSelection([]);draw();
 if(align)alignEditAndPlay(at);else setEditCursor(at);
}
function selectReturnLaneTime(lane,at,align=false){
 const row=lane.closest('.row[data-timeline-strip]'),id=row?.dataset.timelineStrip;
 const channel=id==='main'?mainStrip:auxes.find(a=>String(a.id)===id);
 if(!channel)return;
 chooseRoutingStrip(channel);
 if(align)alignEditAndPlay(at);else setEditCursor(at);
 row.firstElementChild?.focus({preventScroll:true});
}
function control(name,label,fn){const b=E('button');b.textContent=name;b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;return b}
function syncPlayButton(captureOn=(!!recording?.confirmed||!!midiCapture)&&!saving){
 const play=$('play'),active=running||captureOn,pending=!active&&(playStartPending!==null||playAfterImport);
 play.disabled=saving||recStarting;play.dataset.running=String(active);play.dataset.pending=String(pending);
 play.setAttribute('aria-busy',String(pending));play.setAttribute('aria-label',active?'Pause':pending?'Cancel pending playback':'Play');
 play.title=captureOn?'Pause here and finish recording (Space)':running?(quickPass?'Pause (Space) · armed inputs buffered for Quick Punch':'Pause (Space)'):pending?'Cancel pending playback (Space)':'Play (Space)';
}
function buttons(){
 syncLoopControls();wakeSessionClock();
 const captureOn=(!!recording?.confirmed||!!midiCapture)&&!saving;
 $('rec').disabled=saving||recStarting;$('rec').setAttribute('aria-pressed',String(captureOn));$('rec').setAttribute('aria-label',recording||midiCapture?'Stop recording':'Record');
 syncPlayButton(captureOn);
 $('recordState').hidden=!captureOn;document.querySelector('.glass-transport').classList.toggle('has-recording',captureOn);
 for(const strip of document.querySelectorAll('[data-track-strip]'))strip.classList.toggle('is-recording',captureOn&&Boolean(recordLane(Number(strip.dataset.trackStrip))));
 $('home').disabled=!!recording;$('import').disabled=$('importBtn').disabled=!!recording||saving||importing;$('export').disabled=!editOK();
 $('analyzeBtn').disabled=beatBusy;$('reviewGrid').disabled=!!recording;$('applyGrid').disabled=!!recording;$('beatFollow').setAttribute('aria-pressed',String(followBeat));$('beatFollow').textContent=gridPinned?'Unpin grid':followBeat?'Follow beat':'Fixed grid';syncEdit();
}

function reorderTrack(t,idx,focus){
 if(!editOK())return;
 const rows=orderedTimelineRows(),from=rows.indexOf(t);
 if(from<0||idx<0||idx>=rows.length||idx===from)return;
 const group=timelineTrackSelection?.has(String(t.id))?rows.filter(row=>timelineTrackSelection.has(String(row.id))):[t];
 const rest=rows.filter(row=>!group.includes(row)),slot=idx>from?idx+1:idx;
 const insert=rows.slice(0,slot).filter(row=>!group.includes(row)).length;
 const next=[...rest.slice(0,insert),...group,...rest.slice(insert)];
 if(next.every((row,i)=>row===rows[i]))return;
 pushEditHistory({trackOrder:orderedDisplayRows().map(row=>String(row.id))});
 const sc=$('scroll'),scrollLeft=sc.scrollLeft,scrollTop=sc.scrollTop,windowX=window.scrollX,windowY=window.scrollY;
 applyTimelineRowOrder(next.map(row=>String(row.id)));
 draw();
 sc.scrollLeft=scrollLeft;sc.scrollTop=scrollTop;window.scrollTo(windowX,windowY);
 if(focus){
  const head=Array.from($('tracks').children).find(r=>r.dataset.timelineStrip===String(t.id))?.firstElementChild;
  head?.focus({preventScroll:true});if(head)revealTimelineRow(head.parentElement,false);
 }
 status(group.length>1?group.length+' tracks moved together':t.name+' moved to row '+(next.indexOf(t)+1)+'.');
}
let trackHeaderDrag=null;
function wireTrackReorder(left,row,t){
 const action='.clip,button,input,select,textarea,a,[role=slider],[contenteditable]';
 const sc=$('scroll');
 function begin(e,fromLane=false){
  if(trackHeaderDrag||!e.isPrimary||e.button!==0||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey||!editOK()||pageZoomed()||(!fromLane&&e.target.closest(action))||orderedTimelineRows().length<2)return;
  const touch=isDirectTimelinePointer(e),pan=touch&&!fromLane?beginTouchPan(e):null,startLeft=sc.scrollLeft,startTop=sc.scrollTop;
  let started=false,marked=null,lift=null,targetIndex=-1,x=e.clientX,y=e.clientY,frame=0,lastScroll=0,armed=!touch,panning=false,holdTimer=0;
  if(touch)holdTimer=setTimeout(()=>{armed=true;row.setAttribute('data-touch-reorder-ready','');},e.pointerType==='pen'?PEN_EDIT_HOLD_MS:TOUCH_ROW_HOLD_MS);
  const initial=row.getBoundingClientRect(),grabOffset=e.clientY-initial.top;
  function liftRow(){
   const box=sc.getBoundingClientRect(),header=left.getBoundingClientRect(),lane=row.children[1],laneBox=lane.getBoundingClientRect();
   lift=E('div','track-row-lift');lift.style.setProperty('--row-height',initial.height+'px');lift.setAttribute('aria-hidden','true');lift.inert=true;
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
  const from=orderedTimelineRows().indexOf(t);
  function mark(){
   marked?.removeAttribute('data-track-drop');marked=null;targetIndex=-1;
   const bounds=sc.getBoundingClientRect(),top=Math.max(bounds.top,sc.querySelector('.ruler').getBoundingClientRect().bottom);
   if(x<bounds.left||x>bounds.right||y<top-4||y>bounds.bottom+8)return;
   const {rows,row,index}=timelineRowAt(y),n=rows.length;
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
     timelinePanTo(sc,startLeft+e.clientX-x,startTop+e.clientY-y);sampleTouchPan(pan,v);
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
    suppressTimelineTapUntil=performance.now()+400;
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
let markerOverlayItems=[],markerOverlayRev=0,markerSpecCache='',markerSpecNodes=new Map(),markerOverlayLength=-1,markerGuideScale=0,markerGuideGutter=0;
function paintMarkerOverlays(){
 const total=Math.ceil(end()*transportScale)/transportScale,stops=[],visibleItems=showSessionMarkers?timelineMarkers:noMarkerOverlays;
 if(markerOverlayItems===visibleItems&&markerOverlayLength===total&&markerGuideScale===transportScale&&markerGuideGutter===transportTrackWidth)return;
 markerOverlayItems=visibleItems;markerOverlayLength=total;markerGuideScale=transportScale;markerGuideGutter=transportTrackWidth;
 if(total>0&&markerOverlayItems.length){
  const stop=t=>(100*Math.min(total,Math.max(0,t))/total).toFixed(6)+'%';
  stops.push('transparent 0% '+stop(markerOverlayItems[0].at));
  markerOverlayItems.forEach((m,i)=>{const to=markerOverlayItems[i+1]?.at??total;if(to>m.at&&m.at<total)stops.push(m.color+'22 '+stop(m.at)+' '+stop(to));});
 }
 const root=$('tracks');
 if(stops.length>1)root.style.setProperty('--marker-zones','linear-gradient(to right,'+stops.join(',')+')');else root.style.removeProperty('--marker-zones');
 const w=Math.ceil(total*transportScale),guides=[];let last=-1;
 for(const marker of visibleItems){
  const x=Math.round(marker.at*transportScale);
  if(x<=last||x>=w)continue;
  guides.push('transparent '+x+'px',marker.color+'b0 '+x+'px '+(x+1)+'px','transparent '+(x+1)+'px');last=x;
 }
 root.style.setProperty('--marker-guide-gutter',transportTrackWidth+'px');
 root.style.setProperty('--marker-guide-width',w+'px');
 if(guides.length)root.style.setProperty('--marker-guides','linear-gradient(to right,transparent 0px,'+guides.join(',')+',transparent 100%)');
 else root.style.removeProperty('--marker-guides');
 markerOverlayRev++;
 paintMarkerSpectrum(masterSpecSeek.hidden?null:{start:Number(masterSpecCanvas.dataset.timelineOffset)||0,span:Number(masterSpecCanvas.dataset.windowSpan)||0});
}
function paintMarkerSpectrum(view){
 const key=view&&view.span>0?[markerOverlayRev,view.start,view.span].join(':'):'';
 if(key===markerSpecCache)return;markerSpecCache=key;
 let host=masterSpecSeek.querySelector('.marker-spectrum');
 if(!host){if(!key||!markerOverlayItems.length)return;host=E('div','marker-spectrum');host.setAttribute('aria-hidden','true');masterSpecSeek.prepend(host);}
 const next=new Map();
 if(key)for(const m of markerOverlayItems){
  const p=(m.at-view.start)/view.span;if(p<0||p>1)continue;
  let line=markerSpecNodes.get(m.id);
  if(!line){line=E('i','marker-spectrum-line');host.append(line);}
  line.style.left=(p*100)+'%';line.style.setProperty('--marker-ink',m.color);
  next.set(m.id,line);
 }
 for(const [id,line] of markerSpecNodes)if(!next.has(id))line.remove();
 markerSpecNodes=next;
}
function markerSnapshot(){return {markers:timelineMarkers.map(m=>({...m}))};}
function refreshSessionMarkers(){
 const ticks=$('ticks');
 if(ticks.clientWidth+1<Math.ceil(end()*transportScale))relayoutTimelineZoom();
 else paintSessionMarkerFlags();
 syncEdit();scheduleLocalRecovery();
}
function addSessionMarker(){
 if(!editOK()||timelineMarkers.length>=MARKER_LIMIT)return;
 if(editCursor===null){status('Tap a timeline lane to place the edit cursor first.');return;}
 const at=markerTime(editCursor);
 const id=++markerSerial,choice=chooseMarkerColor(markerColorSerial,timelineMarkers,at);markerColorSerial=choice.sequence;
 const m={id,at,name:'Marker '+id,color:choice.color};
 pushEditHistory(markerSnapshot());timelineMarkers=normalizeSessionMarkers([...timelineMarkers,m]);
 refreshSessionMarkers();status(m.name+' added at '+clockTime(m.at));
}
function updateSessionMarker(id,change){
 if(!editOK()||!timelineMarkers.some(m=>m.id===id))return;
 pushEditHistory(markerSnapshot());
 timelineMarkers=normalizeSessionMarkers(change?timelineMarkers.map(m=>m.id===id?{...m,...change}:m):timelineMarkers.filter(m=>m.id!==id));
 refreshSessionMarkers();
}
function jumpToSessionMarker(m){
 if(!editOK())return;
 stopTouchCoast();
 loc(m.at,true);
 revealScrubTime(m.at);
}
let transientTabTicket=0;
function tabToNextTransient(back=false){
 if(!editOK()||stripOverride||recording||recStarting)return false;
 const track=tracks.find(t=>t.id===active&&t.format!=='midi');
 const clips=track?.clips.filter(c=>!c.midi&&typeof c.buffer?.getChannelData==='function');
 if(!clips?.length)return false;
 const ticket=++transientTabTicket,origin=editCursor,from=origin??audiblePosition(),focus=document.activeElement;
 const parts=clips.filter(c=>back?c.at<from:c.at+clipTime(c)>from).map(c=>({clip:c,buffer:c.buffer,at:c.at,offset:sourceTime(c),length:clipTime(c)}));
 Promise.all(parts.map(p=>sourceTransients(p.buffer))).then(points=>{
  if(ticket!==transientTabTicket||document.activeElement!==focus||active!==track.id||stripOverride||editCursor!==origin||!editOK()||
     recording||recStarting||!viewerDock.hidden||activeCommand||fly||document.querySelector('dialog[open]'))return;
  let next=back?-Infinity:Infinity;
  for(let i=0;i<parts.length;i++){
   const {clip,buffer,at,offset,length}=parts[i];
   if(!track.clips.includes(clip)||clip.buffer!==buffer||clip.at!==at||sourceTime(clip)!==offset||clipTime(clip)!==length)return;
   next=back?Math.max(next,previousClipTransient(points[i],at,offset,length,from)):Math.min(next,nextClipTransient(points[i],at,offset,length,from));
  }
  if(!Number.isFinite(next)){status(back?'No earlier transient on this track.':'No later transient on this track.');return;}
  revealEditCursorIfNeeded(setEditCursor(next,false,false));status((back?'Previous':'Next')+' transient at '+clockTime(next,3));
 });
 return true;
}
function stepSessionMarker(back){
 if(!editOK()||!timelineMarkers.length)return false;
 const t=position(),epsilon=.025;
 const next=back?timelineMarkers.findLast(m=>m.at<t-epsilon):timelineMarkers.find(m=>m.at>t+epsilon);
 if(!next)return false;
 jumpToSessionMarker(next);
 $('ticks').querySelector('[data-marker="'+next.id+'"]')?.focus({preventScroll:true});
 return true;
}
function openSessionMarker(m){
 if(!editOK())return;
 editingMarker=m.id;$('markerName').value=m.name;$('markerColor').value=m.color;
 $('markerWhen').textContent=clockTime(m.at,2);
 $('markerEditor').style.setProperty('--marker-editor-accent',markerColor(m.color));
 const d=$('markerEditor');if(!d.open)d.showModal();$('markerName').focus();$('markerName').select();
}
let lastMarkerTap=null,markerBandState=null;
function paintSessionMarkerFlags(){
 const ticks=$('ticks'),existing=ticks.querySelector('.session-marker-band'),rowEnd=end(),visibleItems=showSessionMarkers?timelineMarkers:noMarkerOverlays;
 if(existing&&markerBandState?.items===visibleItems&&markerBandState.scale===transportScale&&markerBandState.end===rowEnd)return;
 existing?.remove();
 markerBandState={items:visibleItems,scale:transportScale,end:rowEnd};
 ticks.classList.toggle('has-session-markers',!!visibleItems.length);paintMarkerOverlays();
 if(!visibleItems.length)return;
 const band=E('div','session-marker-band');band.setAttribute('role','group');band.setAttribute('aria-label','Timeline markers');
 for(const [index,m] of timelineMarkers.entries()){
  const flag=control(m.name,'Go to '+m.name+' at '+clockTime(m.at)+'. Double-tap to rename.',e=>{
   if(suppress||e.detail>0&&(timelineTouchPair||performance.now()<suppressTimelineTapUntil))return;
   const now=performance.now(),prev=lastMarkerTap;
   if(e.detail>0&&prev?.id===m.id&&now-prev.when<=420&&Math.hypot(e.clientX-prev.x,e.clientY-prev.y)<=24){
    lastMarkerTap=null;openSessionMarker(m);return;
   }
   lastMarkerTap=e.detail>0?{id:m.id,when:now,x:e.clientX,y:e.clientY}:null;
   jumpToSessionMarker(m);
  });
  flag.type='button';flag.className='session-marker timeline-section';flag.dataset.marker=String(m.id);
  const next=timelineMarkers[index+1]?.at??rowEnd;
  flag.style.left=m.at*transportScale+'px';flag.style.width=Math.max(2,(next-m.at)*transportScale)+'px';
  flag.style.setProperty('--marker-accent',m.color);
  const components=m.color.slice(1).match(/../g)?.map(v=>parseInt(v,16)/255)??[];
  const lum=components.reduce((n,v,i)=>n+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),0);
  flag.style.setProperty('--marker-label-ink',lum>.179?'#080b10':'#fff');
  flag.title=m.name+' · '+clockTime(m.at)+' · click to jump, double-click to rename, drag to move';
  let start=null,timer=0,suppress=false;
  flag.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();clearTimeout(timer);suppress=true;openSessionMarker(m);});
  flag.addEventListener('keydown',e=>{if(e.key==='F2'||e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();openSessionMarker(m);}});
  flag.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||!editOK())return;
   const sc=$('scroll'),touch=e.pointerType==='touch';
   suppress=false;start={id:e.pointerId,x:e.clientX,y:e.clientY,scroll:sc.scrollLeft,top:sc.scrollTop,at:m.at,moved:false,menu:false,touch,began:performance.now(),panning:false,pan:touch?beginTouchPan(e):null};
   flag.setPointerCapture(e.pointerId);
   if(e.pointerType!=='mouse')timer=setTimeout(()=>{if(start&&!start.moved){start.menu=true;suppress=true;openSessionMarker(m);}},450);
  });
  flag.addEventListener('pointermove',e=>{
   if(start?.id!==e.pointerId||start.menu||timelineTouchPair)return;
   const dx=e.clientX-start.x,dy=e.clientY-start.y;
   if(!start.moved&&!start.panning&&Math.hypot(dx,dy)<5){sampleTouchPan(start.pan,e);return;}
   clearTimeout(timer);suppress=true;
   if(start.panning||(start.touch&&!start.moved&&performance.now()-start.began<FINGER_MARQUEE_HOLD_MS)){
    start.panning=true;suppressTimelineTapUntil=performance.now()+350;
    timelinePanTo($('scroll'),start.scroll-dx,start.top-dy);sampleTouchPan(start.pan,e);
    if(e.cancelable)e.preventDefault();
    return;
   }
   start.moved=true;
   start.at=markerTime(quantize(m.at+(e.clientX-start.x+$('scroll').scrollLeft-start.scroll)/transportScale));
   flag.style.left=start.at*transportScale+'px';flag.style.width=Math.max(2,(next-start.at)*transportScale)+'px';
  });
  const finish=(e,commit)=>{
   if(start?.id!==e.pointerId)return;
   const move=start;start=null;clearTimeout(timer);
   if(move.panning){if(commit&&!timelineTouchPair)coastTouchPan(move.pan,e);return;}
   if(move.moved){
    if(commit&&move.at!==m.at){updateSessionMarker(m.id,{at:move.at});status(m.name+' moved to '+clockTime(move.at));}
    else{flag.style.left=m.at*transportScale+'px';flag.style.width=Math.max(2,(next-m.at)*transportScale)+'px';}
   }
  };
  flag.addEventListener('pointerup',e=>finish(e,true));flag.addEventListener('pointercancel',e=>finish(e,false));
  flag.addEventListener('lostpointercapture',e=>finish(e,false));
  band.append(flag);
 }
 ticks.append(band);
}
$('markerForm').onsubmit=e=>{
 e.preventDefault();const id=editingMarker;
 if(id!==null)updateSessionMarker(id,{name:markerName($('markerName').value,'Marker '+id),color:markerColor($('markerColor').value)});
 $('markerEditor').close();
};
$('markerDelete').onclick=()=>{if(editingMarker!==null)updateSessionMarker(editingMarker,null);$('markerEditor').close();};
$('markerColor').addEventListener('input',e=>$('markerEditor').style.setProperty('--marker-editor-accent',markerColor(e.currentTarget.value)));
$('markerClose').onclick=()=>$('markerEditor').close();
$('markerEditor').addEventListener('close',()=>{editingMarker=null;});
function paintZoomRuler(w,grid,tracing){
 const ticks=$('ticks');ticks.style.cssText='width:'+w+'px;position:relative';ticks.replaceChildren();
 ticks.dataset.barOneSeconds=String(beatAt(0));ticks.setAttribute('aria-label',rulerMode==='time'?(CLOCK_FORMATS[timelineClockFormat]?'Timeline ruler in timecode at '+CLOCK_FORMATS[timelineClockFormat]+' frames per second':timelineClockFormat==='seconds'?'Timeline ruler in decimal seconds':'Timeline ruler in minutes and seconds'):'Timeline ruler in bars and beats');ticks.style.borderTop='1px solid var(--border)';
 const marks=E('div');marks.dataset.timelineMarks='';marks.style.cssText='position:absolute;inset:0;pointer-events:none';ticks.append(marks);
 paintVisibleRulerMarks(w,grid,tracing,marks);
 appendTimelineHeads(ticks);paintSessionMarkerFlags();paintBeatTapPreview();paintLoopRange();
}
let rulerMarksWindow=null;
function paintVisibleRulerMarks(w,grid,tracing,marks=$('ticks').querySelector('[data-timeline-marks]')){
 if(!marks)return;
 const [lo,hi]=timelineGridRange(w),ticks=marks;
 rulerMarksWindow={lo,hi};marks.replaceChildren();
 let previousEnd=-Infinity;
 const useMap=tracing&&rulerMode==='bars',first=Math.max(0,Math.ceil(useMap?indexAt(lo)/sig()[0]:(lo-grid.origin)/grid.major));
 for(let i=first;i<first+16000;i++){
  const time=tracing&&rulerMode==='bars'?beatAt(i*sig()[0]):grid.origin+i*grid.major;
  const x=time*transportScale+5;if(x>=w||time>hi)break;
  if(x<0||x<previousEnd)continue;
  const label=rulerMode==='time'?timelineClock(time,grid.places):String(i+1).padStart(3,'0');
  const n=E('span','mark');n.style.left=x+'px';n.textContent=label;ticks.append(n);
  previousEnd=x+label.length*8+7;
 }
}
function relayoutTimelineZoom(transient=false){
 transportScale=px();transportTrackWidth=trackWidth();
 setPlayheadX(transportTime);
 const grid=gridSpec(),w=timelineWidth(transportScale),[lo,hi]=timelineGridRange(w),tracing=mapped()||gridPinned;
 const lines=tracing?linesFor(hi,lo):null,preview=gridPreview?makeCandidateLines(gridPreview.clock,hi,lo):null;
 const step=transportScale,barW=grid.major*step;
 paintZoomRuler(w,grid,tracing);
 function gridPaths(lane,values,alternate){
  const svg=lane.querySelector(alternate?'svg.candidateGrid':'svg.trackedGrid:not(.candidateGrid)');
  if(!svg||!values)return;
  svg.setAttribute('width',w);
  for(const k of ['minor','major'])svg.querySelector('path.'+k)?.setAttribute('d',values[k].map(x=>'M'+x+' 0v200').join(' '));
 }
 for(const lane of $('tracks').querySelectorAll('.lane[data-track]')){
  lane.style.cssText='width:'+w+'px;--beat:'+step*grid.minor+'px;--bar:'+barW+'px;--origin:'+grid.origin*step+'px';
  gridPaths(lane,lines,false);gridPaths(lane,preview,true);
 }
 for(const lane of $('tracks').querySelectorAll('.masterLane,.aux-return-lane'))lane.style.width=w+'px';
 for(const wave of waveItems){
  if(wave.detail)clearWaveDetail(wave);
  const w=Math.max(2,clipTime(wave.c)*step);wave.el.style.left=wave.c.at*step+'px';wave.el.style.width=w+'px';
  // Stretch the already rendered image immediately; refine in chunks later.
  if(!wave.c.midi&&wave.cv.dataset.fullWave)wave.cv.style.width=w+'px';
 }
 paintEditCursor();
 if(!transient){syncEdit();invalidateFullWaves();scheduleLocalRecovery();}
}
function wireTimelineRowSelection(row,head,channel,choose){
 row.dataset.timelineStrip=String(channel.id);
 head.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||!trackSelectionModifier(e)||e.target.closest('button,input,select,textarea,[role=slider],[data-fader-reset]'))return;
  e.preventDefault();e.stopPropagation();toggleTimelineTrack(channel);
 },true);
 const onControl=e=>{
  if(!e.target.closest('button,input,select,[role=slider]'))return;
  if(timelineGroupModifier(e)&&e.target.closest('button[data-mix-action]')||faderResetModifier(e)&&e.target.closest('.track-fader-control,[data-pan-reset]'))return;
  if(e.type==='pointerdown'&&(e.button!==0||!e.isPrimary))return;
  choose();
 };
 head.addEventListener('pointerdown',onControl,true);
 head.addEventListener('click',onControl,true);
}
function timelineReturnPan(channel){
 return rotary(channel,'Pan',-100,100,1,()=>Math.round((channel.pan??0)*100),
  v=>v===0?'C':Math.abs(v)+(v<0?' L':' R'),
  v=>{channel.pan=v/100;router?.setPan(channel.id,channel.pan);queueMasterOverview();},0);
}
let lastRoutingTempo=120;
let lastFxGrid='';
function draw(){
 if(quickPass&&[...quickPass.byTrack].some(([id,source])=>!quickInputMatches(tracks.find(t=>t.id===id),source)))endQuickPass();
 const gridKey=bpm()+':'+$('meter').value;if(gridKey!==lastFxGrid){lastFxGrid=gridKey;if(router)router.rebuild(routingData());extendNaturalTailBound();}
 if(!sweepPanel.hidden)refreshSweepOutputs();
 const tempo=bpm();if(tempo!==lastRoutingTempo){lastRoutingTempo=tempo;if(router)for(const d of routingData())d.fx.forEach((f,i)=>{if(f.type==='dubdelay'&&f.on&&f.params?.division>0)router.setInsertParams(d,i);});}
 transportScale=px();transportTrackWidth=trackWidth();
 const w=timelineWidth(transportScale),[lo,hi]=timelineGridRange(w),grid=gridSpec(),majorWidth=grid.major*transportScale,tracing=mapped()||gridPinned,lines=tracing?linesFor(hi,lo):null,previewLines=gridPreview?makeCandidateLines(gridPreview.clock,hi,lo):null;
 outlines=[];paintZoomRuler(w,grid,tracing);
 for(const item of waveDetails)clearWaveDetail(item);
 const wrap=$('tracks'),priorWaves=new Map(waveItems.map(w=>[clipId(w.c),w]));trackHeaderDrag?.cancel();wrap.replaceChildren();waveItems=[];fullWaveCursor=0;
 for(const t of tracks){
  const row=E('div','row');row.id='track-'+t.id;if(t.format==='midi'){row.dataset.midiTrack='true';if(expandedMidiRows.has(t))row.dataset.midiExpanded='true';}const left=E('div','track'+(active===t.id?' sel':'')), mix=E('div','mix'), name=E('input'), nameLabel=E('span','track-name-label');
  const selectTrack=()=>{
   if(active===t.id&&!stripOverride&&!timelineTrackSelection)return;
   timelineTrackSelection=null;
   if(active!==t.id)setSelection([]);
   active=t.id;stripOverride=null;paintSelection();renderViewerStrip();
  };
  wireTimelineRowSelection(row,left,t,selectTrack);
  left.dataset.trackStrip=t.id;left.tabIndex=0;left.setAttribute('aria-label','Select '+t.name);if(active===t.id)left.setAttribute('aria-current','true');
  left.onclick=e=>{if(performance.now()<suppressTimelineTapUntil)return;if(!trackSelectionModifier(e)&&!e.target.closest('button,input,select,[data-fader-reset]'))selectTrack();};
  left.setAttribute('aria-keyshortcuts','Meta+ArrowUp Meta+ArrowDown '+Array.from({length:9},(_,i)=>'Meta+Alt+'+(i+1)).join(' ')+' F2');
  left.onkeydown=e=>{
   if(e.target!==left)return;
   if(e.key==='F2'){e.preventDefault();renameTrack();return;}
   if(e.key==='Enter'||e.key===' '){e.preventDefault();if(trackSelectionModifier(e))toggleTimelineTrack(t);else selectTrack();}
  };
  wireTrackReorder(left,row,t);
  name.type='text';name.value=t.name;name.hidden=true;name.setAttribute('aria-label','Track name: '+t.name);
  nameLabel.textContent=t.name;
  function renameTrack(){if(!editOK())return;selectTrack();nameLabel.hidden=true;name.hidden=false;name.focus({preventScroll:true});name.select();}
  nameLabel.ondblclick=e=>{e.preventDefault();if(performance.now()<suppressTimelineTapUntil){e.stopPropagation();return;}renameTrack();};
  name.onblur=()=>{
   t.name=name.value.trim()||'Track '+t.id;name.value=t.name;nameLabel.textContent=t.name;
   name.setAttribute('aria-label','Track name: '+t.name);left.setAttribute('aria-label','Select '+t.name);
   name.hidden=true;nameLabel.hidden=false;renderViewerStrip();scheduleLocalRecovery();
  };
  name.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();if(e.key==='Escape')name.value=t.name;name.blur();left.focus();}};
  const m=mixSwitch(t,'mute'),s=mixSwitch(t,'solo');
  const pendingArtistArm=artistPrearm.has(t)&&!micActive();
  const armLabel=pendingArtistArm?'Enable microphone for ':t.arm?'Disarm ':'Arm ';
  const a=control('R',armLabel+t.name,()=>pressTrackArm(t));a.classList.add('record');
  if(t.format!=='midi'){
   const input=printInput(t);a.title=armLabel+t.name+' · '+(input.kind==='route'?input.sources.map(r=>r.name).join(' + '):'Mic');
  }
  for(const [btn,on] of [[m,t.mute],[s,mixValue(t,'solo')],[a,t.arm]])btn.setAttribute('aria-pressed',on);
  const pan=rotary(t,'Pan',-100,100,1,()=>Math.round(t.pan*100),v=>v===0?'C':Math.abs(v)+(v<0?' L':' R'),v=>{t.pan=v/100;if(nodes.has(t.id))router.setPan(t.id,t.pan);queueMasterOverview()},0);
  const vol=verticalFader(t,3.5,()=>Math.max(-60,20*Math.log10(t.gain)),v=>{t.gain=v<=-60?0:10**(v/20);router?.syncTrackGains(routingData());refreshChannelFaders(t.id);queueMasterOverview()},true,()=>0,()=>'CHANNEL '+channelDisplayNumber(t));
  const db=trackDisplay(t,true), strip=E('div','chstrip'), knobs=E('div','knobs');wireMeterFaderReset(db.u,vol);outlines.push([t.id,db]);mix.append(m,s,a);knobs.append(pan);
  strip.append(nameLabel,name,mix);
  if(t.format==='midi'){
   const picker=E('select','midi-instrument-picker');
   picker.setAttribute('aria-label',t.name+' instrument');
   for(const [value,label] of MIDI_INSTRUMENTS){const option=E('option');option.value=value;option.textContent=label;picker.append(option);}
   picker.value=midiInstrument(t.midiInstrument);picker.title='MIDI instrument: '+midiInstrumentName(picker.value);
   picker.disabled=midiVoiceRequests.has(t);
   picker.onchange=()=>{if(!editOK()){picker.value=midiInstrument(t.midiInstrument);return;}void setMidiVoice(t,picker.value);};
   strip.append(picker);

  }
  left.append(strip,knobs,inlineSlots(t),timelineHardwareDeck(t,vol,db.u,left));
  if(t.format==='midi')row.ondblclick=e=>{
   if(e.target.closest('button,input,select,.track-name-label')||!editOK())return;
   if(expandedMidiRows.has(t)){expandedMidiRows.delete(t);delete row.dataset.midiExpanded;}
   else{expandedMidiRows.add(t);row.dataset.midiExpanded='true';}
   queueWaves();
  };
  const lane=E('div','lane'+(tracing?' mapped':''));lane.dataset.track=t.id;lane.style.cssText='width:'+w+'px;--beat:'+px()*grid.minor+'px;--bar:'+majorWidth+'px;--origin:'+grid.origin*px()+'px';lane.onclick=e=>{if(trackSelectionModifier(e)||e.target!==lane||recording||performance.now()<suppressTimelineTapUntil)return;selectLaneTime(t.id,(e.clientX-lane.getBoundingClientRect().left)/px());$('track-'+t.id)?.firstElementChild?.focus({preventScroll:true});};
  if(tracing)appendGrid(lane,w,lines);if(previewLines)appendGrid(lane,w,previewLines,true);
  for(const c of t.clips){const clip=E('div','clip'+(isSelected(clipId(c))?' selected':''));clip.dataset.clipId=clipId(c);clip.title=c.midi?'Drag to snap to the beat · hold Control to move freely':'Gain-responsive waveform with visual headroom · drag to snap to the beat · hold Control to move freely';clip.tabIndex=0;clip.setAttribute('role','button');clip.setAttribute('aria-pressed',String(isSelected(clipId(c))));clip.setAttribute('aria-label',c.midi?'MIDI clip '+c.name+', '+c.midi.events.length+' notes':'Audio clip '+c.name+' · '+(c.buffer.numberOfChannels===1?'Mono':'Stereo, left and right'));if(c.midi)clip.classList.add('midi-clip');const sourceColor=clipPaintColor(c,t),contrast=clipContrastInk(sourceColor),glassAudio=document.documentElement.dataset.finish==='glass',color=glassAudio?'#000000':contrast;if(glassAudio&&contrast==='#ffffff')clip.dataset.waveContrast='light';clip.style.cssText='left:'+c.at*px()+'px;width:'+Math.max(2,clipTime(c)*px())+'px;--clip-dark:'+sourceColor+';--clip-light:'+sourceColor+';--clip-ink:'+contrast;const n=E('span');n.textContent=c.name;const previousWave=priorWaves.get(clipId(c));const cv=previousWave?.c.buffer===c.buffer?previousWave.cv:E('canvas','clipwave');const fallback=previousWave?.c.buffer===c.buffer?previousWave.fallback:null;const wave={el:clip,cv,c,color,preview:null,fallback};waveItems.push(wave);clip.append(n,cv);if(fallback)clip.append(fallback);priorWaves.delete(clipId(c));if(previousWave&&previousWave.cv!==cv){previousWave.cv.width=0;previousWave.cv.height=0;}addClipTrimHandles(clip,c,t,wave);
   function focusClip(redraw){timelineTrackSelection=null;setSelection([clipId(c)]);active=t.id;stripOverride=null;if(redraw)draw();else{paintSelection();renderViewerStrip();}}
   clip.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(e.shiftKey||timelineGroupModifier(e))toggleClipSelection(clipId(c));else focusClip(false);}};
   clip.onpointerdown=e=>{
    if(e.button!==0||!clipDragOK()||timelineTouchPair)return;e.stopPropagation();
    if(e.shiftKey){e.preventDefault();toggleClipSelection(clipId(c));return}
    const groupTap=timelineGroupModifier(e);if(groupTap)e.preventDefault();
    const multiTouchEligible=isDirectTimelinePointer(e);
    let cohort=selectedClips(),inGroup=isSelected(clipId(c))&&cohort.length>1;
    const x=e.clientX,y=e.clientY,start=c.at,p=px(),rect=clip.getBoundingClientRect(),grip=(x-rect.left)/p,sc=$('scroll'),left=sc.scrollLeft;
    const pressed=performance.now(),top=sc.scrollTop,hold=e.pointerType==='pen'?PEN_EDIT_HOLD_MS:TOUCH_CLIP_HOLD_MS;
    let moved=false,navigating=false;const pan=beginTouchPan(e);clip.setPointerCapture(e.pointerId);
    const previews=new Map(),previewLanes=new Set();
    function resetGroupPreview(){
     for(const el of previews.values()){el.style.transform='';el.classList.remove('dragging');}
     for(const row of previewLanes)row.classList.remove('clip-in-flight');
    }
    function previewGroup(plan){
     resetGroupPreview();if(!plan)return;
     for(const item of plan){
      let el=previews.get(item.c);
      if(!el){el=$('tracks').querySelector('[data-clip-id="'+clipId(item.c)+'"]');if(el)previews.set(item.c,el);}
      const target=$('track-'+item.target.id)?.lastElementChild,source=el?.parentElement;
      if(!target||!source)continue;
      const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
      const dx=(item.at-item.c.at)*p,dy=b.top-a.top;
      el.style.transform='translate('+dx+'px,'+dy+'px)';el.classList.add('dragging');
      source.classList.add('clip-in-flight');previewLanes.add(source);
     }
    }
    function dropPosition(v,dest){
     const raw=(v.clientX-dest.left)/p-grip,keepTime=dest.header||Math.abs(v.clientX-x+sc.scrollLeft-left)<5;
     return clipMoveTime(raw,start,keepTime,timelineGroupModifier(v));
    }
    const ready=multiTouchEligible?setTimeout(()=>{
     if(!navigating&&!moved&&clip.hasPointerCapture(e.pointerId)&&clipDragOK())clip.classList.add('drag-ready');
    },hold):null;
    function endDrag(){
     clearTimeout(ready);clip.classList.remove('drag-ready');resetGroupPreview();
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
     if(!moved&&!navigating){
      const intent=timelineClipIntent(e.pointerType,dx,dy,performance.now()-pressed);
      if(intent==='wait')return;
      clearTimeout(ready);clip.classList.remove('drag-ready');
      if(intent==='pan')navigating=true;
      else{if(!isSelected(clipId(c)))focusClip(false);cohort=selectedClips();inGroup=cohort.length>1;moved=true;}
     }
     if(navigating){suppressTimelineTapUntil=performance.now()+350;timelinePanTo(sc,left-dx,top-dy);sampleTouchPan(pan,v);return;}
     if(!moved)return;dragging=true;
     if(inGroup){
      const dest=trackDropTarget(v.clientX,v.clientY);
      previewGroup(dest?.track?groupedClipMove(cohort,{t,c},dest.track,dropPosition(v,dest)):null);
      queueWaves();return;
     }
     const dest=trackDropTarget(v.clientX,v.clientY);
     if(dest?.track&&(dest.track.format==='midi')===!!c.midi){
      const at=dropPosition(v,dest);
      previewGroup([{t,c,target:dest.track,at}]);previewSpectrogramMove(t,c,dest.track,at);
     }else{
      resetGroupPreview();lane.classList.add('clip-in-flight');
      const shift=v.clientX-x+sc.scrollLeft-left;
      clip.style.transform='translate('+shift+'px,'+(v.clientY-y)+'px)';clip.classList.add('dragging');
      clearSpectrogramMovePreview();
     }
     queueWaves();
    };
    clip.onpointerup=v=>{endDrag();
      if(navigating||timelineTouchPair){if(!timelineTouchPair)coastTouchPan(pan,v);return;}
      if(moved){
       if(!clipDragOK())return;
       const dest=trackDropTarget(v.clientX,v.clientY);
       if(!dest){status('Drop on an audio row or below the last audio track');return;}
       const next=dropPosition(v,dest);
       if(dest.track===t&&Math.abs(next-start)<1e-7)return;
       if(inGroup){
        const plan=groupedClipMove(cohort,{t,c},dest.track,next);
        if(!plan){status('That move would put selected clips outside compatible tracks or before the start.');return;}
        const jobs=plan.map(job=>({...job,source:job.t,from:job.t.midiInstrument}));
        if(!stereoMoveAllowed(jobs))return;
        midiMoveBuffers(jobs,converted=>{
         const lane=instrumentalTrack(),incoming=jobs.find(j=>j.target===lane&&j.source!==lane&&!j.c.midi);let moved;
         edit(()=>{applyGroupedClipMove(jobs,converted);active=dest.track.id;
          if(incoming)moved=lane.clips.find(c=>c.cid===incoming.c.cid);
         },cohort.length+' clips moved together');
         if(moved)analyzeNewInstrumentalClip(moved);
        });
        return;
       }
       let movedClip,target=dest.track;
       if(target&&(target.format==='midi')!==!!c.midi){status('Move MIDI to a MIDI track and audio to an audio track.');return;}
       if(!target)target=newTrack(undefined,c.midi?'midi':'auto');
       const job={c,source:t,from:t.midiInstrument,target};
       if(!stereoMoveAllowed([job]))return;
       midiMoveBuffers([job],converted=>{
        const move=()=>{if(target!==t)preserveLegacyStereoDestination(target,c);t.clips.splice(t.clips.indexOf(c),1);movedClip={...c,...(target!==t?{color:clipPaintColor(c,t)}:{}),buffer:converted.get(job)??c.buffer,at:next};target.clips.push(movedClip);active=target.id;};
        edit(move,'Moved to '+target.name+(running?' · playback continues':''));
        if(target===instrumentalTrack()&&t!==target)analyzeNewInstrumentalClip(movedClip);
       });
      }else if(groupTap){toggleClipSelection(clipId(c));}
      else{if(!inGroup)focusClip(false);setEditCursor(c.at+grip);}
    };
    clip.onpointercancel=endDrag;
   };
   lane.append(clip);}
  const captureLane=recordLane(t.id);if(captureLane?.confirmed&&!saving){const region=E('div','capture-region');region.dataset.captureTrack=t.id;region.setAttribute('aria-hidden','true');region.style.left=captureLane.at*px()+'px';const text=E('span','capture-label');text.textContent='RECORDING';region.append(text,E('canvas','capture-wave'));lane.append(region);}
  appendTimelineHeads(lane);row.append(left,lane);wrap.append(row);
 }
 for(const aux of auxes){
  const row=E('div','row aux-track-row'),left=E('div','track aux-track-header'),strip=E('div','chstrip'),label=E('span','track-name-label'),knobs=E('div','knobs'),db=trackDisplay(aux,true),lane=E('div','lane aux-return-lane');
  const chooseAux=()=>chooseRoutingStrip(aux);
  wireTimelineRowSelection(row,left,aux,chooseAux);
  left.dataset.trackStrip=aux.id;left.tabIndex=0;left.setAttribute('aria-label','Select '+aux.name);
  left.onkeydown=e=>{
   if(e.target!==left||e.altKey||e.metaKey||!['Enter',' '].includes(e.key))return;
   e.preventDefault();if(trackSelectionModifier(e))toggleTimelineTrack(aux);else chooseAux();
  };
  wireTrackReorder(left,row,aux);
  const auxControl='button,input,select,textarea,[role=slider]';
  for(const part of [left,lane])part.addEventListener('click',e=>{
   if(!trackSelectionModifier(e)&&!e.target.closest(auxControl)){chooseAux();left.focus({preventScroll:true});}
  });
  lane.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||!trackSelectionModifier(e)||e.target.closest(auxControl))return;
   e.preventDefault();e.stopPropagation();toggleTimelineTrack(aux);
  });
  row.id=aux.id;label.textContent=aux.name;const auxMix=E('div','mix');auxMix.append(mixSwitch(aux,'mute'),mixSwitch(aux,'solo'));strip.append(label,auxMix);
  const fader=verticalFader(aux,12,()=>aux.level,v=>{aux.level=v;router?.syncTrackGains(routingData());queueMasterOverview();refreshChannelFaders(aux.id)},false,()=>0,()=>'AUX RETURN '+channelDisplayNumber(aux));
  knobs.append(timelineReturnPan(aux));wireMeterFaderReset(db.u,fader);left.append(strip,knobs,inlineSlots(aux),timelineHardwareDeck(aux,fader,db.u,left));outlines.push([aux.id,db]);
  lane.style.width=w+'px';
  lane.setAttribute('aria-label',aux.name+' · routes audio from sends');appendTimelineHeads(lane);row.append(left,lane);wrap.append(row);
 }
 const mainRow=E('div','row master-track-row'), mast=E('div','track masterrow'), group=E('div','chstrip'), lab=E('strong'), controls=E('div','knobs'), db=trackDisplay(mainStrip,true), area=E('div','masterLane');
 const chooseMaster=()=>chooseRoutingStrip(mainStrip);
 wireTimelineRowSelection(mainRow,mast,mainStrip,chooseMaster);wireTrackReorder(mast,mainRow,mainStrip);
 mast.dataset.trackStrip=mainStrip.id;mast.tabIndex=0;mast.setAttribute('aria-label','Select '+outputChannelName(mainStrip));
 mast.onclick=e=>{if(!trackSelectionModifier(e)&&!e.target.closest('button,input,select,textarea,[role=slider]'))chooseMaster();};
 mast.onkeydown=e=>{
  if(e.target!==mast||e.altKey||e.metaKey||!['Enter',' '].includes(e.key))return;
  e.preventDefault();if(trackSelectionModifier(e))toggleTimelineTrack(mainStrip);else chooseMaster();
 };
 lab.textContent=outputChannelName(mainStrip);const mainMix=E('div','mix');mainMix.append(mixSwitch(mainStrip,'mute'));group.append(lab,mainMix);
 controls.append(timelineReturnPan(mainStrip));
 const gain=verticalFader(mainStrip,3.5,()=>mainStrip.level,v=>{mainStrip.level=v;router?.syncTrackGains(routingData());queueMasterOverview();refreshChannelFaders(mainStrip.id)},false,()=>0,()=>'MASTER '+channelDisplayNumber(mainStrip));
 wireMeterFaderReset(db.u,gain);mast.append(group,controls,inlineSlots(mainStrip),timelineHardwareDeck(mainStrip,gain,db.u,mast));outlines.push(['main',db]);
 area.style.width=w+'px';area.setAttribute('aria-label','Master timeline lane');area.onclick=e=>{if(!trackSelectionModifier(e)){chooseMaster();mast.focus({preventScroll:true});}};appendTimelineHeads(area);mainRow.append(mast,area);wrap.append(mainRow);
 const timelineNodes=new Map([...wrap.children].map(row=>[row.dataset.timelineStrip,row]));
 const displayRows=orderedDisplayRows();
 for(const d of orderedTimelineRows()){const row=timelineNodes.get(String(d.id));if(row){const heading=row.querySelector('.chstrip>.track-name-label,.chstrip>strong');if(heading)heading.dataset.channelNumber=channelDisplayText(d,displayRows);wrap.append(row);}}
 paintTimelineRowSelection();
 for(const {cv} of priorWaves.values()){cv.width=0;cv.height=0;}
 const groupedWaveRows=new Map();
 for(const item of waveItems){const row=item.el.closest('.row');if(!row)continue;if(!groupedWaveRows.has(row))groupedWaveRows.set(row,[]);groupedWaveRows.get(row).push(item);}
 waveRows=[...orderedTimelineRows()].flatMap(t=>{const row=timelineNodes.get(String(t.id));return groupedWaveRows.has(row)?[[row,groupedWaveRows.get(row)]]:[];});
 renderViewerStrip();renderFxRack();for(const w of pluginWindows.values())renderPluginWindow(w);buttons();paintEditCursor();paint();queueWaves();queueMasterOverview();queueStemGridAudit();queueAutomaticSongKey();scheduleLocalRecovery();
}
function paintMasterSpecPlayhead(t){
 const dock=$('dubViewDock');
 if(dock&&!dock.hidden&&dock.hasAttribute('data-expanded'))return;
 if(activePrecisionDismiss){precisionSpecPaintPending=true;return;}
 if(paintMasterLiveInput())return;
 const span=overviewSpan||sessionTail();
 const selected=masterSpecZoom.value==='custom'?specZoomSeconds:+masterSpecZoom.value;
 const pinned=specScrub?.start??specPinch?.start??specPin?.start;
 const gesturing=!!(specScrub||specPinch||specTouchBlocked||performance.now()<specWheelUntil);
 const seek=specSeekAt,previousTime=specFollowTime;
 const transportRolling=running&&arrowScrub?.position===undefined;
 specFollowTime=transportRolling?t:null;
 const view=gesturing?spectrogramWindow(span,selected,t,isSpectrogramZoomed(span,selected)?0:masterSpecCanvas.clientWidth,pinned)
  :followSpectrogramWindow(span,selected,t,masterSpecCanvas.clientWidth,pinned,{playing:transportRolling,seek,previousTime});
 if(!gesturing&&span>0){
  specSeekAt=null;
  if(view.span>=span)specPin=null;else if(specPin?.start!==view.start)specPin={start:view.start};
 }
 masterSpectrogram.paint(masterSpecCanvas,span,masterOverviewNote,view);
 const ready=masterSpecCanvas.dataset.ready==='true'&&view.span>0;
 if(masterSpecSeek.hidden!==!ready)masterSpecSeek.hidden=!ready;
 paintMarkerSpectrum(ready?view:null);if(!ready)return;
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
let viewerHistoryScrub=null;
let specScrub=null,arrowScrub=null,specZoomSeconds=0,specPinch=null,specPin=null,specTouchBlocked=false,specGestureFrame=0;
let specSeekAt=null,specWheelUntil=0,specFollowTime=null;
const specTouches=new Map();
function specPair(){
 const [a,b]=[...specTouches.values()];
 if(!a||!b)return null;
 const rect=masterSpecSeek.getBoundingClientRect();
 return {gap:Math.hypot(a.x-b.x,a.y-b.y),fraction:rect.width?limit(((a.x+b.x)*.5-rect.left)/rect.width,0,1):.5};
}
function queueSpecGesturePaint(){
 if(specGestureFrame)return;
 specGestureFrame=requestAnimationFrame(()=>{
  specGestureFrame=0;
  paintMasterSpecPlayhead(audiblePosition());
 });
}
function applySpecGestureZoom(raw,total,anchor,fraction){
 const span=limit(raw,Math.min(.5,total),total);
 const fit=total-span<.015;
 specZoomSeconds=fit?total:span;
 const start=fit?0:limit(anchor-fraction*span,0,total-span);
 if(fit)masterSpecZoom.value='0';
 else{
  const option=masterSpecZoom.querySelector('option[value=custom]');
  const label=(span>=10?span.toFixed(0):span.toFixed(span>=1?1:2))+' s';
  if(option.textContent!==label)option.textContent=label;
  if(masterSpecZoom.value!=='custom')masterSpecZoom.value='custom';
 }
 if(specPinch)specPinch.start=start;
 else specPin=fit?null:{start};
 queueSpecGesturePaint();
}
masterSpecSeek.addEventListener('wheel',e=>{
 e.preventDefault();
 if(recording||recStarting||specScrub||specPinch||masterSpecSeek.hidden||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
 const total=Number(masterSpecCanvas.dataset.span),r=masterSpecSeek.getBoundingClientRect();
 if(!(total>0&&r.width>0))return;
 const fraction=limit((e.clientX-r.left)/r.width,0,1);
 const span=masterSpecZoom.value==='custom'?specZoomSeconds:Number(masterSpecZoom.value)||total;
 const start=specPin?.start??(Number(masterSpecCanvas.dataset.timelineOffset)||0);
 const delta=limit(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?160:1),-240,240);
 specWheelUntil=performance.now()+175;
 applySpecGestureZoom(span*Math.exp(delta*.0035),total,start+fraction*span,fraction);
},{passive:false});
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
    if(pair&&span>0)specPinch={gap:Math.max(12,pair.gap),span,start,fraction:pair.fraction,anchor:start+pair.fraction*span};
   }
   queueSpecGesturePaint();return;
  }
  if(specTouchBlocked)return;
 }else if(!e.isPrimary||specTouches.size)return;
 if(specScrub)return;
 const time=specTime(e);if(time===null)return;
 if(e.pointerType!=='touch')masterSpecSeek.setPointerCapture(e.pointerId);
 specScrub={id:e.pointerId,pointerType:e.pointerType,time,start:Number(masterSpecCanvas.dataset.timelineOffset)||0};if(e.pointerType!=='touch')paintTransport();
};
masterSpecSeek.onpointermove=e=>{
 if(specTouches.has(e.pointerId)){
  specTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(specTouchBlocked){
   const pair=specPair(),p=specPinch,total=Number(masterSpecCanvas.dataset.span);
   if(!pair||!p||total<=0||specTouches.size!==2)return;
   if(Math.abs(pair.gap-p.gap)>.5||p.changed){p.changed=true;applySpecGestureZoom(p.span*p.gap/Math.max(12,pair.gap),total,p.anchor,p.fraction);}return;
  }
 }
 if(specScrub?.id!==e.pointerId)return;
 const time=specTime(e);if(time===null)return;
 specScrub.time=time;specScrub.moved=true;paintTransport();
};
function finishSpecScrub(e,commit){
 if(specTouches.delete(e.pointerId)&&specTouchBlocked){
  if(specTouches.size<2&&specPinch){
   specPin=masterSpecZoom.value==='custom'?{start:specPinch.start}:null;
   specPinch=null;
  }
  if(!specTouches.size)specTouchBlocked=false;
  queueSpecGesturePaint();return;
 }
 if(specScrub?.id!==e.pointerId)return;
 const time=commit?specScrub.time:null;
 specScrub=null;
 if(time!==null)cueSpecTime(time);else paintTransport();
}
function cueSpecTime(time){
 // Seek a playing transport immediately without changing its Play/Pause
 // state. The exact last frame of the song has no source audio left.
 const reachesEnd=sessionTail()>0&&time>=sessionTail()-1e-6;
 if(running&&reachesEnd)stop();
 loc(time,true);timelineEnded=reachesEnd;revealScrubTime(time);
}
masterSpecSeek.onpointerup=e=>finishSpecScrub(e,true);
masterSpecSeek.onpointercancel=masterSpecSeek.onlostpointercapture=e=>finishSpecScrub(e,false);
masterSpecSeek.onkeydown=e=>{
 if(recording||recStarting||masterSpecSeek.hidden)return;
 const span=Number(masterSpecCanvas.dataset.span),step=e.shiftKey?5:1,t=audiblePosition();
 const next={Home:0,End:span,ArrowLeft:t-step,ArrowRight:t+step,ArrowDown:t-step,ArrowUp:t+step}[e.key];
 if(next===undefined)return;e.preventDefault();e.stopPropagation();cueSpecTime(limit(next,0,span));
};
masterSpecZoom.onchange=()=>{
 const time=specScrub?.time??audiblePosition(),total=overviewSpan||sessionTail();
 const span=masterSpecZoom.value==='custom'?specZoomSeconds:Number(masterSpecZoom.value);
 const view=spectrogramWindow(total,span,time);
 specFollowTime=running?time:null;
 specPin=span>0&&view.span<total?{start:view.start}:null;
 paintMasterSpecPlayhead(time);
};
function paintTransport(frame=performance.now(),now=performance.now()){
 const target=running?predictPresentation(frame,now):now;
 // The moving heads and beat display are painted on the same refresh.
 // Use one device-output presentation time, without moving any audio.
 const flags={running,capturing:!!recording};
 const endVisible=!recording&&(ringingTail||specCue)?sessionTail():Infinity;
 const scrubPreview=viewerHistoryScrub??(specScrub?.moved||specScrub?.pointerType!=='touch'?specScrub?.time:undefined)??arrowScrub?.position;
 const t=scrubPreview??Math.min(endVisible,loopLocalTime(presentationTime(audio,target,now,origin,offset,flags)));
 const practice=!running&&metroEnabled&&metroPractice!==null&&audio?.state==='running'?outputTime(audio,now)-metroPractice:null;
 trackBeat(t,practice,running&&scrubPreview===undefined);
 // The cue LEDs may audition a candidate, but ruler and counter describe the confirmed grid.
 const {index,barNumber,pre}=beatReadout(t,indexAt,sig()[0]),elapsed=timelineClock(t);
 const barLabel=String(barNumber).padStart(3,'0');
 const txt=rulerMode==='time'?elapsed:pre?'PRE · '+elapsed:barLabel+'.'+(index+1)+' · '+elapsed;
 setLiveText($('clock'),txt);
 setPlayheadX(t);
 if(!viewerDock.hidden){return;}
 const sc=$('scroll');
 if(shiftEditAnchor!==null&&scrubPreview!==undefined)releaseShiftEdit();
 if(shiftEditAnchor!==null&&(running||recording)&&!specPinch&&!timelineTouchPair&&!trackHeaderDrag){
  // Render both marks from one presentation time, without snapping or seeking.
  shiftEditLastPaint=now;
  editCursor=Math.max(0,t);
  sc.style.setProperty('--edit-cursor-x',transportX+'px');
  const width=Math.max(0,sc.clientWidth-transportTrackWidth);
  if(!fitView&&width>0){
   const anchor=Math.min(shiftEditAnchor,Math.max(0,width-1));
   const next=Math.round(limit(transportX-anchor,0,Math.max(0,sc.scrollWidth-sc.clientWidth)));
   if(Math.abs(next-sc.scrollLeft)>=1)sc.scrollLeft=next;
  }
 }else if(specScrub?.moved||arrowScrub?.position!==undefined)revealScrubTime(t);
 clipPlayhead(sc);
 paintMasterSpecPlayhead(t);
}
function setPlayheadX(time){
 transportTime=time;transportX=time*transportScale;
 // The ruler is rebuilt during zoom and horizontal virtualisation. It and
 // every lane inherit the same coordinate rather than tracking separate nodes.
 $('scroll').style.setProperty('--playhead-x',transportX.toFixed(3)+'px');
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
let sessionClockTimer=0,transportVisualFrame=0,quietVisualUntil=0,lastPlaybackVisual=-Infinity;
function sessionAudioActive(){return !!(running||recording||micTap||metroPractice!==null);}
function sessionVisualActive(){return !document.hidden&&(sessionAudioActive()||performance.now()<quietVisualUntil);}
function wakeSessionClock(){
 if(sessionVisualActive()&&!transportVisualFrame)transportVisualFrame=requestAnimationFrame(transportFrame);
 if(!sessionClockTimer&&(sessionAudioActive()||(!document.hidden&&performance.now()<quietVisualUntil)))sessionClockTimer=setTimeout(serviceSessionClock,45);
}
function transportFrame(frame){
 transportVisualFrame=0;
 if(document.hidden)return;
 const now=performance.now(),clockVisible=viewerDock.hidden;
 if(!clockVisible)paintViewerPosition();
 if(clockVisible){
  paintMetroMotion(now);
  if(!timelineTouchPair&&(running||metroPractice!==null))paintTransport(frame,now);
 }
 // One visual lane, separate from the audio scheduler. Visible meters and
 // capture draw at a steady cadence without duplicating work on the timer.
 const fastConsole=!viewerDock.hidden&&viewMode==='mixer-console'&&consoleControls.size<=6&&!activePrecisionDismiss&&!pluginWindows.size;
 if(now-lastPlaybackVisual>=(fastConsole?15:30)){
  lastPlaybackVisual=now;paint();
 }
 if(sessionVisualActive())transportVisualFrame=requestAnimationFrame(transportFrame);
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  if(transportVisualFrame){cancelAnimationFrame(transportVisualFrame);transportVisualFrame=0;}
 }else{
  if(viewerDock.hidden)paintMetroMotion(performance.now());paint();wakeSessionClock();
 }
});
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
function paint(){
 scheduleTuneHistoryIdle();
 const previous=masterMeterSnapshotFlags;
 masterMeterSnapshotFlags=[false,false];
 try{paintWorkspace();}finally{masterMeterSnapshotFlags=previous;}
}
function paintWorkspace(){
 if(!viewerDock.hidden){
  paintViewerPosition();
  if(viewMode==='mixer-console'){
   paintOutputMeter($('left'),analyserL);paintOutputMeter($('right'),analyserR);
   if(activePrecisionStrip!==null&&!running&&!recording&&!micTap&&!sweepVoice)return;
   // The Console renders its own Master meters; the Track View meters are covered.
   paintViewerLower();
  }else if(viewMode==='channel-strip')paintViewerLower();
  else paintSpectrum();
  return;
 }
 renderStatus();if(!running)paintTransport();const t=position();for(const region of document.querySelectorAll('.capture-region')){const lane=recordLane(Number(region.dataset.captureTrack));region.hidden=!lane?.confirmed||saving;if(!region.hidden){const p=px(),span=Math.max(5,lane.peaks.samples/audio.sampleRate*p);region.style.width=span+'px';const a=region.getBoundingClientRect(),b=$('scroll').getBoundingClientRect(),first=Math.max(0,b.left+trackWidth()-a.left),last=Math.min(span,b.right-a.left);if(last>first)paintCaptureWave(region.querySelector('canvas'),lane.peaks,audio.sampleRate,p,first,last-first,lane.rightPeaks);}}paintOutputMeter($('left'),analyserL);paintOutputMeter($('right'),analyserR);if(!paintViewerLower())paintTimelineMeters();paintSpectrum()}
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
$('add').setAttribute('aria-haspopup','dialog');$('add').setAttribute('aria-keyshortcuts','T');$('add').setAttribute('aria-expanded','false');
$('addTrackDialog').addEventListener('close',()=>{$('add').setAttribute('aria-expanded','false')});
for(const button of $('addTrackDialog').querySelectorAll('[data-track-kind]'))button.onclick=()=>{
 const format=button.dataset.trackKind;const dialog=$('addTrackDialog');dialog.close();
 if(format==='aux'){
  nameAuxReturn(aux=>{pushEditHistory({aux:{entry:aux,index:auxes.indexOf(aux),present:false}});syncRouting();draw();revealAddedRow(aux.id);scheduleLocalRecovery();status(aux.name+' added');$('play').focus({preventScroll:true});});return;
 }
 if(!editOK())return;
 const previous=active,t=newTrack(format==='midi'?'MIDI '+(tracks.filter(t=>t.format==='midi').length+1):undefined,format);
 pushEditHistory({trackCreation:{entry:t,index:tracks.indexOf(t),present:false,previous}});
 choose(t);revealAddedRow('track-'+t.id);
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
  timelineLayout=[];tracks=data.tracks.map((t,i)=>({...t,color:t.color||palette[i%palette.length],clips:[],arm:false}));
  instrumentalTrackId=tracks[data.instrumentalIndex??0]?.id;
  auxes.splice(0,auxes.length,...data.auxes);buses.splice(0,buses.length,...data.buses);
  Object.assign(mainStrip,data.main);id=tracks.length;active=tracks[0].id;mixSelected='main';stripOverride=null;
  resetSessionLoop();timelineOpenEnd=0;releaseShiftEdit();offset=0;specCue=false;editCursor=null;timelineMarkers=[];markerSerial=0;markerColorSerial=0;instrumentalImportUsed=false;timelineTrackSelection=null;setSelection([]);gridOrigin=0;gridPinned=false;gridPinAt=null;barOneEstablished=false;gridOffer=null;gridPreview=null;beatMap=null;beatMapZero=0;
  $('bpm').value=data.bpm;committedTimelineBpm=bpm();restoreSessionMeter(data.meter);lastMeterUnit=sig()[1];userMeterSet=true;userTempoSet=true;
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
 return {loopStart,loopEnd,loopEnabled,timelineLayout:savedTimelineLayout(),markers:timelineMarkers.map(m=>({...m})),markerColorSerial,beatMap,beatMapZero,gridOrigin,gridPinned,gridPinAt,barOneEstablished,followBeat,userMeterSet,userTempoSet,snap,instrumentalImportUsed,editCursor,offset:audiblePosition(),zoom:+$('zoom').value,fitView};
}
function projectStamp(){
 try{return JSON.stringify([projectSetup(),tracks.map(t=>t.clips.map(c=>{
  if(!projectBufferKeys.has(c.buffer))projectBufferKeys.set(c.buffer,++projectBufferSeq);
  return [projectBufferKeys.get(c.buffer),c.name,c.at,c.from,c.length,c.color??null,c.roomGuideId??null,c.roomTakeId??null,clipGainDb(c),clipFade(c),c.midi??null];
 })),savedTimelineLayout(),timelineMarkers,loopStart,loopEnd,loopEnabled,beatMap,gridOrigin,gridPinned,gridPinAt,beatMapZero,followBeat,userMeterSet,userTempoSet,snap,barOneEstablished,instrumentalImportUsed,markerColorSerial,editCursor,+$('zoom').value,fitView,projectDetails]);}catch{return null;}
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
 $('projectHubClose').hidden=which==='start';$('projectHubHistory').hidden=which==='name'||which==='leave';
 $('projectOpenActions').hidden=true;
 projectMessage.textContent='';
 if(!projectHub.open)projectHub.showModal();
}
async function openProjectHub(start=false){
 showProjectHub(start?'start':'open',start?'Mix Stage':'Open Session','Choose a named browser save below. For a .dub file downloaded to your device, tap Open Session File to add it here.');
 const recent=$('projectRecent'),all=$('projectAll');
 recent.replaceChildren();all.replaceChildren();$('projectAllOpen').disabled=all.disabled=true;projectMessage.textContent='Looking for sessions saved in this browser…';
 try{
  const rows=await listLocalSessions();
  if(projectMode!==(start?'start':'open')||!projectHub.open)return;
  const saved=rows.filter(row=>!row.draft),recoveries=rows.filter(row=>row.draft);
  for(const [label,group] of [['Named saves',saved],['Browser recovery copies',recoveries]]){
   if(!group.length)continue;
   const choices=E('optgroup');choices.label=label;all.append(choices);
   for(const row of group){
    const o=E('option');o.value=row.id;o.textContent=row.name+(row.archived?' · earlier autosave':'');choices.append(o);
    for(const version of row.draftHistory??[]){
     if(!version.revision)continue;
     const v=E('option');v.value=row.id+'|'+version.revision;v.textContent='↳ '+row.name+' · '+new Date(version.saved).toLocaleString();choices.append(v);
    }
   }
  }
  $('projectAllOpen').disabled=all.disabled=!rows.length;projectMessage.textContent='';
  for(const row of (saved.length?saved:recoveries).slice(0,5)){
   const li=E('li'),b=control(row.name,'Open '+row.name,()=>requestProjectOpen({id:row.id}));
   const d=E('time');d.textContent=new Date(row.saved).toLocaleDateString();li.append(b,d);recent.append(li);
  }
  if(!rows.length){const li=E('li');li.textContent='No sessions saved in this browser. Open a .dub file from Files.';recent.append(li);}
 }catch{projectMessage.textContent='Browser storage is unavailable. You can still open or download a session file.';}
}
function closeProjectHub(){projectHub.close();projectAction=null;projectNameDone=null;}
function askProjectName(then){
 showProjectHub('name','Save As','Create a named local copy of this session.');
 projectNameDone=then;$('projectName').value=currentProject?.name&&!currentProject.draft?currentProject.name+' Copy':projectDetails.song||'Untitled Session';
 $('projectArtist').value=projectDetails.artist;$('projectSong').value=projectDetails.song;
 $('projectName').focus();$('projectName').select();
}
const TAB_SAVED_PROJECT='dub-tab-saved-project',LAST_SAVED_PROJECT='dub-last-saved-project-v1';
const NO_SAVED_PROJECT='none',TAB_DRAFT_INTENT='dub-tab-draft-intent-v1',LAST_DRAFT_INTENT='dub-last-draft-intent-v1',TAB_EDIT_JOURNAL='dub-tab-edit-journal-v1';
let tabRecoveryBase=null,tabJournalAt=0,tabJournalTimer=0,tabRecoveryReady=false;
function readTabEditJournal(){try{const j=JSON.parse(sessionStorage.getItem(TAB_EDIT_JOURNAL)||'null');return j?.version===1&&Number.isFinite(j.time)?j:null;}catch{return null;}}
function clearTabEditJournal(){clearTimeout(tabJournalTimer);tabJournalTimer=0;tabJournalAt=0;try{sessionStorage.removeItem(TAB_EDIT_JOURNAL);}catch{}}
function setTabRecoveryBase(row,snapshot=null,data=null){
 if(!row?.id){tabRecoveryBase=null;return;}
 const map=new WeakMap();
 if(data?.mediaBuffers)data.mediaBuffers.forEach((b,i)=>{if(b)map.set(b,i);});
 else {let i=0;for(const t of snapshot??tracks)for(const c of t.clips)if(!c.buffer.midiNotesOnly&&!map.has(c.buffer))map.set(c.buffer,i++);}
 tabRecoveryBase={id:row.id,revision:row.revision??null,saved:row.saved,map};
}
function persistTabEditJournal(force=false){
 if(!tabRecoveryReady||projectLeaving||recoveryRepairReview||importing||recording||recStarting||saving)return false;
 const stamp=projectStamp(),committed=recoveryStamp??projectSavedStamp??projectFreshStamp;
 if(!tabRecoveryBase&&stamp===projectFreshStamp&&!tracks.some(t=>t.clips.length))return true;
 if(!force&&stamp===committed&&!running){clearTabEditJournal();return true;}
 if(!tabRecoveryBase&&tracks.some(t=>t.clips.some(c=>!c.buffer.midiNotesOnly)))return false;
 try{
  const j=makeLocalEditCheckpoint(currentProject?.name||'Unsaved Session',projectSetup(),tracks,projectTiming(),projectDetails,tabRecoveryBase?.map);if(!j)return false;
  const base=tabRecoveryBase?{id:tabRecoveryBase.id,revision:tabRecoveryBase.revision,saved:tabRecoveryBase.saved}:null;
  const payload=JSON.stringify({version:1,time:Date.now(),draftId:recoveryDraftId,base,...j});
  if(payload.length>600*1024)return false;
  sessionStorage.setItem(TAB_EDIT_JOURNAL,payload);tabJournalAt=performance.now();return true;
 }catch{return false;}
}
function queueTabEditJournal(){
 if(performance.now()-tabJournalAt>=50){persistTabEditJournal();return;}
 if(!tabJournalTimer)tabJournalTimer=setTimeout(()=>{tabJournalTimer=0;persistTabEditJournal();},50);
}
function rememberDraftIntent(id){
 try{if(id)sessionStorage.setItem(TAB_DRAFT_INTENT,id);else sessionStorage.removeItem(TAB_DRAFT_INTENT);}catch{}
 try{if(id)localStorage.setItem(LAST_DRAFT_INTENT,id);else localStorage.removeItem(LAST_DRAFT_INTENT);}catch{}
}
function rememberProjectTab(row){
 try{sessionStorage.setItem(TAB_SAVED_PROJECT,row?.id||NO_SAVED_PROJECT);}catch{}
 rememberDraftIntent(null);
 try{localStorage.setItem(LAST_SAVED_PROJECT,row?.id||NO_SAVED_PROJECT);}catch{}
}
async function recoveryCandidates(navigation,explicit=false){
 let tab=null,last=null,local=null,intent=null,durableIntent=null;
 try{tab=sessionStorage.getItem(TAB_SAVED_PROJECT);local=sessionStorage.getItem('dub-local-draft-id');intent=sessionStorage.getItem(TAB_DRAFT_INTENT);}catch{}
 try{last=localStorage.getItem(LAST_SAVED_PROJECT);durableIntent=localStorage.getItem(LAST_DRAFT_INTENT);}catch{}
 const distinct=ids=>[...new Set(ids.filter(id=>id&&id!==NO_SAVED_PROJECT))].slice(0,8);
 const [rows,cursor]=await Promise.all([listLocalSessions().catch(()=>[]),readRecoveryCursor().catch(()=>null)]),eligible=rows.filter(row=>row.id&&!row.archived&&(row.draftHeader||row.queuedZip||!row.draft));
 const known=id=>eligible.find(row=>row.id===id)?.id;
 const checkpoint=known(local),inFlight=known(intent);
 // A committed pending-import manifest must win even if tab storage still
 // says "new session"; after a process eviction only the durable intent
 // may survive. Never guess an unrelated session when New was explicit.
 if(!explicit&&inFlight)return distinct([inFlight,checkpoint,tab,last]);
 if(!explicit&&!tab&&cursor){if(cursor.id===null)return [];const committed=known(cursor.id);if(committed)return distinct([committed,known(durableIntent),last,...eligible.map(row=>row.id)]);}
 if(!explicit&&!tab&&known(durableIntent))return distinct([known(durableIntent),last]);
 if(!explicit&&tab===NO_SAVED_PROJECT)return checkpoint?distinct([checkpoint]):[];
 if(!explicit&&tab){
  const linked=eligible.find(row=>row.id===checkpoint&&row.workspaceBaseId===tab&&cursor?.id===row.id);
  return linked?distinct([checkpoint,tab]):distinct([tab,checkpoint]);
 }
 if(!explicit&&last===NO_SAVED_PROJECT)return checkpoint?distinct([checkpoint]):[];
 return distinct([...(explicit?[checkpoint,inFlight,known(durableIntent),tab]:[]),last,...eligible.map(row=>row.id)]);
}
async function tryRecoverProjects(ids,restoreJournal=false){
 showProjectHub('loading','Recovering Last Session','Checking sessions saved in this browser.');
 let firstError='';
 for(const [index,id] of ids.entries()){
  const result=await loadProject({id,quietFailure:true,restoreJournal});
  if(result?.opened){
   if(index){
    const text='Recovered an earlier copy: '+result.name+'.';
    if(!result.repaired){recoveryUi(text);status(text+' The most recent session could not open.');}
   }
   return true;
  }
  firstError||=result?.error??'';
 }
 $('projectHubTitle').textContent='Could not recover a session';
 projectMessage.textContent=ids.length?(firstError+' No readable fallback was found. Your saved copies were left untouched. Use Open Session to choose another saved copy.').trim():'This browser has no recovery copy. Open a .dub file from Files if you have one.';
 $('projectOpenActions').hidden=false;
 return false;
}
function requestLatestRecovery(){
 if(!quietProjectAction())return;
 const next=()=>{
  showProjectHub('loading','Recovering Last Session','Checking sessions saved in this browser.');
  void recoveryCandidates('reload',true).then(tryRecoverProjects);
 };
 if(projectMode==='start'){next();return;}
 needProjectLeave(next,'Recovering the last saved session replaces the one on screen.');
}
let recoveryDraftId=localDraftId(),recoveryStamp=null,recoveryTimer=0,recoveryWrite=null,recoveryEpoch=0,recoveryWarned=false,recoveryRepairNotice='';
let recoveryRepairReview=null,recoveryPendingImportComplete=false,recoveryImportStaged=false;
let durableRecoveryMedia=new WeakSet(),durableRecoveryHadClips=false;
const pendingQuickCuts=new Set();
const recoveryMediaOf=snapshot=>new WeakSet(snapshot.flatMap(t=>t.clips.filter(c=>!c.buffer.midiNotesOnly).map(c=>c.buffer)));
function hasPendingRecoveryMedia(){return tracks.some(t=>t.clips.some(c=>!c.buffer.midiNotesOnly&&!durableRecoveryMedia.has(c.buffer)));}
const sessionJournal=createSessionRecoveryLog(),sessionLogDialog=$('sessionRecoveryLog');
let sessionJournalTimer=0;
function currentLogSnapshot(){
 return recoveryLogSnapshot(currentProject?.name||projectDetails.song,orderedTimelineRows(),{bpm:bpm(),meter:$('meter').value,barOne:beatAt(0),markers:timelineMarkers});
}
function observeSessionJournal(){
 if(sessionJournalTimer)return;
 sessionJournalTimer=setTimeout(()=>{sessionJournalTimer=0;if(!projectLeaving)sessionJournal.observe(currentLogSnapshot());},170);
}
function initializeSessionJournal(row){
 clearTimeout(sessionJournalTimer);sessionJournalTimer=0;
 sessionJournal.select(row?.id??recoveryDraftId,currentLogSnapshot());
}
function logDownload(blob,name){
 const url=URL.createObjectURL(blob),a=E('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
const journalWhen=t=>new Date(t).toLocaleString();
function drawSessionLogSnapshot(canvas,snap){
 const w=960,h=snap?Math.max(118,65+24*snap.tracks.length):110;
 canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(!c)return;
 c.fillStyle='#101924';c.fillRect(0,0,w,h);c.fillStyle='#eaf1fc';c.font='600 17px system-ui';
 c.fillText(snap?.name??'No snapshot yet',16,25,900);
 if(!snap)return;
 c.font='12px system-ui';c.fillStyle='#afc1d7';
 const shown=snap.tracks.reduce((n,t)=>n+t.clips.length,0);
 c.fillText(snap.bpm+' BPM · '+snap.meter+' · '+snap.total+' clips · preview shows '+shown,16,47,900);
 const left=172,span=Math.max(1,...snap.tracks.flatMap(t=>t.clips.map(x=>x.at+x.length))),width=w-left-12;
 for(const [i,t] of snap.tracks.entries()){
  const y=59+i*24;c.fillStyle=i%2===0?'#243140':'#1a2635';c.fillRect(12,y,w-24,21);
  c.fillStyle=t.color;c.fillRect(12,y,4,21);c.fillStyle='#eef4fc';c.fillText(t.name,23,y+14,145);
  for(const a of t.clips){
   const start=left+a.at/span*width,x=Math.max(left,start),end=Math.min(left+width,start+a.length/span*width);
   if(end<=x)continue;
   c.fillStyle=t.color;c.fillRect(x,y+2,Math.max(1,end-x),17);
  }
 }
 c.fillStyle='#f2ca7d';const anchor=left+snap.barOne/span*width;
 if(anchor>=left&&anchor<=left+width)c.fillRect(anchor,56,1,Math.max(0,h-60));
}
const selectLogGroup=()=>$('sessionLogSessions').value;
function viewSessionLogEntry(){
 const items=sessionJournal.entries(selectLogGroup()),i=+$('sessionLogEntries').value,entry=items[i];
 $('sessionLogDetails').textContent=entry?entry.state+' · '+entry.label+' · '+entry.snapshot.total+' clips':'No recovery history for this session yet.';
 drawSessionLogSnapshot($('sessionLogPreview'),entry?.snapshot);
 $('sessionLogPng').disabled=!entry;$('sessionLogText').disabled=!items.length;
}
function fillSessionLogEntries(){
 const select=$('sessionLogEntries');select.replaceChildren();
 for(const [i,entry] of sessionJournal.entries(selectLogGroup()).entries()){
  const o=E('option');o.value=i;o.textContent=journalWhen(entry.time)+' · '+entry.state+' · '+entry.label;select.append(o);
 }
 select.disabled=!select.options.length;viewSessionLogEntry();
}
function openSessionJournal(){
 if(!projectBusy&&!projectHub.open)sessionJournal.observe(currentLogSnapshot());
 const select=$('sessionLogSessions'),items=sessionJournal.sessions();select.replaceChildren();
 for(const item of items){const o=E('option');o.value=item.id;o.textContent=item.name+' · '+journalWhen(item.time);select.append(o);}
 const selected=sessionJournal.selectedId();if(items.some(x=>x.id===selected))select.value=selected;
 select.disabled=!items.length;
 $('sessionLogStorage').textContent=sessionJournal.persisted()?'Kept locally in this browser.':'Browser storage is unavailable. Download the log before leaving.';
 $('sessionLogBackup').disabled=projectHub.open;fillSessionLogEntries();closeCommands(false);sessionLogDialog.showModal();
}
$('projectHistory').onclick=$('projectHubHistory').onclick=openSessionJournal;
$('sessionLogSessions').onchange=fillSessionLogEntries;$('sessionLogEntries').onchange=viewSessionLogEntry;
$('sessionLogText').onclick=()=>{
 const items=sessionJournal.entries(selectLogGroup());
 const lines=['Dub Mix Stage · Session Recovery Log','Timeline snapshots and save receipts only. This log contains no recoverable audio.',''];
 for(const e of items){
  const x=e.snapshot;lines.push(journalWhen(e.time)+' · '+e.state+' · '+e.label,'  '+x.name+' · '+x.bpm+' BPM · '+x.meter+' · Bar 1 at '+x.barOne+' s · '+x.total+' clips');
  for(const t of x.tracks)lines.push('  '+t.name+' ('+t.count+' clips)'+(t.clips.length?': '+t.clips.map(a=>a.name+' @ '+a.at+'s ('+a.length+'s)').join('; '):''));
  lines.push('');
 }
 logDownload(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}),'Dub Session Recovery Log.txt');
};
$('sessionLogPng').onclick=()=>$('sessionLogPreview').toBlob(blob=>{if(blob)logDownload(blob,'Dub Timeline Snapshot.png');},'image/png');
$('sessionLogBackup').onclick=()=>{sessionLogDialog.close();$('projectBackup').click();};
initializeSessionJournal(null);

function recoveryUi(text){const node=$('recoveryState'),message=text??recoveryRepairNotice;node.hidden=!message;node.textContent=message;}
function resetRecoveryWorkspace(row=null,{durable=!!row,preserveJournal=false}={}){
 if(!preserveJournal)clearTabEditJournal();tabRecoveryBase=null;
 durableRecoveryMedia=durable?recoveryMediaOf(tracks):new WeakSet();
 durableRecoveryHadClips=durable&&tracks.some(t=>t.clips.length);
 recoveryEpoch++;clearTimeout(recoveryTimer);recoveryWarned=false;recoveryRepairNotice='';recoveryRepairReview=null;recoveryPendingImportComplete=false;recoveryImportStaged=false;
 recoveryDraftId=row?.draft?adoptLocalDraftId(row.id):resetLocalDraftId();recoveryStamp=row?.draft?projectStamp():null;
 initializeSessionJournal(row??currentProject);
 recoveryUi(null);
}
function scheduleLocalRecovery(ms=150){
 observeSessionJournal();queueTabEditJournal();
 if(activePrecisionDismiss){precisionRecoveryPending=true;return;}
 clearTimeout(recoveryTimer);recoveryTimer=setTimeout(()=>{recoveryTimer=0;void saveLocalRecovery();},ms);
}
async function saveLocalRecovery({duringOpen=false,duringImport=false,duringTake=false,pendingImport=null,completeImport=false,force=false}={}){
 completeImport=completeImport||recoveryPendingImportComplete;
 if(activePrecisionDismiss){precisionRecoveryPending=true;return;}
 if(duringOpen||duringImport||duringTake)while(recoveryWrite)await recoveryWrite.catch(()=>{});
 if(projectLeaving||recoveryRepairReview||recoveryWrite||projectBusy&&!duringOpen&&!duringImport||(recording||recStarting)&&!duringTake||importing&&!duringImport||saving||dragging||timelineTouchPair)return;
 const stamp=projectStamp();
 if(!stamp||!force&&!pendingImport&&!completeImport&&(stamp===recoveryStamp||recoveryStamp===null&&stamp===projectSavedStamp||!currentProject&&!tracks.some(t=>t.clips.length)&&stamp===projectFreshStamp))return;
 const draftId=recoveryDraftId,epoch=recoveryEpoch;
 const snapshot=tracks.map(t=>({...t,clips:t.clips.map(c=>({...c}))})),logCheckpoint=currentLogSnapshot();
 sessionJournal.observe(logCheckpoint);
 recoveryUi(pendingImport?'Securing selected files in this browser…':duringImport?'Saving imported audio in this browser…':duringTake?'Saving recorded audio in this browser…':null);
 try{
  const first=!recoveryStamp;
  if(pendingImport||!currentProject?.id&&!recoveryStamp)rememberDraftIntent(draftId);
  recoveryWrite=writeLocalDraft(draftId,currentProject?.name||'Unsaved Session',projectSetup(),snapshot,projectTiming(),sessionDetails(projectDetails,snapshot.length),{pendingImport,completeImport,workspaceBaseId:currentProject?.id??null});
  const row=await recoveryWrite;
  if(epoch!==recoveryEpoch)return;
  if(pendingImport)recoveryImportStaged=true;if(completeImport){recoveryPendingImportComplete=false;recoveryImportStaged=false;}
  recoveryStamp=stamp;durableRecoveryMedia=recoveryMediaOf(snapshot);durableRecoveryHadClips=snapshot.some(t=>t.clips.length);rememberProjectTab(row);setTabRecoveryBase(row,snapshot);if(projectStamp()===stamp&&!running)clearTabEditJournal();else persistTabEditJournal(true);recoveryWarned=false;recoveryUi(duringTake?'Recorded audio saved in this browser.':null);
  sessionJournal.note('Autosaved','Browser recovery copy committed',logCheckpoint);sessionJournal.link(row.id);
  if(first&&!duringOpen&&!running&&!beatBusy&&!recoveryRepairNotice)status((currentProject?.name||'Unsaved Session')+' saved in this browser.');
  return true;
 }catch(e){
  if(epoch!==recoveryEpoch)return;
  recoveryUi('Autosave failed');
  sessionJournal.note('Not saved',e?.name==='QuotaExceededError'?'Browser storage full; this audio was not backed up':'Recovery write failed; this audio was not backed up',logCheckpoint);
  if(!recoveryWarned){recoveryWarned=true;status(e?.name==='QuotaExceededError'?'Draft not saved: browser storage is full.':'Draft not saved. Keep this tab open and try File → Save.');}
 }finally{recoveryWrite=null;if(epoch===recoveryEpoch&&recoveryStamp===stamp&&projectStamp()!==stamp)scheduleLocalRecovery(0);}
}
setInterval(()=>{if(!document.hidden&&!recoveryTimer)void saveLocalRecovery();},1800);
document.addEventListener('visibilitychange',()=>{if(document.hidden){persistTabEditJournal(true);void saveLocalRecovery();}});

let cloudProjectEndpoint=null;
async function cloudProjectAction(action){
 const r=await fetch(cloudProjectEndpoint+'/'+action,{method:'POST',cache:'no-store',credentials:'same-origin'});
 const data=await r.json();
 if(!r.ok)throw Error(data.error||'The cloud test could not be updated.');
 return data;
}
async function saveProject(name,id,then){
 if(!quietProjectAction())return;projectBusy=true;
 try{
  const stamp=projectStamp(),logCheckpoint={...currentLogSnapshot(),name},saveSnapshot=tracks.map(t=>({...t,clips:t.clips.map(c=>({...c}))}));
  sessionJournal.observe(logCheckpoint);
  const file=await packSessionCompact(name,projectSetup(),saveSnapshot,projectTiming(),projectDetails,()=>{if(projectHub.open)projectMessage.textContent='Compressing stems losslessly…';else status('Compressing stems losslessly…');});
  const row=await writeLocalSession(id,name,file,sessionDetails(projectDetails,tracks.length));
  sessionJournal.note('Saved','Named browser save committed',logCheckpoint);sessionJournal.link(row.id);
  currentProject=row;projectSavedStamp=stamp;rememberProjectTab(row);
  if(latestHdFrame)saveHdFrame(latestHdFrame);
  const oldDraft=recoveryDraftId,oldWrite=recoveryWrite;resetRecoveryWorkspace(null,{durable:true});durableRecoveryMedia=recoveryMediaOf(saveSnapshot);recoveryStamp=stamp;setTabRecoveryBase(row,saveSnapshot);
  // A verified named save supersedes the recovery copy, never the reverse.
  void Promise.resolve(oldWrite).catch(()=>{}).then(()=>archiveLocalDraft(oldDraft)).catch(()=>{});
  if(cloudProjectEndpoint){try{await cloudProjectAction('keep');}catch(e){throw Error('Saved locally, but cloud test could not be marked for keeping: '+e.message);}}
  projectHub.close();status(row.name+(cloudProjectEndpoint?' saved · cloud test kept.':' saved in this browser.'));if(then)then();
 }catch(e){
  const why=e?.name==='QuotaExceededError'?'Browser storage is full. Download a session file instead.':e?.message||'Save failed.';
  if(projectHub.open)projectMessage.textContent=why;else status(why);
 }finally{projectBusy=false;}
}
async function installProject(data,row,preview=null,{keepRecoveryPointer=false,checkpoint=false,recoveryOverlay=false,overlayBase=null}={}){
 resetHdPreview(preview);
 viewerMixCache=viewerWindowCache=null;viewerDryKey=null;viewerRadarCache=null;
 endSweep();stop();stopTouchCoast();analysisTicket++;clearTimeout(dubTimer);
 analysisWorker?.terminate();analysisWorker=null;pendingBeat=null;beatBusy=false;lastDub=null;
 if(!viewerDock.hidden)hideViewer();for(const key of [...pluginWindows.keys()])closePluginWindow(key);
 releaseMic();if(audio)void audio.close().catch(()=>{});
 stopCompareAudition();compareMonitor=null;audio=master=viewerTap=monoNode=analyserL=analyserR=router=audioSetup=null;nodes.clear();auxMeterBank.clear();trackHolds.clear();
 undoStack=[];redoStack=[];clipboard=null;clearConverterCopies();
 const {setup,timing}=data;timelineLayout=timing.timelineLayout??[];resetSessionLoop();
 loopStart=timing.loopStart??null;loopEnd=timing.loopEnd??null;loopEnabled=timing.loopEnabled===true&&validLoop();timelineOpenEnd=0;projectDetails=sessionDetails(data.details);
 tracks=setup.tracks.map((t,i)=>({...t,color:t.color||palette[i%palette.length],clips:data.clips[i],arm:false}));
 for(const t of tracks)if(legacyDefaultMono(t)&&t.clips.some(stereoAudioClip))t.format='auto';
 instrumentalTrackId=tracks[setup.instrumentalIndex??0]?.id;
 auxes.splice(0,auxes.length,...setup.auxes);buses.splice(0,buses.length,...setup.buses);
 Object.assign(mainStrip,setup.main);id=tracks.length;active=tracks[0].id;mixSelected='main';stripOverride=null;viewerMixerKey='';
 timelineMarkers=normalizeSessionMarkers(timing.markers);markerSerial=timelineMarkers.reduce((max,m)=>Math.max(max,m.id),0);markerColorSerial=Math.max(markerSerial,timing.markerColorSerial??0);
 releaseShiftEdit();offset=Math.max(0,timing.offset);specCue=false;editCursor=timing.editCursor;timelineTrackSelection=null;setSelection([]);
 instrumentalImportUsed=timing.instrumentalImportUsed??!!instrumentalTrack()?.clips.length;
 gridOrigin=timing.gridOrigin;gridPinned=timing.gridPinned;gridPinAt=timing.gridPinAt;
 beatMap=timing.beatMap;beatMapZero=timing.beatMapZero;barOneEstablished=timing.barOneEstablished??(!!beatMap||gridPinned||gridOrigin!==0||instrumentalImportUsed);followBeat=timing.followBeat;userMeterSet=timing.userMeterSet;userTempoSet=timing.userTempoSet??(setup.bpm!==120||barOneEstablished);
 offerGrid(null);snap=timing.snap;$('snap').setAttribute('aria-pressed',String(snap));$('snap').textContent=snap?'Snap on':'Snap off';
 $('bpm').value=setup.bpm;committedTimelineBpm=bpm();restoreSessionMeter(setup.meter);lastMeterUnit=sig()[1];
 $('zoom').value=limit(timing.zoom,zoomStops[0],zoomStops.at(-1));fitView=timing.fitView;
 timelineOpenEnd=Math.min(86400,Math.max(offset,editCursor??0));
 offset=limit(offset,0,end());editCursor=editCursor===null?null:limit(editCursor,0,end());
 selectedDeskSend.clear();deskFadersFlipped.clear();currentProject=row??{id:null,name:data.name};projectSavedStamp=row&&!row.draft&&!recoveryOverlay?projectStamp():null;resetRecoveryWorkspace(row,{preserveJournal:recoveryOverlay});setTabRecoveryBase(overlayBase?.row??row,null,overlayBase?.data??data);
 if(keepRecoveryPointer)recoveryRepairReview={stamp:projectStamp()};
 if(row||checkpoint)sessionJournal.note(row?.draft?'Recovered':'Opened',row?.draft?'Opened the browser recovery copy':'Opened a session',currentLogSnapshot());
 if(checkpoint)rememberDraftIntent(recoveryDraftId);
 else if(!keepRecoveryPointer)rememberProjectTab(row);
 draw();$('scroll').scrollLeft=$('scroll').scrollTop=0;
 const saved=checkpoint?(projectMessage.textContent='Saving a recovery copy in this browser…',await saveLocalRecovery({duringOpen:true,force:recoveryOverlay})):false;
 closeProjectHub();
 status(data.name+' opened'+(row||saved?' · saved in this browser.':' · Draft not saved; use File → Save.'));
 if(arranged().length)prewarmPlayback();
 if(row)void markRecent(row).catch(()=>{});
 if(!keepRecoveryPointer&&stemGridInput().tracks.length>=2){trackoutAnalysisPending=true;setTimeout(()=>{if(trackoutAnalysisPending&&!running)void analyzeTrackouts();},1100);}
}
function blankDraftProject(){
 const tracks=[{...stripData(1,'Instrumental','track'),format:'auto',gain:1},{...stripData(2,'Track 2','track'),format:'mono',gain:1}];
 return {name:'Unsaved Session',setup:captureTemplate({tracks,auxes:[],buses:[],main:stripData('main','Master','main'),bpm:120,meter:'4/4'}),clips:[[],[]],details:{},timing:{gridOrigin:0,gridPinned:false,gridPinAt:null,beatMap:null,beatMapZero:0,followBeat:true,userTempoSet:false,snap:true,offset:0,editCursor:null,zoom:92,fitView:false}};
}
function prepareZipRecovery(list){
 if(recoveryRepairReview||list.length!==1||!isStemZip(list[0])||tracks.some(t=>t.clips.length))return;
 const epoch=recoveryEpoch,id=recoveryDraftId;
 recoveryUi(null);
 void stageLocalZipRecovery(id,list[0],projectDetails).then(row=>{
  if(row&&epoch===recoveryEpoch&&!recoveryStamp){rememberProjectTab(row);recoveryUi(null);}
 }).catch(()=>{
  if(epoch===recoveryEpoch&&!recoveryStamp)recoveryUi('Archive not saved yet');
 });
}
async function loadProject(input){
 if(projectBusy)return;projectBusy=true;projectMessage.textContent='Reading the session…';
 try{
  let fallbackRevision=input.revision??null,firstError=null,stored;
  const meta=input.id?(await listLocalSessions()).find(v=>v.id===input.id):null;
  const load=async revision=>{
   const version=input.file?{row:null,blob:input.file}:await readLocalSession(input.id,{recoverDraft:true,revision});
   if(version.queuedZip)return version;
   const data=await unpackSession(version.blob,{decode:(f,{rate}={})=>decodeFile(f,{stem:true,archiveRate:rate}),progress:(i,n)=>{projectMessage.textContent='Loading audio '+i+' of '+n+'…';}});
   return {...version,data};
  };
  try{stored=await load(fallbackRevision);}catch(e){firstError=e;}
  if(!input.file&&!input.revision&&(!stored||stored.data?.recovery)){
   const partial=stored;
   for(const prior of meta?.draftHistory??[]){
    try{const earlier=await load(prior.revision);if(earlier.data&&!earlier.data.recovery){stored=earlier;fallbackRevision=prior.revision;break;}}catch{}
   }
   stored??=partial;
  }
  if(!stored)throw firstError??Error('Could not read session.');
  let {row}=stored;let parsed=stored.data;const {queuedZip,pendingImport,pendingImportMissing}=stored;let recoveryOverlay=false,overlayBase=null;
  if(queuedZip){
   await installProject(blankDraftProject(),row);
   recoveryUi('Recovering saved archive…');
   await importFiles([queuedZip]);
   return {opened:true,name:row.name};
  }
  if(input.restoreJournal&&!input.revision&&!input.file&&!fallbackRevision&&!parsed.recovery&&!pendingImport&&!pendingImportMissing){
   const journal=readTabEditJournal();
   const tab=(()=>{try{return sessionStorage.getItem(TAB_SAVED_PROJECT);}catch{return null;}})();
   // A matching tab draft ID alone does not authorize replay onto a different session.
   const sameWorkspace=journal?.base&&(journal.base.id===row.id||row.draft&&row.workspaceBaseId===journal.base.id&&journal.draftId===row.id);
   if(sameWorkspace&&journal.time>=row.saved&&(journal.draftId===recoveryDraftId||journal.base.id===tab)){
    try{
     let base=parsed,baseRow=row;
     if(journal.base.id!==row.id||journal.base.revision!==(row.revision??null)){
      const source=await readLocalSession(journal.base.id,{recoverDraft:true,revision:journal.base.revision});
      baseRow=source.row;base=await unpackSession(source.blob,{decode:(f,{rate}={})=>decodeFile(f,{stem:true,archiveRate:rate})});
     }
     if(base.recovery||baseRow.saved!==journal.base.saved||(baseRow.revision??null)!==journal.base.revision)throw Error('Checkpoint baseline changed.');
     parsed=await restoreLocalEditCheckpoint(journal,base);recoveryOverlay=true;overlayBase={row:baseRow,data:base};
    }catch{ /* Keep the last intact committed manifest; no partial promotion. */ }
   }
  }
  const cached=row?.id?readSessionPreview(row.id,row.saved):Promise.resolve(null);
  const preview=await Promise.race([cached,new Promise(resolve=>setTimeout(()=>resolve(null),140))]);
  // A repaired draft opens as a new local copy rather than writing back
  // into the incomplete row. Its original parts remain available to recover.
  const review=!!parsed.recovery||!!fallbackRevision;
  // An imported .dub session already has a name. List it as a named local
  // save after validating the full file, rather than only making a draft.
  if(input.file&&!review){
   try{row=await writeLocalSession(null,parsed.name,input.file,sessionDetails(parsed.details,parsed.setup.tracks.length));}
   catch{} // A full/blocked catalog must not prevent opening the selected file.
  }
  await installProject(parsed,review?null:row,preview,{keepRecoveryPointer:review,checkpoint:!!input.file&&!row||recoveryOverlay,recoveryOverlay,overlayBase});
  if(fallbackRevision){
   const text='Opened an earlier intact local version · '+new Date(row.saved).toLocaleString()+'. Latest copy untouched. Use File → Save As to keep this version.';
   recoveryRepairNotice=text;recoveryUi(text);status(text);sessionJournal.note('Recovered',text,currentLogSnapshot());
  }
  if(!review&&pendingImport){
   recoveryImportStaged=true;recoveryUi('Recovering selected audio files…');
   if(tracks.some(t=>t.id===pendingImport.activeId))active=pendingImport.activeId;
   const target=pendingImport.targetMode==='new'?null:pendingImport.targetMode==='id'?pendingImport.targetId:undefined;
   await importFiles(pendingImport.files,target,pendingImport.dropAt??null,{resumePending:true});
  }else if(!review&&pendingImportMissing){
   recoveryRepairNotice='Some pending import files are missing. Previous saved audio is intact.';recoveryUi(recoveryRepairNotice);status(recoveryRepairNotice);
  }
  if(parsed.recovery){
   const {skipped,adjusted,decoderChanges,missingClips}=parsed.recovery;
   const warnings=[];
   if(skipped)warnings.push(skipped+' '+(skipped===1?'clip could':'clips could')+' not be recovered');
   if(adjusted)warnings.push(adjusted+' '+(adjusted===1?'clip was':'clips were')+' shortened to the available audio');
   if(!warnings.length&&decoderChanges)warnings.push('stored audio was decoded again');
   const text='Partial recovery'+(warnings.length?' · '+warnings.join(' · '):'')+'. Original untouched. Use File → Save As or download a session backup to keep this copy.';
   recoveryRepairNotice=text;recoveryUi(text);status(text);sessionJournal.note('Recovered',text+(missingClips?.length?' Missing: '+missingClips.join('; ')+'.':''),currentLogSnapshot());
  }
  return {opened:true,name:parsed.name,repaired:review};
 }catch(e){
  const error=e?.message||'Session could not be opened.';
  if(!input.quietFailure){
   $('projectHubTitle').textContent='Could not open session';projectMessage.textContent=error;$('projectOpenActions').hidden=false;
  }
  return {opened:false,error};
 }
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
 const next=()=>{showProjectHub('loading','Opening Session','Loading the session on this device.');void loadProject(input);};
 if(projectMode==='start'){next();return;}
 needProjectLeave(next,'Opening another session replaces the one on screen.');
}
async function clearWorkspaceCursor(reload=true){
 projectLeaving=true;
 try{if(recoveryWrite)await recoveryWrite.catch(()=>{});await writeRecoveryCursor(null);}
 catch{projectLeaving=false;status('Could not commit the new workspace. Keep this session open and try again.');return;}
 rememberProjectTab(null);resetRecoveryWorkspace();
 if(reload)location.reload();else{projectLeaving=false;closeProjectHub();status('New Session · ready');}
}
function newBlankProject(){
 if(projectMode==='start'){void clearWorkspaceCursor(false);return;}
 needProjectLeave(()=>void clearWorkspaceCursor(),'A new session starts with a blank workspace.');
}
$('projectNew').onclick=newBlankProject;
$('projectNewFile').onclick=()=>{if(!quietProjectAction())return;needProjectLeave(()=>void clearWorkspaceCursor(),'A new session starts with a blank workspace.');};
$('projectAllOpen').onclick=()=>{const value=$('projectAll').value;if(value){const [id,revision]=value.split('|');requestProjectOpen({id,revision});}};
$('projectImportBtn').onclick=()=>$('projectImportFile').click();
let sessionFilePick=0;
$('projectImportFile').onchange=async e=>{
 const file=e.target.files?.[0],pick=++sessionFilePick;
 e.target.value='';
 if(!file)return;
 try{
  await checkDubSessionFile(file);
  if(pick===sessionFilePick&&projectHub.open)requestProjectOpen({file});
 }catch(error){
  if(pick!==sessionFilePick)return;
  if(projectHub.open)projectMessage.textContent=error.message;
  else status(error.message);
 }
};
$('projectHubClose').onclick=()=>{if(!projectBusy)closeProjectHub();};
$('projectRecoverLatest').onclick=$('projectOpenRecover').onclick=requestLatestRecovery;
$('projectOpenBack').onclick=()=>{if(!projectBusy)void openProjectHub();};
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
 needProjectLeave(async()=>{
  if(cloudProjectEndpoint){
   try{await cloudProjectAction('end');}catch(e){status(e.message);return;}
  }
  projectLeaving=true;try{if(recoveryWrite)await recoveryWrite.catch(()=>{});await writeRecoveryCursor(null);}catch{projectLeaving=false;status('Could not commit the workspace exit. Try again.');return;}rememberProjectTab(null);location.href='./sessions.html?v=jan1-tune-feature-r1';
 },cloudProjectEndpoint?'Quit ends this test and clears uploaded stems unless saved.':'Quit Session opens the separate Sessions page.');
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
addEventListener('beforeunload',e=>{
 if(projectLeaving)return;
 const stamp=projectStamp();
 if(recoveryRepairReview){
  if(recording||pendingQuickCuts.size||stamp!==recoveryRepairReview.stamp){e.preventDefault();e.returnValue=true;}
  return;
 }
 const hasClipEdits=(durableRecoveryHadClips||tracks.some(t=>t.clips.length))&&(!stamp||stamp!==recoveryStamp&&stamp!==projectSavedStamp);
 const journaled=persistTabEditJournal(true);
 if(recording||pendingQuickCuts.size||importing&&!recoveryImportStaged||hasPendingRecoveryMedia()&&!recoveryImportStaged||hasClipEdits&&!journaled&&!recoveryImportStaged){
  void saveLocalRecovery();e.preventDefault();e.returnValue=true;
 }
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
function transportPause(){if((!running&&!recording)||saving||recStarting)return;stopTouchCoast();stop();if(!saving)status('Paused at '+clockTime(offset));}
function transportStop(){
 releaseShiftEdit();
 const take=recording,takeStart=take?.at;
 if(take&&saving)return;
 stopTouchCoast();stop();
 if(Number.isFinite(takeStart)){loc(takeStart);revealScrubTime(takeStart);}
 else{loc(0);$('scroll').scrollLeft=0;status('Stopped · returned to start.');}
}
async function transportPlay(){
 if(running||recording||saving||recStarting)return;
 if(importing){status('Finish importing before playback starts.');return;}
 const ticket=++playGeneration;playStartPending=ticket;syncPlayButton();status('Starting playback…');
 $('previewAudio').pause();pauseViewer();
 let preparingHistory=false;
 try{
  const micReady=!!worklet&&micActive()&&hasMicArm();
  const ctx=await init(micReady);
  if(ticket!==playGeneration||running||recording||saving||recStarting)return;
  // Explicit ordinary Play may safely clear an orphaned audition monitor mute.
  // This is not a user channel gain; never override an active audition or capture.
  if(compareMonitor&&!activeCompareAudition&&!micReady&&!micActive()&&!playableQuickInputs()){
   compareMonitor.gain.cancelScheduledValues(ctx.currentTime);
   compareMonitor.gain.setValueAtTime(1,ctx.currentTime);
  }
  // Only a playback pass with an armed input needs the Quick Punch spool.
  // If it is unavailable, keep the existing fallback to ordinary playback.
  if(playableQuickInputs()&&!(loopEnabled&&validLoop())&&!quickPrintReady.has(ctx)){
   let timer;
   try {await Promise.race([preparePrintModule(ctx),new Promise(resolve=>{timer=setTimeout(resolve,3000);})]);}
   catch {} finally {clearTimeout(timer);}
  }
  if(ticket!==playGeneration||running||recording||saving||recStarting)return;
  const clips=arranged().filter(c=>!c.buffer.midiNotesOnly);
  if(!clips.length){if(engine(offset)&&running)status('Now playing');return;}
  const tail=Math.max(...clips.map(c=>c.at+clipTime(c)));
  const prior=offset;
  if(loopEnabled&&validLoop()){if(!engine(prior)||!running)return;status('Playing loop · '+clockTime(loopStart,3)+' – '+clockTime(loopEnd,3));return;}
  if(prior>=tail-1e-6){status('No audio after the playhead. Move it back or press Stop to return to the start.');return;}
  // Clip edits change what is scheduled, never where Play starts.
  const audible=playable(),next=audible.reduce((at,c)=>c.at+clipTime(c)>prior?Math.min(at,Math.max(prior,c.at)):at,Infinity);
  let seeds=[],startAt=prior;
  if(prior>0&&!micReady&&!playableQuickInputs()){
   const rate=ctx.sampleRate,quantized=Math.round(prior*rate)/rate,targets=directTuneTargets(routingData(),rate,quantized);
   if(targets.length){
    preparingHistory=true;status('Starting playback…');
    startAt=quantized;seeds=await prepareDirectTuneSeek(routingData(),rate,startAt);
    if(ticket!==playGeneration||running||recording||saving||recStarting||offset!==prior)return;
    const latest=directTuneTargets(routingData(),rate,startAt);
    if(latest.length!==seeds.length||latest.some((row,i)=>row.key!==seeds[i].key||row.id!==seeds[i].id||row.slot!==seeds[i].slot||row.type!==seeds[i].type))throw Error('Playback settings changed. Tap Play to retry.');
   }
  }
  if(seeds.length){if(!await engine(startAt,null,seeds)||ticket!==playGeneration||audio!==ctx||!running){if(ticket===playGeneration&&audio===ctx&&!running)status('Playback could not start. Tap Play to retry.');return;}}else if(!engine(startAt)||!running){if(ticket===playGeneration&&audio===ctx&&!running)status('Playback could not start. Tap Play to retry.');return;}
  if(complexTuneHistoryCount(routingData(),ctx.sampleRate,startAt)){status('Playing · some effects restarted at this position.');return;}
  status(!audible.length?'Playing silently · raise a fader or check Mute and Solo.':
   Number.isFinite(next)&&next>prior+1e-6?'Playing from the playhead · audio starts at '+clockTime(next)+'.':'Now playing');
 }catch(e){if(ticket===playGeneration)status(preparingHistory?'Playback could not start. Tap Play to retry.':e.message||'Playback could not start');}
 finally{if(playStartPending===ticket){playStartPending=null;syncPlayButton();renderStatus();}}
}
function cancelPendingPlayback(){
 if(playStartPending===null)return false;
 playGeneration++;playStartPending=null;syncPlayButton();status('Playback start canceled.');return true;
}
// Pointer and both keyboard surfaces share exactly the same command.
function requestTransportToggle(target=null){
 if(saving||recStarting)return;
 if(running||recording){transportPause();return;}
 if(importing){playAfterImport=!playAfterImport;syncPlayButton();if(playAfterImport)prewarmPlayback();status(playAfterImport?'Play queued for when import finishes.':'Queued playback canceled.');return;}
 if(cancelPendingPlayback())return;
 if(target?.id==='import')importTransportFocus();void transportPlay();
}
function prewarmPlayback(){
 if(recording||recStarting||saving||micLoading||micActive()||audio?.state==='running')return;
 if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;
 void init().catch(()=>{});
}
$('play').addEventListener('pointerdown',()=>{if(arranged().length||metroEnabled)prewarmPlayback();});
function releaseTransportTap(event){
 if(!(event.detail>0||event.pointerType))return;
 const focused=document.activeElement;
 if(focused===$('play')||focused===$('stop'))focused.blur();
}
$('play').onclick=e=>{releaseTransportTap(e);requestTransportToggle();};
$('stop').onclick=e=>{releaseTransportTap(e);transportStop();};
$('loopStartHere').onclick=()=>{setLoopBoundary('start');closeCommands();};
$('loopEndHere').onclick=()=>{setLoopBoundary('end');closeCommands();};
$('loopPlayback').onclick=()=>{setLoopEnabled(!loopEnabled);closeCommands();};
$('loopClearMarks').onclick=()=>{clearLoopMarks();closeCommands();};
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
 paintMetroMotion(performance.now());paint();wakeSessionClock();
};
$('snap').onclick=()=>{snap=!snap;$('snap').setAttribute('aria-pressed',snap);$('snap').textContent=snap?'Snap on':'Snap off';syncEditRail()};
function syncMarkerVisibilityButton(){const el=$('markerVisibility');el.setAttribute('aria-pressed',String(showSessionMarkers));el.textContent=showSessionMarkers?'Markers on':'Markers off';}
syncMarkerVisibilityButton();
$('markerVisibility').onclick=()=>{showSessionMarkers=!showSessionMarkers;try{localStorage.setItem('dub-session-markers-visible',String(showSessionMarkers))}catch{}syncMarkerVisibilityButton();paintSessionMarkerFlags();status(showSessionMarkers?'Markers visible':'Markers hidden · positions kept');};

let lastMeterUnit=sig()[1];
// A manual tempo edit changes the grid, not clip positions or sample rates.
function captureTempoAnchor(previousBpm){
 const sc=$('scroll'),oldStep=60/previousBpm*4/sig()[1];
 const index=t=>mapped()?mappedIndexAt(beatMap,t,oldStep)-beatMapZero:(t-gridOrigin)/oldStep;
 const left=transportScale>0?sc.scrollLeft/transportScale:0;
 return {play:running||recording?null:index(offset),edit:editCursor===null||shiftEditAnchor!==null||recording?null:index(editCursor),left:rulerMode==='bars'?index(left):null,leftTime:left};
}
function restoreTempoAnchor(anchor){
 if(!anchor){draw();return;}
 const time=i=>limit(beatAt(i),0,end());
 if(anchor.play!==null){offset=time(anchor.play);timelineEnded=false;specSeekAt=offset;viewerEpoch++;}
 if(anchor.edit!==null)editCursor=time(anchor.edit);
 draw();
 if(!fitView&&shiftEditAnchor===null){
  const sc=$('scroll'),left=anchor.left===null?anchor.leftTime:time(anchor.left);
  stopTouchCoast();sc.scrollLeft=Math.max(0,left*transportScale);clipPlayhead(sc);
 }
}
function tempoUndoState(){return {value:committedTimelineBpm,origin:gridOrigin,map:beatMap,zero:beatMapZero};}
$('bpm').onchange=()=>{
 const next=bpm(),changed=next!==committedTimelineBpm;
 const anchor=changed?captureTempoAnchor(committedTimelineBpm):null;
 if(changed&&editOK())pushEditHistory({tempo:tempoUndoState()});
 $('bpm').value=committedTimelineBpm=next;
 if(changed){
  userTempoSet=true;
  // Keep beat zero unchanged when detaching a detected map for manual BPM.
  if(mapped())gridOrigin=mappedBeatAt(beatMap,beatMapZero,60/next*4/sig()[1]);
  tempoEdit++;beatMap=null;beatMapZero=0;
 }
 if(metroPractice!==null)metroPractice=audio.currentTime+.022;
 metronome.clear();tickMetro();recordDubCorrection();restoreTempoAnchor(anchor);
};
$('meter').onchange=()=>{
 const previous=lastMeterUnit;lastMeterUnit=sig()[1];meterEdit++;userMeterSet=true;
 if(lastMeterUnit!==previous){beatMap=null;beatMapZero=0;}
 if(metroPractice!==null)metroPractice=audio.currentTime+.022;
 metronome.clear();tickMetro();recordDubCorrection();draw();
};
function beatStatus(text,state,label){
 const out=$('analysis');out.textContent=text;out.title=text;out.setAttribute('aria-label',text);out.dataset.state=state;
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
 if(feedbackOn&&r?.identity&&p.option!=='cursor'&&!/^(tempo|meter|family)-/.test(p.option))choices[r.identity]={option:p.option,bpm:p.bpm,meter:p.meter};
 const total=(Number.isSafeInteger(data.total)?data.total:0)+1;
 try{localStorage.setItem(localGridChoiceKey,JSON.stringify({total,choices}));}catch{}
 return total;
}
function commitActiveGrid(p){
 originEdit++;tempoEdit++;meterEdit++;barOneEstablished=true;gridOrigin=p.at;beatMap=p.map;beatMapZero=p.zero??0;followBeat=true;gridPinned=true;gridPinAt=p.at;
 $('bpm').value=p.bpm;committedTimelineBpm=bpm();
 if([...$('meter').options].some(o=>o.value===p.meter)){$('meter').value=p.meter;lastMeterUnit=sig()[1];}
 metronome.clear();
}
function applyBeatResult(result){
 pendingBeat=null;
 result=recallGridCorrection(result);
 const {bpmValue,meterValue,source,name,run,meterEstimated}=result;
 // Deferred candidates must still belong to exactly the unchanged clip.
 if(result.sourceValid&&!result.sourceValid()){beatStatus('Audio changed during analysis; analyze the current source again.','unclear');buttons();return;}
 // Only a fresh, untouched session can automatically adopt strong evidence.
 // Existing/manual grids remain protected even if the candidate is strong.
 const state={editOK:editOK(),recording,running,gridPinned,barOneEstablished,userMeterSet,userTempoSet,tempoEdit,meterEdit,originEdit};
 const reason=autoGridHoldReason(result,state);
 const safe=reason===null;
 // A confidently verified fresh grid should take effect once playback stops,
 // not be silently discarded just because the analysis finished mid-song.
 const deferred=running&&canAutoLockGrid(result,{...state,running:false});
 if(deferred)pendingBeat=result;
 offerGrid(result);
 const selected=safe?resolveGridChoice(result,'0'):null;
 if(selected){commitActiveGrid(selected);gridOffer.needsBarOneReview=false;$('reviewGrid').textContent='Compare Grids';}
 const family=result.tempoFamily;
 const familyText=family?' · Pulse options '+family.lower.bpm+' / '+family.higher.bpm+' BPM (octave unresolved)':'';
 const timing=(selected?' · Grid locked':deferred?' · Verified grid queued until Stop':' · Active grid unchanged: '+(reason||'Review the candidate'))+' · Bar 1 at '+clockTime(beatAt(0),3)+(gridOffer?' · Compare Grids':'');
 beatStatus(bpmValue?name+' · '+bpmValue+' BPM'+(source==='windows'||result.shortPulse?' estimated':'')+(source==='dub-original'?' · original file':source==='dub-clip-excerpt'?' · clip excerpt':'')+' · '+(meterValue?(meterValue+(meterEstimated?' estimated':'')):'meter unclear')+(result.recalled?' · your saved start is available to review':'')+familyText+timing:name+' · tempo unclear; try a steady section of at least 6 seconds',bpmValue?'done':'unclear',run?'Analyze Again':'Analyze Beat');
 if(bpmValue){const out=$('analysis');const short=selected?'Grid locked · '+bpmValue+' BPM':deferred?'Grid queued · '+bpmValue+' BPM':('Detected '+bpmValue+' BPM · active '+bpm()+' · review');out.textContent=short;}
 if(selected)status('Grid locked · '+bpmValue+' BPM.');
 else if(deferred)status('Grid queued · '+bpmValue+' BPM · Stop to apply.');
 else if(reason)status(bpmValue?'Grid not applied · Compare Grids.':reason);
 if(gridOffer)gridOffer.holdReason=reason;
 tickMetro();draw();
}
function candidateClock(at,values,step,count,zero=0){
 const have=values?.length>=2;
 return {beatAt:i=>have?mappedBeatAt(values,i+zero,step):at+i*step,
  indexAt:t=>have?mappedIndexAt(values,t,step)-zero:(t-at)/step,count};
}
function makeCandidateLines(clock,endTime,startTime=0){
 const minor=[],major=[],first=Math.ceil(clock.indexAt(startTime));
 for(let i=first;i<Math.min(first+16000,Math.ceil(clock.indexAt(endTime))+1);i++){
  const at=clock.beatAt(i);if(at>=startTime)(i%clock.count===0?major:minor).push(Math.round(at*px())+.5);
 }return {minor,major};
}
function offerGrid(r){
 closeGridReview(false);gridOffer=r?.bpmValue&&Number.isFinite(r?.suggested)?r:null;
 if(gridOffer)gridOffer.needsBarOneReview=gridOffer.downbeat!==true;
 const button=$('reviewGrid');button.hidden=!gridOffer;button.textContent=gridOffer?.tempoFamily?'Compare Grids · two pulse rates':gridOffer?.needsBarOneReview?'Compare Grids · Bar 1 needs a tap':'Compare Grids';renderStatus();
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
 if(option==='family-low'||option==='family-low-other'||option==='family-high'){
  const f=r.tempoFamily?.[option==='family-high'?'higher':'lower'];
  if(!f)return null;
  // Audition measured section consensus, not a confirmed musical meter or Bar 1.
  const lattice=r.tempoFamily?.lattice,chosenMeter=f.meter||(meter.endsWith('/4')?meter:'4/4'),[beats,den]=chosenMeter.split('/').map(Number);
  const tempo=lattice?(option==='family-high'?lattice.bpm:lattice.bpm/2):f.bpm,alt=60/tempo*4/den;
  let at=r.suggested;
  if(lattice&&Number.isFinite(r.shift)){const reference=r.shift+lattice.phase,p=60/lattice.bpm;at=reference+Math.round((r.suggested-reference)/p)*p;if(option==='family-low-other')at+=p;}
  return {option,at,map:null,zero:0,meter:chosenMeter,bpm:tempo,family:true,measuredSubdivision:!!lattice,clock:candidateClock(at,null,alt,beats)};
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
 $('gridHint').textContent='Cyan: '+gridPreview.bpm+' BPM · '+gridPreview.meter+(gridPreview.family?(gridPreview.measuredSubdivision?' (subdivision phase measured; meter and Bar 1 provisional) · Reference ':' (pulse option; phase, meter and Bar 1 provisional) · Reference '):' · Bar 1 ')+signedGridTime(gridPreview.at)+' · turn on the metronome to audition. The active grid stays in place until you switch.'+(gridOffer?.holdReason?' · '+gridOffer.holdReason:'');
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
 if(gridOffer.tempoFamily){for(const [option,key] of [['family-low','lower'],['family-high','higher']]){const f=gridOffer.tempoFamily[key];items.push([option,f.bpm+' BPM · '+f.sections+' sections'+(f.meter?' · '+f.meter+' suggested':' · meter unclear')]);}if(gridOffer.tempoFamily.lattice)items.push(['family-low-other','Lower pulse · alternate phase']);}
 for(const [option,label] of [['tempo-half','Half tempo'],['tempo-double','Double tempo']]){const p=resolveGridChoice(gridOffer,option);if(p)items.push([option,label+' · '+p.bpm+' BPM']);}
 if(gridOffer.recalled)items[0][1]='Your saved start';
 else if(gridOffer.compareBeatIndex!=null)items[0][1]='First detected beat (bar 1 unconfirmed)';
 else if(gridOffer.suggestionMeasured&&!gridOffer.downbeat)items[0][1]='Grid phase (bar 1 unconfirmed)';
 for(const meter of ['3/4','4/4','6/8']){const option='meter-'+meter;if(resolveGridChoice(gridOffer,option))items.push([option,meter+(meter==='6/8'?' · compound pulse':' · keep beat spacing')]);}
 const s=$('gridChoice');s.replaceChildren(...items.map(([v,name])=>{const o=E('option');o.value=v;o.textContent=name;return o;}));
 const remembered=localLearnedGrid(gridOffer)?.option;
 s.value=items.some(([v])=>String(v)===remembered)?remembered:'0';gridCompareAnchor=null;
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
const DUB_ANALYSIS_FILE_LIMIT=25*1024**2;
function originalForDub(c){
 if(c.original?.size&&c.original.size<=DUB_ANALYSIS_FILE_LIMIT)return c.original;
 const b=c.buffer,start=Math.floor(sourceTime(c)*b.sampleRate),k=Math.min(2,b.numberOfChannels);
 const available=Math.min(b.length-start,Math.ceil(clipTime(c)*b.sampleRate));
 const n=Math.min(available,b.sampleRate*60,Math.floor((DUB_ANALYSIS_FILE_LIMIT-44)/(k*2)));
 if(n<1)throw Error('There is no audio in this clip to analyze.');
 const base=String(c.name||'Dub selection').replace(/\.[a-z0-9]{1,6}$/i,'');
 return new File([pcm16(Array.from({length:k},(_,i)=>b.getChannelData(i).subarray(start,start+n)),b.sampleRate)],base+' — '+(n<available||c.original?'analysis excerpt':'analysis clip')+'.wav',{type:'audio/wav'});
}
let dubTimer;
function dubWorker(){return analysisWorker??=new Worker('./dub-exact-worker.js?v=64',{type:'module'});}
function warmDub(){
 if(analysisWorker||beatBusy)return;
 try{
  const w=dubWorker();
  w.addEventListener('error',()=>{if(!beatBusy&&analysisWorker===w){w.terminate();analysisWorker=null;}},{once:true});
  w.postMessage({warm:true});
 }catch{}
}
async function beatCheck(c,manual=false,instrumentalInput=null){
 const ticket=++analysisTicket,bpmWas=tempoEdit,meterWas=meterEdit,originWas=originEdit, name=c.name||'Audio clip',run=manual?++analysisRun:0;
 clearTimeout(dubTimer);lastDub=null;if(beatBusy&&analysisWorker){analysisWorker.terminate();analysisWorker=null;}pendingBeat=null;
 const fail=message=>{if(ticket!==analysisTicket)return;clearTimeout(dubTimer);beatBusy=false;analysisWorker?.terminate();analysisWorker=null;beatStatus(message+' No estimate substituted.','unclear');if(manual)status('Could not analyze this audio.');buttons();setTimeout(nextCopy,0)};
 try{
  const file=c.generatedAnalysisFile??originalForDub(c),original=file===c.original,excerpt=!original&&!c.generatedAnalysisFile&&Boolean(c.original||clipTime(c)>60);
  if(!file.size||file.size>DUB_ANALYSIS_FILE_LIMIT)throw Error('Dub analyzes audio files up to 25 MB.');
  const partial=excerpt&&(file.size-44)/(Math.min(2,c.buffer.numberOfChannels)*2)+1<clipTime(c)*c.buffer.sampleRate;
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
   if(instrumentalInput&&!instrumentalInput()){
    beatBusy=false;beatStatus('Instrumental changed during analysis.','unclear');buttons();setTimeout(nextCopy,0);return;
   }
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
   ensureSessionMeterOption(meterValue);
   $('analysis').title=[file.name,file.size+' bytes',(original?'Original file':excerpt?'Clip excerpt':'Recorded take'),r?.tempo_model||'Dub',r?.bpm==null?'Raw BPM unclear':'Raw BPM '+(r.rawBpm??r.bpm)+(r.compoundPulse?' dotted-quarter pulse':''),Number.isFinite(r?.gridAnalysisSeconds)?'Grid scanned '+clockTime(r.gridAnalysisSeconds):null,r?.modelCoverage?'Tempo/meter windows '+r.modelCoverage.read+'/'+r.modelCoverage.windows:null].filter(Boolean).join(' · ');
   lastDub={bpm:bpmValue,meter:meterValue,model:r?.tempo_model||'dub-original',feedbackId:Math.random().toString(36).slice(2)};
   beatBusy=false;setTimeout(nextCopy,0);const sourceSnapshot=current?{id:clipId(current),buffer:current.buffer,at:current.at,from:sourceTime(current),length:clipTime(current)}:null;
   const sourceValid=()=>c.generatedAnalysisFile?c.sameGridInputs():!!sourceSnapshot&&(!instrumentalInput||instrumentalInput())&&arranged().some(v=>clipId(v)===sourceSnapshot.id&&v.buffer===sourceSnapshot.buffer&&v.at===sourceSnapshot.at&&sourceTime(v)===sourceSnapshot.from&&clipTime(v)===sourceSnapshot.length);
   const found={instrumentalAuto:!!instrumentalInput,manualApply:manual&&!c.generatedAnalysisFile,sourceValid,shortPulse:r?.shortPulse===true,compareBeatIndex,identity,feedbackFile:original?file:null,shift,bpmValue,meterValue,origin,bpmWas,meterWas,originWas,map,fullMap,barBeatIndex,gridReason:grid?.uncertain?grid.reason:partial?'Only part of this clip was analyzed':null,name:original?file.name:name,run,suggested:suggested??current?.at??c.at,suggestionMeasured:suggested!==null,clockFit:grid?.clockFit??null,downbeat:!!grid?.downbeat,source:c.generatedAnalysisFile?'dub-all-trackouts':original?'dub-original':excerpt?'dub-clip-excerpt':'dub-recorded-take',meterEstimated:r?.experimental_preview?.confidence==='estimated',meterConfidence:r?.experimental_preview?.confidence??null,meterCorroborated:Number.isInteger(r?.beats_per_bar)&&meterValue===r.beats_per_bar+'/4',gridLock:grid?.lock??null,modelCoverage:r?.modelCoverage??null,tempoFamily:r?.tempoFamily??null,
    completeSource:compatible&&!partial&&sourceTime(current)<=.001&&Math.abs(clipTime(current)-current.buffer.duration)<.03};
   if(recording){pendingBeat=found;beatStatus(bpmValue?name+' · '+bpmValue+' BPM · ready to review after recording':name+' · tempo unclear','done','Analyze Again');buttons();}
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
 if(importing||recording||saving||importHdPriority&&!force){if(force){stemGridResult={error:'Finish importing or recording first.'};paintStemGrid();}return;}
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
 if(importing||recording||saving||importHdPriority||dragging||(running&&!stemGridDialog.open&&deferHeavyMasterOverview())){stemGridTimer=setTimeout(runStemGridAudit,650);return;}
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
// Focus follows the pointer without a keyboard ring. The marker lives on
// the workspace and whichever control has focus; a real key restores it.
function clearViewerPointerFocus(){
 viewerDock.removeAttribute('data-viewer-pointer-focus');
 for(const el of viewerDock.querySelectorAll('[data-viewer-pointer-focus]'))el.removeAttribute('data-viewer-pointer-focus');
}
function markViewerPointerFocus(el){
 if(el instanceof Element&&viewerDock.contains(el))el.setAttribute('data-viewer-pointer-focus','');
}
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest?.('#dubViewDock,#dubViewBtn')||e.target.closest?.('#dubMixerConsole,#dubChannelStrip'))return;
 clearViewerPointerFocus();
 viewerDock.setAttribute('data-viewer-pointer-focus','');
 markViewerPointerFocus(document.activeElement);
 markViewerPointerFocus(e.target.closest?.('button,select,input,canvas,svg,iframe,[tabindex]'));
},true);
viewerDock.addEventListener('focusin',e=>{
 if(viewerDock.hasAttribute('data-viewer-pointer-focus'))markViewerPointerFocus(e.target);
},true);
window.addEventListener('keydown',()=>{if(viewerDock.hasAttribute('data-viewer-pointer-focus'))clearViewerPointerFocus();},true);

let viewerEpoch=0,viewerLinked=false,viewerSyncKey="",viewerControlsOff=null;
const viewerView=$('dubDockView'),viewerColor=$('dubDockColor'),viewerListenColor=$('dubDockListenColor');
 try{const value=localStorage.getItem('dubListenPalette');if([...viewerListenColor.options].some(o=>o.value===value))viewerListenColor.value=value;}catch{}
const isScopeView=mode=>mode==='scope'||mode==='scope-trace';
const isWaterfallView=mode=>['depth','depth-waterfall','depth-hybrid'].includes(mode);
const waterfallStyle=$('dubDockWaterfallStyle');
try{const saved=localStorage.getItem('dub-waterfall-style');if(isWaterfallView(saved))waterfallStyle.value=saved;}catch{}
const viewerMenuValue=mode=>isScopeView(mode)?'scope':isWaterfallView(mode)?'depth-surface':mode;
const orbitPanel=$('dubOrbit'),stripPanel=$('dubChannelStrip'),stripSelect=$('viewerStripSelect');
let stripOverride=null,stripKey='';
const viewerLowerMode=$('viewerLowerMode'),viewerFaderBank=$('viewerFaderBank');
const viewerFaderMeters=[],viewerFaders=new Map();
const consolePanel=$('dubMixerConsole'), consoleBank=$('consoleBank'), consoleTransport=$('consoleTransport');
const studioTransport=document.querySelector('.glass-transport'),transportHome=document.createComment('transport home');
studioTransport.before(transportHome);
const consoleControls=new Map(),selectedDeskSend=new Map();
const deskFadersFlipped=new Set();
const deskSendSelected=t=>t.sends[selectedDeskSend.get(t.id)];
const deskHasFlip=t=>deskFadersFlipped.has(t.id)&&!!deskSendSelected(t)?.target;
function writeDeskSendLevel(t,v){
 const index=selectedDeskSend.get(t.id),send=t.sends[index];
 if(!send?.target||!editOK())return;
 send.db=v;router?.setSendLevel(t.id,index,v);queueMasterOverview();scheduleLocalRecovery();
}
let consoleKey='',consolePatchSource=null,consolePatchIndex=null,consoleDragPoint=null,consoleCordFrame=0;
const deskSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
deskSvg.classList.add('desk-cords');deskSvg.setAttribute('aria-hidden','true');
const movingDeskSvg=document.createElementNS(deskSvg.namespaceURI,'svg'),movingDeskPath=document.createElementNS(deskSvg.namespaceURI,'path');
movingDeskSvg.classList.add('desk-cords','desk-drag-cords');movingDeskSvg.setAttribute('aria-hidden','true');movingDeskSvg.append(movingDeskPath);
movingDeskPath.setAttribute('visibility','hidden');movingDeskPath.setAttribute('stroke-width','4.5');
let movingDeskFrame=0,movingDeskBody=null;
const deskReduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const consoleCableColor=t=>/^#[0-9a-f]{6}$/i.test(t?.color??'')?t.color:'#148974';
function deskCordGeometry(a,b,wobbleX=0,wobbleY=0){
 const dx=b[0]-a[0],dy=b[1]-a[1],hang=limit(11+Math.abs(dx)*.13+Math.abs(dy)*.07,12,82);
 const c1=[a[0]+dx*.12+wobbleX*.42,a[1]+hang+wobbleY*.52];
 const c2=[b[0]-dx*.12+wobbleX,b[1]+hang+wobbleY];
 return [a,c1,c2,b];
}
function deskCordD(a,b,x=0,y=0){
 const [,c1,c2]=deskCordGeometry(a,b,x,y);
 return 'M '+a.join(' ')+' C '+c1.join(' ')+' '+c2.join(' ')+' '+b.join(' ');
}
function drawMovingDeskCord(){
 if(!consolePatchSource||!consoleDragPoint){movingDeskBody=null;movingDeskPath.setAttribute('visibility','hidden');return;}
 if(movingDeskFrame)return;
 movingDeskFrame=requestAnimationFrame(now=>{
  movingDeskFrame=0;
  const source=consolePatchSource,point=consoleDragPoint;
  if(!source||!point){movingDeskBody=null;movingDeskPath.setAttribute('visibility','hidden');return;}
  const view=consoleControls.get(source.id),jack=consolePatchIndex===null?view?.patch:view?.sendButtons[consolePatchIndex]?.sendJack;
  const a=deskJackCoords(jack),box=movingDeskSvg.getBoundingClientRect();
  if(!a){movingDeskBody=null;movingDeskPath.setAttribute('visibility','hidden');return;}
  if(!movingDeskBody||movingDeskBody.source!==source||movingDeskBody.index!==consolePatchIndex){
   movingDeskBody={source,index:consolePatchIndex,x:point.x,y:point.y,vx:0,vy:0,px:point.x,py:point.y,whipX:0,whipY:0,time:now-16};
  }
  const spring=movingDeskBody,dt=limit((now-spring.time)/1000,1/240,1/30);
  spring.time=now;
  if(deskReduceMotion.matches){spring.x=point.x;spring.y=point.y;spring.vx=spring.vy=spring.whipX=spring.whipY=0;}
  else{
   const damping=Math.exp(-11.5*dt),drift=Math.exp(-12*dt);
   const dx=point.x-spring.px,dy=point.y-spring.py,strength=limit(Math.hypot(dx,dy)/dt/1250,0,1);
   spring.whipX=limit(spring.whipX*drift-dx*strength*.34,-36,36);
   spring.whipY=limit(spring.whipY*drift-dy*strength*.34,-36,36);
   spring.px=point.x;spring.py=point.y;
   spring.vx=(spring.vx+(point.x-spring.x)*360*dt)*damping;
   spring.vy=(spring.vy+(point.y-spring.y)*360*dt)*damping;
   spring.x+=spring.vx*dt;spring.y+=spring.vy*dt;
  }
  const dx=spring.x-point.x,dy=spring.y-point.y;
  movingDeskPath.setAttribute('d',deskCordD([a[0]-box.left,a[1]-box.top],[point.x-box.left,point.y-box.top],limit(dx*.62+spring.whipX,-64,64),limit(dy*.62+spring.whipY,-64,64)));
  movingDeskPath.setAttribute('stroke',consoleCableColor(source));
  movingDeskPath.setAttribute('visibility','visible');
  if(!deskReduceMotion.matches&&(Math.hypot(dx,dy)>.45||Math.hypot(spring.vx,spring.vy)>4||Math.hypot(spring.whipX,spring.whipY)>.5))drawMovingDeskCord();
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
const deskJackCoords=node=>{if(!node)return null;const r=node.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];};
const committedDeskCords=new Map();
// The committed SVG and its collision geometry share the same layout lifetime.
const deskCordCells=new Map(),DESK_CORD_CELL=128;
function deskCordBounds(points){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
 for(const p of points){l=Math.min(l,p[0]);r=Math.max(r,p[0]);t=Math.min(t,p[1]);b=Math.max(b,p[1]);}
 return {l,r,t,b};
}
function deskCordVisit(l,t,r,b,fn){
 for(let y=Math.floor(t/DESK_CORD_CELL);y<=Math.floor(b/DESK_CORD_CELL);y++)
  for(let x=Math.floor(l/DESK_CORD_CELL);x<=Math.floor(r/DESK_CORD_CELL);x++)fn(x+','+y);
}
function indexDeskCordGeometry(){
 deskCordCells.clear();let order=0;
 for(const e of committedDeskCords.values()){
  if(!e.samples)continue;
  e.queryOrder=order++;
  const bounds=e.bounds??=deskCordBounds([...e.samples,...e.ends.flat()]);
  deskCordVisit(bounds.l,bounds.t,bounds.r,bounds.b,k=>{
   let cell=deskCordCells.get(k);if(!cell)deskCordCells.set(k,cell=[]);cell.push(e);
  });
 }
}
function deskCordsNearBox(l,t,r,b){
 const found=new Set();
 const add=e=>{
  if(found.has(e)||!e.bounds)return;
  const a=e.bounds,x=e.x||0,y=e.y||0;
  if(a.r+Math.max(0,x)<l||a.l+Math.min(0,x)>r||a.b+Math.max(0,y)<t||a.t+Math.min(0,y)>b)return;
  found.add(e);
 };
 deskCordVisit(l,t,r,b,k=>{for(const e of deskCordCells.get(k)??[])add(e);});
 for(const e of deskSwaying)add(e);
 for(const h of deskCableGrab?.members??[])add(h.entry);
 return [...found].sort((a,b)=>a.queryOrder-b.queryOrder);
}
let deskWeaveChanged=false;
function restoreDeskCordStack(){
 if(!deskWeaveChanged)return;
 deskWeaveChanged=false;
 for(const e of [...committedDeskCords.values()].sort((a,b)=>(a.restStack??0)-(b.restStack??0)))deskSvg.append(e.group);
}
let deskCordLayout=0,deskCordSignature='',deskSelectedCableId=null;
function invalidateDeskCordLayout(){deskCordLayout++;drawDeskCords();}
function drawDeskCords(){
 if(consoleCordFrame)return;
 consoleCordFrame=requestAnimationFrame(()=>{
  consoleCordFrame=0;
  if(!consoleBank.getClientRects().length)return;
  const views=[...consoleControls.values()],byId=new Map(views.map(v=>[String(v.t.id),v])),routes=[];
  for(const {t,patch,sendButtons} of views){
   if(!patch)continue;
   const from=t.id,color=consoleCableColor(t),out=byId.get(String(t.output||'main'))?.jack;
   if(out)routes.push([from+':out',String(t.output||'main'),patch,out,color,false]);
   for(const [i,send] of (t.sends||[]).entries()){
    const input=byId.get(String(send.target))?.jack,origin=sendButtons?.[i]?.sendJack;
    if(origin&&input)routes.push([from+':send:'+i,String(send.target),origin,input,color,true]);
   }
  }
  const signature=JSON.stringify([deskCordLayout,routes.map(([id,target,,,color])=>[id,target,color])]);
  if(signature===deskCordSignature)return;
  deskCordSignature=signature;
  const box=deskSvg.getBoundingClientRect(),points=new Map(),retained=new Set();
  const midpoint=node=>{
   if(!points.has(node)){const p=deskJackCoords(node);points.set(node,[p[0]-box.left,p[1]-box.top]);}
   return points.get(node);
  };
  let restStack=0;
  for(const [id,,from,to,color,isSend] of routes){
   retained.add(id);
   let entry=committedDeskCords.get(id);
   if(!entry){
    const group=document.createElementNS(deskSvg.namespaceURI,'g');group.dataset.wire=isSend?'send':'out';group.dataset.routeId=id;
    const paths=[[color,4,'1',0],['#fff',1,'.55',-1]].map(([stroke,w,opacity,shift])=>{
     const el=document.createElementNS(deskSvg.namespaceURI,'path');
     el.setAttribute('stroke',stroke);el.setAttribute('stroke-width',w);
     el.setAttribute('opacity',opacity);el.setAttribute('transform','translate(0 '+shift+')');group.append(el);return el;
    });
    entry={id,group,paths,path:'',color,motion:deskCordPersonality(id)};committedDeskCords.set(id,entry);deskSvg.append(group);
   }
   entry.restStack=restStack++;
   const a=midpoint(from),b=midpoint(to),next=deskCordD(a,b);
   if(entry.path!==next){
    Object.assign(entry,{a,b,path:next,x:0,y:0,vx:0,vy:0,recoil:0});
    entry.samples=deskCordSamples(a,b);entry.ends=deskCordEnds(a,b);entry.bounds=null;deskSwaying.delete(entry);
    for(const el of entry.paths)el.setAttribute('d',next);
   }
   if(entry.color!==color){entry.color=color;entry.paths[0].setAttribute('stroke',color);}
  }
  for(const [id,entry] of committedDeskCords)if(!retained.has(id)){entry.group.remove();committedDeskCords.delete(id);if(deskSelectedCableId===id)deskSelectedCableId=null;deskSwaying.delete(entry);if(deskCableGrab){deskCableGrab.members=deskCableGrab.members.filter(h=>h.entry!==entry);if(!deskCableGrab.members.length)deskCableGrab=null;}}
  indexDeskCordGeometry();
  deskSvg.dataset.wireCount=String(committedDeskCords.size);
 });
}
// Read-only gestures: only the middle of each cached path moves, never a jack.
const deskSwaying=new Set();
let deskSwayFrame=0,deskSwayAt=0,deskSweepPrevious=null,deskSweepPending=null,deskWheelPoint=null,deskTouchPoint=null,deskCableGrab=null;
function deskCordPersonality(id){
 let hash=2166136261;
 for(const ch of String(id))hash=Math.imul(hash^ch.charCodeAt(0),16777619);
 // Stable cable differences, not frame-by-frame randomness.
 hash=(hash^(hash>>>16))>>>0;
 const a=(hash&255)/255,b=((hash>>>8)&255)/255,c=((hash>>>16)&255)/255,d=(hash>>>24)/255;
 return {response:.79+.41*a,spring:.82+.37*b,damping:.86+.27*c,twist:(d-.5)*.34,rebound:.87+.26*d};
}
function deskCordSample(g,t){
 const u=1-t,w=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];
 return [g.reduce((n,v,k)=>n+v[0]*w[k],0),g.reduce((n,v,k)=>n+v[1]*w[k],0),w[1]*.42+w[2],w[1]*.52+w[2]];
}
function deskCordSamples(a,b){
 const g=deskCordGeometry(a,b);
 return Array.from({length:19},(_,i)=>deskCordSample(g,.15+i*.7/18));
}
function deskCordEnds(a,b){
 const g=deskCordGeometry(a,b);
 // The short plug sleeves remain fixed. Include the movable shoulders
 // from each side of the original sampled middle up to each sleeve.
 return [[.025,.055,.09,.12,.15],[.85,.88,.91,.945,.975]].map(ts=>ts.map(t=>deskCordSample(g,t)));
}
function deskPointGap(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1],den=x*x+y*y,t=den?limit(((p[0]-a[0])*x+(p[1]-a[1])*y)/den,0,1):0;
 return (p[0]-a[0]-t*x)**2+(p[1]-a[1]-t*y)**2;
}
function deskSegmentsNear(a,b,c,d,r){
 if(Math.max(a[0],b[0])+r<Math.min(c[0],d[0])||Math.max(c[0],d[0])+r<Math.min(a[0],b[0])||
    Math.max(a[1],b[1])+r<Math.min(c[1],d[1])||Math.max(c[1],d[1])+r<Math.min(a[1],b[1]))return false;
 const cross=(p,q,k)=>(q[0]-p[0])*(k[1]-p[1])-(q[1]-p[1])*(k[0]-p[0]);
 if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return true;
 return Math.min(deskPointGap(a,c,d),deskPointGap(b,c,d),deskPointGap(c,a,b),deskPointGap(d,a,b))<=r*r;
}
function pushDeskCord(e,dx,dy,elapsed,kind='mouse',coupling=1){
 const distance=Math.hypot(dx,dy);if(distance<1)return;
 const speed=distance*1000/limit(elapsed,8,110),force=(kind==='touch'?limit(speed/510,.07,3.3):limit(speed/850,.035,2.35))*coupling*(e.motion?.response??1);
 const twist=e.motion?.twist??0,x=(dx-dy*twist)/distance,y=(dy+dx*twist)/distance;
 e.x=limit(e.x+x*force*12,-72,72);e.y=limit(e.y+y*force*12,-72,72);
 e.vx=limit(e.vx+x*force*290,-750,750);e.vy=limit(e.vy+y*force*290,-750,750);
}
// Cable bodies and captured jacks bypass ordinary click-focus release.
// Keep a distinct pointer ownership token so a later keyboard or pointer
// action, or a modal/new editor, cannot lose its deliberate focus.
let deskCableFocusEpoch=0;
document.addEventListener('pointerdown',()=>{deskCableFocusEpoch++;},true);
window.addEventListener('keydown',()=>{deskCableFocusEpoch++;},true);
function deskCableFocusClaim(owner=null){return {epoch:deskCableFocusEpoch,prior:document.activeElement,owner};}
function completeDeskCableFocus(claim){
 if(!claim||claim.epoch!==deskCableFocusEpoch||!deskArrowAvailable())return false;
 const focused=document.activeElement;
 if(focused&&focused!==claim.prior&&focused!==claim.owner&&focused!==document.body&&focused!==deskScroll)return false;
 deskScroll.focus({preventScroll:true});return true;
}
function beginDeskCableGrab(x,y,type,id,target){
 if(consoleDragPoint||activePrecisionDismiss||target?.closest?.('.desk-jack,.desk-send-jack,.track-fader-control,.console-label'))return;
 const box=deskSvg.getBoundingClientRect(),px=x-box.left,py=y-box.top,r=type==='touch'?20:type==='pen'?12:10,members=[];
 const area=[[px-r,py-r],[px+r,py-r],[px+r,py+r],[px-r,py+r]];
 const inside=(x,y)=>Math.abs(x-px)<=r&&Math.abs(y-py)<=r;
 const hitsBox=(ax,ay,bx,by)=>inside(ax,ay)||inside(bx,by)
  ||area.some((c,i)=>deskSegmentsNear([ax,ay],[bx,by],c,area[(i+1)%4],.001));
 for(const e of deskCordsNearBox(px-r,py-r,px+r,py+r)){
  const points=e.samples;if(!points)continue;
  let best=Infinity,held=null;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],ax=a[0]+a[2]*e.x,ay=a[1]+a[3]*e.y;
   const dx=b[0]+b[2]*e.x-ax,dy=b[1]+b[3]*e.y-ay,l=dx*dx+dy*dy;
   if(!hitsBox(ax,ay,ax+dx,ay+dy))continue;
   const u=l?limit(((px-ax)*dx+(py-ay)*dy)/l,0,1):0;
   const d=(px-ax-dx*u)**2+(py-ay-dy*u)**2;
   if(d>=best)continue;
   best=d;held={entry:e,initialX:e.x,initialY:e.y,
    wx:Math.max(.17,a[2]+(b[2]-a[2])*u),wy:Math.max(.17,a[3]+(b[3]-a[3])*u)};
  }
  if(held)members.push({...held,distance:best});
 }
 if(members.length){
  finishDeskCableGrab();
  for(const {entry} of members){deskSwaying.delete(entry);entry.vx=entry.vy=0;entry.releaseRippleUntil=0;}
  deskCableGrab={members,type,id,startX:px,startY:py,screenX:x,screenY:y,x,y,time:performance.now(),dirty:false,selectable:!target?.closest?.('button,input,select,textarea,a,[role=slider]'),focusClaim:deskCableFocusClaim()};
 }
}
function moveDeskCableGrab(x,y,type,id){
 const g=deskCableGrab;if(!g||g.type!==type||g.id!==id)return;
 g.x=x;g.y=y;g.dirty=true;
 if(!deskSwayFrame)deskSwayFrame=requestAnimationFrame(animateDeskSway);
}
function flexNearbyDeskCords(pulls,holding,dt,now=performance.now(),secondary=false){
 if(!pulls.length||deskReduceMotion.matches)return;
 const r=secondary?25:33,neighbors=new Map(),cell=64,grid=new Map(),seen=new Set();
 const visit=(left,right,top,bottom,fn)=>{
  for(let y=Math.floor(top/cell);y<=Math.floor(bottom/cell);y++){
   for(let x=Math.floor(left/cell);x<=Math.floor(right/cell);x++)fn(x+','+y);
  }
 };
 // Exclude the rest of the board before allocating nearby segment cells.
 let l=Infinity,t=Infinity,right=-Infinity,bottom=-Infinity;
 for(const [a,b] of pulls){l=Math.min(l,a[0],b[0]);t=Math.min(t,a[1],b[1]);right=Math.max(right,a[0],b[0]);bottom=Math.max(bottom,a[1],b[1]);}
 for(const e of deskCordsNearBox(l-r,t-r,right+r,bottom+r)){
  if(holding.has(e)||!e.samples)continue;
  const at=p=>[p[0]+p[2]*e.x,p[1]+p[3]*e.y];
  let j=0,prev=at(e.samples[0]);
  while(j<e.samples.length-1){
   j=Math.min(j+3,e.samples.length-1);
   const point=at(e.samples[j]),seg={e,a:prev,b:point};
   visit(Math.min(prev[0],point[0]),Math.max(prev[0],point[0]),Math.min(prev[1],point[1]),Math.max(prev[1],point[1]),k=>{
    const bucket=grid.get(k);if(bucket)bucket.push(seg);else grid.set(k,[seg]);
   });
   prev=point;
  }
 }
 for(const [a,b] of pulls){
  const dx=b[0]-a[0],dy=b[1]-a[1],m=Math.hypot(dx,dy);
  if(m<1.2)continue;
  seen.clear();
  visit(Math.min(a[0],b[0])-r,Math.max(a[0],b[0])+r,Math.min(a[1],b[1])-r,Math.max(a[1],b[1])+r,k=>{
   for(const seg of grid.get(k)??[]){
    if(seen.has(seg))continue;
    seen.add(seg);
    const {e,a:prev,b:next}=seg;
    if(!deskSegmentsNear(a,b,prev,next,r))continue;
    const cross=deskSegmentsNear(a,b,prev,next,.01);
    const dist=cross?0:Math.sqrt(Math.min(deskPointGap(a,prev,next),deskPointGap(b,prev,next),deskPointGap(prev,a,b),deskPointGap(next,a,b)));
    const proximity=limit(1-dist/r,0,1),strength=(secondary?.84:1.82)*proximity**.70,score=m*strength;
    if(score>(neighbors.get(e)?.score??0))neighbors.set(e,{score,dx:dx*strength,dy:dy*strength,cross});
   }
  });
 }
 for(const [e,n] of neighbors){
  pushDeskCord(e,n.dx,n.dy,dt*1000);if(!e.recoil)e.looseUntil=now+340;deskSwaying.add(e);
  if(!secondary&&n.score>=9)e.rippleUntil=now+145;
  if(!secondary&&n.cross&&n.score>=8&&now>(e.hopAfter??-Infinity)){
   // A crossing slips over its neighbor, then gravity pulls it home.
   const lift=Math.min(185,n.score*8);e.vy=Math.max(-850,Math.min(e.vy-lift,-lift*.72));e.hopAfter=now+145;
   if(e.group){deskSvg.append(e.group);deskWeaveChanged=true;}
  }
 }
}
function paintDeskCableGrab(g,now){
 if(!g?.dirty)return;
 const box=deskSvg.getBoundingClientRect(),dt=limit((now-g.time)/1000,1/150,1/15),pulls=[],holding=new Set(g.members.map(h=>h.entry));
 for(const h of g.members){
  const e=h.entry,x=limit(h.initialX+(g.x-box.left-g.startX)/h.wx,-220,220);
  const y=limit(h.initialY+(g.y-box.top-g.startY)/h.wy,-220,220);
  e.vx=limit((x-e.x)/dt,-900,900);e.vy=limit((y-e.y)/dt,-900,900);
  if(Math.hypot(x-e.x,y-e.y)>2&&e.samples){
   for(let j=2;j<e.samples.length-1;j+=3){
    const a=e.samples[j];
    pulls.push([[a[0]+a[2]*e.x,a[1]+a[3]*e.y],[a[0]+a[2]*x,a[1]+a[3]*y]]);
   }
  }
  e.x=x;e.y=y;const path=deskCordD(e.a,e.b,e.x,e.y);
  for(const el of e.paths)el.setAttribute('d',path);
 }
 flexNearbyDeskCords(pulls,holding,dt,now);g.time=now;g.dirty=false;
}
function releaseDeskCord(e,still){
 e.looseUntil=0;
 if(still)e.vx=e.vy=0;
 const distance=Math.hypot(e.x,e.y);
 e.recoil=limit((distance-64)/156,0,1);
 if(e.recoil&&!deskReduceMotion.matches){
  const snap=(520*e.recoil**2+900*e.recoil**4)/distance*(e.motion?.rebound??1);
  e.vx=limit(e.vx-e.x*snap,-1550,1550);e.vy=limit(e.vy-e.y*snap,-1550,1550);
 }
}
function finishDeskCableGrab(type,id,commitFocus=false){
 const g=deskCableGrab;if(!g||(type&&g.type!==type)||(id!=null&&g.id!==id))return;
 const now=performance.now();paintDeskCableGrab(g,now);deskCableGrab=null;
 for(const {entry:e} of g.members){
  releaseDeskCord(e,now-g.time>70);
  if(e.x||e.y||e.vx||e.vy){deskSwaying.add(e);if(Math.hypot(e.x,e.y)>20){e.releaseRippleUntil=now+270;e.nextReleaseRipple=now;}}
 }
 if(deskSwaying.size&&!deskSwayFrame)deskSwayFrame=requestAnimationFrame(animateDeskSway);
 if(commitFocus&&g.selectable)completeDeskCableFocus(g.focusClaim);
}
function animateDeskSway(now){
 deskSwayFrame=0;
 const dt=limit((now-(deskSwayAt||now-16))/1000,1/240,.10),steps=Math.max(1,Math.ceil(dt/.019)),step=dt/steps;
 deskSwayAt=now;
 const sweep=deskSweepPending;deskSweepPending=null;
 if(deskCableGrab&&!activePrecisionDismiss)paintDeskCableGrab(deskCableGrab,now);
 if(sweep&&!deskReduceMotion.matches&&!consoleDragPoint&&!activePrecisionDismiss){
  const box=deskSvg.getBoundingClientRect(),a=[sweep.a.x-box.left,sweep.a.y-box.top],b=[sweep.b.x-box.left,sweep.b.y-box.top];
  const dx=b[0]-a[0],dy=b[1]-a[1],r=sweep.b.type==='touch'?27:13;
  for(const e of deskCordsNearBox(Math.min(a[0],b[0])-r,Math.min(a[1],b[1])-r,Math.max(a[0],b[0])+r,Math.max(a[1],b[1])+r)){
   const points=e.samples;if(!points||deskCableGrab?.members.some(h=>h.entry===e))continue;
   // Test the displaced cable so a second sweep meets it where it appears.
   const shifted=p=>[p[0]+p[2]*e.x,p[1]+p[3]*e.y];
   const hit=(samples,radius)=>{
    let prior=shifted(samples[0]);
    for(let i=1;i<samples.length;i++){
     const point=shifted(samples[i]);
     if(deskSegmentsNear(a,b,prior,point,radius))return true;
     prior=point;
    }
    return false;
   };
   const core=hit(points,r);
   if(!core&&!e.ends?.some(side=>hit(side,r*.70)))continue;
   pushDeskCord(e,dx,dy,sweep.b.time-sweep.a.time,sweep.b.type,core?1:.86);deskSwaying.add(e);
  }
 }
 const secondary=new Set(deskCableGrab?.members.map(h=>h.entry)),ripples=[];
 for(const e of deskSwaying){
  const beforeX=e.x,beforeY=e.y,recoil=e.recoil??0;
  for(let i=0;i<steps;i++){
   const distance=Math.hypot(e.x,e.y),underTension=Math.min(recoil,Math.max(0,(distance-44)/176));
   const loosen=limit(((e.looseUntil??0)-now)/340,0,1);
   const stiffness=(recoil?122+252*underTension:190-66*loosen)*(e.motion?.spring??1);
   const damping=Math.exp(-(recoil?8.8-2.8*underTension:7.2)*step*(e.motion?.damping??1));
   e.vx=(e.vx-e.x*stiffness*step)*damping;e.vy=(e.vy-e.y*stiffness*step)*damping;
   e.x=limit(e.x+e.vx*step,-220,220);e.y=limit(e.y+e.vy*step,-220,220);
  }
  const releaseWave=now<(e.releaseRippleUntil??0)&&now>=(e.nextReleaseRipple??0);
  if(!deskReduceMotion.matches&&(releaseWave||now<(e.rippleUntil??0))&&Math.hypot(e.x-beforeX,e.y-beforeY)>3){
   if(releaseWave)e.nextReleaseRipple=now+52;
   e.rippleUntil=0;secondary.add(e);
   for(const j of [4,9,14]){
    const p=e.samples?.[j];if(p)ripples.push([[p[0]+p[2]*beforeX,p[1]+p[3]*beforeY],[p[0]+p[2]*e.x,p[1]+p[3]*e.y]]);
   }
  }
  const still=deskReduceMotion.matches||(Math.hypot(e.x,e.y)<.22&&Math.hypot(e.vx,e.vy)<2);
  if(still){e.x=e.y=e.vx=e.vy=e.recoil=0;deskSwaying.delete(e);}
  const path=still?e.path:deskCordD(e.a,e.b,e.x,e.y);
  for(const el of e.paths)el.setAttribute('d',path);
 }
 if(ripples.length)flexNearbyDeskCords(ripples,secondary,dt,now,true);
 if(deskSwaying.size||deskSweepPending)deskSwayFrame=requestAnimationFrame(animateDeskSway);
 else{deskSwayAt=0;if(!deskCableGrab)restoreDeskCordStack();}
}
function captureDeskSweep(x,y,type,id){
 if(deskReduceMotion.matches||consoleDragPoint||activePrecisionDismiss){deskSweepPrevious=null;return;}
 const next={x,y,type,id,time:performance.now()},last=deskSweepPrevious;deskSweepPrevious=next;
 if(!last||last.id!==id||last.type!==type||next.time-last.time>180||Math.hypot(next.x-last.x,next.y-last.y)<1)return;
 deskSweepPending={a:deskSweepPending?.a??last,b:next};
 if(!deskSwayFrame)deskSwayFrame=requestAnimationFrame(animateDeskSway);
}
function selectDeskCable(id){
 committedDeskCords.get(deskSelectedCableId)?.group.removeAttribute('data-selected');
 deskSelectedCableId=id;
 committedDeskCords.get(id)?.group.setAttribute('data-selected','true');
}
function selectDeskCableTap(x,y,type,id){
 const g=deskCableGrab;
 if(!g?.selectable||g.id!==id||g.type!==type||Math.hypot(x-g.screenX,y-g.screenY)>6)return;
 const nearest=g.members.reduce((a,b)=>!a||b.distance<a.distance?b:a,null);
 if(!nearest||nearest.distance>(type==='touch'?15:8)**2)return;
 const next=nearest.entry.id;
 selectDeskCable(deskSelectedCableId===next?null:next);
 if(deskSelectedCableId)deskScroll.focus({preventScroll:true});
}
function deskOutletConnection(source,index){
 const id=index===null?source.output||'main':source.sends?.[index]?.target;
 if(!id||id==='none')return null;
 const destination=routingData().find(t=>String(t.id)===String(id));
 return destination?{source,index,destination}:null;
}
function deskSelectedConnection(){
 if(!deskSelectedCableId)return null;
 for(const {t,patch,sendButtons} of consoleControls.values()){
  if(patch&&deskSelectedCableId===t.id+':out')return deskOutletConnection(t,null);
  for(let i=0;i<(sendButtons?.length??0);i++)if(deskSelectedCableId===t.id+':send:'+i)return deskOutletConnection(t,i);
 }
 return null;
}
function chooseOutgoingDeskCable(source,connections,focus){
 const d=E('dialog','aux-name-dialog desk-unplug-dialog'),title=E('h2'),choices=E('div','desk-unplug-choices');
 title.textContent='Disconnect from '+source.name;title.id='outgoing-cable-title';d.setAttribute('aria-labelledby',title.id);
 for(const c of connections){
  const label=(c.index===null?'Output':'Send '+String.fromCharCode(65+c.index))+' → '+outputChannelName(c.destination);
  choices.append(control(label,'Disconnect '+label,()=>{d.close();unplugDeskEnd(c,c.destination);}));
 }
 const cancel=control('Cancel','Keep cables connected',()=>d.close());
 choices.append(cancel);d.append(title,choices);
 d.addEventListener('close',()=>{d.remove();if(focus?.isConnected)focus.focus({preventScroll:true});else if(deskScroll.isConnected)deskScroll.focus({preventScroll:true});},{once:true});
 document.body.append(d);d.showModal();cancel.focus({preventScroll:true});
}
let deskSendDeleteTarget=null;
document.addEventListener('pointerdown',()=>{deskSendDeleteTarget=null;},true);
window.addEventListener('blur',()=>{deskSendDeleteTarget=null;});
function handleDeskSendDeleteKey(e){
 const pending=deskSendDeleteTarget;
 if(!(e.repeat&&(e.key==='Delete'||e.key==='Backspace')))deskSendDeleteTarget=null;
 const match=/^[a-e]$/i.exec(e.key??''),deleting=e.key==='Delete'||e.key==='Backspace',cancel=e.key==='Escape';
 if(!match&&!(pending&&(deleting||cancel)))return false;
 if(e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||!deskArrowAvailable()||
    (e.composedPath?.()[0]??e.target)?.closest?.('input,textarea,select,[contenteditable],[role=slider],[role=combobox],.plugin-window,[data-desk-color-popover]'))return false;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.repeat){if(match)deskSendDeleteTarget=pending;return true;}
 if(cancel){status('Send selection canceled');return true;}
 const selected=routingData().filter(t=>['track','aux'].includes(t.kind)&&stripIsSelected(t.id));
 const source=selected.length===1?selected[0]:null;
 if(match){
  const index=match[0].toUpperCase().charCodeAt(0)-65;
  if(!source||index>=source.sends.length){status('Select one mixer strip with sends.');return true;}
  selectDeskCable(null);
  const connection=deskOutletConnection(source,index);
  deskSendDeleteTarget={source,index,destination:connection?.destination??null};
  selectedDeskSend.set(source.id,index);renderMixerConsole();
  status(source.name+' Send '+match[0].toUpperCase()+(connection?' selected · Delete to disconnect.':' has no connection.'));
  return true;
 }
 const c=source===pending.source?deskOutletConnection(source,pending.index):null;
 if(c&&c.destination===pending.destination)unplugDeskEnd(c,c.destination);
 else status('No send disconnected.');
 return true;
}
function handleDeskCableKey(e){
 if(!['Delete','Backspace','Escape'].includes(e.key)||e.defaultPrevented||e.isComposing||
    e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||!deskArrowAvailable()||
    e.target?.closest?.('input,textarea,select,[contenteditable],[role=slider],.plugin-window'))return false;
 if(e.key==='Escape'&&!deskSelectedCableId)return false;
 const cable=deskSelectedConnection();
 let source,connections=[];
 // Mac keyboards label the Backspace event as Delete; both keys use the same route target.
 if(!cable&&e.key!=='Escape'){
  const selected=routingData().filter(t=>['track','aux'].includes(t.kind)&&stripIsSelected(t.id));
  if(selected.length!==1)return false;
  source=selected[0];
  connections=[deskOutletConnection(source,null),...source.sends.map((_,i)=>deskOutletConnection(source,i))].filter(Boolean);
  if(!connections.length)return false;
 }else if(!deskSelectedCableId)return false;
 e.preventDefault();e.stopPropagation();
 if(e.repeat)return true;
 if(deskSelectedCableId)selectDeskCable(null);
 if(e.key!=='Escape'){
  const only=cable??(connections.length===1?connections[0]:null);
  if(only)unplugDeskEnd(only,only.destination);
  else if(source&&connections.length>1)chooseOutgoingDeskCable(source,connections,document.activeElement);
 }
 return true;
}
deskScroll.addEventListener('pointerdown',e=>{
 if((e.pointerType==='mouse'||e.pointerType==='pen')&&e.isPrimary&&e.button===0){
  deskCableClickUntil=0;beginDeskCableGrab(e.clientX,e.clientY,e.pointerType,e.pointerId,e.target);
  if(deskCableGrab?.id===e.pointerId&&deskCableGrab.type===e.pointerType){
   deskScroll.setPointerCapture?.(e.pointerId);if(e.cancelable)e.preventDefault();
  }
 }
},{passive:false});
deskScroll.addEventListener('pointermove',e=>{
 const held=deskCableGrab?.type===e.pointerType&&deskCableGrab.id===e.pointerId;
 if(held||e.pointerType==='mouse'&&!e.buttons||e.pointerType==='pen'&&(e.buttons||e.pressure>0)){
  if(held)moveDeskCableGrab(e.clientX,e.clientY,e.pointerType,e.pointerId);
  captureDeskSweep(e.clientX,e.clientY,e.pointerType,e.pointerId);
 }
},{passive:true});
for(const type of ['pointerup','pointercancel','lostpointercapture','pointerleave'])deskScroll.addEventListener(type,e=>{
 if(type==='pointerup')selectDeskCableTap(e.clientX,e.clientY,e.pointerType,e.pointerId);
 if(type!=='pointerleave')finishDeskCableGrab(e.pointerType,e.pointerId,type==='pointerup');
 deskSweepPrevious=null;
},{passive:true});
let deskCableClickUntil=0;
deskScroll.addEventListener('click',e=>{
 if(performance.now()<deskCableClickUntil&&e.detail){e.preventDefault();e.stopImmediatePropagation();}
},{capture:true});
deskScroll.tabIndex=-1;
deskScroll.addEventListener('click',e=>{
 const t=e.target instanceof Element?e.target:null;
 if(viewMode!=='mixer-console'||!e.detail||e.defaultPrevented||!t||
    t.closest('.console-strip,button,input,select,textarea,a,svg,[role=slider],[data-desk-color-popover],#consoleTransport'))return;
 if(t!==deskScroll&&t!==consoleBank&&!deskChassis.contains(t))return;
 selectDeskCable(null);clearDeskSelection();
});
function clearDeskSelection(){
 timelineTrackSelection=new Set();setSelection([]);paintSelection();
 deskScroll.focus({preventScroll:true});status('Channel selection cleared');
}
deskScroll.addEventListener('pointerup',e=>{
 if(deskCableGrab?.id===e.pointerId&&deskCableGrab.type===e.pointerType)deskCableClickUntil=performance.now()+240;
},{capture:true,passive:true});
for(const type of ['touchstart','touchmove'])deskScroll.addEventListener(type,e=>{
 if(e.touches.length!==1){finishDeskCableGrab('touch');deskSweepPrevious=null;return;}
 const t=e.touches[0];
 if(type==='touchstart'){
  deskCableClickUntil=0;
  beginDeskCableGrab(t.clientX,t.clientY,'touch',t.identifier,e.target);
 }else moveDeskCableGrab(t.clientX,t.clientY,'touch',t.identifier);
 if(deskCableGrab?.type==='touch'&&deskCableGrab.id===t.identifier&&e.cancelable)e.preventDefault();
 if(!e.target?.closest?.('.track-fader-control,.desk-jack,.desk-send-jack')){
  deskTouchPoint={x:t.clientX,y:t.clientY,type:'touch',time:performance.now()};
  if(type==='touchstart')deskPreviousScroll={x:deskScroll.scrollLeft,y:deskScroll.scrollTop,time:deskTouchPoint.time};
 }
 captureDeskSweep(t.clientX,t.clientY,'touch',t.identifier);
},{passive:false});
for(const type of ['touchend','touchcancel'])deskScroll.addEventListener(type,e=>{
 if(!e.touches.length){
  const t=e.changedTouches[0];
  if(type==='touchend'&&t)selectDeskCableTap(t.clientX,t.clientY,'touch',t.identifier);
  finishDeskCableGrab('touch',null,type==='touchend');
 }
 deskSweepPrevious=null;
},{passive:true});
let deskScrollMovedAt=-Infinity,deskMeterPaintAt=-Infinity;
const deskOffscreenMeters=new WeakSet();
const deskMeterObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){if(isIntersecting)deskOffscreenMeters.delete(target);else deskOffscreenMeters.add(target);}
// Warm the meters just off either edge; the whole strip stays mounted.
},{root:deskScroll,rootMargin:'0px 200px'}):null;
let deskPreviousScroll=null,deskScrollLimit=0;
function refreshDeskScrollBounds(){
 deskScrollLimit=Math.max(0,deskScroll.scrollWidth-deskScroll.clientWidth);
 clampDeskScroll();
}
function clampDeskScroll(){
 const x=deskScroll.scrollLeft;
 if(x<0||x>deskScrollLimit+.5)deskScroll.scrollLeft=limit(x,0,deskScrollLimit);
}
deskScroll.addEventListener('wheel',e=>{
 const now=performance.now();
 deskWheelPoint={x:e.clientX,y:e.clientY,time:now};
 deskPreviousScroll={x:deskScroll.scrollLeft,y:deskScroll.scrollTop,time:now};
 const step=deskWheelStroke(e);
 if(!step||e.ctrlKey||deskCableGrab||activePrecisionDismiss||consoleDragPoint||deskReduceMotion.matches)return;
 const x=e.clientX,y=e.clientY,prev=deskSweepPending?.b;
 const dy=prev?.type==='wheel'&&Math.hypot(x-prev.x,y-prev.y)<45?limit(step+prev.y-deskSweepPending.a.y,-135,135):step;
 deskSweepPending={a:{x,y:y-dy*.45,time:now-24},b:{x,y:y+dy*.55,time:now,type:'wheel'}};
 if(!deskSwayFrame)deskSwayFrame=requestAnimationFrame(animateDeskSway);
},{passive:true});
function deskWheelStroke(e){
 if(Math.abs(e.deltaY)<Math.max(1,Math.abs(e.deltaX)*.55))return 0;
 return limit(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:.65),-110,110);
}
deskScroll.addEventListener('scroll',()=>{
 clampDeskScroll();
 const now=performance.now(),prev=deskPreviousScroll;
 deskScrollMovedAt=now;deskPreviousScroll={x:deskScroll.scrollLeft,y:deskScroll.scrollTop,time:now};
 if(consoleDragPoint){drawMovingDeskCord();return;}
 const p=deskTouchPoint&&deskTouchPoint.time>(deskWheelPoint?.time??-Infinity)?deskTouchPoint:deskWheelPoint;if(!p||!prev||now-p.time>220||deskCableGrab||activePrecisionDismiss||deskReduceMotion.matches)return;
 const dx=deskPreviousScroll.x-prev.x,dy=deskPreviousScroll.y-prev.y;
 if(Math.hypot(dx,dy)<1)return;
 const dir=p.type==='touch'?-1:1;
 deskSweepPending={a:deskSweepPending?.a??{x:p.x-dx*dir,y:p.y-dy*dir,time:prev.time},b:{...p,type:p.type??'mouse',time:now}};
 if(!deskSwayFrame)deskSwayFrame=requestAnimationFrame(animateDeskSway);
},{passive:true});
const deskCordResize=new ResizeObserver(()=>{refreshDeskScrollBounds();invalidateDeskCordLayout();});
deskCordResize.observe(consoleBank);deskCordResize.observe(deskScroll);deskCordResize.observe(deskChassis);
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
 const strips=routingData(),byId=new Map(strips.map(d=>[String(d.id),d]));
 for(const {t,patch,sendButtons,jack} of consoleControls.values()){
  if(jack){
   if(t.kind==='track'){
    const input=printInput(t),sourceNames=input.kind==='route'?input.sources.map(s=>s.name).join(' + '):'';
    const tag=jack.parentElement?.querySelector('span');
    const info='Input: '+(t.format==='midi'?'MIDI clip':sourceNames||'Mic');
    const caption=t.format==='midi'?'MIDI IN':sourceNames||'IN';
    if(tag&&input.kind==='route')tag.style.cssText='max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';else if(tag)tag.style.cssText='';
    if(tag&&tag.textContent!==caption){tag.textContent=caption;tag.title=caption;}
    if(jack.title!==info)jack.title=info;
   }
   jack.classList.toggle('desk-send-target',consolePatchIndex!==null&&t.kind==='aux'&&canRouteAuxSend(consolePatchSource,t,strips));
   const source=consolePatchSource;
   jack.classList.toggle('desk-output-target',consolePatchIndex===null&&!!source&&(t.id==='main'||t.kind==='bus'||(t.kind==='track'||t.kind==='aux')&&canRouteTrackOutput(source.id,t.id,strips)));
  }
  for(const [i,{sendJack}] of sendButtons.entries())sendJack.setAttribute('aria-pressed',String(consolePatchSource===t&&consolePatchIndex===i));
  if(!patch)continue;
  patch.setAttribute('aria-pressed',String(consolePatchSource===t&&consolePatchIndex===null));
  patch.title='OUT · '+(t.output==='none'?'No Output':outputChannelName(byId.get(String(t.output))||mainStrip));
 }
 drawDeskCords();drawMovingDeskCord();
}
const outputChannelName=channel=>channel.id==='main'&&channel.name==='Main Master'?'Master':channel.name;
function trackOutputChoices(t){
 const strips=routingData();
 return [['main',outputChannelName(mainStrip)],...buses.map(b=>[String(b.id),b.name]),...[...tracks,...auxes].filter(d=>canRouteTrackOutput(t.id,d.id,strips)).map(d=>[String(d.id),d.name]),['none','No Output']];
}
function deskRouteValue(source,index){
 return index===null?(source.output||'main'):(source.sends[index]?.target||'');
}
function setDeskRouteValue(source,index,value){
 if(index===null)source.output=value;
 else source.sends[index].target=value;
}
function rememberDeskRoute(source,index,value){
 const before=deskRouteValue(source,index);
 if(String(before)===String(value))return;
 pushEditHistory({patchRoute:{source,index,value:before}});
 setDeskRouteValue(source,index,value);
}
function clearDeskPatchGesture(){
 consolePatchSource=null;consolePatchIndex=null;consoleDragPoint=null;
}
function setTrackOutput(t,value){
 if(!editOK()||!routingData().includes(t))return false;
 if(value==='none'){
  rememberDeskRoute(t,null,'none');clearDeskPatchGesture();
  syncRouting();draw();scheduleLocalRecovery();status(t.name+' · No Output (sends still active)');return true;
 }
 return patchConsoleOutput(t,value);
}
function patchConsoleOutput(t,dest){
 if(!editOK()||!t||!routingData().includes(t)||!['track','aux'].includes(t.kind))return false;
 const target=routingData().find(c=>String(c.id)===String(dest));if(!target)return false;
 dest=target.id;
 if(target.kind==='aux'&&t.sends.some(s=>s.target===dest)){status('Turn off the send to '+target.name+' before routing the output there.');return false;}
 if(target.kind==='track'||target.kind==='aux'){if(!canRouteTrackOutput(t.id,dest,routingData())){showPatchFeedback(dest);return false;}}
 else if(dest!=='main'&&target.kind!=='bus')return false;
 rememberDeskRoute(t,null,dest);clearDeskPatchGesture();syncRouting();draw();scheduleLocalRecovery();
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
  deskDragScroll=requestAnimationFrame(tick);
 }
 deskDragScroll=requestAnimationFrame(tick);
}
function patchArmedConsoleInput(t,dest,index=consolePatchIndex){
 if(index===null)return patchConsoleOutput(t,dest);
 const aux=auxes.find(a=>String(a.id)===String(dest)),slot=t?.sends[index];
 if(!slot||!routingData().includes(t)||!['track','aux'].includes(t.kind)||!editOK())return false;
 if(!aux){status('Drop a send on an Aux Return input.');return false;}
 if(t.output===aux.id){status(t.name+' already outputs to '+aux.name+'.');return false;}
 if(!canRouteAuxSend(t.id,aux.id,routingData())){showPatchFeedback(aux.id);return false;}
 rememberDeskRoute(t,index,aux.id);selectedDeskSend.set(t.id,index);clearDeskPatchGesture();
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
const deskSendDropBindings=new WeakMap();
function deskSendDropTarget(node){return deskSendDropBindings.get(node?.closest('[data-console-send-drop]'));}
function copyDeskSend(from,fi,to,ti){
 const source=from?.sends[fi],dest=to?.sends[ti],strips=routingData();
 if(!editOK()||!source?.target||!dest||!strips.includes(from)||!strips.includes(to)||from===to&&fi===ti)return false;
 if(dest.target){status('Choose an empty send slot.');return false;}
 if(!canRouteAuxSend(to.id,source.target,strips)){status('That send would cause feedback.');return false;}
 pushEditHistory({sendCopy:{id:to.id,i:ti,state:{...dest}}});Object.assign(dest,source);
 selectedDeskSend.set(to.id,ti);syncRouting();draw();scheduleLocalRecovery();
 if($('mixerDialog').open)renderMixer();
 status('Copied '+from.name+' Send '+String.fromCharCode(65+fi)+' to '+to.name+' Send '+String.fromCharCode(65+ti));return true;
}
function wireDeskSendCopy(handle,t,index){
 let d=null,skipClick=false;
 handle.addEventListener('pointerdown',e=>{
  skipClick=false;
  if(e.button!==0||!e.isPrimary||!e.shiftKey||!t.sends[index]?.target||!editOK())return;
  e.preventDefault();e.stopImmediatePropagation();
  d={id:e.pointerId,x:e.clientX,y:e.clientY,badge:null,target:null};
  handle.setPointerCapture(e.pointerId);
 },true);
 handle.addEventListener('pointermove',e=>{
  if(d?.id!==e.pointerId)return;
  e.stopImmediatePropagation();
  if(!d.badge){
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return;
   d.badge=E('span','insert-drag-preview');d.badge.textContent='Copy Send '+String.fromCharCode(65+index);
   d.badge.setAttribute('aria-hidden','true');document.body.append(d.badge);
  }
  d.badge.style.transform='translate3d('+limit(e.clientX+14,4,Math.max(4,innerWidth-174))+'px,'+limit(e.clientY-28,4,Math.max(4,innerHeight-31))+'px,0)';
  const hit=deskSendDropTarget(document.elementFromPoint(e.clientX,e.clientY));
  const target=hit&&!hit.track.sends[hit.index].target&&canRouteAuxSend(hit.track.id,t.sends[index].target,routingData())?hit.row:null;
  if(d.target!==target){d.target?.classList.remove('insert-drop-target');target?.classList.add('insert-drop-target');d.target=target;}
 },true);
 const end=(e,commit)=>{
  if(d?.id!==e.pointerId)return;
  e.stopImmediatePropagation();
  const {badge,target}=d;d=null;badge?.remove();target?.classList.remove('insert-drop-target');
  if(!badge)return;
  skipClick=true;
  const hit=commit&&deskSendDropTarget(document.elementFromPoint(e.clientX,e.clientY));
  if(hit)copyDeskSend(t,index,hit.track,hit.index);
 };
 handle.addEventListener('pointerup',e=>end(e,true),true);
 handle.addEventListener('pointercancel',e=>end(e,false),true);
 handle.addEventListener('lostpointercapture',e=>end(e,false),true);
 handle.addEventListener('click',e=>{if(skipClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();skipClick=false;}},true);
}
function wireConsolePatch(plug,t,index=null){
 let held=null,swallow=false;
 plug.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  swallow=false;held={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,slop:e.pointerType==='touch'?4:7,
    existing:index===null?deskOutletConnection(t,index):null,focusClaim:deskCableFocusClaim(plug)};
  plug.setPointerCapture(e.pointerId);
 });
 plug.addEventListener('pointermove',e=>{
  if(held?.id!==e.pointerId)return;
  if(!held.drag&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>=held.slop){
   held.drag=true;consolePatchSource=t;consolePatchIndex=index;
   if(held.existing){held.svg=committedDeskCords.get(t.id+(index===null?':out':':send:'+index))?.group;if(held.svg)held.svg.style.visibility='hidden';}
   paintConsolePatch();
  }
  if(held.drag){
   const points=e.getCoalescedEvents?.(),p=points?.at(-1)??e;
   consoleDragPoint={x:p.clientX,y:p.clientY};drawMovingDeskCord();scrollDeskDuringPatch();
  }
 });
 const end=(e,commit)=>{
  if(held?.id!==e.pointerId)return;
  const completed=held;
  if(held.drag){
   const lastPoint=consoleDragPoint;
   if(held.svg)held.svg.style.visibility='';
   swallow=true;consoleDragPoint=null;drawMovingDeskCord();
   const point=(e.clientX||e.clientY||!lastPoint)?{x:e.clientX,y:e.clientY}:lastPoint;
   const destination=commit?locateConsoleDrop(point.x,point.y,e.pointerType):null;
   if(destination==null||!patchArmedConsoleInput(t,destination,index)){
    const hit=commit?document.elementFromPoint(point.x,point.y):null;
    const loose=destination==null&&hit&&deskScroll.contains(hit)&&
     !hit.closest('button,input,select,textarea,a,[role=slider],[data-console-input],[data-console-input-label],#consoleTransport');
    const end=held.existing;
    if(loose&&end&&Math.hypot(point.x-held.x,point.y-held.y)>=18)unplugDeskEnd(end,end.destination);
    consolePatchSource=null;consolePatchIndex=null;paintConsolePatch();
   }
  }
  held=null;
  if(commit&&completed.drag)completeDeskCableFocus(completed.focusClaim);
 };
 plug.addEventListener('pointerup',e=>end(e,true));
 plug.addEventListener('pointercancel',e=>end(e,false));
 plug.addEventListener('lostpointercapture',e=>end(e,false));
 plug.addEventListener('click',e=>{
  if(swallow&&e.detail){swallow=false;return;}
  const clear=consolePatchSource===t&&consolePatchIndex===index;consolePatchSource=clear?null:t;consolePatchIndex=clear?null:index;paintConsolePatch();
 });
}
function deskInputConnections(destination){
 const found=[];
 for(const {t,patch,sendButtons} of consoleControls.values()){
  if(patch&&String(t.output||'main')===String(destination.id))
   found.push({source:t,index:null,plug:patch,id:t.id+':out'});
  for(const [i,send] of (t.sends||[]).entries()){
   if(sendButtons?.[i]?.sendJack&&send.target!==''&&String(send.target)===String(destination.id))
    found.push({source:t,index:i,plug:sendButtons[i].sendJack,id:t.id+':send:'+i});
  }
 }
 return found;
}
function unplugDeskEnd(connection,destination){
 const {source,index}=connection;
 if(!editOK()||!routingData().includes(source)||!routingData().includes(destination))return false;
 if(index===null)return String(source.output||'main')===String(destination.id)&&setTrackOutput(source,'none');
 const send=source.sends?.[index];
 if(!send||send.target===''||String(send.target)!==String(destination.id))return false;
 rememberDeskRoute(source,index,'');clearDeskPatchGesture();
 syncRouting();draw();scheduleLocalRecovery();status(source.name+' Send '+String.fromCharCode(65+index)+' unplugged');return true;
}
function chooseDeskCable(connections,destination,focus,target=null){
 const d=E('dialog','aux-name-dialog desk-unplug-dialog'),title=E('h2'),p=E('p'),choices=E('div','desk-unplug-choices');
 title.textContent=target?'Move cable to '+target.name:'Unplug from '+destination.name;
 title.id='desk-unplug-title';d.setAttribute('aria-labelledby',title.id);
 p.textContent=target?'Choose the cable to move.':'Choose the cable to disconnect.';
 for(const c of connections){
  const label=c.source.name+(c.index===null?' · Output':' · Send '+String.fromCharCode(65+c.index));
  choices.append(control(label,(target?'Move ':'Unplug ')+label,()=>{d.close();if(target)repatchDeskEnd(c,destination,target);else unplugDeskEnd(c,destination);}));
 }
 const cancel=control('Cancel','Keep cables connected',()=>d.close());choices.append(cancel);d.append(title,p,choices);
 d.addEventListener('close',()=>{d.remove();if(focus.isConnected)focus.focus({preventScroll:true});},{once:true});
 document.body.append(d);d.showModal();cancel.focus({preventScroll:true});
}
function deskCableCanMove(connection,target,strips=routingData()){
 const {source,index}=connection;
 if(!strips.includes(source)||!strips.includes(target))return false;
 if(index!==null)return target.kind==='aux'&&canRouteAuxSend(source.id,target.id,strips);
 return target.id==='main'||target.kind==='bus'||(target.kind==='track'||target.kind==='aux')&&canRouteTrackOutput(source.id,target.id,strips);
}
function repatchDeskEnd(connection,destination,target){
 const current=deskInputConnections(destination).some(c=>c.source===connection.source&&c.index===connection.index);
 if(!current||!editOK()||!deskCableCanMove(connection,target))return false;
 return patchArmedConsoleInput(connection.source,target.id,connection.index);
}
function wireDeskInputUnplug(plug,destination){
 let held=null,swallow=false;
 plug.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  swallow=false;
  if(consolePatchSource||!editOK())return;
  let connections=deskInputConnections(destination);
  if(destination.id==='main'&&connections.length>1)return;
  const selected=connections.find(c=>c.id===deskSelectedCableId);
  if(selected)connections=[selected];
  if(!connections.length)return;
  held={id:e.pointerId,x:e.clientX,y:e.clientY,connections,drag:false,focusClaim:deskCableFocusClaim(plug)};
  plug.setPointerCapture(e.pointerId);
 });
 plug.addEventListener('pointermove',e=>{
  const p=held;if(p?.id!==e.pointerId)return;
  if(!p.drag){
   if(Math.hypot(e.clientX-p.x,e.clientY-p.y)<8)return;
   p.drag=true;
   if(p.connections.length===1){
    const c=p.connections[0];p.svg=committedDeskCords.get(c.id)?.group;
    if(p.svg)p.svg.style.visibility='hidden';
    consolePatchSource=c.source;consolePatchIndex=c.index;paintConsolePatch();
   }
  }
  if(p.connections.length===1){consoleDragPoint={x:e.clientX,y:e.clientY};drawMovingDeskCord();scrollDeskDuringPatch();}
 });
 const end=(e,commit)=>{
  const p=held;if(p?.id!==e.pointerId)return;
  held=null;if(!p.drag)return;
  swallow=true;if(p.svg)p.svg.style.visibility='';
  consoleDragPoint=null;consolePatchSource=null;consolePatchIndex=null;paintConsolePatch();
  if(!commit)return;
  try{
  if(Math.hypot(e.clientX-p.x,e.clientY-p.y)<18)return;
  const targetId=locateConsoleDrop(e.clientX,e.clientY,e.pointerType);
  if(targetId!=null){
   if(String(destination.id)===String(targetId))return;
   const strips=routingData(),target=strips.find(t=>String(t.id)===String(targetId));
   if(!target)return;
   const compatible=p.connections.filter(c=>deskCableCanMove(c,target,strips));
   if(!compatible.length){status('Incompatible jack · cable stayed connected');return;}
   if(compatible.length===1)repatchDeskEnd(compatible[0],destination,target);
   else chooseDeskCable(compatible,destination,plug,target);
   return;
  }
  if(p.connections.length===1)unplugDeskEnd(p.connections[0],destination);
  else chooseDeskCable(p.connections,destination,plug);
  }finally{completeDeskCableFocus(p.focusClaim);}
 };
 plug.addEventListener('pointerup',e=>end(e,true));
 plug.addEventListener('pointercancel',e=>end(e,false));
 plug.addEventListener('lostpointercapture',e=>end(e,false));
 plug.addEventListener('click',e=>{if(swallow&&e.detail){swallow=false;e.preventDefault();e.stopImmediatePropagation();}},true);
}
consoleBank.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&consolePatchSource){e.preventDefault();consolePatchSource=null;consolePatchIndex=null;consoleDragPoint=null;paintConsolePatch();}
});

// Hue columns: primaries, secondaries, then accents and neutrals.
const deskColorFamilies=[
 [['Petal','#f8b4bb'],['Coral','#f18591'],['Crimson','#bd5365'],['Brick','#a94753'],['Wine','#782d46'],['Oxblood','#562536']],
 [['Butter','#faf0b4'],['Yellow','#f3d878'],['Gold','#d4ab4c'],['Mustard','#b09b42'],['Ochre','#a78539'],['Bronze','#766026']],
 [['Sky','#bddcff'],['Blue','#83b7ff'],['Cornflower','#6a97d5'],['Denim','#597eae'],['Navy','#42587a'],['Midnight','#2b3d58']],
 [['Sand','#e5c0a4'],['Peach','#f6c29c'],['Orange','#f3ad89'],['Amber','#db884e'],['Copper','#b96f58'],['Rust','#8e4d39']],
 [['Pistachio','#c5e7ae'],['Green','#95d69b'],['Sage','#a0ad81'],['Olive','#808c50'],['Pine','#54784d'],['Forest','#386855']],
 [['Lilac','#e1ccfb'],['Lavender','#ceabff'],['Violet','#8d84f8'],['Iris','#7b6ab7'],['Indigo','#635e9d'],['Aubergine','#483d68']],
 [['Seafoam','#b9eddb'],['Mint','#88e2cc'],['Jade','#509b82'],['Lagoon','#478e87'],['Teal','#347e91'],['Deep teal','#285760']],
 [['Ice','#c8edf3'],['Cyan','#55d7ed'],['Mist','#99cdd7'],['Aqua','#59adc1'],['Cerulean','#3c879f'],['Deep ocean','#30647b']],
 [['Blush','#f5c9e1'],['Pink','#ed9dd2'],['Rose','#d280aa'],['Mauve','#b27c9e'],['Plum','#895981'],['Mulberry','#623e65']],
 [['Pearl','#e8edf1'],['Silver','#bcc8d3'],['Fog','#9daab7'],['Slate','#667991'],['Graphite','#4f5660'],['Charcoal','#333b45']],
];
const deskColorChoices=[...Array.from({length:6},(_,tone)=>deskColorFamilies.map(f=>f[tone])).flat(),['Black','#171a20']];
const deskColorPanel=E('div','desk-color-popover');
deskColorPanel.hidden=true;deskColorPanel.dataset.deskColorPopover='';deskColorPanel.setAttribute('role','group');deskColorPanel.setAttribute('aria-label','Channel colors');
const deskColorGrid=E('div','desk-color-grid'),deskCustomColor=E('input','desk-color-custom');
const deskColorHeading=E('strong','desk-color-heading');deskColorHeading.textContent='Track color';
deskCustomColor.type='text';deskCustomColor.maxLength=7;deskCustomColor.placeholder='#112233';deskCustomColor.autocomplete='off';deskCustomColor.spellcheck=false;deskCustomColor.setAttribute('aria-label','Custom hex color');
const deskCustomApply=control('Apply','Apply custom color',()=>{const value=deskCustomColor.value.trim();if(!applyDeskColor(value.startsWith('#')?value:'#'+value)){deskCustomColor.setAttribute('aria-invalid','true');deskCustomColor.focus();}});deskCustomApply.type='button';
const deskColorFooter=E('div','desk-color-footer');deskColorFooter.append(deskCustomColor,deskCustomApply);
const deskColorButtons=deskColorChoices.map(([name,value])=>{
 const swatch=control('',name+' '+value,()=>applyDeskColor(value));
 swatch.type='button';swatch.title=name;swatch.style.setProperty('--swatch',value);deskColorGrid.append(swatch);return [swatch,value];
});
deskColorPanel.append(deskColorHeading,deskColorGrid,deskColorFooter);consolePanel.append(deskColorPanel);
let deskColorTarget=null;
function closeDeskColorPicker(restore=false){
 const target=deskColorTarget;deskColorTarget=null;deskColorPanel.hidden=true;
 target?.anchor.setAttribute('aria-expanded','false');
 if(restore&&target?.anchor.isConnected)target.anchor.focus({preventScroll:true});
}
function applyDeskColor(value){
 if(!deskColorTarget||!editOK()||!/^#[0-9a-f]{6}$/i.test(value))return false;
 const {t,strip}=deskColorTarget;t.color=value.toLowerCase();strip.style.setProperty('--console-accent',t.color);consoleControls.get(t.id)?.fader.style.setProperty('--console-accent',t.color);
 closeDeskColorPicker();focusViewerWorkspace();paintConsolePatch();scheduleLocalRecovery();status(t.name+' color changed');
 requestAnimationFrame(draw);
 return true;
}
function openDeskColorPicker(anchor,t,strip){
 if(!editOK())return;
 if(deskColorTarget?.anchor===anchor){closeDeskColorPicker(true);return;}
 closeDeskColorPicker();deskColorTarget={anchor,t,strip};anchor.setAttribute('aria-expanded','true');
 const hex=consoleCableColor(t);deskCustomColor.value=hex;deskCustomColor.removeAttribute('aria-invalid');
 for(const [button,value] of deskColorButtons)button.setAttribute('aria-pressed',String(value===hex.toLowerCase()));
 const rect=anchor.getBoundingClientRect(),pane=consolePanel.getBoundingClientRect();
 deskColorPanel.hidden=false;
 const w=deskColorPanel.offsetWidth,h=deskColorPanel.offsetHeight;
 deskColorPanel.style.left=limit(rect.left-pane.left,5,Math.max(5,pane.width-w-5))+'px';
 const below=rect.bottom-pane.top+6,above=rect.top-pane.top-h-6;
 deskColorPanel.style.top=limit(below+h<=pane.height-5?below:above,4,Math.max(4,pane.height-h-4))+'px';
 (deskColorButtons.find(([,v])=>v===hex)?.[0]??deskColorButtons[0][0]).focus({preventScroll:true});
}
deskColorPanel.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeDeskColorPicker(true);}
 else if(e.key==='Enter'&&e.target===deskCustomColor){e.preventDefault();e.stopPropagation();deskCustomApply.click();}
});
document.addEventListener('pointerdown',e=>{
 if(deskColorTarget&&!deskColorPanel.contains(e.target)&&!deskColorTarget.anchor.contains(e.target))closeDeskColorPicker();
},true);
deskScroll.addEventListener('scroll',()=>{if(deskColorTarget)closeDeskColorPicker();},{passive:true});
let deskChannelDrag=null,deskChannelClickUntil=0;
function cancelDeskChannelDrag(){deskChannelDrag?.cancel();}
function reorderDeskChannel(channel,index){
 if(!editOK())return false;
 const rows=orderedDisplayRows(),from=rows.indexOf(channel);
 if(from<0||index<0||index>=rows.length||from===index)return false;
 pushEditHistory({trackOrder:rows.map(d=>String(d.id))});
 const next=rows.slice();next.splice(from,1);next.splice(index,0,channel);
 applyTimelineRowOrder(next.map(d=>String(d.id)));
 // Display order is metadata; never patch, reconnect or alter channel routing.
 draw();selectDeskStrip([...consoleBank.querySelectorAll('.console-strip[data-channel]')].find(s=>s.dataset.channel===String(channel.id)));
 status(channel.name+' moved to channel '+(index+1)+'.');return true;
}
// Blank strip surfaces can be held and moved, but real controls retain their
// own pointer gestures. In particular, meter reset, fader/pan surrounds,
// insert/send transfer drop rows and patch jacks are not blank space.
const DESK_REORDER_WIDGET='button,input,select,textarea,a,summary,dialog,[contenteditable]:not([contenteditable=false]),[role=button],[role=slider],[role=combobox],[role=textbox],[role=menuitem],[role=option],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=spinbutton],[role=meter],[data-fader-reset],[data-pan-reset],[data-console-send-drop],[data-console-input-label],[data-console-input],[data-console-out],[data-send-jack],.track-fader,.knob,.muse-dial,.desk-knob-line,.desk-jack-wrap,.desk-send-jack,.console-patch,.console-insert,.desk-send-row,.desk-output-control,.route-picker-trigger,[data-desk-color-popover]';
function wireDeskChannelReorder(label,strip,channel){
 label.dataset.channelReorderHandle='';
 const kind=label.querySelector('.muse-ch-num');
 if(kind)kind.title='Drag this label or hold blank strip space to reorder channel · '+channel.name;
 function begin(event,point,id,type){
  if(deskChannelDrag||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||
     !editOK()||pageZoomed()||viewerDock.hidden||viewMode!=='mixer-console'||!strip.contains(event.target)||
     event.target.closest?.(DESK_REORDER_WIDGET)||consoleDragPoint||activePrecisionDismiss||deskCableGrab)return;
  // Preserve the old fast mouse gesture on the non-interactive label.
  // Other blank areas require a short hold; a quick horizontal mouse drag
  // scrolls the bank, while a quick touch/pen swipe remains native scrolling.
  const touch=type==='touch',direct=touch||type==='pen',labelMouse=type==='mouse'&&label.contains(event.target);
  const hold=labelMouse?0:type==='pen'?PEN_EDIT_HOLD_MS:TOUCH_ROW_HOLD_MS;
  const began=performance.now(),x0=point.clientX,y0=point.clientY,left0=deskScroll.scrollLeft;
  let moved=false,panning=false,armed=hold===0,marked=null,target=-1,x=x0,y=y0,raf=0,timer=0,closed=false;
  const cableOwns=()=>!!(deskCableGrab||consoleDragPoint||activePrecisionDismiss);
  const valid=()=>!closed&&strip.isConnected&&!viewerDock.hidden&&viewMode==='mixer-console'&&editOK()&&!pageZoomed()&&!activeCommand&&!fly&&!document.querySelector('dialog[open]')&&!cableOwns();
  function arm(){timer=0;if(!valid()){cleanup();return;}armed=true;strip.setAttribute('data-channel-reorder-ready','');}
  if(hold)timer=setTimeout(arm,hold);
  function mark(){
   marked?.removeAttribute('data-channel-drop');marked=null;target=-1;
   const strips=[...consoleBank.querySelectorAll('.console-strip[data-channel]')],bounds=deskScroll.getBoundingClientRect();
   if(x<bounds.left-4||x>bounds.right+4||y<bounds.top-4||y>bounds.bottom+4||!strips.length)return;
   let nearest=Infinity;
   for(const [i,node] of strips.entries()){const b=node.getBoundingClientRect(),d=Math.abs(x-(b.left+b.right)*.5);if(d<nearest){nearest=d;target=i;marked=node;}}
   marked?.setAttribute('data-channel-drop','');
  }
  function scroll(){
   raf=0;if(!moved||closed)return;
   const b=deskScroll.getBoundingClientRect(),step=y<b.top-4||y>b.bottom+4?0:x>b.right-32?Math.min(18,Math.max(0,(x-b.right+32)*.45)):x<b.left+32?-Math.min(18,Math.max(0,(b.left+32-x)*.45)):0;
   if(step){deskScroll.scrollLeft+=step;mark();}raf=requestAnimationFrame(scroll);
  }
  function cleanup(){
   if(closed)return;closed=true;if(timer)clearTimeout(timer);if(raf)cancelAnimationFrame(raf);
   marked?.removeAttribute('data-channel-drop');strip.removeAttribute('data-channel-drag');strip.removeAttribute('data-channel-reorder-ready');
   window.removeEventListener('keydown',escape,true);window.removeEventListener('blur',cleanup);strip.removeEventListener('contextmenu',contextMenu);
   if(touch){window.removeEventListener('touchmove',touchMove,true);window.removeEventListener('touchend',touchUp,true);window.removeEventListener('touchcancel',touchCancel,true);window.removeEventListener('touchstart',otherTouch,true);}
   else{window.removeEventListener('pointermove',pointerMove,true);window.removeEventListener('pointerup',pointerUp,true);window.removeEventListener('pointercancel',pointerCancel,true);window.removeEventListener('pointerdown',otherPointer,true);strip.removeEventListener('lostpointercapture',pointerCancel);
    if(strip.hasPointerCapture?.(id))try{strip.releasePointerCapture(id);}catch(_){} }
   if(deskChannelDrag?.id===id&&deskChannelDrag?.type===type)deskChannelDrag=null;
  }
  function capture(){if(!touch)try{strip.setPointerCapture(id);}catch(_){} }
  function consume(ev){if(ev.cancelable)ev.preventDefault();ev.stopPropagation();}
  function move(ev,p){
   if(!valid()||ev.ctrlKey||ev.metaKey||ev.altKey||ev.shiftKey){cleanup();return;}
   x=p.clientX;y=p.clientY;const dx=Math.abs(x-x0),dy=Math.abs(y-y0);
   if(panning){consume(ev);deskScroll.scrollLeft=left0+x0-x;return;}
   if(!moved){
    if(!armed&&performance.now()-began>=hold){if(timer)clearTimeout(timer);arm();}
    if(closed)return;
    if(!armed&&Math.hypot(dx,dy)>=(direct?TOUCH_SCROLL_SLOP:8)){
     if(type==='mouse'&&dx>=8&&dx>=dy){panning=true;clearTimeout(timer);timer=0;capture();consume(ev);deskScroll.scrollLeft=left0+x0-x;return;}
     cleanup();return;
    }
    if(dy>=8&&dy>dx){cleanup();return;}
    if(!armed||dx<8||dx<dy)return;
    // A browser that already committed native touch scrolling owns this
    // gesture. Never reorder after a non-cancelable scroll move.
    if(direct&&!ev.cancelable){cleanup();return;}
    moved=true;strip.removeAttribute('data-channel-reorder-ready');strip.setAttribute('data-channel-drag','');capture();raf=requestAnimationFrame(scroll);
   }
   consume(ev);mark();
  }
  function finish(ev,p,commit){
   if(closed)return;
   const reorder=moved&&commit&&valid();
   if(reorder&&p){x=p.clientX;y=p.clientY;mark();}
   if(moved||panning){if(ev)consume(ev);deskChannelClickUntil=performance.now()+500;}
   const next=target;cleanup();
   if(reorder&&next>=0)reorderDeskChannel(channel,next);
  }
  function pointerMove(ev){if(ev.pointerId===id)move(ev,ev);}
  function pointerUp(ev){if(ev.pointerId===id)finish(ev,ev,true);}
  function pointerCancel(ev){if(ev.pointerId===id&&(ev.type!=='lostpointercapture'||ev.target===strip))finish(ev,null,false);}
  function otherPointer(ev){if(ev.pointerId!==id)finish(null,null,false);}
  const finger=ev=>Array.from(ev.changedTouches??[]).find(p=>p.identifier===id);
  function touchMove(ev){if(ev.touches.length!==1){finish(null,null,false);return;}const p=finger(ev);if(p)move(ev,p);}
  function touchUp(ev){const p=finger(ev);if(p)finish(ev,p,true);}
  function touchCancel(ev){if(finger(ev))finish(ev,null,false);}
  function otherTouch(ev){if(ev.touches.length!==1)finish(null,null,false);}
  function escape(ev){if(ev.key==='Escape'){if(moved||panning||armed)consume(ev);finish(null,null,false);}}
  function contextMenu(ev){if(direct&&!closed&&strip.contains(ev.target)&&!ev.target.closest?.(DESK_REORDER_WIDGET))ev.preventDefault();}
  deskChannelDrag={id,type,cancel:cleanup};
  window.addEventListener('keydown',escape,true);window.addEventListener('blur',cleanup);if(direct)strip.addEventListener('contextmenu',contextMenu);
  if(touch){window.addEventListener('touchmove',touchMove,{capture:true,passive:false});window.addEventListener('touchend',touchUp,{capture:true,passive:false});window.addEventListener('touchcancel',touchCancel,true);window.addEventListener('touchstart',otherTouch,true);}
  else{window.addEventListener('pointermove',pointerMove,{capture:true,passive:false});window.addEventListener('pointerup',pointerUp,true);window.addEventListener('pointercancel',pointerCancel,true);window.addEventListener('pointerdown',otherPointer,true);strip.addEventListener('lostpointercapture',pointerCancel);}
 }
 strip.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.isPrimary&&e.button===0)begin(e,e,e.pointerId,e.pointerType||'mouse');});
 // Touch Events let an early swipe keep the browser's horizontal pan, and
 // only cancel the first post-hold move if it is still cancelable.
 strip.addEventListener('touchstart',e=>{if(e.touches.length===1){const t=e.changedTouches[0];if(t)begin(e,t,t.identifier,'touch');}},{passive:true});
}
consoleBank.addEventListener('pointerdown',()=>{deskChannelClickUntil=0;},true);
consoleBank.addEventListener('click',e=>{if(performance.now()<deskChannelClickUntil&&e.detail){e.preventDefault();e.stopImmediatePropagation();}},true);
function renderMixerConsole(){
 if(viewerDock.hidden||viewMode!=='mixer-console')return;
 const channels=orderedDisplayRows();
 const key=JSON.stringify(channels.map(t=>[t.id,t.name,trackMeterChannels(t),channelAccent(t)]));
 if(key!==consoleKey||channels.some(t=>consoleControls.get(t.id)?.t!==t)){
  consoleKey=key;cancelDeskChannelDrag();closeDeskColorPicker();consoleControls.clear();deskMeterObserver?.disconnect();
  const left=deskScroll.scrollLeft;consoleBank.replaceChildren();if(!channels.includes(consolePatchSource)){consolePatchSource=null;consolePatchIndex=null;}
  for(const [channelIndex,t] of channels.entries()){
   const isTrack=t.kind==='track',isMaster=t.id==='main',strip=E('section','console-strip');
   strip.tabIndex=-1;strip.setAttribute('aria-label',t.name+' channel strip');
   strip.dataset.channel=String(t.id);strip.toggleAttribute('data-group-selected',stripIsSelected(strip.dataset.channel));strip.dataset.bankKind=isMaster?'master':t.kind;
   const stripColor=/^#[0-9a-f]{6}$/i.test(t.color??'')?t.color:isMaster?'#cb641a':'#148974';
   strip.style.setProperty('--console-accent',stripColor);

   const label=E('div','console-label'),kind=E('span');
   const name=control(t.name,'Rename '+t.name,()=>beginRename());name.type='button';
   strip.addEventListener('click',e=>{
    if(faderResetModifier(e)&&e.target.closest('[data-fader-reset]'))return;
    if(e.target.closest('button,input,select,textarea,[role=slider]')&&!name.contains(e.target))return;
    if(trackSelectionModifier(e)){e.preventDefault();e.stopImmediatePropagation();toggleTimelineTrack(t);}
    else chooseRoutingStrip(t);
   },true);
   const rename=E('input','muse-ch-rename');rename.type='text';rename.hidden=true;rename.maxLength=96;
   rename.setAttribute('aria-label','Channel name');
   rename.autocomplete='off';rename.spellcheck=false;
   function beginRename(){
    if(!editOK())return;
    closeDeskColorPicker();rename.value=t.name;name.hidden=true;rename.hidden=false;
    rename.focus({preventScroll:true});rename.select();
   }
   function finishRename(save,returnFocus=false){
    if(rename.hidden)return;
    const next=rename.value.trim();
    rename.hidden=true;name.hidden=false;
    if(save&&editOK()&&next&&next!==t.name){
     t.name=next;name.textContent=next;name.title=next;name.setAttribute('aria-label','Rename '+next);
     scheduleLocalRecovery();status('Renamed to '+next);
     // Leave the next pointer gesture intact when blur came from another control.
     if(returnFocus){draw();consoleBank.querySelector('[data-channel="'+t.id+'"] .muse-ch-name')?.focus({preventScroll:true});}
     else setTimeout(()=>{if(name.isConnected&&rename.hidden)draw();},140);
    }else if(returnFocus)name.focus({preventScroll:true});
   }
   rename.addEventListener('blur',()=>finishRename(true));
   rename.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!=='Escape')return;
    e.preventDefault();e.stopPropagation();finishRename(e.key==='Enter',true);
   });
   const group=isTrack?'CH':isMaster?'MAIN':t.kind==='aux'?'AUX':'BUS';
   kind.textContent=group+' '+String(channelIndex+1).padStart(2,'0');
   name.textContent=t.name;name.title=t.name;
   const color=control('','Change '+t.name+' color',()=>openDeskColorPicker(color,t,strip)),bar=E('i','desk-channel-color');
   color.type='button';color.className='desk-color-hit';color.setAttribute('aria-haspopup','true');color.setAttribute('aria-expanded','false');
   bar.setAttribute('aria-hidden','true');color.append(bar);label.append(kind,name,rename,color);

   label.classList.add('muse-ch-head');kind.classList.add('muse-ch-num');name.classList.add('muse-ch-name');
   wireDeskChannelReorder(label,strip,t);
   const switches=E('div','console-switches');
   const pan=(isTrack||isMaster||t.kind==='aux')?rotary(t,'Pan',-100,100,1,()=>Math.round((t.pan??0)*100),v=>v===0?'Center':Math.abs(v)+(v<0?' L':' R'),v=>{
    t.pan=v/100;router?.setPan(t.id,t.pan);queueMasterOverview();scheduleLocalRecovery();
   },0):null;
   if(pan){
    const knobs=E('div','desk-knobs'),panRow=E('div','desk-knob-line'),panLabel=E('span');panLabel.textContent='PAN';
    pan.classList.add('muse-dial');pan.querySelector('.rotary').classList.add('muse-knob');panRow.append(panLabel,pan);knobs.append(panRow);switches.append(knobs);
   }
   const mix=E('div','console-mix-switches');
   const mute=isTrack?mixSwitch(t,'mute'):isMaster||t.kind==='aux'?control('M','Mute '+t.name,()=>{
    applyMixTargets([t],'mute');status(t.name+(t.mute?' muted':' unmuted'));
   }):null;
   const solo=isTrack||t.kind==='aux'?mixSwitch(t,'solo'):null;
   if(mute){mute.classList.add('muse-mute');mix.append(mute);}
   if(solo){solo.classList.add('muse-solo');mix.append(solo);}
   if(!isTrack&&t.kind!=='aux'){const tag=E('span');tag.textContent=isMaster?'MAIN OUT':channelTag(t);if(mute){mix.classList.add('desk-single-mute');switches.classList.add('desk-return-switches');mix.prepend(tag);}else mix.append(tag);}
   switches.append(mix);
   const hardware=E('div','console-hardware'),inserts=E('div','console-inserts'),patchBay=E('div','console-patch');
   const insLabel=E('div','desk-inserts-label');insLabel.textContent='INSERTS';
   if(isMaster){const line=E('div','muse-power'),led=E('i','muse-led muse-on-green');line.append(led,'POWER');hardware.append(line);}
   inserts.setAttribute('aria-label',t.name+' inserts');inserts.setAttribute('role','group');
   const slots=t.fx.map((_,i)=>{
    const row=E('div','console-insert');
    const slot=control('',t.name+' insert '+(i+1),e=>activateInsert(t,i,slot,e));
    const bypass=control('⏻',t.name+' insert '+(i+1)+' bypass',()=>toggleInsert(t,i));
    slot.setAttribute('aria-haspopup','dialog');wireInsertSlot(slot,t,i);
    row.append(slot,bypass);inserts.append(row);return {slot,bypass};
   });
   const sendRack=E('div','desk-sends'),sendLabel=E('div','desk-inserts-label');
   sendLabel.textContent='Send';sendRack.setAttribute('role','group');sendRack.setAttribute('aria-label',t.name+' sends');sendRack.append(sendLabel);
   const sendButtons=(isTrack||t.kind==='aux')?Array.from({length:SLOT_COUNT},(_,i)=>{
    const slot=E('select','desk-send-slot');slot.setAttribute('aria-label',t.name+' send '+(i+1)+' destination');slot.dataset.consoleSend=String(i);
    const letter=control(String.fromCharCode(65+i),'Select '+t.name+' Send '+String.fromCharCode(65+i)+' for Flip',()=>{
     chooseRoutingStrip(t);selectedDeskSend.set(t.id,i);renderMixerConsole();
    });
    letter.type='button';letter.className='desk-send-letter';
    const trigger=bindRoutingPicker(slot,()=>t.name+' · Send '+String.fromCharCode(65+i),'Aux destination',()=>{
     selectedDeskSend.set(t.id,i);renderMixerConsole();
    });
    trigger.classList.add('desk-send-slot');
    const sendControl=E('div','desk-send-select');sendControl.append(letter,slot,trigger);
    slot.onchange=()=>{
     if(!editOK()){slot.value=t.sends[i]?.target||'';return;}
     if(!slot.value){
      rememberDeskRoute(t,i,'');syncRouting();draw();scheduleLocalRecovery();return;
     }
     if(slot.value===NEW_AUX){
      slot.value=t.sends[i]?.target||'';
      nameAuxReturn(aux=>patchArmedConsoleInput(t,aux.id,i));return;
     }
     if(!patchArmedConsoleInput(t,slot.value,i))slot.value=t.sends[i]?.target||'';
    };
    const row=E('div','desk-send-row');
    const sendJack=control('',t.name+' patch Send '+String.fromCharCode(65+i));
    sendJack.type='button';sendJack.className='desk-send-jack';sendJack.title='Drag to an Aux Return input · Shift-drag to copy to an empty send slot';sendJack.dataset.sendJack=String(i);
    row.dataset.consoleSendDrop='';deskSendDropBindings.set(row,{track:t,index:i,row});
    for(const handle of [letter,trigger,sendJack])wireDeskSendCopy(handle,t,i);
    wireConsolePatch(sendJack,t,i);row.append(sendControl,sendJack);sendRack.append(row);return {slot,sendJack,row,letter,trigger};
   }):[];
   const flip=sendButtons.length?control('Flip','Flip '+t.name+' fader between channel and selected send',()=>{
    if(!deskSendSelected(t)?.target){
     const slotIndex=selectedDeskSend.get(t.id)??0;
     sendButtons[slotIndex].trigger.openRoutingPicker(flip);
     status('Choose an aux destination for Send '+String.fromCharCode(65+slotIndex)+' first.');return;
    }
    if(deskFadersFlipped.has(t.id))deskFadersFlipped.delete(t.id);else deskFadersFlipped.add(t.id);
    renderMixerConsole();
   }):null;
   if(flip){flip.type='button';flip.className='desk-strip-flip';flip.setAttribute('aria-pressed','false');flip.setAttribute('aria-keyshortcuts','F');}
   else{sendRack.setAttribute('aria-hidden','true');sendRack.classList.add('desk-sends-spacer');}
   const sendSection=E('div','desk-send-section');sendSection.append(sendRack);
   const channelMax=isTrack||isMaster?3.5:12;
   const readChannelLevel=()=>isTrack?Math.max(-60,20*Math.log10(t.gain)):t.level;
   const writeChannelLevel=v=>{
    if(!editOK())return;
    if(isTrack)t.gain=v<=-60?0:Math.pow(10,v/20);
    else t.level=v;
    router?.setStripGain(t);queueMasterOverview();
    refreshChannelFaders(t.id);scheduleLocalRecovery();
   };
   const nudgeChannelLevel=(delta,reset=false)=>{
    if(!editOK())return;
    const flipped=deskHasFlip(t),before=flipped?deskSendSelected(t).db:readChannelLevel();
    const next=reset?(flipped?-18:0):limit(Math.round((before+delta)*10)/10,-60,flipped?0:channelMax);
    if(next!==before)applyMixerGesture(t,flipped?selectedDeskSend.get(t.id):isTrack?'gain':'level',()=>flipped?writeDeskSendLevel(t,next):writeChannelLevel(next));
    if(flipped)refreshChannelFaders(t.id);
   };
   const outputSelect=(isTrack||t.kind==='aux')?selectField('Output',t.output,trackOutputChoices(t),(v,select)=>{
    if(!setTrackOutput(t,v))select.value=String(t.output||'main');
   }):null;
   if(outputSelect){
    switches.append(outputSelect);outputSelect.classList.add('desk-output-control');
    const select=outputSelect.querySelector('select');select.setAttribute('aria-label',t.name+' output destination');
    outputSelect.append(bindRoutingPicker(select,()=>t.name+' · Output','Route to'));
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
    jack.dataset.consoleInput=t.id;wireDeskInputUnplug(jack,t);patchBay.append(jackWrap(jack,isMaster?'MASTER IN':t.kind==='aux'?'AUX IN':t.kind==='bus'?'BUS IN':'IN','in'));
   }
   hardware.append(insLabel,inserts);
   const deck=E('div','console-deck'),db=trackDisplay(t,true,true),largeLabel=E('span','desk-large-fader-label');
   const fader=verticalFader(t,()=>deskHasFlip(t)?0:channelMax,
    ()=>deskHasFlip(t)?deskSendSelected(t)?.db??-18:readChannelLevel(),
    v=>deskHasFlip(t)?writeDeskSendLevel(t,v):writeChannelLevel(v),
    ()=>!deskHasFlip(t)&&isTrack,()=>deskHasFlip(t)?-18:0,()=>deskHasFlip(t)?'SEND '+String.fromCharCode(65+(selectedDeskSend.get(t.id)??0)):'CHANNEL '+channelDisplayNumber(t),
    ()=>deskHasFlip(t)?selectedDeskSend.get(t.id):isTrack?'gain':'level');
   const deckTitle=E('div','desk-fader-title');deckTitle.append(largeLabel);
   const flipRow=E('div','desk-flip-position');if(flip){flipRow.append(flip);switches.classList.add('desk-controls-with-flip');switches.append(flipRow);}else flipRow.setAttribute('aria-hidden','true');
   const channelNo=E('span','desk-channel-number');
   const number=channelIndex+1;channelNo.textContent=String(number).padStart(2,'0');channelNo.title='Channel '+number;
   wireMeterFaderReset(db.u,fader);deck.append(deckTitle,fader,db.u,channelNo);strip.append(patchBay,label,hardware,sendSection,switches);if(!flip)strip.append(flipRow);strip.append(deck);consoleBank.append(strip);deskMeterObserver?.observe(db.u);
   consoleControls.set(t.id,{t,db,fader,nudgeChannelLevel,pan,mute,solo,slots,patch,jack,sendButtons,outputSelect,largeLabel,flip});
  }
  refreshDeskScrollBounds();deskScroll.scrollLeft=limit(left,0,deskScrollLimit);invalidateDeskCordLayout();
 }
 paintConsolePatch();
 for(const {t,fader,pan,mute,solo,slots,sendButtons,outputSelect,largeLabel,flip} of consoleControls.values()){
  fader.closest('.console-strip')?.style.setProperty('--console-accent',/^#[0-9a-f]{6}$/i.test(t.color??'')?t.color:t.id==='main'?'#cb641a':'#148974');
  for(const [i,{slot,bypass}] of slots.entries()){
   const f=t.fx[i],missing=f.unavailable,name=insertTitle(f,INSERTS);
   const short={dubpitch:'TUNE',peq:'EQ',nodeEq:'DUB EQ',graphicEq:'GRAPHIC EQ',dubcomp:'COMP',comp:'COMP',dubdelay:'DLY',delay:'DLY',reverb:'VERB',widener:'WIDE',gate:'GATE',limiter:'LIMIT',high:'HPF',low:'LPF'}[f.type];
   slot.textContent=name?(proInsert(f)?.[4]||short||name):'—';slot.title=t.name+' · '+(name||('Insert '+(i+1)))+(INSERTS[f.type]?' · '+insertBypassHint:'');const category=effectCategoryByType.get(f.type);for(const el of [slot,bypass]){if(category){el.dataset.effectCategory=category.name;el.style.setProperty('--slot-led',category.accent);}else{delete el.dataset.effectCategory;el.style.removeProperty('--slot-led');}}
   slot.dataset.loaded=String(!!name);slot.dataset.bypassed=String(!!name&&!f.on);
   slot.disabled=!!missing;if(missing)slot.title+=' · Plug-in unavailable';
   bypass.disabled=!name||!!missing;bypass.setAttribute('aria-pressed',String(!!name&&!f.on));
  }
  if(outputSelect){
   const select=outputSelect.querySelector('select'),choices=trackOutputChoices(t),signature=JSON.stringify(choices);
   if(select.dataset.choices!==signature){
    select.replaceChildren(...choices.map(([id,name])=>{const o=E('option');o.value=id;o.textContent=name;return o;}));select.dataset.choices=signature;
   }
   const out=String(t.output||'main');select.value=choices.some(([id])=>id===out)?out:'main';select.routeTrigger?.refresh();
  }
  const sendTargets=sendButtons.length?sendChoices(t):[],sig=JSON.stringify(sendTargets);
  let selected=selectedDeskSend.get(t.id);
  if(flip){
   if(!Number.isInteger(selected)||selected<0||selected>=sendButtons.length)
    selected=t.sends.findIndex(s=>!!s.target);
   if(selected>=0)selectedDeskSend.set(t.id,selected);else selectedDeskSend.delete(t.id);
   flip.textContent=selected>=0?'Flip '+String.fromCharCode(65+selected):'Flip';
   if(!deskSendSelected(t)?.target)deskFadersFlipped.delete(t.id);
   const flipped=deskHasFlip(t);
   flip.setAttribute('aria-pressed',String(flipped));
   flip.title=flipped?'Send fader active · press F to return to Channel':'Channel fader active · press F to flip to the selected send';
  }
  for(const [i,{slot,sendJack,row,letter,trigger}] of sendButtons.entries()){
   const item=t.sends[i],target=auxes.find(a=>a.id===item?.target);
   if(slot.dataset.choices!==sig){
    slot.replaceChildren(...sendTargets.map(([id,label])=>{const opt=E('option');opt.value=id;opt.textContent=id?label:'No Send';return opt;}));
    slot.dataset.choices=sig;
   }
   const chosen=target?.id??'';if(slot.value!==chosen)slot.value=chosen;
   slot.dataset.active=String(!!target);sendJack.dataset.active=slot.dataset.active;row.dataset.active=slot.dataset.active;
   trigger.dataset.active=String(!!target);trigger.refresh();letter.setAttribute('aria-pressed',String(selected===i));row.dataset.selected=String(selected===i);
  }
  const selectedName='Send '+String.fromCharCode(65+(selectedDeskSend.get(t.id)??0));
  largeLabel.textContent=deskHasFlip(t)?selectedName:'Channel';
  fader.control.setAttribute('aria-label',t.name+' '+(deskHasFlip(t)?selectedName+' level':'channel volume'));
  fader.refreshLevel?.();pan?.refreshLevel?.();mute?.setAttribute('aria-pressed',String(!!t.mute));solo?.setAttribute('aria-pressed',String(mixValue(t,'solo')));
 }
}

let viewerMixerKey='',viewerSpectrumLast=-Infinity;
const viewerFFT=[new Float32Array(4096),new Float32Array(4096)];
const stripSpectrogram=createMasterSpectrogram({rainbowFloor:-95,rainbowOffset:-20*Math.log10(.42/2)}),stripSpecColumns=96,stripSpecRows=96,stripSpecPeriod=50;
const stripSpecHistory=new Uint16Array(stripSpecColumns*stripSpecRows);
let stripSpecPalette=null,stripSpecHasFrames=false,stripSpecChannel=null,stripSpecContext=null,stripSpecMeters=null;
function selectedViewerChannel(channels=orderedDisplayRows()){
 const selectedId=stripOverride?.track===active?stripOverride.id:active;
 return channels.find(c=>c.id===selectedId)||mainStrip;
}
function clearViewerSpectrumHistory(){
 stripSpecHistory.fill(0);stripSpecHasFrames=false;viewerSpectrumLast=-Infinity;stripSpectrogram.set(null,0);
}
function updateViewerSpectrumChannel(selected){
 const title=$('viewerSpectrumTitle'),canvas=$('viewerSpectrumCanvas');
 if(title.textContent!==selected.name)title.textContent=selected.name;
 const label=selected.name+' output spectrogram, frequency vertically and time horizontally';
 if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label);
 if(stripSpecChannel!==selected||stripSpecContext!==audio){
  stripSpecChannel=selected;stripSpecContext=audio;stripSpecMeters=null;clearViewerSpectrumHistory();
 }
}
function viewerChannelSpectrumMeters(selected){
 if(!audio||!router)return null;
 if(selected.id==='main')return analyserL&&analyserR?[analyserL,analyserR]:null;
 return (selected.kind==='track'?nodes.get(selected.id)??trackNode(selected):auxMeter(selected.id))?.meters??null;
}
function renderViewerFaders(channels,selected){
 const key=JSON.stringify(channels.map(t=>[t.id,t.name,trackMeterChannels(t),channelAccent(t)]));
 if(key!==viewerMixerKey){
  viewerMixerKey=key;viewerFaders.clear();viewerFaderMeters.length=0;
  const x=viewerFaderBank.scrollLeft;viewerFaderBank.replaceChildren();
  for(const t of channels){
   const isTrack=t.kind==='track',cell=E('div','viewer-channel-fader');
   const label=control(t.name,'Show '+t.name+' inserts',()=>{stripSelect.value=String(t.id);stripSelect.onchange();});
   label.dataset.channelNumber=channelDisplayText(t,channels);
   const db=trackDisplay(t),fader=verticalFader(t,isTrack||t.id==='main'?3.5:12,
    ()=>isTrack?Math.max(-60,20*Math.log10(t.gain)):t.level,
    v=>{
     if(isTrack){
      t.gain=v<=-60?0:Math.pow(10,v/20);
      router?.syncTrackGains(routingData());
      queueMasterOverview();
     }else{t.level=v;syncRouting();}
     refreshChannelFaders(t.id);
    },isTrack,()=>0,()=>((isTrack?'CHANNEL':t.id==='main'?'MASTER':'AUX RETURN')+' '+channelDisplayNumber(t)));
   wireMeterFaderReset(db.u,fader);cell.append(label,fader,db.u);viewerFaderBank.append(cell);viewerFaders.set(t.id,{label,fader,cell});viewerFaderMeters.push([t.id,db]);
  }
  viewerFaderBank.scrollLeft=x;
 }
 for(const [id,v] of viewerFaders){
  v.label.setAttribute('aria-pressed',String(id===selected.id));
  v.cell.classList.toggle('selected',id===selected.id);v.fader.refreshLevel?.();
 }
}
function refreshChannelFaders(id){
 if(activePrecisionStrip===id)return;
 for(const f of [$('track-'+id)?.querySelector('.track-fader'),$(String(id))?.querySelector('.track-fader'),document.querySelector('.master-track-row .track-fader')].filter((f,i)=>i<2||id==='main'))f?.refreshLevel?.();
 viewerFaders.get(id)?.fader.refreshLevel?.();
 consoleControls.get(id)?.fader.refreshLevel?.();
}
const shortStripQuery=matchMedia('(pointer:coarse) and (orientation:landscape) and (max-height:500px)');
let lowerChoiceExplicit=false;
function syncViewerLower(){
 const mode=viewerLowerMode.value;
 viewerFaderBank.hidden=mode!=='faders';$('viewerLowerSpectrum').hidden=mode!=='spectrum';
 viewerSpectrumLast=-Infinity;paint();
}
viewerLowerMode.onchange=()=>{lowerChoiceExplicit=true;syncViewerLower();};
function defaultViewerLower(){
 if(lowerChoiceExplicit)return;
 viewerLowerMode.value=shortStripQuery.matches?'inserts':'faders';
 viewerFaderBank.hidden=viewerLowerMode.value!=='faders';$('viewerLowerSpectrum').hidden=true;
}
defaultViewerLower();
shortStripQuery.addEventListener?.('change',()=>{defaultViewerLower();if(viewMode==='channel-strip'&&!viewerDock.hidden)paint();});
function paintViewerLower(){
 if(viewerDock.hidden)return false;
 if(viewMode==='mixer-console'){
  // During a stopped console gesture, the meters have no new samples.
  // Keep the live/mic path unchanged and let the held peaks catch up on release.
  if(activePrecisionStrip!==null&&!running&&!recording&&!micTap)return true;
  const now=performance.now();
  // Budget a steady visible-meter cadence independently of the fader gesture.
  const shortBoard=consoleControls.size<=6;
  if(now-deskMeterPaintAt<(now-deskScrollMovedAt<110&&activePrecisionStrip===null?33:shortBoard?15:23))return true;
  deskMeterPaintAt=now;
  const routedInputs=running&&router?new Set(tracks.filter(t=>typeof t.output==='number').map(t=>t.output)):null;
  for(const [id,e] of consoleControls){
   if(id!==activePrecisionStrip&&deskOffscreenMeters.has(e.db.u))continue;
   if(routedInputs?.has(id)&&!nodes.has(id))trackNode(e.t);
   drawTrackDb(id,e.db);
  }
  return true;
 }
 if(viewMode!=='channel-strip')return false;
 if(viewerLowerMode.value==='inserts')return true;
 if(viewerLowerMode.value==='faders'){for(const [id,e] of viewerFaderMeters)drawTrackDb(id,e);return true;}
 const canvas=$('viewerSpectrumCanvas');
 if(!canvas?.clientWidth||!canvas.clientHeight)return true;
 const selected=selectedViewerChannel();updateViewerSpectrumChannel(selected);
 const live=(running||sweepVoice)&&audio?.state==='running';
 const meters=live?viewerChannelSpectrumMeters(selected):null;
 const playing=!!(live&&meters?.[0]&&meters?.[1]);
 if(playing&&(!stripSpecMeters||meters[0]!==stripSpecMeters[0]||meters[1]!==stripSpecMeters[1])){
  if(stripSpecHasFrames)clearViewerSpectrumHistory();
  stripSpecMeters=meters;
 }
 const palette=masterSpecPalette.value;
 if(palette!==stripSpecPalette){stripSpectrogram.setPalette(palette);stripSpecPalette=palette;}
 const now=performance.now();
 if(playing&&now-viewerSpectrumLast>=stripSpecPeriod){
  viewerSpectrumLast=now;
  meters[0].getFloatFrequencyData(viewerFFT[0]);meters[1].getFloatFrequencyData(viewerFFT[1]);
  pushStripSpectrum(stripSpecHistory,stripSpecColumns,stripSpecRows,viewerFFT[0],viewerFFT[1],audio.sampleRate,meters[0].fftSize);
  stripSpecHasFrames=true;
  stripSpectrogram.set(stripSpecHistory,stripSpecColumns,stripSpecRows);
 }
 canvas.dataset.live=String(!!playing);
 stripSpectrogram.paint(canvas,stripSpecColumns*stripSpecPeriod/1000,stripSpecHasFrames?'':'Play audio to see the live spectrogram');
 return true;
}

const dockLocalView=mode=>mode==='orbit'||mode==='channel-strip'||mode==='mixer-console';
// Plot alignment is independent of the shared one-knob CSS template.
let stripPlotObserver=null;
function refreshStripDialTemplate(rack){
 stripPlotObserver?.disconnect();
 const frames=[...rack.querySelectorAll('.viewer-plugin:not(.tune-river-window) .fx-card.fx-hardware>:is(.fx-effect-history,.fx-compressor-history,.fx-display,.fx-live-image,.muse-v5-glass)')]
  .map(plot=>({plot,card:plot.closest('.viewer-plugin')}));
 if(!frames.length)return;
 const measure=()=>{
  const short=matchMedia('(max-height:475px) and (orientation:landscape)').matches;
  const geometries=frames.map(({plot,card})=>({plot,rect:card.getBoundingClientRect()}));
  // Measure the fixed card aperture, never another loaded plug-in.
  for(const {plot,rect} of geometries){
   const w=Math.max(1,short?(rect.width-32)/2:rect.width-22);
   const h=short?limit(.12*innerHeight+55,82,115):limit(rect.height-304,132,206);
   plot.style.setProperty('--strip-graph-w',w+'px');
   plot.style.setProperty('--strip-graph-h',h+'px');
   plot.style.removeProperty('--strip-graph-x');plot.style.removeProperty('--strip-graph-y');
  }
  const offsets=geometries.map(({plot,rect})=>{
   const box=plot.getBoundingClientRect();
   return {plot,x:rect.left+(short?9:11)-box.left,y:rect.top+(short?37:46)-box.top};
  });
  for(const {plot,x,y} of offsets){
   plot.style.setProperty('--strip-graph-x',x+'px');
   plot.style.setProperty('--strip-graph-y',y+'px');
  }
 };
 if(typeof ResizeObserver!=='undefined'){
  stripPlotObserver=new ResizeObserver(measure);stripPlotObserver.observe(rack);
 }
 measure();
}
const mobileStripQuery=matchMedia('(pointer:coarse) and (max-width:600px), (pointer:coarse) and (orientation:landscape) and (max-height:500px)');
const viewerInsertPager=$('viewerStripEffects');
function handleStripCarousel(e){
 const direction=deskArrowDirection(e.key)||deskArrowDirection(e.code),target=e.composedPath?.()[0]??e.target;
 if(!direction||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
    viewerDock.hidden||viewMode!=='channel-strip'||stripPanel.hidden||activeCommand||fly||
    document.querySelector('dialog[open]')||
    target?.closest?.('input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role=slider],[role=combobox],[role=menu],#pluginWindows'))return false;
 const max=viewerInsertPager.scrollWidth-viewerInsertPager.clientWidth;
 e.preventDefault();e.stopImmediatePropagation();
 if(max<1)return true;
 if(!e.repeat)viewerInsertPager.scrollTo({left:direction>0?max:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 return true;
}
mobileStripQuery.addEventListener?.('change',()=>{stripKey='';renderViewerStrip();});
let stripReorder=null;
function reorderStripInsert(track,from,to){
 const fx=track.fx,source=fx[from],target=fx[to];
 if(!editOK()||!INSERTS[source?.type]||!target||target.unavailable||from===to)return false;
 if(running&&fx.some(f=>f.type==='multiband')){status('Pause playback before rearranging latency-bearing Multiband inserts.');return false;}
 if(!target.type)return insertTransfer(track,from,track,to,false);
 const positions=fx.map((slot,i)=>slot.type&&!slot.unavailable?i:-1).filter(i=>i>=0),
  a=positions.indexOf(from),b=positions.indexOf(to);
 if(a<0||b<0)return false;
 const order=positions.map(i=>fx[i]);order.splice(b,0,order.splice(a,1)[0]);
 const changed=positions.filter((i,j)=>fx[i]!==order[j]);
 pushEditHistory({insertTransfer:changed.map(i=>insertSnapshot(track,i).insert)});
 const moved=[];
 for(const i of changed){
  const key=pluginKey(track,i),win=pluginWindows.get(key);
  if(win){stopBandAuditionIn(win.root);pluginWindows.delete(key);moved.push([win,positions[order.indexOf(fx[i])]]);}
 }
 for(const i of changed)fx[i]=order[positions.indexOf(i)];
 for(const [win,i] of moved){
  const key=pluginKey(track,i);Object.assign(win,{key,t:track,i,last:null,fit:null});
  win.retarget(track,i);pluginWindows.set(key,win);
 }
 syncRouting();draw();if(moved.length)fitPluginWindows();
 status('Moved '+insertTitle(source,INSERTS)+' to insert '+(to+1)+'.');
 return true;
}
function clearStripReorder(){
 const d=stripReorder;if(!d)return;
 stripReorder=null;cancelAnimationFrame(d.frame);d.preview?.remove();
 d.cell.classList.remove('strip-reorder-source');
 d.target?.classList.remove('strip-reorder-target');
}
function stripReorderTarget(x,y){
 const cell=document.elementFromPoint(x,y)?.closest('.viewer-fit-slot');
 return cell?.parentElement===viewerInsertPager?cell:null;
}
function paintStripReorder(d){
 const rack=viewerInsertPager,r=rack.getBoundingClientRect(),edge=35;
 if(!d.cell.isConnected||viewerDock.hidden||viewMode!=='channel-strip'){clearStripReorder();return;}
 if(d.y>=r.top&&d.y<=r.bottom&&d.x>=r.left&&d.x<=r.right){
  const speed=d.x<r.left+edge?-8:d.x>r.right-edge?8:0;
  if(speed)rack.scrollLeft+=speed;
 }
 const cell=stripReorderTarget(d.x,d.y);
 const target=cell&&cell!==d.cell&&!d.track.fx[+cell.dataset.fitInsert]?.unavailable?cell:null;
 if(target!==d.target){
  d.target?.classList.remove('strip-reorder-target');
  target?.classList.add('strip-reorder-target');
  d.target=target;
 }
 d.frame=requestAnimationFrame(()=>paintStripReorder(d));
}
function wireStripReorder(handle,cell,track,from){
 if(!handle)return;
 handle.classList.add('strip-reorder-handle');
 handle.title='Drag to reorder this plug-in · Shift-drag to copy to an empty insert';
 handle.addEventListener('dragstart',e=>e.preventDefault());
 handle.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||e.target.closest('button,input,select,a,[role=slider]')||!editOK())return;
  e.preventDefault();clearStripReorder();
  stripReorder={id:e.pointerId,track,from,copy:e.shiftKey,cell,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,frame:0,target:null,preview:null};
  handle.setPointerCapture(e.pointerId);
 });
 handle.addEventListener('pointermove',e=>{
  const d=stripReorder;
  if(!d||d.cell!==cell||d.id!==e.pointerId)return;
  d.x=e.clientX;d.y=e.clientY;
  if(!d.preview){
   if(Math.hypot(d.x-d.x0,d.y-d.y0)<5)return;
   d.preview=E('span','insert-drag-preview');d.preview.textContent=insertTitle(track.fx[from],INSERTS);
   d.preview.setAttribute('aria-hidden','true');document.body.append(d.preview);
   cell.classList.add('strip-reorder-source');paintStripReorder(d);
  }
  d.preview.style.transform='translate3d('+limit(d.x+14,4,Math.max(4,innerWidth-174))+'px,'+limit(d.y-28,4,Math.max(4,innerHeight-31))+'px,0)';
 });
 const end=(e,drop)=>{
  const d=stripReorder;if(d?.cell!==cell||d.id!==e.pointerId)return;
  const to=drop&&d.preview?stripReorderTarget(e.clientX,e.clientY):null;
  clearStripReorder();
  if(to){const i=+to.dataset.fitInsert;if(d.copy||e.shiftKey)insertTransfer(track,from,track,i,true);else reorderStripInsert(track,from,i);}
 };
 handle.addEventListener('pointerup',e=>end(e,true));
 handle.addEventListener('pointercancel',e=>end(e,false));
 handle.addEventListener('lostpointercapture',e=>end(e,false));
}
function renderViewerStrip(){
 if(viewerDock.hidden)return;
 if(viewMode==='mixer-console'){renderMixerConsole();return;}
 if(viewMode!=='channel-strip')return;
 if(stripOverride&&stripOverride.track!==active)stripOverride=null;
 const channels=orderedDisplayRows();
 const selected=selectedViewerChannel(channels);
 updateViewerSpectrumChannel(selected);
 renderViewerFaders(channels,selected);
 const sampleRate=audio?.sampleRate??48000;
 const key=JSON.stringify([selected.id,channels.map(c=>[c.id,c.name]),selected.fx.map(f=>[f.type,f.edition,f.on,f.unavailable?.name]),sampleRate,bpm(),$('meter').value]);if(key===stripKey)return;stripKey=key;
 const opts=channels.map(c=>{const o=E('option');o.value=c.id;o.textContent=channelDisplayText(c,channels)+' · '+c.name;return o;});
 stripSelect.replaceChildren(...opts);stripSelect.value=String(selected.id);
 const rack=viewerInsertPager,slots=$('viewerStripSlots');
 const priorPosition=rack.dataset.channel===String(selected.id)?rack.scrollLeft:0;
 rack.dataset.channel=String(selected.id);

 clearStripReorder();slots.replaceChildren();rack.replaceChildren();
 const emptyInserts=[];
 for(const [i,f] of selected.fx.entries()){
  const def=INSERTS[f.type],cell=E('div','viewer-fit-slot');
  cell.dataset.fitInsert=i;if(f.type==='peq')cell.classList.add('viewer-fit-pro-eq');
  if(!def){
   cell.classList.add('viewer-fit-empty');
   const open=control(f.unavailable?.name??('＋ Insert '+(i+1)),
    f.unavailable?.name??('Add effect to '+selected.name+' insert '+(i+1)),()=>openInsertMenu(selected,i,open));
   open.classList.add('viewer-fit-open');open.setAttribute('aria-haspopup','dialog');open.disabled=!!f.unavailable;
   if(!f.unavailable){open.textContent='＋';open.title='Add insert '+(i+1);cell.classList.add('viewer-compact-empty');emptyInserts.push(cell);}else rack.append(cell);
   cell.append(open);continue;
  }
  rack.append(cell);
  const shell=createPluginShell(selected,i,{embedded:true});cell.append(shell.root);
  const {body,actionFooter}=shell;
  const pitchChrome=preparePitchChrome(shell,f.type==='dubpitch');
  renderPremiumFxRack({effectCategoryByType,rack:body,loaded:[[selected,f,i]],INSERTS,fxParams,sync:syncRackRouting,snapshotFxControls,recordFxControls,draw,toggleInsert,showSlot,channelTag,bpm,sampleRate,fxMeterSource,compareProEQ,tuneKeySources,autoTuneKey,followTuneSongKey,meter:sig,E,control,single:true,actionFooter,pitchChrome});
  // Docked hardware belongs to the visible chassis, not the scrolling
  // renderer card. Reuse the original fasteners and bypass button.
  const chassis=pitchChrome?shell.root:body;
  chassis.classList.add('strip-insert-chassis');
  wireStripReorder(shell.root.querySelector('.dub-strip-heading'),cell,selected,i);
  const screws=body.querySelector('.fx-hardware > .fx-screws'),bypass=shell.root.querySelector('button.fx-led');
  if(screws){screws.classList.add('strip-insert-screws');chassis.append(screws);}
  if(bypass){
   bypass.classList.add('strip-insert-bypass');
   const category=effectCategoryByType.get(f.type);
   if(category){
    bypass.dataset.effectCategory=category.name;
    bypass.style.setProperty('--fx-accent',category.accent);
   }
   chassis.append(bypass);
  }
 }
 rack.append(...emptyInserts);
 refreshStripDialTemplate(rack);
 rack.scrollLeft=priorPosition;
}
stripSelect.onchange=()=>{
 const track=tracks.find(t=>String(t.id)===stripSelect.value);
 if(track)choose(track);
 else{stripOverride={id:stripSelect.value,track:active};renderViewerStrip();}
};

let viewMode='mixer-console',orbitLast=0,orbitLevels=new Map(),orbitRedraw=0,orbitMasterImage={balance:0,side:0,energy:0};
try{const lastView=localStorage.getItem('dub-viewer-mode');if(lastView==='scope-trace'||isWaterfallView(lastView)||[...viewerView.options].some(o=>o.value===lastView)){viewMode=lastView;if(isWaterfallView(lastView))waterfallStyle.value=lastView;}}catch{}
const orbitMasterL=new Float32Array(4096),orbitMasterR=new Float32Array(4096);
function readOrbitMaster(){
 if(!(running||sweepVoice)||!analyserL||!analyserR)return {balance:0,side:0,energy:0};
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
  orbitLast=now;orbitMasterImage=readOrbitMaster();orbitLevels=new Map(tracks.map(t=>[t.id,running&&nodes.has(t.id)?Math.min(1,Math.max(...nodes.get(t.id).meters.map(a=>samplePeak(a,2048)))):0]));
 }
 orbit.update(tracks.map(t=>({id:t.id,name:t.name,color:t.color,x:Math.round(t.pan*100),y:t.gain>0?Math.round(20*Math.log10(t.gain)*10)/10:-60,z:Math.round((t.orbitDepth??0)*100),width:Math.round((t.orbitWidth??1)*100),mute:t.mute,loaded:!!t.clips.length,level:orbitLevels.get(t.id)||0})),active,orbitMasterImage);
}
let viewerSwitchPending=false,viewerSuspendSignature=null;
function syncViewerControls(state,intent=false){
 viewerView.disabled=false;
 if(state&&state.view!==viewMode){
  if(!intent||viewerSwitchPending||viewerFrame.hidden||viewerDock.hidden||dockLocalView(viewMode))return;
  viewMode=state.view;
  try{localStorage.setItem('dub-viewer-mode',viewMode);}catch{}
 }
 viewerView.value=viewerMenuValue(viewMode);
 $('dubChannelPicker').hidden=viewMode!=='channel-strip';
 $('dubOrbitStyleWrap').hidden=viewMode!=='orbit';
 $('dubDockWaterfallStyleWrap').hidden=true;if(isWaterfallView(viewMode))waterfallStyle.value=viewMode;
 const colorWrap=$('dubDockColorWrap');colorWrap.hidden=viewMode==='listen'||viewMode==='channel-strip'||viewMode==='orbit';
 $('dubDockListenColorWrap').hidden=viewMode!=='listen';
 if(dockLocalView(viewMode)||!state)return;
 if(state.listeningColor&&viewMode==='listen')viewerListenColor.value=state.listeningColor;
 if(state.color&&!viewerSpectrumSelection)viewerColor.value=state.color;
}
function commitViewerFrame(api=viewerApi()){
 if(!api||viewerDock.hidden||dockLocalView(viewMode))return false;
 viewerSwitchPending=true;
 try{
  viewerFrame.hidden=false;
  if(viewerSuspendSignature!==null){
   if(viewerSuspendSignature!==viewerMixKey(audioRenderRouting()))viewerEpoch++;
   viewerSuspendSignature=null;api.resume?.();viewerSyncKey='';
  }
  api.setView(viewMode);
  return true;
 }finally{viewerSwitchPending=false;}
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
 if(!useConsole&&deskColorTarget)closeDeskColorPicker();
 // Move the original transport, not a duplicate: state, handlers and meters
 // stay attached when the console opens or switches to another view.
 if(useConsole)prepareConsolePrecision();
 if(useConsole&&studioTransport.parentNode!==consoleTransport)consoleTransport.append(studioTransport);
 else if(!useConsole&&studioTransport.parentNode===consoleTransport)transportHome.after(studioTransport);
 viewerDock.toggleAttribute('data-expanded',expanded);
 document.documentElement.toggleAttribute('data-dub-viewer-lock',expanded);
 viewerDock.toggleAttribute('data-aligned-3d',['depth','depth-waterfall','depth-hybrid','depth-surface','scope'].includes(viewMode));
 if(expanded&&!viewerInert.length){
  viewerInert=[...viewerDock.parentElement.children].filter(el=>el!==viewerDock&&!el.inert);
  for(const el of viewerInert)el.inert=true;
 }else if(!expanded){
  for(const el of viewerInert)el.inert=false;
  viewerInert=[];
 }
}
viewerView.onchange=event=>{
 viewerHistoryScrub=null;cancelDeskChannelDrag();
 if(arrowScrub?.viewer)finishArrowScrub(false);
 stopBandAuditionIn(viewerDock);if(event!==null)viewMode=viewerView.value==='depth-waterfall'?waterfallStyle.value:viewerView.value;
 try{localStorage.setItem('dub-viewer-mode',viewMode);}catch{}
 syncViewerWorkspace();paintViewerPosition();
 if(viewMode!=='channel-strip'){stripKey='';$('viewerStripEffects').replaceChildren();}
 viewerFrame.hidden=true;orbitPanel.hidden=viewMode!=='orbit';stripPanel.hidden=viewMode!=='channel-strip';consolePanel.hidden=viewMode!=='mixer-console';
 if(dockLocalView(viewMode)){
  const api=viewerApi();
  if(viewerLinked&&api?.suspend?.())viewerSuspendSignature=viewerMixKey(audioRenderRouting());
  else if(viewerSuspendSignature===null){api?.detach();viewerLinked=false;}
  viewerSyncKey='';syncViewerControls(null);if(viewMode==='orbit')updateOrbit();else{orbit.hide();renderViewerStrip();paint();}
 }else{
  orbit.hide();syncViewerControls(null);
  if(!viewerFrame.getAttribute('src')){
   viewerFrame.loading='eager';viewerFrame.src='./dub-viewer/embed.html?v=jan2-release-r1';
  }else if(commitViewerFrame()){registerViewerControls();linkDubViewer();}
 }
};
const focusViewerWorkspace=()=>{if(!viewerDock.hidden){viewerDock.tabIndex=-1;viewerDock.focus({preventScroll:true});}};
const workspaceFocus=createWorkspaceFocus({
 inScope:(control,doc)=>doc!==document||!!control.closest('.studio,#pluginWindows,#insertFlyout,#dubRoomFloat,#dubRoomCollab'),
 focusWorkspace:()=>{if(!viewerDock.hidden)focusViewerWorkspace();else{const workspace=document.querySelector('.studio');workspace.tabIndex=-1;workspace.focus({preventScroll:true});}},
 blocked:()=>!!(fly||activeCommand||document.querySelector('dialog[open],[data-desk-color-popover]:not([hidden])')||!$('beatTapPanel').hidden&&$('beatTapPanel').contains(document.activeElement)||!soundMenu.hidden&&soundMenu.contains(document.activeElement)),
 onCommit:(control,doc)=>{if(doc===document&&activeCommand?.panel.contains(control)&&control.matches('select'))closeCommands();}
});
waterfallStyle.onchange=()=>{if(!isWaterfallView(viewMode))return;viewMode=waterfallStyle.value;try{localStorage.setItem('dub-waterfall-style',viewMode);}catch{}viewerView.onchange(null);};

const UNIVERSAL_PALETTES=['blue','warm','heat','rainbow'];
const PLUGIN_PALETTES={blue:['#76b6ff','#155fbd'],warm:['#ffc078','#965315'],heat:['#b8de55','#39751c'],rainbow:['#5db9d5','#166989']};
let viewerSpectrumSelection='blue',paletteSyncing=false;
try{const previous=localStorage.getItem('dub-universal-palette')??localStorage.getItem('dub-viewer-spectrum-color')??localStorage.getItem('dubListenPalette');if(UNIVERSAL_PALETTES.includes(previous))viewerSpectrumSelection=previous;}catch{}
function setUniversalPalette(value,fromFrame=false){
 if(!UNIVERSAL_PALETTES.includes(value)||paletteSyncing)return;
 paletteSyncing=true;
 try{
  viewerSpectrumSelection=value;
  try{for(const key of ['dub-universal-palette','dub-viewer-spectrum-color','dubListenPalette','dub-master-spec-palette','dub-master-spec-palette-pearl'])localStorage.setItem(key,value);}catch{}
  viewerColor.value=viewerListenColor.value=value;
  const p=$('masterSpecPalette');if(p)p.value=value;
  document.documentElement.dataset.universalPalette=value;
  const meterStyle=document.documentElement.style,colors=globalThis.DubListeningHD;
  if(value==='heat'){meterStyle.removeProperty('--dub-db-fill');meterStyle.removeProperty('--dub-db-out');}
  else if(colors){const stops=Array.from({length:65},(_,i)=>'rgb('+colors.color(value,i/64,1).join(',')+') '+(i*100/64)+'%').join(',');meterStyle.setProperty('--dub-db-fill','linear-gradient(to top,'+stops+')');meterStyle.setProperty('--dub-db-out','linear-gradient(90deg,'+stops+')');}
  document.documentElement.style.setProperty('--dub-plugin-primary',PLUGIN_PALETTES[value][document.documentElement.dataset.finish==='pearl'?1:0]);
  masterSpectrogram.setPalette(value);liveMasterSpectrogram.setPalette(value);queueMicrotask(()=>paint());
  const api=viewerApi();
  if(api){if(api.getControls?.()?.color!==value)api.setColor(value);api.setListeningPalette?.(value);}
  dispatchEvent(new CustomEvent('dub-palette-change',{detail:value}));
 }finally{paletteSyncing=false;}
}
viewerColor.value=viewerListenColor.value=viewerSpectrumSelection;
viewerColor.onchange=()=>setUniversalPalette(viewerColor.value);
viewerListenColor.onchange=()=>setUniversalPalette(viewerListenColor.value);
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===viewerFrame.contentWindow&&e.data?.type==='dub-user-palette')setUniversalPalette(e.data.palette,true);});
// Private rendered-mix cache keyed by actual clips, routing and controls.
// Never pre-render while recording; coalesce requests without uploading PCM.
const viewerBufferIds=new WeakMap();let viewerBufferSeq=0,viewerMixCache=null,viewerMixRender=null,viewerMixRevision=0,viewerWindowCache=null,viewerWindowJob=null,viewerDryKey=null,viewerDryRevision=null;
function viewerMixKey(strips){
 return JSON.stringify(strips,(key,value)=>{
  if(value instanceof AudioBuffer){if(!viewerBufferIds.has(value))viewerBufferIds.set(value,++viewerBufferSeq);return {bufferId:viewerBufferIds.get(value)};}
  return key==='meter'||key==='selected'?undefined:value;
 });
}
function viewerReadyRevision(){
 const rate=sessionRenderRate(),key=rate+'|'+viewerMixKey(audioRenderRouting());
 return viewerMixCache?.key===key?viewerMixCache.revision:viewerDryKey===key?viewerDryRevision:null;
}
// Dry routes can be rendered exactly in a bounded window: clip fades are
// anchored in their original source time, and there is no effect state to
// invent. Never allocate a whole-song stereo buffer just to draw six seconds.
// Trim and the stock mid/side widener are instantaneous gain matrices;
// their windowed render is identical to the full mix. Stateful filters,
// dynamics and tails still use the full exact render and memory guard.
const viewerDryMix=strips=>strips.every(s=>!(s.fx??[]).some(f=>f.on&&f.type&&!['trim','widener'].includes(f.type))&&(s.deskEq??[]).every(v=>v===0));
const viewerLowMemory=()=>navigator.maxTouchPoints>0||Number.isFinite(navigator.deviceMemory)&&navigator.deviceMemory<=4;
async function viewerDryPCM(strips,rate,key,target,historySpan,prefetch){
 const totalFrames=Math.ceil(sessionMixBounds(strips).end*rate),pad=Math.min(2.4,Math.max(0,Number(prefetch)||0));
 const base=Math.min(totalFrames,Math.max(0,Math.floor((target-Math.min(8,Math.max(0,Number(historySpan)||0))-.8-pad)*rate))),end=Math.min(totalFrames,Math.ceil((target+pad)*rate)+1);
 if(end<=base)return null;
 if(viewerDryKey!==key){viewerDryKey=key;viewerDryRevision=++viewerMixRevision;viewerWindowCache=null;}
 const revision=viewerDryRevision;
 let entry=viewerWindowCache;
 if(!entry||entry.key!==key||entry.base>base||entry.end<end){
  if(viewerWindowJob)try{await viewerWindowJob.promise;}catch{};
  if(viewerDryKey!==key)return null;
  entry=viewerWindowCache;
  if(!entry||entry.key!==key||entry.base>base||entry.end<end){
   const from=Math.max(0,Math.floor(base/(rate*4))*4)*rate,to=Math.min(totalFrames,from+24*rate,Math.ceil(end/(rate*4))*4*rate+12*rate),snapshot=previewMixWindow(strips,from/rate,to/rate,24);
   const job={key,promise:null};job.promise=(async()=>{const n=to-from;let mix=null;if(snapshot.some(t=>t.kind==='track'&&t.clips.length))mix=await renderSessionMix(snapshot,rate);if(viewerDryKey!==key||key!==rate+'|'+viewerMixKey(audioRenderRouting()))return null;return {key,revision,base:from,end:to,mix};})();viewerWindowJob=job;
   try{entry=await job.promise;if(entry)viewerWindowCache=entry;}finally{if(viewerWindowJob===job)viewerWindowJob=null;}
  }
 }
 if(!entry||viewerDryKey!==key||entry.revision!==revision||entry.base>base||entry.end<end)return null;
 const channels=[0,1].map(ch=>{const out=new Float32Array(end-base),src=entry.mix?.getChannelData(ch);if(src){const start=base-entry.base,finish=Math.min(src.length,end-entry.base);if(finish>start)out.set(src.subarray(start,finish));}return out;});
 if(arrowScrub?.viewer)arrowScrub.previewRevision=revision;
 return {rate,base,totalFrames,revision,channels,isCurrent:()=>viewerDryKey===key&&viewerDryRevision===revision&&key===rate+'|'+viewerMixKey(audioRenderRouting())};
}
// Cache acquisition is shared with scrub previews; radar may request a new
// whole render only while transport is stopped (existing scrub rules unchanged).
async function viewerAcquireMix(strips,rate,key,allowRender=true){
 if(!viewerMixCache||viewerMixCache.key!==key){
  if(viewerMixRender&&viewerMixRender.key!==key)return null;
  if(!viewerMixRender){
   if(!allowRender)return null;
   const snapshot=previewMixWindow(strips,0,Infinity,Infinity),render={key,promise:renderSessionMix(snapshot,rate)};
   viewerMixRender=render;
   render.promise.then(mix=>{if(viewerMixRender===render)viewerMixCache={key,mix,revision:++viewerMixRevision};},()=>{}).finally(()=>{if(viewerMixRender===render)viewerMixRender=null;});
  }
  try{await viewerMixRender.promise;}catch{return null;}
 }
 return viewerMixCache&&viewerMixCache.key===key&&key===rate+'|'+viewerMixKey(audioRenderRouting())?viewerMixCache:null;
}
let viewerRadarCache=null,viewerRadarPartial=null,viewerRadarJob=null,viewerRadarToken=0;
const radarBusy=()=>running||recording||recStarting||saving||!!sweepVoice;
const radarCurrent=(key,revision)=>(viewerMixCache?.revision===revision&&viewerMixCache?.key===key||viewerRadarCache?.revision===revision&&viewerRadarCache?.key===key)&&key===sessionRenderRate()+'|'+viewerMixKey(audioRenderRouting());
function radarStatus(status,reason){return {status,reason};}
function radarResult(result,key,revision,rate){
 return {...result,status:'ready',revision,rate,seekableDuration:sessionTail(),source:'Rendered master mix (stock routing + FX, including tails)',isCurrent:()=>!recording&&!recStarting&&!saving&&!sweepVoice&&radarCurrent(key,revision)};
}
function measureViewerRadar(entry,valid=()=>radarCurrent(entry.key,entry.revision)){
 return new Promise((resolve,reject)=>{
  let worker,timeout=0,position=0,done=false;
  const {mix,key,revision}=entry,rate=mix.sampleRate,token=++viewerRadarToken;
  function end(value,error){if(done)return;done=true;clearTimeout(timeout);worker?.terminate();if(error)reject(error);else resolve(value);}
  const timer=()=>{clearTimeout(timeout);timeout=setTimeout(()=>end(null,Error('Loudness history worker did not respond.')),20000);};
  const send=(data,transfer=[])=>{timer();worker.postMessage({token,...data},transfer);};
  try{
   worker=new Worker(new URL('./loudness-radar-worker.js?v=fixes-release1',import.meta.url),{type:'module'});
   worker.onerror=()=>end(null,Error('Loudness history worker unavailable.'));
   worker.onmessage=({data})=>{
    if(data?.token!==token||done)return;
    if(radarBusy()||!valid()){end(null);return;}
    if(data.type==='error'){end(null,Error(data.error));return;}
    if(data.type==='result'){end(data.result);return;}
    if(data.type!=='ack')return;
    if(position>=mix.length){send({type:'finish'});return;}
    // One two-second stereo slice in flight (~768 KiB at 48 kHz).
    const to=Math.min(mix.length,position+rate*2),channels=Array.from({length:mix.numberOfChannels},(_,n)=>mix.getChannelData(n).slice(position,to));
    position=to;send({type:'chunk',channels},channels.map(c=>c.buffer));
   };
   send({type:'start',rate,channels:mix.numberOfChannels,totalFrames:mix.length});
  }catch(error){end(null,error);}
 });
}
const radarKeyCurrent=(key)=>!recording&&!recStarting&&!saving&&!sweepVoice&&key===sessionRenderRate()+'|'+viewerMixKey(audioRenderRouting());
function partialRadarResult(entry,key,totalSeconds,reason,retry=false){
 return {...entry.result,status:'partial',revision:entry.revision,duration:totalSeconds,coverageSeconds:entry.result.duration,seekableDuration:sessionTail(),integrated:null,integratedState:'unmeasured',integratedReason:null,source:'Measured initial master mix',reason,retry,isCurrent:()=>radarKeyCurrent(key)};
}
async function viewerLoudnessHistory(onProgress){
 if(recording||recStarting||saving||sweepVoice)return radarStatus('paused-required','Stop recording or the signal generator before measuring the programme.');
 const strips=audioRenderRouting(),rate=sessionRenderRate(),key=rate+'|'+viewerMixKey(strips);
 if(!strips.some(t=>t.kind==='track'&&t.clips?.some(c=>(c.length??c.buffer.duration)>0)))return radarStatus('empty','Import audio or render MIDI instruments before measuring the master mix.');
 const ready=viewerRadarCache;
 if(ready&&ready.key===key&&radarCurrent(key,ready.revision))return radarResult(ready.result,key,ready.revision,rate);
 const totalFrames=Math.ceil(sessionMixBounds(strips).tailEnd*rate),totalSeconds=totalFrames/rate;
 const prior=viewerRadarPartial?.key===key?viewerRadarPartial:null;
 const partial=(reason,retry=false)=>prior?partialRadarResult(prior,key,totalSeconds,reason,retry):radarStatus('paused-required',reason);
 if(radarBusy())return partial('Live master active · whole-song analysis completes while stopped.',true);
 if(viewerRadarJob){
  if(viewerRadarJob.key===key){
   if(typeof onProgress==='function'){viewerRadarJob.listeners.add(onProgress);if(prior)onProgress(partialRadarResult(prior,key,totalSeconds,'Measuring the remainder…'));}
   return viewerRadarJob.promise;
  }
  return radarStatus('stale','The mix changed; retry after the pending measurement finishes.');
 }
 const job={key,promise:null,listeners:new Set(typeof onProgress==='function'?[onProgress]:[])};
 const publish=result=>{for(const listener of job.listeners)try{listener(result);}catch{}};
 job.promise=(async()=>{
  // Paint the view before graph construction. A real bounded prefix is
  // available before allocating a whole-song stereo output buffer.
  await new Promise(resolve=>setTimeout(resolve,0));
  let measured=prior;
  if(!measured&&totalFrames>rate*4&&!radarBusy()&&radarKeyCurrent(key)&&viewerMixCache?.key!==key){
   try{
    const snapshot=previewMixWindow(strips,0,Infinity,Infinity);
    const mix=await renderSessionMix(snapshot,rate,{prefixFrames:4*rate});
    if(!radarBusy()&&radarKeyCurrent(key)){
     const revision=++viewerMixRevision,result=await measureViewerRadar({mix,key,revision},()=>radarKeyCurrent(key));
     if(result&&!radarBusy()&&radarKeyCurrent(key)){
      measured=viewerRadarPartial={key,revision,result};
      publish(partialRadarResult(measured,key,totalSeconds,'First '+result.duration.toFixed(1)+' seconds measured · measuring the remainder…'));
     }
    }
   }catch{} // The original full renderer remains the independent fallback.
  }
  const fallback=(reason,retry=false)=>measured&&radarKeyCurrent(key)?partialRadarResult(measured,key,totalSeconds,reason,retry):radarStatus('unavailable',reason);
  if(!radarKeyCurrent(key))return radarStatus('stale','Mix changed before measurement.');
  if(radarBusy())return fallback('Live master active · whole-song analysis completes while stopped.',true);
  const entry=await viewerAcquireMix(strips,rate,key,!radarBusy());
  if(!entry)return fallback('The complete master mix could not be rendered; unmeasured regions and integrated loudness are left blank.');
  if(radarBusy()||!radarCurrent(key,entry.revision))return fallback('Transport or mix changed before measurement.',true);
  try{
   const result=await measureViewerRadar(entry);
   if(!result||radarBusy()||!radarCurrent(key,entry.revision))return fallback('Transport or mix changed during measurement.',true);
   viewerRadarCache={key,revision:entry.revision,result};viewerRadarPartial=null;
   if(viewerLowMemory()&&entry.mix.length*entry.mix.numberOfChannels*4>16*1024**2&&viewerMixCache===entry)viewerMixCache=null;
   return radarResult(result,key,entry.revision,rate);
  }catch(error){return fallback(String(error?.message??error));}
 })().finally(()=>{if(viewerRadarJob===job)viewerRadarJob=null;});
 viewerRadarJob=job;return job.promise;
}
async function viewerSeekPCM(target,{prefetch=0,historySpan=6,warmOnly=false}={}){
 if(recording||recStarting||saving||sweepVoice)return null;
 const strips=audioRenderRouting(),rate=sessionRenderRate(),key=rate+'|'+viewerMixKey(strips);
 if(viewerDryMix(strips)&&viewerMixCache?.key!==key){try{return await viewerDryPCM(strips,rate,key,target,historySpan,prefetch);}catch{return null;}}
 const bytes=Math.ceil(sessionMixBounds(strips).tailEnd*rate)*8;
 if(viewerMixCache?.key!==key&&viewerLowMemory()&&(bytes>32*1024**2||warmOnly&&bytes>8*1024**2)){if(!warmOnly)status('History preview paused to protect memory in this long FX session. Audio and saved session remain unchanged.');return null;}
 if(!await viewerAcquireMix(strips,rate,key))return null;
 const mix=viewerMixCache.mix,pad=Math.min(2.4,Math.max(0,Number(prefetch)||0)),base=Math.min(mix.length,Math.max(0,Math.floor((target-Math.min(8,Math.max(0,Number(historySpan)||0))-.8-pad)*rate))),end=Math.min(mix.length,Math.ceil((target+pad)*rate)+1);
 // Every FFT window must have real PCM coverage; only time outside the mix
 // is known silence. Pending scrub requests can share the validated revision.
 if(arrowScrub?.viewer)arrowScrub.previewRevision=viewerMixCache.revision;
 const revision=viewerMixCache.revision;
 return {rate,base,totalFrames:mix.length,revision,channels:Array.from({length:mix.numberOfChannels},(_,i)=>mix.getChannelData(i).slice(base,Math.max(base,end))),isCurrent:()=>viewerMixCache?.revision===revision&&key===rate+'|'+viewerMixKey(audioRenderRouting())};
}
function viewerApi(){try{return viewerFrame.contentWindow?.dubMixViewer;}catch{return null;}}
function seekViewerHistory(time,phase){
 if(phase==='cancel'){viewerHistoryScrub=null;paintTransport();viewerApi()?.cancelScrub?.();return true;}
 if(viewerDock.hidden||viewerFrame.hidden||!['listen','2d','depth','depth-waterfall','depth-hybrid','depth-surface','scope','scope-trace'].includes(viewMode)||!editOK()||!sessionTail()||!Number.isFinite(time))return false;
 const t=limit(time,0,sessionTail());
 if(phase==='preview'){viewerHistoryScrub=t;paintTransport();if(viewMode!=='listen')viewerApi()?.scrubAt?.(t,viewerReadyRevision());return true;}
 if(phase==='commit'){viewerHistoryScrub=null;cueSpecTime(t);return true;}
 return false;
}
let viewerClockEpoch=null,viewerClockRevision=null;
function viewerSessionClock({loudnessHistory=false}={}){
 const sweepOnly=!!(sweepVoice&&!running),epoch=sweepOnly?viewerEpoch+':sweep':viewerEpoch;
 if(viewerClockEpoch!==epoch){viewerClockEpoch=epoch;viewerClockRevision=viewerReadyRevision();}
 const t=viewerHistoryScrub??(arrowScrub?.viewer?arrowScrub.position:((specScrub?.moved||specScrub?.pointerType!=='touch')?specScrub?.time:undefined));
 const seconds=sweepOnly&&audio?Math.max(0,audio.currentTime-sweepVoice.startedAt):t??(running||recording?audiblePosition():position());
 // The viewer tap is on Master before the device presentation delay.
 // The engine origin already includes the common mixer PDC at Master.
 // Exclude ambiguous timeline mappings (loops/capture/scrub/generator).
 const historyEligible=loudnessHistory&&running&&audio?.state==='running'&&!recording&&!recStarting&&!saving&&!sweepVoice&&!micActive()&&!playableQuickInputs()&&!(loopEnabled&&validLoop())&&!Number.isFinite(t)&&!ringingTail;
 const livePass=JSON.stringify([playGeneration,viewerEpoch,origin,audio?.sampleRate]);
 const liveTimeline=historyEligible?{pass:livePass+'|'+viewerMixKey(audioRenderRouting()),livePass,origin,rate:audio.sampleRate,startFrame:Math.ceil((origin+offset)*audio.sampleRate-1e-6),duration:sessionTail()}:null;
 return {seconds,bpm:bpm(),gridIndex:sweepOnly?null:indexAt(seconds),duration:sessionTail(),scrubbing:Number.isFinite(t),running:!!(running||sweepVoice)&&audio?.state==='running',epoch,livePass,liveTimeline,previewRevision:arrowScrub?.viewer?arrowScrub.previewRevision:viewerClockRevision};
}
function paintViewerPosition(){
 if(viewerDock.hidden)return;const {seconds:t,duration:D}=viewerSessionClock(),out=$('dubViewerPosition'),text=clockTime(t,1)+' / '+clockTime(D,1);
 setLiveText(out,text);if(out.dataset.seconds!==String(t))out.dataset.seconds=String(t);
 if(viewMode==='mixer-console'){
  const {index,barNumber,pre}=beatReadout(t,indexAt,sig()[0]),elapsed=timelineClock(t),txt=rulerMode==='time'?elapsed:pre?'PRE · '+elapsed:String(barNumber).padStart(3,'0')+'.'+(index+1)+' · '+elapsed;
  setLiveText($('clock'),txt);
 }
}
const viewerSeek=t=>{if(!recording&&!recStarting&&!saving&&Number.isFinite(t))loc(Math.min(sessionTail(),Math.max(0,t)),true);};
const viewerTimelineSource={clock:viewerSessionClock,preview:viewerSeekPCM,seekHistory:seekViewerHistory,history:viewerLoudnessHistory,seek:viewerSeek};
function linkDubViewer(){
 if(viewerDock.hidden||viewerFrame.hidden||viewerSwitchPending||dockLocalView(viewMode)||!viewerApi())return;
 const api=viewerApi();
 if(viewMode==='loudness')api.setLoudnessSource?.({history:viewerLoudnessHistory,seek:viewerSeek,clock:viewerSessionClock});
 // The session clock and bounded PCM preview are valid before any live AudioContext exists.
 if(!viewerLinked)api.setStageTimeline?.(viewerTimelineSource);
 if(audio&&viewerTap&&!viewerLinked){api.attach({tap:viewerTap,...viewerTimelineSource});viewerLinked=true;}
 const key=[viewerEpoch,running,!!sweepVoice,sessionTail(),audio?.state??'no-audio',running?0:position()].join("|");
 if(key!==viewerSyncKey){viewerSyncKey=key;viewerApi().sync();}
 if(arrowScrub?.viewer&&arrowScrub.position!==undefined)viewerApi().scrubAt?.(arrowScrub.position,arrowScrub.previewRevision);
 else if(specScrub?.moved||specScrub&&specScrub.pointerType!=='touch')viewerApi().scrubAt?.(specScrub.time,viewerReadyRevision());
}
function pauseViewer(){} // a passive visualizer, never an independent transport
function hideViewer(){
 viewerHistoryScrub=null;
 if(arrowScrub?.viewer)finishArrowScrub(false);
 selectDeskCable(null);
 stopBandAuditionIn(viewerDock);stripKey='';$('viewerStripEffects').replaceChildren();
 viewerFrame.hidden=true;viewerApi()?.detach();viewerSuspendSignature=null;viewerLinked=false;viewerSyncKey='';viewerDock.hidden=true;syncViewerWorkspace();orbit.hide();$('dubViewBtn').setAttribute('aria-expanded','false');
 requestAnimationFrame(frame=>{if(viewerDock.hidden){paintMetroMotion(frame);if(running||metroPractice!==null)paintTransport(frame);if(viewerOverviewPending)queueMasterOverview();queueWaves();paint();}});
}
function closeViewerFromEscape(e){
 if(e.key!=='Escape'||e.repeat||e.isComposing||e.defaultPrevented||viewerDock.hidden||
    activeCommand||fly||document.querySelector('dialog[open]')||e.target?.ownerDocument?.querySelector('dialog[open]'))return;
 const focused=e.composedPath?.()[0]??e.target;
 if(focused?.closest?.('input:not([type=range]),textarea,[contenteditable]:not([contenteditable="false"])'))return;
 try{if(focused?.matches?.('select:open'))return;}catch{}
 e.preventDefault();hideViewer();$('dubViewBtn').focus({preventScroll:true});
}
$('dubViewClose').onclick=()=>{hideViewer();$('dubViewBtn').focus({preventScroll:true});};
// Run after closer layers have had a chance to consume Escape.
window.addEventListener('keydown',closeViewerFromEscape);
let viewerReadyDocument=null;
function readyViewerFrame(){
 const api=viewerApi();
 if(!api)return;
 let doc;
 try{doc=viewerFrame.contentDocument;}catch{return;}
 if(!doc||viewerReadyDocument===doc)return;
 viewerReadyDocument=doc;
 try{
 lockWorkspaceGestures(doc);
 workspaceFocus.install(doc);
 doc.defaultView?.addEventListener('keydown',viewerTransportKeys,true);
 doc.addEventListener('focusout',clearTransportPlotFocus,true);
 doc.addEventListener('pointerdown',clearTransportPlotFocus,true);
 doc.defaultView?.addEventListener('keyup',releaseViewerHorizontalKeys,true);
 doc.defaultView?.addEventListener('keyup',releaseTransportSpace,true);
 doc.defaultView?.addEventListener('blur',()=>{viewerApi()?.releaseCameraPivot?.(0);if(arrowScrub?.viewer)finishArrowScrub(false);});
 doc.addEventListener('pointerdown',()=>{if(arrowScrub?.viewer)finishArrowScrub(false);},true);
 doc.defaultView?.addEventListener('keydown',closeViewerFromEscape);
 }catch{}
 viewerLinked=false;viewerSyncKey='';
 // Restore the latest user choice before subscribing to the frame's
 // defaults; loading must never override a tap made on the host.
 api.setTheme?.(document.documentElement.dataset.finish);
 commitViewerFrame(api);
 api.setListeningPalette?.(viewerSpectrumSelection);
 registerViewerControls();if(viewerSpectrumSelection)api.setColor(viewerSpectrumSelection);linkDubViewer();
}
viewerFrame.onload=readyViewerFrame;
window.addEventListener('message',e=>{
 if(e.origin===location.origin&&e.source===viewerFrame.contentWindow&&e.data==='dub-viewer-interface-ready')readyViewerFrame();
});
$('dubViewBtn').onclick=()=>{
 if(!viewerDock.hidden){hideViewer();return;}
 closeCommands();closeInsertMenu(false);
 if(!$('fxRack').hidden)setFxRack(false);
 viewerDock.hidden=false;$('dubViewBtn').setAttribute('aria-expanded','true');
 viewerView.value=viewerMenuValue(viewMode);viewerView.onchange(null);
 if(viewerDock.hasAttribute('data-expanded')){viewerDock.tabIndex=-1;viewerDock.focus({preventScroll:true});}
};
// The transport's OUT meter is read-only; use the same direct Listening shortcut.
const masterOutMeter=document.querySelector('.glass-transport .master');
let masterListenTap=null,masterListenDown=null;
function openListeningFromOutput(){if(!viewerDock.hidden&&viewMode==='listen')return;const r=masterOutMeter.getBoundingClientRect();const origin=[r.x+r.width/2,r.y+r.height/2];
 viewMode='listen';if(viewerDock.hidden)$('dubViewBtn').click();else{viewerView.value='listen';viewerView.onchange(null);}
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)requestAnimationFrame(()=>{if(viewerDock.hidden||viewMode!=='listen')return;const p=viewerDock.getBoundingClientRect();viewerDock.animate([{transformOrigin:`${origin[0]-p.x}px ${origin[1]-p.y}px`,transform:'scale(.25,.40)',opacity:.35},{transformOrigin:`${origin[0]-p.x}px ${origin[1]-p.y}px`,transform:'scale(1)',opacity:1}],{duration:250,easing:'cubic-bezier(.2,.8,.2,1)'});});
}
if(masterOutMeter){masterOutMeter.title='Double-tap output meter to open Listening Mode';masterOutMeter.tabIndex=0;masterOutMeter.style.touchAction='manipulation';
 masterOutMeter.addEventListener('dblclick',e=>{e.preventDefault();openListeningFromOutput();});
 masterOutMeter.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'&&e.isPrimary)masterListenDown={id:e.pointerId,x:e.clientX,y:e.clientY};});
 masterOutMeter.addEventListener('pointerup',e=>{const d=masterListenDown;masterListenDown=null;if(!d||d.id!==e.pointerId||Math.hypot(e.clientX-d.x,e.clientY-d.y)>10){masterListenTap=null;return;}const now=performance.now();if(masterListenTap&&now-masterListenTap.at<380&&Math.hypot(e.clientX-masterListenTap.x,e.clientY-masterListenTap.y)<28){masterListenTap=null;e.preventDefault();openListeningFromOutput();}else masterListenTap={at:now,x:e.clientX,y:e.clientY};});
 masterOutMeter.addEventListener('pointercancel',()=>{masterListenTap=masterListenDown=null;});masterOutMeter.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openListeningFromOutput();}});
}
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
const panViews=new WeakMap();
function rotary(track,label,min,max,step,read,format,update,reset,historyKey=label==='Pan'?'pan':null){
 const panReset=label==='Pan',resetModifier=panReset?faderResetModifier:timelineGroupModifier;
 const wrap=E('div','knob'), caption=E('span'), face=E('button','rotary fx-knob'), value=E('output','rotaryvalue');caption.textContent=label;face.type='button';face.setAttribute('role','slider');face.setAttribute('aria-label',track.name+' '+label);face.setAttribute('aria-valuemin',min);face.setAttribute('aria-valuemax',max);face.title='Drag up/down or sideways · scroll when focused · arrow keys · double-tap or Control-click to reset';const marker=E('i','fx-knob-indicator');marker.setAttribute('aria-hidden','true');face.append(marker);wrap.append(caption,face,value);
 if(panReset){face.dataset.panReset='';face.title='Drag to pan · Control-click or Command-click to center';}
 const paint=()=>{const v=limit(read(),min,max),a=dialPosition(v,min,max,reset)*135;face.style.setProperty('--turn',a+'deg');face.style.setProperty('--p',String((a/135+1)/2));face.style.setProperty('--pan-start',(Math.min(a,0)+135)+'deg');face.style.setProperty('--pan-end',(Math.max(a,0)+135)+'deg');face.style.setProperty('--pan-lit',a===0?'0':'1');setLiveText(value,format(v));face.setAttribute('aria-valuenow',String(+v.toFixed(2)));face.setAttribute('aria-valuetext',value.textContent)};
 const set=(v,gesture=null)=>{const next=limit(Math.round(v/step)*step,min,max);if(Math.abs(next-read())>1e-7)applyMixerGesture(track,historyKey,()=>update(next),gesture);paint();if(panReset)for(const v of panViews.get(track)??[]){if(v!==wrap){if(v.isConnected)v.refreshLevel();else panViews.get(track).delete(v);}}};
 let lastTouch=0,knobFrame=0,nextValue=null,wheelRemainder=0,pointerGesture=null;
 const commit=()=>{if(knobFrame)cancelAnimationFrame(knobFrame);knobFrame=0;if(nextValue!==null){const v=nextValue;nextValue=null;set(v,pointerGesture);}};
 const queue=v=>{nextValue=v;if(!knobFrame)knobFrame=requestAnimationFrame(commit);};
 face.addEventListener('wheel',e=>{
  if(document.activeElement!==face||e.ctrlKey||e.metaKey||Math.abs(e.deltaY)<Math.abs(e.deltaX))return;
  e.preventDefault();e.stopPropagation();
  wheelRemainder+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?80:1);
  const turns=Math.trunc(wheelRemainder/28);if(!turns)return;
  wheelRemainder-=turns*28;queue(limit((nextValue??read())-Math.max(-8,Math.min(8,turns))*step,min,max));
 },{passive:false});
 face.addEventListener('blur',()=>{wheelRemainder=0;delete face.dataset.panPointerFocus;commit();});
 face.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;e.preventDefault();if(panReset)face.dataset.panPointerFocus='';face.focus({preventScroll:true});commit();
  if(resetModifier(e)){e.stopPropagation();lastTouch=0;set(reset);return;}
  const y=e.clientY,x=e.clientX,start=dialPosition(limit(read(),min,max),min,max,reset);let moved=false;
  pointerGesture={};face.setPointerCapture(e.pointerId);
  face.onpointermove=p=>{if(!moved&&Math.hypot(p.clientX-x,p.clientY-y)<3)return;moved=true;const p0=limit(start+(y-p.clientY+(p.clientX-x)*.65)/82,-1,1);queue(dialValue(p0,min,max,reset));};
  face.onpointerup=p=>{face.onpointermove=null;commit();pointerGesture=null;if(p.pointerType!=='mouse'&&!moved){const now=performance.now();if(lastTouch&&now-lastTouch<325){set(reset);lastTouch=0;}else lastTouch=now;}else if(moved)lastTouch=0;};
  face.onpointercancel=()=>{face.onpointermove=null;commit();pointerGesture=null;lastTouch=0;};
  face.onlostpointercapture=()=>{if(face.onpointermove)face.onpointercancel();};
 };
 face.oncontextmenu=e=>{if(resetModifier(e)){e.preventDefault();if(panReset){e.stopPropagation();commit();lastTouch=0;set(reset);}}};
 face.ondblclick=e=>{e.preventDefault();set(reset)};
 face.onkeydown=e=>{delete face.dataset.panPointerFocus;const add={ArrowUp:step,ArrowRight:step,ArrowDown:-step,ArrowLeft:-step,PageUp:step*10,PageDown:-step*10}[e.key];if(add!==undefined||['Home','End','0'].includes(e.key)){e.preventDefault();set(e.key==='0'?reset:e.key==='Home'?min:e.key==='End'?max:read()+add)}};
 wrap.refreshLevel=paint;if(panReset){wrap.adjustPan=delta=>{commit();set(delta===0?reset:read()+delta*step);};const views=panViews.get(track)??new Set();for(const v of views)if(!v.isConnected)views.delete(v);views.add(wrap);panViews.set(track,views);}paint();return wrap;
}
let cachedConsoleFader=null;
function createPrecisionParts(){
 const panel=E('div','desk-precision-fader'),title=E('strong'),label=E('span'),rail=E('div','desk-precision-rail'),cap=E('i'),readout=E('output');
 panel.setAttribute('aria-hidden','true');rail.append(cap);panel.append(title,label,rail,readout);
 return {panel,title,label,rail,cap,readout,height:0};
}
function prepareConsolePrecision(){
 if(cachedConsoleFader)return cachedConsoleFader;
 const ui=cachedConsoleFader=createPrecisionParts();
 ui.panel.classList.add('is-cached-console');
 ui.panel.setAttribute('data-fader-idle','');ui.panel.style.left='4px';
 document.body.append(ui.panel);
 if(typeof ResizeObserver==='function')new ResizeObserver(entries=>{ui.height=entries[0]?.contentRect.height??0;}).observe(ui.rail);
 return ui;
}
function verticalFader(track,max,read,update,hardMute=false,reset=()=>0,precisionLabel=null,historyKey=()=>track.kind==='track'?'gain':'level'){
 const wrap=E('div','track-fader'),ctl=E('button','track-fader-control'),slot=E('i','track-fader-slot'),cap=E('i','track-fader-cap'),zero=E('i','track-fader-unity'),value=E('output','track-fader-value');
 wrap.style.setProperty('--console-accent',channelAccent(track));
 const popupTransition='transform 22ms linear';
 const upper=()=>typeof max==='function'?max():max,isHardMute=()=>typeof hardMute==='function'?hardMute():hardMute,min=-60;
 const position=db=>{const high=upper(),top=high>0?.25:0;return high>0&&db>=0?top*(1-db/high):top+(1-top)*(-db/-min);};
 const level=y=>{const high=upper(),top=high>0?.25:0;return high>0&&y<=top?high*(1-y/top):min*(y-top)/(1-top);};
 ctl.type='button';ctl.setAttribute('role','slider');ctl.setAttribute('aria-label',track.name+' Volume');
 ctl.setAttribute('aria-orientation','vertical');ctl.setAttribute('aria-valuemin',min);ctl.setAttribute('aria-valuemax',upper());
 ctl.title='Volume fader · drag vertically · Control-click, Command-click, double-tap, or 0 to reset'+(precisionLabel?' · press and drag for fine adjustment':'');
 slot.append(zero,cap);ctl.append(slot);wrap.append(ctl,value);
 let drag=null,lastTap=null,lastShown=null,lastAria=null;
 function paint(){
  const db=limit(read(),min,upper()),shown=isHardMute()&&db<=min?'−∞':(db>0?'+':'')+db.toFixed(1);
  if(!drag?.precision){
   cap.style.top=(position(db)*100)+'%';zero.style.top=upper()>0?'25%':'0%';
  }
  const popup=drag?.precision;
  if(popup&&popup.shown!==shown){popup.shown=shown;popup.readout.textContent=shown+' dB';}
  // During a Console gesture the active full-size surface is the only visual
  // readout. The underlying readout and accessible value sync on release.
  if(drag?.console&&popup)return;
  if(lastShown!==shown){lastShown=shown;value.textContent=shown;ctl.setAttribute('aria-valuetext',shown+' dB');}
  const aria=upper()+'|'+db.toFixed(2);
  if(lastAria!==aria){lastAria=aria;ctl.setAttribute('aria-valuemax',upper());ctl.setAttribute('aria-valuenow',String(+db.toFixed(2)));}
 }
 function set(v,gesture=null){
  const next=limit(Math.round(v*10)/10,min,upper());
  if(Math.abs(next-limit(read(),min,upper()))>1e-7)applyMixerGesture(track,historyKey(),()=>update(next),gesture);
  paint();
 }
 function flushFine(p){
  if(p.frame)cancelAnimationFrame(p.frame);
  p.frame=0;
  if(p.pending!==undefined){const db=p.pending;p.pending=undefined;set(db,p);}
 }
 function paintFinePosition(p,fraction){
  if(!p.console)cap.style.transform='translate3d(-50%,calc(-50% + '+(fraction*p.h)+'px),0)';
  p.precision.cap.style.transform='translate3d(-50%,calc(-50% + '+(fraction*p.visualHeight)+'px),0)';
 }
 function queueFine(p,y){
  const fraction=limit(p.anchor+(y-p.y)/p.fineHeight,0,1);
  if(p.visualSamples===1&&!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)){
   // Blend between touch samples on the compositor, never in the live gain.
   if(!p.console)cap.style.transition=popupTransition;
   p.precision.cap.style.transition=p.console?'transform 12ms linear':popupTransition;
  }
  p.visualSamples++;
  paintFinePosition(p,fraction);
  p.pending=level(fraction);
  if(!p.frame)p.frame=requestAnimationFrame(()=>{if(drag===p)flushFine(p);});
 }
 function endGesture(commit=false){
  const p=drag;
  if(commit&&p?.precision)flushFine(p);
  else if(p?.frame)cancelAnimationFrame(p.frame);
  drag=null;
  p?.precision?.dispose();
  return p;
 }
 function showPrecision(p){
  if(drag!==p||p.moved||!ctl.isConnected)return;
  p.console=!!ctl.closest('#consoleBank');
  const ui=p.console?prepareConsolePrecision():createPrecisionParts();
  const {panel,title,label,rail,cap:popupCap,readout}=ui;
  title.textContent=track.name;label.textContent=precisionLabel();
  const width=92,view=document.documentElement.clientWidth;
  const near=p.x>view/2?p.x-width-20:p.x+20;
  panel.style.left=limit(near,4,Math.max(4,view-width-4))+'px';
  panel.style.setProperty('--precision-accent',channelAccent(track));
  activePrecisionDismiss?.();
  const listeners=new AbortController(),watch=new MutationObserver(()=>{
   if(!ctl.isConnected||ctl.closest('[hidden]'))dismiss();
  });
  function dismiss(commit=false){if(drag===p)endGesture(commit===true);}
  function dispose(){
   listeners.abort();watch.disconnect();if(p.console)panel.setAttribute('data-fader-idle','');else panel.remove();
   cap.style.transition='';cap.style.transform='';cap.style.willChange='';wrap.removeAttribute('data-precision-owns-visual');paint();
   if(activePrecisionDismiss===dismiss){
    activePrecisionDismiss=null;activePrecisionStrip=null;
    if(p.console){
     refreshChannelFaders(track.id);requestAnimationFrame(paint);
    }
    if(precisionSpecPaintPending||precisionSpecFramePending||precisionOverviewPending)requestAnimationFrame(settlePrecisionSpectrum);
    if(precisionRecoveryPending){precisionRecoveryPending=false;scheduleLocalRecovery();}
   }
  }
  p.precision={panel,cap:popupCap,readout,dispose};p.anchor=position(limit(read(),min,upper()));
  activePrecisionDismiss=dismiss;activePrecisionStrip=p.console?track.id:null;
  const opts={capture:true,signal:listeners.signal};
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>{if(e.pointerId===p.id)dismiss(e.type==='pointerup');},opts);
  if(p.console&&p.inputType==='touch')window.addEventListener('touchmove',e=>{
   if(drag!==p||e.touches.length!==1)return;
   if(e.cancelable)e.preventDefault();
   followPrecisionTouch(p,e.touches[0].clientY,true);
  },{...opts,passive:false});
  for(const name of ['touchend','touchcancel'])window.addEventListener(name,e=>{if(!e.touches.length)dismiss(e.type==='touchend');},opts);
  for(const name of ['blur','pagehide'])window.addEventListener(name,dismiss,opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dismiss();},opts);
  // Keep both main-page handles synchronized. The Console already shares
  // its single cached visual; neither path needs to watch live meter DOM.
  if(p.console)wrap.setAttribute('data-precision-owns-visual','');
  for(let node=ctl;node&&node!==document.documentElement;node=node.parentElement)watch.observe(node,{childList:true,attributes:true,attributeFilter:['hidden']});
  if(p.console)panel.removeAttribute('data-fader-idle');
  else document.body.append(panel);
  p.visualSamples=0;p.visualHeight=p.console&&ui.height>0?ui.height:rail.getBoundingClientRect().height;
  p.fineHeight=Math.max(1,p.visualHeight);
  popupCap.style.top='0px';popupCap.style.willChange='transform';
  if(!p.console){cap.style.top='0px';cap.style.willChange='transform';}
  paintFinePosition(p,p.anchor);
  lastTap=null;
  // Playback already has a visual frame scheduled. Do not synchronously
  // sample every Console meter inside the fader's pointer-down handler.
  if(!p.console||!running)paint();else wakeSessionClock();
 }
 function followPrecisionTouch(p,y,native=false){
  if(!p||!p.precision||!Number.isFinite(y))return;
  const now=performance.now();
  if(native){if(now-(p.lastPointerMove??-Infinity)<24)return;}
  else p.lastPointerMove=now;
  if(y===p.lastY||(!p.moved&&Math.abs(y-p.y)<1))return;
  p.lastY=y;p.moved=true;lastTap=null;queueFine(p,y);
 }
 const setAt=(p,y)=>set(level(limit((y-p.top)/p.h-p.grab,0,1)),p);
 ctl.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;e.preventDefault();e.stopPropagation();
  ctl.setAttribute('data-fader-pointer-focus','');ctl.focus({preventScroll:true});if(faderResetModifier(e)){wrap.resetLevel();return;}
  const r=slot.getBoundingClientRect(),initial=(e.clientY-r.top)/Math.max(1,r.height);
  const from=position(limit(read(),min,upper())),capRect=cap.getBoundingClientRect(),slop=e.pointerType==='touch'?7:2;
  const onCap=e.clientY>=capRect.top-slop&&e.clientY<=capRect.bottom+slop&&e.clientX>=capRect.left-slop&&e.clientX<=capRect.right+slop;
  const grab=onCap?initial-from:0;
  drag={id:e.pointerId,inputType:e.pointerType,top:r.top,h:Math.max(1,r.height),grab,x:e.clientX,y:e.clientY,moved:false};
  ctl.setPointerCapture(e.pointerId);
  if(precisionLabel)showPrecision(drag);
 };
 ctl.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y);
  if(drag.precision){
   const coalesced=e.getCoalescedEvents?.(),point=coalesced?.length?coalesced[coalesced.length-1]:e;
   followPrecisionTouch(drag,point.clientY);return;
  }
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  drag.moved=true;lastTap=null;setAt(drag,e.clientY);
 };
 ctl.onpointerup=e=>{
  const p=drag;if(p?.id!==e.pointerId)return;
  endGesture(true);
  if(p.moved||p.precision)return;
  const now=performance.now(),same=lastTap?.type===e.pointerType&&now-lastTap.time<380&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<20;
  if(same){lastTap=null;set(reset());return;}
  lastTap={x:e.clientX,y:e.clientY,time:now,type:e.pointerType};
  setAt(p,e.clientY);
 };
 ctl.onlostpointercapture=()=>endGesture();ctl.onpointercancel=()=>{endGesture();lastTap=null};
 ctl.oncontextmenu=e=>{if(faderResetModifier(e)){e.preventDefault();e.stopPropagation();wrap.resetLevel();}else if(precisionLabel&&drag?.precision)e.preventDefault();};
 ctl.ondblclick=e=>{e.preventDefault();lastTap=null;set(reset())};
 ctl.addEventListener('blur',()=>ctl.removeAttribute('data-fader-pointer-focus'));
 ctl.onkeydown=e=>{
  ctl.removeAttribute('data-fader-pointer-focus');
  const delta={ArrowUp:.5,ArrowRight:.5,ArrowDown:-.5,ArrowLeft:-.5,PageUp:3,PageDown:-3}[e.key];
  if(delta!==undefined||['0','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();set(e.key==='0'?reset():e.key==='Home'?min:e.key==='End'?upper():read()+delta);}
 };
 wrap.refreshLevel=paint;wrap.resetLevel=()=>{endGesture();lastTap=null;set(reset());};wrap.adjustLevel=delta=>{endGesture();set(read()+delta);};wrap.control=ctl;paint();return wrap;
}
const copyJobs=[];
let converterEpoch=0,converterCancel=null,converterAdding=false;
const converterDialog=$('copiesDialog'),converterStatus=$('audioConverterStatus'),converterTrack=$('audioConverterTrack');
function refreshConverterTracks(){
 const wanted=converterTrack.value;
 const first=E('option');first.value='new';first.textContent='New audio track';
 converterTrack.replaceChildren(first);
 for(const t of orderedTimelineRows().filter(t=>t.kind==='track'&&t.format!=='midi')){
  const option=E('option');option.value=String(t.id);option.textContent=t.name;converterTrack.append(option);
 }
 converterTrack.value=[...converterTrack.options].some(o=>o.value===wanted)?wanted:([...converterTrack.options].some(o=>o.value===String(active))?String(active):'new');
}
function clearConverterCopies(){
 converterEpoch++;copyJobs.splice(0);converterCancel?.();
 $('audioConverterInput').disabled=false;converterStatus.textContent='';
 if(converterDialog.open)drawCopies();
}
function downloadConverted(job){
 const url=URL.createObjectURL(job.blob),link=E('a');
 link.href=url;link.download=job.outputName;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function addConverted(job){
 if(converterAdding||!quietProjectAction()||!job.blob)return;
 const id=converterTrack.value==='new'?null:Number(converterTrack.value);
 if(id!==null&&!tracks.some(t=>t.id===id&&t.format!=='midi')){refreshConverterTracks();converterStatus.textContent='Choose an available track.';return;}
 const file=new File([job.blob],job.outputName,{type:'audio/mpeg'}),epoch=converterEpoch;
 converterAdding=true;drawCopies();
 try{
  const result=await importFiles([file],id);
  if(epoch!==converterEpoch)return;
  if(result?.count){const i=copyJobs.indexOf(job);if(i>=0)copyJobs.splice(i,1);
   converterStatus.textContent=file.name+' added to the session.';refreshConverterTracks();
  }else converterStatus.textContent=result?.fail?.[0]||'Could not add the converted file. The download is still available.';
 }catch{if(epoch===converterEpoch)converterStatus.textContent='Could not add the converted file.';}
 finally{converterAdding=false;drawCopies();}
}
function drawCopies(){
 if(!converterDialog.open)return;
 const list=$('copiesList');list.replaceChildren();
 if(!copyJobs.length){const e=E('p');e.textContent='Choose an audio file to start.';list.append(e);return}
 for(const j of copyJobs){
  const row=E('div','copyrow'),title=E('strong');title.textContent=j.name;row.append(title);
  if(j.blob){
   const actions=E('span','converter-actions'), add=control('Add to Track','Add converted '+j.outputName+' to the destination track',()=>void addConverted(j));
   const download=control('Download MP3','Download MP3',()=>downloadConverted(j));
   add.disabled=converterAdding;actions.append(add,download);row.append(actions);
  }else{const e=E('span');e.textContent=j.state;row.append(e);}
  list.append(row);
 }
}
function queueCopy(clip,file){
 const j={name:file.name,outputName:file.name.replace(/\.[^.]+$/,'')+'.mp3',clip,state:'Queued'};copyJobs.push(j);
 if(/\.mp3$/i.test(file.name)||file.type==='audio/mpeg'){j.blob=file;j.clip=null;}
 else if(clip.buffer.duration>900){j.state='Over the 15-minute conversion limit';j.clip=null;}
 drawCopies();nextCopy();
}
function nextCopy(){
 if(!converterDialog.open||copyActive)return;
 const j=copyJobs.find(x=>x.clip);if(!j)return;
 copyActive=true;j.state='Converting…';drawCopies();
 const b=j.clip.buffer,channelCount=Math.min(2,b.numberOfChannels),block=1152*32;
 let w=null,timer,done=false;
 function finish(out){
  if(done)return;done=true;clearTimeout(timer);w?.terminate();converterCancel=null;copyActive=false;
  if(copyJobs.includes(j)){if(out?.blob)j.blob=out.blob;else j.state=out?.error||'MP3 conversion unavailable';j.clip=null;drawCopies();}
  setTimeout(nextCopy,10);
 }
 converterCancel=()=>finish(null);
 try{
  w=new Worker('./mp3-worker.js?v=bounded-input');w.onmessage=({data})=>{
   if(data.pct!==undefined){j.state='Converting '+data.pct+'%';drawCopies();return;}
   if(Number.isSafeInteger(data.next)&&data.next>=0&&data.next<b.length){
    try{const offset=data.next,length=Math.min(block,b.length-offset),channels=Array.from({length:channelCount},(_,i)=>{const page=new Float32Array(length);b.copyFromChannel(page,i,offset);return page;});
     w.postMessage({type:'chunk',offset,channels},channels.map(page=>page.buffer));}
    catch{finish({error:'MP3 conversion failed; source file unchanged'});}
    return;
   }
   finish(data);
  };
  w.onerror=()=>finish({error:'MP3 conversion failed; source file unchanged'});
  timer=setTimeout(()=>finish({error:'MP3 conversion timed out; source file unchanged'}),180000);
  w.postMessage({type:'begin',channelCount,rate:b.sampleRate,length:b.length});
 }catch{finish({error:'MP3 conversion unavailable; source file unchanged'});}
}
converterDialog.addEventListener('close',clearConverterCopies);
$('audioConverterOpen').onclick=()=>{closeCommands(false);refreshConverterTracks();converterDialog.showModal();drawCopies();};
$('audioConverterInput').onchange=async event=>{
 const input=event.currentTarget,files=[...input.files],epoch=converterEpoch;
 input.value='';if(!files.length)return;
 input.disabled=true;const problems=[];
 try{
  for(const file of files){
   if(epoch!==converterEpoch)return;
   converterStatus.textContent='Reading '+file.name+'…';
   try{
    if(/\.mp3$/i.test(file.name)||file.type==='audio/mpeg')queueCopy(null,file);
    else{
     const buffer=await decodeFile(file,{stem:true});if(epoch!==converterEpoch)return;
     queueCopy({buffer},file);
    }
   }catch{problems.push(file.name);}
  }
 }finally{
  if(epoch===converterEpoch){
   input.disabled=false;
   converterStatus.textContent=problems.length?'Could not read '+problems.join(', ')+'.':'Converted files appear below when ready.';
  }
 }
};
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
 const add=b=>{if(b&&!b.midiNotesOnly&&!seen.has(b)){seen.add(b);total+=bufferBytes(b)}};
 const clips=list=>{for(const c of list??[])add(c.buffer)};
 for(const t of tracks)clips(t.clips);
 for(const history of [...undoStack,...redoStack,pendingLiveEdit?.prior])if(history?.tracks)for(const list of history.tracks.values())clips(list);else if(history?.midiVoice)clips(history.midiVoice.clips);
 for(const row of clipboard??[])add(row.clip?.buffer);
 for(const job of copyJobs)add(job.clip?.buffer);
 for(const voice of scheduled.values())add(voice.s?.buffer);
 return total;
}
let pendingImportDecode=null;
async function inspectAudioForImport(f,{stem=false}={}){
 if(!f.size)throw Error('empty file');
 if(!stem)assertImportSourceBytes(f.size);
 if(!isImportAudio(f))throw Error('choose an audio file, not a video or document');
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
 return {info,estimated};
}
async function decodeFile(f,{stem=false,prepared=null,archiveRate=null}={}){
 // A timeout does not cancel decodeAudioData. Do not start a second decode
 // while the browser still retains working memory for the first one.
 if(pendingImportDecode)throw Error('the previous audio decode is still finishing; try again shortly');
 const {info,estimated}=prepared??await inspectAudioForImport(f,{stem});
 if(!stem)assertImportBudget(estimated,retainedImportBytes());
 if(!decoder)decoder=new OfflineAudioContext(2,1,IMPORT_RATE);
 // A historical encoded source may have been saved before the hosted cap.
 // Recover its archived PCM at the recorded rate; never feed that rate into
 // live FX or the hosted mix renderer. Playback resamples at the mixer input.
 const decodeContext=Number.isSafeInteger(archiveRate)&&archiveRate>=8000&&archiveRate<=192000&&archiveRate!==decoder.sampleRate
   ?new OfflineAudioContext(2,1,archiveRate):decoder;
 // Archive and cloud stems keep their original acceptance policy; reuse the
 // bounded WAV decoder after their existing read and integrity checks.
 if(info.kind==='wave'){
  const chunked=decodeBoundedPcmWav(f,info,decodeContext);pendingImportDecode=chunked;
  let buffer;
  try{buffer=await chunked;}finally{if(pendingImportDecode===chunked)pendingImportDecode=null;}
  if(buffer){if(!stem)assertImportBudget(bufferBytes(buffer),retainedImportBytes());return assertFiniteAudioBuffer(buffer,'Decoded audio');}
 }
 const bytes=info.kind==='aiff'?await aiffForDecode(f,info):await f.arrayBuffer();let timer;
 const work=decodeContext.decodeAudioData(bytes);
 pendingImportDecode=work;
 const unlock=()=>{if(pendingImportDecode===work)pendingImportDecode=null};
 work.then(unlock,unlock);
 try{
  const buffer=await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('decoding timed out; try a shorter PCM WAV')),25000)})]);
  if(buffer.numberOfChannels>8)throw Error('more than eight decoded audio channels');
  if(!stem)assertImportBudget(bufferBytes(buffer),retainedImportBytes());
  return assertFiniteAudioBuffer(buffer,'Decoded audio');
 }finally{clearTimeout(timer)}
}
let roomMedia=null;
async function importFiles(list,targetId,dropAt=null,{resumePending=false}={}){
 if(!list.length||recording||saving||importing)return;
 const start=targetId===null?null:tracks.find(t=>t.id===(targetId??active));const fail=[];let count=0,stems=0,ignored=0,shown='',initialInstrumental=null;
 const instrumental=instrumentalTrack(),roomToken=roomMedia?.hostToken(),roomProject=currentProject,roomEpoch=recoveryEpoch;
 importing=true;
 if(!running&&!recording&&playStartPending!==null){playGeneration++;playStartPending=null;playAfterImport=true;}
 buttons();$('importBtn').textContent='Importing…';
 let notesOnly=0,incomingInstrumental=null,secured=resumePending;
 try{
  // Originals are made durable before decoding or exposing imported clips.
  // A refresh during the subsequent PCM transaction replays this queue over
  // the last complete pre-import session, never a half-imported arrangement.
  if(!resumePending&&!recoveryRepairReview&&list.every(f=>f instanceof Blob)){
   if(recoveryPendingImportComplete){
    await saveLocalRecovery({duringImport:true,completeImport:true});
    if(recoveryPendingImportComplete){status('Previous import is not saved yet. Keep this tab open and try again.');return {count:0,fail:['Previous import not saved']};}
   }
   const normalized=t=>{const i=tracks.findIndex(x=>x.id===t);return i>=0?i+1:null;};
   const pending={files:list,targetMode:targetId===null?'new':targetId===undefined?'default':'id',targetId:normalized(targetId),activeId:normalized(active),dropAt};
   secured=!!(await saveLocalRecovery({duringImport:true,pendingImport:pending}));
   if(!secured){const message='Import stopped: the original audio could not be secured in browser storage. Free storage or use another browser and retry.';recoveryUi(message);status(message);return {count:0,fail:[message]};}
  }
  const queue=[];
  for(const file of list){
   if(file.cloudStem){queue.push({entry:{name:file.name,read:file.read},stem:true});continue;}
   if(!isStemZip(file)){queue.push({file,stem:false});continue;}
   status('Looking for audio in '+file.name+'…');
   try{
    const zip=await zipAudioEntries(file);ignored+=zip.ignored;
    if(!zip.entries.length)fail.push(file.name+' (no audio files found)');
    for(const entry of zip.entries)queue.push({entry,stem:true});
   }catch(e){fail.push(file.name+' ('+(e.message||'could not open ZIP')+')');}
  }
  // Inspect the whole selection first, with bounded header reads. Archive
  // entries remain compressed until their turn; never inflate a batch to plan it.
  for(const [i,item] of queue.entries()){
   item.name=item.entry?.name??item.file.name;
   try{
    if(!item.stem&&!isMidiFile(item.file)){
     status('Checking import size '+(i+1)+' of '+queue.length+'…');
     item.prepared=await inspectAudioForImport(item.file);
     item.estimated=item.prepared.estimated;
    }
   }catch(e){item.error=e?.message||'could not check decoded size';}
  }
  const plan=planImportQueue(queue,retainedImportBytes());
  status('Import plan · '+plan.fit+' fit'+(plan.deferred?' · '+plan.deferred+' checked as they open':'')+(plan.blocked?' · '+plan.blocked+' flagged':''));
  for(const [index,item] of queue.entries()){
   const stem=item.stem,name=item.name;
   status('Importing '+name+' ('+(index+1)+'/'+queue.length+')…');
   try{
    if(item.error)throw Error(item.error);
    const f=stem?await item.entry.read():item.file,midi=!stem&&isMidiFile(f);
    if(!stem&&targetId!==undefined&&start&&(start.format==='midi')!==midi)throw Error(midi?'drop MIDI onto a MIDI track':'drop audio onto an audio track');
    const target=stem?null:targetId!==undefined
     ? (count===0?start:null)
     : midi
      ? (count===0&&start?.format==='midi'?start:null)
      : (!instrumentalImportUsed&&instrumental&&instrumental.format!=='midi'?instrumental:null);
    let buffer,notes=null;
    if(midi){
     if(f.size>2*1024*1024)throw Error('MIDI files must be 2 MB or smaller');
     notes=readMidi(await f.arrayBuffer());
     const rate=midiRenderRate(notes);
     try {
      assertImportBudget(Math.ceil((notes.duration+.015)*rate)*8,retainedImportBytes());
      buffer=await prepareMidiInstrument(notes,target?midiInstrument(target.midiInstrument):'piano',rate);
     }catch(e){buffer=midiNotesBuffer(notes,rate);notesOnly++;}

    }else {buffer=await decodeFile(f,{stem,prepared:item.prepared});await prepareWaveform(buffer);}
    if(recording||saving)throw Error('stop recording and try again');
    const t=target||newTrack(f.name.replace(/\.[^.]+$/,''),midi?'midi':'auto');
    const at=dropAt??(target&&t.clips.length?Math.max(...t.clips.map(c=>c.at+clipTime(c))):0);
    const isFirstInstrumental=!midi&&t===instrumental&&!instrumentalImportUsed;
    if(!midi&&t===instrumental)instrumentalImportUsed=true;
    const c={at,buffer,name:f.name,original:f,...(notes?{midi:notes}:{})};t.clips.push(c);t.rowId='track-'+t.id;active=t.id;stripOverride=null;timelineTrackSelection=null;setSelection([clipId(c)]);shown=t.name;count++;if(stem)stems++;
    // Appending another take must not re-anchor all existing tracks.
    // A deliberate Analyze Beat can still use the newly selected clip.
    if(!midi){if(isFirstInstrumental)initialInstrumental=c;if(t===instrumental)incomingInstrumental=c;}
   }catch(e){const reason=e?.name==='EncodingError'?'unsupported or damaged audio; try a PCM WAV':(e?.message||'could not decode audio');fail.push(name+' ('+reason+')');}
  }
  if(count){undoStack=[];redoStack=[];if(router)router.rebuild(routingData());}if(count&&running)engine(position());
  if(count&&!recoveryRepairReview&&!currentProject?.id&&!recoveryStamp)rememberDraftIntent(recoveryDraftId);
  if(secured)recoveryPendingImportComplete=true;
  // Commit decoded audio before publishing the visible clip rows. A secured
  // source queue remains available if this transaction is interrupted.
  if(count||secured)await saveLocalRecovery({duringImport:true,completeImport:secured});
  draw();
  if(count)await finishImportWaves();
  if(count){const sc=$('scroll');const row=document.getElementById('track-'+active);if(row){const top=sc.getBoundingClientRect(),box=row.getBoundingClientRect();if(box.bottom>top.bottom||box.top<top.top+28)sc.scrollTop+=box.top-top.top-32;}}
  const visibleStamp=count?projectStamp():null,notSaved=count&&(hasPendingRecoveryMedia()||visibleStamp!==recoveryStamp&&visibleStamp!==projectSavedStamp);
  status((count&&stems===count?stems+' '+(stems===1?'stem':'stems')+' added':count===1?'Imported to '+shown:count?count+' files added':'Import failed')+(notesOnly?' · '+notesOnly+' MIDI '+(notesOnly===1?'clip':'clips')+' kept as notes only (audio preview unavailable)':'')+(ignored?' · '+ignored+' non-audio '+(ignored===1?'entry':'entries')+' skipped':'')+(fail.length?' · '+fail.length+' not imported: '+fail[0].slice(0,140):'')+(notSaved?' · Not saved in this browser; keep this tab open and use File → Save.':''));
 }finally{
  const resume=playAfterImport;playAfterImport=false;
  importing=false;$('importBtn').textContent='Import';buttons();renderStatus();
  const importEpoch=recoveryEpoch,importProject=currentProject;
  const backgroundAnalysis=()=>{if(recoveryEpoch!==importEpoch||currentProject!==importProject)return;
   queueStemGridAudit();queueAutomaticSongKey();
   if(incomingInstrumental||initialInstrumental)analyzeNewInstrumentalClip(incomingInstrumental??initialInstrumental);
   else if((stems||count>1)&&multitrackAudio()){
    trackoutAnalysisPending=true;
    if(!running)setTimeout(()=>{if(trackoutAnalysisPending&&!running&&!importing&&recoveryEpoch===importEpoch)void analyzeTrackouts();},1100);
   }
  };
  if(count){prioritizeImportedHd(backgroundAnalysis);void saveLocalRecovery();}else{queueMasterOverview();backgroundAnalysis();}
  // Only one freshly imported non-stem first instrumental can become the
  // room guide; never upload a restored project, take, selection or batch.
  if(roomToken!=null&&list.length===1&&count===1&&stems===0&&initialInstrumental){
   const clip=initialInstrumental;
   roomMedia?.queueGuide(roomToken,{current:()=>currentProject===roomProject&&recoveryEpoch===roomEpoch&&instrumentalTrack()?.clips.some(c=>c===clip),print:()=>printRoomClip(clip)});
  }
  setTimeout(nextCopy,0);
  if(resume&&count&&!running)void transportPlay();
  else if(resume&&!count&&!running)status('Queued playback canceled: import added no audio.');
 }
 return {count,fail};
}
const sweepPanel=$('signalSweep'),sweepPad=$('sweepPad'),sweepLauncher=$('signalGenBtn'),sweepOutput=$('sweepOutput');
const sweepFreqField=$('sweepFreq'),sweepDbField=$('sweepDb'),sweepAudition=$('sweepAudition'),sweepEntryStatus=$('sweepEntryStatus');
let sweepGesture=null,sweepVoice=null,sweepHz=1000,sweepDb=-36,sweepFrame=0,sweepDestination='main',sweepMeterAt=0;
const sweepDefaultHint='Choose an output, then hold and drag. Higher is louder. Lift to silence.';
function sweepDestinationStrip(){return routingData().find(t=>String(t.id)===sweepDestination);}
function refreshSweepOutputs(){
  // Put the generator on the opposite side if it would cover the routed scope.
  delete sweepPanel.dataset.scopeSide;
  if(!sweepPanel.hidden&&innerWidth>=820){
   const scope=[...document.querySelectorAll('#pluginWindows [data-fx=widener] .muse-v5-scene,#viewerStripEffects [data-fx=widener] .muse-v5-scene')].find(el=>{
    const box=el.getBoundingClientRect();return box.width>0&&box.left>=0&&box.right<=innerWidth;
   });
   if(scope&&sweepDestinationStrip()?.fx?.some(f=>f.type==='widener')){
    const box=scope.getBoundingClientRect();
    if(box.right>innerWidth-sweepPanel.getBoundingClientRect().width-8)sweepPanel.dataset.scopeSide='left';
   }
  }
 const groups=[['Master',[mainStrip]],['Tracks',tracks],['Aux Returns',auxes],['Buses',buses]];
 const choices=groups.flatMap(([,list])=>list);
 if(!choices.some(t=>String(t.id)===sweepDestination)){
  endSweep();sweepDestination='main';
  $('sweepHint').textContent='Previous output removed. Choose a destination before testing again.';
 }
 const signature=JSON.stringify(groups.map(([label,list])=>[label,list.map(t=>[t.id,t.name])]));
 if(sweepOutput.dataset.signature===signature){sweepOutput.value=sweepDestination;return;}
 sweepOutput.dataset.signature=signature;sweepOutput.replaceChildren();
 for(const [label,list] of groups)if(list.length){
  const group=E('optgroup');group.label=label;
  for(const t of list){const option=E('option');option.value=String(t.id);option.textContent=t.name;group.append(option);}
  sweepOutput.append(group);
 }
 sweepOutput.value=sweepDestination;
}
sweepOutput.onchange=()=>{endSweep();sweepDestination=sweepOutput.value;refreshSweepOutputs();$('sweepHint').textContent=sweepDefaultHint;};
const sweepHzLimit=()=>Math.min(20000,(audio?.sampleRate||48000)*.45);
const sweepTrace=$('sweepTrace');
const sweepTHD=$('sweepTHD');
let sweepTHDTimer=0;
const thdFormat=result=>!result?'—':result.percent<THD_DISPLAY_FLOOR?'<0.01%':result.percent.toFixed(result.percent<10?2:1)+'%';
function thdStatus(text){if(sweepTHD.textContent!==text)sweepTHD.textContent=text;}
function paintSweepTHD(voice){
 if(!voice){thdStatus('— Hold an isolated tone at 80–2,000 Hz');return;}
 if(running||recording||micTap||metroPractice!==null||activeCompareAudition){
  voice.thdChanged=voice.ctx.currentTime;
  thdStatus('— Unavailable while other audio is active');return;
 }
 if(sweepHz<THD_MIN_HZ||sweepHz>THD_MAX_HZ){thdStatus('— Use 80–2,000 Hz');return;}
 if(voice.ctx.currentTime-voice.thdChanged<.45){thdStatus('— Hold the tone steady');return;}
 if(!analyserL||!analyserR||voice.ctx.state!=='running'){thdStatus('— No Master signal');return;}
 if(voice.thdAt!=null&&voice.ctx.currentTime-voice.thdAt<.22)return;
 voice.thdAt=voice.ctx.currentTime;
 if(voice.thdHz!==sweepHz){
  voice.thdHz=sweepHz;
  const n=analyserL.fftSize;
  voice.thd=toneTHDAnalyzer(voice.ctx.sampleRate,sweepHz,n);
  voice.thdSamples=new Float32Array(n);
 }
 if(!voice.thd){thdStatus('— Too few cycles; try a higher frequency');return;}
 analyserL.getFloatTimeDomainData(voice.thdSamples);
 const l=voice.thd.read(voice.thdSamples);
 analyserR.getFloatTimeDomainData(voice.thdSamples);
 const r=voice.thd.read(voice.thdSamples);
 thdStatus(l||r?'L '+thdFormat(l)+' · R '+thdFormat(r):'— No valid isolated tone at Master');
}

function paintSweepTrace(){
 sweepFrame=0;
 if(sweepPanel.hidden)return;
 const w=sweepTrace.clientWidth,h=sweepTrace.clientHeight,d=Math.min(2,devicePixelRatio||1);
 if(!w||!h)return;
 const pw=Math.round(w*d),ph=Math.round(h*d);
 if(sweepTrace.width!==pw)sweepTrace.width=pw;
 if(sweepTrace.height!==ph)sweepTrace.height=ph;
 const c=sweepTrace.getContext('2d');if(!c)return;
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.beginPath();
 const voice=sweepVoice;
 let start=0,span=0,peak=0;
 if(voice){
  const {analyser,trace,ctx}=voice;analyser.getFloatTimeDomainData(trace);
  const period=ctx.sampleRate/Math.max(20,sweepHz);
  span=Math.min(trace.length-2,Math.max(18,Math.round(period*3)));
  for(let i=1;i<Math.min(Math.ceil(period*2),trace.length-span);i++)if(trace[i-1]<=0&&trace[i]>0){start=i;break;}
  for(let i=start;i<=start+span;i++)peak=Math.max(peak,Math.abs(trace[i]));
 }
 c.strokeStyle=peak>.0001?'#9cf7ff':'#6da9c18a';c.lineWidth=1.4;c.lineJoin='round';
 if(peak>.0001&&voice){
  for(let x=0;x<=Math.ceil(w);x++){
   const n=start+Math.min(1,x/w)*span,l=Math.floor(n),f=n-l;
   const y=h*.5-((voice.trace[l]||0)*(1-f)+(voice.trace[l+1]||0)*f)/peak*h*.34;
   if(x)c.lineTo(x,y);else c.moveTo(x,y);
  }
 }else{c.moveTo(0,h*.5);c.lineTo(w,h*.5);}
 c.stroke();
 if(voice){
  const now=performance.now();
  if(now-sweepMeterAt>=32){sweepMeterAt=now;paint();}
  sweepFrame=requestAnimationFrame(paintSweepTrace);
 }
}
function sweepPosition(hz,db){
 const priorHz=sweepHz,priorDb=sweepDb;
 sweepHz=limit(hz,20,sweepHzLimit());sweepDb=limit(db,-60,-24);
 if(sweepVoice&&(priorHz!==sweepHz||priorDb!==sweepDb)){sweepVoice.thdChanged=sweepVoice.ctx.currentTime;thdStatus('— Hold the tone steady');}
 const h=Math.round(sweepHz);
 sweepPad.style.setProperty('--sweep-x',100*Math.log(sweepHz/20)/Math.log(sweepHzLimit()/20)+'%');
 sweepPad.style.setProperty('--sweep-y',100*(-24-sweepDb)/36+'%');
 sweepPad.setAttribute('aria-valuenow',String(h));sweepPad.setAttribute('aria-valuemax',String(Math.floor(sweepHzLimit())));
 sweepPad.setAttribute('aria-valuetext',h+' hertz');
 sweepFreqField.max=String(sweepHzLimit());
 if(document.activeElement!==sweepFreqField)sweepFreqField.value=String(sweepHz);
 if(document.activeElement!==sweepDbField)sweepDbField.value=String(sweepDb);
 if(sweepVoice){const {ctx,osc,gain}=sweepVoice;osc.frequency.setTargetAtTime(sweepHz,ctx.currentTime,.012);gain.gain.setTargetAtTime(10**(sweepDb/20),ctx.currentTime,.010);}
}
function commitSweepField(field,discard=false,restoreOnInvalid=false){
 const hz=field===sweepFreqField,low=hz?20:-60,high=hz?sweepHzLimit():-24;
 const value=field.valueAsNumber;
 if(!discard&&(!Number.isFinite(value)||value<low||value>high)){
  sweepEntryStatus.textContent='Enter '+(hz?'a frequency':'a level')+' from '+low+' to '+high+' '+(hz?'Hz':'dBFS')+'. Previous setting kept.';
  if(!restoreOnInvalid){field.setAttribute('aria-invalid','true');return;}
 }else{
  if(!discard)sweepPosition(hz?value:sweepHz,hz?sweepDb:value);
  sweepEntryStatus.textContent='';
 }
 field.removeAttribute('aria-invalid');
 field.value=String(hz?sweepHz:sweepDb);
}
for(const field of [sweepFreqField,sweepDbField]){
 field.addEventListener('input',()=>{field.removeAttribute('aria-invalid');sweepEntryStatus.textContent='';});
 field.addEventListener('blur',()=>commitSweepField(field,false,true));
}
function sweepAuditionStart(id){
 if(sweepGesture)return;
 const token={id};sweepGesture=token;
 sweepAudition.dataset.sounding='true';
 void startSweep(token);
}
sweepAudition.onpointerdown=e=>{
 if(e.button!==0||sweepGesture)return;
 e.preventDefault();sweepAudition.focus({preventScroll:true});sweepAudition.setPointerCapture(e.pointerId);
 sweepAuditionStart(e.pointerId);
};
sweepAudition.onpointerup=sweepAudition.onpointercancel=sweepAudition.onlostpointercapture=e=>{
 if(sweepGesture?.id===e.pointerId)endSweep();
};
sweepAudition.addEventListener('blur',()=>{if(sweepGesture?.id==='audition-keyboard')endSweep();});
function sweepPointer(e){
 const r=sweepPad.getBoundingClientRect();if(!r.width||!r.height)return;
 const x=limit((e.clientX-r.left)/r.width,0,1),y=limit((e.clientY-r.top)/r.height,0,1);
 sweepPosition(20*(sweepHzLimit()/20)**x,-24-y*36);
}
async function startSweep(token){
 try{
  // Reuse the running context; never call Play, Stop, or replace session audio.
  const ready=audio?.state==='running'&&monoNode;
  if(!ready)$('sweepHint').textContent='Preparing audio… hold the pad to hear the test tone.';
  const ctx=ready?audio:await init();
  if(sweepGesture!==token||sweepPanel.hidden||ctx!==audio){
   if(!sweepPanel.hidden&&!sweepGesture)$('sweepHint').textContent='Audio is ready. Hold the pad to hear the test tone.';
   return;
  }
  $('sweepHint').textContent=sweepDefaultHint;
  const strip=sweepDestinationStrip();
  if(!strip||!router)throw Error('Signal output not available.');
  const route=router.node(strip),target=strip.kind==='track'?route.clipInput:route.input;
  if(strip.kind==='track')trackNode(strip);
  router.syncTrackGains(routingData());
  const osc=ctx.createOscillator(),gain=ctx.createGain(),analyser=ctx.createAnalyser();const now=ctx.currentTime;analyser.fftSize=8192;
  // The test tone uses stereo on an empty Auto track even when armed.
  // Recording still measures/captures the mic in mono; existing mono clips
  // and tracks explicitly set to Mono retain the normal center-pan law.
  const emptyAuto=strip.kind==='track'&&!strip.clips.length&&strip.format!=='mono'&&strip.format!=='midi';
  if(strip.kind==='track'&&(emptyAuto||trackMeterChannels(strip)===2)){
   gain.channelCount=2;gain.channelCountMode='explicit';gain.channelInterpretation='speakers';
  }
  osc.frequency.value=sweepHz;gain.gain.value=0;osc.connect(gain);gain.connect(analyser);gain.connect(target);
  if(!running){master.gain.cancelScheduledValues(now);master.gain.setTargetAtTime(1,now,.004);}
  osc.onended=()=>{
   osc.disconnect();gain.disconnect();analyser.disconnect();
   if(ctx===audio&&!running&&!sweepVoice&&master){master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setTargetAtTime(0,ctx.currentTime,.004);}
   if(ctx===audio&&!running&&!sweepVoice)paint();
  };
  playedAudioContexts.add(ctx);osc.start(now);sweepVoice={ctx,osc,gain,analyser,strip,startedAt:now,thdChanged:now,trace:new Float32Array(analyser.fftSize)};sweepPad.dataset.sounding='true';sweepPosition(sweepHz,sweepDb);
  paintSweepTHD(sweepVoice);sweepTHDTimer=setInterval(()=>paintSweepTHD(sweepVoice),250);paintSweepTrace();
 }catch{if(sweepGesture===token){endSweep();$('sweepHint').textContent='Audio did not start. Lift and press again.';}}
}
function endSweep(){
 sweepGesture=null;if(sweepTHDTimer)clearInterval(sweepTHDTimer);sweepTHDTimer=0;paintSweepTHD(null);delete sweepPad.dataset.sounding;delete sweepAudition.dataset.sounding;if(sweepFrame)cancelAnimationFrame(sweepFrame);sweepFrame=0;
 if(!sweepVoice)return;
 const {ctx,osc,gain}=sweepVoice;sweepVoice=null;paintSweepTrace();
 try{const now=ctx.currentTime;gain.gain.cancelAndHoldAtTime(now);gain.gain.setTargetAtTime(0,now,.006);osc.stop(now+.05);}
 catch{try{osc.stop();}catch{}}
}
function toggleSweep(opener=null){
 const open=!!opener&&sweepPanel.hidden;
 if(open){closeCommands();sweepPanel.hidden=false;$('sweepHint').textContent=sweepDefaultHint;refreshSweepOutputs();sweepPosition(sweepHz,sweepDb);paintSweepTrace();sweepPad.focus({preventScroll:true});}
 else{endSweep();sweepPanel.hidden=true;$('play').focus({preventScroll:true});}
 sweepLauncher.setAttribute('aria-expanded',String(open));
}
sweepLauncher.onclick=()=>{if(sweepPanel.hidden)prewarmPlayback();toggleSweep(sweepLauncher);};
$('sweepClose').onclick=()=>toggleSweep();
sweepPad.onpointerdown=e=>{
 if(e.button!==0||sweepGesture)return;
 e.preventDefault();sweepPad.focus({preventScroll:true});sweepPad.setPointerCapture(e.pointerId);
 const token={id:e.pointerId};sweepGesture=token;sweepPointer(e);void startSweep(token);
};
sweepPad.onpointermove=e=>{if(sweepGesture?.id===e.pointerId)sweepPointer(e);};
sweepPad.onpointerup=sweepPad.onpointercancel=sweepPad.onlostpointercapture=e=>{if(sweepGesture?.id===e.pointerId)endSweep();};
window.addEventListener('blur',endSweep);
document.addEventListener('visibilitychange',()=>{if(document.hidden)endSweep();});
window.addEventListener('keydown',e=>{
 if(sweepPanel.hidden)return;
 if(e.target===sweepFreqField||e.target===sweepDbField){
  if(e.key==='Enter'||e.key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();commitSweepField(e.target,e.key==='Escape');
  }
  return;
 }
 if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();toggleSweep();return;}
 if(e.target===sweepAudition&&(e.key===' '||e.key==='Enter')){
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat)sweepAuditionStart('audition-keyboard');
  return;
 }
 if(e.target!==sweepPad)return;
 if(![' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.key===' '){if(!e.repeat&&!sweepGesture){const token={id:'keyboard'};sweepGesture=token;void startSweep(token);}return;}
 sweepPosition(e.key==='Home'?20:e.key==='End'?sweepHzLimit():sweepHz*(e.key==='ArrowLeft'?1/1.12:e.key==='ArrowRight'?1.12:1),sweepDb+(e.key==='ArrowUp'?2:e.key==='ArrowDown'?-2:0));
},true);
window.addEventListener('keyup',e=>{
 const id=sweepGesture?.id;
 if((e.key===' '&&id==='keyboard')||((e.key===' '||e.key==='Enter')&&id==='audition-keyboard')){
  e.preventDefault();e.stopImmediatePropagation();endSweep();
 }
},true);
sweepPad.addEventListener('blur',()=>{if(sweepGesture?.id==='keyboard')endSweep();});
function openAudioPicker(center=false){
 // A persistence grant is best-effort and is not a substitute for a committed save.
 if(navigator.storage?.persist)void navigator.storage.persist().catch(()=>{});
 const input=$('import');input.hidden=!center;
 input.click();
 prewarmPlayback();
}
$('importBtn').onclick=()=>openAudioPicker();
$('import').addEventListener('cancel',e=>{e.currentTarget.hidden=true;importTransportFocus();});
function importTransportFocus(){
 if(fly||document.querySelector('dialog[open]'))return;
 const a=document.activeElement, importControl=a?.matches('#import,#importBtn,[aria-controls="commands-file"]');
 if(activeCommand?.panel.id==='commands-file')closeCommands();
 if(!importControl&&a!==document.body&&a?.isConnected)return;
 const workspace=document.querySelector('.studio');workspace.tabIndex=-1;workspace.focus({preventScroll:true});
}
$('import').onchange=async e=>{
 const list=[...e.target.files];e.target.value='';e.target.hidden=true;if(!list.length){importTransportFocus();return;}
 importTransportFocus();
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
 const files=[...e.dataTransfer.files];void importFiles(files,t?.id??null,at);
};
function micHelp(state){
 const box=$('micHelp');box.hidden=!state;
 if(!state)return;
 const pending=state==='waiting';
 $('micHelpTitle').textContent=pending?'Waiting for microphone access':'Microphone needs permission';
 $('micHelpText').textContent=pending?'If no prompt appears, open Mix Stage directly in your browser and check microphone permission.':'Allow microphone access for this site in your browser settings, then tap Retry mic.';
 $('micRetry').hidden=pending;$('micCancel').textContent=pending?'Cancel':'Dismiss';
}
function cancelMicArmRequest(){
 micArmRequest=null;micRetryTrack=null;micPending?.cancel();
}
function commitArmedTrack(t){
 if(t){t.arm=true;trackHolds.delete(t.id);}
}
$('micCancel').onclick=()=>{cancelMicArmRequest();micHelp(null);};
$('micRetry').onclick=()=>{const t=tracks.includes(micRetryTrack)?micRetryTrack:tracks.find(t=>t.id===active)||tracks[0];if(t)void armTrack(t,true);};
function discardMicLeadIn(){
 if(micLeadIn){micLeadIn=null;worklet?.port.postMessage({type:'discard'});}
}
function restartMicLeadIn(){
 discardMicLeadIn();
 const track=tracks.find(t=>t.arm&&printInput(t).kind==='mic');
 if(!running||!audio||!worklet||!micActive()||!track||recording||printInput(track).kind!=='mic')return;
 micLeadIn=createLeadIn(++micLeadInEpoch,track,origin,audio.sampleRate);
 worklet.port.postMessage({type:'buffer',epoch:micLeadIn.epoch,frame:Math.ceil(Math.max(audio.currentTime,origin)*audio.sampleRate)});
}
function handleCaptureMessage(data){
 if(recording?.batch||recording?.capture||recording?.continuous)return;
 if(data.buffering||data.preroll){
  const lead=micLeadIn;
  if(!lead||lead.epoch!==data.epoch)return;
  if(data.buffering){lead.ready=true;buttons();}
  if(data.preroll)keepLeadInChunk(lead,data.frame,data.preroll);
  return;
 }
 if(data.started&&recording){
  const r=recording;
  if(r.playOrigin!==null&&Number.isSafeInteger(data.frame))r.at=Math.max(0,data.frame/audio.sampleRate-r.playOrigin);
  if(micLeadIn?.track===r.track&&micLeadIn.origin===r.playOrigin)r.lead=takeLeadIn(micLeadIn,data.frame);
  micLeadIn=null;
 }
 finishTake(data);
}
function releaseMic(){
 if(quickPass?.sources.some(s=>s.input.kind==='mic'))endQuickPass();
 discardMicLeadIn();
 for(const n of [micSource,micTap,worklet,micMute])try{n?.disconnect()}catch{}
 mic?.getTracks().forEach(t=>t.stop());
 micSource=micTap=worklet=micMute=mic=null;
 setAudioMode('playback');
}
function finishTake(data){
 if(!recording)return;
 if(data.started&&!saving&&!recording.confirmed){
  clearTimeout(recording.timer);recording.confirmed=true;recording.recordedAt=Date.now();
  status('Recording to '+recording.track.name);draw();
 }
 const planes=recording.capture?data.channels:data.samples?[data.samples]:null;
 if(planes?.length){recording.parts.push(planes);recording.peaks.append(planes[0]);if(planes[1])recording.rightPeaks?.append(planes[1]);}
 if(!data.done)return;
 const r=recording,n=r.parts.reduce((v,c)=>v+c[0].length,0);clearTimeout(r.timer);recording=null;saving=false;
 r.capture?.release();
 const canRetry=r.retryRequested&&r.track.arm&&audio?.state==='running'&&(r.capture?printInput(r.track).kind==='route':!!worklet&&micActive());
 let retry=null;
 if(pendingBeat&&(!r.quickPunch||!running))applyBeatResult(pendingBeat);
 micLeadIn=null;
 if(n){
  const pre=r.lead.reduce((sum,c)=>sum+c.length,0);
  const channels=r.capture?.channels??1,buffer=audio.createBuffer(channels,pre+n,audio.sampleRate);
  for(let k=0;k<channels;k++){
   const d=buffer.getChannelData(k);let j=0;
   if(!k)for(const c of r.lead){d.set(c,j);j+=c.length;}
   for(const c of r.parts){d.set(c[k],j);j+=c[k].length;}
  }
  sanitizeAudioBuffer(buffer);
  const finishedAt=r.finishedAt??Date.now();
  projectDetails=sessionDetails({...projectDetails,recordedAt:projectDetails.recordedAt??r.recordedAt??finishedAt-n/audio.sampleRate*1000,finishedAt});
  const clip={at:r.at,buffer,from:pre/audio.sampleRate,length:n/audio.sampleRate,name:r.capture?'Routed print':'Vocal take'};
  if(canRetry){
   const archive=tracks.includes(r.retryArchive)&&r.retryArchive.mute?r.retryArchive:newTrack(r.track.name+' · Retakes',channels===2?'stereo':'mono');
   archive.mute=true;archive.color=r.track.color;archive.clips.push({...clip,name:clip.name+' '+(archive.clips.length+1)});syncRouting();
   retry={track:r.track,archive,at:r.retryAt??r.at};
   status('Previous take kept on a muted track · running it back…');
  }else{
   r.track.clips.push(clip);
   if(!r.capture)queueFinishedRoomTake(r.roomToken,clip);
   status(r.retryRequested?'Take added, but the mic was interrupted. Tap Record to try again.':'Take added to '+r.track.name+(pre?' · drag the left edge to reveal mic pre-roll':' · export before closing'));
  }
  undoStack=[];redoStack=[];
 }else if(canRetry){retry={track:r.track,archive:r.retryArchive,at:r.retryAt??r.at};}
 else status(r.emptyHint||(r.capture?'No samples reached the routed input.':'No microphone samples captured.'));
 draw();
 if(n)void saveLocalRecovery({duringTake:true});
 if(retry)void startTake(retry);
}
function ensureMic(){
 if(!hasMicArm())return Promise.resolve(false);
 if(worklet&&micActive())return init(true).then(()=>true);
 if(micLoading)return micLoading;
 if(!navigator.mediaDevices?.getUserMedia){status('Microphone access is unavailable in this browser. Open Dub Mix Stage in Safari or Chrome.');return Promise.resolve(false);}
 // WebKit checks the audio category synchronously at getUserMedia entry.
 setAudioMode('play-and-record');
 let request;try{request=navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});}catch(e){request=Promise.reject(e);}
 micPending=waitForMic(request);const streamPromise=micPending.promise.finally(()=>{micPending=null});
 const audioReady=init(true);micHelp(null);
 micLoading=Promise.allSettled([streamPromise,audioReady]).then(async ([stream,ready])=>{
  if(stream.status==='fulfilled')mic=stream.value;
  if(stream.status==='rejected')throw stream.reason;
  if(ready.status==='rejected')throw ready.reason;
  if(!hasMicArm()){releaseMic();return false;}
  if(!audio.audioWorklet)throw Error('This browser does not support local recording.');
  micModule??=audio.audioWorklet.addModule('./capture-build276.js').catch(e=>{micModule=null;throw e});await micModule;
  if(!hasMicArm()||!micActive()){releaseMic();return false;}
  worklet=new AudioWorkletNode(audio,'local-capture',{channelCount:1,channelCountMode:'explicit'});
  micSource=audio.createMediaStreamSource(mic);
  micTap=audio.createAnalyser();micTap.fftSize=8192;micMute=audio.createGain();micMute.gain.value=0;
  micSource.connect(micTap).connect(worklet).connect(micMute).connect(audio.destination);
  worklet.port.onmessage=({data})=>handleCaptureMessage(data);
  for(const source of mic.getAudioTracks())source.addEventListener('ended',()=>{if(recording)stop();else releaseMic();buttons();status('Microphone disconnected. Use Record to reconnect.');},{once:true});
  micHelp(null);return true;
 }).catch(e=>{
  releaseMic();if(e?.name==='MicRequestCancelled'){micHelp(null);status('Microphone request canceled. Press R or Record to try again.');return false;}
  const blocked=['NotAllowedError','MicPromptTimeout','InvalidStateError','NotFoundError'].includes(e?.name);
  if(blocked)micHelp('blocked');else micHelp(null);
  status(e?.name==='MicPromptTimeout'?'No microphone prompt appeared. Open Mix Stage directly in your browser or retry.':e?.name==='NotAllowedError'?'Microphone permission not granted. Check the website’s microphone settings.':/AudioSession category/i.test(e?.message||'')?'This preview could not switch to recording. Open Mix Stage directly in your browser.':'Mic unavailable: '+(e?.message||'could not start input'));return false;
 }).finally(()=>{micLoading=null;buttons();paint()});
 buttons();return micLoading;
}
const artistPrearm=new WeakSet();
// Web MIDI input is requested only by the track's explicit R action.
async function armMidi(t){
 if(recording||saving||recStarting||midiCapture||!tracks.includes(t))return;
 if(t.arm){t.arm=false;draw();status('Disarmed '+t.name+'.');return;}
 if(midiArming)return;
 if(!navigator.requestMIDIAccess){status('Live MIDI input is not supported in this browser. MIDI file import and export still work.');return;}
 midiArming=t;
 try{
  midiAccess??=await navigator.requestMIDIAccess({sysex:false});
  if(!tracks.includes(t))return;
  if(!midiAccess.inputs.size){status('No MIDI input device connected. Connect a device, then arm this track.');return;}
  t.arm=true;choose(t);status('Armed '+t.name+' for MIDI notes. Press Record to capture.');
 }catch(error){status('MIDI input unavailable: '+error.message);}
 finally{midiArming=null;}
}
function midiNoteMessage(event){
 const capture=midiCapture;if(!capture||!running)return;
 const [status,note,velocity]=event.data||[];
 if((status&240)!==0x80&&(status&240)!==0x90)return;
 const channel=status&15,key=channel*128+note,now=Math.max(0,audiblePosition()-capture.at);
 for(const take of capture.tracks){
  const previous=take.active.get(key);
  if(previous){take.notes.push({...previous,end:Math.max(previous.start+.001,now)});take.active.delete(key);}
  if((status&240)===0x90&&velocity>0)take.active.set(key,{note,velocity,channel,start:now});
 }
}
async function startMidiCapture(armed){
 if(!midiAccess?.inputs.size){status('No MIDI input device connected.');return;}
 if(midiCapture)return;
 const ctx=await init();if(!ctx||recording||saving||midiCapture)return;
 const at=running?audiblePosition():offset;
 const inputs=Array.from(midiAccess.inputs.values());
 midiCapture={at,inputs,tracks:armed.map(track=>({track,active:new Map(),notes:[]}))};
 for(const input of inputs)input.addEventListener('midimessage',midiNoteMessage);
 if(!running)engine(at);
 buttons();status('Recording MIDI notes…');
}
function finishMidiCapture(){
 const capture=midiCapture;if(!capture)return;midiCapture=null;
 for(const input of capture.inputs)input.removeEventListener('midimessage',midiNoteMessage);
 const end=Math.max(0,audiblePosition()-capture.at);
 for(const take of capture.tracks){
  for(const open of take.active.values())take.notes.push({...open,end:Math.max(open.start+.001,end)});
  if(!take.notes.length||!tracks.includes(take.track))continue;
  const events=take.notes.sort((a,b)=>a.start-b.start),duration=events.reduce((m,n)=>Math.max(m,n.end),0);
  const midi={format:0,ppq:960,tracks:1,tempos:[{tick:0,us:Math.round(60000000/bpm())}],events,duration};
  take.track.clips.push({at:capture.at,buffer:midiNotesBuffer(midi,midiRenderRate(midi)),midi,name:'MIDI take'});
  // Preserve the captured note data immediately, even if synthesis cannot finish.
  // Run after Stop completes so the resulting PCM cannot restart the transport.
  queueMicrotask(()=>{if(tracks.includes(take.track))void setMidiVoice(take.track,take.track.midiInstrument,{renderTake:true});});
 }
 scheduleLocalRecovery(0);draw();
}
function pressTrackArm(t,keyboard=false){
 if(!ownArtistTrack(t))return;
 if(t.format==='midi'){void armMidi(t);return;}
 if(recording||saving||recStarting)return;
 const micTarget=printInput(t).kind==='mic';
 if(micTarget&&!micActive()&&(!t.arm||keyboard||artistPrearm.has(t))){
  void armTrack(t,true);
  return;
 }
 artistPrearm.delete(t);toggleTrackRecordArm(t);
}
function toggleTrackRecordArm(t){
 if(!ownArtistTrack(t))return;
 if(t.format==='midi'||recording||saving||recStarting)return;
 const wanted=!t.arm;
 // This state-only path is also used for an artist's consent-free preparation.
 discardMicLeadIn();
 cancelMicArmRequest();micHelp(null);
 t.arm=wanted;trackHolds.delete(t.id);
 if(!hasMicArm()&&(mic||worklet))releaseMic();
 else if(running&&micActive())restartMicLeadIn();
 choose(t);
 status(wanted?'Armed '+t.name+' · use the transport Record button to capture.':'Disarmed '+t.name+'.');updateArtistArmControl();
}
async function armTrack(t,force=false){
 if(!ownArtistTrack(t))return;
 if(t.format==='midi'){status('MIDI tracks import notes. Choose an audio track to record the microphone.');return;}
 if(recording||saving||recStarting)return;
 if(micArmRequest||micLoading){
  if(micArmRequest?.track===t){cancelMicArmRequest();micHelp(null);}
  else status('Finish or cancel the current microphone request first.');
  return;
 }
 discardMicLeadIn();
 const input=printInput(t),wanted=force||!t.arm||input.kind==='mic'&&!micActive();
 if(!wanted){
  t.arm=false;trackHolds.delete(t.id);choose(t);cancelMicArmRequest();micHelp(null);if(!hasMicArm())releaseMic();status('Disarmed '+t.name+'.');buttons();return;
 }
 if(input.kind==='route'){
  cancelMicArmRequest();commitArmedTrack(t);choose(t);micHelp(null);releaseMic();status('Recording input: '+input.label);buttons();return;
 }
 // Preserve a previously prepared (but not microphone-enabled) artist track.
 const request={track:t};micArmRequest=request;micRetryTrack=t;choose(t);
 try{
  const ready=await ensureMic();
  if(!ready||micArmRequest!==request||!tracks.includes(t)||printInput(t).kind!=='mic')return;
  commitArmedTrack(t);artistPrearm.delete(t);micRetryTrack=null;draw();
  status('Mic input on '+t.name+' · Play buffers locally; Record keeps the take.');
  if(running&&!recording)restartMicLeadIn();
 }catch(e){if(micArmRequest===request){releaseMic();status('Microphone unavailable. Use Record or Retry mic.');}}
 finally{if(micArmRequest===request){micArmRequest=null;buttons();}}
}
function recordLane(id){
 if(!recording)return null;
 return recording.batch?recording.lanes.get(id):recording.track.id===id?recording:null;
}
function disposeMultitrackSource(source){
 const node=source.node;
 node.onprocessorerror=null;node.port.onmessage=null;node.port.close();
 try{source.release();}catch{}
}
function saveMultitrack(take){
 if(recording!==take)return;
 clearTimeout(take.timer);clearTimeout(take.stopTimer);
 recording=null;saving=false;
 let saved=0,failed=0;
 for(const source of take.sources){
  disposeMultitrackSource(source);
  const start=source.start,limit=Math.min(take.stopFrame??Infinity,source.end??-Infinity);
  const count=limit-start;
  if(!Number.isFinite(count)||count<=0){failed+=source.tracks.length;continue;}
  // A shared mic capture can feed multiple independently editable clips.
  const buffer=audio.createBuffer(source.input.channels,count,audio.sampleRate);
  for(const {channels,frame} of source.parts){
   const n=Math.min(channels[0].length,limit-frame);
   if(n<=0)break;
   for(let i=0;i<channels.length;i++)buffer.copyToChannel(channels[i].subarray(0,n),i,frame-start);
  }
  sanitizeAudioBuffer(buffer);
  let sharedOnce=false;
  for(const track of source.tracks){
   const clip={at:take.lanes.get(track.id).at,buffer,from:0,length:count/audio.sampleRate,name:source.input.kind==='mic'?'Vocal take':'Routed print'};
   track.clips.push(clip);
   if(!sharedOnce&&source.input.kind==='mic'){queueFinishedRoomTake(take.roomToken,clip);sharedOnce=true;}
   saved++;
  }
 }
 if(saved){
  const finishedAt=take.finishedAt??Date.now();
  projectDetails=sessionDetails({...projectDetails,recordedAt:projectDetails.recordedAt??take.recordedAt??finishedAt,finishedAt});
  undoStack=[];redoStack=[];
 }
 if(pendingBeat)applyBeatResult(pendingBeat);
 status(saved?('Takes added to '+saved+' tracks'+(failed?' · '+failed+' inputs did not record':'')):'No tracks captured audio. Check the inputs and try again.');
 draw();
 if(saved)void saveLocalRecovery({duringTake:true});
}
function stopMultitrack(take){
 // An identical frame limit crops every branch, even if a port sees Stop late.
 take.stopFrame=Math.floor(audio.currentTime*audio.sampleRate);
 for(const source of take.sources)if(!source.done)source.node.port.postMessage({type:'stop',frame:take.stopFrame+(source.extraSamples??0)});
 take.stopTimer=setTimeout(()=>saveMultitrack(take),1500);
}
async function startMultitrack(armed){
 const ticket=++recWanted,sources=[],lanes=new Map();
 recStarting=true;buttons();
 try{
  const trackInputs=armed.map(track=>({track,input:printInput(track)}));
  const micNeeded=trackInputs.some(({input})=>input.kind==='mic');
  if(micNeeded){if(!(await ensureMic())||!micSource)return;}
  else await init(true);
  await preparePrintModule(audio);
  if(ticket!==recWanted||recording||saving)return;
  let micBranch=null;
  for(const {track,input} of trackInputs){
   const live=printInput(track);
   if(!tracks.includes(track)||!track.arm||input.kind!==live.kind||input.sources.map(t=>t.id).join('|')!==live.sources.map(t=>t.id).join('|')){
    throw Error('An armed input changed. Press Record again.');
   }
   if(input.kind==='mic'&&micBranch){micBranch.tracks.push(track);lanes.set(track.id,micBranch.lane);continue;}
   const channels=input.kind==='mic'?1:input.channels;
   const node=new AudioWorkletNode(audio,'routed-print-capture',{numberOfInputs:1,numberOfOutputs:1,channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[1],processorOptions:{channels}});
   const lane={input,at:0,confirmed:false,peaks:newCapturePeaks(),rightPeaks:channels===2?newCapturePeaks():null};
   const source={node,input:{...input,channels},tracks:[track],lane,parts:[],release(){node.disconnect();}};
   sources.push(source);lanes.set(track.id,lane);
   if(input.kind==='mic'){
    micBranch=source;
    micSource.connect(node).connect(micMute);
    source.release=()=>{micSource?.disconnect(node);node.disconnect();};
   }else{
    const branch=attachPrintInput(audio,router,input.sources,node,channels);
    source.extraSamples=branch.extraSamples;source.release=()=>branch.disconnect();
   }
  }
  discardMicLeadIn();
  const at=position(),startOrigin=running?origin:null,oldPx=px(),gridEnd=Math.max(end(),at+8*bar());
  if(fitView){fitView=false;$('zoom').value=(oldPx*bar()).toFixed(3);}
  const take=recording={batch:true,sources,lanes,gridEnd,confirmed:false,roomToken:roomMedia?.takeToken()};
  for(const source of sources){
   source.node.port.onmessage=({data})=>{
    if(recording!==take||source.done)return;
    if(source.extraSamples&&Number.isSafeInteger(data.frame))data.frame-=source.extraSamples;
    if(data.started){
     source.start=data.frame;source.lane.at=Math.max(0,data.frame/audio.sampleRate-take.playOrigin);
     source.lane.confirmed=true;
     if(!take.confirmed&&!saving){take.confirmed=true;take.recordedAt=Date.now();status('Recording '+armed.length+' tracks');}
     if(sources.every(s=>s.lane.confirmed))clearTimeout(take.timer);
     if(!saving)draw();
    }
    if(data.channels?.length&&source.lane.confirmed){
     source.parts.push(data);source.end=data.frame+data.channels[0].length;
     source.lane.peaks.append(data.channels[0]);if(data.channels[1])source.lane.rightPeaks?.append(data.channels[1]);
    }
    if(data.done){source.done=true;if(sources.every(s=>s.done))saveMultitrack(take);}
   };
   source.node.onprocessorerror=()=>{
    if(recording!==take)return;
    source.done=true;
    if(saving){if(sources.every(s=>s.done))saveMultitrack(take);}
    else stop();
   };
  }
  const start=(when,playOrigin)=>{
   take.playOrigin=playOrigin;
   const frame=Math.round(when*audio.sampleRate);
   for(const source of sources)source.node.port.postMessage({type:'start',frame:frame+(source.extraSamples??0)});
  };
  take.timer=setTimeout(()=>{if(recording===take&&!saving&&!sources.every(s=>s.lane.confirmed))stop();},2500);
  if(!running)engine(at,start);
  else start(Math.ceil((audio.currentTime+.08)*audio.sampleRate)/audio.sampleRate,startOrigin);
  status('Starting recording on '+armed.length+' tracks…');buttons();
 }catch(e){
  for(const source of sources)disposeMultitrackSource(source);
  if(recording?.sources===sources){clearTimeout(recording.timer);recording=null;}
  if(ticket===recWanted)status('Could not start multitrack recording: '+(e?.message||'input unavailable'));
 }finally{if(ticket===recWanted){recStarting=false;buttons();}}
}
// Quick Punch opens a local, in-memory spool for each armed input while
// transport rolls. Only explicit punches create clips or persist a pass.
function startQuickPass(when,playOrigin){
 const ctx=audio,maxBytes=quickPunchMemoryLimit(retainedImportBytes());
 if(maxBytes<1024*1024){quickPassBlocked='Not enough browser audio memory for Quick Punch. Remove unused audio or open a smaller session.';return;}
 const pass={ctx,origin:playOrigin,first:Math.round(when*ctx.sampleRate),sources:[],byTrack:new Map(),bytes:0,maxBytes,stopFrame:null,timer:0,closed:false};
 let sharedMic=null;
 for(const track of tracks){
  if(!track.arm||track.format==='midi')continue;
  const input=printInput(track),isMic=input.kind==='mic';
  if(isMic&&(!micSource||!micActive()))continue;
  if(isMic&&sharedMic){pass.byTrack.set(track.id,sharedMic);continue;}
  const channels=isMic?1:input.channels;
  let node,release,extraSamples=0;
  try{
   node=new AudioWorkletNode(ctx,'routed-print-capture',{numberOfInputs:1,numberOfOutputs:1,channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[1],processorOptions:{channels}});
   if(isMic){
    const source=micSource;source.connect(node).connect(micMute);
    release=()=>{try{source.disconnect(node);}catch{}node.disconnect();};
   }else{
    const branch=attachPrintInput(ctx,router,input.sources,node,channels);
    extraSamples=branch.extraSamples;release=()=>branch.disconnect();
   }
   const source={node,release,input,channels,extraSamples,startFrame:null,endFrame:null,parts:[],cuts:[],buffers:new Map(),done:false};
   pass.sources.push(source);pass.byTrack.set(track.id,source);if(isMic)sharedMic=source;
   node.port.onmessage=({data})=>receiveQuickFrames(pass,source,data);
   node.onprocessorerror=()=>{if(pass===quickPass)endQuickPass('Quick Punch input interrupted.');else closeQuickPass(pass);};
   node.port.postMessage({type:'start',frame:pass.first+extraSamples});
  }catch{
   try{release?.();node?.disconnect();node?.port.close();}catch{}
  }
 }
 if(pass.sources.length)quickPass=pass;
}
function receiveQuickFrames(pass,source,data){
 if(pass.closed)return;
 if(source.extraSamples&&Number.isSafeInteger(data.frame))data.frame-=source.extraSamples;
 if(data.started)source.startFrame=data.frame;
 if(data.channels?.length){
  const n=keepPunchFrames(source,data.frame,data.channels);
  if(n<0){if(quickPass===pass)endQuickPass('Quick Punch input interrupted.');return;}
  pass.bytes+=n;
  const r=recording;
  if(r?.continuous===pass&&r.source===source){
   const first=Math.max(0,r.begin-data.frame),last=Math.min(data.channels[0].length,(pass.stopFrame??Infinity)-data.frame);
   if(last>first){r.peaks.append(data.channels[0].subarray(first,last));if(r.rightPeaks)r.rightPeaks.append(data.channels[1].subarray(first,last));}
  }
  if(pass.bytes>=pass.maxBytes&&pass===quickPass)endQuickPass('Quick Punch reached the browser memory limit. Punched clips were kept; stop and play again.');
 }
 if(data.done)source.done=true;
 const activeChanged=showPunchedRegions(pass,source,pass.stopFrame!==null&&source.done);
 if(pass.stopFrame!==null&&pass.sources.every(s=>s.done)){closeQuickPass(pass,activeChanged);return;}
 if(activeChanged){draw();void saveLocalRecovery({duringTake:true});}
}
function showPunchedRegions(pass,source,force=false){
 let changed=false;
 const rate=pass.ctx.sampleRate;
 for(const cut of source.cuts){
  if(cut.clip||cut.discarded||source.startFrame===null||source.endFrame===null)continue;
  if(!force&&source.endFrame<cut.end)continue;
  const first=Math.max(source.startFrame,cut.begin),last=Math.min(source.endFrame,cut.end,pass.stopFrame??Infinity);
  if(last-first<1||!tracks.includes(cut.track)){cut.discarded=true;pendingQuickCuts.delete(cut);continue;}
  const buffer=punchBuffer(pass.ctx,source,first,last);if(!buffer){cut.discarded=true;pendingQuickCuts.delete(cut);continue;}
  source.buffers.set(buffer,first);
  cut.clip={at:Math.max(0,first/rate-pass.origin),buffer,from:0,length:(last-first)/rate,name:source.input.kind==='mic'?'Vocal take':'Routed print'};
  cut.track.clips.push(cut.clip);if(source.input.kind==='mic')queueFinishedRoomTake(cut.roomToken,cut.clip);pendingQuickCuts.delete(cut);
  const finishedAt=Date.now();
  projectDetails=sessionDetails({...projectDetails,recordedAt:projectDetails.recordedAt??cut.recordedAt,finishedAt});
  undoStack=[];redoStack=[];changed=true;
 }
 return changed;
}
function closeQuickPass(pass,changed=false){
 if(pass.closed)return;
 pass.closed=true;clearTimeout(pass.timer);
 for(const source of pass.sources){
  source.node.onprocessorerror=null;source.node.port.onmessage=null;
  try{source.release();source.node.port.close();}catch{}
  changed=showPunchedRegions(pass,source,true)||changed;
  for(const cut of source.cuts)pendingQuickCuts.delete(cut);
  if(!source.buffers.size)continue;
  const first=source.startFrame,last=Math.min(source.endFrame,pass.stopFrame??Infinity);
  if(last<=first)continue;
  const replace=clip=>{
   const base=source.buffers.get(clip?.buffer);
   if(base===undefined||base<first||base+clip.buffer.length>last)return;
   // All live/copy/undo references to this pass use one full backing. A move
   // or split only changes its visible selection, never its origin in audio.
   full??=punchBuffer(pass.ctx,source,first,last);
   if(!full)return;
   clip.from=(clip.from??0)+(base-first)/pass.ctx.sampleRate;clip.buffer=full;changed=true;
  };
  let full;
  for(const track of tracks)for(const clip of track.clips)replace(clip);
  for(const row of clipboard??[])replace(row.clip);
  for(const frame of [...undoStack,...redoStack])for(const list of frame.tracks?.values()??[])for(const clip of list)replace(clip);
 }
 if(audio===pass.ctx&&changed){draw();void saveLocalRecovery({duringTake:true});}
 if(audio===pass.ctx&&(pass.notice||changed))status(pass.notice||'Quick Punch pass added · drag a clip edge to reveal more audio.');
}
function quickInputMatches(track,source){
 if(!track?.arm||!source)return false;
 const input=printInput(track);
 return source.input.kind===input.kind&&source.input.sources.length===input.sources.length&&source.input.sources.every((s,i)=>s===input.sources[i]);
}
function startQuickPunch(track){
 if(!running||loopPlayback||saving||recStarting)return;
 const pass=quickPass,source=pass?.byTrack.get(track.id);
 if(!pass||!quickInputMatches(track,source)){
  status(quickPassBlocked||'Arm an input before playback, then press R to punch in.');return;
 }
 const start=Math.max(pass.first,captureFrame(pass.ctx));
 const at=Math.max(0,start/pass.ctx.sampleRate-pass.origin);
 const oldPx=px(),gridEnd=Math.max(end(),at+8*bar());
 if(fitView){fitView=false;$('zoom').value=(oldPx*bar()).toFixed(3);}
 recording={track,input:source.input,roomToken:source.input.kind==='mic'?roomMedia?.takeToken():null,continuous:pass,source,begin:start,at,gridEnd,confirmed:true,quickPunch:true,recordedAt:Date.now(),
  peaks:newCapturePeaks(),rightPeaks:source.channels===2?newCapturePeaks():null};
 status('Punch in · '+track.name);draw();
}
function closeQuickRegion(record,endFrame){
 if(recording!==record)return;
 recording=null;
 if(endFrame>record.begin){
  const cut={track:record.track,begin:record.begin,end:endFrame,recordedAt:record.recordedAt,roomToken:record.roomToken};
  record.source.cuts.push(cut);pendingQuickCuts.add(cut);
 }
 record.source.node.port.postMessage({type:'flush'});
}
function endQuickPass(notice=''){
 const pass=quickPass;if(!pass)return;
 quickPass=null;pass.notice=notice;pass.stopFrame=captureFrame(pass.ctx);
 if(recording?.continuous===pass)closeQuickRegion(recording,pass.stopFrame);
 for(const source of pass.sources)source.node.port.postMessage({type:'stop',frame:pass.stopFrame+source.extraSamples});
 pass.timer=setTimeout(()=>closeQuickPass(pass),1000);
 // The last chunk may still be in flight; remove the live regions immediately.
 buttons();
}
function stopSingleCapture(take){
 if(take.capture?.extraSamples)
  take.capture.worklet.port.postMessage({type:'stop',frame:captureFrame(audio)+take.capture.extraSamples});
 else (take.capture?.worklet??worklet)?.port.postMessage('stop');
}
function finishPunch(){
 if(!recording?.quickPunch||saving)return;
 if(recording.continuous){closeQuickRegion(recording,captureFrame(audio));status('Punch out · playback continues.');draw();return;}
 recording.finishedAt=Date.now();saving=true;
 stopSingleCapture(recording);
 status('Punch out · finishing the take…');buttons();
}
async function startTake(retry=null,quickTrack=null){
 if(roomSeatRole==='artist'&&!recording){
  if(!ownArtistTrack(artistRoomTrack)||!artistRoomTrack.arm||quickTrack&&!ownArtistTrack(quickTrack)||retry?.track&&!ownArtistTrack(retry.track)){status('Arm your own recording track first.');return;}
  if(!roomMedia?.takeToken()){status('Wait for the shared backing beat before recording a room take.');return;}
  for(const t of tracks)if(t!==artistRoomTrack)t.arm=false;
 }

 if(midiCapture){stop();return;}
 if(!retry&&!quickTrack&&!recording){const midi=tracks.filter(t=>t.arm&&t.format==='midi');if(midi.length){if(tracks.some(t=>t.arm&&t.format!=='midi')){status('Disarm audio tracks to record MIDI notes in this pass.');return;}await startMidiCapture(midi);return;}}
 if(!retry&&!quickTrack){$('previewAudio').pause();pauseViewer();}if(recording){
  if(recording.quickPunch&&running){finishPunch();return;}
  stop();revealScrubTime(offset);return;
 }
 if(saving||recStarting||(quickTrack&&!running))return;
 if(loopPlayback){status('Pause the loop before recording. Recording does not loop.');return;}
 if(quickTrack){startQuickPunch(quickTrack);return;}
 if(micArmRequest||micLoading){status('Finish or cancel the current microphone request first.');return;}
 endQuickPass();
 const armed=tracks.filter(t=>t.arm&&t.format!=='midi');
 if(!quickTrack&&!retry&&armed.length>1)return startMultitrack(armed);
 let track=quickTrack??retry?.track??armed[0];
 if(!track){status('Arm an audio track with its R button before recording.');return;}
 if(track.format==='midi'){track.arm=false;buttons();status('Select an audio track before recording.');return;}
 const ticket=++recWanted,quickOrigin=quickTrack?origin:null;recStarting=true;buttons();
 const input=printInput(track),routed=input.kind==='route';let capture=null;
 const request=!routed&&!retry?{track}:null;
 if(request){if(track.arm&&!micActive()){track.arm=false;draw();}micArmRequest=request;micRetryTrack=track;}
 try{
  if(routed){micPending?.cancel();micHelp(null);releaseMic();await init();await preparePrintModule(audio);}
  const ready=routed?audio?.state==='running':retry?!!worklet&&micActive()&&audio?.state==='running':await ensureMic();
  if(!ready){if(retry)status('Take added, but the mic was interrupted. Tap Record to try again.');return;}
  if(ticket!==recWanted||recording||saving||!tracks.includes(track)||(request&&micArmRequest!==request)||(retry&&!track.arm)||(quickTrack&&(!running||quickOrigin!==origin)))return;
  const liveInput=printInput(track);
  if(liveInput.kind!==input.kind||liveInput.sources.map(t=>t.id).join('|')!==input.sources.map(t=>t.id).join('|'))throw Error('The input patch changed. Tap Record again.');
  if(!track.arm){commitArmedTrack(track);draw();}
  if(request)micRetryTrack=null;
  if(routed){
   const worklet=new AudioWorkletNode(audio,'routed-print-capture',{numberOfInputs:1,numberOfOutputs:1,channelCount:input.channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[1],processorOptions:{channels:input.channels}});
   const branch=attachPrintInput(audio,router,input.sources,worklet,input.channels);
   capture={worklet,channels:input.channels,extraSamples:branch.extraSamples,release(){worklet.port.onmessage=null;branch.disconnect();worklet.port.close();}};
   worklet.port.onmessage=({data})=>{
    if(recording?.capture!==capture)return;
    if(data.started&&recording.playOrigin!==null)recording.at=Math.max(0,(data.frame-capture.extraSamples)/audio.sampleRate-recording.playOrigin);
    finishTake(data);
   };
  }
  const at=retry?.at??position(),playOrigin=running?origin:null,startFrame=Math.ceil((audio.currentTime+(running?.008:.035))*audio.sampleRate);
  // Preserve the zoom at take start; growing the capture grid must not
  // pull the current viewport away while the take is rolling.
  const oldPx=px(),gridEnd=Math.max(end(),at+8*bar());
  if(fitView){fitView=false;$('zoom').value=(oldPx*bar()).toFixed(3);}
  const take=recording={track,at,playOrigin,capture,roomToken:!capture?roomMedia?.takeToken():null,lead:[],parts:[],peaks:newCapturePeaks(),rightPeaks:capture?.channels===2?newCapturePeaks():null,gridEnd,confirmed:false,quickPunch:!!quickTrack,timer:null,retryAt:retry?.at,retryArchive:retry?.archive};
  if(routed){
   const request=when=>capture.worklet.port.postMessage({type:'start',frame:Math.ceil(when*audio.sampleRate)+capture.extraSamples});
   if(!running)engine(at,(when,startOrigin)=>{take.playOrigin=startOrigin;request(when);});
   else request(Math.max(audio.currentTime+.008,playOrigin+at));
  }else if(retry&&!running){
   engine(at);take.playOrigin=origin;
   worklet.port.postMessage({type:'start',frame:Math.ceil((origin+at)*audio.sampleRate)});
  }else if(!running){
   engine(at,(when,startOrigin)=>{
    take.playOrigin=startOrigin;
    worklet.port.postMessage({type:'start',frame:Math.ceil(when*audio.sampleRate)});
   });
  }else{
   worklet.port.postMessage({type:'start',frame:startFrame,epoch:micLeadIn?.epoch});
  }
  status('Starting recording on '+track.name+'…');buttons();
  take.timer=setTimeout(()=>{if(recording===take&&!take.confirmed&&!saving){take.emptyHint=routed?'No audio reached the routed recorder. Check the patch.':'No microphone input reached the recorder. Check mic permission or select another input in your device settings.';if(take.quickPunch&&running)finishPunch();else stop();}},2500);
 }catch(e){if(capture){capture.release();if(recording?.capture===capture)recording=null;}status('Could not start recording: '+(e?.message||(routed?'routed input not ready':'microphone not ready')));}
 finally{if(request&&micArmRequest===request)micArmRequest=null;if(ticket===recWanted){recStarting=false;buttons();}}
}
$('rec').onclick=()=>void startTake();
const exportDialog=$('exportDialog'),exportForm=$('exportForm'),exportNote=$('exportNote'),exportProgress=$('exportProgress');
function describeExport(){
 const all=arranged(),hasAudio=all.some(c=>!c.buffer.midiNotesOnly),hasMidi=all.some(c=>c.midi);
 $('exportFields').disabled=(!hasAudio&&!hasMidi)||saving;
 const mp3=$('exportFormat').value==='mp3';$('exportStart').textContent='Bounce '+(mp3?'MP3':'WAV');
 $('exportStart').disabled=!hasAudio||saving;$('exportStems').disabled=(!hasAudio&&!hasMidi)||saving;
 exportNote.textContent=(!hasAudio&&!hasMidi?'Add a clip to export.':!hasAudio?'MIDI notes only. Export Stems preserves the MIDI data.':
 'Bounce creates one stereo mix with effects and tails. '+(mp3?'MP3 uses 192 kbps.':' WAV uses 32-bit float.'))+(hasMidi&&hasAudio?' MIDI notes are exported separately as .mid files.':'');
}
$('exportFormat').onchange=describeExport;
$('export').onclick=()=>{
 if(!editOK())return;
 $('exportFilename').value=projectDetails.song||currentProject?.name||'mix-stage-stereo-mix';
 $('exportMidiFiles').replaceChildren();$('exportMidiFiles').hidden=true;
 describeExport();exportProgress.textContent='';exportDialog.showModal();
};
exportDialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
const sessionRenderRate=()=>hostedRenderRate(audio?.sampleRate||decoder?.sampleRate||HOSTED_SESSION_RATE);
exportForm.onsubmit=async event=>{
 event.preventDefault();
 if(!editOK()||!arranged().length)return;
 const mode=event.submitter?.id==='exportStems'?'stems':'mix',format=$('exportFormat').value,speed=$('exportSpeed').valueAsNumber;
 const filename=$('exportFilename').value.trim();
 const snapshot=routingData().map(t=>({...t,tempoBpm:bpm(),tempoMeter:sig(),fx:t.fx.map(e=>({...e,params:e.params?{...e.params}:undefined})),sends:t.sends.map(s=>({...s})),clips:t.clips?.map(c=>({...c}))}));
 const rate=sessionRenderRate();
 saving=true;buttons();$('exportFields').disabled=$('exportClose').disabled=$('projectBackup').disabled=true;
 try{
  const result=await exportSession(snapshot,{mode,format,speed,rate,filename,sessionName:filename||projectDetails.song||currentProject?.name},message=>{exportProgress.textContent=message;status(message);});
  const link=E('a');link.href=URL.createObjectURL(result.blob);link.download=result.name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  const sidecars=result.sidecars??[],files=$('exportMidiFiles');
  if(sidecars.length){
   files.replaceChildren();files.hidden=false;
   const hint=E('p');hint.textContent='Bounce is ready. Download the separate MIDI data:';files.append(hint);
   for(const file of sidecars){
    const a=E('a');a.href=URL.createObjectURL(file.blob);a.download=file.name;a.textContent=file.name;a.style.display='block';files.append(a);
    a.addEventListener('click',()=>{const url=a.href;setTimeout(()=>URL.revokeObjectURL(url),60000);},{once:true});
    exportDialog.addEventListener('close',()=>URL.revokeObjectURL(a.href),{once:true});
   }
   exportProgress.textContent='Stereo mix exported. MIDI data is ready below.';
  }else exportDialog.close();
  status((mode==='mix'?'Stereo mix exported':result.count+' aligned files exported')+' · '+format.toUpperCase()+' · '+speed+'×.');
 }catch(e){exportProgress.textContent='Export failed: '+e.message;status(exportProgress.textContent);}
 finally{saving=false;$('exportClose').disabled=$('projectBackup').disabled=false;describeExport();buttons();}
};

let previewUrl=null, renderBusy=false, outputEpoch=0;
function pcm16(channels,rate){const k=channels.length,n=channels[0].length,b=new ArrayBuffer(44+n*k*2),v=new DataView(b);
 const tag=(p,w)=>[...w].forEach((x,i)=>v.setUint8(p+i,x.charCodeAt(0)));
 tag(0,'RIFF');v.setUint32(4,b.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,k,true);v.setUint32(24,rate,true);v.setUint32(28,rate*k*2,true);v.setUint16(32,k*2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,n*k*2,true);
 let p=44;for(let j=0;j<n;j++)for(const c of channels){const x=limit(c[j],-1,1);v.setInt16(p,Math.round(x*(x<0?32768:32767)),true);p+=2;}return new Blob([b],{type:'audio/wav'});}
function setNative(blob){const a=$('previewAudio');a.pause();if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(blob);a.src=previewUrl;a.hidden=false;return a}
function outputSafe(){if(recording||saving){$('outputNote').textContent='Stop recording or wait for export before testing output.';return false;}if(running)stop();setAudioMode(micActive()?'play-and-record':'playback');return true}
$('outputDialog').onclose=()=>{outputEpoch++;$('previewAudio').pause()};
$('previewAudio').onplay=()=>{pauseViewer();if(recording||saving){$('previewAudio').pause();return;}if(running)stop()};
$('speakerTest').onclick=async()=>{if(!outputSafe())return;outputEpoch++;const rate=24000,length=rate*.65;const signal=Float32Array.from({length},(_,i)=>.16*Math.max(0,Math.min(1,i/600,(length-i)/900))*Math.sin(i/rate*440*2*Math.PI));const a=setNative(pcm16([signal],rate));try{await a.play();$('outputNote').textContent='Speaker test: one quiet tone. If you hear nothing, check the device’s audio output.';}catch{$('outputNote').textContent='Tap Play on the audio player. If it still won’t start, try the link in a fresh Safari or Chrome tab.';}};
$('renderListen').onclick=async()=>{
 if(renderBusy||!outputSafe())return;const used=playable(), message=$('outputNote');
 if(!used.length){message.textContent='Import an audio file and unmute its track before preparing playback.';return}
 const end=Math.max(...used.map(c=>c.at+clipTime(c))),first=Math.min(...used.map(c=>c.at));
 const start=offset<end?Math.max(offset,first):first,rate=sessionRenderRate();
 const snapshot=previewMixWindow(audioRenderRouting(),start,end);
 renderBusy=true;const epoch=++outputEpoch;$('renderListen').disabled=true;$('previewAudio').pause();message.textContent='Rendering a local preview with effect tails…';
 try{
  const mix=await renderSessionMix(snapshot,rate);if(epoch!==outputEpoch)return;
  let overFullScale=false;
  for(let channel=0;channel<mix.numberOfChannels&&!overFullScale;channel++){
   overFullScale=mix.getChannelData(channel).some(sample=>Math.abs(sample)>1);
  }
  setNative(new Blob([floatWav(mix)],{type:'audio/wav'}));
  message.textContent='Ready. Tap Play for up to 60 seconds of the mix from '+clockTime(start)+', plus its effect tails.'+
   (overFullScale?' Preview exceeds 0 dBFS and may clip during playback. Lower Master and prepare it again.':'');
 }catch(e){if(epoch===outputEpoch)message.textContent='Could not render the preview: '+e.message;}
 finally{renderBusy=false;$('renderListen').disabled=false}
};
let mixSelected='main',mixPanel='sends';
const channel=()=>routingData().find(c=>c.id===mixSelected)||mainStrip;
const channelTag=c=>({track:'Track',bus:'Master bus',aux:'Aux return',main:'Output'})[c.kind];
function selectField(label,value,values,change){
 const root=E('label','mixfield'), l=E('span');l.textContent=label;const s=E('select');s.setAttribute('aria-label',label);
 for(const [k,v] of values){const o=E('option');o.value=k;o.textContent=v;s.append(o)}
 s.value=value;s.onchange=()=>change(s.value,s);root.append(l,s);return root;
}
function bindRoutingPicker(select,title,section,beforeOpen=null){
 const accessible=select.getAttribute('aria-label')||section;
 const trigger=control('',accessible);
 trigger.type='button';trigger.classList.add('route-picker-trigger');
 trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','insertFlyout');
 select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.classList.add('route-native-select');select.routeTrigger=trigger;
 const labels=()=>Array.from(select.options).map(o=>({id:o.value,label:o.textContent,disabled:o.disabled}));
 trigger.refresh=()=>{
  const name=select.selectedOptions[0]?.textContent||'—';
  if(trigger.textContent!==name)trigger.textContent=name;
  trigger.title=name;trigger.setAttribute('aria-label',accessible+' · '+name);
 };
 trigger.openRoutingPicker=(anchor=trigger)=>{
  beforeOpen?.();
  openRoutingMenu(anchor,typeof title==='function'?title():title,section,labels(),select.value,id=>{
   select.value=id;select.dispatchEvent(new Event('change',{bubbles:true}));trigger.refresh();
  });
 };
 trigger.onclick=()=>trigger.openRoutingPicker();
 trigger.refresh();return trigger;
}
function routingSelectField(label,value,values,change){
 const root=selectField(label,value,values,change),select=root.querySelector('select'),caption=root.querySelector('span');
 const out=E('div','mixfield route-mixfield');out.append(caption,select,bindRoutingPicker(select,label,'Choose destination'));return out;
}
function valueField(label,value,min,max,step,unit,write){
 const wrap=E('label','mixfield'), text=E('span'), d=E('input');text.textContent=label+(unit?' ('+unit+')':'');d.type='number';d.min=min;d.max=max;d.step=step;d.value=value;d.setAttribute('aria-label',text.textContent);
 d.onchange=()=>{d.value=limit(Number.isFinite(d.valueAsNumber)?d.valueAsNumber:value,min,max);write(+d.value);};wrap.append(text,d);return wrap;
}
function followMixerAlignment(){
 const alignment=router?.alignment?.();
 const captureNeedsRefresh=quickPass&&alignment&&alignment.key!==playbackAlignmentKey;
 if(running&&!recording&&!saving&&!recStarting&&(captureNeedsRefresh||Math.abs(mixerAlignmentSeconds()-playbackAlignment)>1e-9))
  engine(audiblePosition());
}
function syncRouting(){if(!sweepPanel.hidden)refreshSweepOutputs();if(router)router.rebuild(routingData());extendNaturalTailBound();if(auxes.some(a=>a.solo)||auxMonitorExcluded.size)syncAuxMonitorUI();followMixerAlignment();if(!hasMicArm()&&(mic||micPending)){micPending?.cancel();micHelp(null);releaseMic();}renderViewerStrip();queueMasterOverview()}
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
 if(routingData().some(t=>t.output===d.id||t.sends?.some(s=>s.target===d.id)))return 'Disconnect its input routes before removing this aux.';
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
function nameAuxReturn(confirmed,titleText='New Aux Return'){
 if(auxes.length>=SLOT_COUNT)return;
 const returnFocus=document.activeElement,d=E('dialog','aux-name-dialog'),form=E('form'),title=E('h2'),label=E('label'),name=E('input'),err=E('output'),actions=E('div','aux-name-actions'),cancel=E('button'),ok=E('button');
 title.textContent=titleText;title.id='aux-name-title';d.setAttribute('aria-labelledby',title.id);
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
 d.onclose=()=>{d.remove();if(document.querySelector('dialog[open]'))return;if(returnFocus?.isConnected&&returnFocus.getClientRects().length)returnFocus.focus({preventScroll:true});else if(!viewerDock.hidden)focusViewerWorkspace();else $('play').focus({preventScroll:true});};d.showModal();name.focus();name.select();
}
function sendChoices(t){return [['','Off'],...auxes.filter(a=>canRouteAuxSend(t.id,a.id,routingData())).map(a=>[a.id,a.name]),...(auxes.length<SLOT_COUNT?[[NEW_AUX,'+ New Aux Return…']]:[])];}
function sendDestination(t,slot,label,updated){
 return routingSelectField(label,slot.target,sendChoices(t),(id,select)=>{
  const index=t.sends.indexOf(slot);if(index<0||!editOK()){select.value=slot.target;return;}
  if(id===NEW_AUX){
   select.value=slot.target;
   nameAuxReturn(aux=>{rememberDeskRoute(t,index,aux.id);updated();status('Send loaded · '+aux.name);});
  }else{
   if(id&&!canRouteAuxSend(t.id,id,routingData())){select.value=slot.target;showPatchFeedback(id);return;}
   rememberDeskRoute(t,index,id);updated();
   if(id)status('Send loaded · '+(auxes.find(a=>a.id===id)?.name||'Aux return'));
  }
 });
}
const nextEmptySend=(track,except=-1)=>track.sends.findIndex((s,i)=>i!==except&&!s.target);

function renderMixer(){
 let d=channel();
 const inserts=mixPanel==='inserts', all=orderedDisplayRows(),channels=inserts?all:all.filter(c=>c.kind==='track'||c.kind==='aux');
 if(!channels.includes(d)&&channels.length){mixSelected=channels[0].id;d=channel();}
 const list=$('mixChannels'),detail=$('mixDetails');list.replaceChildren();detail.replaceChildren();
 $('mixTitle').textContent=inserts?'Inserts':'Sends';
 for(const c of channels){const btn=control(c.name,channelTag(c)+' '+c.name,()=>{mixSelected=c.id;renderMixer()});btn.setAttribute('aria-pressed',c.id===d.id);const k=E('span');k.textContent=channelTag(c)+' '+channelDisplayText(c,all);btn.append(k);list.append(btn);}
 const title=E('h3');title.textContent=d.name;detail.append(title);
 const addAux=$('addAux'),addBus=$('addBus');
 addAux.hidden=addBus.hidden=inserts;
 addAux.disabled=auxes.length>=SLOT_COUNT;addBus.disabled=buses.length>=SLOT_COUNT;
 const help=$('mixerDialog').querySelector('.mixend');
 $('mixNote').textContent=inserts?'':auxes.length+'/5 aux · '+buses.length+'/5 buses';
 help.textContent=inserts?'Choose an insert to open its plug-in controls.':'Sends are post-fader. Track-out export stays dry.';
 if(inserts){
  for(const [i,f] of d.fx.entries()){
   const row=E('div','mixslot');
   const pick=control('Insert '+(i+1)+' · '+(insertTitle(f,INSERTS)||'Empty'),'Choose effect for insert '+(i+1),e=>activateInsert(d,i,pick,e));
   pick.setAttribute('aria-haspopup','dialog');if(f.unavailable){pick.disabled=true;pick.title=f.unavailable.name+' · Plug-in unavailable';pick.setAttribute('aria-label',pick.title);}row.append(pick);
   if(INSERTS[f.type]){const b=control(f.on?'Bypass':'Enable','Toggle insert '+(i+1)+' bypass',()=>toggleInsert(d,i));b.setAttribute('aria-pressed',!f.on);row.append(b);}
   detail.append(row);
  }
  return;
 }
 if(d.kind==='aux'){
  const actions=E('div','aux-remove-row'),reason=auxRemovalReason(d),remove=control('Remove empty aux','Remove empty aux '+d.name,()=>removeEmptyAux(d));
  remove.disabled=!!reason||!editOK();actions.append(remove);
  if(reason){const why=E('small');why.textContent=reason;actions.append(why);}
  detail.append(actions);
 }
 if(d.kind!=='track'&&d.kind!=='aux')return;
 const top=E('div','mixsettings');
 top.append(routingSelectField('Output',d.output,trackOutputChoices(d),v=>{if(setTrackOutput(d,v))renderMixer()}));detail.append(top);
 const h=E('h4','mix-sends-head');h.textContent='Sends';
 const focusSend=i=>detail.querySelectorAll('.send-routing-row .route-picker-trigger')[i]?.focus({preventScroll:true});
 const plus=control('+','Add another send',()=>{const next=nextEmptySend(d);if(next>=0)focusSend(next);});
 plus.disabled=nextEmptySend(d)<0;h.append(plus);detail.append(h);
 for(const [i,slot] of d.sends.entries()){
  const row=E('div','mixslot send-routing-row');
  row.append(sendDestination(d,slot,'Send '+(i+1),()=>{syncRouting();draw();renderMixer();focusSend(i);}));
  if(slot.target){
   const knob=rotary(d,'Send '+(i+1)+' level',-60,0,.5,()=>slot.db,v=>v.toFixed(1)+' dB',v=>{
    slot.db=v;router?.setSendLevel(d.id,i,v);queueMasterOverview();scheduleLocalRecovery();
   },0,i);
   knob.dataset.mixerSendLevel=d.id+':'+i;row.append(knob);
  }
  detail.append(row);
 }
}
function shortFx(k){return {dubpitch:'PT',trim:'TR',low:'LP',high:'HP',peq:'EQ',graphicEq:'GE',nodeEq:'DEQ',widener:'WD',comp:'CP',dubcomp:'DC',gate:'NG',limiter:'PL',reverb:'RV',delay:'DL',dubdelay:'DD'}[k]||''}
function inlineSlots(t){
 const bank=E('div','inlineSlots');bank.dataset.slotBanks=t.kind==='track'||t.kind==='aux'?'2':'1';
 for(const key of (t.kind==='track'||t.kind==='aux'?['insert','send']:['insert'])){
  const row=E('div','slotRail'),label=E('span');label.textContent=key==='insert'?'Inserts':'Sends';
  row.setAttribute('role','group');row.setAttribute('aria-label',t.name+' '+label.textContent);row.append(label);
  (key==='insert'?t.fx:t.sends).forEach((slot,i)=>{
   const missing=key==='insert'?slot.unavailable:null;
   const target=key==='insert'?(insertTitle(slot,INSERTS)):auxes.find(a=>a.id===slot.target)?.name;
   const title=t.name+' '+key+' '+(i+1)+': '+(target||'empty')+(missing?' (plug-in unavailable)':key==='insert'&&target&&!slot.on?' (bypassed)':'');
   const b=control('',title,e=>key==='insert'?activateInsert(t,i,b,e):showSlot(t,key,i));
   const indexLabel=E('span','inline-slot-index'),nameLabel=E('span','inline-slot-name');
   indexLabel.textContent=String(i+1);indexLabel.setAttribute('aria-hidden','true');nameLabel.textContent=target??'—';b.append(indexLabel,nameLabel);if(key==='insert'){b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');}b.dataset.slotTrack=t.id;b.dataset.slotKind=key;b.dataset.slotIndex=i;
   b.className='inlineSlot'+(target?' assigned':'')+(key==='insert'&&target&&!slot.on?' bypassed':'');b.disabled=!!missing;if(key==='insert'){const category=effectCategoryByType.get(slot.type);if(category){b.dataset.effectCategory=category.name;b.style.setProperty('--slot-led',category.accent);}if(INSERTS[slot.type])b.title+=' · '+insertBypassHint;wireInsertSlot(b,t,i);}row.append(b);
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
let compareMonitor=null,activeCompareAudition=null;
function stopCompareAudition(owner){
 const a=activeCompareAudition;if(!a||(owner&&a.owner!==owner))return;
 activeCompareAudition=null;
 const now=a.ctx.currentTime;
 for(const [n,value] of [[a.normal,1],[a.level,0]]){
  try{n.gain.cancelScheduledValues(now);n.gain.setTargetAtTime(value,now,a.kind==='band'?.003:.009);}catch{}
 }
 setTimeout(()=>{for(const source of a.sources)try{source.disconnect(a.high);}catch{}for(const node of [a.high,a.low,a.level])try{node.disconnect();}catch{}},72);
 // A UI release/render callback must never strand the normal speaker path muted.
 try{a.ended?.();}catch{}
}
function stopBandAuditionIn(scope){
 if(activeCompareAudition?.kind==='band'&&scope.contains(activeCompareAudition.owner))stopCompareAudition();
}
function holdProEQBand(strip,slot,band,owner,ended){
 const ctx=audio,graph=router,fx=strip.fx[slot];
 if(!ctx||ctx.state!=='running'||!running||recording||!graph||!compareMonitor||fx?.type!=='peq'){
  status('Play the session, then hold Hear Band.');return null;
 }
 if(mainStrip.mute||strip.mute||(strip.kind==='track'&&!trackSoloPlan(routingData()).outputs.has(strip.id))){
  status('Unmute '+strip.name+' and include it in the active solo before auditioning.');return null;
 }
 const source=graph.insertEffect(strip.id,slot,'peq')?.input??graph.node(strip).preFx;
 const high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter(),level=ctx.createGain(),now=ctx.currentTime;
 const center=Math.min(ctx.sampleRate*.47,Math.max(20,Number(band.hz)||1000));
 const q=limit((Number(band.q)||1)*Math.sqrt(Math.SQRT2-1),.25,12);
 for(const filter of [high,low]){filter.type='bandpass';filter.frequency.value=center;filter.Q.value=q;}
 level.gain.value=0;stopCompareAudition();
 source.connect(high);high.connect(low).connect(level).connect(ctx.destination);
 const pathLevel=strip.kind==='track'?strip.gain:strip.kind==='main'?1:10**((strip.level??0)/20);
 compareMonitor.gain.cancelScheduledValues(now);compareMonitor.gain.setTargetAtTime(0,now,.003);
 level.gain.setTargetAtTime(.78*Math.min(1,(pathLevel??1)*10**((mainStrip.level??0)/20)),now,.003);
 activeCompareAudition={kind:'band',ctx,owner,normal:compareMonitor,level,high,low,sources:[source],ended};
 return {valid:()=>activeCompareAudition?.owner===owner&&audio===ctx&&ctx.state==='running'&&router===graph&&running&&!recording&&!mainStrip.mute&&!strip.mute&&strip.fx[slot]===fx&&routingData().includes(strip),stop:()=>stopCompareAudition(owner)};
}
window.addEventListener('blur',()=>{if(activeCompareAudition?.kind==='band')stopCompareAudition();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&activeCompareAudition?.kind==='band')stopCompareAudition();});
function eqComparisonSource(track,other,owner){
 if(!audio||audio.state!=='running'||!running||!router||!track||!other||track===other)return null;
 const ctx=audio,graph=router,sourceA=graph.node(track).post,sourceB=graph.node(other).post;
 const A=eqComparisonTap(ctx,sourceA),B=eqComparisonTap(ctx,sourceB);
 return {a:A.read,b:B.read,valid:()=>audio===ctx&&router===graph&&running&&!recording&&ctx.state==='running'&&tracks.includes(track)&&tracks.includes(other),
  audible:()=>activeCompareAudition?.owner===owner,
  audition(band){
   if(activeCompareAudition?.owner===owner){stopCompareAudition(owner);return false;}
   if(!band||!compareMonitor||recording||!running)return false;
   stopCompareAudition();
   const high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter(),level=ctx.createGain(),now=ctx.currentTime;
   high.type='highpass';high.frequency.value=Math.max(20,band.lo);
   low.type='lowpass';low.frequency.value=Math.min(ctx.sampleRate*.49,band.hi);
   high.Q.value=low.Q.value=-3.01;level.gain.value=0;
   for(const source of [sourceA,sourceB])source.connect(high);
   high.connect(low).connect(level).connect(ctx.destination);
   compareMonitor.gain.cancelScheduledValues(now);compareMonitor.gain.setTargetAtTime(0,now,.009);level.gain.setTargetAtTime(.44,now,.009);
   activeCompareAudition={ctx,owner,normal:compareMonitor,level,high,low,sources:[sourceA,sourceB]};return true;
  },dispose(){stopCompareAudition(owner);A.dispose();B.dispose();}
 };
}
const compareProEQ={holdBand:holdProEQBand,tracks:()=>tracks,connect:eqComparisonSource,edit(track){const slot=track.fx.findIndex(f=>f.type==='peq');if(slot>=0)openPluginWindow(track,slot);}};
// Audio parameter commits must not wait for a visual redraw (which may
// be throttled or stalled independently of the audio thread). Coalesce only
// events in the same task; keep sample-safe smoothing in the audio nodes.
const pendingRackParams=new Map();let pendingRackStructure=false;
function syncRackRouting(channel,slot){
 if(channel&&Number.isInteger(slot))pendingRackParams.set(channel.id+':'+slot,{channel,slot});
 else pendingRackStructure=true;
 if(fxRackFrame)return;
 fxRackFrame=1;queueMicrotask(()=>{
  fxRackFrame=0;
  const changes=[...pendingRackParams.values()];pendingRackParams.clear();
  const full=pendingRackStructure;pendingRackStructure=false;
  if(full||router&&changes.some(({channel,slot})=>!router.setInsertParams(channel,slot)))syncRouting();
  else{
   // This overview contains pre-insert PCM and routing gains only.
   // An insert-knob edit cannot invalidate its image.
   followMixerAlignment();
   extendNaturalTailBound();
   scheduleLocalRecovery();
  }
 });
}
function fxMeterSource(channel,i){
 const effect=router?.insertEffect(channel.id,i,channel.fx[i]?.type);
 return effect&&audio&&audio.state==='running'&&(running||sweepVoice||recording?.confirmed)?{audio,effect,testTone:sweepVoice?.strip?.id===channel.id?{frequency:sweepHz,level:sweepDb}:null,masterMeters:channel.fx[i]?.type==='widener'&&analyserL&&analyserR?[analyserL,analyserR]:null}:null;
}
function renderFxRack(){
 if($('fxRack').hidden)return;
 const loaded=[];
 for(const c of [...tracks,...auxes,...buses,mainStrip])c.fx.forEach((f,i)=>{if(INSERTS[f.type])loaded.push([c,f,i])});
 const sampleRate=audio?.sampleRate??48000;
 const key=JSON.stringify([sampleRate,bpm(),$('meter').value,loaded.map(([c,f,i])=>[c.id,c.name,i,f])]);
 if(key===fxRackKey)return;fxRackKey=key;
 renderPremiumFxRack({effectCategoryByType,rack:$('fxRackContent'),loaded,INSERTS,fxParams,sync:syncRackRouting,snapshotFxControls,recordFxControls,draw,toggleInsert,showSlot,channelTag,bpm,sampleRate,fxMeterSource,compareProEQ,tuneKeySources,autoTuneKey,followTuneSongKey,meter:sig,E,control});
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
   if(side<280&&dockHeight<360){delete dock.dataset.laneSafe;return {top,bottom,left,right};}
   dock.dataset.laneSafe='true';
   dock.style.setProperty('--plugin-dock-top',dockTop+'px');
   dock.style.setProperty('--plugin-dock-width',Math.min([...pluginWindows.values()].some(w=>w.root.classList.contains('tune-river-window'))?880:660,right-dockLeft)+'px');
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
 root.style.removeProperty('--plugin-cascade-x');
 root.style.width=Math.min(width,area.right-area.left)+'px';
 const rect=root.getBoundingClientRect();
 root.style.left=limit(x,area.left,Math.max(area.left,area.right-rect.width))+'px';
 root.style.top=limit(y,area.top,Math.max(area.top,area.bottom-rect.height))+'px';
}
function fitPluginFace(w,force=false){
 const body=w.body,face=body.querySelector('.fx-rack-grid');
 const h=body.clientHeight,wid=body.clientWidth;
 if(!face||h<4||wid<4)return;
 if(w.root.classList.contains('tune-river-window')||face.querySelector('[data-fx=multiband]')){face.style.zoom='';face.style.inlineSize='';return;}
 const sig=[h,wid].join(':');
 if(!force&&w.fit?.face===face&&w.fit.sig===sig)return;
 face.style.zoom='1';face.style.inlineSize='100%';
 const height=Math.max(face.scrollHeight,face.offsetHeight);
 const cutoff=face.querySelector('.fx-cutoff-filter-live,.fx-trim-one-knob');
 const contentFit=w.root.matches('#pluginWindows > .uniform-plugin-window:not(.tune-river-window)');
 const spare=cutoff||contentFit?0:window.innerHeight<475&&face.querySelector('[data-fx=dubpitch]')?30:10;
 let scale=Math.min(1,(h-spare)/Math.max(1,height),wid/Math.max(1,face.scrollWidth));
 if(scale<1){
  // Let each face use the full interior width at the chosen fitting scale.
  for(let i=0;i<6;i++){
   face.style.inlineSize=Math.floor(wid/scale)+'px';face.style.zoom=String(scale);
   const used=Math.max(face.getBoundingClientRect().height,face.scrollHeight*scale);
   if(used<=h-spare+2)break;
   scale*=Math.min(.995,(h-spare)/used);
  }
 }
 body.scrollTop=body.scrollLeft=0;
 w.fit={face,sig};
}
// Measure the unchanged standalone cutoff shell. When neither filter is
// open, render the same face in an inert sizing probe, without routing audio.
let standaloneGraphicMeasure=null;
function matchStandaloneCutoffSize(){
 const dock=$('pluginWindows');
 const matching=[...dock.querySelectorAll('.uniform-plugin-window:has(.fx-hardware:is([data-fx=graphicEq],[data-fx=dubcomp]))')];
 const cutoff=dock.querySelector('.uniform-plugin-window:has(.fx-cutoff-filter-live)');
 const keyFor=w=>[innerWidth,innerHeight,document.documentElement.dataset.finish,dock.dataset.laneSafe,dock.style.getPropertyValue('--plugin-dock-height'),w.classList.contains('plugin-window-floated')].join('|');
 const measured=cutoff?.getBoundingClientRect().height;
 if(measured>0)standaloneGraphicMeasure={key:keyFor(cutoff),height:measured};
 const graphic=matching[0];
 if(!graphic)return;
 const key=keyFor(graphic);
 let height=standaloneGraphicMeasure?.key===key?standaloneGraphicMeasure.height:0;
 if(!height){
  const track={id:'cutoff-sizing-probe',name:'Track',fx:[{type:'low',on:true,value:8000}]};
  const probe={...createPluginShell(track,0),t:track,i:0,measureOnly:true};
  probe.root.inert=true;probe.root.setAttribute('aria-hidden','true');
  if(graphic.classList.contains('plugin-window-floated'))probe.root.classList.add('plugin-window-floated');
  probe.root.style.cssText='visibility:hidden;pointer-events:none;';
  const occupied=matching.map(w=>[w,w.style.display]);
  for(const [w] of occupied)w.style.display='none';
  dock.append(probe.root);
  try{
   renderPluginWindow(probe);
   height=probe.root.getBoundingClientRect().height;
  }finally{probe.root.remove();for(const [w,display] of occupied)w.style.display=display;}
  if(height>0)standaloneGraphicMeasure={key,height};
 }
 if(height>0)for(const w of matching)w.style.setProperty('--graphic-cutoff-height',height+'px');
}
function fitPluginWindows(){
 if(!pluginWindows.size)return;
 const area=pluginWorkspace();
 matchStandaloneCutoffSize();
 for(const w of pluginWindows.values()){
  if(w.root.classList.contains('plugin-window-floated')){
   const r=w.root.getBoundingClientRect();placePluginWindow(w.root,r.left,r.top,Number.parseFloat(w.root.dataset.floatWidth)||r.width,area);
  }
  fitPluginFace(w);
 }
 const docked=[...$('pluginWindows').children].filter(el=>!el.classList.contains('plugin-window-floated'));
 for(const el of docked)el.style.removeProperty('--plugin-cascade-x');
 if(docked.length>1){
  const room=Math.min(...docked.map(el=>el.getBoundingClientRect().left-area.left));
  const step=Math.min(34,Math.max(0,Math.floor(room/(docked.length-1))));
  docked.forEach((el,i)=>el.style.setProperty('--plugin-cascade-x',(-i*step)+'px'));
 }
}
function enablePluginDrag(root,head){
 let drag=null;
 const raise=()=>{root.style.zIndex=++pluginWindowDepth;};
 root.addEventListener('pointerdown',raise);
 root.addEventListener('focusin',raise);
 head.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||e.target.closest('button,input,select,a,summary'))return;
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
 const y=e.currentTarget.scrollTop;if(y!==previousPluginScrollTop){previousPluginScrollTop=y;if(pluginWindows.size)fitPluginWindows();}
},{passive:true});
window.addEventListener('resize',fitPluginWindows);
window.visualViewport?.addEventListener('resize',fitPluginWindows);
if(typeof ResizeObserver!=='undefined'){
 const observer=new ResizeObserver(fitPluginWindows);
 for(const el of [document.querySelector('.studio'),document.querySelector('.command-bar')])observer.observe(el);
}


const pluginKey=(t,i)=>String(t.id)+':'+i;
const pluginSlot=(t,i)=>document.querySelector('[data-slot-track="'+t.id+'"][data-slot-kind="insert"][data-slot-index="'+i+'"]');
function closePluginWindow(k,restore=false,closeEvent=null){
 const w=pluginWindows.get(k);if(!w)return;stopBandAuditionIn(w.root);
 if(fly&&w.root.contains(fly.anchor))closeInsertMenu(false);
 w.bodyFitObserver?.disconnect();pluginWindows.delete(k);w.root.remove();
 fitPluginWindows();
 if(restore){
  const front=[...pluginWindows.values()].sort((a,b)=>Number(a.root.style.zIndex||0)-Number(b.root.style.zIndex||0)).at(-1);
  (front?.close||pluginSlot(w.t,w.i)||$('mixerBtn'))?.focus({preventScroll:true});
  if(closeEvent)workspaceFocus.finishPointerCommit(closeEvent);
 }
}
function renderPluginWindow(w){
 const f=w.t.fx[w.i], def=INSERTS[f?.type];
 if(!def){closePluginWindow(w.key);return}
 const sampleRate=audio?.sampleRate??48000, key=JSON.stringify([w.t.name,f,bpm(),$('meter').value,sampleRate]);
 if(w.last===key)return;w.last=key;
 const focused=w.root.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
 w.title.textContent=insertTitle(f,INSERTS);
 w.where.textContent=w.t.name+' · Insert '+(w.i+1);
 w.root.classList.toggle('time-effect-window',['reverb','dubdelay'].includes(f.type));
 const pitchChrome=preparePitchChrome(w,f.type==='dubpitch');
 stopBandAuditionIn(w.body);renderPremiumFxRack({effectCategoryByType,rack:w.body,loaded:[[w.t,f,w.i]],INSERTS,fxParams,sync:syncRackRouting,snapshotFxControls,recordFxControls,draw,toggleInsert,showSlot,channelTag,bpm,sampleRate,fxMeterSource,compareProEQ,tuneKeySources,autoTuneKey,followTuneSongKey,meter:sig,E,control,single:true,actionFooter:w.actionFooter,pitchChrome});
 fitPluginFace(w);
 if(w.measureOnly)return;
 w.bodyFitObserver?.disconnect();
 w.bodyFitObserver??=new ResizeObserver(()=>{
  const panel=w.body.querySelector('.fx-rack-grid');
  if(panel?.getBoundingClientRect().bottom>w.body.getBoundingClientRect().bottom+.5)fitPluginFace(w,true);
 });
 const face=w.body.querySelector('.fx-rack-grid');if(face)w.bodyFitObserver.observe(face);
 if(focused)Array.from(w.root.querySelectorAll('[aria-label]')).find(el=>el.getAttribute('aria-label')===focused)?.focus({preventScroll:true});
}
const collapsedViewerPlugins=new WeakMap();
function createPluginShell(t,i,{embedded=false}={}){
 const root=E('section','plugin-window'+(embedded?' viewer-plugin':' uniform-plugin-window')),head=E('header','plugin-window-head'),title=E('strong'),where=E('span'),body=E('div','plugin-window-body');
 const slot={t,i},def=INSERTS[t.fx[i]?.type],key=()=>pluginKey(slot.t,slot.i);
 const retarget=(track,index)=>{slot.t=track;slot.i=index;title.id='plugin-window-title-'+String(track.id)+'-'+index;root.setAttribute('aria-labelledby',title.id);};
 if(['reverb','dubdelay'].includes(t.fx[i]?.type))root.classList.add('time-effect-window');

 title.textContent=insertTitle(t.fx[i],INSERTS)||'Plug-in';where.textContent=t.name+' · Insert '+(i+1);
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
 const close=control('×','Close plug-in window',e=>embedded?setCollapsed(!body.hidden):closePluginWindow(key(),true,e));
 const change=control('Change','Change effect',()=>openInsertMenu(slot.t,slot.i,change));change.setAttribute('aria-haspopup','dialog');
 tools.append(actionFooter,change,control('Remove','Remove effect',()=>{
  const current=slot.t,index=slot.i;
  if(!editInsert(current,index,f=>initFx(f,'')))return;collapsedViewerPlugins.delete(current.fx[index]);closePluginWindow(key(),!embedded);syncRouting();draw();
  if(embedded)$('viewerStripEffects').querySelector('[data-fit-insert="'+index+'"] button')?.focus({preventScroll:true});else pluginSlot(current,index)?.focus({preventScroll:true});
 }));
 head.append(title,where,close);root.append(head,body,tools);
 if(embedded){head.hidden=true;setCollapsed(false);tools.append(control('Open','Open '+def.title+' at full size',e=>openPluginWindow(slot.t,slot.i,{add:e.shiftKey})));}
 else enablePluginDrag(root,head);
 return {root,head,title,where,body,tools,close,actionFooter,retarget,embedded,extras:[...tools.children].filter(el=>el!==actionFooter)};
}
function preparePitchChrome(w,active){
 w.root.classList.toggle('tune-river-window',active);
 w.tools.replaceChildren(w.actionFooter,...w.extras);
 w.tools.hidden=active;
 w.head.hidden=w.embedded&&!active;
 w.head.classList.toggle('tune-river-top',active);
 w.head.replaceChildren(w.title,w.where,w.close);
 return active?w:null;
}
function openPluginWindow(t,i,{add=false}={}){
 if(!INSERTS[t.fx[i]?.type])return;
 const key=pluginKey(t,i);
 if($('mixerDialog').open)$('mixerDialog').close();
 closeInsertMenu(false);
 let w=pluginWindows.get(key);
 if(!w&&!add&&pluginWindows.size){
  // Reuse the actual front window, including its floating position. Windows
  // explicitly stacked with Shift stay open underneath it.
  w=[...pluginWindows.values()].reduce((front,next)=>Number(next.root.style.zIndex||0)>Number(front.root.style.zIndex||0)?next:front);
  stopBandAuditionIn(w.root);pluginWindows.delete(w.key);
  Object.assign(w,{key,t,i,last:null,fit:null});
  w.retarget(t,i);
  pluginWindows.set(key,w);
 }
 if(!w){w={key,t,i,...createPluginShell(t,i),last:null};pluginWindows.set(key,w);}
 if(!w.root.isConnected)$('pluginWindows').append(w.root);
 w.root.style.zIndex=++pluginWindowDepth;
 renderPluginWindow(w);fitPluginWindows();w.close.focus({preventScroll:true});
}
const insertDropBindings=new WeakMap(),insertDropSkipClick=new WeakMap();
function insertTransfer(from,fi,to,ti,duplicate){
 const f=from?.fx[fi],target=to?.fx[ti];
 if(!editOK()||!INSERTS[f?.type]||!target||from===to&&fi===ti)return false;
 if(target.type||target.unavailable){status('Choose an empty insert slot.');return false;}
 if(running&&f.type==='multiband'){status('Pause playback before moving or copying a latency-bearing Multiband insert.');return false;}
 const saved=[insertSnapshot(to,ti).insert];
 if(!duplicate)saved.push(insertSnapshot(from,fi).insert);
 pushEditHistory({insertTransfer:saved});
 const fromKey=pluginKey(from,fi),toKey=pluginKey(to,ti);
 const windowToMove=duplicate?null:pluginWindows.get(fromKey);
 to.fx[ti]=structuredClone(f);
 if(!duplicate){
  from.fx[fi]={type:'',value:0,on:true};
  if(windowToMove){
   stopBandAuditionIn(windowToMove.root);
   if(fly&&windowToMove.root.contains(fly.anchor))closeInsertMenu(false);
   pluginWindows.delete(fromKey);
   if(pluginWindows.has(toKey))closePluginWindow(toKey);
   Object.assign(windowToMove,{key:toKey,t:to,i:ti,last:null,fit:null});
   windowToMove.retarget(to,ti);
   pluginWindows.set(toKey,windowToMove);
  }
 }
 // Build the destination signal route before rebinding the open controls/taps.
 syncRouting();draw();
 if(windowToMove)fitPluginWindows();
 if($('mixerDialog').open)renderMixer();
 status((duplicate?'Copied ':'Moved ')+insertTitle(f,INSERTS)+' to '+to.name+' · Insert '+(ti+1));return true;
}
function insertDropTarget(node){
 const explicit=node?.closest('[data-insert-drop]');
 if(explicit)return {button:explicit,...insertDropBindings.get(explicit)};
 const label=node?.closest('.muse-ch-head,.track');
 if(!label)return null;
 const row=label.closest('.console-strip,[data-timeline-strip]');
 const button=[...row?.querySelectorAll('[data-insert-drop]')??[]].find(e=>{
  const f=insertDropBindings.get(e);return f&&!f.track.fx[f.index]?.type&&!f.track.fx[f.index]?.unavailable;
 });
 return button?{button,...insertDropBindings.get(button)}:null;
}
const appleContextClick=/^(mac|ipad|iphone|ipod)/i.test(navigator.userAgentData?.platform||navigator.platform||'');
const insertBypassKey=timelineGroupModifier;
const insertBypassHint='Control-click to toggle bypass · Shift-click to open another window · Shift-drag to copy';
function wireInsertSlot(button,track,index){
 button.dataset.insertDrop='';insertDropBindings.set(button,{track,index});
 let drag=null,lastToggle=-Infinity;
 button.addEventListener('click',e=>{if(insertBypassKey(e))lastToggle=performance.now();});
 button.addEventListener('contextmenu',e=>{
  if(!appleContextClick||!insertBypassKey(e)||!editOK()||!INSERTS[track.fx[index]?.type])return;
  e.preventDefault();
  const now=performance.now();
  if(now-lastToggle>180){insertDropSkipClick.set(button,now+350);toggleInsert(track,index);}
 });
 button.addEventListener('pointerdown',e=>{
  if(e.button===0&&e.isPrimary&&insertBypassKey(e)){lastToggle=-Infinity;insertDropSkipClick.delete(button);}
  if(e.button!==0||!e.isPrimary||e.ctrlKey||e.metaKey||!editOK()||!INSERTS[track.fx[index]?.type])return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,copy:e.shiftKey,live:false,target:null};
  button.setPointerCapture?.(e.pointerId);
 });
 button.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  if(!drag.live&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
  if(!drag.live){
   drag.live=true;button.classList.add('insert-drag-source');
   const badge=E('span','insert-drag-preview');
   badge.textContent=insertTitle(track.fx[index],INSERTS)||button.textContent;
   badge.setAttribute('aria-hidden','true');
   (button.closest('dialog[open]')??document.body).append(badge);
   drag.badge=badge;
  }
  const bx=limit(e.clientX+14,4,Math.max(4,innerWidth-174)),by=limit(e.clientY-28,4,Math.max(4,innerHeight-31));
  drag.badge.style.transform='translate3d('+bx+'px,'+by+'px,0)';
  const hit=insertDropTarget(document.elementFromPoint(e.clientX,e.clientY));
  if(drag.target?.button!==hit?.button){
   drag.target?.button.classList.remove('insert-drop-target');
   drag.target=hit;if(hit&&hit.button!==button&&!hit.track.fx[hit.index]?.type&&!hit.track.fx[hit.index]?.unavailable)hit.button.classList.add('insert-drop-target');
  }
  if(e.cancelable)e.preventDefault();
 });
 const end=(e,drop)=>{
  if(drag?.id!==e.pointerId)return;
  const d=drag;drag=null;d.badge?.remove();button.classList.remove('insert-drag-source');d.target?.button.classList.remove('insert-drop-target');
  if(!d.live)return;
  insertDropSkipClick.set(button,performance.now()+390);
  if(drop){
   const hit=insertDropTarget(document.elementFromPoint(e.clientX,e.clientY));
   if(hit&&hit.button!==button)insertTransfer(track,index,hit.track,hit.index,d.copy||e.shiftKey);
  }
 };
 button.addEventListener('pointerup',e=>end(e,true));button.addEventListener('pointercancel',e=>end(e,false));button.addEventListener('lostpointercapture',e=>end(e,false));
}
function activateInsert(t,i,anchor,e){
 if((insertDropSkipClick.get(anchor)??0)>performance.now()&&e?.detail)return;
 if(insertBypassKey(e)&&INSERTS[t.fx[i]?.type]){e.preventDefault();if(editOK())toggleInsert(t,i);return;}
 if(t.fx[i]?.unavailable)return;
 if(INSERTS[t.fx[i]?.type])openPluginWindow(t,i,{add:!!e?.shiftKey});
 else openInsertMenu(t,i,anchor);
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||fly||document.querySelector('dialog[open]'))return;
 const windows=[...$('pluginWindows').children],target=windows.find(w=>w.contains(document.activeElement))||windows.at(-1);
 const w=[...pluginWindows.values()].find(w=>w.root===target);
 if(w){e.preventDefault();closePluginWindow(w.key,true)}
});
const vst3TestPilot=makeVst3TestPilot();
const effectCatalog=[
 {name:'EQ & Filters',accent:'#62def7',essentials:['graphicEq','high','low'],pro:['peq']},
 {name:'Pitch',accent:'#7fa7ff',essentials:['dubpitch'],pro:['dubpitch']},
 {name:'Dynamics',accent:'#ffb36b',essentials:['dubcomp','multiband','gate','limiter'],pro:['dubcomp','gate','limiter','proDeEsser']},
 {name:'Reverb & Delay',accent:'#8ae6cc',essentials:['reverb','dubdelay'],pro:['reverb','dubdelay']},
 {name:'Stereo',accent:'#c9a7ff',essentials:['widener'],pro:['widener']},
 {name:'Utility',accent:'#b9c7d6',essentials:['trim'],pro:['proSaturation']}
];
const effectCategoryByType=new Map(effectCatalog.flatMap(category=>[...category.essentials,...category.pro].map(type=>[type,category])));
effectCategoryByType.set('nodeEq',effectCatalog[0]);
effectCategoryByType.set('comp',effectCatalog[2]);effectCategoryByType.set('delay',effectCatalog[3]);
const proPickerItems=new Map(PRO_SUITE.map(r=>[r[0],r]));

function fxFields(f,write){const def=INSERTS[f.type];if(!def)return[];
 if(!def.params)return[valueField(def.param,f.value,def.min,def.max,def.step,def.unit,v=>{f.value=v;refreshPremiumFx(f);write()})];
 Object.assign(f.params??={},fxParams(f.type,f));
 return def.params.map(q=>valueField(q.param,f.params[q.key],q.min,q.max,q.step,q.unit,v=>{f.params[q.key]=v;if(f.type==='dubpitch'&&['root','scale','noteMask'].includes(q.key))f.followSongKey=false;f.value=f.params[def.params[0].key];refreshPremiumFx(f);write()}));}
function initFx(f,type,edition,kind){delete f.unavailable;delete f.edition;delete f.followSongKey;f.type=type;if(edition==='pro')f.edition='pro';f.on=true;
 const def=INSERTS[type],defaults=factoryFxParams(type,edition);
 // A new return effect should be heard immediately without duplicating dry.
 // Track inserts and the explicit Reset action retain their neutral defaults.
 if(kind==='aux'&&type==='reverb')defaults.mix=100;
 if(kind==='aux'&&type==='dubdelay')Object.assign(defaults,{dryLevel:0,wetLevel:100});
 f.params=def?.params?defaults:undefined;
 f.value=def?.params?defaults[def.params[0].key]:defaults.value??0;
 if(type==='dubpitch'){f.followSongKey=true;applySongKeyToInsert(f);}
}
let fly=null;
function closeInsertMenu(restoreFocus=true){
 if(!fly)return;const {anchor,inViewerStrip}=fly;fly=null;const root=$('insertFlyout');root.hidden=true;root.replaceChildren();
 anchor.setAttribute('aria-expanded','false');
 if(restoreFocus){
  if(anchor.isConnected)anchor.focus();
  else if(inViewerStrip&&viewMode==='channel-strip'&&!document.querySelector('dialog[open]'))focusViewerWorkspace();
 }
}
async function applyFlyout(type,action,edition,commitEvent=null){
 if(!fly)return;const {track,i,anchor,inViewerStrip}=fly, name=track.name, inMixer=!!anchor.closest('#mixerDialog'), f=track.fx[i];
 const requested=action==='bypass'&&!f.on?f.type:type;
 if(audio&&['dubpitch','gate','limiter','proDeEsser','dubcomp','comp','proSaturation','multiband'].includes(requested)){
  const pending=fly;
  try{await prepareStockDynamics(audio,[{fx:[{on:true,type:requested}]}]);}catch(error){status(error.message);return;}
  if(fly!==pending)return;
 }
 if(!editInsert(track,i,slot=>{if(action==='bypass')slot.on=!slot.on;else initFx(slot,type,edition,track.kind);}))return;
 closeInsertMenu(false);syncRouting();draw();if(inMixer)renderMixer();
 if(inViewerStrip){
  // The strip redraw replaces the picker trigger (and Tune may hide its
  // Change button). Give the visible workspace transport focus directly.
  if(viewMode==='channel-strip'&&!viewerDock.hidden&&!document.querySelector('dialog[open]'))focusViewerWorkspace();
 }else if(action==='choose'&&f.type)openPluginWindow(track,i);
 else if(!inMixer)document.querySelector('[data-slot-track="'+track.id+'"][data-slot-kind="insert"][data-slot-index="'+i+'"]')?.focus();
 status(name+' · Insert '+(i+1)+(f.type?' · '+insertTitle(f,INSERTS)+(f.on?'':' bypassed'):' · cleared'));
 // A worklet-backed choice can complete after the click's propagation and
 // deferred focus task. Finish the same pointer claim after the actual
 // menu closes; a newer pointer/Tab/editor invalidates the claim.
 if(commitEvent)workspaceFocus.finishPointerCommit(commitEvent);
}
function positionInsertMenu(){
 if(!fly)return;const root=$('insertFlyout'),anchor=fly.anchor;if(!anchor.isConnected){closeInsertMenu(false);return}
 const r=anchor.getBoundingClientRect(),viewW=document.documentElement.clientWidth,viewH=document.documentElement.clientHeight;
 const panelTop=anchor.closest('dialog[open],#dubViewDock')?7:Math.max(7,document.querySelector('.command-bar').getBoundingClientRect().bottom+5);
 const edge=7,available=Math.max(1,viewH-panelTop-edge);
 // Anchor an insert picker once per opening, not per category. The larger
 // pane can grow or scroll inside that anchor without moving the menu.
 if(!fly.menuOrigin||fly.menuOrigin.viewW!==viewW||fly.menuOrigin.viewH!==viewH){
  root.style.maxHeight=available+'px';
  const w=root.offsetWidth,h=root.offsetHeight;
  const paneSplit=fly.kind!=='route'&&!matchMedia('(max-width:530px)').matches;
  const reserve=paneSplit?Math.min(viewW-2*edge,Math.max(w,305)):w;
  const left=Math.max(edge,Math.min(r.left,viewW-reserve-edge));
  const top=r.bottom+5+h<=viewH-edge?r.bottom+5:Math.max(panelTop,Math.min(r.top-h-5,viewH-h-edge));
  fly.menuOrigin={left,top,anchorX:r.left,anchorY:r.top,viewW,viewH,reserve};
 }
 const o=fly.menuOrigin;
 const left=Math.max(edge,Math.min(o.left+r.left-o.anchorX,viewW-o.reserve-edge));
 const top=Math.max(panelTop,Math.min(o.top+r.top-o.anchorY,viewH-edge-44));
 root.style.left=left+'px';root.style.top=top+'px';
 root.style.maxHeight=Math.max(1,viewH-top-edge)+'px';
}
function renderInsertMenu(){
 const {track,i,category}=fly,root=$('insertFlyout'),f=track.fx[i],cat=effectCatalog[category];
 root.replaceChildren();root.hidden=false;root.dataset.depth=cat?'2':'1';
 const header=E('div','fx-head'),title=E('strong');title.textContent=track.name+' · Insert '+(i+1);header.append(title);header.append(control('×','Close effect menu',()=>closeInsertMenu()));root.append(header);
 if(f.type){const current=E('div','fx-current'),name=E('span');name.textContent=insertTitle(f,INSERTS)+(f.on?'':' · bypassed');current.append(name);
  current.append(control(f.on?'Bypass':'Enable','Toggle selected insert bypass',e=>applyFlyout('', 'bypass',undefined,e)),control('Controls','Open effect controls',()=>{closeInsertMenu(false);openPluginWindow(track,i)}),control('Remove','Remove effect from this insert',e=>applyFlyout('','clear',undefined,e)));root.append(current);}
 const columns=E('div','fx-columns');
 function pane(label,crumb){const el=E('div','fx-pane'),h=E('div','fx-label');h.textContent=label;if(crumb){const back=control('‹ '+crumb,'Back to '+crumb,()=>{fly.category=null;renderInsertMenu()});back.classList.add('fx-back');el.append(back)}el.append(h);columns.append(el);return el;}
 function row(el,label,fn,selected=false,forward=false){const b=control(label,label,fn);b.className='fx-choice';if(selected)b.setAttribute('aria-pressed','true');
 if(forward){const badge=E('span');badge.textContent='›';badge.setAttribute('aria-hidden','true');b.append(badge);}el.append(b);}
 const c=pane('Effect type');
 effectCatalog.forEach((x,n)=>{row(c,x.name,()=>{fly.category=n;renderInsertMenu()},category===n,true);const choice=c.lastElementChild;choice.dataset.effectCategory=x.name;choice.style.setProperty('--slot-led',x.accent);});
 if(cat){
  const e=pane(cat.name,'effect type');
  for(const id of cat.essentials){
   const title=INSERTS[id].title;
   row(e,title,event=>applyFlyout(id,'choose',undefined,event),f.type===id&&!proInsert(f));
  }
  for(const id of cat.pro){
   const [,title,scene]=proPickerItems.get(id);
   row(e,title,event=>applyFlyout(id,'choose','pro',event),f.type===id&&!!proInsert(f));
   e.lastElementChild.dataset.proInsert='';e.lastElementChild.title=scene+' · Mix Stage Pro';
  }
  if(cat.name==='Dynamics'){
   row(e,'Dub VST3 Fixture · Offline Test',()=>{const anchor=fly?.anchor;closeInsertMenu(false);vst3TestPilot.open(anchor)});
   e.lastElementChild.dataset.vst3Test='';e.lastElementChild.title='Native VST3 · fixed synthetic test only; no live insert';
   e.lastElementChild.setAttribute('aria-label','Dub fixture · offline VST3 test');
  }
 }
 root.append(columns);const help=E('div','fx-help');help.textContent='Track inserts · Essentials and Pro';root.append(help);positionInsertMenu();
 const focused=columns.lastElementChild?.querySelector('.fx-choice');focused?.focus({preventScroll:true});
}
function openRoutingMenu(anchor,title,section,choices,value,onChoose){
 if(fly?.anchor===anchor){closeInsertMenu();return;}
 closeInsertMenu(false);fly={anchor,kind:'route'};
 anchor.setAttribute('aria-expanded','true');
 const root=$('insertFlyout');(anchor.closest('dialog[open]')||document.body).append(root);
 root.replaceChildren();root.hidden=false;root.dataset.depth='1';root.setAttribute('aria-label',title);
 const head=E('div','fx-head'),name=E('strong');name.textContent=title;
 head.append(name,control('×','Close routing menu',()=>closeInsertMenu()));root.append(head);
 const columns=E('div','fx-columns'),pane=E('div','fx-pane'),label=E('div','fx-label');label.textContent=section;pane.append(label);
 for(const c of choices){
  const choice=control(c.label,c.label,()=>{
   closeInsertMenu(false);if(anchor.isConnected)anchor.focus({preventScroll:true});
   onChoose(c.id);
   if(!anchor.isConnected&&!document.querySelector('dialog[open]')&&!viewerDock.hidden)focusViewerWorkspace();
  });
  choice.className='fx-choice';choice.type='button';choice.disabled=c.disabled;
  if(c.id===value)choice.setAttribute('aria-pressed','true');
  pane.append(choice);
 }
 columns.append(pane);root.append(columns);positionInsertMenu();
 (pane.querySelector('.fx-choice[aria-pressed=true]:not(:disabled)')??pane.querySelector('.fx-choice:not(:disabled)'))?.focus({preventScroll:true});
}
function openInsertMenu(track,i,anchor){
 if(fly?.anchor===anchor){closeInsertMenu();return}closeInsertMenu(false);
 fly={track,i,anchor,category:null,line:null,inViewerStrip:!!anchor.closest('#dubChannelStrip')};anchor.setAttribute('aria-expanded','true');
 $('insertFlyout').setAttribute('aria-label','Choose an insert effect');
 (anchor.closest('dialog[open]')||document.body).append($('insertFlyout'));renderInsertMenu();
}
document.addEventListener('pointerdown',ev=>{if(fly&&!$('insertFlyout').contains(ev.target)&&!fly.anchor.contains(ev.target))closeInsertMenu(false)},true);
document.addEventListener('keydown',ev=>{
 if(!fly)return;
 if(ev.key==='Escape'){ev.stopImmediatePropagation();ev.preventDefault();closeInsertMenu();return;}
 if(!ev.target?.closest?.('#insertFlyout')||!['ArrowUp','ArrowDown','Home','End'].includes(ev.key))return;
 const buttons=[...ev.target.closest('.fx-pane')?.querySelectorAll('.fx-choice:not(:disabled)')??[]];if(!buttons.length)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 const i=buttons.indexOf(document.activeElement),next=ev.key==='Home'?0:ev.key==='End'?buttons.length-1:(i+(ev.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
 buttons[next]?.focus();
},true);
document.addEventListener('scroll',ev=>{if(fly&&!$('insertFlyout').contains(ev.target))positionInsertMenu()},true);
window.addEventListener('resize',positionInsertMenu);
$('mixerDialog').addEventListener('close',()=>{if(fly?.anchor.closest('#mixerDialog'))closeInsertMenu(false)});
let activeCommand=null;
function closeCommands(restore=false){
 if(!activeCommand)return;const {panel,button}=activeCommand;activeCommand=null;
 panel.hidden=true;button.setAttribute('aria-expanded','false');if(restore){if(!viewerDock.hidden)focusViewerWorkspace();else $('play').focus({preventScroll:true});}
}
function positionCommands(){
 if(!activeCommand)return;const {panel,button}=activeCommand, width=panel.offsetWidth;
 const r=button.getBoundingClientRect(),vw=document.documentElement.clientWidth;
 panel.style.left=(Math.max(6,Math.min(r.left,vw-width-6))-r.left)+'px';
}
function openCommand(button,focusFirst=false){
 if(activeCommand?.button===button){closeCommands(true);return;}
 closeCommands();const panel=$(button.getAttribute('aria-controls'));activeCommand={button,panel};panel.hidden=false;
 button.setAttribute('aria-expanded','true');positionCommands();
 if(focusFirst)panel.querySelector('button:not(:disabled),select')?.focus();
}
for(const trigger of document.querySelectorAll('.command-bar .menu-trigger[aria-controls]')){
 trigger.onclick=()=>openCommand(trigger,true);
 trigger.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openCommand(trigger,true)}};
 const panel=$(trigger.getAttribute('aria-controls'));
 if(!panel)continue;
 const focusTimelineTransport=()=>{closeCommands(true);};
 panel.onclick=e=>{
  const b=e.target.closest('button');if(!b||b.closest('.zoomdeck,#clipGainControl'))return;
  if(document.querySelector('dialog[open]')||fly){closeCommands();return;}
  if(panel.contains(document.activeElement)||document.activeElement===trigger||document.activeElement===document.body)focusTimelineTransport();
  else closeCommands();
 };
 panel.onkeydown=e=>{
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp'||e.target instanceof HTMLSelectElement)return;
  const elements=[...panel.querySelectorAll('button:not(:disabled),select')],index=elements.indexOf(document.activeElement);
  if(!elements.length)return;e.preventDefault();elements[(index+(e.key==='ArrowDown'?1:-1)+elements.length)%elements.length].focus();
 };
}
$('shortcutHelpOpen').onclick=()=>{closeCommands(false);$('shortcutHelp').showModal();};
$('shortcutHelp').addEventListener('close',()=>document.querySelector('[aria-controls="commands-help"]')?.focus({preventScroll:true}));
$('aboutMixStageOpen').onclick=()=>{closeCommands(false);$('aboutMixStage').showModal();};
$('aboutMixStage').addEventListener('close',()=>document.querySelector('[aria-controls="commands-help"]')?.focus({preventScroll:true}));
document.addEventListener('pointerdown',e=>{if(activeCommand&&!activeCommand.panel.contains(e.target)&&!activeCommand.button.contains(e.target))closeCommands()},true);
document.addEventListener('keydown',e=>{if(activeCommand&&e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();closeCommands(true)}},true);
window.addEventListener('resize',positionCommands);
const dubFullscreen=$('dubFullscreen'),dubStandalone=window.matchMedia('(display-mode: standalone)');
function paintFullscreenChoice(){
 const installed=dubStandalone.matches||navigator.standalone===true;
 const active=!!document.fullscreenElement;
 dubFullscreen.hidden=installed&&!active;
 dubFullscreen.textContent=active?'Exit Full Screen':'Full Screen';
}
function fullscreenHelp(){
 status('For full screen on iPhone, tap Safari Share → Add to Home Screen, then open Dub from there.');
}
dubFullscreen.onclick=async()=>{
 try{
  if(document.fullscreenElement){await document.exitFullscreen();return;}
  if(!document.fullscreenEnabled||!document.documentElement.requestFullscreen){fullscreenHelp();return;}
  await document.documentElement.requestFullscreen();
 }catch{fullscreenHelp();}
};
document.addEventListener('fullscreenchange',()=>{
 paintFullscreenChoice();
 if(!viewerDock.hidden&&viewMode==='mixer-console'&&!document.querySelector('dialog[open]')
   &&!document.activeElement?.closest?.('textarea,[contenteditable=true],input:not([type=range])'))focusViewerWorkspace();
});
dubStandalone.addEventListener?.('change',paintFullscreenChoice);
paintFullscreenChoice();
let focusedSlot=null;
function showSlot(t,key,i){
 if(key==='insert'&&t.fx[i]?.unavailable)return;
 if(key==='insert'&&INSERTS[t.fx[i]?.type]){openPluginWindow(t,i);return}
 const d=$('slotDialog'), box=$('slotDetails');focusedSlot=[t.id,key,i];box.replaceChildren();
 $('slotTitle').textContent=t.name+' · '+(key==='insert'?'Insert ':'Send ')+(i+1);
 const update=()=>{syncRouting();draw();if(key==='send')scheduleLocalRecovery();showSlot(t,key,i)};
 if(key==='insert'){
  const f=t.fx[i];box.append(selectField('Effect',f.type,[['','Empty'],...Object.entries(INSERTS).filter(([k])=>!['comp','delay','nodeEq'].includes(k)||f.type===k).map(([k,v])=>[k,k==='peq'?proPickerItems.get(k)[1]:v.title])],v=>{if(editInsert(t,i,slot=>initFx(slot,v,v==='peq'?'pro':undefined,t.kind)))update()}));
  const def=INSERTS[f.type];if(def){box.append(...fxFields(f,syncRouting));
  const b=control(f.on?'Bypass':'Enable','Toggle insert bypass',()=>{if(editInsert(t,i,slot=>{slot.on=!slot.on;}))update()});b.setAttribute('aria-pressed',!f.on);box.append(b)}
 }else{
  const f=t.sends[i],row=E('div','send-destination-actions');
  row.append(sendDestination(t,f,'Aux destination',()=>{update();box.querySelector('.route-picker-trigger')?.focus({preventScroll:true});}));
  const next=nextEmptySend(t,i),plus=control('+','Add another send',()=>{
   if(next>=0){showSlot(t,'send',next);box.querySelector('.route-picker-trigger')?.focus();}
  });
  plus.disabled=next<0;row.append(plus);box.append(row);
  if(f.target)box.append(valueField('Send level',f.db,-60,0,.5,'dB',v=>{f.db=v;syncRouting();renderMixerConsole();scheduleLocalRecovery()}));
 }
 if(!d.open)d.showModal();
}
$('slotDialog').onclose=()=>{if(focusedSlot){const [t,k,i]=focusedSlot;const slot=viewerDock.hidden||viewMode!=='mixer-console'?null:consoleControls.get(t)?.sendButtons?.[i]?.trigger;(slot??document.querySelector('[data-slot-track="'+t+'"][data-slot-kind="'+k+'"][data-slot-index="'+i+'"]'))?.focus({preventScroll:true})}};
function openMixer(id,panel='sends'){mixSelected=id;mixPanel=panel;renderMixer();const dialog=$('mixerDialog');if(!dialog.open)dialog.showModal();dialog.scrollTop=0;}
$('mixerBtn').onclick=()=>openMixer(stripOverride?.id??active,'sends');
$('addAux').onclick=()=>nameAuxReturn(d=>{mixSelected=d.id;syncRouting();draw();renderMixer()});
$('addBus').onclick=()=>{if(buses.length>=SLOT_COUNT)return;const i=buses.length+1,d=stripData('bus-'+i,'Master '+i,'bus');buses.push(d);mixSelected=d.id;syncRouting();renderMixer()};

$('rulerMode').value=rulerMode;
$('timeFormat').value=timelineClockFormat;
function reflectTimelineClock(){
 const fps=CLOCK_FORMATS[timelineClockFormat];
 const mode=fps?fps+' FPS':timelineClockFormat==='seconds'?'SEC':'MIN:SEC';
 $('clockFormatReadout').textContent=mode;
 $('clock').title=fps?'Hours : minutes : seconds : frames · '+fps+' fps (non-drop)':timelineClockFormat==='seconds'?'Elapsed time in seconds':'Elapsed time in minutes and seconds';
}
reflectTimelineClock();
function applyTimelineClock(){
 const format=validClockFormat($('timeFormat').value);
 if(format===timelineClockFormat)return;
 timelineClockFormat=format;
 try{localStorage.setItem('mix-stage-time-format',timelineClockFormat);}catch{}
 reflectTimelineClock();if(rulerMode==='time')relayoutTimelineZoom();paintTransport();
 if(!running)status('Time format: '+$('clockFormatReadout').textContent);
}
$('timeFormat').addEventListener('input',applyTimelineClock);
$('timeFormat').addEventListener('change',applyTimelineClock);
$('rulerMode').onchange=()=>{rulerMode=$('rulerMode').value==='time'?'time':'bars';try{localStorage.setItem('mix-stage-ruler',rulerMode)}catch{}draw()};
$('snap').title='Snap the edit cursor, timeline playback seeks, and clip edits to the nearest beat';
function applyDubFinish(value){
 const v=value==='pearl'?'pearl':'glass';
 document.documentElement.dataset.finish=v;
 viewerApi()?.setTheme?.(v);
 $('finish').value=v;
 try{localStorage.setItem('mix-stage-finish',v)}catch{}
 applyMasterPaletteForFinish();draw();
}
$('finish').value=document.documentElement.dataset.finish==='pearl'?'pearl':'glass';
$('finish').onchange=()=>applyDubFinish($('finish').value);
$('addMarker').onclick=addSessionMarker;$('split').onclick=()=>splitClip();$('copy').onclick=()=>copyClip(false);$('cut').onclick=()=>copyClip(true);$('paste').onclick=pasteClip;$('del').onclick=deleteClip;$('undo').onclick=()=>stepHistory(true);$('redo').onclick=()=>stepHistory(false);
$('zoomOut').onclick=()=>zoomBy(-1);$('zoomIn').onclick=()=>zoomBy(1);$('zoomFit').onclick=()=>{
 stopTouchCoast();timelineOpenEnd=0;fitView=true;draw();
 const scroll=$('scroll');scroll.scrollLeft=0;
 requestAnimationFrame(()=>{if(fitView){scroll.scrollLeft=0;paintTransport();}});
};
const boxScroll=$('scroll');
let coastFrame=0;
function stopTouchCoast(){cancelAnimationFrame(coastFrame);coastFrame=0;}
function panEventTime(e){
 const now=performance.now(),t=e.timeStamp;
 return Number.isFinite(t)&&Math.abs(t-now)<60000?t:now;
}
function beginTouchPan(e){
 if(!isDirectTimelinePointer(e))return null;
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
function timelinePanTo(sc,x,y){
 if(x>sc.scrollLeft)growTimelineNearEdge(sc,x);
 if(Math.abs(x-sc.scrollLeft)>1)releaseShiftEdit();
 sc.scrollLeft=limit(x,0,Math.max(0,sc.scrollWidth-sc.clientWidth));
 sc.scrollTop=limit(y,0,Math.max(0,sc.scrollHeight-sc.clientHeight));
}
const FINGER_MARQUEE_HOLD_MS=175;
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
boxScroll.addEventListener('click',e=>{
 if(e.detail>0&&(timelineTouchPair||performance.now()<suppressTimelineTapUntil)){
  e.preventDefault();e.stopImmediatePropagation();
 }
},true);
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
let trimHover=null;
function clearTrimHover(){
 if(!trimHover)return;
 delete trimHover.clip.dataset.trimHover;
 trimHover.clip.closest('.lane')?.removeAttribute('data-trim-near');
 trimHover=null;
}
boxScroll.addEventListener('pointerleave',clearTrimHover);
boxScroll.addEventListener('pointerdown',clearTrimHover,true);
boxScroll.addEventListener('pointermove',e=>{
 if(e.buttons||e.pointerType!=='mouse'||!editOK()||e.shiftKey||timelineGroupModifier(e)||timelineTouchPair){clearTrimHover();return;}
 const hit=document.elementFromPoint(e.clientX,e.clientY),lane=hit?.closest('.lane[data-track]');
 const bound=lane?.previousElementSibling?.getBoundingClientRect().right;
 const target=lane&&e.clientX>=(bound??0)?timelineTrimTarget(lane,hit,e):null;
 if(target?.clip===trimHover?.clip&&target?.side===trimHover?.side)return;
 clearTrimHover();
 if(target){
  trimHover=target;target.clip.dataset.trimHover=target.side;
  lane.setAttribute('data-trim-near','');
 }
});
let recordPan=null;
function endRecordPan(){
 const p=recordPan;if(!p)return;recordPan=null;
 if(boxScroll.hasPointerCapture(p.id))boxScroll.releasePointerCapture(p.id);
}
boxScroll.addEventListener('pointerdown',e=>{
 if(!(recording||recStarting)||e.button!==0||!e.isPrimary||timelineTouchPair||pageZoomed())return;
 const hit=document.elementFromPoint(e.clientX,e.clientY);
 if(!hit?.closest('.lane[data-track],.aux-track-row > .aux-return-lane,.master-track-row > .masterLane,#ticks')||hit.closest('button,input,select,textarea'))return;
 const bounds=boxScroll.getBoundingClientRect();if(e.clientX<bounds.left+trackWidth())return;
 recordPan={id:e.pointerId,x:e.clientX,y:e.clientY,left:boxScroll.scrollLeft,top:boxScroll.scrollTop,pan:beginTouchPan(e)};
 e.preventDefault();e.stopImmediatePropagation();boxScroll.setPointerCapture(e.pointerId);
},true);
boxScroll.addEventListener('pointermove',e=>{
 const p=recordPan;if(!p||p.id!==e.pointerId||timelineTouchPair)return;
 if(!(recording||recStarting)){endRecordPan();return;}
 timelinePanTo(boxScroll,p.left+p.x-e.clientX,p.top+p.y-e.clientY);sampleTouchPan(p.pan,e);
 suppressTimelineTapUntil=performance.now()+350;e.preventDefault();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])boxScroll.addEventListener(event,e=>{
 if(recordPan?.id===e.pointerId){if(event==='pointerup')coastTouchPan(recordPan.pan,e);endRecordPan();}
});
boxScroll.addEventListener('pointerdown',e=>{
 const hit=document.elementFromPoint(e.clientX,e.clientY),lane=hit?.closest('.lane[data-track],.aux-track-row > .aux-return-lane,.master-track-row > .masterLane');
 if(!editOK()||e.button!==0||!e.isPrimary||timelineTouchPair||!lane)return;
 const pane=boxScroll.getBoundingClientRect();
 const header=lane.previousElementSibling;
 const edge=header?.classList.contains('track')?header.getBoundingClientRect().right:pane.left+trackWidth();
 if(e.clientX<edge||e.clientX>=pane.left+boxScroll.clientWidth){
  if(e.target.closest('.lane')){e.preventDefault();e.stopPropagation();}return;
 }
 const readOnly=!lane.matches('.lane[data-track]');
 const trim=!readOnly&&!e.shiftKey&&!trackSelectionModifier(e)&&timelineTrimTarget(lane,hit,e);
 if(trim){
  const selectedEdge=isSelected(Number(trim.clip.dataset.clipId))&&groupSelection.size>0&&!e.altKey;
  const handle=!selectedEdge&&trim.clip.querySelector('.clip-trim-edge.'+trim.side);
  if(handle?.onpointerdown){handle.onpointerdown(e);return;}
 }
 const actualClip=hit.closest('.clip');
 if(actualClip){
  if(isDirectTimelinePointer(e)&&e.target.closest('.clip')!==actualClip){
   // iPad hit slop can hand a fresh touch to a neighboring control after
   // momentum stops. Use the clip at the actual finger coordinates.
   e.stopPropagation();actualClip.onpointerdown?.(e);
  }
  return;
 }
 if(trackSelectionModifier(e)){
  const id=lane.closest('.row')?.dataset.timelineStrip;
  const track=readOnly?(id==='main'?mainStrip:auxes.find(a=>a.id===id)):tracks.find(t=>String(t.id)===lane.dataset.track);
  if(track){e.preventDefault();e.stopPropagation();toggleTimelineTrack(track);return;}
 }
 const bounds={left:edge,right:pane.left+boxScroll.clientWidth,top:Math.max(pane.top,boxScroll.querySelector('.ruler').getBoundingClientRect().bottom),bottom:pane.top+boxScroll.clientHeight};
 if(e.clientX<bounds.left||e.clientY<bounds.top)return;
 marquee={id:e.pointerId,x:e.clientX,y:e.clientY,bounds,box:null,add:e.shiftKey,lane,
  readOnly,gesture:e.altKey?'pan':readOnly?'return-tap':e.pointerType==='touch'&&!e.shiftKey?'pending':'select',
  started:performance.now(),pan:beginTouchPan(e),scrollLeft:Math.max(0,boxScroll.scrollLeft),scrollTop:Math.max(0,boxScroll.scrollTop)};
 // A quick finger swipe navigates; holding before drawing makes a
 // selection. Mouse/Pencil draw a box without waiting.
 e.preventDefault();e.stopPropagation();boxScroll.setPointerCapture(e.pointerId);
},true);
boxScroll.addEventListener('pointermove',e=>{
 const v=marquee;if(!v||v.id!==e.pointerId||timelineTouchPair)return;
 const dx=e.clientX-v.x,dy=e.clientY-v.y,distance=Math.hypot(dx,dy);
 if(v.gesture==='return-tap'&&distance>=4)v.gesture='pan';
 if(v.gesture==='pending'&&distance>=4)v.gesture=performance.now()-v.started<FINGER_MARQUEE_HOLD_MS?'pan':'select';
 if(v.gesture==='pan'&&(v.panning||distance>=4)){
  v.panning=true;suppressTimelineTapUntil=performance.now()+350;
  timelinePanTo(boxScroll,v.scrollLeft-dx,v.scrollTop-dy);
  sampleTouchPan(v.pan,e);e.preventDefault();return;
 }
 if(v.gesture!=='select')return;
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
  if(type==='pointerup'&&v.panning&&!timelineTouchPair){suppressTimelineTapUntil=performance.now()+350;coastTouchPan(v.pan,e);}
  if(type==='pointerup'&&!v.panning&&!timelineTouchPair&&v.gesture!=='pan'){
   const at=(v.x-v.lane.getBoundingClientRect().left)/px();
   if(v.readOnly)selectReturnLaneTime(v.lane,at,v.add);
   else selectLaneTime(Number(v.lane.dataset.track),at,v.add);
   suppressTimelineTapUntil=performance.now()+280;
  }
  return;
 }
 e.preventDefault();
 const ids=new Set(v.add?selectedClips().map(h=>clipId(h.c)):[]);
 for(const el of $('tracks').querySelectorAll('[data-clip-id]')){
  const a=el.getBoundingClientRect();if(a.left<r.right&&a.right>r.left&&a.top<r.bottom&&a.bottom>r.top)ids.add(Number(el.dataset.clipId));
 }
 timelineTrackSelection=null;suppressTimelineTapUntil=performance.now()+350;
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
  const scale=p.zoom/p.barSeconds,max=Math.max(0,p.header+timelineWidth(scale)-p.width);
  if(p.directLayout){
   // Empty timelines are cheap to lay out directly. Avoid giving Safari
   // nested inverse transforms for the grid and text during the gesture.
   p.layoutScale=scale;relayoutTimelineZoom(true);
   boxScroll.scrollLeft=limit(p.pivot*scale-p.relative(x),0,max);
   paintTransport();
   boxScroll.scrollTop=limit(top,0,Math.max(0,boxScroll.scrollHeight-boxScroll.clientHeight));
   return;
  }
  setPinchLanes(p,top);
  const ratio=scale/p.scale;
  // A fixed pixel preview still covers the entire viewport at low zoom.
  const backgroundWidth=Math.ceil(timelineWidth(scale)/ratio);
  boxScroll.style.setProperty('--timeline-pinch-content-width',backgroundWidth+'px');
  let labelEnd=-Infinity;
  for(const mark of $('ticks').querySelectorAll('.mark')){
   const x=parseFloat(mark.style.left)*ratio;
   const overlaps=x<labelEnd;
   mark.classList.toggle('pinch-label-hidden',overlaps);
   if(!overlaps)labelEnd=x+mark.textContent.length*8+7;
  }
  boxScroll.style.setProperty('--timeline-pinch-scale',ratio);
  boxScroll.style.setProperty('--timeline-pinch-inverse',1/ratio);
  boxScroll.style.setProperty('--timeline-grid-rule',Math.min(px()*gridSpec().minor/2,1/ratio)+'px');
  if(!boxScroll.hasAttribute('data-timeline-pinch'))boxScroll.setAttribute('data-timeline-pinch','');
  boxScroll.scrollLeft=limit(p.pivot*scale-p.relative(x),0,max);queueWaves();
 }else timelinePanTo(boxScroll,p.left+p.x-x,top);
 boxScroll.scrollTop=limit(top,0,Math.max(0,boxScroll.scrollHeight-boxScroll.clientHeight));
}
boxScroll.addEventListener('touchstart',e=>{
 const pair=pairPoints(e);if(pair.length<2)return;
 if(!pair.some(t=>t.target.closest?.('.lane,.master-track-row > .masterLane,#ticks')))return;
 suppressTimelineTapUntil=performance.now()+400;
 stopTouchCoast();trackHeaderDrag?.cancel();cancelTouchClipDrag?.();endRecordPan();
 if(marquee){const previous=marquee;marquee=null;previous.box?.remove();try{if(boxScroll.hasPointerCapture(previous.id))boxScroll.releasePointerCapture(previous.id);}catch{}}
 if(pageZoomed())return;
 if(e.cancelable)e.preventDefault();
 const x=(pair[0].clientX+pair[1].clientX)/2,y=(pair[0].clientY+pair[1].clientY)/2,left=boxScroll.scrollLeft,gap=Math.max(20,pairGap(pair)),scale=px();
 const box=boxScroll.getBoundingClientRect(),header=trackWidth(),relative=clientX=>Math.max(0,clientX-box.left-header);
 const lanes=[...boxScroll.querySelectorAll('.lane[data-track]')],rowHeight=lanes[0]?.getBoundingClientRect().height||88;
 timelineTouchPair={ids:pair.map(t=>t.identifier),x,y,left,top:boxScroll.scrollTop,gap,scale,relative,header,rowHeight,lanes,
  first:scale*bar(),barSeconds:bar(),width:boxScroll.clientWidth,height:boxScroll.clientHeight,
  pivot:(left+relative(x))/scale,zoom:null,finalX:x,frame:0,pending:null,directLayout:!waveItems.length&&!gridPreview&&!mapped(),pan:{samples:[{x,y,t:panEventTime(e)}]}};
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
 boxScroll.removeAttribute('data-timeline-pinch');boxScroll.style.removeProperty('--timeline-pinch-content-width');boxScroll.style.removeProperty('--timeline-pinch-scale');boxScroll.style.removeProperty('--timeline-pinch-inverse');boxScroll.style.removeProperty('--timeline-grid-rule');
 if(p.zoom!==null){
  if(kind==='touchend'){fitView=false;$('zoom').value=p.zoom.toFixed(3);relayoutTimelineZoom();boxScroll.scrollLeft=Math.max(0,p.pivot*px()-p.relative(p.finalX));boxScroll.scrollTop=scrollY;paint();}
  else{if(p.directLayout)relayoutTimelineZoom(true);boxScroll.scrollLeft=p.left;invalidateFullWaves();paint();}
 }else if(kind==='touchend')coastTouchPan(p.pan,e);
 queueMasterOverview();
},{capture:true,passive:false});
for(const button of railTools)button.onclick=()=>$(button.dataset.tool).click();
// Menu hints describe existing bindings only; they never register shortcuts.
function labelCommandShortcuts(){
 const platform=(navigator.userAgentData?.platform||navigator.platform||'')+' '+navigator.userAgent;
 const apple=/Mac|iPad|iPhone|iPod/i.test(platform)&&!/Android/i.test(platform);
 const editMod=apple?'Meta':'Control';
 const menus={projectSave:editMod+'+S',projectSaveAs:editMod+'+Shift+S',importBtn:editMod+'+I',
  cut:editMod+'+X',copy:editMod+'+C',paste:editMod+'+V',
  del:'Delete',undo:editMod+'+Z',redo:apple?'Meta+Shift+Z':'Control+Y'};
 const appleKeys={Control:'⌃',Shift:'⇧',Meta:'⌘',Delete:'⌦'};
 const otherKeys={Control:'Ctrl',Shift:'Shift'};
 for(const [id,binding] of Object.entries(menus)){
  const button=$(id);if(!button)continue;
  if(!binding){button.removeAttribute('aria-keyshortcuts');button.title='Import audio or MIDI';continue;}
  button.setAttribute('aria-keyshortcuts',binding);
  const hint=E('kbd','command-keyhint');
  hint.textContent=binding.split('+').map(key=>(apple?appleKeys:otherKeys)[key]??key).join(apple?'':'+');
  hint.setAttribute('aria-hidden','true');
  button.classList.add('has-command-keyhint');button.append(hint);
 }
}
labelCommandShortcuts();
const protectedTransportInput='input:not([type=range],#import),select,textarea,[contenteditable]:not([contenteditable="false"]),[role=combobox],#metroSound,[data-desk-color-popover]';
// Leave typing and text-edit keys to the focused field (including iframe fields).
const shortcutTextField='textarea,input:not([type=range],[type=button],[type=checkbox],[type=radio],[type=submit],[type=reset],#import),[role=textbox],[role=searchbox],[role=spinbutton]';
function typingInShortcutField(e){
 const target=e.composedPath?.()[0]??e.target;
 return target?.isContentEditable||!!target?.closest?.(shortcutTextField);
}
// A bare Shift tap finds offscreen playback or toggles a visible playhead lock. Any other key or
// pointer action while Shift is held makes this a regular modifier chord.
let revealShift=null;
const shiftRevealAllowed=e=>!e.defaultPrevented&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&
 !activeCommand&&!fly&&viewerDock.hidden&&!document.querySelector('dialog[open]')&&
 // An open floating plug-in doesn't hide the timeline. Bare Shift still
 // works after opening it or turning a dial; actual Shift chords are canceled.
 !e.target?.closest?.(protectedTransportInput);
document.addEventListener('keydown',e=>{
 if(e.key==='Shift'&&!e.repeat&&revealShift===null&&shiftRevealAllowed(e))revealShift=e.code||'Shift';
 else if(e.key!=='Shift'||(!e.repeat&&revealShift!==null))revealShift=null;
},true);
document.addEventListener('keyup',e=>{
 if(e.key!=='Shift')return;
 const fire=revealShift===(e.code||'Shift');revealShift=null;
 if(!fire||!shiftRevealAllowed(e))return;
 shiftFollowEdit();
},true);
function shiftFollowEdit(){
 if(shiftEditAnchor!==null){
  releaseShiftEdit();
  stopTouchCoast();
  scheduleLocalRecovery();
  status('Edit cursor unlocked · playback unchanged');
  return;
 }
 const target=limit(!running&&timelineEnded?sessionTail():audiblePosition(),0,end());
 const sc=$('scroll'),visible=Math.max(0,sc.clientWidth-trackWidth()),x=target*px(),left=sc.scrollLeft;
 if(visible<=0)return;
 const inView=x>=left-.25&&x<left+visible;
 stopTouchCoast();
 if(!inView)sc.scrollLeft=limit(x-visible*.5,0,Math.max(0,sc.scrollWidth-sc.clientWidth));
 shiftEditAnchor=limit(x-sc.scrollLeft,0,visible-1);
 // Shift aligns exactly, even with Snap enabled, and never seeks playback.
 editCursor=target;paintEditCursor();scheduleLocalRecovery();
 status('Edit cursor locked to playhead · tap Shift to unlock');
}
for(const ev of ['pointerdown','wheel','blur'])window.addEventListener(ev,()=>{revealShift=null;},true);

// Delegated; includes dynamically rebuilt plugin and channel controls.
workspaceFocus.install(document);
const beatTapPanel=$('beatTapPanel');
let beatTaps=[],beatTapClock=null,beatTapUnit=null,beatTapResult=null,beatTapFlash=0;
function paintBeatTapPreview(){
 const root=$('tracks'),r=beatTapResult;
 const on=!beatTapPanel.hidden&&r?.canUse===true;
 root.classList.toggle('has-beat-tap-preview',on);
 if(!on)return;
 const step=60/r.candidate*4/sig()[1],old=beatAt(0);
 const start=r.phaseSafe?old+wrappedTap(r.beats.phase-old,step):old;
 root.style.setProperty('--tap-grid-step',Math.max(2,step*transportScale)+'px');
 root.style.setProperty('--tap-grid-start',start*transportScale+'px');
}
function renderBeatTap(){
 const unit=sig()[1],beats=analyzeBeatTaps(beatTaps),candidate=beats.pulseBpm===null?null:beats.pulseBpm*4/unit;
 const canUse=candidate!==null&&candidate>=30&&candidate<=320&&beats.confidence==='stable'&&unit===beatTapUnit&&editOK();
 const compare=beatTaps.filter(t=>Number.isFinite(t.at)),phaseMs=compare.length>=4?1000*medianTap(compare.map(t=>Math.abs(t.at-beatAt(Math.round(indexAt(t.at)))))):null;
 const diff=candidate===null?null:Math.abs(candidate-bpm()),phaseSafe=beats.phase!==null&&beats.phaseError<.061;
 beatTapResult={candidate,canUse,beats,phaseSafe};
 $('beatTapBpm').textContent=candidate===null?'—':candidate.toFixed(1);
 $('beatTapDub').textContent=bpm().toFixed(1);
 $('beatTapCount').textContent=beatTaps.length+' '+(beatTaps.length===1?'tap':'taps');
 $('beatTapComparison').textContent=diff===null?'Tap steadily at least five times.':
  !canUse?'Keep tapping evenly. Dub is still checking the tempo.':
  (diff<=bpm()*.03?'Tempo agrees with Dub. ':'Tempo differs by '+diff.toFixed(1)+' BPM. ')+(phaseMs===null?'Play the session and tap to check alignment.':'Median grid offset: '+Math.round(phaseMs)+' ms.');
 $('beatTapTempo').disabled=!canUse;$('beatTapAlign').disabled=!canUse||!phaseSafe;
 $('beatTapAlignment').textContent=phaseSafe?'Cyan previews tapped beats. Align checks repeating accents; Shift-tap can mark a downbeat.':'Tap while audio plays to enable grid alignment.';paintBeatTapPreview();
 $('beatTapMeter').textContent='Dub meter '+$('meter').value+' · tap each grid beat';
}
function resetBeatTap(){beatTaps=[];beatTapClock=null;beatTapUnit=sig()[1];renderBeatTap();}
function tapDubBeat(e){
 if(beatTapPanel.hidden||e?.repeat)return;
 const ms=e?panEventTime(e):performance.now(),playing=running&&audio?.state==='running',clock=playing?origin:null;
 const last=beatTaps.at(-1);
 if(last&&(ms-last.ms>2600||clock!==beatTapClock||beatTapUnit!==sig()[1])){beatTaps=[];beatTapClock=null;}
 if(beatTaps.length&&ms-beatTaps.at(-1).ms<MIN_TAP_INTERVAL_MS)return;
 beatTapClock=clock;beatTapUnit=sig()[1];
 beatTaps.push({ms,at:playing?audiblePosition(ms):null,downbeat:!!e?.shiftKey});if(beatTaps.length>48)beatTaps.shift();
 $('beatTapPad').classList.add('tapped');clearTimeout(beatTapFlash);
 beatTapFlash=setTimeout(()=>$('beatTapPad').classList.remove('tapped'),105);
 renderBeatTap();
}
function hideBeatTap(){
 beatTapPanel.hidden=true;paintBeatTapPreview();$('beatTapOpen').setAttribute('aria-expanded','false');$('play').focus({preventScroll:true});
}
$('beatTapOpen').onclick=()=>{
 closeCommands(false);beatTapPanel.hidden=false;$('beatTapOpen').setAttribute('aria-expanded','true');resetBeatTap();$('beatTapPad').focus({preventScroll:true});
};
$('beatTapClose').onclick=hideBeatTap;
$('beatTapReset').onclick=resetBeatTap;
$('beatTapPad').onpointerdown=e=>{if(e.button===0&&e.isPrimary){e.preventDefault();tapDubBeat(e);}};
$('beatTapPad').onclick=e=>{if(!e.detail)tapDubBeat(e);};
function applyBeatTap(align){
 renderBeatTap();
 const r=beatTapResult;if(!r.canUse||align&&!r.phaseSafe)return;
 const newBpm=Math.round(r.candidate*100)/100,unit=sig()[1],step=60/newBpm*4/unit,oldOrigin=beatAt(0);
 const anchor=align?null:captureTempoAnchor(committedTimelineBpm);
 let barEvidence=null;
 if(align){
  const group=sig()[0],marks=beatTaps.filter(t=>t.downbeat&&Number.isFinite(t.at)).map(t=>t.at);
  const markedAt=marks.length&&marks.every(t=>Math.abs(wrappedTap(t-marks[0],group*step))<step*.18)?marks[0]:null;
  const source=instrumentalTrack()?.clips?.filter(c=>!c.midi&&typeof c.buffer?.getChannelData==='function')??[];
  const clips=source.map(c=>({buffer:c.buffer,at:c.at,from:sourceTime(c),length:clipTime(c)}));
  // A user-pinned bar origin is stronger evidence than musical accent
  // heuristics. An explicit Shift-tap can intentionally choose a new phase.
  const correction=fitTapAudioPhase(clips,r.beats.phase,step,beatTaps.map(t=>t.at));
  const phase=r.beats.phase+(correction??0);
  const audioAccentAt=markedAt===null&&!marks.length&&!gridPinned?tapEvidence(clips,phase,step,group):null;
  barEvidence=markedAt!==null?'marked downbeat':audioAccentAt!==null?'repeated accent (inferred)':gridPinned?'pinned bar phase retained':'bar accent unconfirmed';
  gridOrigin=alignTappedOrigin({phase,period:step,oldOrigin,group,markedAt,audioAccentAt});
  gridPinAt=gridOrigin;originEdit++;gridPinned=true;
 }else{
  gridOrigin=oldOrigin;if(gridPinned)gridPinAt=gridOrigin;
 }
 beatMap=null;beatMapZero=0;gridPreview=null;userTempoSet=true;tempoEdit++;$('bpm').value=String(newBpm);committedTimelineBpm=bpm();
 if(metroPractice!==null&&audio)metroPractice=audio.currentTime+.022;
 metronome.clear();tickMetro();restoreTempoAnchor(anchor);renderBeatTap();
 status((align?'Grid aligned from your taps · '+barEvidence:'Tapped tempo applied')+' · '+newBpm.toFixed(2)+' BPM · meter unchanged');
}
$('beatTapTempo').onclick=()=>applyBeatTap(false);
$('beatTapAlign').onclick=()=>applyBeatTap(true);
// Beat Tap must own Space at the same capture priority as transport, not
// afterward at document level. This works from either the host or Viewer.
function handleBeatTapKeys(e){
 if(beatTapPanel.hidden||e.isComposing||typingInShortcutField(e)||document.querySelector('dialog[open]')||e.target?.ownerDocument?.querySelector('dialog[open]'))return false;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();hideBeatTap();return true;}
 if(!isSpaceTransportKey(e)||e.ctrlKey||e.metaKey||e.altKey)return false;
 e.preventDefault();e.stopImmediatePropagation();beatTapSpaceOwned=true;
 tapDubBeat(e);return true;
}
function handleAddTrackShortcut(e){
 if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented||e.isComposing||e.key?.toLowerCase()!=='t')return false;
 const target=e.composedPath?.()[0]??e.target;
 if(!viewerDock.hidden||!editOK()||document.querySelector('dialog[open]')||target?.closest?.(protectedTransportInput+', .plugin-window'))return false;
 e.preventDefault();e.stopPropagation();
 if(!e.repeat){if(fly)closeInsertMenu(false);if(activeCommand)closeCommands(false);$('add').click();}
 return true;
}
function handleImportShortcut(e){
 if(e.metaKey===e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented||e.isComposing||(e.code!=='KeyI'&&e.key?.toLowerCase()!=='i'))return false;
 const target=e.composedPath?.()[0]??e.target;
 const button=$('importBtn');
 if(button.disabled||document.querySelector('dialog[open]')||target?.ownerDocument?.querySelector('dialog[open]')||target?.closest?.(protectedTransportInput))return false;
 e.preventDefault();e.stopPropagation();
 if(!e.repeat){if(fly)closeInsertMenu(false);if(activeCommand)closeCommands();openAudioPicker(true);}
 return true;
}
function handleProjectSaveShortcut(e){
 if(e.metaKey===e.ctrlKey||e.altKey||e.defaultPrevented||e.isComposing||(e.code!=='KeyS'&&e.key?.toLowerCase()!=='s'))return false;
 const target=e.composedPath?.()[0]??e.target;
 const button=$(e.shiftKey?'projectSaveAs':'projectSave');
 if(button.disabled||document.querySelector('dialog[open]')||target?.ownerDocument?.querySelector('dialog[open]')||target?.closest?.(protectedTransportInput))return false;
 e.preventDefault();e.stopImmediatePropagation();
 if(!e.repeat){if(fly)closeInsertMenu(false);if(activeCommand)closeCommands(false);button.click();}
 return true;
}
function handleClipboardShortcuts(e){
 if(e.ctrlKey===e.metaKey||e.altKey||e.isComposing||e.defaultPrevented||activeCommand||fly)return false;
 const key=/^Key[ACVXYZ]$/.test(e.code||'')?e.code.at(-1).toLowerCase():e.key?.toLowerCase();
 if(!['a','c','v','x','y','z'].includes(key)||(e.shiftKey&&key!=='z')||!editOK())return false;
 if(key==='x'&&!viewerDock.hidden)return false;
 const target=e.composedPath?.()[0]??e.target,doc=target?.ownerDocument??document;
 const modal=doc.querySelector('dialog[open]'),mixerHistory=modal?.id==='mixerDialog'&&['y','z'].includes(key)&&target?.closest?.('#mixerDialog');
 if(target?.closest?.(protectedTransportInput)||(!['y','z'].includes(key)&&target?.closest?.('.plugin-window'))||(modal&&!mixerHistory))return false;
 if((key==='a'&&!tracks.length&&!auxes.length)||(['c','x'].includes(key)&&(!selectedClips().length||doc.getSelection()?.toString()))||(key==='v'&&!clipboard))return false;
 e.preventDefault();e.stopPropagation();
 if(!e.repeat){
  if(key==='a')selectAllTimelineTracks();
  else if(key==='c'||key==='x')copyClip(key==='x');
  else if(key==='v')pasteClip();
  else stepHistory(key==='z'&&!e.shiftKey);
 }
 return true;
}
const deskArrowDirection=key=>key==='ArrowLeft'||key==='Left'||key==='UIKeyInputLeftArrow'?-1:key==='ArrowRight'||key==='Right'||key==='UIKeyInputRightArrow'?1:0;
let deskArrowHold=null;
function stopDeskArrow(){
 if(deskArrowHold)clearTimeout(deskArrowHold.timer);
 deskArrowHold=null;
}
function deskArrowAvailable(){
 return !viewerDock.hidden&&viewMode==='mixer-console'&&!consolePanel.hidden&&!activeCommand&&!fly&&!document.hidden&&!document.querySelector('dialog[open]');
}
function stepDeskArrow(direction){
 const strips=[...consoleBank.querySelectorAll('.console-strip[data-channel]')];
 if(!strips.length)return;
 const index=timelineTrackSelection?.size===0?-1:strips.findIndex(strip=>strip.dataset.channel===String(stripOverride?.id??active));
 const next=strips[index<0?(direction>0?0:strips.length-1):(index+direction+strips.length)%strips.length];
 selectDeskStrip(next);
}
function selectDeskStrip(next){
 if(!next)return;
 const {t}=consoleControls.get(next.dataset.channel)??[...consoleControls.values()].find(c=>String(c.t.id)===next.dataset.channel)??{};
 if(!t)return;
 chooseRoutingStrip(t);
 next.focus({preventScroll:true});
 const inset=deskScroll.getBoundingClientRect(),rect=next.getBoundingClientRect();
 if(rect.left<inset.left)deskScroll.scrollLeft+=rect.left-inset.left;
 else if(rect.right>inset.right)deskScroll.scrollLeft+=rect.right-inset.right;
}
let trackRangeSelection=null;
document.addEventListener('pointerdown',()=>{clipEdgeSelection=null;trackRangeSelection=null;},true);
document.addEventListener('keydown',e=>{if(!['Meta','Control','Shift','Alt'].includes(e.key)&&!((e.metaKey!==e.ctrlKey)&&e.shiftKey&&!e.altKey&&trackNavigationDirection(e)))trackRangeSelection=null;},true);
function handleClipEdgeShortcut(e){
 const command=e.metaKey!==e.ctrlKey;
 const direction=e.key==='['||e.key==='{'||e.code==='BracketLeft'?-1:e.key===']'||e.key==='}'||e.code==='BracketRight'?1:0;
 const extend=!!(direction&&command&&e.shiftKey&&!e.altKey);
 if(!extend&&!['Meta','Shift','Alt','Control'].includes(e.key))clipEdgeSelection=null;
 if(!viewerDock.hidden||!command||e.altKey||e.isComposing||e.defaultPrevented||
    activeCommand||fly||!editOK()||document.querySelector('dialog[open]'))return false;
 const target=e.composedPath?.()[0]??e.target;
 if(!direction||target?.closest?.(protectedTransportInput+', .plugin-window'))return false;
 e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)jumpToClipEdge(direction,extend);return true;
}
function revealTimelineRow(row,first=false){
 const sc=$('scroll');if(first){sc.scrollTop=0;return;}
 const bounds=sc.getBoundingClientRect(),rect=row.getBoundingClientRect();
 const rulerBottom=$('ticks').closest('.ruler')?.getBoundingClientRect().bottom??bounds.top;
 const top=Math.max(bounds.top+sc.clientTop,rulerBottom),bottom=bounds.top+sc.clientTop+sc.clientHeight;
 if(rect.top<top)sc.scrollTop+=rect.top-top;
 else if(rect.bottom>bottom)sc.scrollTop+=rect.bottom-bottom;
}
function stepTimelineTrackSelection(delta){
  const rows=orderedTimelineRows();
  const current=timelineTrackSelection?.size===0?-1:rows.findIndex(t=>String(t.id)===String(stripOverride?.id??active));
  const next=current<0?(delta>0?0:rows.length-1):limit(current+delta,0,rows.length-1);
  const sc=$('scroll');
  if(next===0)sc.scrollTop=0;
  if(next===current)return;
  const picked=rows[next];
  if(picked){
   chooseRoutingStrip(picked);
   const row=picked===mainStrip?$('tracks').querySelector('.master-track-row'):$(picked.kind==='aux'?picked.id:'track-'+picked.id);
   row?.firstElementChild?.focus({preventScroll:true});
   if(row&&next!==0)revealTimelineRow(row);
  }
}
function trackNavigationDirection(e){
 const up=['ArrowUp','Up','UIKeyInputUpArrow'],down=['ArrowDown','Down','UIKeyInputDownArrow'];
 return up.includes(e.key)||e.code==='ArrowUp'||e.keyCode===38?-1:
  down.includes(e.key)||e.code==='ArrowDown'||e.keyCode===40?1:0;
}
function extendTrackRange(delta){
 const rows=orderedTimelineRows(),ids=rows.map(t=>String(t.id));if(!ids.length)return;
 const current=String(stripOverride?.id??active),selected=timelineTrackSelection?new Set([...timelineTrackSelection].filter(id=>ids.includes(id))):new Set(ids.includes(current)?[current]:[]);
 if(!trackRangeSelection||trackRangeSelection.order!==ids.join('|')){
  const indexes=ids.map((id,i)=>selected.has(id)?i:-1).filter(i=>i>=0),anchor=indexes.length?(delta>0?Math.max(...indexes):Math.min(...indexes)):Math.max(0,ids.indexOf(current));
  trackRangeSelection={order:ids.join('|'),anchor,head:anchor,base:selected.size?selected:new Set([ids[anchor]])};
 }
 const run=trackRangeSelection;run.head=limit(run.head+delta,0,ids.length-1);
 timelineTrackSelection=new Set([...run.base,...ids.slice(Math.min(run.anchor,run.head),Math.max(run.anchor,run.head)+1)]);
 setSelection([]);paintSelection();const picked=rows[run.head];
 const row=Array.from($('tracks').children).find(n=>n.dataset.timelineStrip===String(picked.id));row?.firstElementChild?.focus({preventScroll:true});if(row)revealTimelineRow(row,run.head===0);
 status(timelineTrackSelection.size+' '+(timelineTrackSelection.size===1?'track':'tracks')+' selected');
}
function handleTimelineReorderKeys(e){
 const command=e.metaKey!==e.ctrlKey;
 if(!viewerDock.hidden||!command||e.defaultPrevented||e.isComposing||activeCommand||fly||!editOK()||document.querySelector('dialog[open]'))return false;
 if(e.shiftKey){const delta=!e.altKey&&trackNavigationDirection(e),target=e.composedPath?.()[0]??e.target;if(!delta||target?.closest?.(protectedTransportInput+', .plugin-window, #masterSpecSeek'))return false;e.preventDefault();e.stopPropagation();if(!e.repeat)extendTrackRange(delta);return true;}
 const digit=e.altKey?Number(/^(?:Digit|Numpad)([1-9])$/.exec(e.code??'')?.[1]??(/^[1-9]$/.test(e.key??'')?e.key:0)):0;
 const delta=e.altKey?0:trackNavigationDirection(e),target=e.composedPath?.()[0]??e.target;
 if((!delta&&!digit)||target?.closest?.(protectedTransportInput+', .plugin-window, #masterSpecSeek'))return false;
 const rows=orderedTimelineRows(),selected=rows.filter(t=>stripIsSelected(t.id)),track=selected[0];
 if(arrowScrub)finishArrowScrub(false);
 revealShift=null;e.preventDefault();e.stopPropagation();
 if(digit){
  if(e.repeat)return true;
  if(selected.length!==1){status('Select one track before moving it to a numbered row.');return true;}
  if(digit>rows.length){status('There is no row '+digit+'.');return true;}
  reorderTrack(track,digit-1,true);
 }else if(track){const edge=delta>0?rows.indexOf(selected.at(-1)):rows.indexOf(track);reorderTrack(track,edge+delta,true);}
 return true;
}
function handleTrackMixArrow(e){
 const command=e.metaKey!==e.ctrlKey,reset=command&&e.altKey&&!e.shiftKey;
 if(!viewerDock.hidden||!(reset||(e.altKey&&!command&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey))||e.defaultPrevented||
    e.isComposing||activeCommand||fly||!editOK()||document.querySelector('dialog[open]'))return false;
 const pan=deskArrowDirection(e.key)||(e.code==='ArrowLeft'||e.keyCode===37?-1:e.code==='ArrowRight'||e.keyCode===39?1:0);
 const level=reset?0:-trackNavigationDirection(e)*.5;
 if(!pan&&!level)return false;
 const target=e.composedPath?.()[0]??e.target;
 if(target?.closest?.(protectedTransportInput+', .plugin-window, #masterSpecSeek'))return false;
 const selected=orderedTimelineRows().filter(t=>stripIsSelected(t.id));
 if(selected.length!==1)return false;
 const track=selected[0];
 const row=track===mainStrip?$('tracks').querySelector('.master-track-row'):$(track.kind==='aux'?track.id:'track-'+track.id);
 if(!row)return false;
 revealShift=null;e.preventDefault();e.stopPropagation();
 const knob=row.querySelector('[data-pan-reset]')?.closest('.knob'),fader=row.querySelector('.track-fader');
 if(reset){
  if(!e.repeat){if(pan<0)knob?.adjustPan?.(0);else fader?.resetLevel?.();}
 }else if(pan)knob?.adjustPan?.(pan);
 else fader?.adjustLevel?.(level);
 return true;
}
let deskChannelNumberEntry=null;
function handleDeskChannelNumber(e){
 const command=e.metaKey!==e.ctrlKey,move=command&&e.altKey&&!e.shiftKey,
   plain=!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey,
   target=e.composedPath?.()[0]??e.target;
 if(!deskArrowAvailable()||e.defaultPrevented||e.isComposing||target?.closest?.('input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role=slider],[role=combobox],.plugin-window,[data-desk-color-popover]')){
  deskChannelNumberEntry=null;return false;
 }
 const digit=Number(/^(?:Digit|Numpad)([0-9])$/.exec(e.code??'')?.[1]??(/^[0-9]$/.test(e.key??'')?e.key:NaN));
 const rows=orderedDisplayRows();
 function select(n){const channel=rows[n-1];if(channel)selectDeskStrip([...consoleBank.querySelectorAll('.console-strip[data-channel]')].find(strip=>strip.dataset.channel===String(channel.id)));else status('Channel '+n+' is unavailable.');}
 function consume(){e.preventDefault();e.stopPropagation();stopDeskArrow();}
 if(move&&digit>=1&&digit<=9){
  consume();deskChannelNumberEntry=null;if(e.repeat)return true;
  const selected=rows.filter(d=>stripIsSelected(d.id));if(selected.length===1&&digit<=rows.length)reorderDeskChannel(selected[0],digit-1);
  else status('Select one channel and an available channel number.');return true;
 }
 if(!plain){deskChannelNumberEntry=null;return false;}
 if(deskChannelNumberEntry!==null){
  if(e.key==='Escape'){consume();deskChannelNumberEntry=null;status('');return true;}
  if(e.key==='Enter'){consume();const n=Number(deskChannelNumberEntry);deskChannelNumberEntry=null;if(n>=10)select(n);else status('Enter a channel number of 10 or higher.');return true;}
  if(Number.isInteger(digit)){consume();if(!e.repeat&&deskChannelNumberEntry.length<3)deskChannelNumberEntry+=String(digit);status('Channel '+deskChannelNumberEntry+' · Enter to select');return true;}
  deskChannelNumberEntry=null;
 }
 if(digit===0&&rows.length>=10){consume();deskChannelNumberEntry='';status('Type a channel number of 10 or higher, then Enter');return true;}
 if(digit>=1&&digit<=9){consume();if(!e.repeat)select(digit);return true;}
 return false;
}
document.addEventListener('pointerdown',()=>{deskChannelNumberEntry=null;},true);
function handleDeskArrow(e){
 const direction=deskArrowDirection(e.key);
 const levelDelta=['ArrowUp','Up','UIKeyInputUpArrow'].includes(e.key)?.5:['ArrowDown','Down','UIKeyInputDownArrow'].includes(e.key)?-.5:0;
 const target=e.composedPath?.()[0]??e.target;
 if((!direction&&!levelDelta)||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||!deskArrowAvailable()||
    target?.closest?.('input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role=combobox],.plugin-window,[data-desk-color-popover]'))return false;
 const ownMixerControl=target?.closest?.('#consoleBank .track-fader-control,#consoleBank [data-pan-reset]');
 if(target?.closest?.('[role=slider]')&&!(e.shiftKey&&ownMixerControl))return false;
 if(e.shiftKey&&!direction&&!levelDelta)return false;
 e.preventDefault();e.stopPropagation();
 if(e.shiftKey){
  stopDeskArrow();
  const selected=[...consoleControls.values()].filter(({t})=>stripIsSelected(t.id));
  if(selected.length===1&&editOK()){
   const strip=selected[0];
   if(direction)strip.pan?.adjustPan(direction);
   else if(!e.repeat){if(levelDelta>0)strip.pan?.adjustPan(0);else strip.nudgeChannelLevel(0,true);}
  }
  return true;
 }
 if(levelDelta){
  stopDeskArrow();
  const selected=[...consoleControls.values()].filter(({t})=>stripIsSelected(t.id));
  if(selected.length===1)selected[0].nudgeChannelLevel(levelDelta);
  return true;
 }
 if(e.repeat)return true;
 stopDeskArrow();
 stepDeskArrow(direction);
 const hold={direction,timer:0};deskArrowHold=hold;
 const repeat=()=>{
  if(deskArrowHold!==hold||!deskArrowAvailable()){if(deskArrowHold===hold)stopDeskArrow();return;}
  stepDeskArrow(direction);hold.timer=setTimeout(repeat,125);
 };
 hold.timer=setTimeout(repeat,275);
 return true;
}
window.addEventListener('keyup',e=>{if(deskArrowHold?.direction===deskArrowDirection(e.key))stopDeskArrow();},true);
window.addEventListener('blur',stopDeskArrow);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopDeskArrow();});
document.addEventListener('pointerdown',stopDeskArrow,true);

function handleRenameTrackShortcut(e){
 if(e.metaKey===e.ctrlKey||e.shiftKey||e.altKey||e.defaultPrevented||e.isComposing||(e.code!=='KeyR'&&e.key?.toLowerCase()!=='r')||
    activeCommand||fly||!editOK()||document.querySelector('dialog[open]'))return false;
 const target=e.composedPath?.()[0]??e.target;
 if(target?.closest?.(protectedTransportInput+', .plugin-window')||target?.ownerDocument?.querySelector('dialog[open]'))return false;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.repeat)return true;
 const ids=timelineTrackSelection??(groupSelection.size?new Set(selectedClips().map(({t})=>String(t.id))):new Set([String(stripOverride?.id??active)]));
 const t=ids.size===1?tracks.find(t=>ids.has(String(t.id))):null;
 if(!t){status('Select exactly one track to rename.');return true;}
 if(!viewerDock.hidden&&viewMode==='mixer-console'){
  const strip=[...consoleBank.querySelectorAll('.console-strip[data-channel]')].find(s=>s.dataset.channel===String(t.id));
  strip?.querySelector('.muse-ch-name')?.click();
 }else if(viewerDock.hidden){
  $('track-'+t.id)?.querySelector('.track-name-label')?.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));
 }
 return true;
}
function handleDeskFlipShortcut(e){
 if(viewerDock.hidden||viewMode!=='mixer-console'||consolePanel.hidden||
    (e.code!=='KeyF'&&e.key?.toLowerCase()!=='f')||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
    e.defaultPrevented||e.isComposing||activeCommand||fly||!editOK()||document.querySelector('dialog[open]'))return false;
 const target=e.composedPath?.()[0]??e.target;
 if(target?.closest?.(protectedTransportInput+', .plugin-window')||target?.ownerDocument?.querySelector('dialog[open]'))return false;
 e.preventDefault();e.stopPropagation();if(e.repeat)return true;
 const selected=[...consoleControls.values()].filter(({t})=>stripIsSelected(t.id));
 if(!selected.length){
  if(auxes.length>=SLOT_COUNT){status('All five aux buses are in use.');return true;}
  nameAuxReturn(aux=>{pushEditHistory({aux:{entry:aux,index:auxes.indexOf(aux),present:false}});syncRouting();chooseRoutingStrip(aux);draw();scheduleLocalRecovery();status(aux.name+' added.');},'Add Aux Bus');
  return true;
 }
 const local=target?.closest?.('#consoleBank [data-channel]')?.dataset.channel;
 const choice=selected.find(({t})=>String(t.id)===local)??(selected.length===1?selected[0]:null);
 if(!choice){status('Select one channel to flip its fader.');return true;}
 if(choice.flip)choice.flip.click();
 else status('Select an audio channel or aux return to flip its fader.');
 return true;
}
function handleMixShortcuts(e){
 if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.defaultPrevented||e.isComposing||activeCommand||fly||document.querySelector('dialog[open]'))return false;
 const key=/^Key[MSR]$/.test(e.code||'')?e.code.at(-1).toLowerCase():e.key?.toLowerCase();
 if(!['m','s','r'].includes(key))return false;
 const target=e.composedPath?.()[0]??e.target;
 if(target?.closest?.(protectedTransportInput+', .plugin-window')||target?.ownerDocument?.querySelector('dialog[open]'))return false;
 e.preventDefault();e.stopPropagation();
 if(e.repeat)return true;
 if(key==='r'){
  const ids=timelineTrackSelection??(groupSelection.size?new Set(selectedClips().map(({t})=>String(t.id))):null);
  if(ids&&ids.size!==1)return true;
  const id=ids?[...ids][0]:String(stripOverride?.id??active);
  const selected=tracks.find(t=>String(t.id)===id);
  if(running&&recording?.quickPunch){finishPunch();return true;}
  if(selected?.format==='midi'&&editOK()){void armMidi(selected);return true;}
  if(selected&&selected.format!=='midi'&&editOK()){
   if(running)void startTake(null,selected);
   else pressTrackArm(selected,true);
  }
  return true;
 }
 const k=key==='m'?'mute':'solo';
 const ids=timelineTrackSelection??(groupSelection.size?new Set(selectedClips().map(({t})=>String(t.id))):null);
 if(ids?.size){
  const targets=routingData().filter(t=>ids.has(String(t.id))&&(t.kind==='track'||t.kind==='aux'||k==='mute'&&t.id==='main'));
  if(k==='solo'){toggleSelectedSolos(targets);return true;}
  applyMixTargets(targets,k,undefined,true);
  return true;
 }
 const local=target?.closest?.('#consoleBank [data-channel]')?.dataset.channel;
 if(!local&&!viewerDock.hidden&&viewMode==='mixer-console'&&timelineTrackSelection?.size===0)return true;
 const stripId=!viewerDock.hidden&&viewMode==='channel-strip'?stripOverride?.id:null;
 const id=local??stripId??stripOverride?.id??active;
 const t=routingData().find(t=>String(t.id)===String(id));
 if(!t)return true;
 if(t.kind==='track'||t.kind==='aux'&&key==='s')toggleMix(t,k);
 else if(key==='m'&&(t.id==='main'||t.kind==='aux')){
  applyMixTargets([t],'mute');status(t.name+(t.mute?' muted':' unmuted'));
 }
 return true;
}
const isSpaceTransportKey=e=>[' ','Spacebar','Space','UIKeyInputSpace'].includes(e.key)||e.code==='Space'||e.keyCode===32;
let spaceKeyDown=false,beatTapSpaceOwned=false,transportSpaceOwned=false;
// Host and same-origin Viewer share one physical Space press. Focus can
// cross the frame while the key is held; blur is not a key release.
function rememberTransportSpaceDown(e){
 if(!isSpaceTransportKey(e))return;
 if(!e.repeat){beatTapSpaceOwned=false;transportSpaceOwned=false;}
 spaceKeyDown=true;
}
window.addEventListener('keydown',rememberTransportSpaceDown,true);
function releaseTransportSpace(e){
 if(!isSpaceTransportKey(e))return;
 const down=spaceKeyDown,owned=beatTapSpaceOwned||transportSpaceOwned;
 spaceKeyDown=beatTapSpaceOwned=transportSpaceOwned=false;
 if(owned){e.preventDefault();e.stopImmediatePropagation();return;}
 // Keep keyup-only compatibility, but never repeat a handled keydown.
 if(!down&&handleBeatTapKeys(e)){beatTapSpaceOwned=false;return;}
 if(!down)handleTransportKeys(e);
}
window.addEventListener('keyup',releaseTransportSpace,true);
function handleTransportKeys(e){
 if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return false;
 const enter=['Enter','Return','UIKeyInputReturn'].includes(e.key)||['NumpadEnter','Enter'].includes(e.code)||e.keyCode===13;
 const space=isSpaceTransportKey(e);
 if(!enter&&!space||e.defaultPrevented)return false;
 if(workspaceFocus.keyboardOwns(e))return false;
 if(!beatTapPanel.hidden&&(space||enter&&e.target?.closest?.('#beatTapPanel')))return false;
 if(activeCommand||fly)return false;
 const target=e.composedPath?.()[0]??e.target;
 // Editing and true modal dialogs keep their native keys. Closed mixer selects,
 // focused buttons, and non-modal routing/insert popovers do not own transport.
 if(typingInShortcutField(e)||document.querySelector('dialog[open]')||target?.ownerDocument?.querySelector('dialog[open]'))return false;
 try{if(target?.matches?.('select:open'))return false;}catch{}
 e.preventDefault();e.stopImmediatePropagation();
 if(space&&e.type==='keydown')transportSpaceOwned=true;
 if(!viewerDock.hidden){
  // Playback keys do not navigate a plot. Suppress only its screen-sized
  // focus paint; preserve explicit Tab/arrow focus and real controls.
  const plot=target?.closest?.('canvas,svg,[role=img]');
  if(plot)plot.setAttribute('data-transport-focus','');
 }
 if(e.repeat)return true;
 if(enter)transportStop();
 else requestTransportToggle(target);
 return true;
}
const ARROW_SCRUB_HOLD=195,ARROW_SCRUB_RATE=6,ARROW_SCRUB_GRAIN=.074;
function closeScrubGrains(hold){
 if(!hold.grains)return;
 for(const s of hold.grains)try{s.stop();}catch{}
 hold.grains.clear();
}
function soundScrubGrain(hold,position){
 if(!hold.grains||!running||!editOK()||audio?.state!=='running')return;
 const next=position+(hold.direction>0?ARROW_SCRUB_GRAIN:-ARROW_SCRUB_GRAIN),
   left=Math.max(0,Math.min(position,next)),right=Math.min(sessionTail(),Math.max(position,next));
 if(right-left<.002)return;
 const now=audio.currentTime+.009;
 const {sources}=auxMonitorUI()??trackSoloPlan(routingData());let count=0;
 for(const tr of tracks){
  if(!sources.has(tr.id)||!(tr.gain>0))continue;
  for(const clip of tr.clips){
   if(count>=32)return;
   if(clip.buffer.midiNotesOnly)continue;
   const a=Math.max(left,clip.at),b=Math.min(right,clip.at+clipTime(clip));
   if(b-a<.002)continue;
   const source=audio.createBufferSource(),g=audio.createGain();
   let from=sourceTime(clip)+a-clip.at,dur=b-a;
   if(hold.direction<0){
    const input=clip.buffer,rate=input.sampleRate,first=Math.max(0,Math.round(from*rate)),
      n=Math.min(input.length-first,Math.round(dur*rate));
    if(n<2)continue;
    const reverse=audio.createBuffer(input.numberOfChannels,n,rate);
    for(let ch=0;ch<input.numberOfChannels;ch++){
     const r=reverse.getChannelData(ch),v=input.getChannelData(ch);
     for(let i=0;i<n;i++)r[i]=v[first+n-1-i];
    }
    source.buffer=reverse;from=0;dur=n/rate;
   }else source.buffer=clip.buffer;
   const at=now+(hold.direction>0?a-left:right-b),gain=clipGainAmplitude(clip),edge=Math.min(.006,dur*.25);
   source.connect(g);g.connect(trackNode(tr).input);
   g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+edge);
   g.gain.setValueAtTime(gain,at+dur-edge);g.gain.linearRampToValueAtTime(0,at+dur);
   source.onended=()=>{hold.grains?.delete(source);source.disconnect();g.disconnect();};
   hold.grains.add(source);source.start(at,from,dur);count++;
  }
 }
}
function stepPlaybackBeat(direction){
 const index=indexAt(audiblePosition());
 const nearest=direction>0?Math.floor(index+1e-6)+1:Math.ceil(index-1e-6)-1;
 loc(beatAt(nearest));
}
function finishArrowScrub(commit){
 const hold=arrowScrub;if(!hold)return;
 arrowScrub=null;clearTimeout(hold.timer);cancelAnimationFrame(hold.frame);closeScrubGrains(hold);
 if(!commit||!editOK()){
  if(hold.grains&&running&&editOK())engine(hold.start);
  paintTransport();if(hold.viewer)viewerApi()?.cancelScrub?.();return;
 }
 if(hold.position===undefined){stepPlaybackBeat(hold.direction);return;}
 const tail=sessionTail(),time=limit(hold.position,0,tail||end()),atEnd=tail>0&&time>=tail-1e-6;
 if(running&&atEnd)stop();
 loc(time);timelineEnded=atEnd;revealScrubTime(time);paintTransport();
}
const viewer3DArrows=()=>['depth','depth-waterfall','depth-hybrid','depth-surface','scope'].includes(viewMode);
function scrubArrowDirection(e,vertical=false){
 return vertical?-trackNavigationDirection(e):deskArrowDirection(e.key)||deskArrowDirection(e.code);
}
function startArrowScrub(e,viewer=false){
 const vertical=viewer&&viewer3DArrows(),direction=scrubArrowDirection(e,vertical);
 if(!direction||e.repeat||arrowScrub?.direction===direction)return;
 if(arrowScrub)finishArrowScrub(false);
 const hold={key:e.key,direction,viewer,vertical,timer:0,frame:0,previewRevision:viewer?viewerReadyRevision():null};
 arrowScrub=hold;
 hold.timer=setTimeout(()=>{
  if(arrowScrub!==hold||!editOK()||(viewer?(viewerDock.hidden||!sessionTail()||dockLocalView(viewMode)):!viewerDock.hidden)){if(arrowScrub===hold)finishArrowScrub(false);return;}
  const cap=sessionTail()||end(),start=limit(!running&&timelineEnded?cap:audiblePosition(),0,cap),began=performance.now();
  if(running&&!recording&&audio?.state==='running'&&sessionTail()>0){
   hold.start=start;hold.grains=new Set();hold.lastGrain=-Infinity;
   endQuickPass();stopSources();
  }
  function tick(now){
   if(arrowScrub!==hold)return;
   hold.position=limit(start+hold.direction*(now-began)*ARROW_SCRUB_RATE/1000,0,cap);
   if(hold.grains&&now-hold.lastGrain>=74){hold.lastGrain=now;soundScrubGrain(hold,hold.position);}
   paintTransport(now,now);if(hold.viewer)linkDubViewer();
   if(hold.position>0&&hold.position<cap||now===began)hold.frame=requestAnimationFrame(tick);
  }
  tick(began);
 },ARROW_SCRUB_HOLD);
}
function releaseArrowScrub(e){
 if(!arrowScrub||arrowScrub.direction!==scrubArrowDirection(e,arrowScrub.vertical))return;
 e.preventDefault();e.stopImmediatePropagation();finishArrowScrub(true);
}
function releaseViewerHorizontalKeys(e){
 const direction=deskArrowDirection(e.key)||deskArrowDirection(e.code);
 if(direction||e.key==='Meta'||e.key==='OS'||e.key==='Control')viewerApi()?.releaseCameraPivot?.(direction);
 releaseArrowScrub(e);
}
document.addEventListener('keyup',releaseViewerHorizontalKeys,true);
window.addEventListener('blur',()=>{viewerApi()?.releaseCameraPivot?.(0);finishArrowScrub(false);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)finishArrowScrub(false);});
document.addEventListener('pointerdown',()=>finishArrowScrub(false),true);
function handleViewerScrubKey(e){
 if(viewerDock.hidden||viewerFrame.hidden||dockLocalView(viewMode)||!editOK()||!sessionTail()||
    e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||activeCommand||fly||document.querySelector('dialog[open]'))return false;
 if(!scrubArrowDirection(e,viewer3DArrows()))return false;
 const target=e.composedPath?.()[0]??e.target;
 if(target?.closest?.(protectedTransportInput+', input, [role=slider], .plugin-window, #dubViewerCanvas.dv-region-on, #dubScopeHitDetail, [aria-haspopup="menu"][aria-expanded="true"]')||
    target?.ownerDocument?.querySelector('dialog[open]'))return false;
 e.preventDefault();e.stopImmediatePropagation();startArrowScrub(e,true);return true;
}
function handleViewerPivotKey(e){
 const command=e.metaKey!==e.ctrlKey,plain=!e.metaKey&&!e.ctrlKey&&viewer3DArrows();
 if(viewerDock.hidden||viewerFrame.hidden||dockLocalView(viewMode)||e.defaultPrevented||e.isComposing||(!command&&!plain)||
    e.shiftKey||e.altKey||activeCommand||fly||document.querySelector('dialog[open]'))return false;
 const target=e.composedPath?.()[0]??e.target;
 if(target?.closest?.(protectedTransportInput+', input, [role=slider], .plugin-window, #dubViewerCanvas.dv-region-on, #dubScopeHitDetail')||
    target?.ownerDocument?.querySelector('dialog[open]'))return false;
 const direction=deskArrowDirection(e.key)||deskArrowDirection(e.code);
 const handled=command&&trackNavigationDirection(e)===1?viewerApi()?.resetCamera?.():direction?viewerApi()?.pivotCamera?.(direction,e.repeat):false;
 if(!handled)return false;
 e.preventDefault();e.stopImmediatePropagation();return true;
}
function clearTransportPlotFocus(e){
 const doc=e.target?.ownerDocument??document;
 if(e.type==='keydown'&&(isSpaceTransportKey(e)||['Enter','Return','UIKeyInputReturn'].includes(e.key)||['Enter','NumpadEnter'].includes(e.code)||e.keyCode===13))return;
 for(const el of doc.querySelectorAll('[data-transport-focus]'))el.removeAttribute('data-transport-focus');
}
document.addEventListener('focusout',clearTransportPlotFocus,true);
document.addEventListener('pointerdown',clearTransportPlotFocus,true);
function handleClipFadeShortcut(e){
 if(e.metaKey===e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented||e.isComposing||
    (e.code!=='KeyF'&&e.key?.toLowerCase()!=='f')||!viewerDock.hidden||!editOK()||activeCommand||fly||
    document.querySelector('dialog[open]')||e.target?.closest?.(protectedTransportInput+', .plugin-window'))return false;
 if(!selectedClips().some(({c})=>!c.midi))return false;
 e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)$('clipFadeEdit').click();return true;
}
// Track View owns its timeline navigation keys even when pointer handoff
// focused the studio root or a lane click focused the track header.
// Real controls, text fields, dialogs and active menus retain native Tab.
function isTimelineTabTarget(target){
 if(!target||target===document.body||target===document.documentElement||target===document.querySelector('.studio')||target===$('scroll')||target===document.querySelector('.editor-workspace'))return true;
 if(target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),.plugin-window,[role=slider],[role=combobox],[role=textbox],[role=searchbox],[role=spinbutton]'))return false;
 const control=target.closest?.('button,a[href],summary,[role=button],[role=checkbox],[role=radio],[role=switch],[role=menuitem],[role=option],[role=tab]');
 if(control&&!control.matches('.session-marker,#tracks .clip'))return false;
 return !!target.closest?.('.session-marker,#ticks,#tracks .clip,#tracks .lane,#tracks .masterLane,#tracks [data-track-strip]');
}
function handleTimelineTab(e){
 const tab=e.key==='Tab'||e.code==='Tab',leave=e.key==='F6'||e.code==='F6';
 if(!tab&&!leave||e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||
    !viewerDock.hidden||activeCommand||fly||!beatTapPanel.hidden||!sweepPanel.hidden||document.querySelector('dialog[open]'))return false;
 const target=e.composedPath?.()[0]??e.target;
 if(!isTimelineTabTarget(target)||e.altKey&&e.shiftKey||leave&&(e.altKey||e.shiftKey))return false;
 const markerFocused=!!target?.closest?.('.session-marker');
 if(tab&&markerFocused&&e.altKey)return false;
 // A timeline command is consumed even at the end of the track, while
 // analysis is unavailable or when no marker exists. Never fall through
 // into the browser's unrelated focus order.
 e.preventDefault();e.stopImmediatePropagation();
 if(leave){transientTabTicket++;document.querySelector('.command-bar .menu-trigger')?.focus({preventScroll:true});return true;}
 if(markerFocused||e.shiftKey){
  transientTabTicket++;
  if(!stepSessionMarker(e.shiftKey))status(e.shiftKey?'No earlier marker.':'No later marker.');
  return true;
 }
 // The stable scroll viewport survives clip/track redraws while the onset
 // scan is pending; selected track, clips and edit/playhead remain unchanged.
 $('scroll').focus({preventScroll:true});
 if(!tabToNextTransient(e.altKey)){
  transientTabTicket++;status(!editOK()||recording||recStarting?'Tab to Transient is unavailable during this recording or edit.':'Select an audio track with a clip to use Tab to Transient.');
 }
 return true;
}
function handleViewerToggleKey(e){
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||activeCommand||fly||
    document.querySelector('dialog[open]')||e.target?.ownerDocument?.querySelector('dialog[open]')||
    (e.code!=='KeyV'&&e.key?.toLowerCase()!=='v'))return false;
 if(typingInShortcutField(e)||e.target?.closest?.('input:not([type=range]),textarea,select,[contenteditable]:not([contenteditable="false"]),[role=combobox]'))return false;
 e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return true;
 if(viewerDock.hidden)$('dubViewBtn').click();else{hideViewer();$('dubViewBtn').focus({preventScroll:true});}
 return true;
}
function viewerTransportKeys(e){
 clearTransportPlotFocus(e);
 rememberTransportSpaceDown(e);
 if(handleBeatTapKeys(e)||workspaceFocus.keyboardOwns(e)||typingInShortcutField(e)||handleViewerToggleKey(e)||handleViewerPivotKey(e)||handleViewerScrubKey(e))return;
 if(!viewerDock.hidden&&!viewerFrame.hidden&&!handleTransportKeys(e)&&!handleImportShortcut(e)&&!handleProjectSaveShortcut(e)&&!handleClipboardShortcuts(e)&&!handleDeskFlipShortcut(e))handleMixShortcuts(e);
}
// Transport takes priority over every non-modal workspace control. Register
// once on Window so focus changes and individual view handlers cannot steal it.
window.addEventListener('keydown',e=>{
 clearTransportPlotFocus(e);
 if(handleBeatTapKeys(e)||workspaceFocus.keyboardOwns(e)||handleTimelineTab(e))return;
 if(e.key==='Escape'&&stripReorder){e.preventDefault();e.stopPropagation();clearStripReorder();return;}
 if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&typingInShortcutField(e))return;
 // A strip rebuild can remove an insert trigger while its picker is open.
 // A vanished picker must not keep blocking otherwise valid transport keys.
 if(fly?.inViewerStrip&&viewMode==='channel-strip'&&!viewerDock.hidden&&
    (isSpaceTransportKey(e)||['Enter','Return','UIKeyInputReturn'].includes(e.key)||['Enter','NumpadEnter'].includes(e.code)||e.keyCode===13)&&
    (!fly.anchor.isConnected||$('insertFlyout').hidden)&&!document.querySelector('dialog[open]'))closeInsertMenu(false);
 if(activeCommand||fly)return;
 if(handleClipFadeShortcut(e)||handleViewerToggleKey(e)||handleRenameTrackShortcut(e)||handleViewerPivotKey(e)||handleViewerScrubKey(e)||handleDeskSendDeleteKey(e)||handleDeskCableKey(e)||handleStripCarousel(e)||handleDeskChannelNumber(e)||handleTransportKeys(e)||handleAddTrackShortcut(e)||handleImportShortcut(e)||handleProjectSaveShortcut(e)||handleClipboardShortcuts(e)||handleDeskFlipShortcut(e)||handleStripCarousel(e)||handleDeskArrow(e)||handleTimelineReorderKeys(e)||handleTrackMixArrow(e)||handleClipEdgeShortcut(e))return;
 if(!viewerDock.hidden&&viewMode==='mixer-console')handleMixShortcuts(e);
},true);

document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||typingInShortcutField(e)||activeCommand||fly||document.querySelector('dialog[open]'))return;
 const target=e.target instanceof Element?e.target:null;
 if(arrowScrub&&e.key!==arrowScrub.key&&!['ArrowLeft','ArrowRight'].includes(e.key))finishArrowScrub(false);
 if(handleMixShortcuts(e))return;
 if(e.metaKey)return;
 const key=e.key,mod=e.ctrlKey,step=editKeyDirection(e);
 if(target?.closest('input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role=slider],#dubViewDock,#metroSound,.plugin-window'))return;
 if(step&&!mod&&!e.altKey){
  e.preventDefault();
  const focused=target?.closest('.clip')?.dataset.clipId,hits=selectedClips();
  if(hits.length){if(nudgeAudioClipGain(step,hits)&&focused)document.querySelector('[data-clip-id="'+focused+'"]')?.focus({preventScroll:true});}
  else if(viewerDock.hidden&&editOK())zoomBy(step);
  return;
 }
 if(!mod&&!e.altKey&&!e.shiftKey){
  const clipMove=({'p':[0,-1],';':[0,1],'l':[-1,0],"'":[1,0]})[key.toLowerCase()];
  if(clipMove&&viewerDock.hidden&&editOK()&&!e.repeat&&nudgeSelectedClips(...clipMove)){
   e.preventDefault();e.stopPropagation();return;
  }
  if(key.toLowerCase()==='w'&&viewerDock.hidden&&editOK()){
   e.preventDefault();e.stopPropagation();
   if(!e.repeat){
    const selected=tracks.filter(t=>stripIsSelected(t.id));
    if(selected.length&&editCursor!==null){
     splitClip(selected.flatMap(t=>t.clips.map(c=>({t,c}))),editCursor);
    }else status('Select a track and put the edit cursor inside a clip.');
   }
   return;
  }
  const trimKey=key.toLowerCase()==='a'?'start':key.toLowerCase()==='d'?'end':'';
  if(trimKey&&viewerDock.hidden&&editOK()){
   e.preventDefault();e.stopPropagation();if(!e.repeat)trimTrackAtCursor(trimKey);return;
  }
  const bracket=key==='['?-1:key===']'?1:0;
  if(bracket&&viewerDock.hidden&&editOK()){
   e.preventDefault();e.stopPropagation();stepEditCursor(bracket);return;
  }
  const pickDirection=trackNavigationDirection(e);
  if(pickDirection&&viewerDock.hidden&&!target?.closest('#masterSpecSeek,.menu-trigger,[aria-haspopup=menu],button[aria-expanded=true]')){
   e.preventDefault();e.stopPropagation();
   stepTimelineTrackSelection(pickDirection);
   return;
  }
  if((key==='ArrowLeft'||key==='ArrowRight')&&editOK()){
   e.preventDefault();e.stopPropagation();
   startArrowScrub(e);return;
  }
 }
 if(!editOK()||e.altKey)return;
 if(!mod&&viewerDock.hidden&&['Delete','Backspace'].includes(key)){e.preventDefault();if(!e.repeat)deleteClip();}
},true);
if(typeof ResizeObserver!=='undefined'){
 let width=$('scroll').clientWidth;
 new ResizeObserver(()=>{
  const w=$('scroll').clientWidth;if(w===width||dragging||timelineTouchPair)return;
  width=w;if(fitView)draw();else relayoutTimelineZoom();
 }).observe($('scroll'));
}
const timelineScroller=$('scroll');
let timelineScrollPaint=0;
timelineScroller.addEventListener('scroll',()=>{
 if(timelineScrollPaint||timelineTouchPair)return;
 timelineScrollPaint=requestAnimationFrame(()=>{
  timelineScrollPaint=0;const sc=timelineScroller,scale=Math.max(.001,transportScale),page=Math.max(26,sc.clientWidth-trackWidth())/scale;
  if(!growTimelineNearEdge(sc)&&rulerMarksWindow&&(sc.scrollLeft/scale<rulerMarksWindow.lo||sc.scrollLeft/scale+page>rulerMarksWindow.hi+1/scale)){
   relayoutTimelineZoom(true);
  }
  clipPlayhead();queueWaves();if(recording)paint();
 });
},{passive:true});
timelineScroller.addEventListener('wheel',e=>{if(e.deltaX||e.shiftKey){releaseShiftEdit();const dx=e.deltaX||(e.shiftKey?e.deltaY:0);if(dx>0)growTimelineNearEdge(timelineScroller,timelineScroller.scrollLeft+dx);}},{passive:true});
// The numbered ruler seeks the transport, while the lanes keep their edit
// cursor. Handle a touch tap directly rather than relying on a synthetic click.
let rulerTap=null;
function seekTimelineRuler(x,ticks,align=false){
 if(!ticks||recording||recStarting||timelineTouchPair||performance.now()<suppressTimelineTapUntil)return;
 const t=limit((x-ticks.getBoundingClientRect().left)/px(),0,end());
 if(align)alignEditAndPlay(t);else{stopTouchCoast();loc(quantize(t));}
}
timelineScroller.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 const ticks=e.target.closest?.('#ticks');if(!ticks||e.target.closest('.session-marker'))return;
 if(e.pointerType==='mouse'){seekTimelineRuler(e.clientX,ticks,e.shiftKey);return;}
 rulerTap={id:e.pointerId,x:e.clientX,y:e.clientY,align:e.shiftKey};
},true);
timelineScroller.addEventListener('pointerup',e=>{
 if(rulerTap?.id!==e.pointerId)return;
 const tap=rulerTap;rulerTap=null;
 if(Math.hypot(tap.x-e.clientX,tap.y-e.clientY)<9)seekTimelineRuler(e.clientX,$('ticks'),tap.align);
},true);
timelineScroller.addEventListener('pointercancel',e=>{if(rulerTap?.id===e.pointerId)rulerTap=null;},true);

setAudioMode('playback');
addEventListener('pageshow',()=>{if(!micActive()&&!micLoading){try{if(navigator.audioSession)navigator.audioSession.type='auto';}catch{}setAudioMode('playback');}});

const masterSpecPalette=$('masterSpecPalette');
function applyMasterPaletteForFinish(){setUniversalPalette(viewerSpectrumSelection);}
applyMasterPaletteForFinish();
masterSpecPalette.onchange=()=>setUniversalPalette(masterSpecPalette.value);
let masterOverviewNote='Import audio to see layers',overviewSpan=0;
let importHdPriority=null;
function finishImportedHd(reason){const job=importHdPriority;if(!job)return;clearTimeout(job.timer);importHdPriority=null;masterSpecCanvas.dataset.importHdState=reason;
 // Allow the complete image to paint before a separate scan competes for CPU.
 if(document.hidden)setTimeout(job.after,0);else requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(job.after,0)));
}
function prioritizeImportedHd(after){if(importHdPriority){clearTimeout(importHdPriority.timer);importHdPriority=null;}
 importHdPriority={after,timer:0};masterSpecCanvas.dataset.importHdState='preparing';masterOverviewNote='Preparing complete HD spectrogram…';
 importHdPriority.timer=setTimeout(()=>finishImportedHd('background-fallback'),18000);
 queueMasterOverview();paint();
}

let pendingHdPreview=null,latestHdFrame=null,hdExpectation=null,hdLastWrite=null;
function resetHdPreview(preview){
 if(importHdPriority){clearTimeout(importHdPriority.timer);importHdPriority=null;delete masterSpecCanvas.dataset.importHdState;}
 specPin=null;specSeekAt=null;specWheelUntil=0;specFollowTime=null;
 pendingHdPreview=preview;latestHdFrame=null;hdExpectation=null;hdLastWrite=null;overviewSpan=0;
 stemLayers.set([],0,0);masterSpectrogram.set(null,0);
}
function saveHdFrame(frame){
 if(!frame||!currentProject?.id||currentProject.draft||!Number.isFinite(currentProject.saved)||
  !projectSavedStamp||projectStamp()!==projectSavedStamp||frame.key!==hdExpectation?.key||frame.ready!==hdExpectation.count||!frame.ready)return;
 const id=currentProject.id,saved=currentProject.saved,stamp=id+'|'+saved+'|'+frame.key+'|'+frame.columns;
 if(stamp===hdLastWrite)return;hdLastWrite=stamp;
 void writeSessionPreview({...frame,id,saved,rows:STEM_ROWS});
}
let specMovePreview=null,specPreviewAt=0,viewerOverviewPending=false;
function applyStemSpectrumFrame({pixels,ready,length,columns,known,measured}){
 if(!length)return;
 if(importHdPriority&&hdExpectation&&!hdExpectation.preview&&(ready<hdExpectation.count||known&&measured<columns)){masterOverviewNote='Preparing complete HD spectrogram…';return;}
 if(hdExpectation&&!hdExpectation.preview&&ready===hdExpectation.count&&ready&&Math.abs(length-hdExpectation.length)<.0001){
  latestHdFrame={pixels,ready,length,columns,key:hdExpectation.key};saveHdFrame(latestHdFrame);
 }
 // Keep a complete saved render visible while its background layers warm up.
 if(pendingHdPreview?.key===hdExpectation?.key&&pendingHdPreview&&ready<hdExpectation.count)return;
 pendingHdPreview=null;
 overviewSpan=length;masterOverviewNote=known?'Analyzing HD · '+Math.floor(100*measured/columns)+'% measured':'';
 masterSpecCanvas.dataset.layerCount=String(ready);
 masterSpecCanvas.dataset.measuredColumns=String(measured??columns);
 masterSpectrogram.set(pixels,columns,STEM_ROWS,known);paint();if(importHdPriority&&hdExpectation&&!hdExpectation.preview&&ready>=hdExpectation.count&&(!known||measured>=columns))finishImportedHd('complete');
}
function settlePrecisionSpectrum(){
 if(activePrecisionDismiss)return;
 const frame=precisionSpecFramePending;precisionSpecFramePending=null;precisionSpecPaintPending=false;
 if(frame)applyStemSpectrumFrame(frame);
 if(precisionOverviewPending){precisionOverviewPending=false;queueMasterOverview();}
 else if(!frame)paintMasterSpecPlayhead(specScrub?.time??audiblePosition());
}
const stemLayers=createStemLayerOverview(frame=>{
 if(activePrecisionDismiss){precisionSpecFramePending=frame;return;}
 precisionSpecFramePending=null;applyStemSpectrumFrame(frame);
},()=>{masterOverviewNote='Stem layers unavailable in this browser';paint();finishImportedHd('unavailable');});
function deferHeavyMasterOverview(){
 let n=0,samples=0;
 for(const tr of tracks)for(const c of tr.clips){
  if(++n>24||(samples+=c.buffer.length*c.buffer.numberOfChannels)>32000000)return true;
 }
 return false;
}
function clearSpectrogramMovePreview(){
 if(!specMovePreview)return;
 specMovePreview=null;queueMasterOverview();
}
function previewSpectrogramMove(track,clip,target,at){
 if(!overviewSpan||importing||recording)return;
 const now=performance.now(),key=[clipId(clip),target.id,Math.round(at*48000)].join(':');
 if(specMovePreview?.key===key||specMovePreview&&now-specPreviewAt<42)return;
 specMovePreview={key,track,clip,target,at};specPreviewAt=now;queueMasterOverview();
}
function queueMasterOverview(){
 if(!viewerDock.hidden&&viewerDock.hasAttribute('data-expanded')){viewerOverviewPending=true;return;}
 viewerOverviewPending=false;
 if(activePrecisionDismiss){precisionOverviewPending=true;return;}
 if(importing||recording||timelineTouchPair)return;
 const data=routingData(),outputs=resolveStripOutputs(data),sends=resolveStripSends(data),gates=trackSoloPlan(data,outputs),byId=new Map(data.map(t=>[t.id,t]));
 function routeGain(id,seen){
  if(id===null)return 1;
  if(seen.has(id)||!byId.has(id))return 0;
  const t=byId.get(id);
  if(t.mute||t.kind==='track'&&!gates.outputs.has(id))return 0;
  const gain=t.kind==='track'?(t.gain??1):10**((t.level??0)/20);
  if(!(gain>0))return 0;
  seen.add(id);
  let strongest=routeGain(outputs.get(id),seen);
  for(const send of sends.get(id)??[])if(send)strongest=Math.max(strongest,10**(send.db/20)*routeGain(send.target,seen));
  seen.delete(id);return gain*strongest;
 }
 const layers=[];let length=0;
 for(const t of tracks){
  const gain=gates.sources.has(t.id)?routeGain(t.id,new Set()):0;
  const clips=specMovePreview?t.clips.filter(c=>c!==specMovePreview.clip):t.clips;
  const append=(c,at)=>{if(c.buffer.midiNotesOnly)return;const duration=clipTime(c);length=Math.max(length,at+duration);layers.push({buffer:c.buffer,at,from:sourceTime(c),duration,gain:gain*clipGainAmplitude(c)});};
  for(const c of clips)append(c,c.at);
  if(specMovePreview?.target===t)append(specMovePreview.clip,specMovePreview.at);
 }
 if(!length){
  pendingHdPreview=latestHdFrame=hdExpectation=null;
  stemLayers.set([],0,0);if(overviewSpan){overviewSpan=0;masterSpectrogram.set(null,0);}
  masterOverviewNote='Import audio to see layers';paint();finishImportedHd('empty');return;
 }
 const outputWidth=masterSpecCanvas.clientWidth*Math.min(2,devicePixelRatio||1);
 const width=Math.min(3072,Math.max(768,Math.ceil(outputWidth/128)*128));
 const aliases=new Map(),key=JSON.stringify(layers.map(l=>{
  if(!aliases.has(l.buffer))aliases.set(l.buffer,aliases.size);
  return [aliases.get(l.buffer),l.buffer.length,l.buffer.sampleRate,l.buffer.numberOfChannels,l.at,l.from,l.duration,l.gain];
 }));
 const prior=hdExpectation;
 hdExpectation={key,length,count:layers.filter(l=>l.gain>0).length,preview:!!specMovePreview};
 if(pendingHdPreview&&pendingHdPreview.key===key&&!specMovePreview&&pendingHdPreview.length===length){
  if(prior?.key!==key){
   overviewSpan=length;masterOverviewNote='';masterSpecCanvas.dataset.layerCount=String(pendingHdPreview.ready);
   masterSpectrogram.set(pendingHdPreview.pixels,pendingHdPreview.columns,STEM_ROWS);paint();
  }
 }else pendingHdPreview=null;
 stemLayers.set(layers,length,width,!!specMovePreview);
}
new ResizeObserver(()=>{queueMasterOverview();paint();}).observe(masterSpecCanvas);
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
newTrack('Instrumental');newTrack('Track 2','mono');
projectFreshStamp=projectStamp();
// The explicit demo is the only startup path that changes the mix.
const startupQuery=new URLSearchParams(location.search),fxDemo=startupQuery.get('fx-demo')==='1',cloudId=startupQuery.get('cloudIntake');
if(fxDemo){
 initFx(tracks[0].fx[0],'peq','pro');initFx(tracks[0].fx[1],'dubcomp');
 const aux=addAuxReturn();initFx(aux.fx[0],'reverb');initFx(aux.fx[1],'dubdelay');
 tracks[0].sends[0].target=aux.id;
 initFx(mainStrip.fx[0],'widener');
}
active=tracks[0].id;draw();if(fxDemo)setFxRack(true);
let roomWorkspaceReady=Promise.resolve();
try{
 const k='dub-session-handoff-v1',handoff=JSON.parse(sessionStorage.getItem(k)||'null');sessionStorage.removeItem(k);
 if(handoff?.session){showProjectHub('loading','Opening Session','Loading the session on this device.');roomWorkspaceReady=loadProject({id:handoff.session});}
 else if(handoff?.template)loadNamedTemplate(handoff.template);
 else if(handoff?.newSession){rememberProjectTab(null);roomWorkspaceReady=writeRecoveryCursor(null).catch(()=>status('New workspace marker could not be saved.'));projectDetails=sessionDetails(handoff.details);projectFreshStamp=projectStamp();if(projectDetails.artist||projectDetails.song)status('New Session · details set');}
 else if(!fxDemo&&!/^[0-9a-f-]{36}$/i.test(cloudId??'')){
  // A new tab has no sessionStorage but can still restore this browser's latest commit.
  roomWorkspaceReady=recoveryCandidates(performance.getEntriesByType('navigation')[0]?.type).then(async ids=>{
   if(projectBusy||projectLeaving||currentProject||projectIsDirty())return;
   if(!ids.length){
    const j=readTabEditJournal();
    if(j&&!j.base&&j.draftId===recoveryDraftId&&Array.isArray(j.indices)&&!j.indices.length){
     try{const data=await restoreLocalEditCheckpoint(j,{mediaBuffers:[]});return installProject(data,null,null,{checkpoint:true,recoveryOverlay:true});}catch{}
    }
    return;
   }
   return tryRecoverProjects(ids,true);
  }).catch(()=>status('Could not check saved sessions on this browser.'));
 }
}catch{status('Could not restore the selected session.');}
void Promise.resolve(roomWorkspaceReady).finally(()=>{tabRecoveryReady=true;});
if(/^[0-9a-f-]{36}$/i.test(cloudId??'')){
 status('Open the original signed delivery link to download the stems, then use File → Import.');
}
if(new URLSearchParams(location.search).get('view')==='mixer-console'){
 viewerView.value='mixer-console';viewerView.onchange();$('dubViewBtn').click();
}

function checkPlaybackClock(now=performance.now()){
 const ctx=audio;
 if(!running||!ctx||document.hidden||recording||midiCapture||recStarting||saving||micActive()||sweepVoice||arrowScrub?.grains){
  playbackClockHealth=null;return false;
 }
 const time=ctx.currentTime, prior=playbackClockHealth;
 if(!prior||prior.ctx!==ctx||now-prior.checked>500||time>prior.audioTime+1e-6||time<prior.audioTime){
  playbackClockHealth={ctx,audioTime:time,since:now,checked:now};return false;
 }
 prior.checked=now;
 if(ctx.state==='running'&&now-prior.since<1100)return false;
 // Preserve the actual playhead, all clips, edits and presets. Never fake
 // clock progress or refresh the page. Next explicit Play creates a new graph.
 stop();playbackClockHealth=null;
 try{viewerApi()?.detach()}catch{}
 viewerLinked=false;viewerSyncKey='';viewerSuspendSignature=null;
 audio=master=viewerTap=monoNode=analyserL=analyserR=router=audioSetup=null;compareMonitor=null;
 nodes.clear();auxMeterBank.clear();trackHolds.clear();
 void ctx.close().catch(()=>{});
 status('Audio engine stopped advancing. Session kept. Tap Play to reconnect audio.');scheduleLocalRecovery();
 return true;
}

function serviceSessionClock(){
 sessionClockTimer=0;
 if(checkPlaybackClock()){wakeSessionClock();return;}
 if(!recording&&!saving&&!recStarting){router?.flushPendingRouting?.(routingData());followMixerAlignment();}
 maintainLoopPlayback();tickLiveEdit();
 if(running&&!document.hidden&&performance.now()-lastPlaybackVisual>220){const now=performance.now();lastPlaybackVisual=now;if(viewerDock.hidden){paintTransport(now,now);paintTimelineMeters();paintOutputMeter($('left'),analyserL);paintOutputMeter($('right'),analyserR);}else paintViewerPosition();}
 // WebKit may stall animation frames while audio still runs. Keep an explicitly
 // locked timeline moving on the existing session tick in that case only.
 if(shiftEditAnchor!==null&&(running||recording)&&viewerDock.hidden&&!document.hidden&&!timelineTouchPair
    &&performance.now()-shiftEditLastPaint>72)paintTransport();
 if(recording?.confirmed&&!saving&&!fitView&&position()+2*bar()>=recording.gridEnd){
  recording.gridEnd=Math.max(recording.gridEnd,position())+8*bar();draw();
 }
 if(running&&!recording&&!midiCapture&&!loopPlayback&&!pendingLiveEdit&&arrowScrub?.position===undefined){
 const tail=sessionTail(),now=audiblePosition();
 if((tail>0&&now>=tail)||now>=86400){
  if(!ringingTail){
   tailUntil=sessionMixBounds(audioRenderRouting()).tailEnd;
   if(tailUntil>now){ringingTail=true;metronome.clear();status('Playing effects tail…');}
  }else if(now>=tailUntil){
   // Recheck at the deadline as well, covering changed route/audibility
   // paths without scanning the entire session on every clock tick.
   extendNaturalTailBound();
  }
  if(!ringingTail||now>=tailUntil){
   const clips=arranged(),endCue=specCue&&clips.length>0;stop();releaseShiftEdit();timelineEnded=clips.length>0&&tail>0;
   if(endCue){offset=tail;revealScrubTime(tail);paintTransport();status('End of audio. Scrub back to play from there.');}
   else{offset=clips.length?Math.min(...clips.map(c=>c.at)):0;specCue=false;status(clips.length?'End of audio. Play returns to the start.':'No audio on the timeline.');}
  }
 }else if(ringingTail){ringingTail=false;tailUntil=0;}
 }tickMetro();
 wakeSessionClock();
}
addEventListener('pagehide',()=>{persistTabEditJournal(true);void saveLocalRecovery();micPending?.cancel();releaseMic()});

function prepareArtistTrack(){
 if(!editOK()||projectBusy||importing||running||recStarting)return '';
 const eligible=tracks.filter(t=>t.format!=='midi'&&printInput(t).kind==='mic'&&t.id!==instrumentalTrackId);
 if(roomSeatRole==='artist'){
  const track=eligible.includes(artistRoomTrack)?artistRoomTrack:eligible.find(t=>!t.clips.length&&t.format==='mono')??eligible.find(t=>!t.clips.length)??newTrack('My recording','mono');
  artistRoomTrack=track;
  // Joining never requests microphone permission; disarm every other local track.
  for(const t of tracks)if(t!==track)t.arm=false;
  if(!track.arm){artistPrearm.add(track);toggleTrackRecordArm(track);}else choose(track);
  updateArtistArmControl();return track.name;
 }
 const armed=eligible.find(t=>t.arm);if(armed)return armed.name;
 const empty=eligible.filter(t=>!t.clips.length),track=empty.find(t=>t.format==='mono')??empty[0];if(!track)return '';
 artistPrearm.add(track);toggleTrackRecordArm(track);return track.arm?track.name:'';
}

const roomGuideClips=new WeakSet(),roomGuideBuffers=new WeakSet(),roomReceivedTakeIds=new Map(),roomVerifiedSharedTakes=new Map();
function printRoomSelected(kind){
 if(!editOK()||running||projectBusy||importing)throw Error('Pause the session before transferring a clip.');
 const clips=selectedClips();
 if(clips.length!==1)throw Error('Select one audio clip on the timeline first.');
 const {c}=clips[0];
 if(c.midi||c.buffer.midiNotesOnly||kind==='take'&&(roomGuideClips.has(c)||roomGuideBuffers.has(c.buffer)))throw Error('Select the recorded audio, not the guide or a MIDI region.');
 return printRoomClip(c);
}
function queueFinishedRoomTake(token,clip){
 if(!token||!clip||roomGuideBuffers.has(clip.buffer))return;
 try{roomMedia?.queueTake(token,printRoomClip(clip));}
 catch(e){announceRoom('Local take kept; room transfer unavailable: '+e.message);}
}
function printRoomClip(c){
 const rate=c.buffer.sampleRate,first=Math.max(0,Math.round((c.from??0)*rate));
 const last=Math.min(c.buffer.length,first+Math.round(clipTime(c)*rate)),count=c.buffer.numberOfChannels;
 if(![1,2].includes(count))throw Error('Room transfer accepts mono or stereo clips; no channels were discarded.');
 if(last<=first||44+(last-first)*count*4>ROOM_MEDIA_LIMIT)throw Error('This pilot supports lossless WAV clips up to 64 MiB.');
 const chans=Array.from({length:count},(_,i)=>c.buffer.getChannelData(i).subarray(first,last));
 return {wav:roomFloatWav(chans,rate),at:c.at,bpm:bpm(),meter:$('meter').value,barOne:beatAt(0)};
}
const roomGuideHashes=new WeakMap();
async function matchRoomGuide(meta){
 const clip=instrumentalTrack()?.clips?.find(c=>!c.midi&&Math.abs(c.at-meta.at)<1e-6);if(!clip)return null;
 try{
  const stamp=[clip.buffer,clip.from,clip.length,clip.at],prior=roomGuideHashes.get(clip);
  let sha=prior?.stamp.every((v,i)=>v===stamp[i])?prior.sha:null;
  if(!sha){
   const {wav}=printRoomClip(clip);if(wav.size!==meta.size)return null;
   // Local hash only: never sends a restored clip or other local audio bytes.
   sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await wav.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
   roomGuideHashes.set(clip,{stamp,sha});
  }
  if(sha!==meta.sha256)return null;
  const project=currentProject,buffer=clip.buffer;roomGuideClips.add(clip);roomGuideBuffers.add(buffer);clip.roomGuideId=meta.id;scheduleLocalRecovery(0);
  return {current:()=>currentProject===project&&arranged().some(x=>x.buffer===buffer)};
 }catch{return null;}
}
async function acceptRoomClip(kind,meta,wav){
 if(!editOK()||running||projectBusy||importing)throw Error('Pause the session before loading room audio.');
 if(kind==='guide'&&arranged().length)throw Error('Open a blank session before loading the room beat; the current session was not changed.');
 const project=currentProject,epoch=recoveryEpoch;
 if(kind==='take'){
  if(roomReceivedTakeIds.has(meta.id))return;
  // A receive completed before the page lost its DELETE response may be
  // restored from local recovery. Verify its actual full PCM, not just ID.
  for(const prior of arranged().filter(c=>c.roomTakeId===meta.id)){
   const existing=printRoomClip({...prior,from:0,length:prior.buffer.duration}).wav;
   if(existing.size!==meta.size)continue;
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await existing.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
   if(sha===meta.sha256){roomReceivedTakeIds.set(meta.id,prior.buffer);return;}
  }
 }
 const name=kind==='guide'?'Shared beat':'Artist dry take';
 const buffer=await decodeRoomWav(wav,bytes=>assertImportBudget(bytes,retainedImportBytes()));
 if(project!==currentProject||epoch!==recoveryEpoch||!editOK()||running||projectBusy||importing||
    kind==='guide'&&arranged().length)throw Error('Session changed during transfer. No clip was added.');
 if(kind==='guide'&&meta.grid){
  const {bpm:tempo,meter,barOne}=meta.grid;
  // The engineer may have a supported meter added by analysis that is not
  // in a fresh artist page's default picker. Accept only valid local grid
  // ranges; an unsupported/malformed guide cannot change the existing grid.
  if(Number.isFinite(tempo)&&tempo>=30&&tempo<=320&&Number.isFinite(barOne)&&Math.abs(barOne)<=86400&&ensureSessionMeterOption(meter)){
   $('bpm').value=String(tempo);committedTimelineBpm=bpm();$('meter').value=meter;lastMeterUnit=sig()[1];
   gridOrigin=barOne;gridPinned=true;gridPinAt=barOne;barOneEstablished=true;followBeat=false;userMeterSet=true;userTempoSet=true;
   beatMap=null;beatMapZero=0;
  }
 }
 const c={name,buffer,at:meta.at,from:0,length:buffer.duration,...(kind==='take'?{roomTakeId:meta.id}:{roomGuideId:meta.id})};
 if(kind==='guide'){roomGuideClips.add(c);roomGuideBuffers.add(buffer);}
 edit(()=>{
  const target=kind==='guide'?instrumentalTrack()??newTrack(name,'stereo'):newTrack(name,buffer.numberOfChannels===1?'mono':'stereo');
  target.clips.push(c);
  if(kind==='guide')instrumentalImportUsed=true;else{roomReceivedTakeIds.set(meta.id,c.buffer);active=target.id;setSelection([clipId(c)]);}
 },name+' placed on the timeline');
 scheduleLocalRecovery(0);
 return {current:()=>currentProject===project&&arranged().some(x=>x.buffer===buffer)};
}
async function markSentRoomTake(meta){
 if(!meta||!meta.id||!meta.sha256)return;
 const project=currentProject,epoch=recoveryEpoch;
 for(const c of arranged().filter(c=>!c.roomTakeId&&c.name==='Vocal take'&&Math.abs(c.at-meta.at)<1e-6)){
  try{
   const wav=printRoomClip(c).wav;if(wav.size!==meta.size)continue;
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await wav.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
   if(sha!==meta.sha256||project!==currentProject||epoch!==recoveryEpoch||!arranged().includes(c))continue;
   c.roomTakeId=meta.id;roomVerifiedSharedTakes.set(meta.id,c.buffer);scheduleLocalRecovery(0);return;
  }catch{}
 }
}
async function ensureRoomTakeDurable(meta){
 const buffer=roomReceivedTakeIds.get(meta.id);if(!buffer||!arranged().some(c=>c.buffer===buffer))return false;
 if(durableRecoveryMedia.has(buffer))return true;
 await saveLocalRecovery({duringTake:true});return durableRecoveryMedia.has(buffer);
}
function sharedRoomStrips(media){
 const guide=media.currentGuideId(),result=new Map();
 if(!guide)return result;
 for(const track of tracks){
  if(!track.clips.length)continue;
  // A strip must contain only one verified room asset. Never change an
  // unrelated local track or combine mismatched takes on one strip.
  let shared=null,valid=true;
  for(const clip of track.clips){
   const key=clip.roomGuideId===guide&&roomGuideBuffers.has(clip.buffer)?guide:
     clip.roomTakeId&&(roomReceivedTakeIds.get(clip.roomTakeId)===clip.buffer||roomVerifiedSharedTakes.get(clip.roomTakeId)===clip.buffer)?clip.roomTakeId:null;
   if(!key||(shared&&shared!==key)){valid=false;break;}shared=key;
  }
  if(valid&&shared){
   // Ambiguous duplication on two strips is local editing, not a shared mapping.
   if(result.has(shared))result.set(shared,null);else result.set(shared,track);
  }
 }
 for(const [key,track] of result)if(!track)result.delete(key);
 return result;
}
function sharedRoomMix(media){
 const mapped=sharedRoomStrips(media),allShared=tracks.every(t=>!t.clips.length||[...mapped.values()].includes(t))&&!auxes.length;
 return [...mapped].map(([id,t])=>({id,gain:t.gain,pan:t.pan,mute:!!t.mute,solo:allShared&&!!t.solo}));
}
function applySharedRoomStrip(media,strip){
 if(!media.currentGuideId()||projectBusy||importing||saving||sweepVoice)return false;
 const mapped=sharedRoomStrips(media),t=mapped.get(strip.id);if(!t)return false;
 // Never mutate the strip being actively captured. A shared backing fader
 // remains adjustable; it cannot change the artist's durable dry input.
 if(recording&&(recording.track===t||recording.batch&&recording.lanes?.has(t.id)))return false;
 const allShared=tracks.every(x=>!x.clips.length||[...mapped.values()].includes(x))&&!auxes.length;
 t.gain=strip.gain;t.pan=strip.pan;t.mute=strip.mute;if(allShared)t.solo=strip.solo;
 router?.syncTrackGains(routingData());if(nodes.has(t.id))router?.setPan(t.id,t.pan);
 refreshChannelFaders(t.id);for(const knob of panViews.get(t)??[]){if(knob.isConnected)knob.refreshLevel?.();}
 for(const button of document.querySelectorAll('[data-mix-track]')){
  if(button.dataset.mixTrack!==String(t.id))continue;
  const key=button.dataset.mixAction;if(key==='mute'||key==='solo')button.setAttribute('aria-pressed',String(mixValue(t,key)));
 }
 queueMasterOverview();scheduleLocalRecovery();if(!running&&!recording)draw();
 return true;
}
function startStageRoomCollaboration(media){
 if(!media?.currentRole||!media?.currentGuideId)return;
 installRoomCollaboration({
  seat:()=>media.currentRole(),guide:()=>media.currentGuideId(),
  read:()=>({cursor:editCursor??audiblePosition(),position:audiblePosition(),running,epoch:viewerEpoch,safe:editOK()&&!projectBusy&&!sweepVoice&&!loopEnabled,mix:sharedRoomMix(media)}),
  scale:()=>transportScale,applyMix:strip=>applySharedRoomStrip(media,strip),
  unlock:()=>init(false),announce:announceRoom,
  async apply(cmd){
   // No remote recording or mic request. Respect the local capture and any
   // project change, even in an explicitly permitted shared session.
   if(!editOK()||projectBusy||sweepVoice||loopEnabled||cmd.guide!==media.currentGuideId())return;
   const at=limit(cmd.position+(cmd.running?Math.max(0,cmd.ageMs)/1000:0),0,sessionTail());
   if(!cmd.running&&running)transportPause();
   loc(at,true);
   if(cmd.running&&!running)await transportPlay();
  }
 });
}
void roomWorkspaceReady.then(()=>installRoomSession({prepareArtistTrack,setRole:setRoomSeatRole,announce:announceRoom,printSelected:printRoomSelected,acceptClip:acceptRoomClip,matchGuide:matchRoomGuide,canAcceptGuide:()=>editOK()&&!running&&!projectBusy&&!importing&&!arranged().length,canAcceptTake:()=>editOK()&&!running&&!projectBusy&&!importing,ensureTakeDurable:ensureRoomTakeDurable,markSentTake:markSentRoomTake})).then(media=>{roomMedia=media;startStageRoomCollaboration(media);}).catch(()=>{});

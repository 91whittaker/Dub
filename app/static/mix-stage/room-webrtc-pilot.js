// Private direct WebRTC pilot. Separate from the Stage audio graph and dry PCM takes.
export function installRoomRtcPilot({menu,announce}){
 const dialog=document.createElement('aside');dialog.id='dubRoomFloat';dialog.hidden=true;dialog.setAttribute('aria-label','Live room controls');
 const icon=(paths)=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
 dialog.innerHTML=`<div class="room-float-bar"><span data-dot></span><output data-status role="status">Waiting for room</output><button type="button" data-mic aria-label="Enable microphone" title="Enable microphone" disabled>${icon('<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/><path data-slash d="M3 3l18 18"/>')}</button><button type="button" data-listen aria-label="Mute monitor" title="Mute monitor">${icon('<path d="M3 13v-2a9 9 0 0 1 18 0v2M3 13h4v6H5a2 2 0 0 1-2-2zm18 0h-4v6h2a2 2 0 0 0 2-2z"/><path data-slash d="M3 3l18 18"/>')}</button><button type="button" data-chat aria-label="Room chat" aria-expanded="false" title="Room chat">${icon('<path d="M21 11.5a8 8 0 0 1-8.5 8.5 12 12 0 0 1-4.2-.8L3 21l1.8-5.3A8 8 0 1 1 21 11.5Z"/><path d="M8 11h8m-8 3h5"/>')}<small data-unread hidden></small></button><button type="button" data-connect aria-label="Retry room audio" title="Retry room audio" hidden>${icon('<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>')}</button></div><section data-chatpanel hidden><div class="room-float-chat-head"><b>Room chat</b><small>Session only</small></div><div data-messages role="log" aria-live="polite"></div><form><input aria-label="Room chat message" maxlength="500" autocomplete="off" placeholder="Message…"><button type="submit" disabled>Send</button></form><p data-health hidden></p></section><audio data-remote hidden autoplay playsinline></audio>`;
 document.body.append(dialog);
 const style=document.createElement('style');style.textContent=`#dubRoomFloat[hidden],#dubRoomFloat [hidden]{display:none!important}#dubRoomFloat{position:fixed;z-index:2500;right:max(9px,env(safe-area-inset-right));bottom:max(9px,env(safe-area-inset-bottom));max-width:calc(100vw - 18px);display:flex;flex-direction:column-reverse;border:1px solid var(--border,#455265);border-radius:8px;background:var(--panel,#171e28);color:var(--ink,#edf5ff);box-shadow:0 3px 15px #0005;overflow:hidden;font:600 11px system-ui}#dubRoomFloat .room-float-bar{display:flex;align-items:center;gap:4px;padding:4px 6px;background:var(--panel,#171e28)}#dubRoomFloat output{max-width:14ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px}#dubRoomFloat [data-dot]{width:7px;height:7px;flex:none;border-radius:50%;background:#d7a13f}#dubRoomFloat[data-connected] [data-dot]{background:#28b88b}#dubRoomFloat button{position:relative;width:34px;height:34px;min-width:34px;min-height:34px;padding:6px;border-radius:5px;display:grid;place-items:center}#dubRoomFloat button svg{width:18px;height:18px}#dubRoomFloat button [data-slash]{display:none}#dubRoomFloat button[data-muted] [data-slash]{display:block}#dubRoomFloat button[data-muted]{color:#e15057}#dubRoomFloat button[aria-expanded=true],#dubRoomFloat button[aria-pressed=true]{color:var(--accent,#22a7a7)}#dubRoomFloat [data-unread]{position:absolute;right:1px;top:1px;color:white;background:#c5454c;border-radius:8px;min-width:12px;font-size:9px}#dubRoomFloat [data-chatpanel]{width:min(300px,calc(100vw - 20px));border-bottom:1px solid var(--border,#455265);padding:7px;display:grid;gap:6px}#dubRoomFloat .room-float-chat-head{display:flex;justify-content:space-between}#dubRoomFloat [data-messages]{min-height:56px;max-height:180px;overflow:auto;display:flex;flex-direction:column;gap:4px}#dubRoomFloat [data-messages] p{margin:0;padding:4px 6px;border-radius:5px;white-space:pre-wrap;overflow-wrap:anywhere;background:color-mix(in srgb,var(--panel,#171e28),var(--ink,#edf5ff) 8%)}#dubRoomFloat [data-messages] p[data-own]{align-self:flex-end}#dubRoomFloat form{display:flex;gap:4px;margin:0}#dubRoomFloat form input{min-width:0;flex:1;font:600 12px system-ui;padding:4px}#dubRoomFloat form button{width:auto;min-width:45px;font:600 11px system-ui}#dubRoomFloat [data-health]{font:500 9px system-ui;margin:0}html[data-finish=pearl] #dubRoomFloat,html[data-finish=pearl] #dubRoomFloat .room-float-bar{background:#f5f8fb;color:#243748}@media(pointer:coarse){#dubRoomFloat button{width:40px;height:40px;min-width:40px;min-height:40px}}`;
 document.head.append(style);
 const $=s=>dialog.querySelector(s),status=$('[data-status]'),connect=$('[data-connect]'),mic=$('[data-mic]'),listen=$('[data-listen]'),remote=$('[data-remote]'),health=$('[data-health]'),chat=$('[data-chat]'),chatPanel=$('[data-chatpanel]'),messages=$('[data-messages]'),form=$('form'),entry=form.querySelector('input'),sendBtn=form.querySelector('button'),badge=$('[data-unread]');
 let role=null,direct=false,ws=null,pc=null,stream=null,voiceSocket=null,voicePeer=false,voiceTimer=null,voiceRetry=null,voiceRetryBudget=1,voiceCtx=null,voiceReader=null,voiceGain=null,voiceSource=null,voiceSender=null,voiceSink=null,voiceModule=null,wantListen=true,playBlocked=false,audioFailed=false,timer=null,connectTimer=null,epoch=0,peer=false,pending=[],chain=Promise.resolve(),micRequest=0,healthTimer=null,healthBusy=false,healthEpoch=0,retryTimer=null,retryBudget=0,unread=0;const sent=new Map();
 function message(text){status.title=text;status.textContent=text;announce?.(text);}
 function paint(){
  const direct=pc?.connectionState==='connected',connected=voicePeer||direct;dialog.toggleAttribute('data-connected',connected);dialog.dataset.voiceRoute=voicePeer?'relay':direct?'direct':'none';status.textContent=voicePeer?'Room live · relay':direct?'Room live':ws||retryTimer?peer?(audioFailed?'Chat only':'Connecting…'):'Waiting for peer':'Room offline';
  connect.hidden=!!connected||!!retryTimer||!!(ws&&!peer);mic.disabled=!connected||(!voicePeer&&(!ws||!peer||!pc||!pc.getTransceivers().length));
  const micLabel=stream?'Mute microphone':'Enable microphone';mic.setAttribute('aria-label',micLabel);mic.title=micLabel;mic.toggleAttribute('data-muted',!stream);
  const monitorLabel=playBlocked?'Tap to hear room':wantListen?'Mute monitor':'Enable monitor';listen.setAttribute('aria-label',monitorLabel);listen.title=monitorLabel;listen.toggleAttribute('data-muted',!wantListen||playBlocked);listen.disabled=!role;
  mic.setAttribute('aria-pressed',String(!!stream));listen.setAttribute('aria-pressed',String(wantListen&&!playBlocked));dialog.dataset.monitor=wantoListenStatus();dialog.dataset.peer=String(peer);sendBtn.disabled=!(peer&&ws?.readyState===WebSocket.OPEN)||!entry.value.trim();
 }
 const wantoListenStatus=()=>playBlocked?'blocked':wantListen?'on':'muted';
 function addChat(text,own,id){const p=document.createElement('p');p.toggleAttribute('data-own',own);p.textContent=(own?'You':role==='engineer'?'Artist':'Host')+': '+text;messages.append(p);while(messages.childNodes.length>100)messages.firstChild.remove();messages.scrollTop=messages.scrollHeight;if(own&&id)sent.set(id,p);else if(chatPanel.hidden){unread++;badge.textContent=String(Math.min(99,unread));badge.hidden=false;}}
 chat.onclick=()=>{chatPanel.hidden=!chatPanel.hidden;chat.setAttribute('aria-expanded',String(!chatPanel.hidden));if(!chatPanel.hidden){unread=0;badge.hidden=true;entry.focus({preventScroll:true});}};
 entry.oninput=paint;form.onsubmit=e=>{e.preventDefault();if(sendBtn.disabled)return;const text=entry.value.trim();if(!text)return;const id=crypto.randomUUID?.()??String(Date.now())+'-'+Math.random().toString(36).slice(2);addChat(text,true,id);sent.get(id).dataset.pending='true';emit({action:'chat',id,text});entry.value='';paint();};
 async function playRemote(p=pc){if(voicePeer){remote.muted=true;remote.pause();await resumeVoice();return;}if(!wantListen||!remote.srcObject)return;remote.muted=false;remote.autoplay=true;try{await remote.play();if(p===pc&&wantListen){playBlocked=false;startHealth(p);}}catch{if(p===pc&&wantListen){playBlocked=true;stopHealth();message('Browser requires a tap on headphones to hear the room.');}}finally{paint();}}
 // Same authenticated room's bounded PCM speech relay. Its dedicated output
 // context and mute gain never connect to the DAW master, stems or takes.
 function armOutput(){
  if(!voiceCtx){try{voiceCtx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});}catch{return;}}
  const context=voiceCtx;if(context.state==='suspended')void context.resume().then(()=>{if(context===voiceCtx){playBlocked=false;paint();}}).catch(()=>{});
 }
 async function ensureVoice(){armOutput();const context=voiceCtx;if(!context||!context.audioWorklet)return false;
  try{if(!voiceModule)voiceModule=context.audioWorklet.addModule(new URL('./room-voice-worklet.js?v=1',import.meta.url).href);await voiceModule;if(context!==voiceCtx)return false;
   if(!voiceReader){voiceReader=new AudioWorkletNode(context,'dub-room-read',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1]});voiceGain=context.createGain();voiceGain.gain.value=wantListen?1:0;voiceReader.connect(voiceGain);voiceGain.connect(context.destination);}
   return true;
  }catch{if(context===voiceCtx)voiceModule=null;return false;}
 }
 async function resumeVoice(){if(!wantListen)return;if(!await ensureVoice()){playBlocked=true;paint();return;}const context=voiceCtx;if(context.state!=='running'){playBlocked=true;armOutput();}else{playBlocked=false;voiceGain.gain.value=1;}paint();}
 function stopVoiceMic(){try{voiceSource?.disconnect();voiceSender?.disconnect();voiceSender?.port.close();voiceSink?.disconnect();}catch{}voiceSource=voiceSender=voiceSink=null;}
 async function startVoiceMic(s){const ok=await ensureVoice();if(!ok||!voicePeer||s!==stream)throw Error('Room voice unavailable');const context=voiceCtx;await context.resume();if(s!==stream||!voicePeer)return;
  voiceSource=context.createMediaStreamSource(s);voiceSender=new AudioWorkletNode(context,'dub-room-send',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'});voiceSink=context.createGain();voiceSink.gain.value=0;voiceSource.connect(voiceSender);voiceSender.connect(voiceSink);voiceSink.connect(context.destination);
  voiceSender.port.onmessage=e=>{if(s===stream&&voicePeer&&voiceSocket?.readyState===WebSocket.OPEN&&voiceSocket.bufferedAmount<12800)voiceSocket.send(e.data);};
 }
 function setVoicePeer(present){if(voicePeer===present)return;voicePeer=present;stopMic();voiceReader?.port.postMessage('clear');if(voicePeer){remote.muted=true;remote.pause();void resumeVoice();}else{if(voiceGain)voiceGain.gain.value=0;if(wantListen)void playRemote();}paint();}
 function startVoice(){if(voiceSocket||voiceRetry||!role)return;const expected=role,w=voiceSocket=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/mix-stage/api/room/voice');w.binaryType='arraybuffer';
  w.onopen=()=>{if(w===voiceSocket){voiceRetryBudget=1;voiceTimer=setInterval(()=>{if(w.readyState===WebSocket.OPEN)w.send('ping');},10000);}};
  w.onmessage=e=>{if(w!==voiceSocket||role!==expected)return;if(e.data instanceof ArrayBuffer){if(voicePeer&&wantListen&&voiceCtx?.state==='running'&&voiceReader&&e.data.byteLength===640){voiceReader.port.postMessage(e.data,[e.data]);dialog.dataset.receivedFrames=String((Number(dialog.dataset.receivedFrames)||0)+1);}return;}try{const v=JSON.parse(e.data);if(v.action==='relay-ready'&&v.role===expected)setVoicePeer(Boolean(v.peer));if(v.action==='relay-peer')setVoicePeer(Boolean(v.present));}catch{}};
  w.onclose=w.onerror=()=>{if(w===voiceSocket){voiceSocket=null;clearInterval(voiceTimer);voiceTimer=null;setVoicePeer(false);if(role===expected&&voiceRetryBudget>0){voiceRetryBudget--;voiceRetry=setTimeout(()=>{voiceRetry=null;if(role===expected)startVoice();},900);}paint();}};
 }
 function stopVoice(){const w=voiceSocket;voiceSocket=null;voicePeer=false;clearTimeout(voiceRetry);voiceRetry=null;voiceRetryBudget=1;clearInterval(voiceTimer);voiceTimer=null;if(w){w.onclose=w.onerror=w.onmessage=null;w.close();}stopMic();voiceReader?.port.postMessage('clear');if(voiceGain)voiceGain.gain.value=0;}
 // Diagnostic counters are received-Opus telemetry, never source-to-ear latency.
 function stopHealth(){healthEpoch++;clearInterval(healthTimer);healthTimer=null;healthBusy=false;health.hidden=true;health.textContent='';}
 function startHealth(p){
  stopHealth();
  const ticket=healthEpoch;
  const refresh=async()=>{
   if(ticket!==healthEpoch||healthBusy||p!==pc||!wantListen||p.connectionState!=='connected')return;
   healthBusy=true;
   try{
    const r=await p.getStats(),audio=[...r.values()].find(x=>x.type==='inbound-rtp'&&x.kind==='audio');
    if(ticket!==healthEpoch||p!==pc||!wantListen)return;
    health.hidden=false;
    if(!audio||!audio.jitterBufferEmittedCount){health.textContent='Monitor: waiting for decoded audio.';return;}
    const codec=r.get(audio.codecId),rate=codec?.clockRate;
    const delay=Number.isFinite(audio.jitterBufferDelay)?1000*audio.jitterBufferDelay/audio.jitterBufferEmittedCount:NaN;
    const concealed=rate>0&&Number.isFinite(audio.concealedSamples)?Math.round(1000*audio.concealedSamples/rate):null;
    const fields=[Number.isFinite(delay)?`buffer average ${Math.round(delay)} ms`:null,concealed!==null?`concealed ${concealed} ms`:null,Number.isFinite(audio.packetsLost)?`packets lost ${Math.max(0,audio.packetsLost)}`:null].filter(Boolean);
    health.textContent='Monitor: '+(fields.length?fields.join(' · '):'receiving decoded audio')+' (since connection; not end-to-end latency).';
   }catch{if(ticket===healthEpoch&&p===pc&&wantListen){health.hidden=false;health.textContent='Monitor diagnostics unavailable.';}}
   finally{if(ticket===healthEpoch&&p===pc)healthBusy=false;}
  };
  void refresh();healthTimer=setInterval(()=>void refresh(),2000);
 }
 function stopMic(){
  micRequest++;stopVoiceMic();const retiring=stream;stream=null;
  retiring?.getTracks().forEach(t=>t.stop());
  const sender=pc?.getTransceivers()[0]?.sender;
  if(sender)void sender.replaceTrack(null).catch(()=>{});
  paint();
 }
 function clearPeer(){
  clearTimeout(connectTimer);connectTimer=null;if(!voicePeer)playBlocked=false;stopHealth();if(!voicePeer)stopMic();const old=pc;pc=null;pending=[];
  if(old){old.onicecandidate=old.ontrack=old.onconnectionstatechange=null;old.close();}
  remote.pause();remote.srcObject=null;
  paint();
 }
 function disconnect(){
  epoch++;peer=false;clearInterval(timer);timer=null;clearPeer();
  const old=ws;ws=null;if(old){old.onmessage=old.onclose=old.onerror=null;old.close();}
  paint();
 }
 function close(){
  clearTimeout(retryTimer);retryTimer=null;retryBudget=0;disconnect();message('Room audio disconnected.');
 }
 function retryConnection(reason){
  if(!role||retryBudget<=0){close();message(reason+' Connect again to retry.');return;}
  retryBudget--;const expectedRole=role;disconnect();const g=epoch;
  retryTimer=setTimeout(()=>{retryTimer=null;if(g===epoch&&role===expectedRole)startConnection();else paint();},750);
  paint();message(reason+' Retrying once. Microphone is muted; monitor preference retained.');
 }
 function emit(v){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(v));}
 function createPeer(engineer){
  if(pc)return pc;
  // No public STUN/TURN, no externally delivered credentials. Cross-network NAT
  // traversal deliberately excluded from this private pilot; report failure.
  const p=pc=new RTCPeerConnection({iceServers:[]});
  if(engineer)p.addTransceiver('audio',{direction:'sendrecv'});
  connectTimer=setTimeout(()=>{if(pc===p&&p.connectionState!=='connected'){clearPeer();audioFailed=true;message('Direct audio route unavailable. Chat remains available; tap Retry audio.');paint();}},12000);
  p.onicecandidate=e=>{if(pc===p&&e.candidate)emit({action:'ice',candidate:e.candidate.toJSON()});};
  p.ontrack=e=>{
   if(pc!==p)return;
   remote.muted=voicePeer||!wantListen;remote.autoplay=!voicePeer&&wantListen;remote.srcObject=new MediaStream([e.track]);
   if(wantListen)void playRemote(p);
  };
  p.onconnectionstatechange=()=>{
   if(pc!==p)return;
   if(p.connectionState==='connected'){audioFailed=false;clearTimeout(connectTimer);connectTimer=null;message('Direct room audio connected. Microphone stays muted until enabled.');if(wantListen)void playRemote(p);}
   if(p.connectionState==='failed'||p.connectionState==='disconnected'){clearPeer();audioFailed=true;message('Direct audio interrupted. Chat remains connected; retry audio.');}
   paint();
  };
  paint();return p;
 }
 async function flush(p){for(const c of pending.splice(0)){if(pc!==p)return;await p.addIceCandidate(c);}}
 async function handle(v,g){
  if(g!==epoch)return;
  if(v.action==='chat'&&v.role!==role&&typeof v.text==='string'&&v.text.length<=500){addChat(v.text,false);return;}
  if(v.action==='chat_ack'){const p=sent.get(v.id);if(p){delete p.dataset.pending;p.title=v.sent?'Sent to room peer':'Not delivered; peer disconnected';if(!v.sent)p.textContent+=' (not delivered)';sent.delete(v.id);}return;}
  if(v.action==='ready'){
   if(v.role!==role){close();return;}
   peer=!!v.peer;
  }else if(v.action==='peer')peer=!!v.present;
  if(v.action==='ready'||v.action==='peer'){
   if(!peer){clearPeer();message('Connected to private room; waiting for the other seat.');return;}
   if(direct&&role==='engineer'&&!pc){
    const p=createPeer(true);await p.setLocalDescription(await p.createOffer());
    if(g===epoch&&p===pc)emit({action:'offer',sdp:p.localDescription.sdp});
   }
   message(direct?'Room peer joined. Establishing direct audio…':'Room peer joined. Chat and voice relay are live.');paint();return;
  }
  if(direct&&v.action==='offer'&&role==='artist'&&peer){
   const p=createPeer(false);
   await p.setRemoteDescription({type:'offer',sdp:v.sdp});await flush(p);
   if(g!==epoch||p!==pc)return;
   await p.setLocalDescription(await p.createAnswer());
   if(g===epoch&&p===pc)emit({action:'answer',sdp:p.localDescription.sdp});paint();
  }else if(direct&&v.action==='answer'&&role==='engineer'&&pc){
   const p=pc;await p.setRemoteDescription({type:'answer',sdp:v.sdp});await flush(p);
  }else if(direct&&v.action==='ice'&&peer){
   if(pc?.remoteDescription)await pc.addIceCandidate(v.candidate);
   else if(pending.length<64)pending.push(v.candidate);
  }
 }
 function startConnection(){
  if(!role){return;}if(direct&&typeof RTCPeerConnection!=='function'){message('WebRTC unavailable in this browser. Chat and relay remain available.');}
  audioFailed=false;const g=++epoch,w=ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/mix-stage/api/room/rtc');
  message('Connecting to private room…');paint();
  w.onopen=()=>{if(ws===w){timer=setInterval(()=>emit({action:'ping'}),10000);paint();}};
  w.onmessage=e=>{
   if(ws!==w)return;
   chain=chain.then(()=>handle(JSON.parse(e.data),g)).catch(()=>{if(ws===w)retryConnection('Peer signaling failed.');});
  };
  w.onclose=w.onerror=()=>{if(ws===w)retryConnection('Room signaling interrupted.');};
 }
 connect.onclick=()=>{clearTimeout(retryTimer);retryTimer=null;clearTimeout(voiceRetry);voiceRetry=null;voiceRetryBudget=1;if(role&&!voiceSocket)startVoice();if(ws)disconnect();retryBudget=1;startConnection();};
 mic.onclick=async()=>{
  armOutput();if(stream){stopMic();return;}
  const request=++micRequest,p=pc,g=epoch,relay=voicePeer;
  mic.disabled=true;
  try{
   const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false});
   if(request!==micRequest||g!==epoch||relay!==voicePeer||!relay&&(p!==pc||!peer||!ws)){s.getTracks().forEach(t=>t.stop());return;}
   const track=s.getAudioTracks()[0],sender=p?.getTransceivers()[0]?.sender;
   if(!track||!relay&&!sender){s.getTracks().forEach(t=>t.stop());return;}
   stream=s;if(relay)await startVoiceMic(s);else await sender.replaceTrack(track);
   track.onended=()=>{if(stream===s){stopMic();message('Microphone stopped.');}};
  }catch{if(request===micRequest){stopMic();message('Microphone permission unavailable. You can still choose monitor.');}}
  finally{if(request===micRequest)paint();}
 };
 listen.onclick=async()=>{
  if(playBlocked&&wantListen){await playRemote();return;}
  if(wantListen){wantListen=false;playBlocked=false;remote.muted=true;remote.autoplay=false;remote.pause();if(voiceGain)voiceGain.gain.value=0;voiceReader?.port.postMessage('clear');stopHealth();paint();return;}
  wantListen=true;await playRemote();paint();
 };
 addEventListener('pagehide',()=>{close();stopVoice();void voiceCtx?.close().catch(()=>{});});
 const refresh=(state,rejoin=false)=>{
  const next=(state?.webrtcPilot||state?.chatPilot)&&['artist','engineer'].includes(state.role)?state.role:null;direct=!!state?.webrtcPilot;
  if(role!==next||rejoin){close();stopVoice();role=next;wantListen=true;playBlocked=false;audioFailed=false;remote.muted=false;remote.autoplay=true;messages.replaceChildren();sent.clear();unread=0;badge.hidden=true;chatPanel.hidden=true;chat.setAttribute('aria-expanded','false');}
  role=next;dialog.hidden=!role;if(!role&&voiceCtx){const context=voiceCtx;voiceCtx=voiceReader=voiceGain=voiceModule=null;void context.close().catch(()=>{});}if(role)startVoice();if(role&&!ws&&!retryTimer){retryBudget=1;startConnection();}paint();
 };
 refresh.armOutput=armOutput;return refresh;
}

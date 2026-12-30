// Private direct WebRTC pilot. Separate from the Stage audio graph and dry PCM takes.
export function installRoomRtcPilot({menu,announce}){
 const button=document.createElement('button');button.type='button';button.hidden=true;button.textContent='Room Talkback / Monitor';menu.append(button);
 const dialog=document.createElement('dialog');dialog.className='export-dialog';dialog.setAttribute('aria-label','Remote room talkback');
 dialog.innerHTML='<div class="outputbody"><h2>Room Talkback / Monitor</h2><p>Optional peer audio only. Never included in saved takes or exports. Connect first, then choose microphone and monitor separately.</p><p data-status role="status">Disconnected.</p><p data-health aria-live="off" hidden></p><button type="button" data-connect>Connect</button> <button type="button" data-mic disabled>Enable microphone</button> <button type="button" data-listen disabled>Enable monitor</button> <button type="button" data-close>Close and disconnect</button><audio data-remote hidden></audio></div>';
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),status=$('[data-status]'),connect=$('[data-connect]'),mic=$('[data-mic]'),listen=$('[data-listen]'),remote=$('[data-remote]'),health=$('[data-health]');
 let role=null,ws=null,pc=null,stream=null,wantListen=false,timer=null,connectTimer=null,epoch=0,peer=false,pending=[],chain=Promise.resolve(),micRequest=0,healthTimer=null,healthBusy=false,healthEpoch=0,retryTimer=null,retryBudget=0;
 function message(text){status.textContent=text;announce?.(text);}
 function paint(){
  button.textContent=pc?.connectionState==='connected'?'Room Talkback · connected':ws||retryTimer?'Room Talkback · waiting':'Room Talkback / Monitor';
  connect.textContent=ws||retryTimer?'Disconnect':'Connect';
  mic.disabled=!ws||!peer||!pc||!pc.getTransceivers().length;
  mic.textContent=stream?'Mute microphone':'Enable microphone';
  listen.disabled=!ws;listen.textContent=wantListen?'Mute monitor':'Enable monitor';
  mic.setAttribute('aria-pressed',String(!!stream));listen.setAttribute('aria-pressed',String(wantListen));
 }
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
  micRequest++;const retiring=stream;stream=null;
  retiring?.getTracks().forEach(t=>t.stop());
  const sender=pc?.getTransceivers()[0]?.sender;
  if(sender)void sender.replaceTrack(null).catch(()=>{});
  paint();
 }
 function clearPeer(){
  clearTimeout(connectTimer);connectTimer=null;wantListen=false;stopHealth();stopMic();const old=pc;pc=null;pending=[];
  if(old){old.onicecandidate=old.ontrack=old.onconnectionstatechange=null;old.close();}
  remote.pause();remote.srcObject=null;
  paint();
 }
 function disconnect(){
  epoch++;peer=false;wantListen=false;clearInterval(timer);timer=null;clearPeer();
  const old=ws;ws=null;if(old){old.onmessage=old.onclose=old.onerror=null;old.close();}
  paint();
 }
 function close(){
  clearTimeout(retryTimer);retryTimer=null;retryBudget=0;disconnect();message('Room talkback disconnected.');
 }
 function retryConnection(reason){
  if(!role||!dialog.open||retryBudget<=0){close();message(reason+' Connect again to retry.');return;}
  retryBudget--;const expectedRole=role;disconnect();const g=epoch;
  retryTimer=setTimeout(()=>{retryTimer=null;if(g===epoch&&dialog.open&&role===expectedRole)startConnection();else paint();},750);
  paint();message(reason+' Retrying once. Microphone and monitor are off.');
 }
 function emit(v){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(v));}
 function createPeer(engineer){
  if(pc)return pc;
  // No public STUN/TURN, no externally delivered credentials. Cross-network NAT
  // traversal deliberately excluded from this private pilot; report failure.
  const p=pc=new RTCPeerConnection({iceServers:[]});
  if(engineer)p.addTransceiver('audio',{direction:'sendrecv'});
  connectTimer=setTimeout(()=>{if(pc===p&&p.connectionState!=='connected'){clearPeer();message('No direct peer route. Disconnect and Connect to retry. Internet relays are not enabled.');}},12000);
  p.onicecandidate=e=>{if(pc===p&&e.candidate)emit({action:'ice',candidate:e.candidate.toJSON()});};
  p.ontrack=e=>{
   if(pc!==p)return;
   remote.srcObject=new MediaStream([e.track]);
   if(wantListen)void remote.play().then(()=>{if(pc===p&&wantListen)startHealth(p);}).catch(()=>{wantListen=false;stopHealth();paint();message('Tap Enable monitor to hear peer audio.');});
  };
  p.onconnectionstatechange=()=>{
   if(pc!==p)return;
   if(p.connectionState==='connected'){clearTimeout(connectTimer);connectTimer=null;message('Direct peer audio connected. Microphone and monitor are optional.');}
   if(p.connectionState==='failed'||p.connectionState==='disconnected'){retryConnection('Direct peer connection interrupted.');}
   paint();
  };
  paint();return p;
 }
 async function flush(p){for(const c of pending.splice(0)){if(pc!==p)return;await p.addIceCandidate(c);}}
 async function handle(v,g){
  if(g!==epoch)return;
  if(v.action==='ready'){
   if(v.role!==role){close();return;}
   peer=!!v.peer;
  }else if(v.action==='peer')peer=!!v.present;
  if(v.action==='ready'||v.action==='peer'){
   if(!peer){clearPeer();message('Connected to private room; waiting for peer to opt in.');return;}
   if(role==='engineer'&&!pc){
    const p=createPeer(true);await p.setLocalDescription(await p.createOffer());
    if(g===epoch&&p===pc)emit({action:'offer',sdp:p.localDescription.sdp});
   }
   message('Peer opted in. Establishing direct audio…');paint();return;
  }
  if(v.action==='offer'&&role==='artist'&&peer){
   const p=createPeer(false);
   await p.setRemoteDescription({type:'offer',sdp:v.sdp});await flush(p);
   if(g!==epoch||p!==pc)return;
   await p.setLocalDescription(await p.createAnswer());
   if(g===epoch&&p===pc)emit({action:'answer',sdp:p.localDescription.sdp});paint();
  }else if(v.action==='answer'&&role==='engineer'&&pc){
   const p=pc;await p.setRemoteDescription({type:'answer',sdp:v.sdp});await flush(p);
  }else if(v.action==='ice'&&peer){
   if(pc?.remoteDescription)await pc.addIceCandidate(v.candidate);
   else if(pending.length<64)pending.push(v.candidate);
  }
 }
 function startConnection(){
  if(!role||typeof RTCPeerConnection!=='function'){message('WebRTC unavailable in this browser.');return;}
  const g=++epoch,w=ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/mix-stage/api/room/rtc');
  message('Connecting to private room…');paint();
  w.onopen=()=>{if(ws===w){timer=setInterval(()=>emit({action:'ping'}),10000);paint();}};
  w.onmessage=e=>{
   if(ws!==w)return;
   chain=chain.then(()=>handle(JSON.parse(e.data),g)).catch(()=>{if(ws===w)retryConnection('Peer signaling failed.');});
  };
  w.onclose=w.onerror=()=>{if(ws===w)retryConnection('Room signaling interrupted.');};
 }
 connect.onclick=()=>{if(ws||retryTimer){close();return;}retryBudget=1;startConnection();};
 mic.onclick=async()=>{
  if(stream){stopMic();return;}
  const request=++micRequest,p=pc,g=epoch;
  mic.disabled=true;
  try{
   const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false});
   if(request!==micRequest||g!==epoch||p!==pc||!peer||!ws){s.getTracks().forEach(t=>t.stop());return;}
   const track=s.getAudioTracks()[0],sender=p.getTransceivers()[0]?.sender;
   if(!track||!sender){s.getTracks().forEach(t=>t.stop());return;}
   stream=s;await sender.replaceTrack(track);
   track.onended=()=>{if(stream===s){stopMic();message('Microphone stopped.');}};
  }catch{if(request===micRequest){stopMic();message('Microphone permission unavailable. You can still choose monitor.');}}
  finally{if(request===micRequest)paint();}
 };
 listen.onclick=async()=>{
  if(wantListen){wantListen=false;remote.pause();stopHealth();paint();return;}
  wantListen=true;
  if(remote.srcObject)try{await remote.play();if(pc&&wantListen)startHealth(pc);}catch{wantListen=false;stopHealth();message('Tap Enable monitor to grant playback.');}
  paint();
 };
 function open(){if(!dialog.open)dialog.show();paint();}
 button.onclick=open;
 $('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',close);addEventListener('pagehide',close);
 return state=>{
  const next=state?.webrtcPilot&&['artist','engineer'].includes(state.role)?state.role:null;
  if(role!==next&&(ws||retryTimer))close();role=next;button.hidden=!role;
 };
}

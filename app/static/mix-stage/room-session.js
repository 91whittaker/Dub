const ROOT='/mix-stage/api/room',HASH='#dub-room=';
function tokenFromLink(value){
 const code=value.trim().toUpperCase();
 if(/^[2-9A-HJ-NP-Z]{5}$/.test(code))return code;
 const u=new URL(value,location.href);
 if(u.origin!==location.origin||u.pathname!=='/mix-stage/'||!/^#dub-room=(?:[\w-]{24}\.[\w-]{43}|[2-9A-HJ-NP-Z]{5})$/i.test(u.hash))throw Error('Use a Mix Stage invite from the engineer.');
 return u.hash.slice(HASH.length);
}
const api=async (name,body)=>{
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
 try{
  const r=await fetch(ROOT+'/'+name,{cache:'no-store',signal:controller.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const j=await r.json();if(!r.ok)throw Error(typeof j.detail==='string'?j.detail:'Check your room access and try again.');return j;
 }catch(e){
  if(controller.signal.aborted||e instanceof TypeError||e instanceof SyntaxError)throw Error('Room service did not respond. Try again.');
  throw e;
 }finally{clearTimeout(timeout);}
};
export async function installRoomSession({prepareArtistTrack,acquireRoomMic}){
 const menu=document.querySelector('#commands-file'),bar=document.querySelector('.command-bar');if(!menu||!bar)return;
 let role=null,mode,ws,ctx,player,cap,source,media,releaseRoomMic=null,peer=false,attempt=0,ping;
 const dlg=document.createElement('dialog');dlg.setAttribute('aria-label','Mix Stage session');
 dlg.innerHTML='<div class="mixhead"><h2>Mix Stage session</h2><button type="button" data-hide>Close</button></div><div class="outputbody"><p role="status"></p><form><label><span></span><input required></label><button type="submit"></button></form><p><button type="button" data-copy hidden>Copy artist link</button></p><div data-voice hidden><p>Talkback is separate from the recorded take. Use headphones. Each device keeps its own timeline and projects in this test.</p><button type="button" data-listen>Join voice</button> <button type="button" data-mic disabled>Enable microphone</button> <button type="button" data-leave>Leave voice</button></div></div>';
 document.body.append(dlg);
 const q=s=>dlg.querySelector(s),status=q('[role=status]'), form=q('form'),input=q('input'),copy=q('[data-copy]'),v=q('[data-voice]'),mic=q('[data-mic]'),listen=q('[data-listen]');
 let artistLink='',artistCode='',hosting=false,artistTrack='';
 function visible(m){
  mode=m;form.hidden=m!=='Join Session';v.hidden=m!=='Voice';copy.hidden=!(m==='Voice'&&role==='engineer'&&artistLink);
  input.readOnly=false;input.value='';input.type='text';input.autocomplete='off';input.maxLength=240;
  q('h2').textContent=m==='Voice'?(role==='engineer'?'Hosted session':'Room voice'):m==='Hosting'?'Host Session':m;
  q('label span').textContent='Artist invite link or five-character code';q('[type=submit]').hidden=false;q('[type=submit]').textContent='Join Session';
  status.textContent=m==='Hosting'?'Creating your room…':m==='Voice'?(role==='engineer'&&artistCode?'Room code: '+artistCode:peer?'Other side connected':role==='artist'&&artistTrack?artistTrack+' is armed. Record when ready, or join voice for talkback.':role+' · join voice when ready'):'Enter the code your host sent.';
  if(!dlg.open)dlg.showModal();
 }
 async function hostRoom(){
  if(hosting)return;hosting=true;visible('Hosting');
  try{
   const data=await api('host',{});
   if(!dlg.open||mode!=='Hosting')return;
   if(role!=='engineer'||artistCode&&artistCode!==data.artistCode)leave();
   role=data.role;artistLink=data.artistLink;artistCode=data.artistCode;vb.hidden=false;visible('Voice');
  }catch(e){
   if(dlg.open&&mode==='Hosting')status.textContent=e.message;
  }finally{hosting=false;}
 }
 function add(name,open){const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=open;return b;}
 menu.prepend(add('Host Session',hostRoom),add('Join Session',()=>visible('Join Session')));
 const vb=document.createElement('button');vb.type='button';vb.textContent='Room Voice';vb.className='menu-trigger';vb.hidden=!role;vb.onclick=()=>visible('Voice');bar.append(vb);
 q('[data-hide]').onclick=()=>dlg.close();
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(artistLink);status.textContent='Room code: '+artistCode+' · artist link copied.';}
  catch{form.hidden=false;input.readOnly=true;input.value=artistLink;q('label span').textContent='Artist link';q('[type=submit]').hidden=true;input.select();status.textContent='Room code: '+artistCode+' · copy the selected artist link.';}
 };
 form.onsubmit=async e=>{
  e.preventDefault();const b=q('[type=submit]');if(mode!=='Join Session'||b.hidden||b.disabled)return;b.disabled=true;
  try{
   const data=await api('join',{token:tokenFromLink(input.value)});
   joined(data);
  }catch(e){status.textContent=e.message;}finally{b.disabled=false;}
 };

 function joined(data){
  leave();role=data.role;artistLink=artistCode='';vb.hidden=false;
  artistTrack=role==='artist'?prepareArtistTrack?.()||'':'';
  visible('Voice');
 }
 function mute(){
  attempt++;if(cap)cap.port.onmessage=null;cap?.disconnect();source?.disconnect();
  const release=releaseRoomMic;releaseRoomMic=null;cap=source=media=null;release?.();mic.textContent='Enable microphone';mic.disabled=!peer;
 }
 function leave(){
  peer=false;mute();clearInterval(ping);ping=null;player?.port.postMessage('clear');
  const old=ws;ws=null;old?.close();listen.disabled=false;
 }
 listen.onclick=async()=>{
  if(ws||!role)return;listen.disabled=true;
  try{
   ctx??=new AudioContext({latencyHint:'interactive'});await ctx.resume();
   if(!player){await ctx.audioWorklet.addModule('./room-voice-worklet.js');player=new AudioWorkletNode(ctx,'dub-room-read',{numberOfInputs:0,outputChannelCount:[1]});player.connect(ctx.destination);}
   const url=new URL(ROOT+'/voice',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';
   const socket=ws=new WebSocket(url);socket.binaryType='arraybuffer';
   socket.onopen=()=>{if(ws===socket)ping=setInterval(()=>{if(socket.readyState===WebSocket.OPEN)socket.send('ping');},6000);};
   socket.onclose=()=>{if(ws===socket){leave();status.textContent='Voice disconnected. Rejoin voice to try again. Your local take is unchanged.';}};
   socket.onmessage=({data})=>{
    if(ws!==socket)return;
    if(data instanceof ArrayBuffer){if(peer&&ctx.state==='running'&&data.byteLength===640)player.port.postMessage(data,[data]);return;}
    const payload=JSON.parse(data);
    if(payload.action==='relay-ready'||payload.action==='relay-peer'){
     peer=payload.action==='relay-ready'?payload.peer:payload.present;
     if(!peer){mute();player.port.postMessage('clear');}
     mic.disabled=!peer;status.textContent=peer?'Other side connected.':'Waiting for the other side to join voice.';
    }
   };
   status.textContent='Connecting voice…';
  }catch(e){leave();status.textContent=e.message;}
 };
 mic.onclick=async()=>{
  if(media){mute();return;}if(!peer||!ws)return;
  const id=++attempt,socket=ws;let stream,release;
  mic.disabled=true;
  try{
   const ready=ctx.resume();
   const local=acquireRoomMic?.();
   if(local){({stream,release}=await local);}
   else{
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
    release=()=>stream.getTracks().forEach(t=>t.stop());
   }
   await ready;if(id!==attempt||socket!==ws||!peer){release?.();return;}
   media=stream;releaseRoomMic=release;
   source=ctx.createMediaStreamSource(stream);cap=new AudioWorkletNode(ctx,'dub-room-send',{outputChannelCount:[1]});
   cap.port.onmessage=({data})=>{if(ws===socket&&peer&&socket.readyState===WebSocket.OPEN&&socket.bufferedAmount<2560)socket.send(data);};
   source.connect(cap).connect(ctx.destination);for(const t of stream.getAudioTracks())t.addEventListener('ended',()=>{if(media===stream)mute();},{once:true});
   mic.textContent='Mute microphone';status.textContent='Room mic on.';
  }catch(e){if(media===stream&&stream)mute();else release?.();if(id===attempt||socket===ws)status.textContent=e.message;}
  finally{mic.disabled=!peer;}
 };
 q('[data-leave]').onclick=()=>{leave();status.textContent='Left voice. Local recording is unchanged.';};
 addEventListener('pagehide',leave);
 async function joinFromHash(){
  if(!location.hash.startsWith(HASH))return;
  const fragment=location.href;history.replaceState(null,'',location.pathname+location.search);
  try{const data=await api('join',{token:tokenFromLink(fragment)});joined(data);}
  catch(e){visible('Join Session');status.textContent=e.message;}
 }
 addEventListener('hashchange',()=>void joinFromHash());
 if(location.hash.startsWith(HASH))await joinFromHash();
 else{
  try{const state=await api('state');if(!role&&state.role){role=state.role;vb.hidden=false;}}catch{/* File commands remain available and retry on use. */}
 }
}

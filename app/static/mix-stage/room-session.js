import {installRoomMediaPilot} from './room-media-pilot.js?v=room-engineer-owner1';
import {installRoomRtcPilot} from './room-webrtc-pilot.js?v=online-sessions-finish1';
const ROOT='/mix-stage/api/room',HASH='#dub-room=';
function tokenFromLink(value){
 const code=value.trim().toUpperCase();
 if(/^[2-9A-HJ-NP-Z]{5}$/.test(code))return code;
 const u=new URL(value,location.href);
 if(u.origin!==location.origin||u.pathname!=='/mix-stage/'||!/^#dub-room=(?:[\w-]{24}\.[\w-]{43}|[2-9A-HJ-NP-Z]{5})$/i.test(u.hash))throw Error('Use a Mix Stage invite from the engineer.');
 return u.hash.slice(HASH.length);
}
const api=async (name,body)=>{
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),body?45000:6000);
 try{
  const r=await fetch(ROOT+'/'+name,{cache:'no-store',signal:controller.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const j=await r.json();if(!r.ok)throw Error(typeof j.detail==='string'?j.detail:'Check your room access and try again.');return j;
 }catch(e){
  if(controller.signal.aborted||e instanceof TypeError||e instanceof SyntaxError)throw Error('Room service did not respond. Try again.');
  throw e;
 }finally{clearTimeout(timeout);}
};
// A revoked/expired artist has no session seat even if an old socket is
// retrying. Only a successful state response may clear local role controls;
// transient network failures leave the existing local audio untouched.
export function makeSeatStatusWatch({read,expired,delay=()=>document.hidden?5000:1500,setTimer=setTimeout,clearTimer=clearTimeout}){
 let generation=0,timer=null;
 function stop(){generation++;if(timer!==null)clearTimer(timer);timer=null;}
 function start(role){
  stop();if(role!=='artist')return;const expected=generation;
  async function check(){
   timer=null;try{
    const state=await read();if(expected!==generation)return;
    if(state&&Object.hasOwn(state,'role')&&state.role!==role){stop();expired();return;}
   }catch{/* Failed reads do not prove a seat ended. */}
   if(expected===generation)timer=setTimer(check,delay());
  }
  timer=setTimer(check,delay());
 }
 return {start,stop};
}

export async function installRoomSession({prepareArtistTrack,setRole,announce,printSelected,acceptClip,matchGuide,canAcceptGuide,canAcceptTake,ensureTakeDurable,markSentTake}={}){
 const menu=document.querySelector('#commands-sessions');if(!menu)return;
 const dlg=document.createElement('dialog');dlg.id='dub-room-dialog';dlg.className='export-dialog';
 dlg.setAttribute('aria-labelledby','dub-room-title');
 dlg.innerHTML='<div class="outputbody room-invite-body"><div class="room-invite-head"><h2 id="dub-room-title"></h2><button data-close type="button" aria-label="Close session panel">×</button></div><code class="room-invite-code" hidden></code><p class="room-invite-message" role="status" hidden></p><button type="button" data-copy hidden>Copy link</button><input data-copy-fallback type="url" readonly aria-label="Invite link" hidden><form hidden><label>Room code or invite link<input required maxlength="240" autocomplete="off" autocapitalize="characters"></label><button type="submit">Join Session</button></form></div>';
 document.body.append(dlg);
 const alert=document.createElement('output');alert.className='room-join-toast';alert.setAttribute('role','status');alert.hidden=true;document.body.append(alert);
 const q=s=>dlg.querySelector(s),title=q('h2'),code=q('code'),note=q('p'),form=q('form'),input=q('form input'),copy=q('[data-copy]'),fallback=q('[data-copy-fallback]');
 let invite=null,inviteUntil=0,phase='',busy=false,poll=null,presence=0,toastTimer,notifiedCode='',activeRole=null;
 const leaveButton=document.createElement('button');leaveButton.type='button';leaveButton.id='roomLeaveSession';leaveButton.textContent='Leave Session';leaveButton.title='Leave the private room; keep local audio';leaveButton.hidden=true;document.querySelector('#rec')?.insertAdjacentElement('afterend',leaveButton);
 function applySeat(role){activeRole=['artist','engineer'].includes(role)?role:null;leaveButton.hidden=!activeRole;revokeButton.hidden=activeRole!=='engineer';setRole?.(activeRole);seatStatus.start(activeRole);}
 const revokeButton=document.createElement('button');revokeButton.type='button';revokeButton.id='roomRevokeArtist';revokeButton.textContent='Revoke Artist';revokeButton.title='Remove the artist seat and rotate the invite code';revokeButton.hidden=true;leaveButton.insertAdjacentElement('afterend',revokeButton);
 revokeButton.onclick=async()=>{if(busy||activeRole!=='engineer')return;busy=true;revokeButton.disabled=true;try{invite=await api('revoke',{});inviteUntil=Date.now()+Math.max(0,invite.validForSeconds)*1000;notifiedCode='';watchPresence(invite.validForSeconds);notify('Artist seat revoked. New invite code '+invite.artistCode+'.');}catch(e){notify(e.message);}finally{busy=false;revokeButton.disabled=false;}};
 leaveButton.onclick=async()=>{if(busy||!activeRole)return;busy=true;leaveButton.disabled=true;try{await api('leave',{});stopPresence();invite=null;inviteUntil=0;refreshRtc({role:null,webrtcPilot:false,chatPilot:false},true);refreshMedia.seat?.('');applySeat(null);notify('Left the room. Local audio is kept.');}catch(e){notify(e.message);}finally{busy=false;leaveButton.disabled=false;}};
 q('[data-close]').onclick=()=>dlg.close();
 function message(value){
  note.textContent=value??'';note.hidden=!value;
 }
 function notify(value){
  announce?.(value);alert.textContent=value;alert.hidden=false;clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{alert.hidden=true;alert.textContent='';},3800);
 }
 function show(mode){
  phase=mode;const isHost=mode==='hosting'||mode==='host';
  title.textContent=isHost?'Host Session':'Join Session';
  form.hidden=isHost;code.hidden=copy.hidden=mode!=='host';fallback.hidden=true;
  code.textContent=mode==='host'?invite.artistCode:'';
  message(mode==='hosting'?'Creating your room…':'');
  if(!dlg.open)dlg.showModal();
  if(!isHost)input.focus({preventScroll:true});
 }
 function stopPresence(){
  presence++;clearTimeout(poll);poll=null;
 }
 function watchPresence(seconds){
  stopPresence();
  const check=presence,deadline=Date.now()+Math.max(0,seconds)*1000;
  async function read(){
   if(check!==presence)return;
   try{
    const state=await api('state');
    if(check!==presence)return;
    if(state.role!=='engineer'){
     stopPresence();inviteUntil=0;if(dlg.open&&phase==='host')message('Room expired. Open Host Session to start a new one.');
     return;
    }
    if(state.artistJoined&&invite?.artistCode!==notifiedCode){
     notifiedCode=invite?.artistCode;
     stopPresence();
     if(dlg.open&&phase==='host')dlg.close();
     notify('Artist joined the session');
     return;
    }
   }catch{/* Retry a transient status failure without hiding the code. */}
   if(check!==presence)return;
   if(Date.now()<deadline)poll=setTimeout(read,document.hidden?3000:450);
   else{stopPresence();inviteUntil=0;if(dlg.open&&phase==='host')message('Room expired. Open Host Session to start a new one.');}
  }
  void read();
 }
 async function host(){
  refreshRtc.armOutput?.();if(busy){if(invite&&Date.now()<inviteUntil)show('host');else if(phase==='hosting')show('hosting');return;}
  if(invite&&Date.now()<inviteUntil){show('host');return;}
  busy=true;show('hosting');
  try{
   invite=await api('host',{});inviteUntil=Date.now()+Math.max(0,invite.validForSeconds)*1000;
   if(dlg.open&&phase==='hosting')show('host');
   watchPresence(invite.validForSeconds);
   applySeat('engineer');refreshMedia.seat?.('engineer');void api('state').then(s=>refreshRtc(s,true)).catch(()=>{});
  }catch(e){if(dlg.open&&phase==='hosting')message(e.message);}
  finally{busy=false;}
 }
 async function join(value){
  refreshRtc.armOutput?.();if(busy)return;busy=true;
  const submit=q('[type=submit]');submit.disabled=true;
  try{
   await api('join',{token:tokenFromLink(value)});
   applySeat('artist');
   stopPresence();invite=null;inviteUntil=0;
   const track=await prepareArtistTrack?.();
   if(dlg.open&&phase==='join')dlg.close();
   notify('Joined the session.'+(track?' '+track+' is armed.':''));
   refreshMedia.seat?.('artist');void api('state').then(s=>refreshRtc(s,true)).catch(()=>{});
  }catch(e){if(!dlg.open)show('join');message(e.message);}
  finally{busy=false;submit.disabled=false;}
 }
 function button(label,action){
  const el=document.createElement('button');el.type='button';el.textContent=label;el.onclick=action;return el;
 }
 menu.prepend(button('Host Session',host),button('Join Session',()=>{if(!busy){input.value='';show('join');}}));
 const refreshRtc=installRoomRtcPilot({menu,announce});
 const refreshMedia=printSelected&&acceptClip?installRoomMediaPilot({menu,announce,printSelected,acceptClip,matchGuide,canAcceptGuide,canAcceptTake,ensureTakeDurable,markSentTake}):{};
 const seatStatus=makeSeatStatusWatch({read:()=>api('state'),expired:()=>{
  // Close only room communication/transfer, not the local DAW recording,
  // clips or transport. No permission request or re-arm is made here.
  stopPresence();invite=null;inviteUntil=0;refreshRtc({role:null,webrtcPilot:false,chatPilot:false},true);refreshMedia.seat?.('');applySeat(null);notify('Your room seat ended. Local audio is kept.');
 }});

 dlg.addEventListener('click',e=>{
  if(e.target!==dlg)return;
  const r=dlg.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
 });
 copy.onclick=async()=>{
  if(!invite)return;
  try{
   await navigator.clipboard.writeText(invite.artistLink);
   if(dlg.open&&phase==='host')message('Link copied.');
  }catch{
   if(!dlg.open||phase!=='host')return;
   fallback.hidden=false;fallback.value=invite.artistLink;fallback.focus();fallback.select();
   message('Copy the selected invite link.');
  }
 };
 form.onsubmit=e=>{e.preventDefault();if(phase==='join')void join(input.value);};
 addEventListener('pagehide',()=>{stopPresence();seatStatus.stop();});
 if(location.hash.startsWith(HASH)){
  const fragment=location.href;history.replaceState(null,'',location.pathname+location.search);
  void join(fragment);
 }else void api('state').then(s=>{applySeat(s.role);refreshRtc(s);if(s.role){refreshMedia.seat?.(s.role);if(s.role==='artist')void prepareArtistTrack?.();}}).catch(()=>{});
 return refreshMedia;
}

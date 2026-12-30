/* Same-room metadata only. Local audio and project files stay local. */
const ROOT='/mix-stage/api/room/collaboration';
const LABEL={artist:'Artist',engineer:'Engineer'};
export function installRoomCollaboration({seat,guide,read,apply,applyMix,unlock,announce,scale}){
 if(!seat||!guide||!read||!apply||!scale)return;
 const id=Array.from(crypto.getRandomValues(new Uint8Array(18)),x=>x).map(x=>String.fromCharCode(x)).join('');
 const client=btoa(id).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 let role='',state=null,follow=false,busy=false,dead=false,timer=0,action=null,seenSequence=0,prior=null,remote=false,peerKnown=false,peerOnline=false,mixPrior=new Map(),seenMix=new Map();
 const nav=document.querySelector('.command-bar'),sc=document.querySelector('#scroll'),ticks=document.querySelector('#ticks');if(!nav||!sc||!ticks)return;
 const panel=document.createElement('div');panel.id='dubRoomCollab';panel.hidden=true;
 panel.setAttribute('aria-label','Shared session control');
 panel.innerHTML='<output role="status" aria-live="polite"></output><button type="button" data-control hidden></button><button type="button" data-follow aria-pressed="false">Enable shared controls</button>';
 nav.append(panel);
 const text=panel.querySelector('output'),control=panel.querySelector('[data-control]'),followBtn=panel.querySelector('[data-follow]');
 const style=document.createElement('style');style.textContent=`
 #dubRoomCollab:not([hidden]){display:flex;gap:5px;align-items:center;min-width:0;padding:2px 5px;border:1px solid var(--grid-bar);border-radius:5px;font:600 10px/1.25 system-ui}
 #dubRoomCollab button{font:600 10px/1.25 system-ui;min-height:26px;padding:3px 6px}
 #dubRoomCollab output{max-width:20ch;white-space:normal}
 #scroll[data-room-engineer] :is(.lane,.masterLane,.aux-return-lane)::before,#scroll[data-room-artist] :is(.lane,.masterLane,.aux-return-lane)::after{content:'';position:absolute;inset-block:0;left:0;width:1px;pointer-events:none;z-index:7}
 #scroll[data-room-engineer] :is(.lane,.masterLane,.aux-return-lane)::before{transform:translate3d(var(--room-engineer-x),0,0);background:#29b8e6}
 #scroll[data-room-artist] :is(.lane,.masterLane,.aux-return-lane)::after{transform:translate3d(var(--room-artist-x),0,0);background:#e8a74c}
 .room-cursor-label{position:absolute;top:0;left:0;pointer-events:none;font:700 9px/1.2 system-ui;z-index:8;padding:2px 4px;color:#111;border-radius:2px;white-space:nowrap}
 .room-cursor-label[data-role=engineer]{background:#29b8e6;transform:translate3d(var(--room-engineer-x),0,0)}
 .room-cursor-label[data-role=artist]{background:#e8a74c;top:12px;transform:translate3d(var(--room-artist-x),0,0)}
 :root[data-finish=pearl] #scroll[data-room-engineer] :is(.lane,.masterLane,.aux-return-lane)::before{background:#00789f}
 :root[data-finish=pearl] #scroll[data-room-artist] :is(.lane,.masterLane,.aux-return-lane)::after{background:#a45a00}`;
 document.head.append(style);
 function clearCursors(){
  for(const name of Object.keys(LABEL))sc.removeAttribute('data-room-'+name);
  ticks.querySelectorAll('.room-cursor-label').forEach(el=>el.remove());
 }
 function paintCursors(){
  const local=read(),ready=state?.ready&&guide()===state.guide;
  for(const name of Object.keys(LABEL)){
   const participant=state?.participants?.find(p=>p.role===name);
   const time=ready&&participant?.ready?(name===role?local.cursor:participant.cursor):null;
   const x=Number.isFinite(time)?time*scale():NaN;
   const visible=Number.isFinite(x)&&x>=sc.scrollLeft-.25&&x<sc.scrollLeft+sc.clientWidth;
   sc.toggleAttribute('data-room-'+name,visible);
   let label=ticks.querySelector('.room-cursor-label[data-role='+name+']');
   if(!visible){label?.remove();continue;}
   sc.style.setProperty('--room-'+name+'-x',x.toFixed(3)+'px');
   if(!label){label=document.createElement('span');label.className='room-cursor-label';label.dataset.role=name;ticks.append(label);}
   label.textContent=LABEL[name]+(name===role?' (you)':'');
  }
 }
 const resize=new ResizeObserver(paintCursors);resize.observe(ticks);
 sc.addEventListener('scroll',paintCursors,{passive:true});
 function sync(){
  panel.hidden=!role;
  followBtn.setAttribute('aria-pressed',String(follow));
  followBtn.textContent=follow?'Disable shared controls':'Enable shared controls';
  followBtn.disabled=!state?.paired;
  control.hidden=true;
  if(!state){text.textContent=LABEL[role]+' · connecting';clearCursors();return;}
  const peer=state.participants.find(p=>p.role!==role);
  text.textContent=!peer?'Waiting for '+LABEL[role==='artist'?'engineer':'artist'].toLowerCase():!state.paired?'Both seats need shared beat':LABEL[state.controller]+' controls transport';
  if(state.paired){
   control.hidden=false;
   if(role==='engineer'){
    control.textContent=state.controller===role?'Release control':state.requested?'Request pending':'Request control';
    control.disabled=state.requested&&state.controller!==role;
   }else{
    control.hidden=!state.requested&&state.controller!=='engineer';
    control.disabled=false;control.textContent=state.controller==='engineer'?'Take back control':'Allow engineer';
   }
  }
  paintCursors();
 }
 function requestAction(a){if(action||!state)return;action={action:a,revision:state.revision};void beat();}
 control.onclick=()=>{
  if(state.controller===role&&role==='engineer')requestAction('revoke');
  else if(role==='engineer')requestAction('request');
  else if(state.controller==='engineer')requestAction('revoke');
  else if(state.requested)requestAction('grant');
 };
 followBtn.onclick=async()=>{
  if(follow){follow=false;prior=null;mixPrior.clear();sync();return;}
  if(!state?.paired)return;
  try{await unlock?.();if(!state?.paired)return;follow=true;seenSequence=Math.max(seenSequence,state.transport?.sequence??0);prior=null;mixPrior.clear();sync();}
  catch{announce?.('Press Play locally to unlock your audio, then follow transport.');}
 };
 async function send(payload,keepalive=false){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),2200);
  try{
   const res=await fetch(ROOT,{method:'POST',cache:'no-store',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal,keepalive});
   if(!res.ok)throw Error('room '+res.status);return await res.json();
  }finally{clearTimeout(timeout);}
 }
 function changeRole(next){
  role=next;state=null;follow=false;action=null;prior=null;seenSequence=0;peerKnown=false;peerOnline=false;mixPrior.clear();seenMix.clear();clearCursors();sync();
 }
 async function beat(){
  if(dead||busy)return;
  clearTimeout(timer);
  const next=seat()??'';
  if(next!==role)changeRole(next);
  if(!role){timer=setTimeout(beat,650);return;}
  busy=true;
  try{
   const local=read(),g=guide(),payload={client,action:'presence',guide:g,cursor:g&&Number.isFinite(local.cursor)?Math.max(0,Math.min(86400,local.cursor)):null};
   const queued=action;action=null;
   if(queued)Object.assign(payload,queued);
   else if(follow&&state?.paired&&state.controller===role&&!remote&&local.safe&&g===state.guide){
    const stamp=[local.epoch,local.running].join(':');
    if(prior!==null&&stamp!==prior){Object.assign(payload,{action:'transport',revision:state.revision,position:Math.max(0,Math.min(86400,local.position)),running:!!local.running});}
    prior=stamp;
    // One bounded strip update per poll. Stable media IDs only; no arbitrary
    // project, plugin, routing or file state is transferred.
    if(payload.action==='presence'){
     for(const strip of local.mix??[]){
      const key=JSON.stringify(strip),previous=mixPrior.get(strip.id);
      if(previous!==undefined&&previous!==key){
       Object.assign(payload,{action:'mix',revision:state.revision,strip});
       mixPrior.set(strip.id,key);break;
      }
      mixPrior.set(strip.id,key);
     }
    }
   }else{prior=null;mixPrior.clear();}
   const nextState=await send(payload);if(dead||seat()!==role)return;
   const peer=nextState.participants.some(p=>p.role!==role);
   if(peer&&!peerOnline&&peerKnown)announce?.(LABEL[role==='artist'?'engineer':'artist']+' rejoined the session');
   if(!peer&&peerOnline){announce?.('Peer disconnected. Local audio stays local.');follow=false;}
   peerKnown ||= peer;peerOnline=peer;
   if(state?.revision!==nextState.revision){prior=null;mixPrior.clear();}
   if(!nextState.paired)follow=false;
   state=nextState;sync();
   if(follow&&state.paired){
    for(const strip of state.mix??[]){
     if((seenMix.get(strip.id)??0)>=strip.sequence)continue;
     if(strip.by===role){seenMix.set(strip.id,strip.sequence);continue;}
     if(await applyMix?.(strip)){seenMix.set(strip.id,strip.sequence);mixPrior.clear();}
    }
   }
   const cmd=state.transport;
   if(cmd&&cmd.sequence>seenSequence){
    seenSequence=cmd.sequence;
    if(follow&&cmd.by!==role&&state.paired&&cmd.guide===guide()&&read().safe){
     // Server-monotonic command age gives a bounded local follow estimate,
     // not a guarantee of sample synchronization over the Internet.
     if(cmd.ageMs<2500){
      remote=true;try{await apply(cmd);}finally{remote=false;prior=null;}
     }
    }
   }
  }catch(e){
   // A conflict or expired credential may never leave active controls stale.
   state=null;follow=false;prior=null;mixPrior.clear();clearCursors();sync();
  }finally{busy=false;if(!dead)timer=setTimeout(beat,document.hidden?1100:450);}
 }
 addEventListener('pagehide',()=>{
  dead=true;clearTimeout(timer);if(role)void send({client,action:'leave'},true).catch(()=>{});clearCursors();
 });
 addEventListener('pageshow',()=>{if(dead){dead=false;changeRole('');void beat();}});
 void beat();
 return {paint:paintCursors};
}

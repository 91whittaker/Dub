const ROOT='/mix-stage/api/room';
const SAFE_ID=/^[A-Za-z0-9_-]{24}$/;
import {ROOM_MEDIA_LIMIT as LIMIT} from './room-lossless-wav.js';
import {putRoomTake,removeRoomTake,listRoomTakes} from './room-take-outbox.js?v=1';
async function request(path,options={}){
 const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),180000);
 try{
  const r=await fetch(ROOT+'/'+path,{cache:'no-store',signal:controller.signal,...options});
  if(!r.ok){
   const data=await r.json().catch(()=>null);
   const error=Error(typeof data?.detail==='string'?data.detail:'Room transfer is unavailable. Your local clips were not changed.');error.status=r.status;throw error;
  }
  if(options.method==='DELETE')return;
  return path.startsWith('guide/')||path.startsWith('take/')?r.blob():r.json();
 }finally{clearTimeout(timeout);}
}
export function installRoomMediaPilot({menu,announce,printSelected,acceptClip,matchGuide,canAcceptGuide,canAcceptTake,ensureTakeDurable,markSentTake}){
 let role='',busy=false,loadedGuide=null,project=null,activeRoom=null,roomGeneration=0,timer=0,polling=false,pendingGuide=null,lastBlock='',guidePublished=false;
 let candidatePending=false,takeOutbox=[],receivedTake=null;
 const report=(message)=>{if(message!==lastBlock){lastBlock=message;announce?.(message);}};
 const retry=()=>{clearTimeout(timer);if(role)timer=setTimeout(runAuto,document.hidden?3000:1100);};

 const buttons=[];
 function sync(){
  for(const {el,seat} of buttons){el.hidden=role!==seat;el.disabled=busy;}
 }
 function button(name,seat,run){
  const el=document.createElement('button');el.type='button';el.textContent=name;
  buttons.push({el,seat});menu.append(el);
  el.onclick=async()=>{
   if(busy||role!==seat)return;
   busy=true;sync();
   try{await run();}
   catch(e){announce?.(e?.name==='AbortError'?'Room transfer timed out. Your local clips are safe.':e?.message||'Room transfer failed.');}
   finally{busy=false;sync();}
  };
 }
 function entry(rel,row){
  if(!row||!SAFE_ID.test(row.id)||!Number.isFinite(row.at)||row.at<0||row.at>86400)throw Error(rel==='guide'?'The host hasn’t shared a beat yet.':'No artist take is waiting.');
  return rel+'/'+row.id;
 }
 async function digest(blob){
  if(!crypto.subtle)throw Error('Secure browser crypto is required for room audio verification.');
  const h=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
  return Array.from(h,x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function verify(wav,row){
  if(wav.size!==row.size||await digest(wav)!==row.sha256)throw Error('Room audio did not pass integrity verification. Your local clips are unchanged.');
 }
 async function send(rel,clip,extras={},guard=()=>true){
  if(!(clip.wav instanceof Blob)||clip.wav.size>LIMIT)throw Error('This room pilot accepts one lossless WAV clip up to 64 MiB.');
  const sha=await digest(clip.wav);if(!guard())throw Error('Room changed; transfer cancelled.');
  return request(rel,{method:'PUT',headers:{'Content-Type':'audio/wav','X-Dub-At':String(clip.at),'X-Dub-SHA256':sha,...extras},body:clip.wav});
 }
 async function runAuto(){
  if(polling||busy||!role){retry();return;}
  polling=true;const gen=roomGeneration;
  try{
   const state=await request('media');
   if(gen!==roomGeneration||state.role!==role)return;
   const {guide}=state;activeRoom=state.room;
   if(guide){
    guidePublished=true;
    if(pendingGuide){pendingGuide=null;report('Room already has a backing beat. Local audio was kept.');}
   }else if(pendingGuide){
    // Only a freshly imported first instrumental in this authenticated seat.
    const job=pendingGuide;
    if(!job.current()){pendingGuide=null;return;}
    if(!job.clip){job.clip=job.print();if(!job.clip){pendingGuide=null;return;}}
    await send('guide',job.clip,{'X-Dub-Room':state.room,'X-Dub-Bpm':String(job.clip.bpm),'X-Dub-Meter':job.clip.meter,'X-Dub-Bar-One':String(job.clip.barOne)},()=>gen===roomGeneration&&job.current());
    if(gen!==roomGeneration)return;
    guidePublished=true;pendingGuide=null;
    report('Beat shared privately with this room.');
   }
   if(guide&&(!project?.current()||loadedGuide!==guide.id)){
    const existing=await matchGuide?.(guide);
    if(gen!==roomGeneration)return;
    if(existing){loadedGuide=guide.id;project=existing;}else{
    if(!canAcceptGuide?.()){report('Room backing is ready. Pause and open a blank session to load it; local audio is unchanged.');return;}
    if(candidatePending)return;
    candidatePending=true;
    const wav=await request(entry('guide',guide));await verify(wav,guide);
    if(gen!==roomGeneration)return;
    const session=await acceptClip('guide',guide,wav);
    if(gen!==roomGeneration)return;
    loadedGuide=guide.id;project=session;
    report('Shared beat loaded locally.');
    }
   }
   if(guide&&loadedGuide===guide.id&&project?.current()){
    if(role==='artist'){
     const persisted=await listRoomTakes(state.room,guide.id).catch(()=>[]);
     const jobs=[...takeOutbox.filter(j=>j.room===state.room&&j.guide===guide.id),...persisted].sort((a,b)=>a.created-b.created);
     const job=jobs[0];if(job){
      const receipt=await send('take',job.clip,{'X-Dub-Room':state.room,'X-Dub-Guide':guide.id,'X-Dub-Take-Id':job.id},()=>gen===roomGeneration&&project?.current());
      if(gen===roomGeneration)await markSentTake?.(receipt);
      takeOutbox=takeOutbox.filter(j=>j.id!==job.id);await removeRoomTake(job.id).catch(()=>{});report('Finalized dry take transferred.');
     }
    }else if(state.take&&canAcceptTake?.()){
     const {take}=state;if(receivedTake!==take.id){const wav=await request(entry('take',take));await verify(wav,take);if(gen!==roomGeneration)return;await acceptClip('take',take,wav);receivedTake=take.id;}
     if(!await ensureTakeDurable?.(take))return;
     if(gen!==roomGeneration)return;await request(entry('take',take),{method:'DELETE'});receivedTake=null;report('Artist dry take placed at its recorded timeline position.');
    }
   }
  }catch(e){
   if(gen!==roomGeneration)return;
   if(e?.status===403||e?.status===404){role='';pendingGuide=null;sync();return;}
   // Transport/session-busy errors are reversible. Retry without duplicate
   // notifications; never overwrite a nonblank project or upload other files.
   report(e?.name==='AbortError'?'Room transfer timed out. Retrying privately.':e?.message||'Room transfer failed. Retrying privately.');
  }finally{candidatePending=false;polling=false;retry();}
 }
 function seat(expected){
  role=expected;roomGeneration++;pendingGuide=null;loadedGuide=null;project=null;activeRoom=null;receivedTake=null;guidePublished=false;lastBlock='';
  sync();void runAuto();
 }
 function queueGuide(seatToken,job){
  if(role!=='engineer'||roomGeneration!==seatToken||guidePublished||pendingGuide)return false;
  pendingGuide=job;void runAuto();return true;
 }
 function takeToken(){return role==='artist'&&activeRoom&&loadedGuide&&project?.current()?{room:activeRoom,guide:loadedGuide,gen:roomGeneration}:null;}
 function queueTake(token,clip){
  if(!token||token.gen!==roomGeneration||token.room!==activeRoom||token.guide!==loadedGuide||role!=='artist')return false;
  const job={id:crypto.randomUUID(),room:token.room,guide:token.guide,created:Date.now(),clip};
  takeOutbox.push(job);void putRoomTake(job).catch(()=>report('Room transfer backup unavailable; keep this tab open until sent.'));
  void runAuto();return true;
 }
 sync();
 addEventListener('pagehide',()=>{role='';roomGeneration++;clearTimeout(timer);});
 return {seat,queueGuide,hostToken:()=>role==='engineer'&&!guidePublished?roomGeneration:null,currentGuideId:()=>project?.current()?loadedGuide:null,currentRole:()=>role,takeToken,queueTake};
}

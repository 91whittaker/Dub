const ROOT='/mix-stage/api/room';
const SAFE_ID=/^[A-Za-z0-9_-]{24}$/;
import {ROOM_MEDIA_LIMIT as LIMIT} from './room-lossless-wav.js';
async function request(path,options={}){
 const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),180000);
 try{
  const r=await fetch(ROOT+'/'+path,{cache:'no-store',signal:controller.signal,...options});
  if(!r.ok){
   const data=await r.json().catch(()=>null);
   throw Error(typeof data?.detail==='string'?data.detail:'Room transfer is unavailable. Your local clips were not changed.');
  }
  if(options.method==='DELETE')return;
  return path.startsWith('guide/')||path.startsWith('take/')?r.blob():r.json();
 }finally{clearTimeout(timeout);}
}
export function installRoomMediaPilot({menu,announce,printSelected,acceptClip}){
 let role='',busy=false,loadedGuide=null,project=null;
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
 async function send(rel,clip,extras={}){
  if(!(clip.wav instanceof Blob)||clip.wav.size>LIMIT)throw Error('This room pilot accepts one lossless WAV clip up to 64 MiB.');
  return request(rel,{method:'PUT',headers:{'Content-Type':'audio/wav','X-Dub-At':String(clip.at),'X-Dub-SHA256':await digest(clip.wav),...extras},body:clip.wav});
 }
 button('Share Selected Beat','engineer',async()=>{
  const clip=printSelected('guide');
  await send('guide',clip,{'X-Dub-Bpm':String(clip.bpm),'X-Dub-Meter':clip.meter,'X-Dub-Bar-One':String(clip.barOne)});
  announce?.('Beat shared privately with this room.');
 });
 button('Load Shared Beat','artist',async()=>{
  const {guide}=await request('media'),path=entry('guide',guide);
  if(loadedGuide===guide.id&&project?.current())throw Error('This beat is already loaded.');
  const wav=await request(path);await verify(wav,guide);const session=await acceptClip('guide',guide,wav);
  loadedGuide=guide.id;project=session;
  announce?.('Shared beat loaded locally. Record from anywhere on the timeline.');
 });
 button('Send Selected Dry Take','artist',async()=>{
  if(!loadedGuide||!project?.current())throw Error('Load the shared beat in this session before sending a take.');
  const clip=printSelected('take');
  await send('take',clip,{'X-Dub-Guide':loadedGuide});
  announce?.('Dry take sent. Your local recording is still here.');
 });
 button('Receive Artist Take','engineer',async()=>{
  const {take}=await request('media'),path=entry('take',take),wav=await request(path);
  await verify(wav,take);await acceptClip('take',take,wav);
  try{await request(path,{method:'DELETE'});}
  catch{announce?.('Take placed. The room could not clear its pending copy.');return;}
  announce?.('Artist take placed at its recorded timeline position.');
 });
 sync();
 return async (expected)=>{
  try{const r=await request('media');role=r.role===expected?expected:'';}
  catch{role='';}
  sync();
 };
}

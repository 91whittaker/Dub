import {listLocalSessions,sessionCatalogEntry,sessionDetails,unpackSession,writeLocalSession} from './local-sessions-midi-picker.js?v=jan1-combined-tune-arm-r1';
import {readTemplates} from './session-templates-build234.js?v=dec30-batch1528-r1';
const $=id=>document.getElementById(id),handoff='dub-session-handoff-v1';
const note=$('note'),all=$('all'),pick=$('templates');
function go(value){
 try{sessionStorage.setItem(handoff,JSON.stringify(value));location.href='./';}
 catch{note.textContent='The browser blocked this session handoff. Use File → Open Session in the editor.';}
}
function option(select,value,label){select.append(new Option(label,value));}
$('newSessionLink').onclick=e=>{
 const details=sessionDetails({artist:$('artist').value,song:$('song').value});
 if(!details.artist&&!details.song)return;
 e.preventDefault();go({newSession:true,details});
};
$('open').onclick=()=>{if(all.value)go({session:all.value});};
$('useTemplate').onclick=()=>{if(pick.value)go({template:pick.value});};
$('fileBtn').onclick=()=>$('fileInput').click();
$('fileInput').onchange=async e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f)return;
 $('fileBtn').disabled=true;note.textContent='Reading the project file…';
 try{
  const data=await unpackSession(f,{metadataOnly:true}),row=await writeLocalSession(null,data.name,f,data.details);go({session:row.id});
 }catch(error){note.textContent=error.message||'Could not open that project file.';}
 finally{$('fileBtn').disabled=false;}
};
try{
 const list=readTemplates(localStorage);
 for(const t of list)option(pick,t.name,t.name);
 if(!list.length)option(pick,'','No saved templates');
 $('useTemplate').disabled=pick.disabled=!list.length;
}catch{option(pick,'','Templates unavailable');$('useTemplate').disabled=true;}
try{
 const rows=await listLocalSessions();
 for(const r of rows)option(all,r.id,r.name);
 if(!rows.length)option(all,'','No saved sessions');
 $('open').disabled=all.disabled=!rows.length;
 const date=new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}),time=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
 const tbody=$('recent'),frag=document.createDocumentFragment(),missing=[];
 const cell=(tr,v,label)=>{const td=document.createElement('td');td.dataset.label=label;td.textContent=v;tr.append(td);return td;};
 for(const r of rows){
  const tr=document.createElement('tr'), title=cell(tr,'','Session'),btn=document.createElement('button');
  btn.type='button';btn.textContent=r.name;btn.onclick=()=>go({session:r.id});title.append(btn);
  const cols=[cell(tr,'—','Artist'),cell(tr,'—','Song'),cell(tr,'—','Recorded'),cell(tr,'—','Finished'),cell(tr,'—','Tracks')];
  const set=d=>{const values=[d.artist,d.song,d.recordedAt?date.format(d.recordedAt):'',d.finishedAt?time.format(d.finishedAt):'',d.trackCount??''];cols.forEach((el,i)=>el.textContent=values[i]!==''?String(values[i]):'—');};
  const details=sessionDetails(r,r.trackCount);set(details);
  if(details.trackCount===null)missing.push([r.id,set]);
  frag.append(tr);
 }
 if(!rows.length){const tr=document.createElement('tr'),td=cell(tr,'Saved sessions will appear here.','');td.colSpan=6;tr.className='empty';frag.append(tr);}
 tbody.append(frag);
 // Legacy projects can supply their track count without decoding audio.
 for(let i=0;i<missing.length;i+=4)await Promise.all(missing.slice(i,i+4).map(async ([id,set])=>{try{set(await sessionCatalogEntry(id));}catch{}}));
}catch{note.textContent='Local browser storage is unavailable.';$('open').disabled=true;}

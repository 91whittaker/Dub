import {INSERTS,SLOT_COUNT,fxParams,stripData,deskEqValues,resolveStripOutputs,resolveStripSends} from './routing-build234.js?v=dec30-batch1528-r1';

export const TEMPLATE_KEY='dub-session-templates-v1';
export const templateName=value=>String(value??'').trim().replace(/\s+/g,' ').slice(0,56);
const clamp=(v,min,max,fallback)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
const named=(v,fallback)=>typeof v==='string'&&v.trim()?v.trim().slice(0,64):fallback;
const ownType=type=>typeof type==='string'&&Object.hasOwn(INSERTS,type)?type:'';
const slot=(f)=>{
 const type=ownType(f?.type),def=INSERTS[type];
 if(!def)return {type:'',on:true,value:0};
 const on=f.on!==false;
 if(!def.params)return {type,on,value:clamp(f.value,def.min,def.max,def.init)};
 const values=fxParams(type,f);
 const params=Object.fromEntries(def.params.map(q=>[q.key,clamp(values[q.key],q.min,q.max,q.init)]));
 return {type,on,value:params[def.params[0].key],params};
};
export function captureTemplate({tracks,auxes,buses,main,bpm,meter,instrumentalIndex=0},{maxTracks=128}={}){
 if(!Array.isArray(tracks)||tracks.length<1||tracks.length>maxTracks)throw Error('Templates need 1 to 128 audio tracks.');
 if(!Array.isArray(auxes)||!Array.isArray(buses)||auxes.length>SLOT_COUNT||buses.length>SLOT_COUNT)throw Error('Invalid bus or aux layout.');
 const ids=new Map([['main','main'],...tracks.map((t,i)=>[t.id,i+1]),...auxes.map((t,i)=>[t.id,'aux-'+(i+1)]),...buses.map((t,i)=>[t.id,'bus-'+(i+1)])]);
 if(ids.size!==1+tracks.length+auxes.length+buses.length)throw Error('Template channel IDs must be unique.');
 const data=[main,...tracks,...auxes,...buses],routes=resolveStripOutputs(data),sends=resolveStripSends(data);
 const pack=(t,id,kind,name)=>{
  const d=stripData(id,named(t?.name,name),kind);
  d.deskEq=deskEqValues(t?.deskEq);
  if(typeof t?.color==='string'&&/^#[0-9a-f]{6}$/i.test(t.color))d.color=t.color.toLowerCase();
  d.level=clamp(t?.level,-60,kind==='main'?3.5:12,0);
  const route=routes.get(t?.id),output=route==='none'?'none':ids.get(route);
  if(kind==='track'&&typeof output==='number'||(kind==='track'||kind==='aux')&&typeof output==='string'&&(output==='none'||output.startsWith('bus-')))d.output=output;
  d.fx=d.fx.map((unused,i)=>slot(t?.fx?.[i]));
  if(kind==='track'||kind==='aux'){
   d.sends=d.sends.map((unused,i)=>{
    const s=sends.get(t.id)?.[i],target=ids.get(s?.target);
    return {target:typeof target==='string'&&target.startsWith('aux-')?target:'',db:clamp(s?.db,-60,0,-18)};
   });
  }
  if(kind==='track'){
   Object.assign(d,{format:['mono','stereo','auto','midi'].includes(t.format)?t.format:'auto',pan:clamp(t.pan,-1,1,0),gain:clamp(t.gain,0,10**(3.5/20),1),orbitDepth:clamp(t.orbitDepth,0,1,0),orbitWidth:clamp(t.orbitWidth,0,2,1),mute:t.mute===true,solo:t.solo===true});
  }
  return d;
 };
 const home=Number.isInteger(instrumentalIndex)&&instrumentalIndex>=0&&instrumentalIndex<tracks.length?instrumentalIndex:0;
 return {version:1,...(home?{instrumentalIndex:home}:{}),bpm:clamp(bpm,30,320,120),meter:['4/4','3/4','6/8','5/4','7/8'].includes(meter)?meter:'4/4',
  tracks:tracks.map((t,i)=>pack(t,i+1,'track','Track '+(i+1))),auxes:auxes.map((t,i)=>pack(t,'aux-'+(i+1),'aux','Aux '+(i+1))),
  buses:buses.map((t,i)=>pack(t,'bus-'+(i+1),'bus','Bus '+(i+1))),main:pack(main,'main','main','Main Master')};
}
export function checkedTemplate(value,limits){
 if(value?.version!==1)throw Error('Unsupported template version.');
 return captureTemplate(value,limits);
}
export function readTemplates(storage){
 const value=JSON.parse(storage.getItem(TEMPLATE_KEY)??'[]');
 if(!Array.isArray(value))throw Error('Saved templates could not be read.');
 return value.slice(0,30).map(row=>({name:templateName(row.name),setup:checkedTemplate(row.setup)})).filter(row=>row.name);
}
export function saveTemplate(storage,name,setup){
 const title=templateName(name),existing=readTemplates(storage);
 if(!title)throw Error('Enter a template name.');
 if(existing.some(row=>row.name.toLowerCase()===title.toLowerCase()))throw Error('That name is already in use. Choose another name.');
 if(existing.length>=30)throw Error('This browser can hold up to 30 templates.');
 const rows=[...existing,{name:title,setup:checkedTemplate(setup)}];
 storage.setItem(TEMPLATE_KEY,JSON.stringify(rows));return rows;
}

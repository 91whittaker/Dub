const EXT={'.vst3':'VST3','.vst':'VST2','.aaxplugin':'AAX','.dll':'Windows DLL · unverified'};
export function listPluginPackages(files){
 const list=new Map();
 for(const file of files){
  const parts=(file.webkitRelativePath||file.name||'').split('/').filter(Boolean);
  let at=-1,ext='';
  for(let i=0;i<parts.length;i++){
   const found=Object.keys(EXT).find(x=>parts[i].toLowerCase().endsWith(x)&&parts[i].length>x.length);
   if(found){at=i;ext=found;break}
  }
  if(at<0)continue;
  const packageKey=parts.slice(0,at+1).join('/');
  if(!list.has(packageKey))list.set(packageKey,{name:parts[at],format:EXT[ext]});
 }
 return [...list.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.format.localeCompare(b.format));
}

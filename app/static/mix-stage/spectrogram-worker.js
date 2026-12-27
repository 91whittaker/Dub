const N=4096,H=256;
const win=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
const tonePower=(win.reduce((sum,v)=>sum+v,0)/2)**2;
const map=Uint16Array.from({length:N},(_,i)=>{let p=0;for(let k=0;k<12;k++)p=(p<<1)|((i>>k)&1);return p});
const bandCache=new Map();
const re=new Float64Array(N),im=new Float64Array(N),levels=new Float64Array(N/2);
function fft(data,at){
 for(let i=0;i<N;i++){re[map[i]]=(data[at+i-(N>>1)]||0)*win[i];im[i]=0}
 for(let s=2;s<=N;s*=2){
  const half=s/2,angle=-2*Math.PI/s,c=Math.cos(angle),d=Math.sin(angle);
  for(let j=0;j<N;j+=s){let u=1,v=0;for(let k=0;k<half;k++){const a=j+k,b=a+half,x=u*re[b]-v*im[b],y=v*re[b]+u*im[b];re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;const nu=u*c-v*d;v=u*d+v*c;u=nu;}}
 }
 for(let i=0;i<levels.length;i++)levels[i]=Math.max(levels[i],re[i]*re[i]+im[i]*im[i]);
}
export function slice({channels,rate,from,to,total,width,startSample,rows=H}){
 const measured=new Uint16Array((to-from)*rows),dy=rate/N;
 const bandKey=rate+':'+rows;let bands=bandCache.get(bandKey);if(!bands){bands=Array.from({length:rows},(_,y)=>{
  const high=20*1000**(1-y/rows),low=20*1000**(1-(y+1)/rows),a=Math.min(N/2-1,Math.max(1,Math.ceil(low/dy)));
  return [a,Math.min(N/2,Math.max(a+1,Math.ceil(high/dy)))];
 });bandCache.set(bandKey,bands);}
 for(let x=from;x<to;x++){
  const center=Math.round((x+.5)*total/width)-startSample;levels.fill(0);
  for(const ch of channels)fft(ch,center);
  for(let y=0;y<rows;y++){
   let power=0;const [a,b]=bands[y];for(let k=a;k<b;k++)power=Math.max(power,levels[k]);
   const value=Math.min(1,Math.max(0,(10*Math.log10(power/tonePower)+100)/100));
   measured[y*(to-from)+x-from]=Math.round(value*4095);
  }
 }
 return measured;
}
const stems=new Map(),previous=new Map(),tileCache=new Map();
// A tile depends only on sources overlapping its FFT windows, including
// their gain and time placement. Other columns keep the exact prior bytes.
export function renderMixTiles(stems,weights,rate,total,width,tiles=tileCache,rows=H){
 const pixels=new Uint16Array(width*rows);let reused=0,computed=0;
 for(let from=0;from<width;from+=32){
  const to=Math.min(width,from+32),startSample=Math.max(0,Math.floor(from*total/width)-(N>>1)),end=Math.min(total,Math.ceil(to*total/width)+(N>>1));
  const parts=weights.filter(([id,gain,placement])=>{
   if(!gain)return false;
   const entry=stems.get(id);if(!entry)throw new Error('Missing spectrum track');
   const at=placement??entry.start;
   return at<end&&at+entry.channels[0].length>startSample;
  });
  if(!parts.length)continue;
  const k=JSON.stringify([rate,total,width,rows,from,parts]);
  let data=tiles.get(k);
  if(data){reused++;tiles.delete(k);}
  else{data=slice({channels:sumTracks(stems,parts,startSample,end),rate,total,width,from,to,startSample,rows});computed++;}
  tiles.set(k,data);if(tiles.size>160)tiles.delete(tiles.keys().next().value);
  for(let y=0;y<rows;y++)pixels.set(data.subarray(y*(to-from),(y+1)*(to-from)),y*width+from);
 }
 return {pixels,reused,computed};
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=({data})=>{
 try{
  if(data.op==='drop'){for(const id of data.ids)stems.delete(id);return;}
  if(data.op==='put'){
   // Cache keys are content identities, so re-inserting an evicted sample
   // contribution may safely reuse its already-measured tiles.
   stems.set(data.id,{start:data.start,channels:data.channels});return;
  }
  let pixels,reused=0,computed=0;
  if(data.op==='mix'){
   const {weights,rate,total,width,rows=H}=data,key=JSON.stringify([rate,total,width,rows,weights]);
   const saved=previous.get(key);
   if(saved){pixels=saved.slice();reused=Math.ceil(width/32);}
   else{
    ({pixels,reused,computed}=renderMixTiles(stems,weights,rate,total,width,tileCache,rows));
    previous.set(key,pixels.slice());
    if(previous.size>7)previous.delete(previous.keys().next().value);
   }
  }else pixels=slice(data);
  self.postMessage({pixels,reused,computed},[pixels.buffer]);
 }catch{self.postMessage({error:'Could not build the spectrum'});}
};

// Store actual stereo samples, not painted levels. Sum before measuring so
// cancellation and reinforcement survive solo/mute and palette choices.
export function sumTracks(entries,weights,start,end){
 const out=[new Float32Array(end-start),new Float32Array(end-start)];
 for(const [id,gain,placement] of weights){
  if(!gain)continue;
  const entry=entries.get(id);if(!entry)throw new Error('Missing spectrum track');
  const at=placement??entry.start;
  const from=Math.max(start,at),to=Math.min(end,at+entry.channels[0].length);
  for(let ch=0;ch<2;ch++){
   const buf=entry.channels[ch],dst=out[ch];
   for(let k=from;k<to;k++)dst[k-start]+=buf[k-at]*gain;
  }
 }
 return out;
}

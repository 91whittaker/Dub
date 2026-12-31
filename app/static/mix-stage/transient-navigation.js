// Per-source immutable PCM onset cache; timeline edits never invalidate it.
const cache=new WeakMap();
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export function sourceTransients(buffer){
 if(!buffer||typeof buffer.getChannelData!=='function')return Promise.resolve([]);
 let result=cache.get(buffer);
 if(!result){
  result=scan(buffer).catch(()=>{cache.delete(buffer);return [];});
  cache.set(buffer,result);
 }
 return result;
}
async function scan(buffer){
 const rate=buffer.sampleRate,n=buffer.length;
 if(!Number.isFinite(rate)||rate<=0||!Number.isFinite(n)||n<=0)return [];
 const data=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i));
 // Compare short-band energy rises as well as peak envelope. A quieter
 // attack over a longer bass tail may be obvious in high-frequency energy
 // even when its absolute peak is below the tail. Absolute floors avoid
 // reporting floating point noise. High-band attacks may be 12 ms apart;
 // peak-only attacks use a more conservative 28 ms separation.
 const hop=Math.max(8,Math.round(rate*.001)),hold=Math.round(rate*.012),out=[];
 let floor=0,edgeFloor=0,prevPeak=0,prevEdge=0,last=-hold,deadline=performance.now()+7,previous=data.map(()=>0),recentPeak=[],recentEdge=[],recentEnergy=[],recentEdgeEnergy=[];
 for(let frame=0;frame<n;frame+=hop){
  let peak=0,edge=0,energy=0,edgeEnergy=0,first=-1,firstEdge=-1;
  const threshold=Math.max(.0012,Math.max(floor,prevPeak,...recentPeak)*1.65+.00035);
  const edgeThreshold=Math.max(.0012,Math.max(edgeFloor,prevEdge,...recentEdge)*2.9+.0004);
  for(let i=frame;i<Math.min(n,frame+hop);i++){
   let amp=0,delta=0;
   for(let ch=0;ch<data.length;ch++){const v=data[ch][i];amp=Math.max(amp,Math.abs(v));delta=Math.max(delta,Math.abs(v-previous[ch]));previous[ch]=v;}
   if(amp>peak)peak=amp;if(delta>edge)edge=delta;energy+=amp*amp;edgeEnergy+=delta*delta;
   if(first<0&&amp>=threshold)first=i;
   if(firstEdge<0&&delta>=edgeThreshold)firstEdge=i;
  }
  const rms=Math.sqrt(energy/hop),edgeRms=Math.sqrt(edgeEnergy/hop);
  const havePeak=first>=0&&peak>=prevPeak*1.55&&rms>Math.max(.0006,...recentEnergy)*1.4;
  const haveEdge=firstEdge>=0&&edge>=prevEdge*2&&peak>=.0012&&edgeRms>Math.max(.00035,...recentEdgeEnergy)*2.0;
  const found=havePeak&&haveEdge?Math.min(first,firstEdge):havePeak?first:haveEdge?firstEdge:-1;
  if(found>=0&&found-last>=(haveEdge?hold:Math.round(rate*.028))){last=found;out.push(found/rate);}
  floor+=((peak>floor?.30:.28)*(peak-floor));
  edgeFloor+=((edge>edgeFloor?.30:.35)*(edge-edgeFloor));
  prevPeak=peak;prevEdge=edge;recentPeak.push(peak);recentEdge.push(edge);recentEnergy.push(rms);recentEdgeEnergy.push(edgeRms);if(recentPeak.length>6){recentPeak.shift();recentEdge.shift();recentEnergy.shift();recentEdgeEnergy.shift();}
  if(frame&&frame%(hop*256)===0&&performance.now()>deadline){await yieldTask();deadline=performance.now()+7;}
 }
 return out;
}
export function nextClipTransient(points,at,from,length,cursor){
 const to=from+length,minimum=Math.max(from,cursor-at+from+1e-7);
 let lo=0,hi=points.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(points[mid]<minimum)lo=mid+1;else hi=mid;}
 return lo<points.length&&points[lo]<to?at+points[lo]-from:Infinity;
}

export function previousClipTransient(points,at,from,length,cursor){
 const to=from+length,maximum=Math.min(to,cursor-at+from-1e-7);
 let lo=0,hi=points.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(points[mid]<=maximum&&points[mid]<to)lo=mid+1;else hi=mid;}
 const t=points[lo-1];return lo>0&&t>=from&&t<to?at+t-from:-Infinity;
}

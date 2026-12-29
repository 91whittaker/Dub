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
 const hop=Math.max(8,Math.round(rate*.002)),hold=Math.round(rate*.035),out=[];
 let floor=0,last=-hold,deadline=performance.now()+7;
 for(let frame=0;frame<n;frame+=hop){
  let max=0,first=-1;const threshold=Math.max(.002,floor*2.8+.001);
  for(let i=frame;i<Math.min(n,frame+hop);i++){
   const amp=Math.max(Math.abs(data[0]?.[i]??0),Math.abs(data[1]?.[i]??0));
   if(amp>max)max=amp;
   if(first<0&&amp>=threshold)first=i;
  }
  if(first>=0&&first-last>=hold){last=first;out.push(first/rate);}
  floor+=((max>floor ? .40 : .14)*(max-floor));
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

const cached=new WeakMap();
const pause=()=>new Promise(r=>setTimeout(r,0));
const med=a=>{a=[...a].sort((x,y)=>x-y);const i=a.length>>1;return a.length%2?a[i]:(a[i]+a[i-1])/2};
async function attack(buffer){
 if(cached.has(buffer))return cached.get(buffer);
 const job=(async()=>{
  const sr=buffer.sampleRate,N=buffer.length,step=Math.max(1,Math.round(sr*.005)),bands=[];
  for(let c=0;c<buffer.numberOfChannels;c++)bands.push(buffer.getChannelData(c));
  let last=0,crest=0,max=0;const frames=[];
  for(let i=0;i<N;i+=step){
   let e=0;const end=Math.min(N,i+step);
   for(let j=i;j<end;j++)for(const y of bands)e+=y[j]*y[j];
   const level=Math.sqrt(e/Math.max(1,(end-i)*bands.length));
   const rise=Math.max(0,level-.75*last-.25*crest);
   crest=.94*crest+.06*level;last=level;max=Math.max(max,rise);frames.push(rise);
   if(i && i%(step*4000)===0)await pause();
  }
  if(max<.00001)return [];
  const threshold=Math.max(.00001,max*.12);
  const hits=[];
  for(let i=1;i<frames.length-1;i++){
   if(frames[i]<threshold||frames[i]<frames[i-1]||frames[i]<=frames[i+1])continue;
   const time=(i+.5)*step/sr,prev=hits.at(-1);
   if(prev&&time-prev.t<.035){if(frames[i]>prev.strength)hits[hits.length-1]={t:time,strength:frames[i]};}
   else hits.push({t:time,strength:frames[i]});
  }
  return hits.map(x=>x.t);
 })();
 cached.set(buffer,job);
 try{return await job}catch(e){cached.delete(buffer);throw e}
}
function lower(a,v){let l=0,h=a.length;while(l<h){const m=(l+h)>>1;if(a[m]<v)l=m+1;else h=m}return l}
const ms=x=>Math.round(x*1000);
export async function auditStemGrid({tracks=[],beats=[]}={}){
 beats=[...new Set(beats.filter(Number.isFinite))].sort((a,b)=>a-b);
 const rows=[];
 for(const track of tracks){
  const points=[], spans=[];
  for(const clip of track.clips??[]){
   const {buffer}=clip,at=clip.at??0,start=clip.sourceStart??0;
   if(!buffer||!Number.isFinite(at)||!Number.isFinite(start)||start<0)continue;
   const duration=Math.min(clip.duration??Infinity,buffer.length/buffer.sampleRate-start);
   if(!Number.isFinite(duration)||duration<=0)continue;
   spans.push([at,at+duration]);
   for(const t of await attack(buffer))if(t>=start&&t<start+duration)points.push(t-start+at);
  }
  points.sort((a,b)=>a-b);
  let eligible=0;const pairs=[];
  if(beats.length>=2)for(let i=0;i<beats.length;i++){
   const b=beats[i],prev=beats[i-1]??b-(beats[i+1]-b),next=beats[i+1]??b+(b-prev);
   const cell=Math.min(b-prev,next-b);
   const tol=Math.min(.09,cell*.16);
   if(!spans.some(([s,e])=>b>=s&&b<e))continue;
   eligible++;
   const j=lower(points,b-tol);
   // Multiple distinct attacks near a beat do not establish which is the beat.
   if(j>=points.length||points[j]>b+tol||points[j+1]<=b+tol)continue;
   pairs.push({beat:b,offset:points[j]-b});
  }
  const offsets=pairs.map(x=>x.offset),center=offsets.length?med(offsets):0;
  const mad=offsets.length?med(offsets.map(x=>Math.abs(x-center))):1;
  const coverage=pairs.length/Math.max(eligible,1);
  const supported=pairs.length>=6&&coverage>=.64&&mad<=.024&&pairs.at(-1).beat-pairs[0].beat>=1;
  // Require distributed evidence, not several coincident hits in one short phrase.
  const windows=[];
  const activeBeats=beats.filter(b=>spans.some(([s,e])=>b>=s&&b<e));
  if(activeBeats.length>=3){
   for(let i=0;i<3;i++){
    const a=Math.floor(i*activeBeats.length/3),z=Math.floor((i+1)*activeBeats.length/3);
    const p=pairs.filter(x=>x.beat>=activeBeats[a]&&x.beat<=activeBeats[z-1]);
    const off=p.map(x=>x.offset),c=off.length?med(off):0;
    const valid=off.length>=4&&off.length>=.6*(z-a)&&med(off.map(x=>Math.abs(x-c)))<=.018;
    windows.push({start:activeBeats[a],end:activeBeats[z-1],matchedBeats:off.length,eligibleBeats:z-a,offsetMs:valid?ms(c):null});
   }
  }
  const distributed=supported&&windows.length===3&&windows.every(w=>w.matchedBeats>=Math.max(1,.45*w.eligibleBeats));
  const reliableDrift=distributed&&windows.every(w=>w.offsetMs!==null);
  rows.push({id:track.id,name:track.name,status:eligible===0?'unavailable':points.length===0?'silent':distributed?'supported':'weak',
   offsetMs:distributed?ms(center):null,driftMs:reliableDrift?windows[2].offsetMs-windows[0].offsetMs:null,
   matchedBeats:pairs.length,eligibleBeats:eligible,confidence:distributed?(coverage>=.85&&mad<=.012?'high':'moderate'):'weak',
   windows:distributed?windows:[]});
  await pause();
 }
 return {rows,totals:{tracks:rows.length,supported:rows.filter(r=>r.status==='supported').length,weak:rows.filter(r=>r.status==='weak').length,silent:rows.filter(r=>r.status==='silent').length,unavailable:rows.filter(r=>r.status==='unavailable').length}};
}

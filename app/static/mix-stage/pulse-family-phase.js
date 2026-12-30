// Independent recurring pulse evidence. This returns a subdivision clock,
// never a musical meter, bar count, or automatic grid lock.
const median=a=>{const v=a.slice().sort((x,y)=>x-y),n=v.length>>1;return v.length?v.length%2?v[n]:(v[n-1]+v[n])/2:null;};
const wrap=(x,p)=>((x+p/2)%p+p)%p-p/2;
export function familyBandEvents(channels,rate){
 const n=channels[0]?.length??0,hop=Math.max(1,Math.round(rate*.005)),step=hop/rate,frames=Math.floor(n/hop),energy=Array.from({length:3},()=>new Float32Array(frames));
 const a=Math.exp(-2*Math.PI*150/rate),b=Math.exp(-2*Math.PI*1500/rate),state=channels.map(()=>[0,0]);
 const last=[0,0,0];
 for(let f=0;f<frames;f++){
  const sums=[0,0,0];
  for(let c=0;c<channels.length;c++){
   const x=channels[c],s=state[c];
   for(let i=f*hop;i<(f+1)*hop;i++){const v=x[i]||0;s[0]=a*s[0]+(1-a)*v;s[1]=b*s[1]+(1-b)*v;sums[0]+=s[0]**2;sums[1]+=(s[1]-s[0])**2;sums[2]+=(v-s[1])**2;}
  }
  for(let j=0;j<3;j++){const rms=Math.sqrt(sums[j]/(hop*channels.length));energy[j][f]=Math.max(0,rms-last[j]);last[j]=rms;}
 }
 return energy.map(e=>{
  const s=e.slice().sort(),max=s.at(-1)||0,gate=Math.max(.00005,s[Math.floor(s.length*.98)]||0,max*.045),out=[];
  for(let i=1;i+1<e.length;i++){
   if(e[i]<gate||e[i]<e[i-1]||e[i]<e[i+1])continue;
   const last=out.at(-1),p={at:i*step,w:e[i]/Math.max(gate,1e-8)};
   if(last&&p.at-last.at<.12){if(p.w>last.w)out[out.length-1]=p;}else out.push(p);
  }
  return out;
 });
}
function evidenceAt(events,bpm){
 const period=60/bpm,tol=Math.min(.045,period*.13),bins=120,score=[];
 for(let k=0;k<bins;k++){
  const phase=k*period/bins;let total=0,weight=0;
  for(const q of events){const w=Math.min(4,q.w),d=Math.abs(wrap(q.at-phase,period));total+=w*Math.max(0,1-d/tol);weight+=w;}
  score.push(weight?(total/weight-tol/period)/(1-tol/period):0);
 }
 return {period,score};
}
export function fitFamilySubdivision(events,seconds,family){
 if(!family?.ambiguous||seconds<65)return null;
 const rows=events.flatMap((band,kind)=>{
  const result=[];for(let start=0;start<seconds;start+=40){const list=band.filter(x=>x.at>=start&&x.at<start+40);
   if(list.length>=8)result.push({kind,start,list});}
  return result;
 });
 if(rows.length<5||new Set(rows.map(x=>x.start)).size<3)return null;
 const search=center=>{
  let best=null;
  for(let bpm=center*.996;bpm<=center*1.004+.0001;bpm+=.04){
   const values=rows.map(r=>({r,...evidenceAt(r.list,bpm)})),period=60/bpm;
   for(let k=0;k<120;k++){
    const aligned=values.map(x=>x.score[k]),local=aligned.filter(x=>x>=.16),windows=new Set(values.filter((x,i)=>aligned[i]>=.16).map(x=>x.r.start));
    if(windows.size<3||local.length<5)continue;
    const score=median(aligned),rank=score+.12*local.length/aligned.length;
    if(!best||rank>best.rank)best={bpm,phase:k*period/120,rank,score,windows:windows.size,rows:local.length,total:rows.length};
   }
  }
  return best;
 };
 const high=search(family.higher.bpm),low=search(family.lower.bpm);
 // Require strong repeated cross-band/section support, not just a dense
 // grid's greater chance of matching. A failed fit is not a result.
 if(!high||high.score<.24||high.rows/high.total<.60||low&&high.rank<low.rank+.075)return null;
 return {bpm:Math.round(high.bpm*100)/100,phase:high.phase,windows:high.windows,rows:high.rows,total:high.total,score:high.score,role:'subdivision',barOne:false};
}

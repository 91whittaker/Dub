// 320 quarter-note BPM in /8 meter has a 93.75 ms pulse. Allow that range without accepting immediate duplicate taps.
export const MIN_TAP_INTERVAL_MS=85;
export const medianTap=a=>{const q=[...a].sort((x,y)=>x-y),i=q.length>>1;return !q.length?NaN:q.length%2?q[i]:(q[i-1]+q[i])/2;};
export const wrappedTap=(v,p)=>((v+p/2)%p+p)%p-p/2;
export function analyzeBeatTaps(input){
 const taps=input.filter(t=>Number.isFinite(t.ms)).slice(-48),blank={pulseBpm:null,phase:null,phaseError:null,usable:0,confidence:'waiting'};
 if(taps.length<3)return blank;
 let start=0;for(let i=1;i<taps.length;i++){const g=taps[i].ms-taps[i-1].ms;if(g>2600||g<=0)start=i;}
 const run=taps.slice(start);if(run.length<3)return blank;
 const intervals=run.slice(1).map((t,i)=>t.ms-run[i].ms),valid=intervals.filter(n=>n>=MIN_TAP_INTERVAL_MS&&n<=2000),seed=medianTap(valid);
 if(!Number.isFinite(seed))return blank;
 const tol=Math.max(26,seed*.20),inliers=valid.filter(g=>Math.abs(g-seed)<=tol),rough=medianTap(inliers);
 if(inliers.length<2||inliers.length/intervals.length<.5)return blank;
 const mad=medianTap(inliers.map(g=>Math.abs(g-rough))),stable=inliers.length>=4&&inliers.length/intervals.length>=.67&&mad/rough<=.075;
 // Fit across several beats, not independent gaps: a single early/late tap
 // otherwise biases both adjacent gaps and magnifies BPM drift.
 const steps=[0];
 for(const gap of intervals)steps.push(steps.at(-1)+Math.max(1,Math.round(gap/rough)));
 const slopes=[];
 if(stable)for(let a=0;a<run.length;a++)for(let b=a+3;b<run.length;b++){
  const slope=(run[b].ms-run[a].ms)/(steps[b]-steps[a]);
  if(Math.abs(slope-rough)<=tol*.65)slopes.push(slope);
 }
 const tempo=slopes.length?medianTap(slopes):rough;
 const period=tempo/1000,pulseBpm=60000/tempo,last=run.at(-1);let phase=null,phaseError=null;
 if(stable&&run.length>=5&&run.every(t=>Number.isFinite(t.at))&&run.slice(1).every((t,i)=>t.at>run[i].at&&Math.abs((t.at-run[i].at)-intervals[i]/1000)<.09)){
  const ref=last.at,raw=run.map(t=>wrappedTap(t.at-ref,period)),shift=medianTap(raw);
  const keep=raw.filter(x=>Math.abs(wrappedTap(x-shift,period))<=Math.max(.025,period*.17));
  if(keep.length>=4&&keep.length/raw.length>=.67){
   const fitted=ref+shift+medianTap(keep.map(x=>wrappedTap(x-shift,period)));phase=((fitted%period)+period)%period;
   phaseError=medianTap(keep.map(x=>Math.abs(wrappedTap(ref+x-fitted,period))));
  }
 }
 return {pulseBpm,phase,phaseError,usable:inliers.length,confidence:stable?'stable':'forming'};
}
// Audio evidence is advisory: equal-strength pulse patterns do not establish
// a downbeat. Require consistent relative low-band AND broadband attack
// dominance in separated sections before changing the bar phase.
export function inferTapAccent(rows,group){
 if(!Number.isInteger(group)||group<2||group>12)return null;
 const bars=Math.floor(rows.length/group);
 if(bars<6)return null;
 const usable=[];
 for(let i=0;i<bars;i++){
  const part=rows.slice(i*group,(i+1)*group);
  if(part.some(q=>!q||!Number.isFinite(q.low)||!Number.isFinite(q.energy)))continue;
  const maxLow=Math.max(...part.map(q=>q.low)),maxEnergy=Math.max(...part.map(q=>q.energy));
  if(maxLow<=1e-8||maxEnergy<=1e-8)continue;
  const low=part.map(q=>q.low/maxLow),energy=part.map(q=>q.energy/maxEnergy);
  usable.push({i,low,energy});
 }
 if(usable.length<6)return null;
 const choose=part=>{
  if(part.length<2)return null;
  const score=Array.from({length:group},(_,k)=>medianTap(part.map(q=>.6*q.low[k]+.4*q.energy[k])));
  const order=score.map((x,i)=>[x,i]).sort((a,b)=>b[0]-a[0]);
  const winner=order[0][1],hits=part.filter(q=>q.low[winner]>=.9&&q.energy[winner]>=.82).length;
  return order[0][0]>=.8&&order[0][0]-order[1][0]>=.22&&hits>=Math.ceil(part.length*.75)?winner:null;
 };
 const halves=[usable.slice(0,Math.floor(usable.length/2)),usable.slice(Math.floor(usable.length/2))],a=choose(halves[0]),b=choose(halves[1]);
 return a!==null&&a===b?a:null;
}
export function alignTappedOrigin({phase,period,oldOrigin,group,markedAt=null,audioAccentAt=null}){
 const chosen=Number.isFinite(markedAt)?markedAt:audioAccentAt;
 if(Number.isFinite(chosen)&&Number.isInteger(group)&&group>=2){
  const beat=phase+Math.round((chosen-phase)/period)*period;
  let origin=oldOrigin+wrappedTap(beat-oldOrigin,group*period);
  if(oldOrigin>=0&&origin<0)origin+=group*period;
  return origin;
 }
 return oldOrigin+wrappedTap(phase-oldOrigin,period);
}
export function tapEvidence(clips,phase,period,group){
 if(!clips.length||!Number.isFinite(phase)||!Number.isFinite(period)||group<2)return null;
 const start=Math.min(...clips.map(c=>c.at)),end=Math.max(...clips.map(c=>c.at+c.length));
 const k0=Math.ceil((start-phase)/period),total=Math.min(group*20,Math.floor((end-phase)/period)-k0+1),rows=[];
 // A short attack window keeps neighboring swung offbeats out. Use both
 // low-pass transient energy and broadband energy for repeated bar evidence.
 for(let k=0;k<total;k++){
  const t=phase+(k0+k)*period,span=Math.min(.085,period*.16),c=clips.find(p=>p.at<=t-span*2&&p.at+p.length>=t+span);
  if(!c){rows.push(null);continue;}
  const b=c.buffer,rate=b.sampleRate,data=Array.from({length:Math.min(2,b.numberOfChannels)},(_,i)=>b.getChannelData(i));
  const hop=Math.max(1,Math.floor(rate/6000)),dt=hop/rate,a=Math.exp(-2*Math.PI*150*dt);
  let low=0,energy=0,preLow=0,pre=0;const lps=data.map(()=>0);
  const offset=c.from+t-c.at,base=Math.round((offset-span*2)*rate),stop=Math.min(b.length,Math.round((offset+span)*rate)),middle=Math.round((offset-span)*rate);
  for(let i=Math.max(0,base);i<stop;i+=hop){
   for(let ch=0;ch<data.length;ch++){const x=data[ch][i],lp=lps[ch]=a*lps[ch]+(1-a)*x;
    if(i<middle){pre+=x*x;preLow+=lp*lp;}else{energy+=x*x;low+=lp*lp;}
   }
  }
  rows.push({energy:Math.max(0,energy-2*pre),low:Math.max(0,low-2*preLow)});
 }
 const accent=inferTapAccent(rows,group);
 return accent===null?null:phase+(k0+accent)*period;
}
// Fit the small common phase error of repeated attacks near the listener's
// taps. Do not infer a beat from a swing subdivision farther away than this
// window, and don't change phase if the near-tap evidence is inconsistent.
export function fitTapAudioPhase(clips,phase,period,tappedTimes=null){
 // Fit near where the user tapped, rather than reusing the first 96 beats
 // of an unrelated intro. Human reaction is generally late; keep the
 // near-tap window symmetric but permit plausible offsets under half a beat.
 const win=Math.min(.175,period*.37),shifts=[];let inspected=0;
 const times=Array.isArray(tappedTimes)?tappedTimes.filter(Number.isFinite):[];
 const bounds=times.length>=5?[Math.min(...times)-period*.5,Math.max(...times)+period*.5]:[-Infinity,Infinity];
 if(!(win>0))return null;
 for(const c of clips){
  const b=c.buffer,rate=b.sampleRate,hop=Math.max(1,Math.round(rate*.0015)),data=Array.from({length:Math.min(2,b.numberOfChannels)},(_,i)=>b.getChannelData(i));
  const begin=Math.ceil((Math.max(c.at+win,bounds[0])-phase)/period),end=Math.floor((Math.min(c.at+c.length-win,bounds[1])-phase)/period);
  for(let k=begin;k<=end&&inspected<96;k++,inspected++){
   const at=phase+k*period,center=c.from+at-c.at,from=Math.max(hop,Math.floor((center-win)*rate)),to=Math.min(b.length-hop,Math.floor((center+win)*rate));
   let best=0,found=null;const samples=[],peaks=[];
   for(let j=from;j<to;j+=hop){let rms=0,edge=0;
    for(let i=j;i<j+hop;i++)for(const ch of data){rms+=ch[i]*ch[i];edge+=(ch[i]-ch[i-1])**2;}
    const v=Math.sqrt(rms/(hop*data.length)),e=Math.sqrt(edge/(hop*data.length));samples.push({j,v,e});
   }
   for(let i=3;i<samples.length;i++){
    const s=samples[i],before=samples.slice(i-3,i),floor=Math.max(...before.map(x=>x.v)),edgeFloor=Math.max(...before.map(x=>x.e));
    const rise=s.v-floor,edge=s.e-edgeFloor;
    const strength=Math.max(rise>Math.max(.002,floor*.65)?rise:0,edge>Math.max(.001,edgeFloor*1.5)?edge*2:0);
    const time=s.j/rate-center;
    if(strength>0)peaks.push([time,strength]);
    if(strength>best){best=strength;found=time;}
   }
   if(found!==null&&!peaks.some(([t,strength])=>Math.abs(t-found)>.026&&strength>=best*.75))shifts.push(found);
  }
 }
 const required=times.length>=5?Math.min(6,times.length):6;
 if(shifts.length<required||shifts.length/Math.max(1,inspected)<.60)return null;
 const center=medianTap(shifts),tol=Math.min(.014,period*.03),keep=shifts.filter(v=>Math.abs(v-center)<=tol);
 if(keep.length<required||keep.length/shifts.length<.75||Math.abs(center)>win*.94)return null;
 return medianTap(keep);
}

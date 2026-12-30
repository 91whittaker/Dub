import {chooseKickPhase,fitKickClock} from './kick-phase.js?v=48';
// Browser port of Dub app/beat_bars.py (07b78cb), using the local onset features.
// Learn a repeating accent template from the first third and validate both halves of the rest.
const mean=a=>a.reduce((s,x)=>s+x,0)/Math.max(1,a.length);
const norm=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0));
export function validateGrouping(frames, counts=[3,4,5]){
 const channels=frames[0]?.length||0,scores=[];
 if(!channels)return null;
 for(const count of counts){
  const bars=Math.floor(frames.length/count),train=Math.floor(frames.length/(3*count));
  if(train<2||bars-train<4)continue;
  const rows=[];
  for(let b=0;b<bars;b++){
   let row=frames.slice(b*count,(b+1)*count).map(r=>r.slice());
   for(let c=0;c<channels;c++){const avg=mean(row.map(q=>q[c]));for(const q of row)q[c]-=avg;}
   if(count===4)row=row.map((q,j)=>q.map((v,c)=>(v-row[(j+2)%4][c])*.5));
   rows.push(row.flat());
  }
  const pattern=Array.from({length:count*channels},(_,i)=>mean(rows.slice(0,train).map(r=>r[i]))),n=norm(pattern);
  if(n<.10)continue;
  const scoresHold=rows.slice(train).map(a=>a.reduce((s,x,j)=>s+x*pattern[j],0)/(Math.max(.10,norm(a))*n)),split=Math.ceil(scoresHold.length/2);
  scores.push([count,Math.min(mean(scoresHold.slice(0,split)),mean(scoresHold.slice(split)))]);
 }
 scores.sort((a,b)=>b[1]-a[1]);if(!scores.length||scores[0][1]<.5||(scores[1]&&scores[0][1]-scores[1][1]<.16))return null;
 return scores[0][0];
}
export function followOnsets(flux,origin,period,tick){
 const avg=mean(flux),period0=period;let last=origin,step=period,hits=0,total=0,miss=0;
 const beats=[origin*tick];
 while(last+step<flux.length-2&&beats.length<1800){
  const expected=last+step,w=Math.max(3,Math.round(step*.20));let found=-1,best=0;
  for(let q=Math.max(Math.floor(last+step*.72),Math.round(expected)-w);q<=Math.min(flux.length-2,Math.round(expected)+w);q++){
   const v=flux[q];if(v<avg*2.9||v<flux[q-1]||v<flux[q+1])continue;
   const s=v/(1+Math.abs(q-expected)/w*.65);if(s>best){best=s;found=q}
  }
  total++;
  if(found<0){last=expected;miss++;}
  else{step=Math.min(period0*1.25,Math.max(period0*.78,step*.78+(found-last)*.22));last=found;hits++;miss=0;}
  if(miss>=5)break;
  beats.push(last*tick);
 }
 if(total<12||hits/total<.75)return null;
 return {beats,confidence:hits/total};
}

// Use independent low-band attacks only after the beat clock is fitted.
export function repeatedKickDownbeat(map,kick,group,period){
 if(!kick?.length||group!==4)return null;
 const radius=Math.max(2,Math.round(period*.105));
 const strengths=map.map(t=>{let peak=0;const center=Math.round(t);
  for(let j=Math.max(0,center-radius);j<=Math.min(kick.length-1,center+radius);j++)peak=Math.max(peak,kick[j]);
  return peak;
 });
 const rows=[];
 for(let i=0;i+group<=strengths.length;i+=group){
  const row=strengths.slice(i,i+group),sorted=[...row].sort((a,b)=>b-a);
  const best=sorted[0],second=sorted[1];
  rows.push(best>=.00035&&best>=1.28*second+.00008?row.indexOf(best):-1);
 }
 if(rows.length<5)return null;
 // Require evidence near the start and in two distinct parts, not a late hook alone.
 const head=rows.slice(0,Math.min(rows.length,8)),mid=Math.floor(head.length/2),parts=[head.slice(0,mid),head.slice(mid)];
 const votes=part=>Array.from({length:group},(_,k)=>part.filter(v=>v===k).length);
 const picked=parts.map(part=>{const v=votes(part),n=Math.max(...v),i=v.indexOf(n);return n>=Math.max(2,Math.ceil(part.length*.67))?i:null});
 if(picked[0]===null||picked[0]!==picked[1])return null;
 const rest=rows.slice(head.length);
 if(rest.length>=4){
  const v=votes(rest),total=v.reduce((a,b)=>a+b,0);
  if(total>=3&&v[picked[0]]<Math.ceil(total*.66))return null;
 }
 return picked[0];
}

// A quiet pickup can lack kicks despite a stable bar phase after the drums enter.
export function corroborateLaterBar(strengths,group,initialPhase){
 if(group!==4||strengths.length<group*20)return false;
 const rows=[];
 for(let i=0;i+group<=strengths.length;i+=group){
  const row=strengths.slice(i,i+group),top=Math.max(...row);
  rows.push({row,top});
 }
 const levels=rows.map(x=>x.top).sort((a,b)=>a-b);
 const gate=levels[Math.floor(levels.length*.58)]*.38;
 const live=rows.map((x,i)=>({...x,i})).filter(x=>x.top>=gate&&x.top>0);
 if(live.length<15||live.at(-1).i-live[0].i<14)return false;
 // Each part must independently choose the same beat. Every active bar has
 // equal weight, so a few loud transients cannot dictate the opening count.
 return [0,1,2].every(section=>{
  const part=live.slice(Math.floor(section*live.length/3),Math.floor((section+1)*live.length/3));
  const scores=Array.from({length:group},(_,k)=>mean(part.map(x=>x.row[k]/x.top)));
  const first=scores[initialPhase],runner=Math.max(...scores.filter((_,k)=>k!==initialPhase));
  const hits=part.filter(x=>x.row[initialPhase]>=.88*x.top).length;
  return first>=runner+.11&&hits>=Math.ceil(part.length*.55);
 });
}

// Choose a starting bar, not just the repeating phase, for a soft opening.
export function firstSustainedDrumBar(map,kick,phase,group){
 if(!kick?.length||group!==4||map.length<group*20)return null;
 const peaks=map.slice(0,-1).map((at,i)=>{
  let p=0;for(let j=Math.max(0,Math.round(at));j<Math.min(kick.length,Math.round(map[i+1]));j++)p=Math.max(p,kick[j]);return p;
 });
 const ordered=peaks.slice(Math.floor(peaks.length*.3)).sort((a,b)=>a-b);
 const active=ordered[Math.floor(ordered.length*.63)]??0;
 if(active<.0015)return null;
 const gate=active*.50,above=v=>v>=gate;
 // Require a genuine sustained entry, with several quieter bars in front.
 if(peaks.slice(0,group*3).filter(above).length>=3)return null;
 for(let i=group*3;i<Math.min(peaks.length-group*4,group*24);i++){
  if(!above(peaks[i]))continue;
  if(peaks.slice(i-8,i).filter(above).length>1)continue;
  if(peaks.slice(i,i+12).filter(above).length<8||peaks.slice(i+12,i+24).filter(above).length<7)continue;
  return i-((i-phase+group)%group);
 }
 return null;
}

// Kick-free synthetic parts can establish a bar with recurring attacks.
 // Keep the beat clock independent: this only elects an existing boundary.
export function sustainedAttackBar(map,flux,kick,group,period){
 if(group!==4||map.length<40)return null;
 const r=Math.max(2,Math.round(period*.10));
 const at=(signal,t)=>{let v=0;const center=Math.round(t);
  for(let j=Math.max(0,center-r);j<=Math.min(signal.length-1,center+r);j++)v=Math.max(v,signal[j]);
  return v;
 };
 const hits=map.map(t=>at(flux,t));
 const lows=kick?map.map(t=>at(kick,t)):[];
 const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)]||0;
 const tails=hits.slice(Math.floor(hits.length*.35)), ref=median(tails);
 if(ref<.00035||median(lows.slice(Math.floor(lows.length*.35)))>ref*.30)return null;
 const last=Math.min(hits.length-28,group*24);
 for(let i=group*2;i<=last;i++){
  // A level contrast alone is not enough. The first attack and each
  // independent run must agree on a four-beat pattern.
  const before=hits.slice(i-8,i), after=hits.slice(i,i+8);
  if(median(before)>ref*.56||median(after)<ref*.72||hits[i]<ref*1.4||hits[i-1]>=ref*.7)continue;
  const priorPhase=mean([before[0],before[4]]);
  const priorOthers=mean(before.filter((_,j)=>j%4!==0));
  if(priorPhase>=Math.max(.00035,priorOthers*1.5))continue;
  const supported=[i,i+8,i+16].every(from=>{
   const rows=[hits.slice(from,from+4),hits.slice(from+4,from+8)];
   return rows.every(row=>row[0]>=Math.max(...row.slice(1))*1.30&&row[0]>=ref*1.35);
  });
  if(!supported)continue;
  const rest=hits.slice(i+24),rows=Math.floor(rest.length/4);
  if(rows>=4&&Array.from({length:rows},(_,j)=>rest[j*4]>=Math.max(...rest.slice(j*4+1,j*4+4))).filter(Boolean).length<Math.ceil(rows*.65))continue;
  return i;
 }
 return null;
}

// Re-check the fitted pulse against disjoint windows at its own phase and
// common off-beat alternatives. Quiet or evenly divided windows abstain.
export function pulseVotes(map,signal,period){
 const radius=Math.max(2,Math.round(period*.105)), n=signal?.length??0, evidence=[];
 if(!n)return evidence;
 const peak=at=>{
  let v=0;const c=Math.round(at);
  for(let i=Math.max(0,c-radius);i<=Math.min(n-1,c+radius);i++)v=Math.max(v,signal[i]);
  return v;
 };
 for(let from=0;from+10<=map.length;from+=12){
  const window=map.slice(from,from+12).filter(t=>t>=radius&&t+period*.5+radius<n);
  if(window.length<8)continue;
  const observations=window.map(t=>[0,-.25,.25,.5].map(phase=>peak(t+phase*period)));
  const scale=Math.max(...observations.flat());
  if(scale<.00012)continue;
  const gate=scale*.105,votes=[0,0,0,0],mass=[0,0,0,0];
  for(const row of observations){
   for(let i=0;i<4;i++)if(row[i]>=gate){
    mass[i]+=Math.sqrt(row[i]/scale);
    if(row[i]>=Math.max(...row.filter((_,k)=>i!==k))*1.22)votes[i]++;
   }
  }
  const strong=mass.findIndex((v,i)=>votes[i]>=Math.ceil(window.length*.60)&&v>=Math.max(...mass.filter((_,k)=>i!==k))*1.25);
  if(strong>=0)evidence.push(strong===0?1:-1);
  else if(observations.filter(row=>Math.max(...row)>=gate).length>=Math.ceil(window.length*.82))evidence.push(0);
 }
 return evidence;
}
export function competingBarSections(strengths,group,chosen){
 if(!group||strengths.length<group*16)return false;
 const rows=[];
 for(let i=0;i+group<=strengths.length;i+=group){
  const v=strengths.slice(i,i+group),sorted=[...v].sort((a,b)=>b-a);
  rows.push({top:sorted[0],side:sorted[0]>=sorted[1]*1.24&&sorted[0]>0?v.indexOf(sorted[0]):-1});
 }
 const levels=rows.map(r=>r.top).sort((a,b)=>a-b), gate=levels[Math.floor(levels.length*.57)]*.34;
 const opposing=[];
 for(let i=0;i+4<=rows.length;i+=4){
  const votes=Array.from({length:group},(_,k)=>rows.slice(i,i+4).filter(r=>r.top>0&&r.top>=gate&&r.side===k).length);
  const peak=Math.max(...votes),side=votes.indexOf(peak);
  if(peak>=3&&side!==chosen)opposing.push(side);
 }
 return opposing.some(k=>opposing.filter(v=>v===k).length>=2);
}

// Locate beat phase at Standard Dub's tempo without electing another BPM.
// A single marked opening can precede a uniform count or click track.
// Do not promote a lone accent in the middle of music, or infer a bar when
// the opening and later sections do not support this simple case.
export function markedOpeningBar(map,flux,group,period){
 if(group!==4||map.length<18)return null;
 const r=Math.max(2,Math.round(period*.08));
 const hits=map.map(t=>{
  const c=Math.round(t);let peak=0;
  for(let j=Math.max(0,c-r);j<=Math.min(flux.length-1,c+r);j++)peak=Math.max(peak,flux[j]);
  return peak;
 });
 for(let i=0;i<group;i++){
  const body=hits.slice(i+1,i+17);
  if(body.length<16)break;
  const ordered=[...body].sort((a,b)=>a-b),ref=(ordered[7]+ordered[8])*.5;
  if(ref<.00035||hits[i]<1.55*ref)continue;
  if(ordered[1]<.72*ref||ordered[14]>1.22*ref||ordered[15]>1.35*ref)continue;
  const before=hits.slice(0,i);
  if(before.some(v=>v>.65*ref)||before.filter(v=>v>.10*ref).length>1)continue;
  // Silence and at most a weak on-grid pickup may precede the first accent;
  // disqualify substantial off-grid attacks before it or throughout the count.
  const end=Math.min(flux.length,Math.round(map[i+16])+r+1);
  let j=0,clutter=0;
  for(let sample=0;sample<end;sample++){
   while(j+1<map.length&&sample>(map[j]+map[j+1])*.5)j++;
   if(Math.abs(sample-map[j])>r&&flux[sample]>.65*ref&&++clutter>2)break;
  }
  if(clutter<=2)return i;
 }
 return null;
}

// A simple triple grid can also fit six evenly spaced events. If every
// other proposed 3/4 downbeat has no clear local accent, there is not
// enough grouping evidence to auto-commit that time signature. Do not
// promote 6/8 from this pattern alone: real waltzes can have two-bar phrases.
function ambiguousTripleGrouping(strengths, first, phase){
 const block=first+((phase-first)%3+3)%3, boundary=[];
 for(let i=block;i+2<strengths.length;i+=3){
  const [a,b,c]=[strengths[i],strengths[i+1],strengths[i+2]];
  if(Math.min(a,b,c)<=0){if(boundary.length>=8)break;return false;}
  boundary.push({a,other:Math.max(b,c)});
 }
 if(boundary.length<8)return false;
 let normal=0,inverted=0,pairs=0;
 for(let i=0;i+1<boundary.length;i+=2){
  const x=boundary[i],y=boundary[i+1];pairs++;
  const split=(strong,weak)=>strong.a>=Math.max(1.30*strong.other,1.40*weak.a)&&weak.a<=1.20*weak.other;
  if(split(x,y))normal++;
  if(split(y,x))inverted++;
 }
 return Math.max(normal,inverted)>=Math.ceil(.8*pairs);
}

// The review candidate remains available even when the stronger automatic
// lock gate abstains. No single early accent can satisfy this gate.
export function strongGridEvidence({quality,evidence,found,strengths,group,start,firstObserved,timing}){
 const fail=reason=>({strong:false,reason});
 if(!(group>=2)||!(quality>=.60)||firstObserved<0||start!==firstObserved)return fail('Opening bar not established');
 const support=evidence.filter(v=>v===1).length,conflict=evidence.filter(v=>v<0).length;
 if(support<2||conflict||support/evidence.length<.75)return fail('Beat phase not independently repeated');
 const active=found.slice(firstObserved);
 if(active.length<group*6||active.filter(Boolean).length/active.length<.75)return fail('Too few observed pulses');
 const bars=[];
 for(let i=start;i+group<=strengths.length;i+=group){
  const row=strengths.slice(i,i+group),max=Math.max(...row);
  if(max>0)bars.push({max,strong:row[0]>=1.25*Math.max(...row.slice(1))&&row[0]>=.00012});
 }
 if(bars.length<6)return fail('Too few complete accent groups');
 const levels=bars.map(x=>x.max).sort((a,b)=>a-b),floor=levels[Math.floor(levels.length*.5)]*.25,live=bars.filter(x=>x.max>=floor);
 if(live.length<6)return fail('Too few active accent groups');
 const mid=Math.floor(live.length/2),parts=[live.slice(0,mid),live.slice(mid)];
 const amplitudeAccent=parts.every(p=>p.filter(x=>x.strong).length>=Math.ceil(p.length*.75));
 // Repeated normalized transient spectra are checked in traceGrid next.
 // Do not require the opening kick to be louder than every snare.
 return {strong:true,amplitudeAccent,quality,phaseSections:evidence.length,supportSections:support,observedFraction:active.filter(Boolean).length/active.length,bars:live.length,firstObserved,clockPoints:timing?.points??null};
}
export function alignKnownTempo(flux,accent,bpm,meter,tick,kick=null,offer=false,quietIntro=null){
 const period=60/bpm/tick, n=flux.length;
 if(!Number.isFinite(period)||period<10||period>250||n<period*8)return null;
 const count=Math.min(n,Math.round(16/tick)),stride=Math.round(6/tick);
 const radius=Math.max(2,Math.round(period*.11)),bins=Math.max(1,Math.round(period));
 let windowStart=0,phase=0,hist=null,quality=0,threshold=0,windowHits=0;
 for(const a of new Set([0,...Array.from({length:Math.floor((n-count)/stride)+1},(_,i)=>i*stride),n-count])){
  const scope=flux.subarray(a,a+count),peak=Math.max(...scope),avg=mean(scope);
  if(peak<.00012||avg<.000025)continue;
  const gate=Math.max(avg*2.6,peak*.075),h=new Float64Array(bins);let hits=0;
  for(let j=Math.max(1,a);j<Math.min(n-1,a+count);j++){
   const v=flux[j];if(v<gate||v<flux[j-1]||v<flux[j+1])continue;
   h[Math.round((j%period)/period*bins)%bins]+=Math.sqrt(v);hits++;
  }
  if(hits<7)continue;
  const mass=h.reduce((x,y)=>x+y,0);
  for(let i=0;i<bins;i++){
   let value=0;for(let k=-radius;k<=radius;k++)value+=h[(i+k+bins)%bins]*(1-.6*Math.abs(k)/(radius+1));
   const q=value/mass;
   // On a phase-fit tie prefer a window with more observed pulses.
   if(q>quality+1e-12||(Math.abs(q-quality)<=1e-12&&hits>windowHits)){quality=q;windowHits=hits;windowStart=a;threshold=gate;hist=h;phase=i;}
  }
 }
 if(!hist||quality<.29)return null;
 let sub=0,weight=0;
 for(let k=-radius;k<=radius;k++){const w=hist[(phase+k+bins)%bins];sub+=w*k;weight+=w;}
 let base=((phase+sub/weight+bins)%bins)*period/bins;
 const supported=chooseKickPhase(kick,base,period);
 const opposite=Math.round((base/period+.5)*bins)%bins;
 let second=0;for(let k=-radius;k<=radius;k++)second+=hist[(opposite+k+bins)%bins]*(1-.6*Math.abs(k)/(radius+1));
 const mass=hist.reduce((a,b)=>a+b,0);
 if(!supported&&second/mass>=quality*.82)return offer?{origin:base*tick,map:null,downbeat:false,uncertain:true,reason:'Two plausible beat starts'}:null;
 if(supported?.halfBeat)base=((base+supported.shift)%period+period)%period;
 const timing=fitKickClock(kick,base,period,tick);
 if(timing)base=timing.base;
 const pulsePeriod=timing?.period??period;
 const observed=[], found=[], strengths=[], map=[];let covered=0, early=0;const attacks=supported?.halfBeat?kick:flux;
 const gate=supported?.halfBeat?Math.max(.00003,mean(kick)*2):threshold;
 for(let i=0;i<Math.ceil(n/pulsePeriod);i++){
  const guess=base+i*pulsePeriod;if(guess>=n-1)break;
  const center=Math.round(guess);
  let best=-1,max=0;
  for(let j=Math.max(1,center-radius);j<=Math.min(n-2,center+radius);j++){
   const v=attacks[j];if(v<gate||v<attacks[j-1]||v<attacks[j+1])continue;
   const rank=v/(1+Math.abs(j-guess)/radius*.62);
   if(rank>max){best=j;max=rank;}
  }
  if(guess>=windowStart&&guess<windowStart+count){early++;if(best>=0)covered++;}
  observed.push(best>=0?best:guess);found.push(best>=0);map.push(guess);
  let strong=0;
  if(best>=0)for(let j=best;j<=Math.min(n-1,best+4);j++)strong=Math.max(strong,(accent[j]||0)+.3*flux[j]);
  strengths.push(strong);
 }
 if(early<7||covered/early<.56)return null;
 // Beat microtiming is optional; don't tug the grid around isolated offbeats.
 if(!timing&&covered/early>=.75)for(let i=0;i<map.length;i++){
  if(Math.abs(observed[i]-map[i])<=Math.max(2,period*.07))map[i]=observed[i];
 }
 // Independent, non-overlapping sections cannot veto a quiet intro by
 // loudness alone, but repeated half-beat disagreement blocks auto apply.
 const evidence=pulseVotes(map,supported&&kick?kick:flux,pulsePeriod);
 const supportCount=evidence.filter(x=>x>0).length,conflictCount=evidence.filter(x=>x<0).length;
 const lateUnclear=evidence.length>=5&&supportCount>=2&&evidence.slice(-3).every(x=>x===0);
 if(conflictCount>=2||(map.length>=28&&supportCount===0&&conflictCount>=1)||lateUnclear)
  return offer?{origin:map[0]*tick,map:null,downbeat:false,uncertain:true,reason:'Sections disagree on beat placement'}:null;
 const pattern=meter?.match(/^([2-9])\/(2|4|8|16)$/);
 let start=0, downbeat=false;
 if(pattern){
  const group=+pattern[1], block=Math.max(0,Math.ceil((windowStart-base)/pulsePeriod/group)*group), bars=Math.min(8,Math.floor((map.length-block)/group),Math.floor(early/group));
  if(bars>=3){
   const means=Array.from({length:group},(_,i)=>mean(Array.from({length:bars},(_,b)=>strengths[block+b*group+i])));
   const best=means.indexOf(Math.max(...means)),runner=Math.max(...means.filter((_,i)=>i!==best));
   const wins=Array.from({length:bars},(_,b)=>strengths[block+b*group+best]>=Math.max(...strengths.slice(block+b*group,block+(b+1)*group))*.98&&strengths[block+b*group+best]>0).filter(Boolean).length;
   if(means[best]>runner*1.20&&wins>=Math.ceil(.66*bars)){start=best;downbeat=true;}
  }
 }
 if(!downbeat){
  const phase=repeatedKickDownbeat(map,kick,+(pattern?.[1]||0),pulsePeriod);
  if(phase!==null){start=phase;downbeat=true;}
 }
 // A later repeating accent does not prove where the opening count begins.
 // Keep the earliest fitted beat phase, but don't call it a detected downbeat
 // when the opening has little of the kick evidence that established the clock.
 if(downbeat&&timing&&start>0&&kick){
  const limit=Math.min(kick.length,Math.round(8/tick)),peak=x=>{const a=x.slice().sort();return a[Math.floor(a.length*.985)]||0;};
  const lead=peak(kick.subarray(0,limit)),rest=peak(kick.subarray(limit));
  if(rest>0&&lead<rest*.30){
   const group=+(pattern?.[1]||0);
   const entrance=corroborateLaterBar(strengths,group,start)?firstSustainedDrumBar(map,kick,start,group):null;
   if(entrance===null){start=0;downbeat=false;}else start=entrance;
  }
 }
 const synth=pattern?sustainedAttackBar(map,flux,kick,+pattern[1],pulsePeriod):null;
 if(synth!==null){start=synth;downbeat=true;}
 if(!downbeat&&pattern){
  const opening=markedOpeningBar(map,flux,+pattern[1],pulsePeriod);
  if(opening!==null){start=opening;downbeat=true;}
 }
 if(downbeat&&synth===null&&competingBarSections(strengths,+(pattern?.[1]||0),start%+(pattern?.[1]||1)))
  return offer?{origin:map[start]*tick,map:null,downbeat:false,uncertain:true,reason:'Sections disagree on bar accents'}:null;
 // Keep observed pulses separate from the extrapolated clock and bar origin.
 const firstObservedBeatIndex=found.findIndex((hit,i)=>hit&&found.slice(i,i+4).filter(Boolean).length>=3);
 if(downbeat&&meter==='3/4'&&firstObservedBeatIndex>=0&&ambiguousTripleGrouping(strengths,firstObservedBeatIndex,start))
  return offer?{firstObservedBeatIndex,origin:map[start]*tick,map:null,downbeat:false,uncertain:true,reason:'3/4 or 6/8: confirm the grouping'}:null;
 if(downbeat&&pattern&&quietIntro&&firstObservedBeatIndex>start&&(firstObservedBeatIndex-start)%+pattern[1]===0&&quietIntro(map[firstObservedBeatIndex]*tick,pulsePeriod*tick)){start=firstObservedBeatIndex;}
 // With a clear repeating phase but no accent we can align beats, not identify a downbeat.
 const lock=downbeat&&pattern?strongGridEvidence({quality,evidence,found,strengths,group:+pattern[1],start,firstObserved:firstObservedBeatIndex,timing}):{strong:false,reason:'Downbeat unconfirmed'};
 return {firstObservedBeatIndex:firstObservedBeatIndex>=0?firstObservedBeatIndex:null,origin:map[start]*tick,map:map.slice(start).map(i=>i*tick),fullMap:map.map(i=>i*tick),barBeatIndex:start,downbeat,clockFit:timing?{bpm:60/(pulsePeriod*tick),points:timing.points,residual:timing.residual}:null,halfBeatCorrected:!!supported?.halfBeat,lock};
}

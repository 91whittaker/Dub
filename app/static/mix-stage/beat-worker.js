import {normalize8k,predictGolden,pulseSupported} from './golden-tempo.js';
import {validateGrouping,followOnsets,alignKnownTempo} from './dub-grid.js?v=57-silent-entrance1';
import {kickAttacks} from './kick-phase.js?v=48';
export const MAX_GRID_SECONDS=300;
const STEP=.01, UNKNOWN={bpm:null,meter:null,origin:null};
const mean=a=>a.reduce((s,x)=>s+x,0)/Math.max(1,a.length);
function similarity(x,lag){if(lag<1||lag>=x.length*.6)return 0;let a=0,b=0,c=0;for(let i=lag;i<x.length;i++){const p=x[i],q=x[i-lag];a+=p*q;b+=p*p;c+=q*q}return a/Math.sqrt(b*c+1e-12)}
export function onsetEnvelope(channels,rate){
 const total=Math.min(channels[0].length,rate*MAX_GRID_SECONDS),hop=Math.max(1,Math.round(rate*STEP)),n=Math.floor(total/hop);
 const flux=new Float32Array(n),accent=new Float32Array(n);
 // Preserve the previous low-pass time constant at a full sample rate.
 // Striding by four can land only on zero crossings (e.g. 1500 Hz at 12 kHz).
 const smoothing=1-Math.pow(1-.16,3000/rate);
 const scale=1/channels.length;
 let last=0,lastLow=0,lp=0;
 for(let i=0;i<n;i++){
  let power=0,low=0;
  for(let p=i*hop;p<(i+1)*hop;p++){
   let x=0;for(let c=0;c<channels.length;c++)x+=Math.abs(channels[c][p]||0);
   x*=scale;lp+=smoothing*(x-lp);power+=x*x;low+=lp*lp;
  }
  power=Math.sqrt(power/hop);low=Math.sqrt(low/hop);
  flux[i]=Math.max(0,power-last)+.55*Math.max(0,low-lastLow);accent[i]=low;
  last=power;lastLow=low;
 }
 return {flux,accent};
}
function gridScore(flux,lag){const phase=new Float64Array(lag);for(let i=0;i<flux.length;i++){const p=i%lag;phase[p]+=flux[i];}let bi=0,best=0;for(let i=0;i<lag;i++){let s=0;for(let d=-2;d<=2;d++)s+=phase[(i+d+lag)%lag];if(s>best){best=s;bi=i}}return {phase:bi,fit:best/(phase.reduce((a,b)=>a+b,0)||1)};}
function weightAt(series,k,r=3){let v=0;for(let i=Math.max(0,k-r);i<=Math.min(series.length-1,k+r);i++)v=Math.max(v,series[i]);return v;}
function regularPulse(flux,avg){
 const events=[];let loud=0;for(const x of flux)loud=Math.max(loud,x);
 const gate=Math.max(avg*4,loud*.23);
 for(let i=1;i+1<flux.length;i++){if(flux[i]<gate||flux[i]<flux[i-1]||flux[i]<flux[i+1])continue;
  const previous=events.at(-1);if(previous!==undefined&&i-previous<12){if(flux[i]>flux[previous])events[events.length-1]=i;}else events.push(i);}
 const gaps=events.slice(1).map((n,i)=>n-events[i]).sort((a,b)=>a-b);if(gaps.length<10)return null;
 const med=gaps[Math.floor(gaps.length/2)];if(med<28||med>120)return null;
 const near=gaps.filter(g=>Math.abs(g-med)<=Math.max(2,med*.055));if(near.length/gaps.length<.83)return null;
 const rough=mean(near),first=events[0], numbered=events.map(i=>[Math.round((i-first)/rough),i]);
 const jMean=mean(numbered.map(v=>v[0])),tMean=mean(numbered.map(v=>v[1]));
 const denom=numbered.reduce((z,[j])=>z+(j-jMean)**2,0);
 const lag=denom?numbered.reduce((z,[j,i])=>z+(j-jMean)*(i-tMean),0)/denom:rough;
 const phase=tMean-jMean*lag;return {events,lag,phase};
}
export function detect(channels,rate){
 if(!channels.length||channels[0].length/rate<6)return UNKNOWN;
 const {flux,accent}=onsetEnvelope(channels,rate), avg=mean(flux);
 if(avg<.00005)return UNKNOWN;
 const centered=Float32Array.from(flux,v=>Math.max(0,v-avg*.8)), peaks=[];
 for(let lag=28;lag<=120;lag++){const s=similarity(centered,lag);if(s<.10||s<similarity(centered,lag-1)||s<similarity(centered,lag+1))continue;
  const g=gridScore(centered,lag), b=6000/lag, prior=b>=78&&b<=172?1:.87;
  const strength=(s*.55+similarity(centered,lag*2)*.22+g.fit*.23)*prior;peaks.push({lag,s,strength,...g});
 }
 peaks.sort((a,b)=>b.strength-a.strength);const pulse=regularPulse(flux,avg);const best=pulse?{lag:pulse.lag,strength:1,fit:1,s:1}:peaks[0];
 if(!best||best.strength<.26||best.fit<.21||best.s<.22)return UNKNOWN;
 const runner=peaks.find(p=>Math.abs(p.lag-best.lag)>2&&Math.abs(p.lag/best.lag-2)>.08&&Math.abs(best.lag/p.lag-2)>.08);
 if(!pulse&&runner&&runner.strength>best.strength*.93&&runner.fit>best.fit*.83)return UNKNOWN;
 const tick=Math.round(rate*STEP)/rate;
 const early=regularPulse(flux.subarray(0,Math.min(1400,flux.length)),avg);
 const seed=early||pulse;
 const traced=seed?followOnsets(flux,Math.round(seed.phase),seed.lag,tick):null;
 const positions=traced?traced.beats.map(t=>Math.round(t/tick)):[];
 if(!positions.length){
  if(pulse)for(let j=0;pulse.phase+j*best.lag<accent.length-3;j++)positions.push(Math.round(pulse.phase+j*best.lag));
  else for(let i=best.phase;i<accent.length;i+=best.lag)positions.push(i);
 }
 const bp=positions.map(i=>weightAt(accent,i,6));
 let mt=null,origin=null,aligned=null;
 if(bp.length>=10){
  const top=bp.slice().sort((a,b)=>a-b)[Math.floor(bp.length*.9)], base=mean(bp);
  const sc=[3,4,5,7].filter(m=>bp.length>=3*m).map(m=>{
   const means=Array.from({length:m},(_,j)=>mean(bp.filter((_,i)=>i%m===j).map(v=>Math.min(v,top*1.4))));
   const strong=Math.max(...means), rest=(means.reduce((s,v)=>s+v,0)-strong)/(m-1);
   const ac=similarity(Float32Array.from(bp,v=>v-base),m);
   return {m,ac,phase:means.indexOf(strong),v:(strong-rest)/(strong+rest+.00001)*Math.max(0,ac)};
  }).sort((a,b)=>b.v-a.v);
  if(sc[0]?.v>.22&&sc[0].ac>.42&&(!sc[1]||sc[0].v>sc[1].v*1.24)){
   mt=sc[0].m===7?null:sc[0].m+'/4';
   if(mt&&(traced||pulse))origin=Math.max(0,positions[sc[0].phase]*tick);
   if(mt&&traced)aligned=traced.beats.slice(sc[0].phase);
  }
 }
 if(mt&&(pulse||traced)){
  const scale=Math.max(.001,...bp), transient=positions.map(p=>weightAt(flux,p,4)), ts=Math.max(.001,...transient);
  const frames=bp.map((low,i)=>[low/scale,transient[i]/ts]),dub=validateGrouping(frames);
  if(dub&&dub!==Number(mt.split('/')[0])){mt=null;origin=null;aligned=null;}
 }
 const trackedTempo=traced&&traced.beats.length>2?60*(traced.beats.length-1)/(traced.beats.at(-1)-traced.beats[0]):null;
 const tempo=trackedTempo||60/tick/best.lag, normal=Math.abs(tempo-Math.round(tempo))<.045?Math.round(tempo):Math.round(tempo*100)/100;
 return {bpm:normal,meter:mt,origin,map:aligned};
}
function localAnalyze(channels,rate){
 const full=detect(channels,rate);
 if(full.bpm)return {...full,source:'full'};
 const length=channels[0]?.length||0,size=Math.floor(rate*14);
 if(length<rate*19)return full;
 const starts=[0,Math.floor((length-size)*.25),Math.floor((length-size)*.55),length-size],candidates=[];
 for(const start of [...new Set(starts)]){const x=detect(channels.map(c=>c.subarray(start,start+size)),rate);if(x.bpm)candidates.push(x.bpm);}
 let best=[];for(const bpm of candidates){const near=candidates.filter(x=>Math.abs(x-bpm)<=Math.max(1,bpm*.01));if(near.length>best.length)best=near;}
 if(best.length<2||best.length<=candidates.length/2)return full;
 const bpm=mean(best);return {bpm:Math.abs(bpm-Math.round(bpm))<.1?Math.round(bpm):+bpm.toFixed(2),meter:null,origin:null,map:null,source:'windows'};
}
export function analyze(channels,rate){
 const local=localAnalyze(channels,rate);
 if(!channels.length||channels[0].length<rate*6)return local;
 const pcm=normalize8k(channels,rate),gold=predictGolden(pcm);
 if(!gold||!pulseSupported(pcm,gold))return local;
 const same=local.bpm&&Math.abs(local.bpm-gold)<=Math.max(.55,gold*.007);
 const ratio=local.bpm?Math.max(local.bpm,gold)/Math.min(local.bpm,gold):0;
 // Keep strong timeline pulse when an octave mismatch would detach the grid.
 if(!same&&local.map?.length>=12&&ratio>=1.92&&ratio<=2.08)return {...local,engine:'local-dub-grid-octave-guard'};
 if(!same&&local.map?.length>=12)return {...local,engine:'local-dub-tracked-grid'};
 return {bpm:gold,meter:same?local.meter:null,origin:same?local.origin:null,map:same?local.map:null,source:'full',engine:'dub-golden-browser'};
}
// Short click/count-in clips can be too short for the primary model.
// Accept only two independently consistent chains of strong, evenly spaced attacks.
export function shortPulseTempo(channels,rate){
 const seconds=(channels[0]?.length??0)/rate;
 if(seconds<4.8||seconds>12)return null;
 const {flux}=onsetEnvelope(channels,rate),tick=Math.round(rate*STEP)/rate;
 const peak=Math.max(...flux),gate=Math.max(.0003,peak*.28,mean(flux)*4);
 if(peak<=gate)return null;
 const hits=[];
 for(let j=0;j<flux.length-1;j++){
  if(flux[j]<gate||flux[j]<(flux[j-1]??0)||flux[j]<flux[j+1])continue;
  const old=hits.at(-1);
  if(old!==undefined&&j-old<Math.round(.12/tick)){if(flux[j]>flux[old])hits[hits.length-1]=j;}
  else hits.push(j);
 }
 if(hits.length<8||(hits.at(-1)-hits[0])*tick<3.1)return null;
 const gaps=hits.slice(1).map((h,i)=>(h-hits[i])*tick),sort=[...gaps].sort((a,b)=>a-b),period=sort[Math.floor(sort.length/2)];
 const near=(v,d)=>Math.abs(v-d)<=Math.max(.015,d*.034);
 if(period<60/210||period>60/45||!gaps.every(v=>near(v,period)))return null;
 const half=Math.floor(gaps.length/2),a=mean(gaps.slice(0,half)),b=mean(gaps.slice(half));
 if(!near(a,b)||half<3)return null;
 return 60/mean(gaps);
}

// Require two complete bars after the proposed entrance. A padded
// edge or a silent lead-in must not make an otherwise uniform count a downbeat.
export function shortBarSupport(channels,rate,grid,meter){
 if(!grid?.downbeat||grid.uncertain||!grid.fullMap)return false;
 const group=Number(meter?.split('/')[0]),from=grid.barBeatIndex;
 if(!Number.isInteger(from)||!Number.isInteger(group)||group<2||from+2*group>grid.fullMap.length)return false;
 const {flux}=onsetEnvelope(channels,rate),tick=Math.round(rate*STEP)/rate;
 const hits=grid.fullMap.slice(from,from+2*group).map(t=>weightAt(flux,Math.round(t/tick),2));
 return [0,group].every(i=>hits[i]>=Math.max(.0005,1.32*Math.max(...hits.slice(i+1,i+group))));
}

export function effectivelySilentIntro(channels,rate,start,period){const before=Math.max(0,Math.floor((start-.035)*rate)),after=Math.min(channels[0].length,Math.ceil((start+period*4)*rate));if(before<=0||after<=Math.floor(start*rate))return false;let prefixPeak=0,prefixPower=0,n=0,entryPeak=0,entryPower=0,m=0;for(const x of channels){for(let i=0;i<before;i++){const v=Math.abs(x[i]||0);prefixPeak=Math.max(prefixPeak,v);prefixPower+=v*v;n++;}for(let i=Math.floor(start*rate);i<after;i++){const v=Math.abs(x[i]||0);entryPeak=Math.max(entryPeak,v);entryPower+=v*v;m++;}}return entryPeak>.006&&prefixPeak<=Math.min(.001,entryPeak*.01)&&Math.sqrt(prefixPower/Math.max(1,n))<=Math.min(.00025,Math.sqrt(entryPower/Math.max(1,m))*.01);}
export function traceGrid(channels,rate,tempo,meter,barMeter=meter){
 if(!tempo)return null;
 const {flux,accent}=onsetEnvelope(channels,rate),unit=Number(meter?.split('/')[1])||4;
 const grid=alignKnownTempo(flux,accent,tempo*unit/4,barMeter,Math.round(rate*STEP)/rate,kickAttacks(channels,rate),true,(start,period)=>effectivelySilentIntro(channels,rate,start,period));
 if(grid?.lock?.strong){const shape=corroborateTransientShapes(channels,rate,grid,barMeter);grid.lock={...grid.lock,...shape,strong:shape.strong};}
 return grid;
}
if(typeof self!=='undefined'&&typeof document==='undefined'&&self.location.pathname?.endsWith('/beat-worker.js'))self.onmessage=({data})=>{
 try{const {channels,rate,tempo,meter}=data;self.postMessage(tempo?traceGrid(channels,rate,tempo,meter):analyze(channels,rate));}
 catch{self.postMessage({error:'Analysis could not process this clip'});}
};

// Independent of attack loudness: compare normalized low / middle / high
// spectral-band energy and attack decay shape around each fitted beat.
// A prominent backbeat alone is not evidence of an opening downbeat.
export function corroborateTransientShapes(channels,rate,grid,meter){
 const group=Number(meter?.split('/')[0]),start=grid?.barBeatIndex,map=grid?.fullMap;
 if(!grid?.lock?.strong||!map||!Number.isInteger(start)||!(group>=2))return {strong:false,reason:'No established opening accent'};
 const rows=[],half=group*Math.min(16,Math.floor((map.length-start)/group)),pre=.025,post=.075;
 const a=Math.exp(-2*Math.PI*150/rate),b=Math.exp(-2*Math.PI*1500/rate);
 for(let k=start;k<start+half;k++){
  const time=map[k],from=Math.max(0,Math.floor((time-pre)*rate)),mid=Math.floor(time*rate),to=Math.min(channels[0].length,Math.floor((time+post)*rate));
  let low=0,midBand=0,high=0,early=0,late=0;
  for(const data of channels){let l=0,m=0;
   for(let i=from;i<to;i++){const x=data[i]||0;l=a*l+(1-a)*x;m=b*m+(1-b)*x;
    if(i<mid)continue;
    low+=l*l;midBand+=(m-l)**2;high+=(x-m)**2;
    if(i-mid<rate*.025)early+=x*x;else late+=x*x;
   }
  }
  const total=low+midBand+high;
  rows.push(total>1e-7?[low/total,midBand/total,high/total,early/Math.max(1e-8,early+late)]:null);
 }
 const bars=[];
 for(let i=0;i+group<=rows.length;i+=group){const row=rows.slice(i,i+group);if(row.every(Boolean))bars.push(row);}
 if(bars.length<6)return {strong:false,reason:'Too few complete transient-shape groups'};
 const split=Math.floor(bars.length/2),parts=[bars.slice(0,split),bars.slice(split)];
 const avg=(part,pos)=>Array.from({length:4},(_,j)=>mean(part.map(row=>row[pos][j])));
 const distance=(x,y)=>Math.hypot(...x.map((v,j)=>v-y[j]));
 const scores=parts.map(part=>{const first=avg(part,0),other=Array.from({length:group-1},(_,i)=>avg(part,i+1)),hits=part.filter(r=>distance(r[0],first)<.20).length;
  return {first,separation:Math.min(...other.map(r=>distance(first,r))),lowAdvantage:first[0]-Math.max(...other.map(r=>r[0])),agreement:hits/part.length};
 });
 const [x,y]=scores;
 const strong=distance(x.first,y.first)<=.12&&scores.every(v=>v.first[0]>=.32&&v.separation>=.085&&v.agreement>=.75);
 return {strong,reason:strong?'Repeated opening low-band transient shape':'Opening transient type unclear',shapeBars:bars.length,shapeSeparation:Math.min(x.separation,y.separation),lowAdvantage:Math.min(x.lowAdvantage,y.lowAdvantage)};
}

// A 6/8 model reading can denote dotted-quarter pulse instead of quarter-note
// BPM. Try both interpretations, but only convert when the grid's independent
// phase and opening-shape checks corroborate exactly one.
export function traceModelGrid(channels,rate,bpm,meter,barMeter=meter,meterConfidence=null){
 const primary=traceGrid(channels,rate,bpm,meter,barMeter);
 if(meter!=='6/8'||meterConfidence!=='high'||!Number.isFinite(bpm))return {bpm,grid:primary};
 const converted=bpm*1.5;
 if(converted>320)return {bpm,grid:primary};
 const alternate=traceGrid(channels,rate,converted,meter,barMeter);
 if(primary?.lock?.strong&&alternate?.lock?.strong)return {bpm,grid:{...primary,lock:{strong:false,reason:'Quarter or dotted-quarter pulse ambiguous'}}};
 if(!primary?.lock?.strong&&alternate?.lock?.strong)return {bpm:converted,grid:alternate,rawBpm:bpm,compoundPulse:true};
 return {bpm,grid:primary};
}

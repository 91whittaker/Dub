// Each call stays inside Dub's existing 60-second model limit. Balanced
// windows avoid dropping a short final section or over-weighting the intro.
export function coverageWindows(duration){
 if(!Number.isFinite(duration)||duration<=60)return [];
 const count=Math.ceil(duration/45), size=duration/count;
 return Array.from({length:count},(_,i)=>({start:i*size,length:(i===count-1?duration:(i+1)*size)-i*size}));
}

const valid=v=>Number.isFinite(v)&&v>=35&&v<=320;
const close=(a,b)=>Math.abs(a-b)/Math.max(a,b)<=.055;
const related=(a,b)=>[.5,1,2].some(scale=>close(a,b*scale));
const readMeter=r=>r.experimental_preview??{};
const clean=m=>typeof m==='string'&&/^[2-9]\/(?:2|4|8|16)$/.test(m);
export function coverageConflict(primary,sections){
 const meter=readMeter(primary).meter;
 const credible=sections.filter(s=>s.length>=18&&valid(s.result?.bpm));
 const shifts=valid(primary.bpm)?credible.filter(s=>!related(s.result.bpm,primary.bpm)):[];
 const strongShift=shifts.some(s=>readMeter(s.result).confidence==='high')||
  shifts.some((s,i)=>shifts.slice(i+1).some(x=>close(s.result.bpm,x.result.bpm)));
 if(strongShift)return 'Tempo differs across sections';
 if(clean(meter)){
  const others=credible.map(s=>readMeter(s.result)).filter(m=>clean(m.meter)&&m.meter!==meter);
  if(others.some(m=>m.confidence==='high')||others.some((m,i)=>others.slice(i+1).some(n=>n.meter===m.meter)))
   return 'Meter differs across sections';
 }
 return null;
}

// Recurring octave ambiguity is not a meter decision. Preserve both
// measured tempo families with their independent section support.
export function octaveFamilyEvidence(primary,sections){
 const credible=sections.filter(s=>s.length>=18&&valid(s.result?.bpm));
 if(!valid(primary?.bpm)||credible.length<4)return null;
 // Compound pulse conventions can involve 3:2, not just half/double.
 if([primary,...credible.map(s=>s.result)].some(r=>clean(readMeter(r).meter)&&!readMeter(r).meter.endsWith('/4')))return null;
 const center=primary.bpm, near=(a,b)=>Math.abs(a-b)/Math.max(a,b)<=.025;
 if(credible.some(s=>![.5,1,2].some(k=>near(s.result.bpm,center*k))))return null;
 const match=scale=>credible.filter(s=>near(s.result.bpm,center*scale));
 const base=match(1),slow=match(.5),fast=match(2),other=slow.length>=2?slow:fast.length>=2?fast:[];
 if(base.length<2||other.length<2||slow.length>=2&&fast.length>=2)return null;
 const median=a=>{const v=a.slice().sort((x,y)=>x-y),k=v.length>>1;return v.length%2?v[k]:(v[k-1]+v[k])/2;};
 const summarize=rows=>{
  const bpm=median(rows.map(s=>s.result.bpm)),votes=new Map();
  for(const s of rows){const m=readMeter(s.result);if(clean(m.meter))votes.set(m.meter,(votes.get(m.meter)||0)+1);}
  const order=[...votes].sort((a,b)=>b[1]-a[1]);const meter=order[0]?.[1]>=2&&order[0]?.[1]>=(rows.length*.67)&&(!order[1]||order[0][1]>order[1][1])?order[0][0]:null;
  return {bpm:Math.round(bpm*100)/100,sections:rows.length,meter,meterSections:meter?order[0][1]:0};
 };
 const [lower,higher]=[summarize(base),summarize(other)].sort((a,b)=>a.bpm-b.bpm);
 if(!near(higher.bpm,lower.bpm*2))return null;
 return {lower,higher,observedSections:credible.length,ambiguous:true};
}

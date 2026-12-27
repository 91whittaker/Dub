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

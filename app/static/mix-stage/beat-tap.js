export const medianTap=a=>{const q=[...a].sort((x,y)=>x-y),i=q.length>>1;return !q.length?NaN:q.length%2?q[i]:(q[i-1]+q[i])/2;};
export const wrappedTap=(v,p)=>((v+p/2)%p+p)%p-p/2;
export function analyzeBeatTaps(input){
 const taps=input.filter(t=>Number.isFinite(t.ms)).slice(-48),blank={pulseBpm:null,phase:null,phaseError:null,usable:0,confidence:'waiting'};
 if(taps.length<3)return blank;
 let start=0;for(let i=1;i<taps.length;i++){const g=taps[i].ms-taps[i-1].ms;if(g>2600||g<=0)start=i;}
 const run=taps.slice(start);if(run.length<3)return blank;
 const intervals=run.slice(1).map((t,i)=>t.ms-run[i].ms),valid=intervals.filter(n=>n>=115&&n<=2000),seed=medianTap(valid);
 if(!Number.isFinite(seed))return blank;
 const tol=Math.max(26,seed*.20),inliers=valid.filter(g=>Math.abs(g-seed)<=tol),tempo=medianTap(inliers);
 if(inliers.length<2||inliers.length/intervals.length<.5)return blank;
 const mad=medianTap(inliers.map(g=>Math.abs(g-tempo))),stable=inliers.length>=4&&inliers.length/intervals.length>=.67&&mad/tempo<=.075;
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

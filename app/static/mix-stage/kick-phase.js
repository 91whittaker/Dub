// A separate low-band attack trace, before rectification; hats and voice peaks do not define the bass pulse.
export function kickAttacks(channels,rate){
 const step=Math.max(1,Math.round(rate*.01)),n=Math.floor(channels[0].length/step),out=new Float32Array(n);
 const a=1-Math.exp(-2*Math.PI*145/rate),b=1-Math.exp(-2*Math.PI*43/rate);
 const state=channels.map(()=>({l:0,l2:0,l3:0,h:0,prev:0,med:0}));
 for(let frame=0;frame<n;frame++){
  let attack=0;
  for(let c=0;c<channels.length;c++){
   let power=0;const s=state[c],x=channels[c];
   for(let j=frame*step,end=j+step;j<end;j++){
    const sample=x[j]||0;
    s.l+=a*(sample-s.l);s.l2+=a*(s.l-s.l2);s.l3+=a*(s.l2-s.l3);s.h+=b*(s.l3-s.h);
    const band=s.l3-s.h;power+=band*band;
   }
   const e=Math.sqrt(power/step);
   attack+=Math.max(0,e-Math.max(s.prev*.92,s.med*.8));
   s.med=s.med*.87+e*.13;s.prev=e;
  }
  out[frame]=attack/channels.length;
 }
 return out;
}
const wrap=(x,p)=>((x%p)+p)%p;
const med=a=>{const b=a.slice().sort((i,j)=>i-j);return b[Math.floor(b.length/2)]||0;};
export function chooseKickPhase(kick,phase,period){
 if(!kick?.length)return null;
 const n=kick.length, count=Math.min(3,Math.floor(n/(period*16)));
 if(count<1)return null;
 const w=Math.max(2,Math.floor(period*.09)), preferred=[];
 for(let section=0;section<count;section++){
  const start=Math.floor(n*section/count),end=Math.floor(n*(section+1)/count),peaks=[];
  for(let i=start;i<end;i++)peaks.push(kick[i]);
  peaks.sort((a,b)=>a-b);
  const ceiling=peaks[Math.floor(peaks.length*.98)]||0;
  if(ceiling<.00012)continue;
  const candidates=[0,1].map(k=>{
   const p=wrap(phase+k*period/2,period),hits=[],shift=[];
   for(let t=p+Math.ceil((start-p)/period)*period;t<end-w;t+=period){
    const center=Math.round(t);let peak=0,best=center;
    for(let j=Math.max(start,center-w);j<=Math.min(end-1,center+w);j++)if(kick[j]>peak){peak=kick[j];best=j;}
    hits.push(Math.min(1,peak/ceiling));
    if(peak>=ceiling*.30)shift.push(best-t);
   }
   const sorted=hits.sort((a,b)=>a-b),bottom=Math.floor(sorted.length*.14),top=Math.ceil(sorted.length*.92),span=sorted.slice(bottom,top);
   return {strength:span.reduce((s,x)=>s+x,0)/Math.max(1,span.length),cover:shift.length/Math.max(1,hits.length),delta:med(shift)};
  });
  const [x,y]=candidates,best=x.strength>=y.strength?0:1,win=candidates[best],lose=candidates[1-best];
  if(win.cover>=.44&&win.strength>=.24&&win.strength>=lose.strength*1.42+.055)preferred.push({best,delta:win.delta,confidence:win.strength-lose.strength});
 }
 if(!preferred.length)return null;
 const a=preferred.filter(v=>v.best===0),b=preferred.filter(v=>v.best===1);
 if(a.length===b.length||Math.max(a.length,b.length)<Math.ceil(count*.60))return null;
 const best=a.length>b.length?0:1,own=best?b:a;
 return {shift:best*period/2+med(own.map(v=>v.delta)),halfBeat:!!best};
}

// Fit only a small, consistent timing drift over independent parts of the audio.
// Keep the selected tempo label and beat phase; don't chase isolated attacks.
export function fitKickClock(kick,base,period,tick){
 if(!kick?.length||kick.length*tick<38)return null;
 const n=kick.length,W=Math.round(10/tick),hop=Math.round(8/tick),width=Math.round(period*.17),blocks=[];
 const stride=Math.max(1,Math.round(period*.04));
 function score(a,b,off,scale){
  let s=0,k=0;
  for(let t=base+off+Math.ceil((a-base-off)/period)*period;t<b-stride;t+=period){
   const center=Math.round(t);let m=0;
   for(let j=Math.max(a,center-stride);j<=Math.min(b-1,center+stride);j++)m=Math.max(m,kick[j]);
   s+=Math.min(1,m/scale);k++;
  }return k?s/k:0;
 }
 for(let a=0;a+W<=n;a+=hop){
  const b=a+W,sorted=kick.slice(a,b).sort(),scale=sorted[Math.floor(W*.985)];
  if(scale>.00025)blocks.push({a,b,scale,at:a+W/2});
 }
 const reference=Math.max(0,...blocks.map(x=>x.scale));
 const rows=[];
 for(const {a,b,scale,at} of blocks){
  if(scale<reference*.34)continue;
  const options=[];
  for(let d=-width;d<=width;d++)options.push(score(a,b,d,scale));
  const peak=Math.max(...options),i=options.indexOf(peak),center=i-width;
  if(i===0||i===options.length-1||peak<.30||peak<score(a,b,center+period/2,scale)+.045)continue;
  let t=0,w=0;
  for(let j=Math.max(0,i-3);j<=Math.min(options.length-1,i+3);j++){const v=Math.max(0,options[j]-peak*.86);t+=(j-width)*v;w+=v;}
  if(w>0)rows.push({at,d:t/w});
 }
 if(rows.length<5||rows.at(-1).at-rows[0].at<36/tick)return null;
 const slopes=[];
 for(let i=0;i<rows.length;i++)for(let j=i+2;j<rows.length;j++)slopes.push((rows[j].d-rows[i].d)/(rows[j].at-rows[i].at));
 const slope=med(slopes),offset=med(rows.map(r=>r.d-r.at*slope));
 const total=rows.at(-1).at-rows[0].at;
 if(Math.abs(slope)>.004||Math.abs(slope*total)<1.3||Math.abs(offset)>width*1.35)return null;
 const fixed=med(rows.map(r=>r.d)),before=med(rows.map(r=>Math.abs(r.d-fixed))),after=med(rows.map(r=>Math.abs(r.d-offset-r.at*slope)));
 if(after>1.45||after>before*.68)return null;
 return {base:base+offset,period:period*(1+slope),points:rows.length,rateShift:slope,residual:after*tick};
}

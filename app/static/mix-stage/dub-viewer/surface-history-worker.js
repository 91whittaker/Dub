/* Rendering only: actual measured FFT knots. No access to the audio graph. */
let canvas=null,raster=null,words=null;
const pairCache=new Map(),rowCache=new Map();let geometryStamp=null,pairsBuilt=0,pairsReused=0,rowSerial=0;
const clip=x=>Math.max(0,Math.min(1,x)),span=6,glass=1;
// Original rear taper is projection-only; source spectral values stay unchanged.
function draw({w,h,baseH,dpr,classic,palette,wallPalette,rows,fronts,split,exitStart,stamp,reflectionScale=1,orbitPose=null,moving=false}){
 if(stamp!==geometryStamp){pairCache.clear();rowCache.clear();geometryStamp=stamp;}pairsBuilt=0;pairsReused=0;
 const active=new Set(rows.map(r=>r.t));for(const t of rowCache.keys())if(!active.has(t))rowCache.delete(t);
 rows=rows.map(r=>{if(r.x&&r.h){const row={x:r.x,h:r.h,version:++rowSerial};rowCache.set(r.t,row);return {...r,...row};}const cached=rowCache.get(r.t);if(!cached)throw Error('Missing measured history row');return {...r,...cached};});

 // The full measured rows remain in cache. During motion only, draw a
 // peak/min-preserving view of actual samples, with full detail restored
 // when the camera stops. Never average away peaks or fill actual gaps.
 const actualGaps=[];for(let i=1;i<rows.length;i++)if(rows[i].t-rows[i-1].t>.18)actualGaps.push([rows[i-1].t,rows[i].t]);
 function decimate(x,h,groups){
  if(x.length<=groups*2)return {x,h};
  const picked=new Set([0,x.length-1]);let n=0;
  for(let group=0;group<groups;group++){
   let low=-1,high=-1,first=n;const stop=(group+1)/groups;
   while(n<x.length&&(x[n]<=stop||group===groups-1)){if(Number.isFinite(h[n])){if(low<0||h[n]<h[low])low=n;if(high<0||h[n]>h[high])high=n;}n++;}
   if(low>=0)picked.add(low);if(high>=0)picked.add(high);if(n>first){picked.add(first);picked.add(n-1);}
  }
  const ix=[...picked].sort((a,b)=>a-b);return{x:ix.map(i=>x[i]),h:ix.map(i=>h[i])};
 }
 if(moving){
  dpr=Math.min(dpr,.78);
  if(rows.length>10&&rows.at(-1).t-rows[0].t>1){
   const out=[rows[0]],step=(rows.at(-1).t-rows[0].t)/8;let bucket=-1,best=null,score=-1;
   for(let i=1;i<rows.length-1;i++){const row=rows[i],k=Math.floor((row.t-rows[0].t)/step);if(k!==bucket){if(best)out.push(best);bucket=k;best=null;score=-1;}
    let peak=0;for(const v of row.h)if(v>peak)peak=v;if(peak>score){best=row;score=peak;}}
   if(best)out.push(best);out.push(rows.at(-1));rows=out;
  }
  rows=rows.map(r=>({...r,...decimate(r.x,r.h,48),version:r.version+'m'}));
  // The live front remains at full frequency resolution even during motion.
 }
 const W=Math.max(1,Math.round(w*dpr)),H=Math.max(1,Math.round(h*dpr));
 if(!canvas)canvas=new OffscreenCanvas(W,H);
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
 const g=canvas.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
 if(!raster||raster.width!==W||raster.height!==H){raster=g.createImageData(W,H);words=new Uint32Array(raster.data.buffer);}
 words.fill(0);
 // The regular strips contain tens of thousands of tiny triangles. A direct
 // scan-line raster avoids thousands of overlapping Canvas path fills and
 // keeps the original measured geometry and per-row painter ordering.
 const littleEndian=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
 const ink=(rgb,alpha)=>{
  const [r,g,b]=rgb.split(',').map(Number),a=Math.round(alpha*255);
  return littleEndian?(r|(g<<8)|(b<<16)|(a<<24))>>>0:((r<<24)|(g<<16)|(b<<8)|a)>>>0;
 };
 function triangle(x0,y0,x1,y1,x2,y2,color){
  let tmp;
  if(y0>y1){tmp=x0;x0=x1;x1=tmp;tmp=y0;y0=y1;y1=tmp;}
  if(y1>y2){tmp=x1;x1=x2;x2=tmp;tmp=y1;y1=y2;y2=tmp;}
  if(y0>y1){tmp=x0;x0=x1;x1=tmp;tmp=y0;y0=y1;y1=tmp;}
  if(y2-y0<1e-8)return;
  const lo=Math.max(0,Math.ceil(y0-.5)),hi=Math.min(H-1,Math.floor(y2-.5));
  const long=(x2-x0)/(y2-y0),upper=y1>y0?(x1-x0)/(y1-y0):0,lower=y2>y1?(x2-x1)/(y2-y1):0;
  for(let y=lo;y<=hi;y++){
   const q=y+.5,a=x0+(q-y0)*long,b=q<y1?x0+(q-y0)*upper:x1+(q-y1)*lower;
   const left=Math.max(0,Math.ceil(Math.min(a,b)-.5)),right=Math.min(W-1,Math.floor(Math.max(a,b)-.5));
   if(left<=right)words.fill(color,y*W+left,y*W+right+1);
  }
 }
 const yaw=orbitPose?.yaw*2*Math.PI,cy=Math.cos(yaw),sy=Math.sin(yaw),pitch=.55,pc=Math.sqrt(1-pitch*pitch);
 const project=(x,age,y,below=false)=>{
  const a=age/span,width=1-.53*a,q=clip((a-.77)/(.99-.77));y*=1-q*q*(3-2*q);
  if(orbitPose?.explore){
   const X=(x-.5)*cy+(a-.5)*sy,Z=(a-.5)*cy-(x-.5)*sy,Y=(below?-y*reflectionScale:y)*.37,depth=1.46+Z*pc-Y*pitch;
   const scale=orbitPose.fit*orbitPose.scale;
   return [w*(.5+scale*X*.82/depth)+orbitPose.x,baseH*(.47-scale*(Z*pitch+Y*pc)*1.12/depth)+orbitPose.y];
  }
  return [w*(.50+(x-.50)*.98*width+.045*a),baseH*(.84-.58*a-(below?-y*reflectionScale:y)*(classic?.38-.15*a:.38*width))];
 };
 function point(row,i,x){if(x<=row.x[0])return row.h[0];if(i>=row.x.length-1)return row.h.at(-1);
  const lo=row.x[i],hi=row.x[i+1];return row.h[i]+(x-lo)*(row.h[i+1]-row.h[i])/Math.max(1e-10,hi-lo);}
 const colors=Array.from({length:16},(_,j)=>ink(palette[Math.round(j*64/15)],glass));
 function pair(a,b){
  const key=a.t+':'+a.version+'|'+b.t+':'+b.version;
  let cells=pairCache.get(key);if(cells){pairsReused++;return cells;}
  pairsBuilt++;let ai=0,bi=0,prev=null;const out=[];
  for(let x=Math.min(a.x[0],b.x[0]);Number.isFinite(x);){
   while(ai+1<a.x.length&&a.x[ai+1]<=x)ai++;while(bi+1<b.x.length&&b.x[bi+1]<=x)bi++;
   const ha=point(a,ai,x),hb=point(b,bi,x);
   if(prev&&Math.max(ha,hb,prev.ha,prev.hb)>0){
    const mean=(ha+hb+prev.ha+prev.hb)*.25,crest=Math.max(ha,hb,prev.ha,prev.hb);
    out.push(prev.x,prev.ha,prev.hb,x,ha,hb,Math.min(15,Math.round((mean*.76+crest*.24)*17)));
   }
   prev={x,ha,hb};x=Math.min(a.x[ai+1]??Infinity,b.x[bi+1]??Infinity);
  }
  cells=Float64Array.from(out);pairCache.set(key,cells);
  if(pairCache.size>360)pairCache.delete(pairCache.keys().next().value);
  return cells;
 }
 for(let step=1;step<rows.length;step++){
  const k=orbitPose?.explore&&cy<0?rows.length-step:step;
  const a=rows[k-1],b=rows[k];if(a.age>span||b.t-a.t>(moving?1.48:.18)||b.t<a.t||actualGaps.some(([lo,hi])=>a.t<=lo&&b.t>=hi))continue;
  const cells=pair(a,b);
  // Identical measured geometry, but precompute the age-dependent projection
  // and reuse typed slots instead of allocating four coordinate arrays per cell.
  function rowProject(age){
   const ar=age/span,ww=1-.53*ar,q=clip((ar-.77)/(.99-.77)),taper=1-q*q*(3-2*q);
   if(orbitPose?.explore){
    const syar=(ar-.5)*sy,cyar=(ar-.5)*cy,scale=orbitPose.fit*orbitPose.scale;
    return (x,y,slot)=>{const X=(x-.5)*cy+syar,Z=cyar-(x-.5)*sy,Y=y*taper*.37,depth=1.46+Z*pc-Y*pitch;slot[0]=(w*(.5+scale*X*.82/depth)+orbitPose.x)*dpr;slot[1]=(baseH*(.47-scale*(Z*pitch+Y*pc)*1.12/depth)+orbitPose.y)*dpr;};
   }
   const rise=classic?.38-.15*ar:.38*ww;
   return (x,y,slot)=>{slot[0]=w*(.50+(x-.50)*.98*ww+.045*ar)*dpr;slot[1]=baseH*(.84-.58*ar-y*taper*rise)*dpr;};
  }
  const pa=rowProject(a.age),pb=rowProject(b.age);
  let priorX=NaN,U=new Float64Array(2),V=new Float64Array(2),A=new Float64Array(2),B=new Float64Array(2),tmp;
  for(let p=0;p<cells.length;p+=7){
   const x0=cells[p],x1=cells[p+3];
   if(priorX!==x0){pa(x0,cells[p+1],U);pb(x0,cells[p+2],V);}
   pa(x1,cells[p+4],A);pb(x1,cells[p+5],B);const color=colors[cells[p+6]];
   triangle(A[0],A[1],B[0],B[1],V[0],V[1],color);triangle(A[0],A[1],V[0],V[1],U[0],U[1],color);
   tmp=U;U=A;A=tmp;tmp=V;V=B;B=tmp;priorX=x1;
  }
 }
 g.putImageData(raster,0,0);
 for(const front of fronts){
  const {x,height,age,below,wall,trace,traceColor,traceRamp,traceRainbow,traceWidth}=front;
  if(wall){
   g.globalAlpha=1;
   const ramp=traceRamp??palette, color=h=>'rgb('+ramp[Math.round(clip(traceRainbow?h:.14+.86*h)*64)]+')';
   const valid=i=>Number.isFinite(height[i])&&Number.isFinite(height[i+1])&&x[i+1]>x[i]&&Math.max(height[i],height[i+1])>0;
   for(let i=0;i<x.length-1;){
    while(i<x.length-1&&!valid(i))i++;if(i===x.length-1)break;
    let j=i+1;while(j<x.length-1&&valid(j))j++;
    const A=project(x[i],age,0,below),B=project(x[j],age,0,below);
    let pigment=color(height[i]);
    if(A[0]!==B[0]||A[1]!==B[1]){
     pigment=g.createLinearGradient(...A,...B);
     for(let z=i;z<=j;z++)pigment.addColorStop((x[z]-x[i])/(x[j]-x[i]),color(height[z]));
    }
    g.fillStyle=pigment;g.beginPath();g.moveTo(...A);
    for(let z=i;z<=j;z++)g.lineTo(...project(x[z],age,height[z],below));
    g.lineTo(...B);g.closePath();g.fill();i=j;
   }
  }
  if(trace?.x?.length){
   g.globalAlpha=1;g.lineWidth=traceWidth;g.lineJoin='round';g.lineCap='round';
   if(traceColor){g.strokeStyle=traceColor;g.beginPath();}
   const color=h=>'rgb('+traceRamp[Math.round(clip(traceRainbow?h:.14+.86*h)*64)]+')';
   for(let j=1;j<trace.x.length;j++){
    const a=trace.h[j-1],b=trace.h[j];
    if(!Number.isFinite(a)||!Number.isFinite(b)||Math.max(a,b)<=0||trace.x[j]<=trace.x[j-1]||(trace.gap&&trace.x[j]-trace.x[j-1]>trace.gap))continue;
    const A=project(trace.x[j-1],age,a,below),B=project(trace.x[j],age,b,below);
    if(traceColor){g.moveTo(...A);g.lineTo(...B);continue;}
    let ink=traceColor;
    if(!ink&&traceRamp){const x=color(a),y=color(b);ink=x;if(x!==y&&(A[0]!==B[0]||A[1]!==B[1])){ink=g.createLinearGradient(...A,...B);ink.addColorStop(0,x);ink.addColorStop(1,y);}}
    if(!ink)continue;g.strokeStyle=ink;g.beginPath();g.moveTo(...A);g.lineTo(...B);g.stroke();
   }
   if(traceColor)g.stroke();
  }
 }
 g.globalAlpha=1;
 return canvas.transferToImageBitmap();
}
self.onmessage=({data})=>{try{const bitmap=draw(data);self.postMessage({id:data.id,bitmap,stamp:data.stamp,time:data.time,pairsBuilt,pairsReused,orbitPose:data.orbitPose??null},[bitmap]);}catch(e){self.postMessage({id:data.id,error:e.message});}};

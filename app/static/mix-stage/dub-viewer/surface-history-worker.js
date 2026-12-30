/* Rendering only: actual measured FFT knots. No access to the audio graph. */
let canvas=null,raster=null,words=null;
const clip=x=>Math.max(0,Math.min(1,x)),span=6,glass=.86;
// History maintains measured heights; only far-edge opacity fades.
function draw({w,h,baseH,dpr,classic,palette,wallPalette,rows,fronts,split,exitStart}){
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
 function triangle(A,B,C,color){
  let x0=A[0]*dpr,y0=A[1]*dpr,x1=B[0]*dpr,y1=B[1]*dpr,x2=C[0]*dpr,y2=C[1]*dpr;
  if(y0>y1){[x0,x1]=[x1,x0];[y0,y1]=[y1,y0];}
  if(y1>y2){[x1,x2]=[x2,x1];[y1,y2]=[y2,y1];}
  if(y0>y1){[x0,x1]=[x1,x0];[y0,y1]=[y1,y0];}
  if(y2-y0<1e-8)return;
  const lo=Math.max(0,Math.ceil(y0-.5)),hi=Math.min(H-1,Math.floor(y2-.5));
  const long=(x2-x0)/(y2-y0),upper=y1>y0?(x1-x0)/(y1-y0):0,lower=y2>y1?(x2-x1)/(y2-y1):0;
  for(let y=lo;y<=hi;y++){
   const q=y+.5,a=x0+(q-y0)*long,b=q<y1?x0+(q-y0)*upper:x1+(q-y1)*lower;
   const left=Math.max(0,Math.ceil(Math.min(a,b)-.5)),right=Math.min(W-1,Math.floor(Math.max(a,b)-.5));
   if(left<=right)words.fill(color,y*W+left,y*W+right+1);
  }
 }
 const project=(x,age,y,below=false)=>{
  const a=age/span,width=1-.53*a;
  return [w*(.50+(x-.50)*.87*width+.045*a),baseH*(.84-.58*a-(below?-y:y)*(classic?.38-.15*a:.38*width))];
 };
 function point(row,i,x){if(x<=row.x[0])return row.h[0];if(i>=row.x.length-1)return row.h.at(-1);
  const lo=row.x[i],hi=row.x[i+1];return row.h[i]+(x-lo)*(row.h[i+1]-row.h[i])/Math.max(1e-10,hi-lo);}
 for(let k=1;k<rows.length;k++){
  const a=rows[k-1],b=rows[k];if(a.age>span||b.t-a.t>.18||b.t<a.t)continue;
  let ai=0,bi=0,prev=null;
  const u=clip(((a.age+b.age)*.5/span-exitStart)/(1-exitStart)),alpha=glass*(1-u*u*(3-2*u));
  const colors=Array.from({length:16},(_,j)=>ink(palette[Math.round(j*64/15)],alpha));
  
  for(let x=Math.min(a.x[0],b.x[0]);Number.isFinite(x);){
   while(ai+1<a.x.length&&a.x[ai+1]<=x)ai++;while(bi+1<b.x.length&&b.x[bi+1]<=x)bi++;
   const ha=point(a,ai,x),hb=point(b,bi,x),A=project(x,a.age,ha),B=project(x,b.age,hb);
   if(prev&&Math.max(ha,hb,prev.ha,prev.hb)>0){
    const mean=(ha+hb+prev.ha+prev.hb)*.25,crest=Math.max(ha,hb,prev.ha,prev.hb);
    const j=Math.min(15,Math.round((mean*.76+crest*.24)*17)),U=prev.A,V=prev.B;
    triangle(A,B,V,colors[j]);triangle(A,V,U,colors[j]);
   }
   prev={A,B,ha,hb};x=Math.min(a.x[ai+1]??Infinity,b.x[bi+1]??Infinity);
  }
 }
 g.putImageData(raster,0,0);
 for(const front of fronts){
  const {x,height,age,below,wall,trace,traceColor,traceWidth}=front;
  if(wall){
   g.globalAlpha=glass;g.fillStyle='rgb('+wallPalette+')';g.beginPath();
   for(let i=0;i<x.length-1;){
    while(i<x.length-1&&Math.max(height[i],height[i+1])<=0)i++;if(i===x.length-1)break;
    let j=i+1;while(j<x.length-1&&Math.max(height[j],height[j+1])>0)j++;
    g.moveTo(...project(x[i],age,0,below));
    for(let z=i;z<=j;z++)g.lineTo(...project(x[z],age,height[z],below));
    g.lineTo(...project(x[j],age,0,below));g.closePath();i=j;
   }
   g.fill();
  }
  if(trace?.x?.length){
   g.globalAlpha=1;g.strokeStyle=traceColor;g.lineWidth=traceWidth;g.lineJoin='round';g.lineCap='round';g.beginPath();
   for(let j=1;j<trace.x.length;j++){
    if(Math.max(trace.h[j-1],trace.h[j])<=0)continue;
    if(trace.gap&&trace.x[j]-trace.x[j-1]>trace.gap)continue;
    g.moveTo(...project(trace.x[j-1],age,trace.h[j-1],below));g.lineTo(...project(trace.x[j],age,trace.h[j],below));
   }g.stroke();
  }
 }
 g.globalAlpha=1;
 return canvas.transferToImageBitmap();
}
self.onmessage=({data})=>{try{const bitmap=draw(data);self.postMessage({id:data.id,bitmap,stamp:data.stamp,time:data.time},[bitmap]);}catch(e){self.postMessage({id:data.id,error:e.message});}};

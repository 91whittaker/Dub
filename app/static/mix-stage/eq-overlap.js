// Simultaneous candidate collisions, not an automatic masking verdict.
export const EQ_COMPARE_FLOOR=-78;
export function overlapBands(a,b){
 const maxA=Math.max(...a.map(x=>x.db)),maxB=Math.max(...b.map(x=>x.db)),out=[];
 for(let i=0;i<Math.min(a.length,b.length);i++){
  const A=a[i],B=b[i];if(A.db<-69||B.db<-69||A.db<maxA-23||B.db<maxB-23||Math.abs(A.db-B.db)>21)continue;
  const score=Math.min(A.db,B.db)-Math.abs(A.db-B.db)*.3;
  out.push({lo:A.lo,hi:A.hi,hz:Math.sqrt(A.lo*A.hi),score});
 }
 return out.sort((x,y)=>y.score-x.score).slice(0,3);
}
export function eqComparisonTap(ctx,post){
 const splitter=ctx.createChannelSplitter(2),fftSize=8192,step=ctx.sampleRate/fftSize;
 const analyzers=[ctx.createAnalyser(),ctx.createAnalyser()],bins=analyzers.map(a=>{
  a.fftSize=fftSize;a.smoothingTimeConstant=.45;return new Float32Array(fftSize/2);
 });
 post.connect(splitter);analyzers.forEach((a,i)=>splitter.connect(a,i));
 const end=Math.min(20000,ctx.sampleRate*.49);
 const shape=[];for(let lo=20;lo<end;lo*=2**(1/6))shape.push({lo,hi:Math.min(end,lo*2**(1/6)),start:Math.max(1,Math.ceil(lo/step)),stop:Math.min(fftSize/2,Math.ceil(lo*2**(1/6)/step))});
 return {read(){analyzers.forEach((a,i)=>a.getFloatFrequencyData(bins[i]));
  return shape.map(({lo,hi,start,stop})=>{
   let peak=-Infinity;for(let k=start;k<stop;k++)peak=Math.max(peak,bins[0][k],bins[1][k]);
   return {lo,hi,db:Number.isFinite(peak)?peak+20*Math.log10(2/.42):-120};
  });
 },dispose(){try{post.disconnect(splitter);}catch{}splitter.disconnect();}};
}

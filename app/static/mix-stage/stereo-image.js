// Stereo electrical image, measured from the two actual post-insert channels.
export function measureStereoImage(left,right){
 let l=0,r=0,lr=0,m=0,s=0;
 const n=Math.min(left.length,right.length);
 for(let i=0;i<n;i++){
  const a=left[i],b=right[i],mid=(a+b)*.5,side=(a-b)*.5;
  l+=a*a;r+=b*b;lr+=a*b;m+=mid*mid;s+=side*side;
 }
 if(!n||l+r<n*1e-12)return {correlation:null,sideDb:null,mono:false};
 const correlation=l*r>n*n*1e-24?Math.max(-1,Math.min(1,lr/Math.sqrt(l*r))):null;
 return {correlation,sideDb:s<=n*1e-12?-Infinity:m<=n*1e-12?Infinity:10*Math.log10(s/m),mono:s<=Math.max(n*1e-12,(l+r)*1e-10)};
}
export function imagePoint(l,r){return [(l-r)*.5,(l+r)*.5]}

// Measure the actual mid and side with audio-rate sums before reading the
// analyser windows. Independent L/R analyser reads can straddle a render
// quantum and manufacture a side component even from identical channels.
export function makeStereoImageTap(ctx,node,size=2048){
 const up=ctx.createGain();up.channelCount=2;up.channelCountMode='explicit';up.channelInterpretation='speakers';
 const split=ctx.createChannelSplitter(2),sums=[ctx.createGain(),ctx.createGain()];
 const gains=[],meters=sums.map(sum=>{const a=ctx.createAnalyser();a.fftSize=size;sum.connect(a);return a;});
 const windows=[new Float32Array(size),new Float32Array(size)];
 node.connect(up);up.connect(split);
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){const g=ctx.createGain();g.gain.value=i===1&&j===1?-.5:.5;split.connect(g,j);g.connect(sums[i]);gains.push(g);}
 return {read(withTrace=true){
  for(let attempt=0;attempt<3;attempt++){
   const t=ctx.currentTime;meters[0].getFloatTimeDomainData(windows[0]);meters[1].getFloatTimeDomainData(windows[1]);
   if(t===ctx.currentTime)return measureMidSide(windows[0],windows[1],withTrace);
  }
  return null;
 },remove(){try{node.disconnect(up)}catch{}for(const n of [up,split,...gains,...sums,...meters])n.disconnect();}};
}
// Keep exact electrical statistics over EVERY sample, but cap drawing work.
// Each chronological bin retains true min/max side and mid samples; no
// interpolation, invented points, downmix, or missed axis extrema.
export function measureMidSide(mid,side,withTrace=true){
 const n=Math.min(mid.length,side.length),left=withTrace?new Float32Array(n):null,right=withTrace?new Float32Array(n):null,points=[];
 let peak=0,extent=0,l=0,r=0,lr=0,me=0,se=0;
 for(let i=0;i<n;i++){const m=mid[i],s=side[i];if(!Number.isFinite(m)||!Number.isFinite(s))return null;
  const a=Math.fround(m+s),b=Math.fround(m-s),mr=(a+b)*.5,sr=(a-b)*.5;
  if(left){left[i]=a;right[i]=b;}l+=a*a;r+=b*b;lr+=a*b;me+=mr*mr;se+=sr*sr;
  extent=Math.max(extent,Math.hypot(s,m));peak=Math.max(peak,Math.abs(m+s),Math.abs(m-s));}
 if(!n||l+r<n*1e-12)return null;
 if(withTrace){const start=Math.max(0,n-2048),stride=Math.max(1,Math.ceil((n-start)/127));let last=-1;
  const add=i=>{if(i!==last){points.push([side[i],mid[i]]);last=i;}};
  add(start);
  for(let from=start;from<n;from+=stride){const end=Math.min(n,from+stride);let a=from,b=from,c=from,d=from;
   for(let i=from+1;i<end;i++){if(side[i]<side[a])a=i;if(side[i]>side[b])b=i;if(mid[i]<mid[c])c=i;if(mid[i]>mid[d])d=i;}
   const ids=[a,b,c,d].sort((x,y)=>x-y);for(const i of ids)add(i);
  }add(n-1);
 }
 const correlation=l*r>n*n*1e-24?Math.max(-1,Math.min(1,lr/Math.sqrt(l*r))):null;
 const sideDb=se<=n*1e-12?-Infinity:me<=n*1e-12?Infinity:10*Math.log10(se/me),mono=se<=Math.max(n*1e-12,(l+r)*1e-10);
 return {correlation,sideDb,mono,points,left,right,peak,extent};
}
// Reserve headroom for up to 200% side gain. Input-referenced scale does
// not shrink the display just because width increases.
export function widenerScopeGain(input,output){
 return Math.min(12,.92/Math.max(.015,2*(input?.extent??0),output?.extent??0));
}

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

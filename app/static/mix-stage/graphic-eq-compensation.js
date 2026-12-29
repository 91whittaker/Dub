// Solve cascaded Web Audio/RBJ peaking sections against command gain at each
// band center. The broader compensated bands leave less ripple between bands.
const HALF_BANDWIDTH=Math.asinh(.5);
// RBJ bandwidth prewarping: preserve approximately one-octave bandwidth
// across centers as they approach Nyquist, rather than fixed digital Q.
const qualityAt=w=>.5/Math.sinh(HALF_BANDWIDTH*w/Math.sin(w));
export function graphicSectionQ(rate,f){return qualityAt(2*Math.PI*Math.min(f,rate*.49)/rate);}
const cache=new Map();
export function solveGraphicGains(rate, frequencies, commands){
 if(commands.every(v=>v===0))return commands.slice();
 const centers=frequencies.map(f=>Math.min(f,rate*.49));
 const cacheKey=rate+':'+centers.join(',')+':'+commands.join(',');
 const stored=cache.get(cacheKey);if(stored)return stored;
 const n=centers.length;
 const angles=centers.map(f=>2*Math.PI*f/rate);
 // For a peaking biquad, magnitude² = (R + a²A²)/(R + a²/A²).
 // R uses the cosine distance to the center; in this formulation
 // the sin(test frequency) factor is carried in a.
 const cells=angles.map(w=>angles.map(w0=>[(Math.cos(w)-Math.cos(w0))**2,(Math.sin(w0)*Math.sin(w)/(2*qualityAt(w0)))**2]));
 const gains=commands.slice(), factor=Math.LN10/20;

 for(let iter=0;iter<10;iter++){
  const matrix=cells.map((row,i)=>{
   let observed=0;
   const coeff=row.map(([r,k],j)=>{const a=Math.exp(gains[j]*factor),up=k*a,dn=k/a;observed+=10*Math.log10((r+up)/(r+dn));return .5*(up/(r+up)+dn/(r+dn));});
   return [...coeff,commands[i]-observed];
  });
  if(matrix.every(row=>Math.abs(row[n])<.0001))break;
  for(let c=0;c<n;c++){
   let best=c;for(let r=c+1;r<n;r++)if(Math.abs(matrix[r][c])>Math.abs(matrix[best][c]))best=r;
   if(Math.abs(matrix[best][c])<1e-8)continue;
   [matrix[c],matrix[best]]=[matrix[best],matrix[c]];
   const d=matrix[c][c];for(let j=c;j<=n;j++)matrix[c][j]/=d;
   for(let r=0;r<n;r++)if(r!==c){const a=matrix[r][c];for(let j=c;j<=n;j++)matrix[r][j]-=a*matrix[c][j];}
  }
  for(let i=0;i<n;i++)gains[i]=Math.max(-45,Math.min(45,gains[i]+Math.max(-8,Math.min(8,matrix[i][n]))));
 }
 if(cache.size>=128)cache.delete(cache.keys().next().value);
 cache.set(cacheKey,gains);return gains;
}

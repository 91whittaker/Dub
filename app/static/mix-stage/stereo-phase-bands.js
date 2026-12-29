// Inspect energy-weighted L/R cancellation by band, independently of overall correlation.
const N=4096,win=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(i*2*Math.PI/(N-1)));
const re=new Float64Array(N),im=new Float64Array(N),rev=new Uint16Array(N);
const edges=[25,120,500,2000,6000,16000],names=['Bass','Low mids','Mids','High mids','Highs'];
const cos=Float64Array.from({length:N/2},(_,i)=>Math.cos(i*2*Math.PI/N));
const sin=Float64Array.from({length:N/2},(_,i)=>-Math.sin(i*2*Math.PI/N));
for(let i=1;i<N;i++)rev[i]=(rev[i>>1]>>1)|((i&1)?N>>1:0);
export function measurePhaseBands(l,r,rate){
 const offset=Math.min(l.length,r.length)-N;if(offset<0||!(rate>0))return null;
 for(let i=0;i<N;i++){const j=rev[i];re[j]=l[offset+i]*win[i];im[j]=r[offset+i]*win[i];}
 for(let span=2;span<=N;span*=2){
  const half=span/2,step=N/span;
  for(let start=0;start<N;start+=span)for(let j=0;j<half;j++){
   const a=start+j,b=a+half,k=j*step,x=re[b]*cos[k]-im[b]*sin[k],y=re[b]*sin[k]+im[b]*cos[k];
   re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
  }
 }
 let total=0;const bands=[];
 for(let p=0;p<names.length;p++){
  let ll=0,rr=0,lr=0;
  for(let k=Math.max(1,Math.ceil(edges[p]*N/rate));k<Math.min(N/2,Math.ceil(edges[p+1]*N/rate));k++){
   const w=(N-k)%N,ar=(re[k]+re[w])*.5,ai=(im[k]-im[w])*.5,br=(im[k]+im[w])*.5,bi=(re[w]-re[k])*.5;
   ll+=ar*ar+ai*ai;rr+=br*br+bi*bi;lr+=ar*br+ai*bi;
  }
  const power=ll+rr;total+=power;bands.push({band:names[p],power,corr:ll*rr>1e-12?Math.max(-1,Math.min(1,lr/Math.sqrt(ll*rr))):0,monoLoss:power>0?10*Math.log10(Math.max(1e-9,1+2*lr/power)):0});
 }
 // Avoid false warnings from quiet leakage, silence or an unbalanced hard-panned signal.
 return bands.filter(b=>b.power>=Math.max(1e-6,total*.0125)&&b.corr<=-.35&&b.monoLoss<=-2)
  .sort((a,b)=>(b.power*Math.min(18,-b.monoLoss))-(a.power*Math.min(18,-a.monoLoss)))[0]??null;
}

// Accumulate signed extrema as samples arrive; the saved source is untouched.
const BLOCK=96;
export function newCapturePeaks(){const lo=[],hi=[];let n=0,a=Infinity,b=-Infinity;
 return {append(samples){for(const v of samples){a=Math.min(a,v);b=Math.max(b,v);n++;if(n===BLOCK){lo.push(a);hi.push(b);a=Infinity;b=-Infinity;n=0;}}}, range(start,end){
  const first=Math.max(0,Math.floor(start/BLOCK)),last=Math.min(lo.length+(n>0),Math.ceil(end/BLOCK));
  let low=0,high=0;for(let i=first;i<last;i++){low=Math.min(low,i===lo.length?a:lo[i]);high=Math.max(high,i===hi.length?b:hi[i]);}return [low,high];
 },get samples(){return lo.length*BLOCK+n;}};
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function paintCaptureWave(canvas,peaks,rate,pxPerSecond,from,width,rightPeaks=null){
 if(width<=0||!canvas||!peaks)return;
 const dpr=Math.min(2,window.devicePixelRatio||1),n=Math.max(1,Math.ceil(width*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
 const ink=canvas.ownerDocument?.documentElement.dataset.finish==='glass'?'#000000':'#ffddec';
 const key=[peaks.samples,rightPeaks?.samples??0,rate,pxPerSecond,Math.round(from),n,h,ink].join('|');if(canvas.dataset.paintKey===key)return;canvas.dataset.paintKey=key;
 canvas.style.left=from+'px';canvas.style.width=width+'px';canvas.width=n;canvas.height=h;
 const c=canvas.getContext('2d');c.clearRect(0,0,n,h);c.fillStyle=ink;
 const channels=rightPeaks?[peaks,rightPeaks]:[peaks], lane=h/channels.length,amp=lane*.47,per=rate/(pxPerSecond*dpr);
 channels.forEach((data,i)=>{
  const center=(i+.5)*lane;
  for(let x=0;x<n;x++){
   const start=from*rate/pxPerSecond+x*per;if(start>=data.samples)break;
   const [low,high]=data.range(start,start+per),y0=center-clamp(high,-1,1)*amp,y1=center-clamp(low,-1,1)*amp;
   c.fillRect(x,Math.floor(y0),1,Math.max(1,Math.ceil(y1-y0)));
  }
 });
}

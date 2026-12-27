const cache=new WeakMap();
function index(samples){
 let block=32;while(Math.ceil(samples.length/block)>131072)block*=2;
 const n=Math.ceil(samples.length/block);const lows=new Float32Array(n),highs=new Float32Array(n);
 for(let i=0;i<n;i++){let lo=Infinity,hi=-Infinity;for(let j=i*block;j<Math.min(samples.length,(i+1)*block);j++){const v=samples[j];if(v<lo)lo=v;if(v>hi)hi=v;}lows[i]=lo;highs[i]=hi;}
 const levels=[[lows,highs]];
 while(levels.at(-1)[0].length>1){const [a,b]=levels.at(-1),l=new Float32Array(Math.ceil(a.length/2)),h=new Float32Array(l.length);for(let i=0;i<l.length;i++){const k=i*2;l[i]=Math.min(a[k],a[k+1]??Infinity);h[i]=Math.max(b[k],b[k+1]??-Infinity);}levels.push([l,h]);}
 return {samples,block,levels};
}
export function extrema(w,a,b){
 const {samples:s,block:k,levels}=w;let begin=Math.max(0,Math.min(s.length,a)),end=Math.max(begin,Math.min(s.length,b)),lo=Infinity,hi=-Infinity;
 if(end===begin)return [0,0];
 while(begin<end&&begin%k){const v=s[begin++];if(v<lo)lo=v;if(v>hi)hi=v;}
 while(end>begin&&end%k){const v=s[--end];if(v<lo)lo=v;if(v>hi)hi=v;}
 for(let i=begin/k,j=end/k;i<j;){let z=0;while(z+1<levels.length&&i%(2**(z+1))===0&&i+2**(z+1)<=j)z++;const [l,h]=levels[z],n=i/(2**z);lo=Math.min(lo,l[n]);hi=Math.max(hi,h[n]);i+=2**z;}
 return [lo,hi];
}
export function indexes(buffer){
 if(!cache.has(buffer))cache.set(buffer,Array.from({length:Math.min(buffer.numberOfChannels,2)},(_,i)=>index(buffer.getChannelData(i))));
 return cache.get(buffer);
}
export function paintWave(canvas,buffer,from,duration,totalWidth,left,right,color,maxPixels=Infinity){
 const cssWidth=Math.ceil(right-left);if(cssWidth<1)return;
 const dpr=Math.min(2,window.devicePixelRatio||1), w=Math.max(1,Math.min(maxPixels,Math.ceil(cssWidth*dpr))),h=Math.round(42*dpr);
 canvas.style.left=left+'px';canvas.style.width=cssWidth+'px';canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d'),planes=indexes(buffer), rate=buffer.sampleRate;g.clearRect(0,0,w,h);g.strokeStyle=color;g.lineWidth=1;
 canvas.dataset.channels=String(planes.length);
 if(planes.length===2){
  g.lineWidth=1;g.globalAlpha=.38;g.beginPath();g.moveTo(0,Math.floor(h/2)+.5);g.lineTo(w,Math.floor(h/2)+.5);g.stroke();g.globalAlpha=1;
 }
 for(const [ch,wave] of planes.entries()){
  const mid=(ch+.5)*h/planes.length,half=h*.465/planes.length;
  g.globalAlpha=.34;g.beginPath();g.moveTo(0,Math.round(mid)+.5);g.lineTo(w,Math.round(mid)+.5);g.stroke();g.globalAlpha=1;g.beginPath();
  for(let col=0;col<w;col++){
   const a=Math.floor((from+Math.min(1,(left+(col/w)*cssWidth)/totalWidth)*duration)*rate);
   const endSample=Math.max(0,Math.round((from+duration)*rate));
   if(a>=endSample)break;
   const b=Math.min(endSample,Math.max(a+1,Math.ceil((from+Math.min(1,(left+((col+1)/w)*cssWidth)/totalWidth)*duration)*rate)));
   const [min,max]=extrema(wave,a,b), y0=mid-Math.max(-1,Math.min(1,max))*half,y1=mid-Math.max(-1,Math.min(1,min))*half;
   g.moveTo(col+.5,y0);g.lineTo(col+.5,Math.abs(y0-y1)<.5?y1+.6:y1);
  }
  g.stroke();
  if(cssWidth>=56&&planes.length===1){
   const top=ch*h/planes.length,x=5*dpr,y=top+2*dpr;
   const label='MONO';
   g.font='700 '+8*dpr+'px ui-monospace,monospace';g.textBaseline='top';
   g.fillStyle='#0a111bdc';g.fillRect(x-dpr,y-dpr,g.measureText(label).width+2*dpr,10*dpr);
   g.fillStyle='#e6f0ff';g.fillText(label,x,y);
  }
 }
}

const yieldWavePaint=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function prepareWaveform(buffer){
 if(cache.has(buffer))return;
 const planes=[];
 let tick=performance.now();
 async function giveTime(){if(performance.now()-tick>6){await yieldWavePaint();tick=performance.now();}}
 for(let ch=0;ch<Math.min(buffer.numberOfChannels,2);ch++){
  const samples=buffer.getChannelData(ch);
  let block=32;while(Math.ceil(samples.length/block)>131072)block*=2;
  const n=Math.ceil(samples.length/block), lows=new Float32Array(n),highs=new Float32Array(n);
  for(let i=0;i<n;i++){
   let lo=Infinity,hi=-Infinity;
   for(let j=i*block,e=Math.min(samples.length,j+block);j<e;j++){const v=samples[j];if(v<lo)lo=v;if(v>hi)hi=v;}
   lows[i]=lo;highs[i]=hi;if((i&511)===511)await giveTime();
  }
  const levels=[[lows,highs]];
  while(levels.at(-1)[0].length>1){
   const [a,b]=levels.at(-1),l=new Float32Array(Math.ceil(a.length/2)),h=new Float32Array(l.length);
   for(let i=0;i<l.length;i++){const k=i*2;l[i]=Math.min(a[k],a[k+1]??Infinity);h[i]=Math.max(b[k],b[k+1]??-Infinity);if((i&4095)===4095)await giveTime();}
   levels.push([l,h]);
  }
  planes.push({samples,block,levels});
 }
 if(!cache.has(buffer))cache.set(buffer,planes);
}

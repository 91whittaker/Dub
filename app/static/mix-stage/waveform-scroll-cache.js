const cache=new WeakMap();
export const waveformReady=buffer=>cache.has(buffer);
function rawExtrema(samples,a,b){
 let lo=Infinity,hi=-Infinity;
 for(let i=a;i<b;i++){const v=samples[i];if(v<lo)lo=v;if(v>hi)hi=v;}
 return [lo,hi];
}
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
// Visual headroom only: positive gain is monotonic, but never hard-clamps distinct source peaks.
export function waveformScreenAmplitude(sample,gain){
 const m=Math.min(1,Math.abs(sample));
 return Math.sign(sample)*(gain<=1?m*gain:m*gain/(1+m*(gain-1)));
}
export function paintWave(canvas,buffer,from,duration,totalWidth,left,right,color,maxPixels=Infinity,gain=1,quick=false,horizontalScale=1,cssHeight=42){
 if(canvas.classList.contains('clipwave')&&canvas.ownerDocument?.documentElement.dataset.finish==='glass')color='#000000';
 const cssWidth=right-left;if(!(cssWidth>0&&totalWidth>0&&duration>0))return;
 const dpr=Math.min(3,window.devicePixelRatio||1), w=Math.max(1,Math.min(maxPixels,Math.ceil(cssWidth*dpr*horizontalScale))),h=Math.round(cssHeight*dpr);
 canvas.dataset.wavePixels=String(w);canvas.dataset.waveScale=String(horizontalScale);
 canvas.style.left=left+'px';canvas.style.width=cssWidth+'px';
 if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
 let g;try{g=canvas.getContext('2d');}catch{return false;}
 if(!g)return false;
 const planes=quick?Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>({samples:buffer.getChannelData(i)})):indexes(buffer), rate=buffer.sampleRate;g.clearRect(0,0,w,h);g.strokeStyle=color;g.lineWidth=1;
 canvas.dataset.channels=String(planes.length);
 // Fill only the measured waveform envelope; leave gaps and background untouched.
 const rgb=/^#[0-9a-f]{6}$/i.test(color)?color.slice(1).match(/../g).map(v=>parseInt(v,16)):null;
 // Solid clip fills provide their own black or white contrast ink.
 const contrastInk=color==='#000000'||color==='#ffffff';
 const pearl=canvas.ownerDocument?.documentElement.dataset.finish==='pearl';
 // Raise chroma without tinting the clip. Amber/lime need a deeper center
 // against the pearl panel; darker hues can keep a brighter colored edge.
 const [r,gc,b]=(rgb??[0,0,0]).map(v=>v/255);
 const max=Math.max(r,gc,b),min=Math.min(r,gc,b),chroma=max-min;
 const measuredHue=chroma?((60*(max===r?(gc-b)/chroma:max===gc?(b-r)/chroma+2:(r-gc)/chroma+4))+360)%360:192;
 const hue=chroma<.05?192:measuredHue>=38&&measuredHue<=70?35:measuredHue;
 const neon=level=>'hsl('+hue.toFixed(1)+' 100% '+level+'%)';
 const startFrame=Math.max(0,(from+duration*Math.min(1,left/totalWidth))*rate);
 const stopFrame=Math.min(buffer.length??planes[0]?.samples.length??0,(from+duration*Math.min(1,right/totalWidth))*rate);
 const frames=stopFrame-startFrame;
 const quantizeFrame=t=>Math.ceil(t-1e-7);
 const sampleEnd=quantizeFrame(stopFrame),clipFirst=quantizeFrame(Math.max(0,from*rate)),clipLast=Math.min(planes[0].samples.length,quantizeFrame((from+duration)*rate))-1;
 canvas.dataset.waveRender=frames<w?'sample-line':'peak-envelope';
 const clipGain=Number.isFinite(gain)?Math.max(0,gain):1;
 for(const [ch,wave] of planes.entries()){
  const mid=(ch+.5)*h/planes.length,half=h*.465/planes.length;
  let ink=color;
  if(!contrastInk&&!(canvas.classList.contains('clipwave')&&!pearl)){
   const light=g.createLinearGradient(0,mid-half,0,mid+half),edge=pearl?41:56,core=pearl?48:61;
   light.addColorStop(0,neon(edge));light.addColorStop(.31,neon(core));
   light.addColorStop(.69,neon(core));light.addColorStop(1,neon(edge));
   ink=light;
  }
  g.fillStyle=ink;g.strokeStyle=ink;g.lineWidth=1;g.beginPath();
  const y=v=>mid-waveformScreenAmplitude(v,clipGain)*half;
  if(frames>0&&frames<w){
   // At sample zoom, connect actual samples instead of stamping one sample
   // across a run of columns. Interpolate only between in-clip samples.
   const first=quantizeFrame(startFrame),last=sampleEnd-1;
   if(clipFirst<=clipLast){
    const sampleAt=frame=>{
     const a=Math.min(clipLast,Math.max(clipFirst,Math.floor(frame))),b=Math.min(clipLast,a+1),f=Math.min(1,Math.max(0,frame-a));
     return wave.samples[a]+(wave.samples[b]-wave.samples[a])*f;
    };
    g.moveTo(0,y(sampleAt(startFrame)));
    for(let n=first;n<=last;n++)g.lineTo((n-startFrame)/frames*w,y(wave.samples[n]));
    g.lineTo(w,y(sampleAt(stopFrame)));
    g.lineTo(w,mid);g.lineTo(0,mid);g.closePath();g.fill();
   }
  }else if(frames>0){
   // Preserve the actual peak of each device-pixel bin. Join adjacent
   // peaks at bin centers instead of showing a row of rectangular stamps.
   const high=new Float32Array(w),low=new Float32Array(w);
   for(let col=0;col<w;col++){
    const a=quantizeFrame(startFrame+col/w*frames),b=quantizeFrame(startFrame+(col+1)/w*frames);
    if(b<=a)continue;
    const [min,max]=quick?rawExtrema(wave.samples,a,b):extrema(wave,a,b);
    high[col]=Math.max(0,max);low[col]=Math.min(0,min);
   }
   let col=0;
   while(col<w){
    while(col<w&&!high[col]&&!low[col])col++;
    const first=col;
    while(col<w&&(high[col]||low[col]))col++;
    if(first===col)continue;
    const last=col-1;
    g.moveTo(first,first===0?y(high[first]):mid);
    for(let i=first;i<=last;i++)g.lineTo(i+.5,y(high[i]));
    g.lineTo(col,col===w?y(high[last]):mid);
    g.lineTo(col,col===w?y(low[last]):mid);
    for(let i=last;i>=first;i--)g.lineTo(i+.5,y(low[i]));
    g.lineTo(first,first===0?y(low[first]):mid);
    g.closePath();
   }
   g.fill();
  }
 }
 return true;
}
// A compact vector overview doesn't consume a canvas backing store. Use it
// when a browser refuses a 2D context, without inventing any waveform data.
export function paintWaveFallback(svg,buffer,from,duration,width,color,gain,cssHeight){
 if(svg.classList.contains('clipwave')&&svg.ownerDocument?.documentElement.dataset.finish==='glass')color='#000000';
 const planes=indexes(buffer),count=Math.max(2,Math.min(384,Math.ceil(width)));
 const rate=buffer.sampleRate,first=Math.max(0,Math.ceil(from*rate-1e-7)),end=Math.min(buffer.length,Math.ceil((from+duration)*rate-1e-7));
 svg.setAttribute('viewBox','0 0 '+count+' '+cssHeight);
 svg.setAttribute('preserveAspectRatio','none');svg.style.width=width+'px';svg.style.height=cssHeight+'px';
 const path=svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg','path');
 const d=[];
 for(let ch=0;ch<planes.length;ch++){
  const mid=(ch+.5)*cssHeight/planes.length,span=cssHeight*.465/planes.length;
  for(let i=0;i<count;i++){
   const a=first+Math.floor((end-first)*i/count),b=Math.min(end,Math.max(a+1,first+Math.floor((end-first)*(i+1)/count)));
   if(b<=a)continue;
   const [lo,hi]=extrema(planes[ch],a,b);if(!lo&&!hi)continue;
   const low=mid-waveformScreenAmplitude(Math.min(0,lo),gain)*span,high=mid-waveformScreenAmplitude(Math.max(0,hi),gain)*span;
   d.push('M'+(i+.5)+' '+low.toFixed(2)+'V'+high.toFixed(2));
  }
 }
 path.setAttribute('d',d.join(''));path.setAttribute('stroke',color);path.setAttribute('fill','none');
 svg.replaceChildren(path);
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

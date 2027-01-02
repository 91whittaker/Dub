import './listening-hd.js?v=jan1-rainbow-calibrated-r1';
// The four ramps used by Dub's Listening Mode. No frequency or level processing here.
const stops={
 warm:[[0,9,14,25],[1/6,40,20,61],[2/6,127,25,85],[3/6,206,56,83],[4/6,244,127,66],[5/6,255,210,100],[1,255,249,213]],
 blue:[[0,12,23,42],[.18,23,45,88],[.38,32,95,181],[.65,32,184,232],[.90,146,217,255],[.98,245,252,255],[1,255,255,255]],
 heat:[[0,7,17,15],[.20,10,38,26],[.43,19,94,49],[.64,52,164,64],[.77,195,219,53],[.85,255,211,46],[.92,255,101,28],[1,255,35,23]],
 rainbow:globalThis.DubListeningHD.rainbowStops
};
export const paletteNames=Object.keys(stops);
function color(name,v){
 if(v<=0)return [9,14,25];
 if(name!=='warm'&&v<1)v=Math.min(63,Math.round(v*64))/64;
 if(name==='rainbow')return globalThis.DubListeningHD.spectralColor('rainbow',v,-83,.82,true);
 const ramp=stops[name],j=ramp.findIndex(x=>x[0]>=v),a=ramp[Math.max(0,j-1)],b=ramp[j],f=j>0?(v-a[0])/(b[0]-a[0]):0;
 return a.slice(1).map((x,k)=>{const c=Math.round(x+(b[k+1]-x)*f);return name==='rainbow'?Math.round(c*.82):c;});
}
const cache=new Map();
export function paletteLut(name){
 if(!Object.hasOwn(stops,name))name='blue';
 if(!cache.has(name)){
  const lut=new Uint8ClampedArray(4096*4);
  for(let i=0;i<4096;i++){const [r,g,b]=color(name,i/4095),k=i*4;lut[k]=r;lut[k+1]=g;lut[k+2]=b;lut[k+3]=255;}
  cache.set(name,lut);
 }
 return cache.get(name);
}
// Raster extents are half-open. Retain the largest measured level, not the brightest palette pixel.
export function maxLevelAt(src,srcW,srcH,w,h,x,y){
 const x0=Math.floor(x*srcW/w),x1=Math.floor((x+1)*srcW/w);
 const y0=Math.floor(y*srcH/h),y1=Math.floor((y+1)*srcH/h);
 let v=0;
 for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++)v=Math.max(v,src[j*srcW+i]);
 return v;
}

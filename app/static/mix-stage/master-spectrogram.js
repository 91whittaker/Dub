// Master spectrogram viewport independent of the arrangement timeline.
import {paletteLut,maxLevelAt} from './master-palettes.js';
const H=256,LO=20,HI=20000;
export function spectrogramWindow(total, requested, time, pixels=0, pinned){
 total=Math.max(0,Number(total)||0);
 const span=requested>0?Math.min(total,requested):total,max=total-span;
 const center=Number.isFinite(time)?time:0;
 const start=Number.isFinite(pinned)?pinned:center-span*.5;
 const quantum=span/Math.max(1,pixels);
 return {start:Math.max(0,Math.min(max,pixels>0&&quantum>0?Math.round(start/quantum)*quantum:start)),span};
}
export function createMasterSpectrogram(){
 let version=0,prev=null,compressed=null,source=null,name='blue',lut=paletteLut(name);
 function fit(w,h){
  const W=Math.min(w,source.width),R=Math.min(h,source.rows);
  if(compressed?.width===W&&compressed?.height===R)return compressed;
  const out=new Uint8ClampedArray(W*R*4),input=source.data,L=source.width;
  for(let y=0;y<R;y++)for(let x=0;x<W;x++){
   const v=maxLevelAt(input,L,source.rows,W,R,x,y),p=(y*W+x)*4,k=v*4;
   out[p]=lut[k];out[p+1]=lut[k+1];out[p+2]=lut[k+2];out[p+3]=255;
  }
  compressed=document.createElement('canvas');compressed.width=W;compressed.height=R;
  compressed.getContext('2d').putImageData(new ImageData(out,W,R),0,0);return compressed;
 }
 function set(data,w,rows=H){
  source=data&&w?{data,width:w,rows}:null;compressed=null;version++;
 }
 function setPalette(value){if(value===name)return;name=value;lut=paletteLut(name);compressed=null;version++;}
 return {set,setPalette,paint(canvas,elapsed,message,view){
  if(!canvas?.isConnected)return;
  const dpr=Math.min(2,devicePixelRatio||1),width=canvas.clientWidth,height=canvas.clientHeight;
  const start=view?.start??0,span=view?.span??elapsed;
  const key=[width,height,elapsed,message,version,dpr,start,span];if(prev?.c===canvas&&key.every((v,i)=>v===prev.key[i]))return;prev={c:canvas,key};
  const w=Math.round(width*dpr),h=Math.round(height*dpr);if(w<1||h<1)return;
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;canvas.dataset.ready=String(!!source);canvas.dataset.rendering=String(!!message);canvas.dataset.span=String(elapsed);canvas.dataset.timelineOffset=String(start);canvas.dataset.windowSpan=String(span);
  const c=canvas.getContext('2d');c.fillStyle='#070d19';c.fillRect(0,0,w,h);c.imageSmoothingEnabled=false;
  if(source&&elapsed>0){
   const zoomed=span>0&&span<elapsed;
   const image=fit(zoomed?source.width:w,h);
   const cropWidth=span/elapsed*image.width;
   c.imageSmoothingEnabled=(zoomed?cropWidth:image.width)<w||image.height<h;
   c.imageSmoothingQuality='low';
   if(zoomed)c.drawImage(image,Math.min(image.width-cropWidth,start/elapsed*image.width),0,cropWidth,image.height,0,0,w,h);
   else c.drawImage(image,0,0,w,h);
   canvas.dataset.spectralColumns=String(source.width);
   canvas.dataset.spectralRows=String(source.rows);
  }else{delete canvas.dataset.spectralColumns;delete canvas.dataset.spectralRows;}
  c.font=10*dpr+'px system-ui';c.textBaseline='middle';
  for(const f of [50,100,250,500,1000,2000,5000,10000]){
   const y=h*(1-Math.log(f/LO)/Math.log(HI/LO));c.fillStyle='#a1bad4';c.fillText(f>=1000?f/1000+'k':String(f),5*dpr,y);
   c.fillStyle='#7186ad26';c.fillRect(32*dpr,Math.round(y),w-32*dpr,1);
  }
  if(message){c.font=11*dpr+'px system-ui';c.fillStyle='#b4c9df';c.textAlign='center';const y=source?h-10*dpr:h/2;if(source){c.fillStyle='#070d19e6';const size=Math.min(w,c.measureText(message).width+16*dpr);c.fillRect((w-size)/2,y-7*dpr,size,14*dpr);c.fillStyle='#b4c9df';}c.fillText(message,w/2,y,w-12*dpr);c.textAlign='start';}
 }};
}

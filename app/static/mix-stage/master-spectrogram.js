// Master spectrogram viewport independent of the arrangement timeline.
import {mountUtilitiesSpectrogram} from './utilities-spectrogram-verbatim.js?v=jan1-rainbow-calibrated-r1';
const H=256;
export function spectrogramWindow(total, requested, time, pixels=0, pinned){
 total=Math.max(0,Number(total)||0);
 const span=requested>0?Math.min(total,requested):total,max=total-span;
 const center=Number.isFinite(time)?time:0;
 const start=Number.isFinite(pinned)?pinned:center-span*.5;
 const quantum=span/Math.max(1,pixels);
 return {start:Math.max(0,Math.min(max,pixels>0&&quantum>0?Math.round(start/quantum)*quantum:start)),span};
}
export const isSpectrogramZoomed=(total,span)=>span>0&&span<total;
export function followSpectrogramWindow(total,requested,time,pixels,pinned,{playing=false,seek=null,previousTime=null}={}){
 const grid=isSpectrogramZoomed(total,requested)?0:pixels,view=spectrogramWindow(total,requested,time,grid,pinned);
 if(view.span<=0||view.span>=total)return view;
 if(pinned===total-view.span)view.start=pinned;
 if(Number.isFinite(seek)){
  if(seek<view.start||seek>view.start+view.span)return spectrogramWindow(total,requested,seek,grid);
  return view;
 }
 if(!playing||!Number.isFinite(time))return view;
 if(time<view.start-.02||time>view.start+view.span+.02)
  return spectrogramWindow(total,requested,time,0,time-view.span*.58);
 if(!Number.isFinite(previousTime)||time<=previousTime)return view;
 return {...view,start:Math.min(total-view.span,view.start+time-previousTime)};
}
export function createMasterSpectrogram({rainbowFloor=-83,rainbowOffset=0}={}){
 let version=0,prev=null,source=null;
 const utilities=mountUtilitiesSpectrogram({hide10k:true,rainbowFloor,rainbowOffset});
 function set(data,w,rows=H,known=null){
  source=data&&w?{width:w,rows}:null;
  if(source){const u=new Uint8Array(data.length);for(let i=0;i<data.length;i++)u[i]=Math.round(255*data[i]/4095);utilities.set(u,w,rows,known);}
  else utilities.clear();
  version++;
 }
 function setPalette(value){utilities.setPalette(value);version++;}
 return {set,setPalette,invalidate(){prev=null;},paint(canvas,elapsed,message,view){
  if(!canvas?.isConnected)return;
  const dpr=Math.min(2,devicePixelRatio||1),width=canvas.clientWidth,height=canvas.clientHeight;
  const start=view?.start??0,span=view?.span??elapsed;
  const key=[width,height,elapsed,message,version,dpr,start,span];if(prev?.c===canvas&&key.every((v,i)=>v===prev.key[i]))return;prev={c:canvas,key};
  const w=Math.round(width*dpr),h=Math.round(height*dpr);if(w<1||h<1)return;
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;canvas.dataset.ready=String(!!source);canvas.dataset.rendering=String(!!message);canvas.dataset.span=String(elapsed);canvas.dataset.timelineOffset=String(start);canvas.dataset.windowSpan=String(span);
  const frac=elapsed>0?start/elapsed:0,ratio=elapsed>0&&span>0?span/elapsed:1;
  if(!isSpectrogramZoomed(elapsed,span)||!utilities.paintSmooth(canvas,frac,ratio,width,height,dpr))utilities.paint(canvas,frac,ratio);
  if(source){
   canvas.dataset.spectralColumns=String(source.width);
   canvas.dataset.spectralRows=String(source.rows);
  }else{delete canvas.dataset.spectralColumns;delete canvas.dataset.spectralRows;}
  const c=canvas.getContext('2d'),edge=0;
  c.setTransform(1,0,0,1,0,0);
  if(message){
   c.font='600 '+13*dpr+'px system-ui';c.textAlign='center';
   const available=Math.max(1,w-edge),x=edge+available/2,y=source?h-11*dpr:h/2;
   if(source){c.fillStyle='#070d19ee';const size=Math.min(available,c.measureText(message).width+16*dpr);c.fillRect(x-size/2,y-9*dpr,size,18*dpr);}
   c.fillStyle='#eef5ff';c.fillText(message,x,y,Math.max(1,available-12*dpr));c.textAlign='start';
  }
 }};
}

// Dub Utilities, app/static/index.html: original Listening Mode whole-song plot.
// The adapter below supplies arrange-view data; the copied plot routines are unchanged.
export function mountUtilitiesSpectrogram({hide10k=false}={}){
  let listenRaster=null,listenRasterData=null,wholeRaster=null,zoomCrop=null,zoomRoll=null,zoomAxis=null,zoomAxisKey='';
  const listenUI={whole:null,palette:{value:'warm'},duration:{textContent:''}};
  const dur=()=>0; // Mix Stage already supplies the independent, interactive playhead.
  const clip = x => Math.max(0,Math.min(1,x));
  const measuredColorIndex=v=>Math.round(clip(v)*64);
  const spectralRGB=Array.from({length:65},(_,i)=>{
    const stops=[[0,12,23,42],[.18,23,45,88],[.38,32,95,181],
      [.65,32,184,232],[.90,146,217,255],[.98,245,252,255],[1,255,255,255]];
    const v=i/64,j=stops.findIndex(x=>x[0]>=v),a=stops[Math.max(0,j-1)],b=stops[j];
    const blend=j?(v-a[0])/(b[0]-a[0]):0;
    return a.slice(1).map((x,k)=>Math.round(x+(b[k+1]-x)*blend)).join(',');
  });
  // Fixed measured-band intensity palette. Mix-peak/clipping colors remain separate.
  const heatRGB=Array.from({length:65},(_,i)=>{
    const stops=[[0,7,17,15],[.20,10,38,26],[.43,19,94,49],
      [.64,52,164,64],[.77,195,219,53],[.85,255,211,46],
      [.92,255,101,28],[1,255,35,23]];
    const v=i/64,j=stops.findIndex(x=>x[0]>=v),a=stops[Math.max(0,j-1)],b=stops[j];
    const blend=j?(v-a[0])/(b[0]-a[0]):0;
    return a.slice(1).map((x,k)=>Math.round(x+(b[k+1]-x)*blend)).join(',');
  });
  const rainbowRGB=Array.from({length:65},(_,i)=>{
    // A frequency-band level scale: blue → cyan → green → yellow → orange → red.
    const stops=[[0,7,6,95],[.11,7,36,233],[.29,0,207,255],[.42,0,239,118],
      [.52,61,229,22],[.62,248,255,22],[.72,255,156,0],[.82,255,65,0],[.92,237,8,8],[1,130,0,0]];
    const v=i/64,j=stops.findIndex(x=>x[0]>=v),a=stops[Math.max(0,j-1)],b=stops[j];
    const blend=j?(v-a[0])/(b[0]-a[0]):0;
    return a.slice(1).map((x,k)=>Math.round(Math.round(x+(b[k+1]-x)*blend)*.64)).join(',');
  });
  const listenPaints=[[9,14,25],[40,20,61],[127,25,85],[206,56,83],[244,127,66],[255,210,100],[255,249,213]];
  function listenInk(v){
    if(!Number.isFinite(v)||v<=0)return 'rgb(9,14,25)';
    const options={blue:spectralRGB,heat:heatRGB,rainbow:rainbowRGB};
    const chosen=options[listenUI.palette.value];
    if(chosen)return 'rgb('+chosen[v>=1?64:Math.min(63,measuredColorIndex(v))]+')';
    const z=clip(v)*(listenPaints.length-1),i=Math.min(listenPaints.length-2,Math.floor(z)),k=z-i;
    return 'rgb('+listenPaints[i].map((a,j)=>Math.round(a+(listenPaints[i+1][j]-a)*k)).join(',')+')';
  }
  function listenCanvas(el){
    const w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio||1);
    if(!w||!h)return null;
    if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=Math.round(w*d);el.height=Math.round(h*d);}
    const g=el.getContext('2d');g.setTransform(d,0,0,d,0,0);g.fillStyle='#0a1120';g.fillRect(0,0,w,h);
    return {g,w,h};
  }
  function listenRulers(g,w,h,timeLabels=[]){
    g.save();g.font='9px ui-monospace';g.textBaseline='middle';
    const put=(s,x,y)=>{g.lineWidth=2.5;g.strokeStyle='#0a1120';g.strokeText(s,x,y);g.fillStyle='#dce8f7';g.fillText(s,x,y);};
    for(const [name,hz] of [['20k',20000],['10k',10000],['1k',1000],['100',100],['20',20]])if(!hide10k||hz!==10000)put(name,4,Math.max(7,Math.min(h-6,(1-Math.log(hz/20)/Math.log(1000))*h)));
    for(const [label,x] of timeLabels){
      g.textAlign=x===1?'right':'left';put(label,x===1?w-4:x*w,h-6);
    }
    g.restore();
  }
  function recolorListenOverview(){
    if(!listenRasterData)return;
    const {W,H,out,known}=listenRasterData,raster=document.createElement('canvas');
    raster.width=W;raster.height=H;
    const g=raster.getContext('2d'),im=g.createImageData(W,H);
    const lut=Array.from({length:256},(_,i)=>listenInk(i/255).slice(4,-1).split(',').map(Number));
    const pendingInk=[37,48,61];
    for(let i=0;i<out.length;i++){const c=known&&!known[i%W]?pendingInk:lut[out[i]],k=i*4;im.data[k]=c[0];im.data[k+1]=c[1];im.data[k+2]=c[2];im.data[k+3]=255;}
    g.putImageData(im,0,0);listenRaster=raster;
  }
  function listenWhole(t){
    const b=listenCanvas(listenUI.whole);if(!b)return;
    const {g,w,h}=b,D=dur();
    if(listenRaster){g.imageSmoothingEnabled=false;g.drawImage(listenRaster,0,0,w,h);listenRulers(g,w,h);}
    if(D>0){
      g.strokeStyle='#d4f9ff';g.beginPath();g.moveTo(clip(t/D)*w,0);g.lineTo(clip(t/D)*w,h);g.stroke();
      listenUI.whole.setAttribute('aria-valuemax',String(Math.ceil(D)));
      listenUI.whole.setAttribute('aria-valuenow',String(Math.floor(t)));
      listenUI.duration.textContent=Math.floor(D/60)+':'+String(Math.floor(D)%60).padStart(2,'0');
    }else listenUI.duration.textContent='—';
  }

  return {
    set(out,W,H,known=null){zoomRoll=null;listenRasterData={W,H,out,known};recolorListenOverview();wholeRaster=listenRaster;},
    clear(){listenRasterData=listenRaster=wholeRaster=zoomRoll=null;},
    setPalette(name){zoomRoll=null;listenUI.palette.value=name;recolorListenOverview();wholeRaster=listenRaster;},
    paintSmooth(canvas,frac,span,width,height,d){
      if(!wholeRaster||!canvas.width||!canvas.height)return false;
      const raster=wholeRaster,w=canvas.width,h=canvas.height;
      const rawWidth=Math.min(raster.width,raster.width*span),x=Math.max(0,Math.min(raster.width-rawWidth,frac*raster.width));
      const scale=w/rawWidth,worldW=raster.width*scale,worldX=x*scale;
      // Resample a small overdraw strip once. Translate that strip at fractional
      // device pixels on each frame rather than repeatedly enlarging measured columns.
      const pageW=Math.min(Math.ceil(worldW)+1,Math.ceil(w*1.5)+2);
      if(!zoomRoll||zoomRoll.raster!==raster||zoomRoll.scale!==scale||zoomRoll.w!==w||zoomRoll.h!==h||worldX<zoomRoll.at||worldX+w>zoomRoll.at+zoomRoll.page.width-1){
        const page=zoomRoll?.page??document.createElement('canvas'),at=Math.max(0,Math.floor(worldX-w*.25));
        if(page.width!==pageW)page.width=pageW;
        if(page.height!==h)page.height=h;
        const ctx=page.getContext('2d'),content=Math.min(pageW,worldW-at);
        ctx.clearRect(0,0,pageW,h);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        const from=Math.max(0,Math.floor(at/scale)-2),to=Math.min(raster.width,Math.ceil((at+content)/scale)+2);
        ctx.drawImage(raster,from,0,to-from,raster.height,from*scale-at,0,(to-from)*scale,h);
        if(content<pageW)ctx.drawImage(raster,raster.width-1,0,1,raster.height,Math.floor(content),0,pageW-Math.floor(content),h);
        zoomRoll={raster,scale,w,h,at,page};
      }
      const g=canvas.getContext('2d');g.setTransform(1,0,0,1,0,0);
      g.imageSmoothingEnabled=true;g.imageSmoothingQuality='low';
      g.drawImage(zoomRoll.page,zoomRoll.at-worldX,0);
      g.imageSmoothingEnabled=false;
      const axisWidth=Math.min(w,Math.round(42*d)),key=[axisWidth,h,d].join(':');
      if(zoomAxisKey!==key||!zoomAxis){
        zoomAxisKey=key;zoomAxis??=document.createElement('canvas');zoomAxis.width=axisWidth;zoomAxis.height=h;
        const a=zoomAxis.getContext('2d');a.setTransform(d,0,0,d,0,0);listenRulers(a,width,height);
      }
      g.drawImage(zoomAxis,0,0);return true;
    },
    paint(canvas,frac=0,span=1){
      listenUI.whole=canvas;listenRaster=wholeRaster;
      if(wholeRaster&&span<1){
        const crop=zoomCrop??=document.createElement('canvas');const rawWidth=Math.min(wholeRaster.width,wholeRaster.width*span),width=Math.max(1,Math.round(rawWidth));
        if(crop.width!==width)crop.width=width;if(crop.height!==wholeRaster.height)crop.height=wholeRaster.height;
        const g=crop.getContext('2d');g.imageSmoothingEnabled=false;
        g.drawImage(wholeRaster,Math.max(0,Math.min(wholeRaster.width-rawWidth,frac*wholeRaster.width)),0,rawWidth,wholeRaster.height,0,0,crop.width,crop.height);
        listenRaster=crop;
      }
      listenWhole(0);
    }
  };
}

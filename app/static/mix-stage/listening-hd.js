// Shared transport-independent Listening Mode spectrogram components.
(()=>{
 const FFT_SIZE=8192, DB_FLOOR=-83;
  function listenRulers(g,w,h,timeLabels=[],light=false){
    g.save();g.font='9px ui-monospace';g.textBaseline='middle';
    const put=(s,x,y)=>{g.lineWidth=2.5;g.strokeStyle='#0a1120';g.strokeText(s,x,y);g.fillStyle='#f4f8ff';g.fillText(s,x,y);};
    for(const [name,hz] of [['20k',20000],['10k',10000],['1k',1000],['100',100],['20',20]])put(name,4,Math.max(7,Math.min(h-6,(1-Math.log(hz/20)/Math.log(1000))*h)));
    for(const [label,x] of timeLabels){
      g.textAlign=x===1?'right':'left';put(label,x===1?w-4:x*w,h-6);
    }
    g.restore();
  }
  function listenOverviewEngine(encode,floor,rows,scope=globalThis,channelPeakOnly=false){
      const n=8192,half=n/2,H=rows;
      const rev=new Uint16Array(n),win=new Float32Array(n),re=new Float32Array(n),im=new Float32Array(n),cs=new Float32Array(half),sn=new Float32Array(half);
      let coherentSum=0;
      for(let i=0;i<n;i++){
        if(i)rev[i]=(rev[i>>1]>>1)|((i&1)?half:0);
        win[i]=.42-.5*Math.cos(2*Math.PI*i/n)+.08*Math.cos(4*Math.PI*i/n);
        coherentSum+=win[i];
        if(i<half){cs[i]=Math.cos(2*Math.PI*i/n);sn[i]=-Math.sin(2*Math.PI*i/n);}
      }
      let lastRate=null,bounds=null;
      const ref=p=>encode(p>0?20*Math.log10(2*p/coherentSum):-Infinity,floor);
      scope.onmessage=({data:{left,right,valid,W,rate,total}})=>{
      const out=new Uint8Array(W*H),L=channelPeakOnly?null:new Uint8Array(W*H),R=!channelPeakOnly&&right?new Uint8Array(W*H):null;
      if(lastRate!==rate){lastRate=rate;bounds=Array.from({length:H},(_,y)=>[
        Math.max(1,Math.ceil(20*1000**(y/H)*n/rate)),Math.min(half,Math.ceil(20*1000**((y+1)/H)*n/rate)),
        20*1000**((y+.5)/H)*n/rate,20*(1000**((y+1)/H)-1000**(y/H))*n/rate
      ]);}
      function magnitude(k){
        if(!right)return [Math.hypot(re[k],im[k]),0,0];
        const j=n-k,ar=(re[k]+re[j])*.5,ai=(im[k]-im[j])*.5,br=(im[k]+im[j])*.5,bi=(re[j]-re[k])*.5;
        return [channelPeakOnly?0:Math.hypot((ar+br)*.5,(ai+bi)*.5),Math.hypot(ar,ai),Math.hypot(br,bi)];
      }
      for(let x=0;x<W;x++){
        if(!valid[x])continue;
        const start=x*n;
        // Two real channels share a complex transform, then separate by conjugate symmetry.
        for(let i=0;i<n;i++){re[rev[i]]=left[start+i]*win[i];im[rev[i]]=right?right[start+i]*win[i]:0;}
        for(let m=2;m<=n;m*=2){const z=m/2,skip=n/m;for(let a=0;a<n;a+=m)for(let j=0;j<z;j++){
          const u=a+j,v=u+z,k=j*skip,c=re[v]*cs[k]-im[v]*sn[k],d=re[v]*sn[k]+im[v]*cs[k];
          re[v]=re[u]-c;im[v]=im[u]-d;re[u]+=c;im[u]+=d;
        }}
        for(let y=0;y<H;y++){
          const [i,e,center,width]=bounds[y];let mono=0,a=0,b=0;
          // Narrow log bands can have no FFT-bin center. Interpolate adjacent
          // powers instead of painting false black gaps between measured bins.
          if(width<1&&center>=1&&center<half-1){
            const k=Math.floor(center),f=center-k,p=magnitude(k),q=magnitude(k+1);
            const blend=(lo,hi)=>Math.sqrt((1-f)*lo*lo+f*hi*hi);
            mono=blend(p[0],q[0]);a=blend(p[1],q[1]);b=blend(p[2],q[2]);
          }else for(let k=i;k<e;k++){
            if(!right){mono=Math.max(mono,Math.hypot(re[k],im[k]));continue;}
            const j=n-k,ar=(re[k]+re[j])*.5,ai=(im[k]-im[j])*.5,br=(im[k]+im[j])*.5,bi=(re[j]-re[k])*.5;
            a=Math.max(a,Math.hypot(ar,ai));b=Math.max(b,Math.hypot(br,bi));
            if(!channelPeakOnly)mono=Math.max(mono,Math.hypot((ar+br)*.5,(ai+bi)*.5));
          }
          const idx=(H-1-y)*W+x;out[idx]=ref(channelPeakOnly&&right?Math.max(a,b):mono);if(L)L[idx]=right?ref(a):out[idx];if(R)R[idx]=ref(b);
        }
      }
      scope.postMessage({W,H,out,L,R,valid,total},[out.buffer,valid.buffer,...(L?[L.buffer]:[]),...(R?[R.buffer]:[])]);
    };
  }


 function raster(g,image,w,h,x=0,sw=image.width){
   g.imageSmoothingEnabled=false;
   g.drawImage(image,x,0,sw,image.height,0,0,w,h);
 }
const stops={
 warm:[[0,9,14,25],[1/6,40,20,61],[2/6,127,25,85],[3/6,206,56,83],[4/6,244,127,66],[5/6,255,210,100],[1,255,249,213]],
 blue:[[0,12,23,42],[.18,23,45,88],[.38,32,95,181],[.65,32,184,232],[.90,146,217,255],[.98,245,252,255],[1,255,255,255]],
 heat:[[0,7,17,15],[.20,10,38,26],[.43,19,94,49],[.64,52,164,64],[.77,195,219,53],[.85,255,211,46],[.92,255,101,28],[1,255,35,23]],
 rainbow:[[0,7,6,95],[.11,7,36,233],[.29,0,207,255],[.42,0,239,118],[.52,61,229,22],[.62,248,255,22],[.72,255,156,0],[.82,255,65,0],[.92,237,8,8],[1,130,0,0]]
};
// The mixer Rainbow meter rail is the canonical pigment. A display may
// shade it, but never mix unrelated RGB colors across measured levels.
const rainbowStops=Object.freeze(stops.rainbow.map(row=>Object.freeze(row.slice())));
function rainbowColor(v,gain=1){
 v=Math.max(0,Math.min(1,v));
 const j=rainbowStops.findIndex(x=>x[0]>=v),a=rainbowStops[Math.max(0,j-1)],b=rainbowStops[j],f=j>0?(v-a[0])/(b[0]-a[0]):0;
 return a.slice(1).map((x,k)=>Math.round(Math.round(x+(b[k+1]-x)*f)*gain));
}
// Measured Rainbow colors use the actual mixer rail's -60..0 dBFS
// domain, not the percentage of a spectrogram's wider measurement floor.
// The extra quiet range stays a smooth blue shadow; no new hue or gain.
function rainbowDbColor(db,floor=DB_FLOOR,gain=.82){
 if(!Number.isFinite(db))db=db===Infinity?0:floor;
 const lo=Math.min(-60,floor),x=Math.max(0,Math.min(1,(db+60)/60));
 if(db>=-60)return rainbowColor(x,gain);
 const fade=lo===-60?0:Math.max(0,Math.min(1,(db-lo)/(-60-lo))),blue=rainbowColor(0,gain),dark=[9,14,25];
 return dark.map((v,i)=>Math.round(v+(blue[i]-v)*fade));
}
function spectralColor(name,v,floor=DB_FLOOR,gain=.82,continuous=false,offset=0){
 if(name==='rainbow')return rainbowDbColor(floor+(0-floor)*Math.max(0,Math.min(1,v))+offset,floor+offset,gain);
 return color(name,v,gain,continuous);
}
function color(name,v,rainbowGain=1,continuous=false){
 if(v<=0)return [9,14,25];
 if(!continuous&&name!=='warm'&&v<1)v=Math.min(63,Math.round(v*64))/64;
 if(name==='rainbow')return rainbowColor(v,rainbowGain);
 const ramp=stops[name],j=ramp.findIndex(x=>x[0]>=v),a=ramp[Math.max(0,j-1)],b=ramp[j],f=j>0?(v-a[0])/(b[0]-a[0]):0;
 return a.slice(1).map((x,k)=>{const c=Math.round(x+(b[k+1]-x)*f);return name==='rainbow'?Math.round(c*rainbowGain):c;});
}
function nativeColumn(raw,edges,db,bytes,offset=0, enabled=null){
 // Same measured-bin peak and narrow-bin power interpolation as Dub's HD view.
 const correction=-20*Math.log10(.42/2);let k=0;
 for(let y=0;y<edges.length-1;y++){const lo=edges[y],hi=edges[y+1];while(k<raw.length&&raw[k]<lo)k+=2;let peak=-Infinity,hasBin=false;
  for(let i=k;i<raw.length&&raw[i]<hi;i+=2){hasBin=true;if(Number.isFinite(raw[i+1]))peak=Math.max(peak,raw[i+1]);}
  if(!hasBin&&k>=2&&k<raw.length){const low=raw[k-2],up=raw[k],center=Math.sqrt(lo*hi),gap=up-low;if(gap>0&&gap<=Math.max(12,center*.003)&&center>=low&&center<=up){const q=(center-low)/gap,a=Number.isFinite(raw[k-1])?10**(raw[k-1]/10):0,b=Number.isFinite(raw[k+1])?10**(raw[k+1]/10):0,p=a*(1-q)+b*q;peak=p>0?10*Math.log10(p):-Infinity;hasBin=true;}}
  // FFT centers represent finite-width native bins. At the first/last
  // frequency endpoint only, carry that measured bin to its actual half-bin
  // support (no extrapolation beyond the captured frequency range).
  if(!hasBin&&raw.length>=4){const center=Math.sqrt(lo*hi);
   if(k===0&&center>=raw[0]-(raw[2]-raw[0])*.5&&center<=raw[0]){peak=raw[1];hasBin=true;}
   else if(k>=raw.length&&center<=raw[raw.length-2]+(raw[raw.length-2]-raw[raw.length-4])*.5&&center>=raw[raw.length-2]){peak=raw[raw.length-1];hasBin=true;}
  }
  if(enabled&&!enabled(Math.sqrt(lo*hi)))hasBin=false;
  db[offset+y]=peak+correction;const level=Math.max(0,Math.min(1,(db[offset+y]-DB_FLOOR)/-DB_FLOOR));
  bytes[(offset+y)*2]=Math.round(level*255);bytes[(offset+y)*2+1]=hasBin?255:0;
 }
}

// Exact pigment mapping shared with the perspective wall shader.
function spectrumPigment(name,level){
 if(name==='rainbow')return spectralColor(name,level,DB_FLOOR,.82,true);
 const floor={blue:[18,45,101],warm:[100,36,67],heat:[0,90,0]}[name];
 const max=Math.max(...floor),e=Math.max(0,Math.min(1,level)),q=Math.min(1,e/.23),blend=q*q*(3-2*q);
 const hd=color(name,e,1);return hd.map((v,i)=>Math.round(floor[i]/max*40.8*(1-blend)+v*blend));
}
 // Standard mixer Heat rail, separate from the calibrated spectral Heat ramp.
 function meterColor(name,v){
  v=Math.max(0,Math.min(1,v));
  if(name!=='heat')return color(name,v,1);
  const stops=[[0,30,129,78],[.72,84,215,132],[.88,243,214,94],[1,255,86,93]],i=Math.max(1,stops.findIndex(s=>s[0]>=v)),a=stops[i-1],b=stops[i],t=(v-a[0])/(b[0]-a[0]);
  return a.slice(1).map((n,k)=>Math.round(n+(b[k+1]-n)*t));
 }
 function key(el,ink){
  if(!el)return;
  const doc=el.ownerDocument;
  el.replaceChildren(...[-83,-60,-40,-20,0].map(db=>{
   const tag=doc.createElement('span'),dot=doc.createElement('i');
   dot.style.background=ink(Math.round(255*(db-DB_FLOOR)/-DB_FLOOR)/255);dot.setAttribute('aria-hidden','true');
   tag.append(dot,db===-83?'≤−83':String(db).replace('-','−'));return tag;
  }));
 }
 // One display-only scale for an entire measured trace/window. Shrink
 // immediately to prevent clipping, recover smoothly when headroom returns.
 function fitScopeGain(state,extent,preferred,limit=.9,now=performance.now()){
   const target=Math.min(preferred,extent>0?limit/extent:preferred),prior=state.gain;
   const dt=Number.isFinite(state.at)?Math.min(500,Math.max(0,now-state.at)):0;
   state.at=now;
   state.gain=Number.isFinite(prior)?(target<prior?target:Math.min(target,prior+(target-prior)*(1-Math.exp(-dt/150)))):target;
   return state.gain;
 }
 globalThis.DubListeningHD=Object.freeze({FFT_SIZE,DB_FLOOR,color,rainbowColor,rainbowStops,rainbowDbColor,spectralColor,nativeColumn,spectrumPigment,meterColor,key,rulers:listenRulers,raster,engine:listenOverviewEngine,fitScopeGain});
})();

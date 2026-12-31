import './viewer-camera-keys.js?v=dec30-followup-r8';
// Orbit renderer extracted from the Dub Mix Stage Audio Lab. No audio transport here.
export function mountOrbit(panel,{select,change}){
 const svg=panel.querySelector('svg'),NS=svg.namespaceURI,list=panel.querySelector('select[aria-label="Orbit track"]');
 const lookSelect=panel.closest('#dubViewDock')?.querySelector('[data-orbit-look]')??panel.querySelector('[data-orbit-look]'),radiusField=panel.querySelector('[data-orbit-radius]'),radiusBox=panel.querySelector('[data-orbit-cloud-size]');
 const radii=new Map();let cloudNodes=[],cloudTick=0;
 const knobs=[...panel.querySelectorAll('[data-orbit-param]')];
 const mute=panel.querySelector('[data-orbit-mute]'), readout=panel.querySelector('output');
 const colors={x:'var(--orbit-pan)',y:'var(--orbit-level)',z:'var(--orbit-depth)'},limits={x:[-100,100],y:[-60,3.5],z:[0,100],width:[0,150]};
 const controlBypasses={y:new Set()},trackBypass=()=>false;
 const unit=v=>Math.max(0,Math.min(1,v));
 const cloudRadius=t=>radii.get(t.id)??100;
 const levelFraction=db=>unit(db<=0?.5+db/120:.5+db/7);
 const levelFromFraction=v=>unit(v)<=.5?(unit(v)-.5)*120:(unit(v)-.5)*7;
 const levelText=db=>db<=-60?'−∞ dB':(db>0?'+':'')+String(db).replace('-','−')+' dB';
 let masterImage={balance:0,side:0,energy:0},masterGlyph=null;
 function drawMasterGlyph(){
  const group=add('g',{class:'orbit-master-image','pointer-events':'none',role:'img','aria-label':'Main Mix stereo image, measured after summing'});
  child(group,'rect',{x:566,y:375,width:154,height:36,rx:7,fill:'var(--orbit-master-bg)',stroke:'var(--orbit-master-edge)'});
  child(group,'text',{x:578,y:388,fill:'var(--orbit-muted)','font-size':9},'MAIN MIX');
  child(group,'line',{x1:581,y1:399,x2:705,y2:399,stroke:'var(--orbit-grid-tick)','stroke-width':1});
  const halo=child(group,'ellipse',{cx:643,cy:399,rx:2,ry:5,fill:'var(--orbit-master-halo)','fill-opacity':.3});
  const dot=child(group,'circle',{cx:643,cy:399,r:3.4,fill:'var(--orbit-master-dot)'});
  masterGlyph={group,halo,dot};paintMasterGlyph();
 }
 function paintMasterGlyph(){
  if(!masterGlyph)return;
  const {balance,side,energy}=masterImage,{group,halo,dot}=masterGlyph;
  const x=643+unit((balance+1)/2)*100-50;
  halo.setAttribute('cx',x);dot.setAttribute('cx',x);
  halo.setAttribute('rx',2+side*9);halo.setAttribute('ry',2+energy*5);
  group.setAttribute('opacity',energy>.002?1:.48);
  group.dataset.balance=String(balance);group.dataset.side=String(side);group.dataset.energy=String(energy);
 }

 let tracks=[],levels=new Map(),active=-1,key='',yaw=0,look='orbit',stageSpread=1,drag=null,widthOpen=false,highlight=null,phase=0,af=0,lastFrame=0,trackOrbitLayer=null;
 function set(i,k,v){const t=tracks[i];if(t&&t[k]!==v)change(t.id,k,v);}
let cameraFrame=0,cosYaw=1,sinYaw=0;
const keys=globalThis.DubViewerKeys(delta=>turnCamera(yaw+delta),()=>!panel.hidden&&!panel.closest('#dubViewDock')?.hidden);
const cancelCameraKeys=keys.cancel;
function cameraDepth(x,z){return (z*2.1-108)*cosYaw-x*1.65*sinYaw;}
function turnCamera(angle){
 yaw=Math.atan2(Math.sin(angle),Math.cos(angle));cosYaw=Math.cos(yaw);sinYaw=Math.sin(yaw);
 if(!cameraFrame)cameraFrame=requestAnimationFrame(()=>{
  cameraFrame=0;if(!panel.hidden&&!panel.closest('#dubViewDock')?.hidden)paint();
 });
}
function pt(x,y,z){const a=x*1.65,b=z*2.1-108,q=a*cosYaw+b*sinYaw,d=cameraDepth(x,z),scale=1/(1+d*.00135);return [400+q*scale*stageSpread,326-d*.38*scale-(y+30)*4.55*scale];}
function add(type,attrs,text){const n=document.createElementNS(NS,type);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;svg.append(n);return n;}
function child(parent,type,attrs,text){
 const n=document.createElementNS(NS,type);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;parent.append(n);return n;
}
function defs(){
 const d=add('defs',{});
 for(let i=0;i<tracks.length;i++){
  const grad=child(d,'radialGradient',{id:'orbit-cloud-'+i,cx:'49%',cy:'53%',r:'53%'});
  [[0,.98],[.25,.92],[.50,.65],[.72,.24],[.92,.025],[1,0]].forEach(([offset,opacity])=>child(grad,'stop',{offset,'stop-color':tracks[i].color,'stop-opacity':opacity}));
 }
 return d;
}
function stars(){
 for(let i=0;i<35;i++){const x=(i*253+21)%775+12,y=(i*163+59)%425+16;
  add('circle',{cx:x,cy:y,r:i%7===0?1.4:.65,fill:'#cce3ff',opacity:.12+(i%5)*.075,'pointer-events':'none'});
 }
}
function spaceStars(){
 const layer=add('g',{class:'orbit-stars','pointer-events':'none'});
 for(let i=0;i<57;i++){
  const x=11+(i*193+31+i*i*13)%778,y=8+(i*127+61+i*i*9)%464;
  const large=i%13===0, r=large?1.5:i%4===0?1.02:.59,opacity=large?.82:.25+(i*7%9)*.052;
  child(layer,'circle',{cx:x,cy:y,r,fill:'#fff',opacity});
  if(large)child(layer,'circle',{cx:x,cy:y,r:3,fill:'#e1ecff',opacity:.095});
 }
}
function planetDefs(){
 const d=add('defs',{});
 const rim=child(d,'linearGradient',{id:'planet-rim',x1:'0%',y1:'0%',x2:'90%',y2:'100%'});
 [[0,'#f1f9ff',.64],[.32,'#b2d4fa',.22],[.66,'#3d5f8a',.08],[1,'#b5d9ff',.28]].forEach(([offset,color,opacity])=>child(rim,'stop',{offset,'stop-color':color,'stop-opacity':opacity}));
 tracks.forEach((t,i)=>{
  const planet=child(d,'radialGradient',{id:'planet-'+i,cx:'40%',cy:'35%',r:'72%',fx:'27%',fy:'19%'});
  [[0,'var(--orbit-planet-highlight)',1],[.15,'var(--orbit-planet-light)',1],[.36,t.color,1],[.65,t.color,.94],[.88,'var(--orbit-planet-shadow)',1],[1,'var(--orbit-planet-deep)',1]].forEach(([offset,color,opacity])=>child(planet,'stop',{offset,'stop-color':color,'stop-opacity':opacity}));
 });
}
function orbitBallRadius(t){return Math.round(15*(1-.24*t.z/100));}
const STAGE_TOP=43,Y_CEILING=78;
function verticalPosition(t,r){
 const [x,floor]=pt(t.x,-30,t.z);
 const low=floor-r,high=Y_CEILING+r+.9;
 const fraction=levelFraction(t.y);
 return [x,low+(high-low)*fraction];
}
function orbitAnchor(t){return verticalPosition(t,orbitBallRadius(t));}
function ballPoint(t){return look==='orbit'||look==='clouds'?orbitAnchor(t):verticalPosition(t,15);}
function levelPoint(t){
 const P=ballPoint(t);
 return [P[0],Math.max(Y_CEILING,P[1]-(look==='orbit'?39:55))];
}
function atomGesture(i,e){
 if(e.button!==0||drag)return;e.preventDefault();
 select(tracks[i].id);active=i;widthOpen=true;highlight="width";drag={axis:'atom-width',track:i,id:e.pointerId,value:tracks[i].width,clientY:e.clientY};
 svg.setPointerCapture(e.pointerId);animate();paint();
}
const WIDTH_RING_STEP=.24;
function widthRingRadius(ballRadius,width){return ballRadius+2.4+WIDTH_RING_STEP*width;}
function drawTrackOrbits(){
 trackOrbitLayer=add('g',{class:'track-orbits','pointer-events':'none','aria-hidden':'true'});
 const defs=child(trackOrbitLayer,'defs',{});
 const geometry=tracks.map((t,i)=>{
  const [cx,cy]=orbitAnchor(t),r=orbitBallRadius(t),size=.4;
  // Same X/Z footprint projection as the original floor rings, translated to this ball's Y.
  const footprint=Array.from({length:64},(_,j)=>{
   const theta=j*Math.PI*2/64,pan=91*size*Math.cos(theta),depth=46*size*Math.sin(theta);
   const front=pt(t.x+pan,-30,t.z+depth),back=pt(t.x-pan,-30,t.z-depth);
   return [(front[0]-back[0])*.5,(front[1]-back[1])*.5];
  });
  const radius=widthRingRadius(r,t.width),stretch=radius/Math.max(...footprint.map(P=>Math.abs(P[0])));
  const points=footprint.map(([dx,dy])=>[cx+dx*stretch,cy+dy*stretch]);
  const d=points.map(([x,y],j)=>(j?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ')+' Z';
  return {i,cx,cy,r,d,rx:radius};
 });
 // Selected track reads first. Then nearer orbits get the unbroken stroke.
 const order=geometry.filter(g=>g.i!==active).sort((a,b)=>tracks[a.i].z-tracks[b.i].z||a.i-b.i).map(g=>g.i);
 const priority=geometry[active]?[active,...order]:order;
 priority.forEach((i,rank)=>{
  const t=tracks[i],g=geometry[i],{cx,cy,rx,d}=g;
  const mask=child(defs,'mask',{id:'orbit-gap-'+i,maskUnits:'userSpaceOnUse',x:-100,y:-100,width:1000,height:750});
  child(mask,'rect',{x:-100,y:-100,width:1000,height:750,fill:'white'});
  for(const other of geometry){
   if(other.i===i)continue;
   child(mask,'circle',{cx:other.cx,cy:other.cy,r:other.r+3,fill:'black'});
  }
  for(const j of priority.slice(0,rank)){
   const a=geometry[j];
   const possible=Math.hypot(a.cx-cx,a.cy-cy)<a.rx+rx+7;
   if(possible)child(mask,'path',{d:a.d,
    fill:'none',stroke:'black','stroke-width':7,'data-cut-around':j});
  }
  const opacity=t.mute?.15:trackBypass(i)?.34:i===active?.82:.60;
  const group=child(trackOrbitLayer,'g',{'class':'track-orbit-envelope','data-orbit-owner':i,mask:'url(#orbit-gap-'+i+')'});
  const shared={d,fill:'none',stroke:t.color,'vector-effect':'non-scaling-stroke','data-orbit-track':i,'data-cx':cx,'data-cy':cy};
  child(group,'path',{...shared,class:'track-orbit-guide','stroke-width':i===active?1.3:1,'stroke-opacity':opacity*.61});
  child(group,'path',{...shared,class:'track-orbit-glint',pathLength:100,'stroke-dasharray':'19 81',
   'stroke-dashoffset':-(phase*(19+i)+i*13)%100,'stroke-width':i===active?1.9:1.5,'stroke-opacity':opacity,'stroke-linecap':'round'});
 });
}
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
// Dense softly feathered lobes share a core; no contour or opaque edge.
// Only three inner lobes drift, keeping animated SVG updates bounded.
const cloudPuffs=[[-.43,.10,.66,.51],[-.29,-.24,.63,.59],[.08,-.32,.62,.58],[.39,-.02,.65,.54],[.44,.26,.57,.42],[-.12,.34,.66,.43],[-.03,-.01,.86,.61],[.19,.09,.57,.48],[-.52,-.08,.39,.36]];
// Bake a softly turbulent alpha field once per track pigment. One sprite
// replaces a pile of translucent ellipses on each animation frame.
const cloudTextures=new Map();
const smooth=x=>{x=unit(x);return x*x*(3-2*x)};
function cloudNoise(x,y){
 const hash=(a,b)=>{const v=Math.sin(a*127.1+b*311.7+17.13)*43758.5453;return v-Math.floor(v);};
 const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
 return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v;
}
function cloudTexture(color){
 if(cloudTextures.has(color))return cloudTextures.get(color);
 if(!/^#[0-9a-f]{6}$/i.test(color))return null;
 const canvas=document.createElement('canvas');canvas.width=192;canvas.height=152;const g=canvas.getContext('2d');if(!g)return null;
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),img=g.createImageData(canvas.width,canvas.height),p=img.data;
 for(let j=0;j<canvas.height;j++)for(let i=0;i<canvas.width;i++){
  const x=(i+.5)/canvas.width*2.8-1.4,y=(j+.5)/canvas.height*2.2-1.1;
  const fine=.54*cloudNoise(x*5.2,y*5.2)+.28*cloudNoise(x*11.1,y*11.1)+.13*cloudNoise(x*24,y*24)+.05*cloudNoise(x*51,y*51);
  const wx=x+.18*(cloudNoise(x*3.8+10,y*3.8)-.5),wy=y+.18*(cloudNoise(x*3.8,y*3.8+19)-.5);
  let sum=0;for(const [cx,cy,rx,ry] of cloudPuffs){const d=((wx-cx)/rx)**2+((wy-cy)/ry)**2;sum+=Math.pow(Math.max(0,1-d/1.4),2);}
  const mass=1-Math.exp(-sum*2.5),alpha=smooth((mass-.16-(1-fine)*.23)/.65)*(.77+.23*fine);
  // Hue comes from the track. Directional and turbulent light variations
  // convey thickness without a hard perimeter or opaque rectangular edge.
  const light=unit(.36+.54*fine+.15*(-y)),shade=.67+.33*light,k=(j*canvas.width+i)*4;
  p[k]=Math.round(rgb[0]*shade+255*.14*light);p[k+1]=Math.round(rgb[1]*shade+255*.14*light);p[k+2]=Math.round(rgb[2]*shade+255*.14*light);p[k+3]=Math.round(255*alpha);
 }
 g.putImageData(img,0,0);const uri=canvas.toDataURL();if(cloudTextures.size>=32)cloudTextures.delete(cloudTextures.keys().next().value);cloudTextures.set(color,uri);return uri;
}
function drawClouds(order){
 const layer=add('g',{class:'orbit-clouds','pointer-events':'none','aria-hidden':'true'});
 for(const i of order){
  const t=tracks[i],[x,y]=ballPoint(t);
  const cloud=child(layer,'g',{'class':'orbit-cloud','data-cloud-track':i,'data-cloud-id':t.id,'data-level':'0'});
  const uri=cloudTexture(t.color),sprite=uri?child(cloud,'image',{x:-1.4,y:-1.1,width:2.8,height:2.2,href:uri,'data-cloud-texture':'true'}):null;
  const puffs=sprite?[]:cloudPuffs.map(([cx,cy,rx,ry],j)=>child(cloud,'ellipse',{cx,cy,rx,ry,fill:'url(#orbit-cloud-'+i+')',opacity:j===6?.97:.90,stroke:'none'}));
  cloudNodes.push({i,x,y,cloud,sprite,puffs,level:null,scale:null});
 }
 paintClouds(0,!reduced.matches);
}
function paintClouds(dt,motion){
 for(const c of cloudNodes){
  const t=tracks[c.i],s=cloudRadius(t);
  const meter=t.mute?0:unit(levels.get(t.id)||0);
  const old=c.level??meter;
  c.level=motion&&dt>0?old+(meter-old)*(1-Math.exp(-dt/(meter>old?79:183))):meter;
  const v=Math.round(c.level*1000)/1000;
  if(c.cloud.dataset.level!==String(v))c.cloud.dataset.level=String(v);
  const density=t.mute?.12:t.loaded?.46+Math.sqrt(v)*.51:.19;
  const alpha=density.toFixed(3);if(c.alpha!==alpha){c.cloud.setAttribute('opacity',alpha);c.alpha=alpha;}
  // Radius changes the field's scale only, not its position or any audio parameter.
  const size=54*(s/100)*(1-.17*t.z/100);
  const outer='translate('+c.x+' '+c.y+') scale('+size.toFixed(2)+')';
  if(outer!==c.scale){c.cloud.setAttribute('transform',outer);c.scale=outer;c.cloud.dataset.radius=String(s);}
  if(!motion||!(dt>0))continue;
  if(c.sprite){const w=phase*3.1+c.i*1.17;c.sprite.setAttribute('transform','translate('+(.024*Math.sin(w)).toFixed(3)+' '+(.029*Math.cos(w*.83)).toFixed(3)+')');continue;}
  for(const j of [6,7,8]){
   const p=phase*(5.1+j%3*.85)+c.i*.81+j*1.97;
   c.puffs[j].setAttribute('transform','translate('+(.056*Math.sin(p)).toFixed(3)+' '+(.068*Math.cos(p*.83)).toFixed(3)+')');
  }
 }
}
function canRotate(){return !panel.hidden&&!panel.closest('#dubViewDock')?.hidden&&(look==='orbit'||(look==='clouds'&&cloudNodes.length))&&!reduced.matches&&!document.hidden&&!drag;}
function frame(at){
 af=0;if(!canRotate()){lastFrame=0;cloudTick=0;return;}
 if(!lastFrame)lastFrame=at;
 if(at>lastFrame&&((look==='orbit')||!cloudTick||at-cloudTick>=32)){
  const elapsed=Math.min(64,at-lastFrame);phase+=elapsed*.00028;lastFrame=at;
  if(look==='clouds'){cloudTick=at;paintClouds(elapsed,true);}
  else trackOrbitLayer?.querySelectorAll('.track-orbit-glint').forEach(e=>{const i=+e.dataset.orbitTrack;e.setAttribute('stroke-dashoffset',-(phase*(19+i)+i*13)%100);const level=levels.get(tracks[i]?.id)||0;e.style.opacity=String(.78+.22*level);});
 }
 af=requestAnimationFrame(frame);
}
function animate(){
 if(canRotate()){if(!af){lastFrame=0;af=requestAnimationFrame(frame);}}
 else{cancelAnimationFrame(af);af=0;lastFrame=0;cloudTick=0;if(look==='clouds'&&reduced.matches&&!panel.hidden&&!panel.closest('#dubViewDock')?.hidden)paintClouds(0,false);}
}
reduced.addEventListener('change',()=>{if(look==='clouds')paint();animate();});
document.addEventListener('visibilitychange',animate);
function line(a,b,stroke,width=1,extra={}){return add('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke,'stroke-width':width,...extra});}
function begin(axis,e){
 if(e.button!==0||drag)return;e.preventDefault();const t=tracks[active],P=point(e),fn=ballPoint,from=fn(t),other={...t,[axis]:t[axis]+(t[axis]===limits[axis][1]?-1:1)},Q=fn(other);
 const direction=t[axis]===limits[axis][1]?-1:1;
 drag={axis,value:t[axis],P,d:[direction*(Q[0]-from[0]),direction*(Q[1]-from[1])],id:e.pointerId,track:active};svg.setPointerCapture(e.pointerId);animate();
}
function point(e){const p=new DOMPoint(e.clientX,e.clientY);return p.matrixTransform(svg.getScreenCTM().inverse());}
svg.setAttribute('tabindex','0');
const cameraHint=' Drag the background sideways to rotate the camera, or use Left and Right; tap the background or press Home to reset the front view.';
svg.setAttribute('aria-label',(svg.getAttribute('aria-label')||'Orbit view.')+cameraHint);
svg.onpointerdown=e=>{
 if(e.button!==0||e.isPrimary===false||e.defaultPrevented||drag||e.target.closest('.node,.axis,.cloud-pick,[data-track]'))return;
 cancelCameraKeys();drag={axis:'camera',id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,yaw,scale:Math.max(180,svg.clientWidth)*.68};
 svg.setPointerCapture(e.pointerId);svg.classList.add('camera-grabbing');animate();e.preventDefault();
};
svg.onkeydown=e=>{
 if(e.target!==svg||e.ctrlKey||e.metaKey||e.altKey||!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
 e.preventDefault();e.stopPropagation();
 if(e.key==='Home'){cancelCameraKeys();turnCamera(0);}else keys.press(e,(e.key==='ArrowRight'?1:-1)*Math.PI*14/180);
};
svg.addEventListener('blur',cancelCameraKeys);
window.addEventListener('keyup',e=>keys.release(e.key));
svg.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 if(drag.axis==='camera'){
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;
  if(drag.moved)turnCamera(drag.yaw+(e.clientX-drag.x)*2*Math.PI/drag.scale);return;
 }
 if(drag.axis==='atom-width'){
  const value=Math.max(0,Math.min(150,Math.round(drag.value+(drag.clientY-e.clientY)*1.12)));
  if(tracks[drag.track].width!==value){set(drag.track,'width',value);}
  return;
 }
 const p=point(e);
 if(drag.axis==='width')return;
 if(drag.axis==='y'){
  const t=tracks[drag.track];if(!t)return;
  const top=ballPoint({...t,y:limits.y[1]})[1],bottom=ballPoint({...t,y:limits.y[0]})[1];
  const next=levelFraction(drag.value)+(drag.P.y-p.y)/Math.max(1,bottom-top);
  set(drag.track,'y',Math.round(levelFromFraction(next)*2)/2);return;
 }
 const [dx,dy]=drag.d,[lo,hi]=limits[drag.axis];
 if(dx*dx+dy*dy<1e-8)return;
 const delta=((p.x-drag.P.x)*dx+(p.y-drag.P.y)*dy)/(dx*dx+dy*dy);
 set(drag.track,drag.axis,Math.max(lo,Math.min(hi,Math.round(drag.value+delta))));
};
svg.onlostpointercapture=()=>{
 const wasCamera=drag?.axis==='camera';drag=null;svg.classList.remove('camera-grabbing');
 if(!wasCamera||!cameraFrame)paint();
 animate();
};
svg.onpointerup=e=>{if(drag?.id!==e.pointerId)return;if(drag.axis==='camera'&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=6){cancelCameraKeys();turnCamera(0);}if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);};
svg.onpointercancel=e=>{if(drag?.id===e.pointerId&&svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);};
function fitStageCamera(){
 if(drag)return;
 const ratio=svg.clientWidth/Math.max(1,svg.clientHeight);
 stageSpread=Math.min(1.31,Math.max(1.15,1.15+(ratio-1.65)*.43));
 const y=STAGE_TOP;
 const bottom=460;
 // Keep one framing when toggling Width; no zoom-out for a selected ball.
 const framing='38 '+y+' 724 '+(bottom-y);
 if(svg.getAttribute('viewBox')!==framing)svg.setAttribute('viewBox',framing);
}
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(!drag)paint();}).observe(svg);
function paint(){
 fitStageCamera();
 svg.replaceChildren();svg.dataset.look=look;trackOrbitLayer=null;masterGlyph=null;cloudNodes=[];

 if(look==='clouds')defs();else planetDefs();
 if(look==='orbit')spaceStars();
 for(let x=-100;x<=100;x+=25){
  const major=x%50===0;
  line(pt(x,-30,0),pt(x,-30,100),major?'var(--orbit-grid-major)':'var(--orbit-grid-minor)',major?1:.65);
  const a=pt(x,-30,0),len=major?6:3;
  line(a,[a[0],a[1]+len],major?'var(--orbit-grid-tick)':'var(--orbit-grid-minor)',.85,{'pointer-events':'none'});
  if(x===-100||x===0||x===100)add('text',{class:'stage-scale-tick',x:a[0],y:a[1]+(x===0?-7:17),'text-anchor':'middle','pointer-events':'none'},x===0?'C':Math.abs(x)+(x<0?'L':'R'));
 }
 for(let z=0;z<=100;z+=20)line(pt(-100,-30,z),pt(100,-30,z),z%40===0?'var(--orbit-grid-major)':'var(--orbit-grid-minor)',.78);
 const O=pt(-100,-30,0),P0=pt(0,-30,0),xRight=pt(100,-30,0)[0];
 const yTop=[O[0],Y_CEILING];
 line(O,yTop,'var(--orbit-level)',1.55,{'class':'y-axis-limit','pointer-events':'none'});
 line(yTop,[xRight,Y_CEILING],'var(--orbit-grid-minor)',1,{'class':'y-ceiling','stroke-dasharray':'4 5','pointer-events':'none'});
 for(const fraction of [0,.25,.5,.75,1]){
  const y=O[1]+(Y_CEILING-O[1])*fraction;
  line([O[0]-5,y],[O[0]+4,y],'var(--orbit-level)',.85,{'pointer-events':'none'});
 }
 add('text',{x:O[0]+6,y:Y_CEILING-7,fill:'var(--orbit-level)',class:'stage-y-cap','pointer-events':'none'},'Y / LEVEL');
 line(P0,pt(0,-30,100),'var(--orbit-grid-tick)',1.4,{'stroke-dasharray':'5 5','pointer-events':'none'});
 const seat=pt(0,-30,-13);
 add('circle',{class:'listener-seat',cx:seat[0],cy:seat[1]+3,r:8,fill:'var(--orbit-seat)',stroke:'var(--orbit-speaker-edge)','stroke-width':1.4,'pointer-events':'none'});
 add('text',{x:seat[0],y:seat[1]+24,fill:'var(--orbit-ink)','text-anchor':'middle','font-size':13,...(look==='orbit'?{'paint-order':'stroke fill',stroke:'var(--orbit-label-halo)','stroke-width':4}:{} )},'LISTENER · PHANTOM CENTER');
 for(const [sx,label] of [[-122,'L'],[122,'R']]){
  const speaker=pt(sx,-30,98),x=speaker[0],y=speaker[1]-28;
  add('rect',{class:'speaker', 'data-speaker':label,x:x-14,y:y-24,width:28,height:48,rx:5,fill:'var(--orbit-speaker)',stroke:'var(--orbit-speaker-edge)','stroke-width':1.3,'pointer-events':'none'});
  add('circle',{cx:x,cy:y+8,r:8,fill:'var(--orbit-speaker-inset)',stroke:'var(--orbit-speaker-edge)','pointer-events':'none'});
  add('circle',{cx:x,cy:y-12,r:3,fill:'var(--orbit-planet-rim)','pointer-events':'none'});
  add('text',{x,y:y-31,fill:'var(--orbit-ink)','text-anchor':'middle','font-size':13,'font-weight':700},label);
 }


 for(const [k,Q,label]of [['x',pt(110,-30,0),'X / PAN'],['z',pt(-100,-30,108),'Z / DEPTH']]){
 line(O,Q,colors[k],1.5);add('text',{x:Q[0]+5,y:Q[1]+5,fill:colors[k],'data-orbit-axis':k},label);
 }
 const farFirst=tracks.map((_,i)=>i).sort((a,b)=>cameraDepth(tracks[b].x,tracks[b].z)-cameraDepth(tracks[a].x,tracks[a].z));
 function floor(i,t,P){
  const ground=pt(t.x,-30,t.z);
  line(P,ground,'var(--orbit-floor-line)',1,{'stroke-dasharray':'3 4'});
  add('ellipse',{class:'floor-anchor','data-floor':i,cx:ground[0],cy:ground[1],rx:15,ry:5,fill:t.color,opacity:t.mute?.12:.26});
 }
 if(look==='orbit'){drawTrackOrbits();for(const i of farFirst){const t=tracks[i];floor(i,t,orbitAnchor(t));}}
 if(look==='clouds')drawClouds(farFirst);
 const ballOrder=look==='clouds'&&tracks[active]?farFirst.filter(i=>i!==active).concat(active):farFirst;
 const selectedBall=look==='orbit'?tracks[active]:null,selectedPoint=selectedBall&&ballPoint(selectedBall);
 const selectedDepth=selectedBall?cameraDepth(selectedBall.x,selectedBall.z):0;
 const selectedRadius=selectedBall?orbitBallRadius(selectedBall):0;
 let selectedLabel=null;
 for(const i of ballOrder){
  const t=tracks[i],P=ballPoint(t),bypassed=trackBypass(i);
  if(look==='clouds'){
   const [cx,cy]=P;
   const hit=add('circle',{class:'cloud-pick',cx,cy,r:19,fill:'transparent','aria-hidden':'true','data-select-cloud':i});
   child(hit,'title',{}).textContent='Select '+t.name;
   hit.onpointerdown=e=>{if(e.button===0){e.preventDefault();select(t.id);}};
   if(i===active)add('path',{d:'M'+(cx-3)+' '+cy+'h6M'+cx+' '+(cy-3)+'v6',fill:'none',stroke:'var(--orbit-ink)','stroke-width':1.3,'pointer-events':'none'});
   continue;
  }
  if(look!=='orbit')floor(i,t,P);
  const space=look==='orbit',r=space?orbitBallRadius(t):15;
  const depth=space?cameraDepth(t.x,t.z):0;
  const overlap=selectedPoint&&i!==active&&depth<selectedDepth-.001?
   unit((r+selectedRadius-Math.hypot(P[0]-selectedPoint[0],P[1]-selectedPoint[1]))/Math.max(1,selectedRadius*.65)):0;
  const occlusion=1-.68*overlap*(2-overlap);
  const body=space?add('g',{'class':'orbit-ball-body','data-orbit-ball':i,opacity:occlusion.toFixed(3)}):svg;
  const sphere=(tag,attrs)=>body===svg?add(tag,attrs):child(body,tag,attrs);
  if(space){
   sphere('circle',{cx:P[0],cy:P[1],r:r+4,fill:'none',stroke:t.color,'stroke-opacity':t.mute?.10:bypassed?.16:i===active?.40:.21,'stroke-width':i===active?2:1,'pointer-events':'none'});
   sphere('circle',{cx:P[0],cy:P[1],r:r+1,fill:'var(--orbit-planet-deep)','pointer-events':'none'});
  }
  const dot=sphere('circle',{class:'node',cx:P[0],cy:P[1],r,fill:look==='nebula'?t.color:'url(#planet-'+i+')','fill-opacity':t.mute?.24:bypassed?.57:space?1:.92,stroke:space?'url(#planet-rim)':i===active?'#c8e6ff':'#12263d','stroke-opacity':space?(t.mute?.28:i===active?1:.8):1,'stroke-width':i===active?1.75:.95});
  if(space&&!t.mute){
   sphere('ellipse',{cx:P[0]-r*.23,cy:P[1]-r*.46,rx:r*.38,ry:r*.15,transform:'rotate(-26 '+P[0]+' '+P[1]+')',fill:'var(--orbit-planet-highlight)',opacity:bypassed?.09:.23,'pointer-events':'none'});
  }
  dot.dataset.track=i;dot.dataset.height=String(levelFraction(t.y));dot.dataset.muted=String(t.mute);dot.dataset.bypassed=String(bypassed);dot.onpointerdown=e=>atomGesture(i,e);dot.setAttribute('aria-hidden','true');
  const tags=[t.mute?'M':'',bypassed?'B':''].filter(Boolean);
  const label=add('text',{x:P[0]+19,y:P[1]-10,fill:t.mute?'var(--orbit-muted)':bypassed?'var(--orbit-muted)':'var(--orbit-ink)','data-orbit-muted':String(t.mute||bypassed),'font-weight':i===active?700:500,'pointer-events':'none',...(space?{'paint-order':'stroke fill',stroke:'var(--orbit-label-halo)','stroke-width':3}:{} )},t.name+(tags.length?' · '+tags.join('/'):''));
  if(space&&i===active)selectedLabel=label;

 }
 if(selectedLabel)svg.append(selectedLabel);
 if(look==='clouds'){
  const occupied=[];
  const ordered=tracks[active]?[active,...farFirst.filter(i=>i!==active)]:farFirst;
  for(const i of ordered){
   const t=tracks[i],[cx,cy]=ballPoint(t);
   const tag=(t.mute?' · M':'')+(trackBypass(i)?' · B':'');
   const label=t.name.length>19?t.name.slice(0,18)+'…'+tag:t.name+tag;
   const w=label.length*7.3;
   // Clouds can overlap freely; the legending doesn't have to overlap with them.
   const options=[[cx+8,cy+22],[cx+8,cy+38],[cx-w-9,cy+22],[cx-w-9,cy+38],[cx+12,cy-19],[cx-w-12,cy-19]];
   const placement=options.map(([x,y])=>[Math.max(84,Math.min(716-w,x)),Math.max(58,Math.min(373,y))]).find(([x,y])=>!occupied.some(([rx,ry,rw])=>x<rx+rw+4&&x+w+4>rx&&Math.abs(y-ry)<15));
   if(!placement&&i!==active)continue;
   const [x,y]=placement??options[0];occupied.push([x,y,w]);
   add('text',{class:'cloud-label',x,y,'data-cloud-label':i,'data-selected':String(i===active),'font-weight':i===active?750:550,'pointer-events':'none','paint-order':'stroke fill',stroke:'var(--orbit-label-halo)','stroke-width':3.5},label);
  }
 }
 drawMasterGlyph();
 const t=tracks[active];if(!t)return;const P=ballPoint(t);
 for(const k of ['x','z','y']){
  const d=k==='x'?37:34, v={...t,[k]:t[k]+d};let Q=k==='y'?levelPoint(t):ballPoint(v);
  if(k!=='y'&&(Q[0]<45||Q[0]>745||Q[1]<42||Q[1]>440)){v[k]=t[k]-d;Q=ballPoint(v);}
  let origin=P;
  // At center Y and Z project on the same vertical line. Pull the blue
  // handle into its own lane without changing the underlying depth vector.
  if(k==='z'&&Math.abs(Q[0]-P[0])<48){
   const shift=P[0]>120?-58:58;
   origin=[P[0]+shift,P[1]];Q=[Q[0]+shift,Q[1]];
   line(P,origin,colors[k],1.5,{'stroke-dasharray':'4 3','pointer-events':'none'});
  }
  const yBypassed=k==='y'&&controlBypasses.y.has(active);
  const ink=yBypassed?'var(--orbit-muted)':colors[k];
  line(origin,Q,ink,k==='y'?3.5:3);
  const dx=Q[0]-origin[0],dy=Q[1]-origin[1],length=Math.hypot(dx,dy)||1,a=dx/length,b=dy/length;
  add('polygon',{points:[Q,[Q[0]-a*13-b*7,Q[1]-b*13+a*7],[Q[0]-a*13+b*7,Q[1]-b*13-a*7]].map(p=>p.join(',')).join(' '),fill:ink});
  const level=levelText(t.y);
  add('text',{x:Q[0]+9,y:Q[1]+3,fill:ink,'data-orbit-axis':k,'data-orbit-muted':String(yBypassed),'font-weight':700,...(k==='y'?{class:'level-handle-label','paint-order':'stroke fill',stroke:'var(--orbit-label-halo)','stroke-width':3}:{} )},k==='y'?'Y · '+level+(yBypassed?' · B':''):k.toUpperCase());
  const hit=add('circle',{class:'axis','data-axis':k,cx:Q[0],cy:Q[1],r:k==='y'?26:23,fill:'transparent','aria-hidden':'true'});hit.onpointerdown=e=>begin(k,e);
 }

 }
 function update(data,activeId,image){
  if(panel.hidden)return;
  if(image)masterImage=image;paintMasterGlyph();
  levels=new Map(data.map(t=>[t.id,t.level]));
  const next=JSON.stringify([activeId,data.map(({level,...t})=>t)]);
  if(next===key){if(look==='clouds'&&(reduced.matches||drag))paintClouds(0,false);animate();return;}
  key=next;tracks=data;active=tracks.findIndex(t=>t.id===activeId);
  const existing=new Set(data.map(t=>t.id));for(const id of radii.keys())if(!existing.has(id))radii.delete(id);
  syncCloudControls();
  const wanted=tracks.map(t=>[String(t.id),t.name]);
  if(JSON.stringify([...list.options].map(o=>[o.value,o.textContent]))!==JSON.stringify(wanted)){
   list.replaceChildren(...wanted.map(([id,name])=>new Option(name,id)));
  }
  if(active>=0){
   const t=tracks[active];list.value=String(t.id);
   for(const n of knobs){const k=n.dataset.orbitParam;const [lo,hi]=k==='y'?[-60,3.5]:limits[k];const v=t[k];n.style.setProperty('--sweep',(-135+(k==='y'?levelFraction(v):(v-lo)/(hi-lo))*270)+'deg');n.setAttribute('aria-valuenow',String(v));n.setAttribute('aria-valuetext',labelFor(k,v));}
   mute.setAttribute('aria-pressed',String(t.mute));readout.textContent=t.loaded?'Session audio':'No audio on this track';
  }
  paint();animate();
 }
 function labelFor(k,v){return k==='y'?(v<=-60?'Silence':v+' dB'):k==='x'?(v===0?'Center':Math.abs(v)+(v<0?' left':' right')):v+'%';}
 function syncCloudControls(){
  const clouds=look==='clouds',t=tracks[active];panel.dataset.look=look;
  if(radiusBox)radiusBox.hidden=!clouds;
  if(radiusField){radiusField.disabled=!t;const v=t?cloudRadius(t):100;radiusField.value=String(v);radiusField.setAttribute('aria-valuetext',v+' percent visual size');}
 }
 lookSelect?.addEventListener('change',()=>{
  look=lookSelect.value==='clouds'?'clouds':'orbit';widthOpen=false;drag=null;
  svg.setAttribute('aria-label',(look==='clouds'?'Session tracks as clouds. Cloud size only changes its display.':'Session tracks as planets. Select a track above to adjust its mix.')+cameraHint);
  syncCloudControls();paint();animate();
 });
 radiusField?.addEventListener('input',()=>{
  const t=tracks[active],v=Number(radiusField.value);if(!t||!Number.isFinite(v))return;
  radii.set(t.id,Math.max(40,Math.min(185,Math.round(v))));
  radiusField.setAttribute('aria-valuetext',cloudRadius(t)+' percent visual size');paintClouds(0,false);
 });
 syncCloudControls();
 list.onchange=()=>select(Number(list.value));
 mute.onclick=()=>{const t=tracks[active];if(t)change(t.id,'mute',!t.mute);};
 for(const n of knobs){
  const k=n.dataset.orbitParam,[lo,hi]=k==='y'?[-60,3.5]:limits[k], step=k==='y'?.5:1;let held;
  const clamp=v=>Math.max(lo,Math.min(hi,Math.round(v/step)*step));
  n.onpointerdown=e=>{if(e.button!==0||active<0)return;let t=tracks[active];held={id:e.pointerId,track:t.id,y:e.clientY,v:t[k]};n.setPointerCapture(e.pointerId);};
  n.onpointermove=e=>{if(held?.id!==e.pointerId)return;const offset=(held.y-e.clientY)/136;change(held.track,k,clamp(k==='y'?levelFromFraction(levelFraction(held.v)+offset):held.v+offset*(hi-lo)));};
  n.onlostpointercapture=()=>{held=null;};
  n.onkeydown=e=>{if(active<0)return;const v=tracks[active][k];const next={ArrowUp:v+step,ArrowRight:v+step,ArrowDown:v-step,ArrowLeft:v-step,Home:lo,End:hi}[e.key];if(next==null)return;e.preventDefault();set(active,k,clamp(next));};
  n.ondblclick=()=>set(active,k,k==='width'?100:0);
 }
 return {update,hide(){cancelCameraKeys();drag=null;svg.classList.remove('camera-grabbing');if(cameraFrame){cancelAnimationFrame(cameraFrame);cameraFrame=0;}animate();}};
}

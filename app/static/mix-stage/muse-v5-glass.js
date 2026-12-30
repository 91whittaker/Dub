import {selectedScopePalette,scopeInk} from './vector-scope-palette.js?v=dec30-followup-r8';

// Muse v5 scene art. Demo signal generation and mock device readouts are not included.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const clean=s=>String(s??'').replace(/[^0-9A-Ga-g♯♭# +.()−-]/g,'');
const FMT={hz:v=>v>=1000?(v/1000).toFixed(1)+' kHz':Math.round(v)+' Hz',db:v=>(v>0?'+':'')+v.toFixed(1)+' dB'};
let STATE,EQB,EQSEL,LIVE,PHASE,result;
function paintScene(id,html){result=html;}
function txt(x,y,s,anchor,fill,size,weight){return '<text x="'+x+'" y="'+y+'" text-anchor="'+(anchor||"middle")+'" fill="'+(fill||"#9aa6b1")+'" font-family="IBM Plex Mono,monospace" font-size="'+(size||11.5)+'"'+(weight?' font-weight="'+weight+'"':"")+">"+s+"</text>"}
function gridLines(w,h,step){var s="";for(var x=step;x<w;x+=step)s+='<line x1="'+x+'" y1="0" x2="'+x+'" y2="'+h+'" stroke="rgba(103,232,249,.06)"/>';for(var y=step;y<h;y+=step)s+='<line x1="0" y1="'+y+'" x2="'+w+'" y2="'+y+'" stroke="rgba(103,232,249,.06)"/>';return s}
var CY="#22d3ee",CYB="#67e8f9",SIL="#c9d1d9",DIM="#5b6672";
/* ===== literal scene helpers ===== */
function pill(x,y,s,anchor,hot){
  var w=s.length*7.5+22, ax=anchor==="middle"?x-w/2:anchor==="end"?x-w:x;
  return '<g><rect x="'+ax.toFixed(0)+'" y="'+(y-13)+'" width="'+w.toFixed(0)+'" height="24" rx="12" fill="'+(hot?"rgba(8,47,60,.92)":"rgba(5,10,14,.78)")+'" stroke="'+(hot?"rgba(103,232,249,.85)":"rgba(201,209,217,.4)")+'"/>'
   +txt(x,y+4,s,anchor||"middle",hot?"#a5f3fc":"#dbe3ea",11.5,600)+"</g>";
}
function person(x,y,s,color,flip){
  return '<g transform="translate('+x+' '+y+') scale('+(flip?-s:s)+' '+s+')" fill="'+color+'">'
   +'<circle cx="0" cy="-54" r="15"/><path d="M-19 54 L-13 6 C-12 -18 -8 -34 0 -37 C9 -34 13 -18 14 6 L20 54 L8 54 L2 12 L-6 54 Z"/>'
   +'<path d="M9 -24 L40 -38 L44 -29 L15 -11 Z"/><path d="M-9 -24 L-26 8 L-18 13 L-4 -10 Z"/></g>';
}
// Build each player back-to-front: body, instrument, then its working hands.
function stagePlayer(x,y,d,time,energy,index){
 const pulse=time*(d.k==='drum'?10:d.k==='guitar'?8:d.k==='bass'?5.5:5)+index*1.17;
 const hit=q=>Math.pow(.5+.5*Math.cos(q),3);
 const a=energy*hit(pulse),b=energy*hit(pulse+Math.PI),drive=energy*hit(pulse*.5+.2);
 const dx=energy*Math.sin(pulse*.5)*(d.k==='guitar'?3.6:2),dy=4*drive;
 const head=dy+3.6*energy*Math.sin(.5*pulse-.4);
 const body='<path d="M-13 51 L-18 '+(23-4*b).toFixed(2)+' L'+(-7+dx).toFixed(2)+' '+(5+dy).toFixed(2)+' M13 51 L18 '+(23-4*a).toFixed(2)+' L'+(7+dx).toFixed(2)+' '+(5+dy).toFixed(2)+'" fill="none" stroke="'+d.c+'" stroke-width="9" stroke-linecap="round"/>'
  +'<path d="M-18 54h11 M7 54h11" fill="none" stroke="'+d.c+'" stroke-width="5" stroke-linecap="round"/>'
  +'<path transform="translate('+dx.toFixed(2)+' '+dy.toFixed(2)+')" d="M-15 11 L-11 -21 Q-9 -37 0 -37 Q10 -37 12 -21 L14 11 Z" fill="'+d.c+'"/>'
  +'<circle cx="'+dx.toFixed(2)+'" cy="'+(-54+head).toFixed(2)+'" r="15" fill="'+d.c+'"/>';
 const arm=(side,hx,hy,ex,ey)=>'<path d="M'+(dx+side*9).toFixed(2)+' '+(-24+dy).toFixed(2)+' Q'+ex.toFixed(2)+' '+ey.toFixed(2)+' '+hx.toFixed(2)+' '+hy.toFixed(2)+'" fill="none" stroke="'+d.c+'" stroke-width="6.8" stroke-linecap="round"/>'
  +'<circle cx="'+hx.toFixed(2)+'" cy="'+hy.toFixed(2)+'" r="3.8" fill="#80ebfd" stroke="#152a31" stroke-width="1.1"/>';
 let instrument,hands;
 if(d.k==='guitar'||d.k==='bass'){
  const neck=26+5*b;
  instrument='<path d="M-16 -2 Q-24 -8 -19 -17 Q-15 -24 -5 -19 Q4 -19 5 -13 L34 -28 L39 -25 L39 -20 L8 -6 Q9 2 -1 5 Q-9 8 -16 -2Z" fill="#8ba8b6" stroke="#142831" stroke-width="1.8"/><path d="M-9 -8 L36 -24 M-10 -5 L36 -21" stroke="#effcff" stroke-width="1" fill="none"/>';
  hands=arm(1,neck,-19-.43*(neck-26),24,-17)+arm(-1,-4,-17+15*a,-20,-14+4*a);
 }else if(d.k==='keys'||d.k==='pad'){
  instrument='<rect x="-31" y="-10" width="62" height="16" rx="3" fill="#dce9ef" stroke="#1c313b" stroke-width="2"/><path d="M-22 -9V4 M-14 -9V4 M-6 -9V4 M2 -9V4 M10 -9V4 M18 -9V4 M26 -9V4" stroke="#476571" stroke-width="1.25"/>';
  hands=arm(-1,-13-5*b,-11+10*a,-22,-15)+arm(1,13+5*a,-11+10*b,22,-15);
 }else if(d.k==='drum'){
  instrument='<path d="M-21 -1 Q0 12 21 -1L17 11Q0 22 -17 11Z" fill="#7897a8" stroke="#28404a" stroke-width="1.6"/><ellipse cx="0" cy="-2" rx="22" ry="8" fill="#dbe8ec" stroke="#2a414a" stroke-width="1.7"/>';
  const l=-20+11*a,r=-20+11*b;
  hands=arm(-1,-11,l,-20,-19)+arm(1,11,r,20,-19)
    +'<path d="M-11 '+l.toFixed(2)+' L-2 '+(l+8).toFixed(2)+' M11 '+r.toFixed(2)+' L2 '+(r+8).toFixed(2)+'" stroke="#142c38" stroke-width="2.7" stroke-linecap="round"/>';
 }else{
  instrument=micStand(22,-3,.77);
  hands=arm(1,20,-32,22,-20)+arm(-1,-20-9*b,-1-15*a,-23,-10);
 }
 return '<g data-stage-articulated="'+d.k+'" transform="translate('+x+' '+y+') scale('+d.s+')">'+body
  +'<g data-stage-instrument="'+d.k+'">'+instrument+'</g><g data-stage-hands="'+d.k+'">'+hands+'</g></g>';
}
function micStand(x,y,s){
  return '<g transform="translate('+x+' '+y+') scale('+s+')" stroke="#c9d1d9" stroke-width="3" stroke-linecap="round">'
   +'<line x1="0" y1="-34" x2="0" y2="54"/><line x1="-18" y1="54" x2="18" y2="54"/></g>'
   +'<g transform="translate('+x+' '+y+') scale('+s+')"><rect x="-7" y="-58" width="15" height="28" rx="7" fill="#1a222a" stroke="#67e8f9" stroke-width="2"/><path d="M-7 -48 H8 M-7 -40 H8" stroke="#67e8f9" stroke-width="1.4" opacity=".7"/></g>';
}
function soundArcs(x,y,n,op){
  var s="";for(var i=0;i<n;i++){var r=16+i*15;
    s+='<path d="M'+x+' '+(y-r)+' A'+r+' '+r+' 0 0 1 '+x+' '+(y+r)+'" fill="none" stroke="#67e8f9" stroke-width="3" stroke-linecap="round" opacity="'+(op*(1-i*.26)).toFixed(2)+'"/>';}
  return s;
}
function sparkles(pts,op){
  return pts.map(function(p,i){var r=p[2]||5;
    return '<path d="M'+p[0]+' '+(p[1]-r)+' L'+(p[0]+r*.28)+' '+(p[1]-r*.28)+' L'+(p[0]+r)+' '+p[1]+' L'+(p[0]+r*.28)+' '+(p[1]+r*.28)+' L'+p[0]+' '+(p[1]+r)+' L'+(p[0]-r*.28)+' '+(p[1]+r*.28)+' L'+(p[0]-r)+' '+p[1]+' L'+(p[0]-r*.28)+' '+(p[1]-r*.28)+' Z" fill="#a5f3fc" opacity="'+(op||.8)+'"/>';}).join("");
}
var VIZ={
tune:function(){return '<svg viewBox="0 0 640 384" role="img" aria-label="Singer emitting a pitch ribbon that stumbles off-key and is magnet-lifted onto the glowing target note step above a piano"><g id="tune-scene"></g></svg>'},
eq:function(){return '<svg viewBox="0 0 640 364" role="img" aria-label="Sound as layered terrain: bass mountains, voice hill and sparkle peaks with draggable handles on the ridge"><g id="eq-scene"></g></svg>'},
delay:function(){return '<svg viewBox="0 0 640 364" role="img" aria-label="Voice pulse bouncing off a canyon cliff and returning as weaker echoes"><g id="delay-scene"></g></svg>'},
reverb:function(){return '<svg viewBox="0 0 640 364" role="img" aria-label="Cutaway room in perspective with a singer inside, waves bouncing off walls and mist lingering"><g id="reverb-scene"></g></svg>'},
comp:function(){return '<svg viewBox="0 0 640 364" role="img" aria-label="Waveform river entering a press machine whose plates squeeze tall peaks even"><g id="comp-scene"></g></svg>'},
limiter:function(){return '<svg viewBox="0 0 640 364" role="img" aria-label="Sound waves crashing and flattening against a solid silver ceiling, with a loudness pressure gauge"><g id="limiter-scene"></g></svg>'},
gate:function(){return '<svg viewBox="0 0 640 364" role="img" aria-label="Studio isolation gate with live input and output waveforms"><g id="gate-scene"></g></svg>'},
sat:function(){return '<svg viewBox="0 0 640 364" role="img" aria-label="Clean wave entering a glowing tube between tape reels and exiting warm with harmonic ripples"><g id="sat-scene"></g></svg>'},
wide:function(){return '<svg viewBox="0 0 640 344" role="img" aria-label="Concert stage in perspective with performers under spotlights spreading toward the edges"><g id="wide-scene"></g></svg>'},
deess:function(){return '<svg viewBox="0 0 640 364" role="img" aria-label="Voice close-up where harsh S sounds are sharp shards caught and softened by a shield"><g id="deess-scene"></g></svg>'}
};
var DEFS='<defs>'
 +'<radialGradient id="mistGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#a5f3fc" stop-opacity=".9"/><stop offset="55%" stop-color="#22d3ee" stop-opacity=".42"/><stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>'
 +'<radialGradient id="glowGrad" cx="0%" cy="50%" r="100%"><stop offset="0%" stop-color="#67e8f9" stop-opacity=".6"/><stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>'
 +'<radialGradient id="tubeGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#e0fbff" stop-opacity=".95"/><stop offset="45%" stop-color="#22d3ee" stop-opacity=".55"/><stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>'
 +'<linearGradient id="beamGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a5f3fc" stop-opacity=".55"/><stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/></linearGradient>'
 +'<linearGradient id="silverGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f4f7f9"/><stop offset="45%" stop-color="#c7cfd7"/><stop offset="100%" stop-color="#8d99a6"/></linearGradient>'
 +'<linearGradient id="wallGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#4a565f"/><stop offset="55%" stop-color="#2c363f"/><stop offset="100%" stop-color="#171f26"/></linearGradient>'
 +'<linearGradient id="doorGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#9fb0bc"/><stop offset="55%" stop-color="#5d6b76"/><stop offset="100%" stop-color="#39434c"/></linearGradient>'
 +'<linearGradient id="terrainGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#155e75"/><stop offset="55%" stop-color="#0b2b36"/><stop offset="100%" stop-color="#050d12"/></linearGradient>'
 +'<linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#67e8f9" stop-opacity=".55"/><stop offset="100%" stop-color="#0e7490" stop-opacity=".28"/></linearGradient>'
 +'<linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1c262f"/><stop offset="100%" stop-color="#070c11"/></linearGradient>'
 +'</defs>';

// These layers visualize the existing signal; they do not change processing.
const motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
const air=(db,floor=-66)=>Math.pow(clamp(((db??-72)-floor)/(0-floor),0,1),.65);
function vapor(x,y,rx,ry,opacity,angle=0){
 return '<ellipse cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" rx="'+rx.toFixed(1)+'" ry="'+ry.toFixed(1)+'" opacity="'+clamp(opacity,0,1).toFixed(3)+'" transform="rotate('+angle+' '+x.toFixed(1)+' '+y.toFixed(1)+')" fill="url(#mistGrad)"/>';
}
function discoScope(data,phase,input,master,tone,pearl=false){
 const cx=320,cy=111,radius=53,c=data?.correlation,palette=selectedScopePalette(),traceRadius=radius*Math.SQRT2;
 const state=!data?'idle':c==null?'single':c<-.08?'negative':data.phaseBand?'band':c<=.2?'wide':'positive';
 const color=['negative','band'].includes(state)?(pearl?'#a82649':'#fb7185'):state==='wide'?(pearl?'#805b18':'#fde68a'):(pearl?'#087780':'#67e8f9');
 const frame=pearl?'#668399':'#c9d1d9',surface=pearl?'#e3edf3':'#0c1921';
 const ink=pearl?'#304e62':'#a8c5cf';
 const status=input?.mono&&data?'Mono input':{idle:'No stereo signal',single:'One channel',negative:'Out of phase',band:(data?.phaseBand?.band??'Band')+' · mono loss',wide:'Wide · check mono',positive:'In phase'}[state];
 const value=c==null?'':(' · '+(c>=0?'+':'−')+Math.abs(c).toFixed(2));
 let s='<g data-muse-vectorscope="'+state+'" data-scope-palette="'+palette+'" data-phase-value="'+(c??'')+'" role="img" aria-label="Stereo output vectorscope: '+status+value+'"><title>Output vectorscope: vertical is mono, horizontal is opposite polarity.</title>'
  +'<path d="M320 30v26" stroke="'+frame+'" stroke-width="1.6"/><circle data-widener-scope-outline cx="320" cy="111" r="53" fill="'+surface+'" stroke="'+frame+'" stroke-width="2"/>';
 for(let y=-40;y<=40;y+=10) for(let x=-40;x<=40;x+=10){
  if(Math.hypot(x+4,y+4)>46)continue;
  const glint=(Math.sin(x*.1+y*.22+phase*.65)+1)*.5;
  s+='<rect x="'+(cx+x)+'" y="'+(cy+y)+'" width="8" height="8" rx="1" fill="'+(pearl?'#567e98':'#b2d2de')+'" opacity="'+(.07+glint*.19).toFixed(2)+'"/>';
 }
 s+='<path d="M320 64v94 M273 111h94" stroke="#91aab4" stroke-opacity=".48" stroke-dasharray="3 3" fill="none"/>';
 if(!data?.points?.length&&LIVE?.scopeFit)LIVE.scopeFit.gain=undefined;
 if(data?.points?.length){
  let extent=0;for(const [x,y] of data.points)extent=Math.max(extent,Math.hypot(x,y));
  const fit=LIVE?.scopeFit??{},preferred=36/Math.max(.006,input?.peak??data.peak??.5);
  const scale=globalThis.DubListeningHD.fitScopeGain(fit,extent,preferred,45);
  const dots=data.points.map(([x,y])=>[cx+x*scale,cy-y*scale]);
  s+='<defs><radialGradient id="scopeTraceGrad" gradientUnits="userSpaceOnUse" cx="'+cx+'" cy="'+cy+'" r="'+traceRadius+'">'+Array.from({length:9},(_,i)=>'<stop offset="'+i/8+'" stop-color="'+scopeInk(palette,i/8)+'"/>').join('')+'</radialGradient></defs>'
   +'<path d="'+pathFrom(dots.slice(0,-1))+'" fill="none" stroke="url(#scopeTraceGrad)" stroke-width="5" opacity=".20" stroke-linejoin="round"/>'
   +'<path data-scope-trace d="'+pathFrom(dots.slice(0,-1))+'" fill="none" stroke="url(#scopeTraceGrad)" stroke-width="2" opacity=".95" stroke-linejoin="round"/>';
  const peak=dots.at(-1);s+='<circle data-scope-current-sample cx="'+peak[0].toFixed(1)+'" cy="'+peak[1].toFixed(1)+'" r="2" fill="'+scopeInk(palette,Math.hypot(peak[0]-cx,peak[1]-cy)/traceRadius)+'"/>';
 }
 s+=txt(cx,181,status+value,"middle",state==='idle'?(pearl?"#425e73":"#aab8c3"):color,13,700);
 const ratio=n=>n===Infinity?'+∞':n===-Infinity?'−∞':Number.isFinite(n)?n.toFixed(1).replace('-','−'):'—';
 if(data&&input)s+='<g data-scope-side-in="'+(input.sideDb??'')+'" data-scope-side-out="'+(data.sideDb??'')+'">'
  +txt(cx,198,input.mono?'No side signal to widen':'Side/Mid '+ratio(input.sideDb)+' → '+ratio(data.sideDb)+' dB',"middle",ink,11,600)+'</g>';
 if(master)s+='<g data-scope-master="'+(master.mono?'dual-mono':'stereo')+'" data-scope-master-side="'+(master.sideDb??'')+'">'
  +txt(cx,214,master.mono?'MASTER · L/R identical':master.phaseBand?'MASTER · '+master.phaseBand.band+' mono loss':master.correlation<-.08?'MASTER · out of phase':'MASTER · stereo · Side/Mid '+ratio(master.sideDb)+' dB',"middle",master.phaseBand||master.correlation<-.08?(pearl?"#a82649":"#fb7185"):(pearl?"#304e62":"#d0dde4"),10.5,600)+'</g>';
 if(data&&Number.isFinite(tone?.frequency)){
  const pct=clamp(Math.log(tone.frequency/20)/Math.log(1000),0,1);
  const x=230+180*pct,color='hsl('+Math.round(185+100*pct)+(pearl?' 70% 33%)':' 96% 72%)');
  s+='<g data-scope-sweep-hz="'+tone.frequency+'" aria-label="Signal Generator sweep position"><path d="M230 238h180" stroke="#52758a" stroke-width="2"/>'
    +'<circle data-scope-sweep-position="'+pct.toFixed(3)+'" cx="'+x.toFixed(1)+'" cy="238" r="4.5" fill="'+color+'"/>'
    +txt(cx,253,'Test tone · '+FMT.hz(tone.frequency),"middle",pearl?"#225068":"#d6f6ff",11,700)+'</g>';
 }
 return s+'</g>';
}
function pathFrom(pts){return pts.map(function(p,i){return (i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)}).join(" ")}
var UPDATE={
tune:function(s){
  var lane=132,raw=[],fix=[],sc="";
  const points=LIVE?.pitchHistory??[],signal=LIVE?.waves?.[0],energy=air(LIVE?.inDb);
  const sounding=!LIVE?.bypassed&&energy>0,locked=sounding&&!!LIVE?.target&&!!LIVE?.detected;
  const laneState=LIVE?.bypassed?'bypassed':locked?'tracking':sounding?'listening':'idle';
  const pc=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'].indexOf(String(n??'').replace(/-?\d+$/,''));
  const inPc=locked?pc(LIVE.detected):-1,targetPc=locked?pc(LIVE.target):-1;
  const pair=(i)=>{const point=points[i],x=618-(points.length-1-i)*7;return point?[
    [x,lane+clamp(point.cents*.5,-96,96)],
    [x,lane+clamp((point.cents-point.applied)*.5,-96,96)]
   ]:[null,null];};
  const segments=pts=>{let prev=false;return pts.map(pt=>{if(!pt){prev=false;return '';}const cmd=prev?'L':'M';prev=true;return cmd+pt[0].toFixed(1)+' '+pt[1].toFixed(1)+' ';}).join('');};
  for(let i=0;i<points.length;i++){const [r,f]=pair(i);raw.push(r);fix.push(f);}
  var steps=[["",82],["",132],["",182],["",232]];
  sc+=gridLines(640,300,64);
  steps.forEach(function(stp,i){var y=stp[1],hot=i===1;
    sc+='<polygon points="150,'+y+' 618,'+y+' 618,'+(y+13)+' 150,'+(y+13)+'" fill="'+(hot?"rgba(34,211,238,.34)":"rgba(201,209,217,.10)")+'" stroke="'+(hot?"#67e8f9":"rgba(201,209,217,.35)")+'" stroke-width="'+(hot?2.4:1.2)+'"/>'
     +'<polygon points="150,'+(y+13)+' 618,'+(y+13)+' 604,'+(y+24)+' 164,'+(y+24)+'" fill="'+(hot?"rgba(14,116,144,.55)":"rgba(90,102,114,.28)")+'"/>'
     +txt(138,y+12,stp[0],"end",hot?"#a5f3fc":"#7d8894",13,hot?700:500)
     +(hot?pill(618,y-16,locked?"Target "+clean(LIVE.target):"Target note","end",true):"");});
  const singerBob=sounding?Math.sin(PHASE*5)*energy*5:0;
  sc+=person(66,196+singerBob,1.05,"#d7dee5")+micStand(108,196,1.05)+soundArcs(122,142,3,sounding?.12+energy*.70:.12);
  sc+=pill(66,104,"voice input","middle",false);
  let inputInk='';
  if(sounding&&signal?.length){
   for(let k=0;k<15;k++){
    let peak=0;for(let j=Math.floor(k*signal.length/15);j<Math.floor((k+1)*signal.length/15);j++)peak=Math.max(peak,Math.abs(signal[j]));
    const ht=3+Math.min(28,Math.sqrt(peak)*37),x=20+k*6.8;
    inputInk+='<rect x="'+x.toFixed(1)+'" y="'+(285-ht).toFixed(1)+'" width="4.5" height="'+ht.toFixed(1)+'" rx="1.4" fill="#67e8f9"/>';
   }
  }
  sc+='<g data-tune-input-motion="'+(sounding?'active':'quiet')+'">'+inputInk+txt(70,299,'Input level',"middle","#a8c5cf",10,500)+'</g>';
  var mag="";
  [250,372,494].forEach(function(mx){var idx=raw.findIndex(pt=>pt&&pt[0]>=mx);if(idx<0)return;
    mag+='<line x1="'+mx+'" y1="'+raw[idx][1].toFixed(0)+'" x2="'+mx+'" y2="'+fix[idx][1].toFixed(0)+'" stroke="#a5f3fc" stroke-width="2" stroke-dasharray="3 4" opacity="'+(.25+s.amount/100*.7).toFixed(2)+'"/>'
     +'<path d="M'+(mx-6)+' '+(fix[idx][1]+11)+' L'+mx+' '+fix[idx][1]+' L'+(mx+6)+' '+(fix[idx][1]+11)+'" fill="none" stroke="#a5f3fc" stroke-width="2.4" opacity="'+(.3+s.amount/100*.7).toFixed(2)+'"/>';});
  sc+='<path d="'+segments(raw)+'" fill="none" stroke="#8b949e" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/>'
   +mag
   +'<path d="'+segments(fix)+'" fill="none" stroke="#22d3ee" stroke-width="15" stroke-linecap="round" opacity=".20"/>'
   +'<path data-tune-ribbon d="'+segments(fix)+'" fill="none" stroke="#22d3ee" stroke-width="6" stroke-linecap="round"/>'
   +'<path d="'+segments(fix)+'" fill="none" stroke="#e0fbff" stroke-width="2" stroke-linecap="round"/>';
  const good=fix.filter(Boolean);
  for(var pi=0;locked&&good.length>2&&pi<12;pi++){
    var fi=(pi/15+PHASE*.24)%1,pt=good[Math.floor(fi*(good.length-1))];
    sc+='<circle cx="'+pt[0].toFixed(0)+'" cy="'+(pt[1]+Math.sin(PHASE*5+pi*1.7)*4).toFixed(0)+'" r="'+(2+2.4*Math.sin(fi*Math.PI)).toFixed(1)+'" fill="#a5f3fc" opacity="'+(.3+.65*Math.sin(fi*Math.PI)).toFixed(2)+'"/>';}
  sc+=pill(390,272,locked?'Gray = input · cyan = corrected':sounding?'Audio present · no stable pitch':LIVE?.bypassed?'Bypassed':'Play an isolated vocal',"middle",locked)
   +pill(508,50,locked?'Applied '+(LIVE.applied>0?'+':'')+Math.round(LIVE.applied)+' cents':'Pitch correction',"middle",locked);
  const white=[0,2,4,5,7,9,11],black={0:1,1:3,3:6,4:8,5:10};
  const keyRect=(x,width,height,pc,dark)=>{
    const target=targetPc===pc, incoming=inPc===pc;
    return '<rect data-muse-key="'+pc+'"'+(target?' data-muse-target-key=""':'')+' x="'+x+'" y="306" width="'+width+'" height="'+height+'" rx="3" fill="'+(target?"#087e96":dark?"#12171c":"#e3e9ee")+'" stroke="'+(incoming?"#a5f3fc":"#39424b")+'" stroke-width="'+(incoming?2.7:1)+'"/>';
  };
  var keys="";for(let k=0;k<14;k++)keys+=keyRect(150+k*33.4,31,62,white[k%7],false);
  for(let k=0;k<14;k++)if(Object.hasOwn(black,k%7))keys+=keyRect(150+k*33.4+21,20,38,black[k%7],true);
  sc+='<rect x="142" y="298" width="484" height="76" rx="6" fill="#0d1319" stroke="rgba(201,209,217,.35)"/>'+keys;
  paintScene("tune",'<g data-tune-scene-state="'+laneState+'">'+sc+'</g>');
},
eq:function(s){
  var b=EQB[EQSEL];
  function fx(f){return 48+(Math.log(f/20)/Math.log(1000))*560}
  function xf(x){return 20*Math.pow(1000,(x-48)/560)}
  function gainAt(f){var g=(s.tilt||0)*Math.log2(f/1000)*.45;
    EQB.forEach(function(bb){var d=Math.log2(f/bb.f),sig=.85/bb.q;g+=bb.g*Math.exp(-(d*d)/(2*sig*sig))});return g}
  function baseShape(f){return 86*Math.exp(-Math.pow(Math.log2(f/110),2)/4.5)+104*Math.exp(-Math.pow(Math.log2(f/900),2)/5)+64*Math.exp(-Math.pow(Math.log2(f/7000),2)/4)+26}
  var ridge=[],ghost=[],mist=[],base=308;
  for(var x=48;x<=608;x+=6){var f=xf(x),g=gainAt(f),h=baseShape(f);
    ridge.push([x,base-h-g*7]);
    ghost.push([x,base-h]);
    mist.push([x,base-h-g*7-26-Math.abs(Math.sin(x/31+PHASE*1.7))*22-Math.abs(Math.sin(x/11-PHASE*2.6))*10]);}
  var sc="";
  [20,100,1000,10000,20000].forEach(function(f){var x=fx(f);
    sc+='<line x1="'+x+'" y1="34" x2="'+x+'" y2="'+base+'" stroke="rgba(201,209,217,.08)"/>'+txt(x,330,f>=1000?(f/1000)+"k":f,"middle","#6e7a87",11);});
  sc+='<path d="'+pathFrom(mist)+' L608 '+base+' L48 '+base+' Z" fill="url(#mistGrad)" opacity=".34"/>'
   +'<path d="'+pathFrom(ghost)+' L608 '+base+' L48 '+base+' Z" fill="rgba(139,148,158,.16)" stroke="#8b949e" stroke-width="2" stroke-dasharray="6 5"/>'
   +'<path d="'+pathFrom(ridge)+' L608 '+base+' L48 '+base+' Z" fill="url(#terrainGrad)" stroke="none"/>'
   +'<path d="'+pathFrom(ridge)+'" fill="none" stroke="#67e8f9" stroke-width="4" stroke-linecap="round"/>';
  var energy=air(LIVE?.inDb),sky='';
  for(var k=0;k<ridge.length;k+=9){
    var [mx,my]=ridge[k],drift=Math.sin(PHASE*.75+k*.23);
    sky+=vapor(mx+drift*8,my-17-Math.abs(drift)*11,43+(k%9)*3,13+(k%5)*2,.13+energy*.40,8*Math.sin(k));
  }
  sc+='<g data-muse-vapor="terrain" pointer-events="none">'+sky+'</g>';
  /* pine trees + sparkle peaks for scale */
  [86,150,300,392,512,574].forEach(function(tx,i){var f=xf(tx),ty=base-baseShape(f)-gainAt(f)*7;
    sc+='<g transform="translate('+tx+' '+ty.toFixed(0)+')" fill="#0b2b36" stroke="rgba(103,232,249,.5)"><path d="M0 -26 L9 0 H-9 Z"/><path d="M0 -36 L7 -12 H-7 Z"/></g>';});
  sc+=sparkles([[548,86,7],[584,66,6],[516,108,5]],.85);
  if(STATE.eq.audition){var ax=fx(b.f);
    sc+='<rect x="'+fx(b.f/1.8)+'" y="30" width="'+(fx(b.f*1.8)-fx(b.f/1.8))+'" height="'+(base-30)+'" fill="rgba(103,232,249,.12)" stroke="rgba(103,232,249,.5)" stroke-dasharray="5 4"/>'
     +pill(ax,48,"hearing only this band","middle",true);}
  EQB.forEach(function(bb,i){var cx=fx(bb.f),cy=base-baseShape(bb.f)-gainAt(bb.f)*7,sel=i===EQSEL;
    if(false){var jag="M"+(cx-26)+" "+cy;
      for(var j=0;j<6;j++)jag+=" L"+(cx-26+j*9+4)+" "+(cy-16-((j%2)*22))+" L"+(cx-26+(j+1)*9)+" "+cy;
      sc+='<path d="'+jag+'" fill="rgba(245,181,68,.20)" stroke="#f5b544" stroke-width="2.2"/>';}
    sc+='<line x1="'+cx+'" y1="'+cy+'" x2="'+cx+'" y2="'+(cy-34)+'" stroke="'+(sel?"#a5f3fc":"#c9d1d9")+'" stroke-width="3"/>'
     +(sel?'<circle cx="'+cx+'" cy="'+(cy-48)+'" r="23" fill="none" stroke="#67e8f9" stroke-width="2" opacity="'+(.55+.35*Math.sin(PHASE*3)).toFixed(2)+'"/>':"")
     +'<circle data-muse-node="'+i+'" cx="'+cx+'" cy="'+(cy-48)+'" r="'+(sel?17:14)+'" fill="'+(sel?"#22d3ee":"#e8edf1")+'" stroke="#0b1216" stroke-width="2.6" style="cursor:grab;touch-action:none"/>'
     +txt(cx,cy-43,""+(i+1),"middle",sel?"#04222b":"#39424b",13,700)
     +(sel?pill(cx,cy-88,FMT.hz(bb.f)+" · "+FMT.db(bb.g),"middle",true):"");});
  sc+=pill(128,58,"BASS mountains","middle",false)+pill(330,58,"VOICE hill","middle",false)+pill(548,140,"SPARKLE peaks","middle",false)
   +pill(328,352,"drag a handle: sideways = frequency · up/down = gain","middle",true)
   +txt(54,24,"terrain follows band settings","start","#9aa6b1",11.5)+txt(608,24,"live spectrum in Graph","end","#a5f3fc",11.5);
  paintScene("eq",sc);
},
delay:function(s){
  var cliffX=330+clamp((s.time-80)/720,0,1)*185, n=1+Math.round(s.feedback/90*7), sc="";
  sc+='<polygon points="0,292 640,292 640,364 0,364" fill="url(#floorGrad)"/>';
  var horizon=Math.max(2000,s.time),wetGain=clamp(s.mix/100,0,1);
  for(var i=0;i<=4;i++){var gx=52+i*134;
    sc+='<line x1="'+gx+'" y1="292" x2="'+(gx-7)+'" y2="334" stroke="rgba(201,209,217,.22)"/>';
    if(i%2===0)sc+=txt(gx,329,(i*horizon/4000).toFixed(i===0?0:1)+'s',"middle","#82939e",11);}
  for(var k=1;k<=16&&k*s.time<=horizon;k++){
    var tx=52+536*k*s.time/horizon,amount=wetGain*Math.pow(clamp(s.feedback/100,0,.85),k-1);
    if(amount<.006)break;
    sc+='<circle cx="'+tx.toFixed(1)+'" cy="308" r="'+(2+amount*8).toFixed(1)+'" opacity="'+(.22+amount*.78).toFixed(2)+'" fill="#67e8f9"/>';
  }
  /* canyon cliffs: near wall moves with TIME, far wall behind */
  function cliff(cx,h,shade,op){
    var p='<polygon points="'+cx+',292 '+(cx+34)+','+(292-h)+' '+(cx+78)+','+(292-h+34)+' '+(cx+96)+',292" fill="'+shade+'" opacity="'+op+'" stroke="rgba(201,209,217,.45)" stroke-width="1.6"/>';
    for(var l=1;l<6;l++){var ly=292-h*l/6;
      p+='<path d="M'+(cx+6+l*3)+' '+ly+' L'+(cx+88-l*4)+' '+(ly+12)+'" stroke="rgba(5,10,14,.45)" stroke-width="3" fill="none"/>';}
    p+='<path d="M'+(cx+40)+' '+(292-h+16)+' L'+(cx+30)+' '+(292-h*.45)+' L'+(cx+48)+' '+(292-h*.2)+'" stroke="rgba(5,10,14,.6)" stroke-width="2.4" fill="none"/>';
    return p;
  }
  sc+=cliff(cliffX+52,238,"#2a333c",.85)+cliff(cliffX,196,"url(#wallGrad)",1);
  sc+=pill(cliffX+52,66,"cliff wall","middle",false);
  sc+='<polygon points="0,292 150,292 128,244 0,244" fill="#232c34" stroke="rgba(201,209,217,.3)"/>';
  sc+=person(66,196,1.0,"#d7dee5")+micStand(106,196,1.0);
  sc+=pill(66,104,"your voice","middle",false);
  /* outgoing pulse + returning echo wavefronts */
  var interval=Math.max(.025,s.time/1000),travel=(PHASE/interval)%1, px=122+(cliffX-122)*travel;
  var tail=air(LIVE?.wetDb),echoGlow=s.mix>0?tail:0;
  sc+='<g data-echo-cycle-ms="'+s.time.toFixed(3)+'" data-echo-wet="'+tail.toFixed(3)+'" pointer-events="none">';
  if(echoGlow>0){
   for(var j=0;j<n;j++){
    var ex0=cliffX-(cliffX-140)*((travel+j/n)%1),ey0=166+Math.sin(j*1.75)*11,
     strength=echoGlow*Math.pow(clamp(s.feedback/100,.08,.85),j);
    sc+=vapor(ex0,ey0,27+j*6,11+j*3,strength*.82);
   }
  }
  sc+='</g>';
  sc+='<circle cx="'+px.toFixed(0)+'" cy="168" r="8" fill="#a5f3fc" opacity="'+(.25+air(LIVE?.inDb)*(.75-travel*.35)).toFixed(2)+'"/>';
  for(var e=1;e<=n;e++){
    var frac=e/(n+0.6), ex=cliffX-(cliffX-150)*frac*.92;
    var op=clamp(.10+(s.mix/100)*.84*Math.pow(.88-(s.filter||50)/340,e-1),0,.97);
    var r=54+e*13, dip=(e===1&&s.duck>2)?s.duck*.45:0;
    if(e===1&&s.duck>2)sc+='<path d="M'+ex+' '+(168-r)+' A'+r+' '+r+' 0 0 0 '+ex+' '+(168+r)+'" fill="none" stroke="#5b6672" stroke-width="2.4" stroke-dasharray="4 5" opacity=".7"/>';
    sc+='<path d="M'+ex.toFixed(0)+' '+(168+dip-r*(1-dip/130)).toFixed(0)+' A'+r+' '+r+' 0 0 0 '+ex.toFixed(0)+' '+(168+dip+r*(1-dip/130)).toFixed(0)+'" fill="none" stroke="'+(e<=3?"#22d3ee":"#c9d1d9")+'" stroke-width="'+(4.2-e*.35)+'" stroke-linecap="round" opacity="'+(op*(e===1?1-s.duck/220:1)).toFixed(2)+'"/>'
     +txt(ex,Math.min(284,168+r+22),"echo "+e,"middle",e<=3?"#a5f3fc":"#7d8894",11);
  }
  sc+='<line x1="122" y1="128" x2="'+cliffX+'" y2="128" stroke="#a5f3fc" stroke-width="2" stroke-dasharray="5 4"/>'
   +'<path d="M122 128 l12 -6 v12 Z M'+cliffX+' 128 l-12 -6 v12 Z" fill="#a5f3fc"/>'
   +pill((122+cliffX)/2,112,s.division?String(s.note??"").replace(/[^A-Za-z0-9 /]/g,"")+" · "+Math.round(s.time)+" ms":"Free · "+Math.round(s.time)+" ms","middle",true);
  if(s.duck>2)sc+=pill(196,66,"echoes step back while you sing","middle",false);
  sc+=pill(320,352,"farther cliff = later echo · more bounces = FEEDBACK · fainter = lower MIX","middle",true);
  paintScene("delay",sc);
  var note=s.time<200?"1/16":s.time<320?"1/8":s.time<470?"dotted 1/8":s.time<640?"1/4":"dotted 1/4";
},
reverb:function(s){
  var inset=118-s.size*.72, L=inset,R=640-inset,T=34+inset*.32,B=322-inset*.18;
  var bl=150,br=490,bt=76,bb=272; /* back wall fixed anchor for perspective lines */
  var sc="";
  sc+='<polygon points="'+L+','+T+' '+R+','+T+' '+br+','+bt+' '+bl+','+bt+'" fill="#131b22" stroke="rgba(201,209,217,.35)"/>';
  sc+='<polygon points="'+L+','+T+' '+bl+','+bt+' '+bl+','+bb+' '+L+','+B+'" fill="#18222b" stroke="rgba(201,209,217,.35)"/>';
  sc+='<polygon points="'+R+','+T+' '+br+','+bt+' '+br+','+bb+' '+R+','+B+'" fill="#10171e" stroke="rgba(201,209,217,.35)"/>';
  sc+='<polygon points="'+L+','+B+' '+bl+','+bb+' '+br+','+bb+' '+R+','+B+'" fill="url(#floorGrad)" stroke="rgba(201,209,217,.4)"/>';
  for(var i=0;i<=6;i++){var fx=lerp(L,R,i/6),bx=lerp(bl,br,i/6);
    sc+='<line x1="'+fx+'" y1="'+B+'" x2="'+bx+'" y2="'+bb+'" stroke="rgba(201,209,217,.18)"/>';}
  sc+='<rect x="'+bl+'" y="'+bt+'" width="'+(br-bl)+'" height="'+(bb-bt)+'" fill="#0c141b" stroke="#c9d1d9" stroke-width="2.4"/>';
  /* window + beams on back wall */
  sc+='<rect x="392" y="98" width="66" height="86" rx="4" fill="rgba(103,232,249,.13)" stroke="rgba(201,209,217,.55)"/><line x1="425" y1="98" x2="425" y2="184" stroke="rgba(201,209,217,.5)"/><line x1="392" y1="141" x2="458" y2="141" stroke="rgba(201,209,217,.5)"/>';
  sc+='<ellipse cx="320" cy="'+(B-14)+'" rx="'+(150+s.size)+'" ry="15" fill="rgba(34,211,238,.10)" stroke="rgba(103,232,249,.35)"/>';
  var sx=238,sy=222;
  /* expanding waves */
  for(var w=0;w<4;w++){var wr=((PHASE*.32+w/4)%1);
    sc+='<ellipse cx="'+sx+'" cy="'+(sy-52)+'" rx="'+(24+wr*(120+s.size*1.5)).toFixed(0)+'" ry="'+(14+wr*(64+s.size*.55)).toFixed(0)+'" fill="none" stroke="#67e8f9" stroke-width="2.4" opacity="'+((1-wr)*.55).toFixed(2)+'"/>';}
  /* bounce paths to walls/ceiling/floor */
  sc+='<g stroke="#c9d1d9" stroke-width="1.8" stroke-dasharray="4 4" opacity=".8">'
   +'<path d="M'+sx+' '+(sy-58)+' L'+(L+16)+' '+(T+52)+' L'+(sx+90)+' '+(sy-70)+'"/>'
   +'<path d="M'+sx+' '+(sy-58)+' L330 '+bt+' L'+(R-30)+' '+(T+70)+'"/>'
   +'<path d="M'+sx+' '+(sy-40)+' L360 '+bb+' L'+(R-44)+' '+(B-36)+'"/></g>'
   +sparkles([[L+16,T+52,6],[330,bt+2,6],[R-30,T+70,6],[360,bb-2,5]],.9);
  /* Original rolling chamber mist, driven by the measured wet return. */
  var wet=air(LIVE?.wetDb),mix=clamp(s.mix/100,0,1),spread=clamp(s.decay/8,0,1);
  var mistN=8+Math.round(spread*6),dampF=1-(s.damping||45)/240,plumes='';
  for(var m=0;m<mistN;m++){
    var t=m/(mistN-1),drift=Math.sin(PHASE*1.15+m*1.2);
    var mx=260+t*(R-275)+drift*(5+8*spread),my=220-t*(60+42*spread)+Math.sin(PHASE*.8+m*1.4)*12;
    var opacity=mix>0?(.035+wet*.92)*(.47+.53*Math.sqrt(mix))*dampF*(1-t*.47):0;
    plumes+=vapor(mx,my,46+t*32+spread*20,20+spread*14+t*13,opacity,-12+t*17);
    if(m%2===0)plumes+=vapor(mx-16,my+22,64+spread*24,11+spread*15,opacity*.75,8);
  }
  sc+='<g data-muse-vapor="reverb" data-wet-activity="'+wet.toFixed(3)+'" pointer-events="none">'+plumes+'</g>';
  if(s.predelay>14)sc+='<circle cx="'+sx+'" cy="'+(sy-52)+'" r="'+(20+Math.min(160,s.predelay)*.25)+'" fill="none" stroke="#9aa6b1" stroke-dasharray="4 4" stroke-width="2"/>'
   +pill(sx+64+Math.min(160,s.predelay)*.25,sy-118,"gap = PRE-DELAY","middle",false);
  sc+=person(sx,sy,.92,"#e6edf2")+micStand(sx+42,sy,.92);
  const room=s.roomModel,label=room?'Modeled room · '+room.dimensions.map(m=>m.toFixed(1)).join(' × ')+' m':'Legacy room · size not modeled';
  const early=room?Math.min(...room.reflections.map(p=>Math.min(p.leftMs??p.delayMs,p.rightMs??p.delayMs))):null;
  const reflectionLabel=Number.isFinite(early)?'First reflection · +'+early.toFixed(1)+' ms':'First bounces';
  sc+=pill(sx,sy-138,"your voice","middle",false)
   +'<g data-reverb-room-mode="'+(room?'modeled':'legacy')+'">'+pill(320,26,label,"middle",true)+'</g>'
   +pill(452,306,"mist lingering = DECAY · thicker = MIX","middle",true)
   +'<g data-modeled-first-reflection="'+(Number.isFinite(early)?early.toFixed(3):'')+'">'+pill(L+92,T+32,reflectionLabel,"middle",false)+'</g>';
  paintScene("reverb",sc);

},
comp:function(s){
  var base=296,thrH=clamp(150+s.threshold*3.1,30,158),maxGR=clamp(LIVE?.reductionDb??0,0,60);
  var plateY=base-clamp(thrH-maxGR*5.5,18,158),press=clamp(maxGR/18,0,1),bars="";
  const [input,compressed]=LIVE?.compressionWaves??[];
  function windowPeak(buf,i){if(!buf?.length)return 0;let pk=0;for(let j=Math.floor(i*buf.length/12);j<Math.floor((i+1)*buf.length/12);j++)pk=Math.max(pk,Math.abs(buf[j]));return clamp(pk,0,1);}
  for(let i=0;i<12;i++){
   const before=176*windowPeak(input,i),after=176*windowPeak(compressed,i);
   bars+='<rect data-comp-original x="'+(34+i*15)+'" y="'+(base-before)+'" width="12" height="'+before+'" rx="3" fill="#aeb9c6" opacity=".68"/>';
   bars+='<rect data-comp-ghost x="'+(445+i*15)+'" y="'+(base-before)+'" width="12" height="'+before+'" rx="3" fill="#aeb9c6" opacity=".55"/>';
   bars+='<rect data-comp-after x="'+(446+i*15)+'" y="'+(base-after)+'" width="10" height="'+after+'" rx="3" fill="#22d3ee"/>';
  }
  var sc='<polygon points="0,'+base+' 640,'+base+' 640,364 0,364" fill="url(#floorGrad)"/>';
  /* river channel */
  sc+='<path d="M20 '+(base-168)+' L252 '+(plateY-8)+' L420 '+(plateY-8)+' L620 '+(base-176)+'" fill="none" stroke="rgba(103,232,249,.35)" stroke-width="3"/>'
   +bars;
  /* press machine frame */
  sc+='<rect x="252" y="52" width="168" height="252" rx="12" fill="rgba(16,24,31,.72)" stroke="#c9d1d9" stroke-width="2.6"/>'
   +'<rect x="252" y="52" width="168" height="34" rx="12" fill="url(#silverGrad)"/>'
   +txt(336,75,"THE PRESS","middle","#141a20",14,700);
  [272,400].forEach(function(cx){
    sc+='<rect x="'+(cx-13)+'" y="86" width="26" height="'+Math.max(14,plateY-118)+'" fill="#39424c" stroke="#c9d1d9"/>'
     +'<rect x="'+(cx-7)+'" y="86" width="14" height="'+Math.max(14,plateY-118)+'" fill="url(#silverGrad)"/>';});
  /* top plate pressing down to threshold, bottom plate */
  sc+='<rect x="264" y="'+(plateY-26)+'" width="144" height="26" rx="5" fill="url(#silverGrad)" stroke="#141a20"/>'
   +'<rect x="264" y="'+base+'" width="144" height="14" rx="4" fill="url(#silverGrad)" stroke="#141a20"/>';
  for(var bI=0;bI<5;bI++)sc+='<circle cx="'+(284+bI*26)+'" cy="'+(plateY-13)+'" r="4" fill="#39424c"/>';
  /* squeezed waveform inside press */
  var inside=[];for(var x=268;x<=404;x+=6){
   const i=Math.floor((x-268)/136*Math.max(0,(compressed?.length??0)-1));
   inside.push([x,base-clamp(Math.abs(compressed?.[i]??0)*176,0,Math.max(0,base-plateY-4))]);}
  sc+='<path d="'+pathFrom(inside)+' L404 '+base+' L268 '+base+' Z" fill="rgba(34,211,238,.30)" stroke="#67e8f9" stroke-width="2.4"/>';
  /* force arrows */
  [292,336,380].forEach(function(ax){
    sc+='<path d="M'+ax+' '+(plateY-58)+' L'+ax+' '+(plateY-32)+'" stroke="#a5f3fc" stroke-width="'+(2.4+press*3)+'" marker-end="none"/>'
     +'<path d="M'+(ax-7)+' '+(plateY-40)+' L'+ax+' '+(plateY-30)+' L'+(ax+7)+' '+(plateY-40)+'" fill="none" stroke="#a5f3fc" stroke-width="2.6"/>';});
  /* pressure gauge */
  var ga=-210+clamp(maxGR/14,0,1)*240,gr2=ga*Math.PI/180;
  sc+='<circle cx="336" cy="118" r="25" fill="#0a1117" stroke="#c9d1d9" stroke-width="2.4"/>'
   +'<line x1="336" y1="118" x2="'+(336+Math.cos(gr2)*18).toFixed(0)+'" y2="'+(118+Math.sin(gr2)*18).toFixed(0)+'" stroke="#67e8f9" stroke-width="3" stroke-linecap="round"/>'
   +txt(336,156,"squeeze −"+maxGR.toFixed(1)+" dB","middle","#a5f3fc",11,600);
  sc+=pill(118,62,"BEFORE · original input","middle",false)
   +pill(532,62,"AFTER · compressed","middle",true)
   +pill(336,342,"Gray = original · cyan = compressed before makeup","middle",true);
  paintScene("comp",'<g data-squeeze-plates data-gr="'+maxGR.toFixed(2)+'" data-plate-y="'+plateY.toFixed(2)+'" data-phase="'+(LIVE?.phase??'Open')+'">'+sc+'</g>');
},
limiter:function(s){
  var base=308,ceilY=96-s.ceiling*9,pts=[],ghost=[],spray="";
  const [input,output]=LIVE?.waves??[];
  for(let i=0;i<(input?.length??0);i++)ghost.push([26+i*474/Math.max(1,input.length-1),base-clamp(Math.abs(input[i]),0,1)*210]);
  for(let i=0;i<(output?.length??0);i++)pts.push([26+i*474/Math.max(1,output.length-1),base-clamp(Math.abs(output[i]),0,1)*210]);
  var sc=gridLines(640,320,64);
  sc+='<path d="'+pathFrom(ghost)+'" fill="none" stroke="#8b949e" stroke-width="2.4" stroke-dasharray="6 5" opacity=".85"/>'
   +'<path d="'+pathFrom(pts)+' L500 '+base+' L26 '+base+' Z" fill="url(#waterGrad)" stroke="#22d3ee" stroke-width="3" stroke-linejoin="round"/>'
   +spray;
  /* solid silver ceiling slab */
  sc+='<rect x="14" y="'+(ceilY-34)+'" width="498" height="34" rx="6" fill="url(#silverGrad)" stroke="#141a20" stroke-width="1.6"/>';
  for(var rI=0;rI<9;rI++)sc+='<circle cx="'+(44+rI*56)+'" cy="'+(ceilY-17)+'" r="5" fill="#39424c"/><circle cx="'+(42+rI*56)+'" cy="'+(ceilY-19)+'" r="1.8" fill="#eef3f7"/>';
  sc+=txt(263,ceilY-11,"CEILING "+s.ceiling.toFixed(1)+" dBFS setting","middle","#141a20",13,700);
  sc+=pill(168,base+34,"dashed = measured input","middle",false)
   +pill(400,base+34,"bright = measured output","middle",true);
  /* pressure / loudness gauge */
  var lufs=LIVE?.outDb??-72;
  var ga=(-210+clamp((lufs+72)/72,0,1)*240)*Math.PI/180;
  sc+='<circle cx="576" cy="150" r="52" fill="#0a1117" stroke="#c9d1d9" stroke-width="3"/>';
  for(var tI=0;tI<=8;tI++){var ta=(-210+tI*30)*Math.PI/180;
    sc+='<line x1="'+(576+Math.cos(ta)*40).toFixed(0)+'" y1="'+(150+Math.sin(ta)*40).toFixed(0)+'" x2="'+(576+Math.cos(ta)*48).toFixed(0)+'" y2="'+(150+Math.sin(ta)*48).toFixed(0)+'" stroke="'+(tI>6?"#f5b544":"#9aa6b1")+'" stroke-width="2.6"/>';}
  sc+='<line x1="576" y1="150" x2="'+(576+Math.cos(ga)*38).toFixed(0)+'" y2="'+(150+Math.sin(ga)*38).toFixed(0)+'" stroke="#67e8f9" stroke-width="4" stroke-linecap="round"/>'
   +'<circle cx="576" cy="150" r="7" fill="url(#silverGrad)"/>'
   +txt(576,228,lufs>-72?lufs.toFixed(1)+" dBFS":"—","middle","#a5f3fc",14,700)
   +pill(576,254,"Output peak","middle",false)
   +pill(576,86,"DRIVE pushes waves up","middle",true);
  paintScene("limiter",sc);
},
gate:function(s){
  const open=!!LIVE?.gateOpen&&!LIVE?.bypassed;
  const o=clamp(LIVE?.doorOpenAmount??Number(open),0,1),top=95,bottom=270,mid=(top+bottom)/2;
  const energy=Math.max(0,Math.min(1,air(LIVE?.inDb,-68)));
  const input=LIVE?.waves?.[0]??[],output=LIVE?.waves?.[1]??[];
  const wave=(samples,x,width,color)=>{
    if(!samples.length)return '';
    const path=Array.from(samples,(v,i)=>(i?'L':'M')+(x+width*i/Math.max(1,samples.length-1)).toFixed(1)+' '+(mid-clamp(v,-1,1)*73).toFixed(1)).join(' ');
    return '<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>';
  };
  let sc='<rect width="640" height="364" fill="#101922"/>'
   +'<rect x="21" y="64" width="598" height="235" rx="19" fill="#0a131b" stroke="#455b6b" stroke-width="2"/>'
   +'<rect x="42" y="'+top+'" width="556" height="'+(bottom-top)+'" rx="8" fill="#101f2a" stroke="#293d4b"/>'
   +'<path d="M52 '+mid+'H588" stroke="#688391" stroke-opacity=".35"/>';
  for(let i=0;i<11;i++){
    const x=55+i*20,y=128+(i*31)%110+(PHASE?Math.sin(PHASE*1.1+i)*4:0);
    sc+=vapor(x,y,21+i%4*3,10,.045+energy*(1-o)*.16,i%2?12:-8);
  }
  sc+=wave(input,54,221,"#9db4c3")+wave(output,365,221,"#67e8f9");
  // Sliding studio isolation gate: both leaves travel inside the central rails.
  const opening=76*o,leafHeight=(bottom-top)/2-opening;
  sc+='<rect x="279" y="81" width="82" height="204" rx="11" fill="none" stroke="#748d9e" stroke-width="2"/>'
   +'<rect x="293" y="'+(mid-opening)+'" width="54" height="'+(2*opening)+'" fill="#26bfd8" opacity="'+(.12*o).toFixed(3)+'"/>';
  for(const y of [top,mid+opening]){
   sc+='<rect data-gate-leaf x="292" y="'+y.toFixed(2)+'" width="56" height="'+leafHeight.toFixed(2)+'" rx="3" fill="#435a69" stroke="#92a8b5"/>'
    +'<path d="M302 '+(y+leafHeight/2).toFixed(2)+'h36" stroke="#add1db" stroke-opacity=".48" stroke-width="1.5"/>';
  }
  const db=v=>Number.isFinite(v)?Math.round(v)+' dBFS':'—';
  const measured=typeof LIVE?.gateOpen==='boolean';
  const state=LIVE?.bypassed?'BYPASSED':!measured?'NO LIVE SIGNAL':open?'OPEN':'CLOSED';
  sc+=txt(54,88,"INPUT","start","#bccbd5",13,700)+txt(586,88,"OUTPUT","end","#a5f3fc",13,700)
   +txt(54,289,db(LIVE?.inDb),"start","#bccbd5",12)+txt(586,289,db(LIVE?.outDb),"end","#a5f3fc",12)
   +pill(320,41,state,"middle",open)
   +txt(320,327,(s.threshold===-90||s.range===0)?"Unity · raise Threshold or Range to gate":"Opens above "+Math.round(s.threshold??-45)+" dBFS","middle","#b3c4ce",14,600);
  paintScene("gate",sc);
},
sat:function(s){
  var d=s.drive/100,mix=s.mix/100,toneF=1+s.tone/90;
  var clean=[],warm=[];
  const [input,output]=LIVE?.waves??[];
  for(let i=0;i<(input?.length??0);i++)clean.push([24+214*i/Math.max(1,input.length-1),196-74*clamp(input[i],-1,1)]);
  for(let i=0;i<(output?.length??0);i++)warm.push([402+214*i/Math.max(1,output.length-1),196-74*clamp(output[i],-1,1)]);
  var sc=gridLines(640,330,64);
  /* tape reels */
  function reel(cx,cy,dir){
    var r='<circle cx="'+cx+'" cy="'+cy+'" r="42" fill="#10171e" stroke="#c9d1d9" stroke-width="3"/>'
     +'<circle cx="'+cx+'" cy="'+cy+'" r="30" fill="none" stroke="rgba(103,232,249,.35)" stroke-width="7"/>';
    for(var i=0;i<3;i++){var a=PHASE*dir*1.6+i*2.09;
      r+='<line x1="'+cx+'" y1="'+cy+'" x2="'+(cx+Math.cos(a)*36).toFixed(0)+'" y2="'+(cy+Math.sin(a)*36).toFixed(0)+'" stroke="#c9d1d9" stroke-width="6" stroke-linecap="round"/>';}
    return r+'<circle cx="'+cx+'" cy="'+cy+'" r="8" fill="url(#silverGrad)"/>';
  }
  sc+=reel(104,78,1)+reel(536,78,-1)
   +'<path d="M104 120 L272 148 L368 148 L536 120" fill="none" stroke="#39424c" stroke-width="7"/>'
   +'<path d="M104 120 L272 148 L368 148 L536 120" fill="none" stroke="rgba(103,232,249,.5)" stroke-width="2" stroke-dasharray="7 6"/>';
  /* waves in/out */
  sc+='<line x1="24" y1="196" x2="616" y2="196" stroke="rgba(201,209,217,.16)"/>'
   +'<path d="'+pathFrom(clean)+'" fill="none" stroke="#9aa6b1" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/>'
   +'<path d="'+pathFrom(warm)+'" fill="none" stroke="#22d3ee" stroke-width="'+(7+d*17).toFixed(0)+'" stroke-linecap="round" opacity="'+(.10+d*.26*mix).toFixed(2)+'"/>'
   +'<path d="'+pathFrom(warm)+'" fill="none" stroke="'+(s.tone<-18?"#c9d1d9":"#67e8f9")+'" stroke-width="4" stroke-linecap="round"/>';
  /* glass tube */
  var glow=.12+d*.8;
  sc+='<ellipse cx="320" cy="196" rx="86" ry="104" fill="url(#tubeGrad)" opacity="'+glow.toFixed(2)+'"/>'
   +'<path d="M272 300 L272 150 Q272 84 320 84 Q368 84 368 150 L368 300 Z" fill="rgba(190,230,245,.10)" stroke="#dbe3ea" stroke-width="3"/>'
   +'<path d="M288 108 Q282 190 290 282" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="5" stroke-linecap="round"/>';
  /* plates + filament */
  sc+='<rect x="292" y="140" width="16" height="118" rx="5" fill="#39424c" stroke="#c9d1d9"/>'
   +'<rect x="332" y="140" width="16" height="118" rx="5" fill="#39424c" stroke="#c9d1d9"/>';
  var fil="M320 268";for(var fI=0;fI<7;fI++)fil+=" L"+(308+(fI%2)*24)+" "+(252-fI*15);
  sc+='<path d="'+fil+'" fill="none" stroke="#a5f3fc" stroke-width="'+(2.4+d*3.4).toFixed(1)+'" stroke-linecap="round" opacity="'+(.35+d*.65).toFixed(2)+'"/>';
  /* heat waves */
  for(var hI=0;hI<3;hI++){var hx=296+hI*24;
    sc+='<path d="M'+hx+' 74 q8 -12 0 -24 q-8 -12 0 -22" fill="none" stroke="#67e8f9" stroke-width="2.6" opacity="'+(d*.75).toFixed(2)+'"/>';}
  /* socket base */
  sc+='<rect x="242" y="300" width="156" height="34" rx="7" fill="url(#silverGrad)" stroke="#141a20"/>'
   +txt(320,322,"TUBE · DRIVE = glow","middle","#141a20",12,700);
  sc+=pill(130,292,"before · clean wave in","middle",false)
   +pill(510,292,"after · warm, extra ripples","middle",true)
   +pill(320,352,"more DRIVE = brighter tube = more glow and grit","middle",true);
  paintScene("sat",sc);
},
wide:function(s){
  var mono=!!STATE.wide.mono,spread=(mono?.05:1)*(s.width<=100?s.width/100:1+(s.width-100)*.004);
  const dance=!motion?.matches&&PHASE>0?air(LIVE?.inDb):0;
  const pearl=s.stagePearl;
  const ink=pearl?'#36536b':'#9aa6b1',sil=pearl?'#668399':'#c9d1d9';
  const stagePill=(x,y,label,hot)=>pearl?
   '<g><rect x="'+(x-label.length*3.35-11).toFixed(0)+'" y="'+(y-13)+'" width="'+(label.length*6.7+22).toFixed(0)+'" height="24" rx="12" fill="'+(hot?'#cde6ee':'#e5eef5')+'" stroke="#8aa9bc"/>'+txt(x,y+4,label,'middle','#274a60',11.5,650)+'</g>':
   pill(x,y,label,"middle",hot);
  const palePlayers=['#45637a','#1f6978','#30435c','#4f5e87','#28676c','#77647d'];
  var sc=pearl?'<defs><linearGradient id="pearlStageGrad" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#eaf2f7"/><stop offset="100%" stop-color="#d7e5ed"/></linearGradient><linearGradient id="pearlBeamGrad" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#77b6c6" stop-opacity=".82"/><stop offset="100%" stop-color="#a3d3dc" stop-opacity=".12"/></linearGradient></defs><rect width="640" height="344" fill="#f6f9fb"/>':"";
  sc+='<g data-widener-stage-finish="'+(pearl?'pearl':'glass')+'">';
  /* backdrop + curtains */
  sc+='<rect x="86" y="30" width="468" height="196" fill="'+(pearl?'#e8f0f6':'#0d151c')+'" stroke="'+(pearl?'#b8cbd9':'rgba(201,209,217,.3)')+'"/>';
  for(var ci=0;ci<7;ci++){sc+='<path d="M'+(92+ci*14)+' 30 q7 96 0 196" stroke="'+(pearl?'#cddfe9':'rgba(103,232,249,.14)')+'" stroke-width="7" fill="none"/>'
   +'<path d="M'+(548-ci*14)+' 30 q-7 96 0 196" stroke="'+(pearl?'#cddfe9':'rgba(103,232,249,.14)')+'" stroke-width="7" fill="none"/>';}
  /* stage floor perspective */
  sc+='<polygon points="150,226 490,226 612,326 28,326" fill="url(#'+(pearl?'pearlStageGrad':'floorGrad')+')" stroke="'+(pearl?'#8ca9ba':'rgba(201,209,217,.45)')+'"/>';
  for(var i=0;i<=8;i++)sc+='<line x1="'+lerp(150,490,i/8)+'" y1="226" x2="'+lerp(28,612,i/8)+'" y2="326" stroke="'+(pearl?'#b5cbd9':'rgba(201,209,217,.16)')+'"/>';
  sc+='<line x1="320" y1="226" x2="320" y2="326" stroke="'+(pearl?'#6592a5':'rgba(103,232,249,.5)')+'" stroke-dasharray="5 5"/>';
  var perf=[
    {n:"hats",p:-.88,y:262,s:.72,c:"#c9d1d9",k:"drum"},
    {n:"guitar",p:-.55,y:276,s:.86,c:"#a5f3fc",k:"guitar"},
    {n:"vocal",p:0,y:288,s:1.0,c:"#e6edf2",k:"mic"},
    {n:"keys",p:.55,y:276,s:.86,c:"#a5f3fc",k:"keys"},
    {n:"pad",p:.88,y:262,s:.72,c:"#c9d1d9",k:"pad"},
    {n:"bass",p:0,y:248,s:.66,c:"#9aa6b1",k:"bass"}];
  if(pearl)perf.forEach((d,i)=>{d.c=palePlayers[i];});
  /* spotlights first */
  perf.forEach(function(d){var edge=Math.abs(d.p)>.4?1+(s.side||0)/26:1;
    var x=clamp(320+d.p*spread*220*edge+s.balance*1.1,56,584);
    var sx=d.p<0?150:d.p>0?490:320;
    sc+='<polygon points="'+sx+',18 '+(x-34)+','+d.y+' '+(x+34)+','+d.y+'" fill="url(#'+(pearl?'pearlBeamGrad':'beamGrad')+')" opacity=".30"/>'
     +'<ellipse cx="'+x.toFixed(0)+'" cy="'+d.y+'" rx="38" ry="9" fill="'+(pearl?'#8ac4ce55':'rgba(103,232,249,.16)')+'"/>';});
  sc+='<rect x="132" y="8" width="36" height="20" rx="5" fill="'+(pearl?'#e2edf4':'#1a222a')+'" stroke="'+sil+'"/>'+txt(150,23,"L","middle",pearl?ink:"#a5f3fc",12,700)
   +'<rect x="472" y="8" width="36" height="20" rx="5" fill="'+(pearl?'#e2edf4':'#1a222a')+'" stroke="'+sil+'"/>'+txt(490,23,"R","middle",pearl?ink:"#a5f3fc",12,700);
  // The original "before" ghosts were a center-stage reference, not signal
  // measurements of individual musicians. Keep one floor reference instead.
  if(!mono)sc+='<g data-widener-center-reference aria-label="Illustrated center reference">'
   +'<path d="M304 318h32" fill="none" stroke="'+(pearl?ink:'#a8b8c9')+'" stroke-width="1.5"/>'
   +txt(320,333,"Center reference","middle",pearl?ink:"#a8b8c9",10.5,600)+'</g>';
  perf.forEach(function(d,index){var edge=Math.abs(d.p)>.4?1+(s.side||0)/26:1;
    var x=clamp(320+d.p*spread*220*edge+s.balance*1.1,56,584);
    const drawX=x.toFixed(0);
    sc+='<g data-muse-player="'+d.n+'">';
    sc+=stagePlayer(drawX,d.y,d,PHASE,dance,index);
    sc+=txt(x,d.y+22,d.n,"middle",ink,11.5,600)+"</g>";});

  if(mono)sc+='<g><rect x="282" y="86" width="76" height="142" rx="14" fill="'+(pearl?'#e5edf4':'#0a1117')+'" stroke="'+(pearl?'#53849c':'#67e8f9')+'" stroke-width="3"/>'
   +'<rect x="294" y="104" width="52" height="92" rx="5" fill="'+(pearl?'#8ac4ce55':'rgba(103,232,249,.16)')+'"/>'
   +'<circle cx="320" cy="212" r="7" fill="none" stroke="'+sil+'" stroke-width="2"/>'
   +soundArcs(352,150,2,.8)+'</g>'
   +stagePill(320,66,"PHONE TEST · one speaker",true);
  else sc+=discoScope(LIVE?.stereo,PHASE,LIVE?.stereoInput,LIVE?.stereoMaster,LIVE?.testTone,pearl);
  if(mono)sc+=stagePill(320,331,"center survives · edges fold in",true);
  else sc+='<g data-widener-output-label>'+stagePill(320,17,"Disco ball · measured stereo output",false)+'</g>';
  paintScene("wide",sc+"</g>");
  
},
deess:function(s){
 const live=LIVE?.sibilance, red=live?.reduction??0,automatic=s.adaptive===1,threshold=live?.thresholdDb??(automatic?null:s.threshold);
 const history=LIVE?.sibilanceHistory??[],catching=live?.catching&&red>.12,releasing=red>.12&&!catching;
 const state=LIVE?.bypassed?'bypassed':catching?'catching':releasing?'releasing':live?.bandInDb>-70?'passing':'ready';
 const badge={bypassed:'Bypassed',catching:'Catching',releasing:'Releasing',passing:'Passing',ready:'Ready'}[state];
 const x0=208,x1=614,y0=84,y1=276,span=x1-x0,map=n=>y1-clamp((n+72)/72,0,1)*(y1-y0);
 const values=history.filter(r=>(live?.id??0)-r.id<=53).map(r=>[x1-((live?.id??r.id)-r.id)*span/53,r]);
 const pre=values.map(([x,r])=>[x,map(r.bandInDb)]),post=values.map(([x,r])=>[x,map(r.bandOutDb)]);
 const gap=values.length>1?pathFrom(pre)+' '+pathFrom(post.slice().reverse()).replace(/^M/,'L')+' Z':'';
 const dB=n=>n>-83?n.toFixed(1).replace('-','−'):'—';
 let sc='<g data-sband-state="'+state+'" data-sband-in="'+(live?.bandInDb??'')+'" data-sband-out="'+(live?.bandOutDb??'')+'" data-sband-threshold="'+threshold+'" data-sband-gr="'+red.toFixed(2)+'">';
 sc+='<rect x="190" y="70" width="441" height="233" rx="12" fill="#0c1821" stroke="#384e5c"/>';
 for(const db of [0,-18,-36,-54,-72]){
   const y=map(db);sc+='<path d="M'+x0+' '+y+' H'+x1+'" stroke="#314752" stroke-width="1"/>'+txt(x0+4,y+11,db,"start","#8da9b7",10);
 }
 const thresholdPath=automatic?pathFrom(values.filter(([,r])=>Number.isFinite(r.thresholdDb)).map(([x,r])=>[x,map(r.thresholdDb)])):
  'M'+x0+' '+map(threshold)+' H'+x1;
 if(thresholdPath)sc+='<path data-sband-threshold-line d="'+thresholdPath+'" stroke="#efb96d" stroke-width="1.4" stroke-dasharray="6 4"/>';
 if(pre.length){
   sc+='<path d="'+gap+'" fill="#1b7d93" fill-opacity=".30"/>'
    +'<path data-sband-before d="'+pathFrom(pre)+'" fill="none" stroke="#b1bfca" stroke-width="2.7"/>'
    +'<path data-sband-after d="'+pathFrom(post)+'" fill="none" stroke="#67e8f9" stroke-width="2.8"/>';
 }
 sc+=txt(209,58,'S-BAND DETECTOR OVER TIME',"start","#cce2eb",12,700)
  +pill(614,55,FMT.hz(s.freq),"end",true)
  +txt(213,294,'~2.4 s ago',"start","#90a7b3",10)
  +txt(614,294,'Now',"end","#90a7b3",10);
 /* Keep Muse's silhouette, microphone and shield as the visual motif. */
 sc+='<g fill="#d7dee5"><circle cx="44" cy="133" r="23"/><path d="M15 268 C27 210 28 175 44 167 C62 171 70 211 79 268 Z"/></g>'
  +micStand(82,226,.78)+soundArcs(96,151,2,live?.bandInDb>-64?.65:.17)
  +'<path d="M144 257 Q115 179 144 117 L163 131 Q136 183 159 257 Z" fill="rgba(34,211,238,.25)" stroke="#67e8f9" stroke-width="3"/>';
 if(catching)sc+=sparkles([[121,151,5],[132,185,7],[121,212,4]],.95);
 sc+=pill(99,61,badge,"middle",catching||releasing)
  +txt(102,292,'−'+red.toFixed(1)+' dB cut',"middle","#a5f3fc",13,700)
  +txt(210,327,'Before '+dB(live?.bandInDb),"start","#b1bfca",12,700)
  +txt(346,327,'After gain '+dB(live?.bandOutDb),"start","#67e8f9",12,700)
  +txt(614,327,(automatic?'Auto threshold':'Threshold')+(Number.isFinite(threshold)?' '+dB(threshold)+' dBFS':''),"end","#efb96d",12,700);
 paintScene("deess",sc+'</g>');
}
};

export function renderMuseGlass(key,q,live,uid,band=3,finish="glass"){
 if(!Object.hasOwn(VIZ,key))return '';
 LIVE=live;PHASE=!motion?.matches&&(live?.inDb>-68||live?.wetDb>-68)?performance.now()/1000:0;
 STATE={eq:{},delay:{},reverb:{},gate:{},wide:{},sat:{},limiter:{},deess:{}};
 const names=['low','body','mid','presence','high'];
 EQSEL=clamp(band,0,4);
 EQB=names.map((k,i)=>({f:clamp(q[k==='mid'?'midFreq':k+'Hz']??[120,350,1000,3600,8000][i],20,20000),g:q[k+'Enabled']===0?0:q[k]??0,q:q[k+'Q']??1}));
 const settings={...q,stagePearl:key==='wide'&&finish==='pearl',drive:key==='sat'?(q.drive??0)/24*100:q.inputGain??0,mix:q.mix??q.wetLevel??0,
  tone:key==='sat'?0:q.tone,filter:q.tone?100*(12000-q.tone)/11500:50,duck:0,
  size:q.roomModel?clamp(18+.82*(q.roomSize??1),18,100):47,damping:40+Math.abs(q.highDamp??0)*2,
  side:0,balance:0,bassmono:0,freq:q.frequency??6400,adaptive:q.adaptive??0};
 result='';UPDATE[key](settings);
 const ns='muse-v5-'+String(uid).replace(/[^0-9a-z_-]/ig,'')+'-';
 const original=VIZ[key]().replace(/<g id="[^"]*"><\/g><\/svg>$/,'');
 return original+(DEFS+result).replace(/\b(id="|url\(#)([a-z]+Grad)/gi,(_,p,k)=>p+ns+k)+'</svg>';
}

/* A compact live meter. Needles use detected pitch and the actual applied shift,
   never position or pulse data from the scene artwork. */
export function renderMusePitchMeter(live,uid){
 const locked=!!live?.target&&Number.isFinite(live.cents)&&Number.isFinite(live.applied)&&!live.bypassed;
 const signal=!live?.bypassed&&live?.inDb>-68;
 const state=live?.bypassed?'bypassed':locked?'tracking':signal?'listening':'idle';
 const cs=locked?-live.cents:0,after=cs+(locked?live.applied:0);
 const peak=clamp((live?.inDb+68)/68||0,0,1),good=locked&&Math.abs(after)<6;
 const x0=252,y0=140,ns='tune-meter-'+String(uid).replace(/[^0-9a-z_-]/ig,'');
 const point=(v,r)=>{const a=(-90+clamp(v,-100,100)*1.15)*Math.PI/180;return [x0+Math.cos(a)*r,y0+Math.sin(a)*r]};
 const arc=(a,b,r)=>{const [x1,y1]=point(a,r),[x2,y2]=point(b,r);return 'M'+x1.toFixed(1)+' '+y1.toFixed(1)+' A'+r+' '+r+' 0 '+(b-a>156?1:0)+' 1 '+x2.toFixed(1)+' '+y2.toFixed(1)};
 const signed=v=>(v>0?'+':v<0?'−':'')+Math.abs(Math.round(v));
 let s='<svg viewBox="0 0 600 246" role="img" aria-label="Dub Tune live pitch meter"><g data-tune-meter-state="'+state+'"><defs>'
  +'<radialGradient id="'+ns+'"><stop stop-color="#164556"/><stop offset="1" stop-color="#0a141b"/></radialGradient></defs>'
  +'<circle cx="252" cy="140" r="68" fill="url(#'+ns+')" stroke="#273e4a"/>'
  +'<path d="'+arc(-100,100,87)+'" fill="none" stroke="#354c59" stroke-width="5" stroke-linecap="round"/>'
  +'<path d="'+arc(-6,6,87)+'" fill="none" stroke="'+(good?'#8ff2f0':'#477a86')+'" stroke-width="7" stroke-linecap="round"/>';
 for(let i=-100;i<=100;i+=10){
  const [x1,y1]=point(i,i%50===0?98:94),[x2,y2]=point(i,91);
  s+='<line x1="'+x1.toFixed(1)+'" y1="'+y1.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'" stroke="'+(i%50===0?'#8eaab5':'#486674')+'" stroke-width="'+(i===0?2.4:1.3)+'"/>';
  if(i%50===0){const [x,y]=point(i,112);s+=txt(x,y+4,signed(i),"middle","#a9c3ce",12,600);}
 }
 if(locked){
  const [ix,iy]=point(cs,87),[ox,oy]=point(after,87);
  s+='<circle data-tune-in-needle cx="'+ix.toFixed(1)+'" cy="'+iy.toFixed(1)+'" r="6.5" fill="#aab5bf" stroke="#101d24" stroke-width="1.4"/>'
   +'<circle data-tune-out-needle cx="'+ox.toFixed(1)+'" cy="'+oy.toFixed(1)+'" r="5" fill="#67e8f9" stroke="#d7ffff" stroke-width="1.8"/>';
 }
 s+=txt(x0,122,'TARGET',"middle","#a5c4cf",12,700)+txt(x0,159,locked?clean(live.target):'—',"middle","#c1faf7",36,700)
  +txt(x0,184,locked?(good?'IN TUNE':'TRACKING'):signal?'LISTENING':live?.bypassed?'BYPASSED':'NO INPUT',"middle",good?"#a5f3fc":"#9cafbb",11,700)
  +'<rect x="53" y="64" width="9" height="120" rx="4" fill="#223844"/><rect x="53" y="'+(184-120*peak).toFixed(1)+'" width="9" height="'+(120*peak).toFixed(1)+'" rx="4" fill="#49dae5"/>'
  +txt(58,205,'IN',"middle","#a5bdc7",11,700)
  +'<rect x="398" y="47" width="157" height="158" rx="13" fill="#0e1d27" stroke="#364d5a"/>'
  +txt(417,71,'INPUT NOTE',"start","#a6b9c5",12,700)+txt(417,101,locked?clean(live.detected)+'  '+signed(cs)+'¢':'—',"start","#d2d9df",20,650)
  +txt(417,130,'APPLIED SHIFT',"start","#a6b9c5",12,700)+txt(417,160,locked?signed(live.applied)+'¢':'—',"start","#70eff5",24,750)
  +txt(417,186,locked?'Gray in · Cyan corrected':live?.bypassed?'Correction off':signal?'No stable note yet':'Play a solo vocal',"start","#a6b9c5",10.8,550);
 return s+'</g></svg>';
}

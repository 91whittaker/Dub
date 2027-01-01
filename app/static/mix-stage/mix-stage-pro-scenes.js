import {allowedNote} from './pitch-build417.js?v=jan1-tune-feature-r1';
import {proInsertInsight} from './dub-pro-insights.js?v=1';
import {renderMuseGlass,renderMusePitchMeter} from './muse-v5-glass.js?v=jan1-width-measured-r1';
let museSerial=0;
/* Native Mix Stage Pro v5 scenes: pitch stairs, terrain, canyon, room,
   press, ceiling, door, tube, stage and S shield. The art is an illustration;
   optional meter data comes from the host's actual insert only. */
const TITLE={
 tune:['Pitch steps','Singer, piano and selected pitch step'],
 eq:['Frequency terrain','Low, mid and high frequency terrain with EQ bands'],
 delay:['Echo canyon','Source and echo paths facing a canyon wall'],
 reverb:['Reflection room','A room in perspective with a singer and reflected paths'],
 comp:['Dynamic press','Press with threshold and compression ratio settings'],
 limiter:['Peak ceiling','Silver ceiling marks the limiter ceiling setting'],
 gate:['Noise door','Studio door and threshold setting'],
 sat:['Harmonic tube','Vacuum tube and tape reels'],
 wide:['Sound stage','Stereo stage with a pair of spotlights'],
 deess:['S shield','Shield between a voice and the sibilance region']
};
const ALIAS={dubpitch:'tune',peq:'eq',nodeEq:'eq',dubdelay:'delay',dubcomp:'comp',widener:'wide',saturation:'sat',deesser:'deess'};
const KEYS=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const f=(v,d=0)=>Number.isFinite(v)?v:d;
const cap=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,d=0)=>f(v,d).toFixed(1).replace(/\.0$/,'');
const svg=(body,label)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 132" role="img" aria-label="'+label+'">'+body+'</svg>';
const p=(d,cl='pro-metal')=>'<path class="'+cl+'" d="'+d+'"/>';
const r=(x,y,w,h,rx,cl)=>'<rect class="'+cl+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'"/>';
const c=(x,y,rad,cl)=>'<circle class="'+cl+'" cx="'+x+'" cy="'+y+'" r="'+rad+'"/>';
const t=(x,y,label,align='start')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'">'+label+'</text>';
const man=(x,y,s=1)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+c(0,-19,5,'pro-metal')+p('M-8 12l3-18q5-11 10 0l3 18h-4l-4-7-4 7z M5-9l11-4v3L6-4z')+'</g>';
const arc=(x,y,n=3)=>Array.from({length:n},(_,i)=>p('M'+x+' '+(y-6-i*4)+'q'+(9+i*6)+' '+(6+i*4)+' 0 '+(12+i*8),'pro-line pro-soft')).join('');
const db=v=>num(v)+' dB';
const terrain=p('M6 102 24 83 39 68 52 76 69 43 86 73 104 64 125 76 145 38 173 57 194 87 214 71 237 78 258 38 277 65 296 68 314 103','pro-terrain');
const noteIndex=note=>typeof note==='string'?KEYS.indexOf(note.replace(/-?\d+$/,'').replace('#','♯')):Number.isFinite(note)?Math.round(note)%12:-1;
function tune(q,l){
 const root=cap(Math.round(f(q.root)),0,11),current=noteIndex(l?.target),incoming=noteIndex(l?.detected),white=[0,2,4,5,7,9,11];
 const allowed=i=>allowedNote(i+60,root,q.scale,null,q.noteMask)===i+60;
 let art=man(27,84,1.08)+p('M48 94V48m-5 46h10m-9-47v-12q4-5 8 0v12z','pro-line')+arc(52,46,3);
 [40,60,80].forEach((y,i)=>{art+=p('M78 '+y+'h224l-10 10H77z',i===1?'pro-lane pro-glow':'pro-lane');});
 art+=t(78,24,current<0?'Key '+KEYS[root]:'Target '+KEYS[current]);
 if(Number.isFinite(l?.cents)&&Number.isFinite(l?.applied)){
  const raw=cap(60+l.cents*.16,33,91),corrected=cap(raw-l.applied*.16,33,91);
  art+=p('M78 '+raw+'H302','pro-line pro-dashed')+p('M78 '+raw+'Q142 '+raw+' 200 '+corrected+'H302','pro-line pro-hot');
 }
 white.forEach((n,i)=>{const x=78+i*32;art+=r(x,100,31,26,1,current===n?'pro-hot-fill':allowed(n)?'pro-metal':'pro-off')+(incoming===n?c(x+15,119,2.5,'pro-dot'):'');});
 [1,3,6,8,10].forEach((n,i)=>{art+=r(99+[0,1,3,4,5][i]*32,100,11,15,1,current===n?'pro-hot-fill':'pro-dark');});
 return [art,Number.isFinite(l?.applied)?num(l.applied)+'¢ applied':num(q.amount,85)+'% amount · '+num(q.speed,40)+' ms retune'];
}
function eq(q,l){
 let art=terrain;
 const defaults=[120,350,1000,3600,8000],bands=['low','body','mid','presence','high'];
 const xpos=hz=>14+291*Math.log(cap(hz,20,20000)/20)/Math.log(1000);
 if(Array.isArray(l?.response)&&l.response.length>2){
  const D=l.response.filter(v=>Array.isArray(v)&&v.every(Number.isFinite)).map(([hz,d],i)=>(i?'L':'M')+xpos(hz).toFixed(1)+' '+(58-cap(d,-24,24)*1.6).toFixed(1)).join('');
  art+=p(D,'pro-line pro-hot');
 }
 art+=p('M14 58H306','pro-line pro-dashed');
 for(const [i,b] of bands.entries()){
  const x=xpos(f(q[b+'Hz'],f(q[b+'Freq'],defaults[i]))),y=58-cap(f(q[b]),-24,24)*1.6;
  art+=c(x,y,6,q[b+'Enabled']===0?'pro-off':'pro-hot-fill')+t(x,y+3,String(i+1),'middle');
 }
 art+=t(17,121,'20 Hz')+t(160,121,'Frequency','middle')+t(306,121,'20 kHz','end');
 return [art,'Band settings · existing EQ graph shows response'];
}
function delay(q){
 const ms=f(q.time,375),tapSpace=40+Math.min(33,ms/30),feedback=cap(f(q.feedback,22)/100,0,.95),mix=cap(f(q.mix,f(q.wetLevel,25))/100,0,1);
 let art=p('M0 114l62-2 36-17 40 13 32-20 26 16 46 1 20-83 17 8 10-20 31 3v119H0z','pro-terrain')+man(24,98)+arc(42,72);
 for(let n=0;n<4;n++){
  const x=66+n*tapSpace;if(x>=280)break;
  art+=p('M'+x+' 68q45 '+(n%2?29:-31)+' '+(279-x)+' 0','pro-line pro-dashed')+'<g opacity="'+(n===0?1:Math.pow(feedback,n)*mix+.12)+'">'+c(x,68,n===0?6:5,'pro-hot-fill')+'</g>';
 }
 return [art+t(273,116,'Canyon','middle'),num(ms)+' ms · '+num(feedback*100)+'% feedback'];
}
function reverb(q){
 const decay=cap(f(q.decay,2.4),.2,18),wet=cap(f(q.mix,28)/100,0,1);
 let art=p('M21 22 256 12 302 36v81l-49-17-232 11z','pro-terrain')+p('M21 22v89m235-99v88m0 0 46 17m-46-17-235 11','pro-line pro-soft')+man(125,92,1.35)+arc(151,60,3);
 for(let i=0;i<5;i++){
  const x=169+i*21,y=63+(i%2?-17:12);
  art+='<g opacity="'+(wet*Math.pow(1-1/(2+decay),i)*.86+.12)+'">'+c(x,y,18+i*3,'pro-mist')+'</g>';
 }
 art+=p('M147 62l94-27 46 29-55 34-76-29','pro-line pro-dashed');
 return [art,num(q.predelay,12)+' ms pre-delay · '+num(decay)+' s decay'];
}
function comp(q,l){
 const amount=Number.isFinite(l?.reductionDb)?cap(Math.abs(l.reductionDb),0,30):0;
 const drive=cap(amount/24,0,1),top=31+25*drive,bottom=99-24*drive,center=65;
 const state=l?.phase??'Open';
 const wave=(samples,x1,x2,cls)=>{
  if(!samples?.length)return '';
  return p(samples.map((v,i)=>(i?'L':'M')+(x1+(x2-x1)*i/(samples.length-1)).toFixed(1)+' '+(center-cap(v,-1,1)*49).toFixed(1)).join(''),cls);
 };
 const waves=l?.compressionWaves??[];
 const chassis=r(105,11,110,108,5,'squeeze-housing')+r(112,18,7,93,2,'squeeze-rail')+r(201,18,7,93,2,'squeeze-rail');
 const channel=p('M8 65h304','squeeze-baseline')+wave(waves[0],9,104,'squeeze-before')+wave(waves[1],216,311,'squeeze-after');
 const throat=wave(waves[1],122,198,'squeeze-after');
 const piston=r(151,12,18,Math.max(1,top-12),2,'squeeze-rail');
 const plates='<g data-squeeze-plates="" data-gr="'+amount.toFixed(2)+'" data-phase="'+state+'">'+r(120,top,80,8,2,'squeeze-plate')+r(120,bottom,80,8,2,'squeeze-plate')+'</g>';
 return [chassis+channel+throat+piston+plates+t(52,103,'Input','middle')+t(265,103,'Before makeup','middle')+t(160,128,state+' · '+(amount>.05?'−'+amount.toFixed(1):'0.0')+' dB','middle'),state+' · Attack '+num(q.attack,10)+' ms · Release '+num(q.release,180)+' ms'];
}
function limiter(q,l){
 const ceil=cap(f(q.ceiling,-1),-24,0),y=35+(-ceil)*1.2;
 let art=p('M22 95h220l32-12v16l-31 11H22z','pro-terrain')+r(18,y,232,9,2,'pro-metal')+p('M22 '+(y+10)+'H248','pro-line pro-hot')+t(28,y-7,'Ceiling');
 const amount=Number.isFinite(l?.reductionDb)?cap(Math.abs(l.reductionDb)/24,0,1):0;
 art+=c(277,65,25,'pro-dark')+p('M259 68q18-27 36 0','pro-line pro-soft');
 if(Number.isFinite(l?.reductionDb))art+=p('M277 70l'+Math.round((amount-.5)*32)+' -14','pro-line pro-hot');
 return [art,db(ceil)+' ceiling · '+num(q.release,80)+' ms release'];
}
function gate(q,l){
 const threshold=f(q.threshold,-45),open=typeof l?.gateOpen==='boolean'?l.gateOpen:null;
 let art=p('M101 23h124v85H101z','pro-terrain')+r(129,32,61,76,2,'pro-dark')+p(open?'M130 33l38 12v64l-38-3z':'M130 33h57v74h-57z','pro-metal')+c(open?159:178,79,2.4,'pro-dot');
 art+=man(240,97)+arc(56,77)+p('M14 94l65-7 28 3m-94 12 72-5 21 2','pro-line pro-dashed')+t(20,116,'Noise floor')+t(227,116,'Voice');
 return [art,db(threshold)+' threshold'+(open===null?'':open?' · Open':' · Closed')];
}
function sat(q){
 const drive=cap(f(q.drive),0,30);
 let art=c(51,66,31,'pro-dark')+c(270,66,31,'pro-dark')+r(137,28,47,76,19,'pro-metal')+r(142,34,37,60,17,'pro-mist');
 for(const x of [51,270]){art+=c(x,66,20,'pro-terrain')+c(x,66,6,'pro-hot-fill');}
 art+=p('M54 93q35 32 81-10h50q63 31 88 8','pro-line pro-soft')+p('M153 48v32m8-38v40m8-33v30','pro-line pro-hot');
 return [art,db(drive)+' drive'];
}
function wide(q,l){
 const width=cap(f(q.width,100),0,200),d=width*.49;
 let art=p('M72 27h176l57 85H15z','pro-terrain')+p('M159 29v78M49 66h222','pro-line pro-dashed')+r(78,10,164,18,3,'pro-dark');
 for(const x of [160-d,160+d]){
  art+=p('M160 18 '+(x-33)+' 103h66z','pro-mist')+man(x,96,.75);
 }
 art+=man(160,84,.9)+t(16,121,'L')+t(303,121,'R','end');
 return [art,num(width)+'% width'+(Number.isFinite(l?.correlation)?' · '+l.correlation.toFixed(2)+' correlation':'')];
}
function deess(q,l){
 const hz=cap(f(q.frequency,f(q.freq,6500)),2000,16000),x=184+(hz-2000)/14000*31;
 let art=man(45,93,1.7)+arc(78,60)+p('M'+x+' 27l29 11v33q-6 23-29 33-20-9-26-33V38z','pro-terrain')+t(x,70,'S','middle');
 art+=p('M88 91l12-20 6 13 11-36 6 21 10-43 8 20m90 34h72','pro-line pro-dashed');
 return [art,num(hz/1000)+' kHz focus'+(Number.isFinite(l?.reductionDb)?' · '+db(Math.abs(l.reductionDb))+' GR':'')];
}
const renderers={tune,eq,delay,reverb,comp,limiter,gate,sat,wide,deess};
export function mountProScene(E,host,sceneKey,readParams,options={}){
 const key=ALIAS[sceneKey]??sceneKey;
 if(!Object.hasOwn(renderers,key)||!host||typeof readParams!=='function')return null;
 const section=E('section','mix-pro-scene'+(options.muse?' muse-v5-real':'')),visual=E('div','mix-pro-scene-image'),caption=E('div','mix-pro-scene-caption');
 const uid=++museSerial,pitchHistory=[],sibilanceHistory=[];let sibilanceId=0;
 const title=E('strong'),detail=E('span');title.textContent=TITLE[key][0];caption.append(title,detail);section.append(visual,caption);host.append(section);
 const signal=E('div','mix-pro-signal'),status=E('span','mix-pro-signal-status');
 const cue=E('div','muse-v5-cue'),lamp=E('span','muse-v5-cue-lamp'),cueText=E('span','muse-v5-cue-text');
 if(options.muse){cue.append(lamp,cueText);signal.append(cue);}
 function paintCue(q,live,enabled){
  if(!options.muse)return;
  const {state,name,message}=proInsertInsight(key,q,live,enabled);
  cue.dataset.state=state;
  if(lamp.textContent!==name)lamp.textContent=name;
  if(cueText.textContent!==message){cueText.textContent=message;cueText.title=message;}
 }

 signal.setAttribute('aria-label','Measured insert signal');
 const levels=['In','Out'].map(name=>{
  const cell=E('span','mix-pro-signal-level'),track=E('span','mix-pro-signal-track'),bar=E('i'),value=E('output');
  track.append(bar);cell.append(name,track,value);signal.append(cell);return {bar,value};
 });
 signal.append(status);section.append(signal);
 function paintSignal(enabled,live){
  const input=live?.inDb,output=live?.outDb;
  for(const [index,v] of [input,output].entries()){
   const {bar,value}=levels[index];
   bar.style.transform='scaleX('+cap((f(v,-72)+72)/72,0,1)+')';
   const label=Number.isFinite(v)&&v>-72?Math.round(v)+' dB':'—';
   if(value.textContent!==label)value.textContent=label;
  }
  const state=!enabled?'Bypassed':!live?'Play track':input>-68?'Signal in':'No signal';
  if(status.textContent!==state)status.textContent=state;
  section.dataset.signal=enabled&&input>-68?'active':'idle';
 }
 section.dataset.proScene=key;
 let prior='',pending=0,disposed=false,last=-Infinity,previousGR=null,phase='Open',phaseUntil=0;
 // Gate/Limiter packets arrive from the audio worklet even when WebKit
 // throttles animation frames. Keep visible meters tied to that clock.
 const timedMeters=key==='gate'||key==='limiter'||key==='wide';
 const scheduleTick=cb=>timedMeters?setTimeout(()=>cb(performance.now()),50):requestAnimationFrame(cb);
 const cancelTick=id=>timedMeters?clearTimeout(id):cancelAnimationFrame(id);
 let lastPitch=-Infinity;
 let doorOpenAmount=0,doorTime=performance.now();const scopeFit={};
 const reduceMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)");
 const canRead=()=>!document.hidden&&section.isConnected&&section.getClientRects().length&&!section.closest('[hidden],[inert]');
 const update=()=>{
  if(disposed)return;
  let q=readParams()??{};const live=canRead()?options.readLive?.()??null:(options.releaseLive?.(),null);
  if(sceneKey==='delay'&&Number.isFinite(q.value))q={...q,time:q.value,feedback:0,mix:100};
  if(sceneKey==='comp'&&Number.isFinite(q.value))q={...q,threshold:q.value};
  if(key==='comp'){
   const now=performance.now(),gr=live?.reductionDb;
   if(!Number.isFinite(gr)||gr<.08){phase='Open';phaseUntil=0;}
   else if(previousGR!==null&&gr-previousGR>.16){phase='Attack';phaseUntil=now+100;}
   else if(previousGR!==null&&previousGR-gr>.16){phase='Release';phaseUntil=now+110;}
   else if(now>=phaseUntil)phase='Holding';
   previousGR=Number.isFinite(gr)?gr:null;
   if(live)live.phase=phase;
  }
  const [art,description]=renderers[key](q,live);
  let curves='';
  if(!options.muse&&Array.isArray(live?.waves))for(const [index,samples] of live.waves.entries()){
   if(!samples?.length)continue;
   const line=samples.map((v,i)=>(i?'L':'M')+(12+296*i/(samples.length-1)).toFixed(1)+' '+(69-cap(v,-1,1)*54).toFixed(1)).join('');
   curves+=p(line,index?'pro-live-after':'pro-live-before');
  }
  let ink=options.muse?'':svg(art+curves,TITLE[key][1]+(curves?' with measured input and output traces':''));
  if(options.muse){
   const now=performance.now();
   if(key==='tune'&&now-lastPitch>=65){
    lastPitch=now;
    if(live&&Number.isFinite(live.cents)&&Number.isFinite(live.applied))pitchHistory.push({cents:live.cents,applied:live.applied});
    else if(pitchHistory.length)pitchHistory.push(null);
    if(pitchHistory.length>67)pitchHistory.shift();
   }
   if(key==='tune'&&options.enabled?.()===false)pitchHistory.length=0;
   if(key==='deess'){
    const sample=live?.sibilance;
    if(sample&&sample.id!==sibilanceId){
     sibilanceId=sample.id;sibilanceHistory.push(sample);if(sibilanceHistory.length>54)sibilanceHistory.shift();
    }else if(!live){sibilanceHistory.length=0;sibilanceId=0;}
   }
   if(key==='gate'){
    section.dataset.gateState=options.enabled?.()===false?'bypassed':typeof live?.gateOpen==='boolean'?(live.gateOpen?'open':'closed'):'idle';
    const target=live?.gateOpen&&options.enabled?.()!==false?1:0;
    const duration=target?(Number(q.attack)||2)+44:(Number(q.release)||120)*.55+36;
    doorOpenAmount=reduceMotion?.matches?target:doorOpenAmount+(target-doorOpenAmount)*(1-Math.exp(-(now-doorTime)/Math.min(280,duration)));
    if(Math.abs(target-doorOpenAmount)<.003)doorOpenAmount=target;
    doorTime=now;
   }
   const frame={...live,scopeFit,doorOpenAmount,pitchHistory,sibilanceHistory,bypassed:options.enabled?.()===false};
   ink=key==='tune'&&options.pitchView?.()==='Meter'?renderMusePitchMeter(frame,uid):renderMuseGlass(key,q,frame,uid,options.band?.()??3,document.documentElement.dataset.finish);
  }
  if(ink!==prior){visual.innerHTML=ink;prior=ink;}
  const enabled=options.enabled?.()!==false;
  section.classList.toggle('mix-pro-scene-bypassed',!enabled);
  paintSignal(enabled,live);paintCue(q,live,enabled);
  const text=enabled?description:'Bypassed';
  if(detail.textContent!==text)detail.textContent=text;
 };
 update();
 const onVisibility=()=>{if(document.hidden)options.releaseLive?.();};
 // Parameters update through update() from the existing rack refresh. Live
 // instrumentation is optional; do not schedule a frame loop for static art.
 if(typeof options.readLive==='function'){
  document.addEventListener('visibilitychange',onVisibility);
  const tick=now=>{
   if(disposed||!section.isConnected){options.releaseLive?.();document.removeEventListener('visibilitychange',onVisibility);pending=0;return;}
   if(now-last>(key==='gate'&&options.muse?32:(options.interval??96))){last=now;if(canRead())update();else options.releaseLive?.();}
   pending=scheduleTick(tick);
  };
  pending=scheduleTick(tick);
 }
 return {element:section,visual,signal,caption,update,dispose(){options.releaseLive?.();document.removeEventListener('visibilitychange',onVisibility);disposed=true;if(pending)cancelTick(pending);section.remove();}};
}

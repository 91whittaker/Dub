import {FACTORY_PRESETS as PRESETS,PRESET_TIPS} from './dub-factory-presets.js?v=1';
import {scanDubKey} from './dub-key-source.js?v=jan1-tune-feature-r1';
import {mountProScene} from './mix-stage-pro-scenes.js?v=jan1-tune-feature-r1';
import {createProSignalReader,compressorLookaheadSamples} from './pro-insert-signal.js?v=jan1-width-measured-r1';
import {PRO_TUNE_HARD,PRO_TUNE_SNAP,proInsert,insertTitle} from './mix-stage-pro-catalog.js?v=jan1-tune-feature-r1';
import {overlapBands,EQ_COMPARE_FLOOR} from './eq-overlap.js';
import {PITCH_ROOTS,PITCH_SCALES,PITCH_LIMITS,allowedNote} from './pitch-build417.js?v=jan1-tune-feature-r1';
import {effectHistory,cutoffChartStyle,paintCutoffChartGrid,cutoffFrequencyStrokeCoverage} from './fx-history-muse.js?v=jan1-width-measured-r1';
import {parametricEqNodes,tuneParametricEq,measureEqResponse,stockFilterNode,eqBandNodes,graphicEqSections,NODE_BANDS,PRO_EQ_BANDS,PRO_EQ_SHAPES,eqShape,eqHasGain,eqHasQ,tuneParametricEqBand,delayTempoMs,DELAY_DIVISIONS,DELAY_TONE_OFF,factoryFxParams,reverbGridTiming,reverbRoomModel,REVERB_PRE_DIVISIONS,REVERB_DECAY_DIVISIONS} from './routing-build407.js?v=jan1-tune-feature-r1';
import {makeStereoImageTap,widenerScopeGain} from './stereo-image.js?v=jan1-width-measured-r1';
import {createMultibandUI} from './multiband-ui.js?v=dec30-followup-r8';
// Dub Mix Stage — premium styled FX rack (source, Dec 26 2026)
// Renders every loaded insert as studio hardware: recessed display with a
// live centerpiece per effect, knurled rotary knobs with LED collars,
// presets / bypass / reset. Writes the same insert params as routing.js;
// no audio, Orbit, or routing changes.
const riverComparisons=new WeakMap();
const dialScaleStyle=globalThis.document?.documentElement?.style;
dialScaleStyle?.setProperty('--low-pass-axis-light',cutoffChartStyle(true).axis);
dialScaleStyle?.setProperty('--low-pass-axis-dark',cutoffChartStyle(false).axis);
dialScaleStyle?.setProperty('--low-pass-axis-coverage',String(cutoffFrequencyStrokeCoverage(Math.min(2,globalThis.devicePixelRatio||1))));
function mountFxDragRing(bar){
 const svg=svgEl('svg',{viewBox:'0 0 100 100',class:'fx-drag-ring','aria-hidden':'true'});
 const path=(what,width)=>svgEl('path',{class:'fx-drag-ring-'+what,fill:'none','stroke-width':width,'vector-effect':'non-scaling-stroke'});
 const aura=path('aura',5.6),base=path('base',2.8),halo=path('halo',5.8),white=path('white',3);
 const wisps=[.5,.34,.21,.1].map((opacity,i)=>{
  const v=path('trail',4.4-i*.55);v.setAttribute('stroke-opacity',String(opacity));return v;
 });
 svg.append(aura,base,...wisps,halo,white);bar.append(svg);
 const point=a=>[50+47*Math.sin(a*Math.PI/180),50-47*Math.cos(a*Math.PI/180)].map(n=>n.toFixed(3)).join(' ');
 const arc=(a,b)=>b-a>.001?'M '+point(a)+' A 47 47 0 '+(b-a>180?1:0)+' 1 '+point(b):'';
 const quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 let end,behind,frame=0,lastFrame=0;
 const paintTrail=()=>{
  const delta=behind-end;
  for(const [i,wisp] of wisps.entries()){
   const a=end+delta*i/wisps.length,b=end+delta*(i+1)/wisps.length;
   wisp.setAttribute('d',arc(Math.min(a,b),Math.max(a,b)));
  }
 };
 const animate=now=>{
  frame=0;
  if(!bar.isConnected||quiet?.matches)return;
  behind=end+(behind-end)*Math.exp(-Math.min(50,now-lastFrame)/74);lastFrame=now;
  if(Math.abs(behind-end)<.35)behind=end;
  paintTrail();
  if(behind!==end)frame=requestAnimationFrame(animate);
 };
 return proportion=>{
  const next=225+270*Math.max(0,Math.min(1,proportion));
  if(next===end)return;
  const active=bar.parentElement?.dataset.fxDragging==='true'&&!quiet?.matches;
  if(!active||end===undefined){behind=next;if(frame)cancelAnimationFrame(frame);frame=0;}
  else {
   // Restart the tail on the other side immediately when direction reverses.
   if(!Number.isFinite(behind)||(next-end)*(end-behind)<0)behind=end;
   behind=Math.min(next+65,Math.max(next-65,behind));
  }
  end=next;
  const progress=arc(225,end);aura.setAttribute('d',progress);base.setAttribute('d',progress);
  halo.setAttribute('d',arc(Math.max(225,end-24),end));
  white.setAttribute('d',arc(Math.max(225,end-11),end));
  paintTrail();
  if(active&&behind!==end&&!frame){lastFrame=performance.now();frame=requestAnimationFrame(animate);}
 };
}
function bindFxReset(control,reset){
 const modified=e=>(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey;
 const consume=e=>{e.preventDefault();e.stopImmediatePropagation();};
 let touch=null,lastTap=null;
 control.title='Double-click, Control-click or Command-click to reset. Keyboard: 0.';
 control.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  if(modified(e)){consume(e);lastTap=null;reset();return;}
  if(e.pointerType==='touch')touch={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
 },true);
 control.addEventListener('pointermove',e=>{
  if(touch?.id===e.pointerId&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>8){touch.moved=true;lastTap=null;}
 },true);
 control.addEventListener('pointerup',e=>{
  if(touch?.id!==e.pointerId)return;
  const t=touch;touch=null;
  if(t.moved||Math.hypot(e.clientX-t.x,e.clientY-t.y)>8){lastTap=null;return;}
  const now=performance.now();
  if(lastTap&&now-lastTap.time<360&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<16){
   lastTap=null;reset();
  }else lastTap={time:now,x:e.clientX,y:e.clientY};
 },true);
 control.addEventListener('pointercancel',()=>{touch=null;lastTap=null;},true);
 control.addEventListener('contextmenu',e=>{if(modified(e)){consume(e);reset();}},true);
 control.addEventListener('click',e=>{if(modified(e)){consume(e);reset();}},true);
 control.addEventListener('dblclick',e=>{consume(e);lastTap=null;reset();},true);
 control.addEventListener('keydown',e=>{if(e.key==='0'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){consume(e);reset();}},true);
}
function tuneKeyPicker(E,getSources,apply,autoTuneKey,followSong,isFollowing){
 const picker=E('select','tune-key-find'),feedback=E('output','tune-key-feedback');
 picker.setAttribute('aria-label','Find song key by track');picker.dataset.tuneKeyFind='';
 feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
 let state=null,choices=[],sources=[],epoch=0;
 const opt=(parent,value,label,disabled=false)=>{const o=E('option');o.value=value;o.textContent=label;o.disabled=disabled;parent.append(o);return o;};
 const name=k=>PITCH_ROOTS[k.root]+' '+(k.scale===1?'major':'minor');
 let sourceSignature='';
 function render(force=false){
  const live=autoTuneKey?.(),following=isFollowing(),applied=following&&live?.result?.state==='estimate';
  const label=state?.text??(applied?live.label.replace(' detected',' · Auto'):live?.label??'Find key');
  const current=getSources(),signature=JSON.stringify([label,following,current.map(t=>t.label),choices.map(name)]);
  picker.dataset.autoKeyState=live?.result?.state??'';picker.dataset.followSongKey=String(following);
  if(!force&&sourceSignature===signature)return;sourceSignature=signature;sources=current;
  picker.replaceChildren();
  opt(picker,'',label,true);
  const trackGroup=E('optgroup');trackGroup.label='Analyze a track';
  if(!sources.length)opt(trackGroup,'none','No audio tracks to analyze',true);
  for(const [i,item] of sources.entries())opt(trackGroup,'track:'+i,item.label);
  picker.append(trackGroup);
  const actionGroup=E('optgroup');actionGroup.label='Tuning key';
  opt(actionGroup,'follow',following?'Follow Song ✓':'Follow Song');
  for(const [i,k] of choices.entries())opt(actionGroup,'use:'+i,'Use '+name(k));
  picker.append(actionGroup);picker.value='';
  picker.title=state?.text??(following?'Following the instrumental key':'Choose a track or switch to Follow Song');
  if(feedback.textContent!==(state?.text??''))feedback.textContent=state?.text??'';
 }
 picker.refreshSongKey=()=>render();
 picker.addEventListener('focus',()=>render());
 picker.addEventListener('pointerdown',()=>render());
 picker.onchange=async()=>{
  const value=picker.value;picker.value='';const request=++epoch;
  if(value==='follow'){state=null;choices=[];followSong();render(true);return;}
  if(value.startsWith('use:')){
   const k=choices[+value.slice(4)];
   if(k&&state?.item?.valid()){state={text:'Using '+name(k)};choices=[];apply({root:k.root,scale:k.scale,noteMask:0});}
   else{state={text:'Audio changed. Choose a track again.'};choices=[];}
   render(true);return;
  }
  const item=value.startsWith('track:')?sources[+value.slice(6)]:null;
  if(!item?.valid()){state={text:'Audio changed. Choose a track again.'};choices=[];render(true);return;}
  choices=[];state={text:'Listening to '+item.label+'…',item};render(true);
  try{
   const found=(item.instrumental&&autoTuneKey?.().result)||await scanDubKey(item.clips,item.vocal);
   if(!picker.isConnected||request!==epoch)return;
   if(!item.valid()){state={text:'Audio changed. Choose a track again.'};}
   else if(!found.primary){state={text:found.reason??'No reliable key found',item};}
   else{
    choices=[found.primary,...(found.state==='ambiguous'?[found.alternate]:[])];
    state={text:choices.length>1?'Compare '+choices.map(name).join(' / '):name(choices[0])+' found · choose Use',item};
   }
  }catch(error){if(!picker.isConnected||request!==epoch)return;state={text:error.message||'Key analysis failed. Try again.'};}
  render(true);
 };
 render(true);return {picker,feedback};
}
function dubPitchDisplay(E,source,q,set,enabled,compact=false){
 const show=E('section','dub-pitch-display tune-river-display');
 if(compact)show.classList.add('tune-pro-console');
 const notes=E('div','dub-pitch-notes'),piano=E('div','dub-pitch-piano'),status=E('div','dub-pitch-state');
 const actions=E('button','dub-pitch-note-mode');actions.type='button';
 const scaleMask=()=>PITCH_ROOTS.reduce((bits,_,i)=>bits|(allowedNote(60+i,q.root,q.scale)===60+i?1<<i:0),0);
 const isCustom=()=>q.noteMask>0;
 actions.onclick=()=>set({noteMask:isCustom()?0:scaleMask()});
 const boxes=['Note in','Target','Correction applied'].map((label,i)=>{
  const cell=E('div','dub-pitch-cell'),tag=E('small'),value=E('output');
  cell.dataset.noteRole=['raw','target','correction'][i];tag.textContent=label;value.textContent='—';value.setAttribute('aria-label',label);
  if(i===1&&!compact){const arrow=E('span','tune-river-arrow');arrow.textContent='→';arrow.setAttribute('aria-hidden','true');notes.append(arrow);}
  cell.append(tag,value);notes.append(cell);return {cell,tag,value};
 });
 const err=E('span','tune-river-cents');err.setAttribute('aria-label','Input pitch offset');boxes[0].value.after(err);
 const correction=E('span','tune-river-pull'),amount=E('i');correction.title='Magnitude of applied shift, capped at 100 cents';
 correction.append(amount);boxes[2].cell.append(correction);
 const trace=E('div','dub-pitch-trace'),axis=E('div','dub-pitch-axis'),legend=E('div','dub-pitch-legend');
 const axisTarget=E('span','tune-river-axis-target');axisTarget.textContent='Target';
 for(const v of ['+200¢','+100',null,'−100','−200']){
  const t=v===null?axisTarget:E('span');if(v!==null)t.textContent=v;axis.append(t);
 }
 const svg=svgEl('svg',{viewBox:'0 0 288 100',preserveAspectRatio:'none','aria-hidden':'true'});
 svg.append(svgEl('rect',{x:0,y:44,width:288,height:12,class:'tune-river-target-lane'}));
 for(const y of [1,25,50,75,99])svg.append(svgEl('line',{x1:0,x2:288,y1:y,y2:y,class:y===50?'dub-pitch-zero':'dub-pitch-gridline'}));
 for(const x of [0,36,72,108,144,180,216,252,288])svg.append(svgEl('line',{x1:x,x2:x,y1:0,y2:100,class:'dub-pitch-gridline'}));
 const input=svgEl('path',{class:'dub-pitch-input-line',fill:'none'}), glow=svgEl('path',{class:'tune-river-halo',fill:'none'}),corrected=svgEl('path',{class:'dub-pitch-output-line',fill:'none'});
 svg.append(input,glow,corrected);trace.append(axis,svg);
 for(const [k,label] of [['output','Corrected'],['input','Raw in']]){
  const line=E('span',k);line.textContent=label;legend.append(line);
 }
 trace.append(legend);
 const whites=[0,2,4,5,7,9,11],blacks={1:1,3:2,6:4,8:5,10:6};
 piano.setAttribute('role','group');piano.setAttribute('aria-label','Piano keyboard · choose scale root');
 const keys=PITCH_ROOTS.map((note,i)=>{
  const key=E('button',whites.includes(i)?'dub-white-key':'dub-black-key');key.type='button';key.textContent=note;
  key.style.setProperty('--pitch-key',String(whites.includes(i)?whites.indexOf(i):blacks[i]));
  key.onclick=()=>{if(!isCustom())set({root:i});else{const mask=q.noteMask^(1<<i);if(mask)set({noteMask:mask});}};piano.append(key);return key;
 });
 const signed=n=>(n>0?'+':n<0?'−':'')+Math.abs(n)+'¢',pitchClass=n=>n?.replace(/-?\d+$/,'').replace(/#/g,'♯');
 const points=[];let lastSig='',lastMeter=null;
 function shape(which){
  let d='',segment=false;
  for(let i=0;i<points.length;i++){
   const n=points[i]?.[which];if(!Number.isFinite(n)){segment=false;continue;}
   const x=288-(points.length-1-i)*4,y=50-Math.max(-200,Math.min(200,n))*.245;
   d+=(segment?'L':'M')+x+' '+y.toFixed(2)+' ';segment=true;
  }
  return d;
 }
 function paint(){
  if(!show.isConnected)return;
  const live=source(),reported=enabled()?live?.effect.readPitch?.():null;
  const m=reported&&Number.isFinite(reported.cents)&&Number.isFinite(reported.applied)?reported:null;
  const scaleName=PITCH_SCALES[q.scale]??PITCH_SCALES[0];
  const peak=live?.effect?.readPitchSignal?.(),db=peak>0?20*Math.log10(peak):-Infinity;
  const inputState=!enabled()?'Bypassed':!live||peak==null?'Play audio through this insert':db<-72?'No input reaching this insert':'Input present · waiting for voice';
  if(!compact&&(m||lastMeter||points.some(p=>p!==null))){
   const raw=m?-m.cents:0;
   // Actual smoothed pitch-shift ratio translated to cents by the worklet.
   // Cyan is raw + actual applied shift, never the target lane or a requested shift.
   points.push(m?{raw,after:raw+m.applied}:null);if(points.length>73)points.shift();
   input.setAttribute('d',shape('raw'));const path=shape('after');corrected.setAttribute('d',path);glow.setAttribute('d',path);
  }
  lastMeter=m;
  const sig=JSON.stringify([m,q.root,q.scale,q.noteMask,q.amount,inputState]);
  if(sig!==lastSig){
   lastSig=sig;
   const values=m?[m.inNote,m.targetNote,signed(m.applied)]:['—','—','—'];
   boxes.forEach(({value},i)=>{value.textContent=values[i]??'—';});
   err.textContent=m?signed(-m.cents):'';
   axisTarget.textContent=m?.targetNote??'Target';
   boxes[1].tag.textContent=m?'Target · in key':'Target';
   amount.style.transform='scaleX('+(m?Math.min(1,Math.abs(m.applied)/100):0)+')';
   actions.textContent=isCustom()?'Use scale':'Edit custom notes';actions.setAttribute('aria-pressed',String(isCustom()));
   for(let i=0;i<keys.length;i++){
    const note=PITCH_ROOTS[i],key=keys[i],inScale=allowedNote(i+60,q.root,q.scale,null,q.noteMask)===i+60;
    key.classList.toggle('is-in-scale',inScale);key.classList.toggle('is-input',pitchClass(m?.inNote)===note);
    key.classList.toggle('is-target',pitchClass(m?.targetNote)===note);
    const help=isCustom()?(inScale?'Disable ':'Enable ')+note+' as correction target':'Set root to '+note;
    key.title=help;key.setAttribute('aria-label',help);
    key.setAttribute('aria-pressed',String(isCustom()?inScale:q.root===i));
   }
   status.textContent=(isCustom()?'Custom targets':PITCH_ROOTS[q.root]+' · '+scaleName)+'  /  '+(m?'Tracking '+(m.confidence??0)+'%':inputState)+(enabled()&&q.amount===0?' · Amount 0% (no correction)':'');
  }
  setTimeout(()=>requestAnimationFrame(paint),50);
 }
 show.append(notes,trace,piano,status);requestAnimationFrame(paint);
 return {show,notes,trace,piano,status,actions};
}
const ACCENT=Object.fromEntries(['high','low','trim','dubpitch','gate','limiter','graphicEq','nodeEq','peq','widener','dubcomp','comp','reverb','dubdelay','delay','multiband','proSaturation','proDeEsser'].map(type=>[type,'#76b6ff']));
const fmt=(v,u)=> (Math.abs(v)>=1000?(v/1000).toFixed(2).replace(/0+$/,'').replace(/\.$/,'')+'k':(+v.toFixed(2)))+(u?' '+u:'');
function svgEl(tag,attrs={}){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);return n}
function pathFrom(pts){return pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ')}
const eqCache=new Map();
const EQ_W=600, EQ_H=196, EQ_L=42, EQ_R=584, EQ_TOP=8, EQ_BOT=170, EQ_RANGE=24;
const EQ_BAND_NAMES=['Low Shelf','Low Mid','Mid','High Mid','High Shelf'];
const EQ_BAND_COLORS=['#ffae65','#f1d36d','#68e3bc','#52ddff','#c5a7ff'];
function eqAxes(rate){
 const hi=Math.min(20000,rate*.49),span=Math.log(hi/20);
 return {hi,span,px:f=>EQ_L+(EQ_R-EQ_L)*Math.log(Math.max(20,Math.min(hi,f))/20)/span,
  py:db=>(EQ_TOP+EQ_BOT)/2-Math.max(-EQ_RANGE,Math.min(EQ_RANGE,db))*(EQ_BOT-EQ_TOP)/(2*EQ_RANGE)};
}
const bandParam=(band,suffix)=>suffix==='Hz'?(band.hz??band.key+'Hz'):suffix==='Q'?(band.q??band.key+'Q'):band.key;
function dubEqPlot(q,rate,type,stripGrid=false){
 const bands=type==='peq'?PRO_EQ_BANDS:NODE_BANDS;
 const {hi,span,px,py}=eqAxes(rate), n=193, zero=py(0);
 const svg=svgEl('svg',{viewBox:`0 0 ${EQ_W} ${EQ_H}`,preserveAspectRatio:'none',class:'fx-display-svg dub-eq-plot',role:'group','aria-label':(type==='peq'?'Dub Pro EQ':'Dub EQ')+' response and draggable bands'});
 const grid=svgEl('g',{class:'dub-eq-grid','aria-hidden':'true'});
 const line=(x1,y1,x2,y2,cls='')=>grid.append(svgEl('line',{x1,y1,x2,y2,class:cls}));
 const label=(x,y,value,anchor)=>{const el=svgEl('text',{x,y,'text-anchor':anchor});el.textContent=value;grid.append(el)};
 for(const db of [24,12,0,-12,-24]){const y=py(db);line(EQ_L,y,EQ_R,y,db===0?'dub-eq-zero':'');label(EQ_L-6,y+4,(db>0?'+':'')+db,'end');}
 // Match the cutoff chart's major/minor frequency marks. Both are
 // still projected by the actual logarithmic EQ frequency coordinate.
 if(type==='peq'&&stripGrid){
  for(const hz of [50,200,500,2000,5000].filter(h=>h<=hi)){
   const x=px(hz);line(x,EQ_TOP,x,EQ_BOT,'dub-eq-minor');
  }
  for(const hz of [20,100,1000,10000,20000].filter(h=>h<=hi)){
   const x=px(hz);line(x,EQ_TOP,x,EQ_BOT);
   label(x,189,hz>=1000?hz/1000+'k':String(hz),hz===20?'start':hz===20000?'end':'middle');
  }
 }else if(type==='peq'){
  for(let i=0;i<=10;i++){
   const hz=20*Math.exp(span*i/10),x=EQ_L+(EQ_R-EQ_L)*i/10;
   line(x,EQ_TOP,x,EQ_BOT);
   const rounded=Number((hz>=1000?hz/1000:hz).toPrecision(2));
   label(x,189,String(rounded)+(hz>=1000?'k':''),i===0?'start':i===10?'end':'middle');
  }
 }else{
 for(const hz of [20,50,100,200,500,1000,2000,5000,10000,20000].filter(h=>h<=hi)){
  const x=px(hz);line(x,EQ_TOP,x,EQ_BOT);label(x,189,hz>=1000?hz/1000+'k':String(hz),hz===20000?'end':hz===20?'start':'middle');
 }
 }
 svg.append(grid);
 const key=type+':'+rate;let model=eqCache.get(key);
 if(!model){const ctx=new OfflineAudioContext(1,1,rate);model=type==='peq'?parametricEqNodes(ctx,q):eqBandNodes(ctx,'nodeEq',q);eqCache.set(key,model);}
 const xs=Float32Array.from({length:n},(_,i)=>20*Math.exp(span*i/(n-1)));
 const total=new Float32Array(n);
 const pts=db=>Array.from(db,(v,i)=>[EQ_L+(EQ_R-EQ_L)*i/(n-1),py(v)]);
 for(const [i,b] of bands.entries()){
  const node=model[i];
  if(type==='peq')tuneParametricEqBand(node,b,rate,q);
  else{node.frequency.value=Math.min(hi,q[bandParam(b,'Hz')]);node.gain.value=q[b.key];if(b.type==='peaking')node.Q.value=q[bandParam(b,'Q')];}
  const db=measureEqResponse([node],xs);db.forEach((v,j)=>{total[j]+=v;});
  if(type==='peq'?(q[b.key+'Enabled']===0||eqHasGain(eqShape(b,q))&&!q[b.key]):!q[b.key])continue;
  const d=pathFrom(pts(db)),color=EQ_BAND_COLORS[i];
  svg.append(svgEl('path',{d:`${d} L${EQ_R} ${zero} L${EQ_L} ${zero} Z`,fill:color,class:'dub-eq-fill'}),
   svgEl('path',{d,stroke:color,fill:'none',class:'dub-eq-band-curve'}));
 }
 svg.append(svgEl('path',{d:pathFrom(pts(total)),class:'dub-eq-response',fill:'none'}));
 for(const [i,b] of bands.entries()){
  const x=px(q[bandParam(b,'Hz')]),y=py(type==='peq'&&!eqHasGain(eqShape(b,q))?0:q[b.key]),color=EQ_BAND_COLORS[i];
  const hit=svgEl('g',{'data-eq-node':b.key,class:'fx-eq-node'+(q[b.key+'Enabled']===0?' dub-eq-band-muted':''),'aria-hidden':'true',transform:'translate('+x+' '+y+')'});
  const ball=svgEl('g',{class:'dub-eq-ball'});
  ball.append(svgEl('circle',{r:17,class:'fx-eq-hit'}),
   svgEl('circle',{r:12,class:'dub-eq-node-rim'}),
   svgEl('circle',{r:9.7,fill:color,class:'dub-eq-dot'}),
   svgEl('path',{d:'M -6 -4 A 7 7 0 0 1 5 -6',class:'dub-eq-node-glint'}));
  const num=svgEl('text',{x:0,y:3.8,'text-anchor':'middle'});num.textContent=i+1;ball.append(num);hit.append(ball);svg.append(hit);
 }
 return svg;
}
function shapeDubEqHandles(plot){
 const w=plot?.clientWidth,h=plot?.clientHeight;
 if(!w||!h)return;
 const size=Math.max(.84,Math.min(1.06,w/360));
 const transform='scale('+(EQ_W/w*size).toFixed(3)+' '+(EQ_H/h*size).toFixed(3)+')';
 for(const handle of plot.querySelectorAll('.dub-eq-ball'))handle.setAttribute('transform',transform);
 // Keep text the same actual size as the cutoff graph (9 px), independent
 // of the channel strip's nonuniform SVG scaling. Its anchor stays fixed.
 if(plot.closest('#viewerStripEffects [data-fx=peq]')){
  for(const label of plot.querySelectorAll('.dub-eq-grid text')){
   const x=+label.getAttribute('x'),y=+label.getAttribute('y');
   label.setAttribute('transform',`translate(${x} ${y}) scale(${EQ_W/w} ${EQ_H/h}) translate(${-x} ${-y})`);
  }
 }
}
window.addEventListener('resize',()=>{for(const plot of document.querySelectorAll('.dub-eq-plot'))shapeDubEqHandles(plot);},{passive:true});
function mountedEq(rate,q){
 let v=eqCache.get(rate);
 if(!v){const ctx=new OfflineAudioContext(1,1,rate);v=parametricEqNodes(ctx,q);eqCache.set(rate,v)}
 else tuneParametricEq(v,rate,q);
 return v;
}
// EQ measures the actual filters. Other plots describe settings, not live signal.
const compressorCurvePoints=new WeakMap();
function centerpiece(type,q,bpm,rate,stripGrid=false){
 if(type==='nodeEq'||type==='peq')return dubEqPlot(q,rate,type,stripGrid);
 const W=260,H=86,svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,class:'fx-display-svg',role:'img','aria-label':type+' display'});
 const grid=svgEl('g',{class:'fx-grid'});
 for(let i=1;i<6;i++)grid.append(svgEl('line',{x1:W*i/6,y1:6,x2:W*i/6,y2:H-6}));
 for(let i=1;i<4;i++)grid.append(svgEl('line',{x1:6,y1:H*i/4,x2:W-6,y2:H*i/4}));
 svg.append(grid);
 const line=(pts,cls='fx-curve')=>svg.append(svgEl('path',{d:pathFrom(pts),class:cls,fill:'none'}));
 const dot=(x,y,r=4)=>svg.append(svgEl('circle',{cx:x,cy:y,r,class:'fx-node'}));
 if(type==='graphicEq'){
  const min=20,max=Math.min(20000,rate*.49),oct=Math.log(max/min);
  const key=type+':'+rate;let model=eqCache.get(key);
  if(!model){model={ctx:new OfflineAudioContext(1,1,rate),nodes:null};model.nodes=eqBandNodes(model.ctx,type,q);eqCache.set(key,model)}
  const sections=graphicEqSections(q,rate);
  model.nodes.forEach((n,i)=>{n.gain.value=sections.gains[i];n.Q.value=sections.quality[i];});
  const freqs=Float32Array.from({length:129},(_,i)=>min*Math.exp(oct*i/128));
  const db=measureEqResponse(model.nodes,freqs);
  const limit=Math.max(18,Math.ceil(Math.max(...db.map(Math.abs))/6)*6), gy=g=>43-g*29/limit;
  line([[24,43],[252,43]],'fx-zero');line(Array.from(db,(g,i)=>[24+228*i/128,gy(g)]));
  const label=(x,y,t,anchor='start')=>{const e=svgEl('text',{x,y,fill:'currentColor','font-size':8,'text-anchor':anchor});e.textContent=t;svg.append(e);};
  for(const d of [limit,0,-limit])label(2,gy(d)+2,(d>0?'+':'')+d);
  for(const hz of [63,250,1000,4000,16000])if(hz<=max)label(24+228*Math.log(hz/min)/oct,81,hz>=1000?(hz/1000)+'k':hz,'middle');
  label(1,72,'dB');label(24,81,'Hz');
  svg.setAttribute('aria-label','Combined Graphic EQ frequency response: frequency in hertz and gain in decibels');
 }else if(type==='high'||type==='low'){
  const low=20,high=Math.min(20000,rate*.49),oct=Math.log(high/low),key=type+':'+rate;
  let n=eqCache.get(key);
  if(!n){n=stockFilterNode(new OfflineAudioContext(1,1,rate),type==='high'?'highpass':'lowpass',q.value);eqCache.set(key,n)}
  n.frequency.value=Math.min(q.value,high);
  const f=Float32Array.from({length:97},(_,i)=>low*Math.exp(oct*i/96));
  const db=measureEqResponse([n],f),py=g=>H-8-(Math.max(-60,Math.min(3,g))+60)*(H-16)/63;
  line([[8,py(0)],[W-8,py(0)]],'fx-zero');
  line(Array.from(db,(x,i)=>[8+(W-16)*i/96,py(x)]));
  dot(8+(W-16)*Math.log(Math.min(high,Math.max(low,q.value))/low)/oct,py(-3));
 }else if(type==='dubcomp'){
  svg.setAttribute('aria-label','Compressor knee curve, with a marker on the curve at the live input level');
  const min=-60,k=q.knee??18,sc=x=>8+(W-16)*(x-min)/60,sy=x=>H-8-(Math.max(min,Math.min(0,x))-min)/60*(H-16);
  const t=q.threshold,lo=sc(Math.max(min,t-k/2)),hi=sc(Math.min(0,t+k/2));
  if(k>0)svg.append(svgEl('rect',{x:lo,y:7,width:Math.max(0,hi-lo),height:H-14,class:'fx-knee-band'}));
  const pts=[];for(let i=0;i<=72;i++){const x=min+60*i/72,over=x-t,scaled=1/q.ratio-1;
   const y=x+(over>=k/2?scaled*over:k&&over>-k/2?scaled*(over+k/2)**2/(2*k):0)+q.makeup;
   pts.push([sc(x),sy(y)]);}
  line([[8,H-8],[W-8,8]],'fx-zero');if(t<0)line([[sc(t),8],[sc(t),H-8]],'fx-threshold-guide');line(pts);compressorCurvePoints.set(svg,pts.map(([x,y])=>[+x.toFixed(1),+y.toFixed(1)]));
  svg.append(svgEl('line',{x1:sc(t),x2:sc(t),y1:8,y2:H-8,class:'fx-threshold-grab','data-threshold-grab':''}));
  svg.append(svgEl('circle',{cx:8,cy:H-8,r:3.5,class:'fx-measured-point','data-measured-point':'',visibility:'hidden'}));
 }else if(type==='reverb'){
  const pts=[];for(let i=0;i<=64;i++){const t=i/64*8,amp=Math.exp(-6.91*t/Math.max(q.decay,.1));
   pts.push([10+(W-20)*i/64,H-10-amp*(H-22)*(q.mix/100+.25)]);}
  line(pts);line(pts.map(p=>[p[0],H-10-(H-10-p[1])*.55]),'fx-curve fx-echo');
  dot(10+(W-20)*Math.min(q.decay,8)/8,H-12);
 }else if(type==='dubdelay'){
  const beatMs=60000/Math.max(bpm||120,1),fb=q.feedback/100,ms=delayTempoMs(q,bpm),windowMs=Math.max(2000,ms);
  for(let k=0;k<16&&(k+1)*ms<=windowMs;k++){const x=14+(W-28)*(k+1)*ms/windowMs,amp=(q.wetLevel/Math.max(100,q.wetLevel))*(fb**k);
   if(amp<.006)break;svg.append(svgEl('line',{x1:x,y1:H-10,x2:x,y2:H-10-amp*(H-24),class:'fx-tap'}));dot(x,H-10-amp*(H-24),3);}
  const note=delayTempoMs(q,bpm)/beatMs,lab=Math.abs(note-.75)<.06?'dotted 8th':Math.abs(note-.5)<.06?'8th':Math.abs(note-1)<.06?'quarter':'';
  svg.dataset.note=lab;
 }else{
  line([[8,H/2],[W-8,H/2]]);
 }
 return svg;
}
function readout(type,q,bpm){
 if(type==='high'||type==='low')return 'CUTOFF '+fmt(q.value,'Hz')+' · 12 dB/oct';
 if(type==='peq')return `LOW ${fmt(q.low,'dB')} · MID ${fmt(q.mid,'dB')} @ ${fmt(q.midFreq,'Hz')} Q${q.midQ} · HIGH ${fmt(q.high,'dB')}`;
 if(type==='graphicEq')return '9 FIXED BANDS · ±15 dB';
 if(type==='nodeEq')return 'DRAG TO SHAPE · FREQUENCY ↔  GAIN ↕';
 if(type==='widener')return `WIDTH ${q.width}% · ${q.width===0?'MONO':q.width===100?'UNITY':'STEREO'}`;
 if(type==='dubcomp')return `TRANSFER GUIDE · THR ${q.threshold} dBFS · KNEE ${q.knee??18} dB · ${q.ratio}:1`;
 if(type==='reverb')return `MIX ${q.mix}% · TAIL ${q.decay}s · PRE ${q.predelay} ms`;
 if(type==='dubdelay')return `${+delayTempoMs(q,bpm).toFixed(2)} ms · ${q.division?'GRID '+(DELAY_DIVISIONS[q.division]?.[0]??''):'FREE'} · FB ${q.feedback}%`;
 return '';
}
const scopes=new Set(),histories=new WeakMap(),buffer=new Float32Array(4096);
const waveL=new Float32Array(4096),waveR=new Float32Array(4096),inL=new Float32Array(4096),inR=new Float32Array(4096);
let scopeFrame=0,lastScopeTick=0;
function stereoTap(audio,node,size=1024,speakerStereo=false){
 const up=speakerStereo?audio.createGain():null;if(up){up.channelCount=2;up.channelCountMode='explicit';up.channelInterpretation='speakers';}
 const split=audio.createChannelSplitter(2),meters=[0,1].map(i=>{const a=audio.createAnalyser();a.fftSize=size;split.connect(a,i);return a});
 node.connect(up??split);up?.connect(split);
 return {meters,remove(){try{node.disconnect(up??split)}catch{}up?.disconnect();split.disconnect();for(const m of meters)m.disconnect()}};
}
function peakDb(meters,floor=-72){
 let peak=0;for(const m of meters){m.getFloatTimeDomainData(buffer);for(const x of buffer)peak=Math.max(peak,Math.abs(x))}
 return Math.max(floor,20*Math.log10(Math.max(peak,1e-8)));
}
// Signed min/max per time bin from aligned stereo input and pre-makeup output.
// Measure reduction from the same samples as the waveform so changing a
// threshold or ratio later cannot recolor previously measured audio.
function measuredCompressorBinReduction(inputEnergy,outputEnergy,hasPreMakeup){
 if(!hasPreMakeup||!Number.isFinite(inputEnergy)||!Number.isFinite(outputEnergy)||inputEnergy<=1e-12)return null;
 return Math.max(0,10*Math.log10(inputEnergy/Math.max(1e-20,outputEnergy)));
}
const compressorBinReduced=row=>Number.isFinite(row[5])&&row[5]>.05;
function captureCompressorWave(state,audio,now){
 const sr=audio.sampleRate,end=audio.currentTime,prior=state.waveClock;
 state.waveClock=end;
 if(prior!==null&&end<=prior)return state.levels?.[0]??-72;
 const lag=state.compressed?compressorLookaheadSamples(sr):0,scale=state.effect?.readPreMakeupScale?.()??1;
 const n=Math.min(waveL.length-lag,prior===null?1024:Math.max(1,Math.round((end-prior)*sr)));
 const measured=state.compressed??state.output;
 measured.meters[0].getFloatTimeDomainData(waveL);measured.meters[1].getFloatTimeDomainData(waveR);
 state.input.meters[0].getFloatTimeDomainData(inL);state.input.meters[1].getFloatTimeDomainData(inR);
 const start=waveL.length-n,bins=Math.min(12,Math.max(1,Math.ceil(n/192)));
 let peak=0;
 for(let k=0;k<bins;k++){
  const a=start+Math.floor(k*n/bins),b=start+Math.floor((k+1)*n/bins);
  let loL=Infinity,hiL=-Infinity,loR=Infinity,hiR=-Infinity,loIn=Infinity,hiIn=-Infinity,inputEnergy=0,outputEnergy=0;
  for(let j=a;j<b;j++){
   const l=waveL[j]*scale,r=waveR[j]*scale,il=inL[j-lag],ir=inR[j-lag];
   loL=Math.min(loL,l);hiL=Math.max(hiL,l);loR=Math.min(loR,r);hiR=Math.max(hiR,r);
   loIn=Math.min(loIn,il,ir);hiIn=Math.max(hiIn,il,ir);
   inputEnergy+=il*il+ir*ir;outputEnergy+=l*l+r*r;
  }
  peak=Math.max(peak,Math.abs(loL),Math.abs(hiL),Math.abs(loR),Math.abs(hiR));
  const reduction=measuredCompressorBinReduction(inputEnergy,outputEnergy,!!state.compressed);
  state.wave.push([now-(waveL.length-b)*1000/sr,Math.min(loL,loR),Math.max(hiL,hiR),loIn,hiIn,reduction]);
 }
 while(state.wave.length>1400||state.wave[0]?.[0]<now-4200)state.wave.shift();
 return Math.max(-72,20*Math.log10(Math.max(peak,1e-8)));
}
function paintCompressorWave(view,now){
 const {wave,state,q,threshold,f}=view,w=wave.clientWidth,lanes=1;
 const db=Math.max(-72,Math.min(0,q.threshold)),thresholdAmp=10**(db/20);
 const label=db+' dBFS';
 const mode='compressor-measured-reduction';
 if(wave.dataset.mode!==mode){wave.dataset.lanes='1';wave.dataset.mode=mode;wave.setAttribute('aria-label','Original input behind measured pre-makeup stereo peaks. Gray marks time bins with measured gain reduction; the threshold guide is separate.');}
 if(threshold.textContent!==label)threshold.textContent=label;
 if(!w)return;
 const dpr=Math.min(2,devicePixelRatio||1),W=Math.floor(w*dpr),H=Math.floor(wave.clientHeight*dpr);
 if(wave.width!==W||wave.height!==H){wave.width=W;wave.height=H}
 const c=wave.getContext('2d'),left=(lanes===1?29:19)*dpr,right=W-6*dpr,waveTop=4*dpr,h=Math.max(1,(H-waveTop-13*dpr)/lanes),ux=t=>right-(now-t)*(right-left)/4000;
 c.clearRect(0,0,W,H);c.lineWidth=dpr;c.font=(9*dpr)+'px system-ui';
 const css=getComputedStyle(wave),pearl=document.documentElement.dataset.finish==='pearl',style=cutoffChartStyle(pearl);
 const grid=style.major,normal=style.after,outside=pearl?'#75808a':'#a6b0b8',mark=style.guide;
 wave.dataset.thresholdDb=String(db);
 const rows=state.wave.filter(row=>row[0]>=now-4000&&row[0]<=now);
 let peak=0;
 for(const row of rows)for(let i=1;i<=2;i++)peak=Math.max(peak,Math.abs(row[i]));
 // Unity always sits at the same height; above-unity float samples use
 // permanent logarithmic headroom rather than causing vertical zoom.
 const levelY=value=>{const a=Math.abs(value);return Math.sign(value)*(a<=1?a*.78:.78+.22*(1-Math.exp(-Math.log(a)/Math.log(12))));};
 wave.dataset.displaySpan='fixed';
 const pixelRate=(right-left)/4000,tileMs=250;
 const nextKey=[W,H,mode].join(':');
 if(view.waveTilesKey!==nextKey){view.waveTiles=new Map();view.waveTilesKey=nextKey;}
 const tiles=view.waveTiles ??=new Map(), groups=new Map();
 for(const row of rows){
  const id=Math.floor(row[0]/tileMs);let g=groups.get(id);
  if(!g){g=[];groups.set(id,g);}g.push(row);
 }
 for(const id of tiles.keys())if(!groups.has(id))tiles.delete(id);
 let positive=0,negative=0,reused=0;
 const lanesY=Array.from({length:lanes},(_,lane)=>{
  const mid=waveTop+h*(lane+.5);return {mid,ym:a=>mid-levelY(a)*(h/2-5*dpr),a:1+2*lane};
 });
 for(const [lane,{mid,ym}] of lanesY.entries()){
  c.fillStyle=css.color;c.fillText('After',4*dpr,mid+3*dpr);
  c.beginPath();c.moveTo(left,mid);c.lineTo(right,mid);c.strokeStyle=grid;c.stroke();
  {
   c.beginPath();for(const t of [1,-1]){c.moveTo(left,ym(t));c.lineTo(right,ym(t))}
   c.strokeStyle=grid;c.stroke();
   if(lane===0){c.fillStyle=css.color;c.fillText('±0 dBFS',right-39*dpr,waveTop+10*dpr)}
  }
 }
 c.save();c.beginPath();c.rect(left,0,right-left,H-11*dpr);c.clip();
 for(const [id,bins] of groups){
  let tile=tiles.get(id);
  if(tile&&tile.first===bins[0]&&tile.last===bins.at(-1)&&tile.length===bins.length)reused++;
  else{
   const body=new Path2D(),reduced=new Path2D(),ghost=new Path2D();
   for(const row of bins){
    const x=(row[0]-id*tileMs)*pixelRate;
    const path=compressorBinReduced(row)?reduced:body;
    for(const {ym,a} of lanesY){path.moveTo(x,ym(row[a]));path.lineTo(x,ym(row[a+1]));ghost.moveTo(x,ym(row[3]));ghost.lineTo(x,ym(row[4]));}
   }
   tile={body,reduced,ghost,first:bins[0],last:bins.at(-1),length:bins.length};tiles.set(id,tile);
  }
 }
 // The cached signed waveform is identical to the measured peaks. Split by
 // measured reduction at each historical time bin, not by the current threshold.
 c.save();c.strokeStyle=style.before+'99';c.lineWidth=2*dpr;
 for(const id of groups.keys()){c.save();c.translate(ux(id*tileMs),0);c.stroke(tiles.get(id).ghost);c.restore();}c.restore();
 wave.dataset.beforePeak=String(rows.reduce((p,r)=>Math.max(p,Math.abs(r[3]),Math.abs(r[4])),0));
 const ym=lanesY[0].ym,upper=ym(thresholdAmp),lower=ym(-thresholdAmp),upUnity=ym(1),downUnity=ym(-1);
 function paintBand(color,top,bottom,paths){
  if(bottom<=top)return;
  c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();c.strokeStyle=color;
  for(const id of groups.keys()){
   c.save();c.translate(ux(id*tileMs),0);
   for(const path of paths)c.stroke(tiles.get(id)[path]);
   c.restore();
  }
  c.restore();
 }
 let compressedBins=0,unknownBins=0;
 for(const row of rows){
  if(!Number.isFinite(row[5]))unknownBins++;
  if(compressorBinReduced(row)){compressedBins++;if(row[2]>0)positive++;if(row[1]<0)negative++;}
 }
 paintBand(normal,upUnity,downUnity,['body']);
 paintBand(outside,upUnity,downUnity,['reduced']);
 // Preserve the existing over-full-scale warning in either measured state.
 paintBand('#ff4f62',0,upUnity,['body','reduced']);paintBand('#ff4f62',downUnity,H,['body','reduced']);
 wave.dataset.compressedBins=String(compressedBins);
 wave.dataset.unknownReductionBins=String(unknownBins);
 wave.dataset.uncompressedBins=String(rows.length-compressedBins-unknownBins);
 wave.dataset.upperFullScale=String(upUnity);wave.dataset.lowerFullScale=String(downUnity);
 wave.dataset.overFullScale=String(rows.filter(row=>row[1]<-1||row[2]>1).length);
 wave.dataset.upperGuide=String(upper);wave.dataset.lowerGuide=String(lower);wave.dataset.reductionShade=outside;
 c.restore();
 for(const {ym} of lanesY){
  c.setLineDash([4*dpr,3*dpr]);c.beginPath();
  for(const t of db<0?[thresholdAmp,-thresholdAmp]:[]){c.moveTo(left,ym(t));c.lineTo(right,ym(t))}
  c.strokeStyle=mark;c.stroke();c.setLineDash([]);
 }
 c.fillStyle=css.color;c.fillText('−4 s',left,H-3*dpr);c.fillText('Now',right-19*dpr,H-3*dpr);

 wave.dataset.positiveHits=String(positive);wave.dataset.negativeHits=String(negative);wave.dataset.hits=String(positive+negative);wave.dataset.bins=String(rows.length*lanes);wave.dataset.peak=peak.toFixed(5);wave.dataset.reusedTiles=String(reused);
}
function unhook(state){
 state.input?.remove();state.output?.remove();state.compressed?.remove();state.input=null;state.output=null;state.compressed=null;state.effect=null;state.waveClock=null;
}
function scopeTick(now){
 scopeFrame=0;
 for(const view of scopes)if(!view.wave.isConnected){scopes.delete(view);if(![...scopes].some(v=>v.state===view.state))unhook(view.state)}
 if(!scopes.size)return;
 scopeFrame=requestAnimationFrame(scopeTick);
 if(now-lastScopeTick<38)return;lastScopeTick=now;
 const visible=document.hidden?[]:[...scopes].filter(v=>v.wave.clientWidth&&v.wave.clientHeight&&!v.wave.closest('[hidden],[inert]'));
 const liveStates=new Set(visible.map(v=>v.state));for(const view of scopes)if(!liveStates.has(view.state)&&view.state.effect)unhook(view.state);
 const seen=new Set();
 for(const view of visible){
  const st=view.state,current=view.getSource();
  if(!seen.has(st)){
   seen.add(st);
   if(st.effect!==current?.effect){unhook(st);if(current){st.effect=current.effect;st.input=stereoTap(current.audio,st.effect.input,4096);st.output=stereoTap(current.audio,st.effect.output,4096);if(st.effect.preMakeupTap)st.compressed=stereoTap(current.audio,st.effect.preMakeupTap,4096)}}
   if(current&&st.input&&st.output){
    const reduction=Math.min(72,Math.max(0,st.effect.readReduction?.()||0));
    captureCompressorWave(st,current.audio,now);st.levels=[peakDb(st.input.meters),peakDb(st.output.meters),reduction];
    const history=st.reductionHistory??(st.reductionHistory=[]);history.push([current.audio.currentTime,reduction]);while(history.length>1&&history[1][0]<current.audio.currentTime-4)history.shift();
   }
  }
  paintCompressorWave(view,now);paintCompressorLevels(view,!!current);
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){const states=new Set();for(const v of scopes)if(!states.has(v.state)){states.add(v.state);unhook(v.state);}for(const v of imageViews){v.tap?.remove();v.input?.remove();v.tap=v.input=null;v.effect=null;v.trails.length=0;}}});
function measuredAverageReduction(rows){
 if(!rows?.length)return null;
 const tail=rows.at(-1)[0],start=tail-4;let sum=0,seconds=0;
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],dt=b[0]-Math.max(start,a[0]);
  if(dt>0&&dt<=.25){sum+=dt*(a[1]+b[1])*.5;seconds+=dt;}
 }
 return seconds>0?sum/seconds:null;
}
function paintCompressorLevels({transfer,caption,state,f,gr,grFill,grValue,inputValue,outputValue,avgGr,suppressIdle},live){
 const last=live?state.levels:null,n=last?.[2]??0;
 const label=f.on===false?'Bypassed':!last&&!suppressIdle?'Play to see live levels':'';
 const average=measuredAverageReduction(state.reductionHistory),avgText=average==null?'—':average<.05?'0.0 dB':'−'+average.toFixed(1)+' dB';
 if(avgGr.textContent!==avgText)avgGr.textContent=avgText;
 avgGr.dataset.averageGrDb=average==null?'':String(average);
 if(caption.textContent!==label)caption.textContent=label;
 const fmtDb=n=>n==null?'—':n.toFixed(1)+' dBFS';
 const inText=fmtDb(last?.[0]),outText=fmtDb(last?.[1]);
 if(inputValue.textContent!==inText)inputValue.textContent=inText;
 if(outputValue.textContent!==outText)outputValue.textContent=outText;
 const dot=transfer.querySelector('[data-measured-point]');
 if(dot){
  const points=compressorCurvePoints.get(dot.ownerSVGElement),input=last?.[0];
  dot.setAttribute('visibility',points&&input>-60?'visible':'hidden');
  if(points&&input>-60){
   const x=8+244*(Math.min(0,input)+60)/60;
   const j=Math.min(points.length-2,Math.floor((x-8)*(points.length-1)/244));
   const [ax,ay]=points[j],[bx,by]=points[j+1];
   dot.setAttribute('cx',String(x));dot.setAttribute('cy',String(ay+(by-ay)*(x-ax)/(bx-ax)));
  }
 }
 const grDb=n.toFixed(1),fill=Math.min(24,n);
 if(gr.getAttribute('aria-valuetext')!==grDb+' dB of gain reduction'){
  gr.setAttribute('aria-valuenow',String(Math.min(24,Number(grDb))));
  gr.setAttribute('aria-valuetext',grDb+' dB of gain reduction');
  grFill.style.height=(fill*100/24)+'%';grValue.textContent=n>.04?'−'+grDb:'0.0';
 }
}
function compressorHistory(E,getSource,f,q,transfer,suppressIdle=false){
 const area=E('div','fx-compressor-history'),legend=E('div','fx-scope-legend'),caption=E('span','fx-scope-readout');
 const wave=E('canvas','fx-scope fx-input-wave'),thresholdLine=E('p','fx-input-threshold'),thresholdLabel=E('span','fx-threshold-label'),threshold=E('output','fx-threshold-value'),inputValue=E('output'),outputValue=E('output');
 wave.setAttribute('role','img');wave.setAttribute('aria-label','Scrolling original input and pre-makeup output waveform with measured gain reduction highlighted in gray');
 for(const [cls,name,value] of [['in','In',inputValue],['out','Out',outputValue]]){
  const label=E('span',cls);value.textContent='—';label.append(name+' ',value);legend.append(label);
 }
 const avgGr=E('output','fx-gr-average'),avgLabel=E('span','fx-gr-average-label');avgGr.textContent='—';
 avgGr.setAttribute('aria-label','Average gain reduction over the last four seconds');
 avgLabel.title='Time-weighted mean of measured gain reduction in dB over the last four seconds of monitored audio; a makeup-gain starting point, not a loudness match.';
 avgLabel.append('Avg GR ',avgGr);
 caption.textContent=suppressIdle?'':'Play to see live levels';legend.append(avgLabel,caption);
 const plots=E('div','fx-comp-plots'),gr=E('div','fx-gr-meter'),grTitle=E('strong'),grTrack=E('div','fx-gr-track'),grFill=E('i','fx-gr-fill'),grScale=E('div','fx-gr-scale'),grValue=E('output','fx-gr-value');
 let state=histories.get(f);if(!state){state={levels:null,wave:[],waveClock:null};histories.set(f,state)}
 const field=E('div','fx-comp-overlay');
 const modebar=E('div','fx-wave-modebar'),title=E('strong','fx-output-title');title.textContent='Color: unchanged · Gray: reduced';title.title='Gray marks measured gain reduction in each recorded time bin. The faint original input is behind the measured pre-makeup output. The threshold is a guide only and does not recolor earlier audio. The Out meter shows final output.';
 thresholdLabel.textContent='Threshold';thresholdLine.append(thresholdLabel,threshold);
 modebar.append(title,thresholdLine);field.append(wave,transfer);plots.append(modebar,field,legend);
 gr.setAttribute('role','meter');gr.setAttribute('aria-label','Live gain reduction');gr.setAttribute('aria-valuemin','0');gr.setAttribute('aria-valuemax','48');gr.setAttribute('aria-valuenow','0');
 grTitle.textContent='GR';grValue.textContent='0.0';
 for(const n of ['0','−6','−12','−18','−24']){const tick=E('span');tick.textContent=n;grScale.append(tick)}
 grTrack.append(grFill,grScale);gr.append(grTitle,grTrack,grValue);area.append(plots,gr);
 scopes.add({transfer,wave,threshold,caption,getSource,state,q,f,gr,grFill,grValue,inputValue,outputValue,avgGr,suppressIdle});
 if(!scopeFrame)scopeFrame=requestAnimationFrame(scopeTick);
 return area;
}
const imageViews=new Set();
let imageFrame=0,lastImagePaint=0;
function paintStereoImage(view,phase){
 const {canvas}=view,w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 const d=Math.min(2,devicePixelRatio||1),W=Math.round(w*d),H=Math.round(h*d),cx=W/2;
 let cy=H/2,r=Math.min(W,H)*.4;
 // Center the standard floating scope in its outlined display plane, not
 // just in the canvas above the two measurement rows.
 const plane=canvas.closest('#pluginWindows .fx-hardware[data-fx=widener]:not([data-pro-edition]) .fx-effect-history');
 if(plane){
  const key=[W,H,plane.offsetHeight].join('/');
  if(view.centerKey!==key){
   const p=plane.getBoundingClientRect(),c=canvas.getBoundingClientRect();
   const wanted=c.height?(p.top+p.height/2-c.top)*H/c.height:H/2;
   view.centerKey=key;view.centerY=Math.max(H*.28,Math.min(H*.72,wanted));
   canvas.dataset.scopeCenter=String(view.centerY/H);
  }
  cy=view.centerY;
  r=Math.min(r,Math.max(1,cy-d),Math.max(1,H-cy-d));
 }
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
 const g=canvas.getContext('2d');g.clearRect(0,0,W,H);
 const pearl=document.documentElement.dataset.finish==='pearl';
 const glass=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(W,H)*.57);
 glass.addColorStop(0,pearl?'#f7fbff':'#13263c');glass.addColorStop(.62,pearl?'#e4edf6':'#091522');glass.addColorStop(1,pearl?'#d6e4f1':'#050a12');
 g.fillStyle=glass;if(!canvas.parentElement?.classList.contains('mix-pro-scene-plot'))g.fillRect(0,0,W,H);g.lineWidth=d;
 const chart=cutoffChartStyle(pearl);g.strokeStyle=chart.major;g.setLineDash([2*d,3*d]);
 g.beginPath();g.moveTo(cx-r,cy);g.lineTo(cx+r,cy);g.moveTo(cx,cy-r);g.lineTo(cx,cy+r);
 g.moveTo(cx-r*.7,cy+r*.7);g.lineTo(cx+r*.7,cy-r*.7);
 g.moveTo(cx+r*.7,cy+r*.7);g.lineTo(cx-r*.7,cy-r*.7);g.stroke();g.setLineDash([]);
 for(const k of [.34,.67,1]){g.strokeStyle=k===1?chart.axis:chart.major;g.beginPath();g.arc(cx,cy,r*k,0,Math.PI*2);g.stroke();}
 g.beginPath();for(let i=0;i<24;i++){const a=i*Math.PI/12,inside=r-(i%6===0?5:2.7)*d;
  g.moveTo(cx+Math.cos(a)*inside,cy+Math.sin(a)*inside);g.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}
 g.strokeStyle=chart.major;g.stroke();
 g.font='600 '+(7.5*d)+'px ui-monospace, monospace';g.fillStyle=pearl?'#35516d':'#adc6dd';g.textAlign='center';
 if(H>=80*d){g.fillText('MID',cx,plane?Math.max(8*d,cy-r-6*d):9*d);g.fillText('SIDE',cx+r+15*d,cy+3*d);g.fillText('SIDE',cx-r-15*d,cy+3*d);}
 canvas.dataset.scopePalette='stock';
 const gain=view.gain??1;
 g.save();g.strokeStyle=chart.after;g.lineJoin='bevel';g.lineCap='round';
 view.trails.forEach((points,i)=>{
  if(points.length<2)return;
  const current=i===view.trails.length-1;
  // Each measured window is a separate open polyline. Never join the
  // ends of different windows or fill a hull between stereo samples.
  g.beginPath();
  for(let j=0;j<points.length;j++){
   const [x,y]=points[j],px=cx+x*gain*r,py=cy-y*gain*r;
   if(j)g.lineTo(px,py);else g.moveTo(px,py);
  }
  if(current){g.globalAlpha=.18;g.lineWidth=3.6*d;g.stroke();}
  g.globalAlpha=current?.91:.07+.12*(i+1)/view.trails.length;
  g.lineWidth=(current?1.05:.75)*d;g.stroke();
 });
 g.restore();
}
function tickStereoImages(now){
 imageFrame=0;
 for(const view of imageViews)if(!view.canvas.isConnected){view.tap?.remove();view.input?.remove();imageViews.delete(view);}
 if(!imageViews.size)return;
 imageFrame=requestAnimationFrame(tickStereoImages);
 if(now-lastImagePaint<26)return;lastImagePaint=now;
 for(const view of imageViews){
  const visible=!document.hidden&&view.canvas.clientWidth&&view.canvas.clientHeight&&!view.canvas.closest('[hidden],[inert]');
  const current=visible?view.getSource():null,rest=current?.effect??null;
  if(view.effect!==rest){view.tap?.remove();view.input?.remove();view.effect=rest;view.tap=current?makeStereoImageTap(current.audio,current.effect.output):null;view.input=current?makeStereoImageTap(current.audio,current.effect.input):null;view.trails.length=0;}
  if(!visible)continue;
  const input=view.input?.read(false),output=view.tap?.read();
  const m=output??{correlation:null,sideDb:null,mono:false};
  view.gain=widenerScopeGain(input,output);
  // A new width must not leave stale wider trails or contradictory readings.
  view.trails=output?[output.points]:[];
  view.scope.publishStereo?.(input,output);
  const phase=m.correlation===null?'—':(m.correlation>=0?'+':'')+m.correlation.toFixed(2);
  const side=m.sideDb===null?'—':m.mono?'Mono':m.sideDb===Infinity?'Side only':m.sideDb.toFixed(1)+' dB';
  if(view.phase.textContent!==phase)view.phase.textContent=phase;
  if(view.side.textContent!==side)view.side.textContent=side;
  view.phase.dataset.polarity=m.correlation===null?'idle':m.correlation<0?'negative':m.correlation<.15?'near-zero':'positive';
  view.canvas.dataset.correlation=m.correlation===null?'':String(m.correlation);
  view.canvas.dataset.sideDb=m.sideDb===null?'':String(m.sideDb);
  view.canvas.dataset.points=String(view.trails.at(-1)?.length??0);
  const pts=view.trails.at(-1)??[];view.canvas.dataset.scopeExtent=JSON.stringify([Math.max(0,...pts.map(p=>Math.abs(p[0]))),Math.max(0,...pts.map(p=>Math.abs(p[1])))]);
  paintStereoImage(view,m.correlation);
 }
}
function widenerImage(E,getSource,disp){
 const scope=E('div','fx-live-image'),canvas=E('canvas','fx-image-canvas'),read=E('div','fx-image-readouts');
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Measured stereo output trace: mid vertical, side horizontal');
 const phase=E('output'),side=E('output'),p=E('span'),s=E('span');
 phase.setAttribute('aria-label','Stereo output correlation');side.setAttribute('aria-label','Stereo side level relative to mid');
 p.append('Correlation ',phase);s.append('Side/Mid ',side);read.append(p,s);
 scope.append(canvas);if(disp)scope.append(disp);scope.append(read);imageViews.add({canvas,getSource,phase,side,scope,tap:null,input:null,effect:null,trails:[]});
 if(!imageFrame)imageFrame=requestAnimationFrame(tickStereoImages);
 return scope;
}
function renderTiming(box,q,E){
 const label=E('div','fx-timing-label');label.textContent='Attack '+q.attack+' ms · Release '+q.release+' ms';
 const svg=svgEl('svg',{viewBox:'0 0 260 36',class:'fx-timing-svg',role:'img','aria-label':'Relative attack and release timing guide, not measured audio'});
 const attack=20+215*q.attack/(q.attack+q.release);
 const pts=[];for(let i=0;i<=70;i++){const x=8+244*i/70;const y=x<attack?27-20*(1-Math.exp(-3*(x-8)/Math.max(1,attack-8))):27-19*Math.exp(-3*(x-attack)/Math.max(1,252-attack));pts.push([x,y]);}
 svg.append(svgEl('line',{x1:attack,x2:attack,y1:3,y2:32,class:'fx-zero'}));
 svg.append(svgEl('path',{d:pathFrom(pts),class:'fx-curve',fill:'none'}));
 box.replaceChildren(label,svg);
}
const fxViews=new WeakMap();
export function refreshPremiumFx(f){
 const views=fxViews.get(f);if(!views)return;
 for(const v of views){if(!v.card.isConnected||v.type!==f.type)views.delete(v);else v.refresh()}
}
const presetChoice=new WeakMap(),presetKey=type=>'mix-stage-fx-presets-v1:'+type;
function customPresets(type){
 try{const entries=JSON.parse(localStorage.getItem(presetKey(type))||'[]');return Array.isArray(entries)?entries.filter(p=>p&&typeof p.name==='string'&&p.params&&typeof p.params==='object'):[];}
 catch{return [];}
}
function namePreset(E,def,save,opener){
 const d=E('dialog','fx-save-preset'),form=E('form'),h=E('h3'),label=E('label'),input=E('input'),note=E('p'),err=E('p'),buttons=E('div','fx-save-actions'),cancel=E('button'),submit=E('button');
 h.textContent='Save custom preset';d.setAttribute('aria-label',h.textContent);label.textContent='Preset name';input.required=true;input.type='text';input.maxLength=48;input.autocomplete='off';label.append(input);
 note.textContent='Saved in this browser for '+def.title+'.';err.setAttribute('role','alert');err.hidden=true;
 cancel.type='button';cancel.textContent='Cancel';cancel.onclick=()=>d.close();submit.type='submit';submit.textContent='Save';buttons.append(cancel,submit);
 form.append(h,label,note,err,buttons);d.append(form);document.body.append(d);
 form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name){input.focus();return;}
  try{save(name);d.close();}catch(e){err.textContent=e.message;err.hidden=false;input.focus();}};
 d.onclose=()=>{d.remove();if(opener.isConnected)opener.focus({preventScroll:true});};
 d.showModal();input.focus();
}

const dynamicsViews=new Set();
let dynamicsFrame=0,limiterAnimation=0,limiterWatchdog=0;
const LIMITER_VIEW_MS=3000;
function queueLimiterDraw(){
 if(limiterAnimation||limiterWatchdog||document.hidden)return;
 limiterAnimation=requestAnimationFrame(drawLimiterViews);
 limiterWatchdog=setTimeout(()=>drawLimiterViews(performance.now()),55);
}
function drawLimiterViews(now){
 if(limiterAnimation)cancelAnimationFrame(limiterAnimation);
 if(limiterWatchdog)clearTimeout(limiterWatchdog);
 limiterAnimation=limiterWatchdog=0;
 if(document.hidden)return;
 let active=false;
 for(const v of dynamicsViews){
  const frame=v.limiterFrame;
  if(v.gate||!frame||!v.canvas.isConnected||!v.canvas.clientWidth)continue;
  const {canvas}=v,{w,h,ink,pearl,left,right,top,bottom,d}=frame;
  const live=frame.live&&now-v.limiterReceivedAt<120&&frame.gr>.05;
  const guideKey=[frame.ceiling,live].join('/');
  canvas.dataset.limitingNow=String(live);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const c=canvas.getContext('2d'),cache=v.limiterCache,last=v.waveHistory.at(-1)?.[0];
  const stride=(right-left)/LIMITER_VIEW_MS;
  if(!Number.isFinite(last)||stride<=0){
   const idle=[w,h,pearl,ink.before,ink.after,guideKey].join('/');
   if(v.limiterIdle!==idle){
    v.limiterIdle=idle;c.clearRect(0,0,w,h);paintLimiterGrid(c,ink,left,right,top,bottom,d);paintLimiterCeiling(c,frame,false);
    canvas.dataset.traceBins=canvas.dataset.limitedBins='0';
   }
   continue;
  }
  v.limiterIdle=null;
  const received=v.limiterReceivedAt;
  if(!v.limiterClock||Math.abs(last-(v.limiterClock.at+received-v.limiterClock.wall))>180)
   v.limiterClock={at:last,wall:received};
  const cursor=Math.max(v.limiterCursor??-Infinity,
   Math.min(last,Math.min(now,received+55)-v.limiterClock.wall+v.limiterClock.at));
  v.limiterCursor=cursor;
  const viewKey=[w,h,pearl,d,ink.before,ink.after].join('/');
  const rebuild=cache?.viewKey!==viewKey||(cache.last!==last&&now-cache.builtAt>=22);
  active=active||now<received+125;
  if(!rebuild&&v.limiterDrawnCursor===cursor&&v.limiterGuideKey===guideKey)continue;
  v.limiterDrawnCursor=cursor;v.limiterGuideKey=guideKey;
  let layer=cache?.layer;
  if(rebuild){
   layer??=document.createElement('canvas');
   // Side padding keeps the cache's newest measured bins available while display time catches up.
   const pad=Math.ceil(Math.max(12,stride*150));
   if(layer.width!==w+pad*2||layer.height!==h){layer.width=w+pad*2;layer.height=h;}
   const bc=layer.getContext('2d');bc.clearRect(0,0,layer.width,h);
   paintLimiterTrace(bc,v.waveHistory,ink,left+pad,right+pad,top,bottom,d,frame.oneSided);
   v.limiterCache={viewKey,layer,pad,last,builtAt:now};
   canvas.dataset.traceBins=String(v.waveHistory.length);
   canvas.dataset.limitedBins=String(v.waveHistory.reduce((n,p)=>n+(p[1]-p[3]>.0001||p[2]-p[4]>.0001?1:0),0));
  }
  c.clearRect(0,0,w,h);paintLimiterGrid(c,ink,left,right,top,bottom,d);
  c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
  c.drawImage(layer,(v.limiterCache.last-cursor)*stride-v.limiterCache.pad,0);c.restore();
  paintLimiterCeiling(c,frame,live);
 }
 if(active)queueLimiterDraw();
}
function dynamicsDisplay(E,source,f,q,suppressIdle=false,pro=false){
 const box=E('section','fx-display fx-dynamics'),canvas=E('canvas','fx-dynamics-canvas'),legend=E('div','fx-dynamics-legend');
 const status=E('strong'),level=E('output'),reduction=E('output'),gate=f.type==='gate',oneSided=pro&&!gate;
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label',gate?'Live gate input and output with threshold guide':oneSided?'Live uncorrected FFT-bin levels before and after limiting, from −80 to 0 dBFS. The broadband peak ceiling is labeled separately.':'Live limiter waveform before and after limiting; gray shows measured removed peak amplitude');
 if(oneSided){canvas.dataset.peakMode='spectrum';canvas.dataset.spectrumRange='-80:0';}
 level.setAttribute('aria-label',gate?'Gate output peak':'Limiter output peak');reduction.setAttribute('aria-label','Measured attenuation');
 const key=E('small','fx-dynamics-key');
 if(gate)key.textContent='Before (dashed) · After · Gray dots: gated · Threshold';
 else for(const [text,kind] of [['Before','before'],['After','after'],...(oneSided?[]:[['Removed','removed']])]){
  const tag=E('span');tag.dataset.ink=kind;tag.textContent=text;key.append(tag);
 }
 const spectrumCeiling=oneSided?E('span'):null;
 if(spectrumCeiling){
  spectrumCeiling.textContent='Broadband ceiling: '+q.ceiling+' dBFS';
  spectrumCeiling.title='The sample-peak ceiling limits the combined time-domain signal, not individual FFT bins.';
  key.append(spectrumCeiling);
 }
 const reductionMeter=gate?null:E('div','fx-limiter-reduction'),peakTick=gate?null:E('span','fx-limiter-meter-peak');
 if(reductionMeter){
  box.classList.add('fx-limiter-display');
  const title=E('strong','fx-limiter-plot-title');title.textContent=oneSided?'Sample Peak Limiter · FFT dBFS':'Sample Peak Limiter · before and after';
  const head=E('b'),rail=E('div','fx-limiter-meter-rail'),fill=E('span','fx-limiter-meter-fill'),ticks=E('div','fx-limiter-meter-ticks');
  head.textContent='Gain reduction';
  peakTick.hidden=true;rail.append(fill,peakTick);rail.setAttribute('aria-hidden','true');
  reductionMeter.title=(oneSided?'Color':'Gray')+' shows current reduction. The narrow tick holds a measured peak for 0.8 seconds.';
  ticks.setAttribute('aria-hidden','true');
  for(const db of [48,36,24,12,0]){const mark=E('span');mark.textContent=db;ticks.append(mark);}
  reductionMeter.setAttribute('role','meter');
  reductionMeter.setAttribute('aria-label','Gain reduction in decibels');
  reductionMeter.setAttribute('aria-valuemin','0');
  reductionMeter.setAttribute('aria-valuemax','48');
  reductionMeter.setAttribute('aria-valuenow','0');
  reductionMeter.setAttribute('aria-valuetext','Not measuring');
  reductionMeter.append(head,rail,ticks,reduction);
  box.append(title,canvas);
 }else{
  legend.append(status,level,reduction);box.append(canvas,legend);
 }
 box.append(key);if(reductionMeter)box.append(reductionMeter);
 dynamicsViews.add({box,canvas,status,level,reduction,reductionMeter,peakTick,suppressIdle,oneSided,spectrumCeiling,heldGR:0,grHoldUntil:0,source,f,q,gate,history:[],waveHistory:[],waveTime:null});
 if(!dynamicsFrame)dynamicsFrame=setTimeout(tickDynamics,gate?50:0);
 return box;
}
const dynDb=v=>v==null?'—':v.toFixed(1);
const dynText=(n,t)=>{if(n.textContent!==t)n.textContent=t};
function tickDynamics(){
 dynamicsFrame=0;
 for(const v of dynamicsViews)if(!v.canvas.isConnected){v.effect?.monitorStockSignal?.(false);v.input?.remove();v.output?.remove();dynamicsViews.delete(v)}
 if(!dynamicsViews.size)return;
 dynamicsFrame=setTimeout(tickDynamics,[...dynamicsViews].some(v=>!v.gate)?16:50);
 const now=performance.now();
 for(const v of dynamicsViews){
  const {canvas,source,f,q,gate,status,level,reduction,reductionMeter,history}=v,curr=f.on!==false&&!document.hidden&&canvas.clientWidth?source():null,effect=curr?.effect??null;
  if(v.effect!==effect){
   v.effect?.monitorStockSignal?.(false);v.input?.remove();v.output?.remove();v.effect=effect;history.length=0;
   // Paused playback keeps its measured past; only the live indicator goes neutral.
   if(gate||effect||f.on===false){v.waveHistory.length=0;v.waveTime=null;v.limiterCache=null;v.limiterClock=null;v.limiterCursor=null;}
   v.heldGR=0;v.grHoldUntil=0;
   v.input=v.output=null;
   if(effect?.readStockSignal)effect.monitorStockSignal(true);
   if(effect&&(!effect.readStockSignal||v.oneSided)){v.input=stereoTap(curr.audio,effect.input,4096);v.output=stereoTap(curr.audio,effect.output,4096);}
  }
  const measured=effect?.readStockSignal?.();
  const db=v=>v==null?null:v>0?Math.max(-96,20*Math.log10(v)):-96;
  const input=effect?.readStockSignal?db(measured?.input):v.input?peakDb(v.input.meters,-96):null;
  const output=effect?.readStockSignal?db(measured?.output):v.output?peakDb(v.output.meters,-96):null;
  const n=effect?.readReduction?.(),gr=Number.isFinite(n)?Math.max(0,n):null,open=effect?.readGateOpen?.();
  const pearl=document.documentElement.dataset.finish==='pearl',cutoff=gate?null:cutoffChartStyle(pearl);
  const ink=cutoff?{...cutoff,reducedFill:pearl?'#75808a78':'#a6b0b878',reducedStroke:pearl?'#75808a':'#a6b0b8'}:null;
  if(!gate){
   const paletteKey=[pearl,ink.before,ink.after].join('/');
   if(v.palettePearl!==paletteKey){
    v.palettePearl=paletteKey;
    const face=v.box.closest('.fx-hardware');
    for(const key of ['before','after','reducedFill'])face?.style.setProperty('--limiter-'+key+'-ink',ink[key]);
    face?.style.setProperty('--limiter-meter-active-ink',v.oneSided?ink.after:ink.reducedStroke);
   }
  }
  const threshold=gate?q.threshold:q.ceiling;
  dynText(status,f.on===false?'Bypassed':!curr?(v.suppressIdle?'':'Play to measure'):gate?(typeof open==='boolean'?open?'Open':'Closed':gr===null?'Awaiting meter':'Attenuation'):gr===null?'Awaiting meter':gr>.05?'Limiting':'Ready');
  dynText(level,'OUT '+dynDb(output)+(output==null?'':' dBFS'));
  dynText(reduction,(gate?'GR ':'')+dynDb(gr)+(gr==null?'':' dB'));
  if(reductionMeter){
   const display=Math.min(48,gr??0);
   reductionMeter.setAttribute('aria-valuenow',display.toFixed(1));
   reductionMeter.style.setProperty('--gain-reduction',String(display/48));
   if(gr===null){v.heldGR=0;v.grHoldUntil=0;}
   else if(display>=v.heldGR||now>=v.grHoldUntil){v.heldGR=display;v.grHoldUntil=now+800;}
   v.peakTick.hidden=v.heldGR<=.05;
   reductionMeter.style.setProperty('--gain-reduction-peak',(100*v.heldGR/48)+'%');
   reductionMeter.setAttribute('aria-valuetext',gr===null?'Not measuring':dynDb(gr)+' dB reduction');
  }
  canvas.dataset.dynamics=f.type;canvas.dataset.attenuation=gr??'';canvas.dataset.input=input??'';canvas.dataset.output=output??'';canvas.dataset.guide=threshold;
  if(!gate&&!v.oneSided&&effect?.readLimiterFrames)for(const packet of effect.readLimiterFrames()){
   if(v.waveTime!==null&&packet.time<=v.waveTime)continue;
   v.waveTime=packet.time;v.limiterReceivedAt=now;
   const bins=packet.limiterWave,end=packet.time*1000,span=packet.frameSpan*1000;
   for(let j=0;j<bins.length;j+=4)
    v.waveHistory.push([end-span+(j/4+.5)*span/10,bins[j],-bins[j+1],bins[j+2],-bins[j+3]]);
   while(v.waveHistory.length&&v.waveHistory[0][0]<end-LIMITER_VIEW_MS-160)v.waveHistory.shift();
  }
  if(curr&&gate)history.push([now,input,output,gr]);
  while(history.length&&history[0][0]<now-4000)history.shift();
  const d=Math.min(2,devicePixelRatio||1),w=Math.round(canvas.clientWidth*d),h=Math.round(canvas.clientHeight*d);
  if(!w||!h)continue;
  if(v.oneSided){
   dynText(v.spectrumCeiling,'Broadband ceiling: '+threshold+' dBFS');
   const rate=curr?.audio.sampleRate??48000;
   const frame={w,h,ink,pearl,left:27*d,right:w-8*d,top:8*d,bottom:h-15*d,d,ceiling:threshold,oneSided:true};
   const key=[w,h,d,pearl,ink.before,ink.after,threshold,rate,!!effect].join('/');
   canvas.dataset.limitingNow=String((gr??0)>.05);
   if(v.fixedSpectrumKey!==key||effect&&now-(v.lastSpectrumDraw??-Infinity)>=40){
    v.fixedSpectrumKey=key;v.lastSpectrumDraw=now;
    paintFixedLimiterSpectrum(v,frame,rate);
   }
   continue;
  }
  if(!gate){
   v.limiterFrame={w,h,ink,pearl,left:10*d,right:w-7*d,top:11*d,bottom:h-9*d,d,ceiling:threshold,oneSided:v.oneSided,live:!!curr,gr:gr??0};
   queueLimiterDraw();
   continue;
  }
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  paintGateHistory(canvas.getContext('2d'),history,now,threshold,pearl,w,h,d);
 }
}

// Broadband gate history: the threshold remains an amplitude guide, not a cutoff frequency.
function paintGateHistory(c,history,now,threshold,pearl,w,h,d){
 const style=cutoffChartStyle(pearl),left=18*d,right=w-7*d,top=11*d,bottom=h-9*d,low=-90,
  y=n=>bottom-(Math.max(low,Math.min(6,n))-low)*(bottom-top)/(6-low),
  x=t=>right-(now-t)*(right-left)/4000,
  gray=pearl?'#75808a':'#a6b0b8';
 c.clearRect(0,0,w,h);
 if(right<=left||bottom<=top)return;
 c.save();c.lineWidth=d;c.font=(8*d)+'px system-ui';c.fillStyle=style.axis;
 for(const db of [0,-20,-40,low]){c.strokeStyle=style.major;c.beginPath();c.moveTo(left,y(db));c.lineTo(right,y(db));c.stroke();c.fillText(String(db),1*d,y(db)+2*d)}
 c.save();c.beginPath();c.rect(left,top,right-left,bottom-top+1);c.clip();
 const valid=(r,i)=>r&&Number.isFinite(r[i]);
 // Only the measured reduction can mark an attenuated segment. An undecided
 // state (or a silent input with no reduction measurement) isn't invented.
 const attenuated=r=>Number.isFinite(r[3])&&r[3]>.05;
 const segment=(a,b,i,color,dash,width)=>{
  c.strokeStyle=color;c.lineWidth=width*d;c.setLineDash(dash.map(n=>n*d));
  c.beginPath();c.moveTo(x(a[0]),y(a[i]));c.lineTo(x(b[0]),y(b[i]));c.stroke();
 };
 // Output follows the actual measured peak. A neutral dotted stroke replaces
 // the normal output ink during gain reduction, including partially closed gates.
 for(let j=1;j<history.length;j++){
  const a=history[j-1],b=history[j];if(!valid(a,2)||!valid(b,2))continue;
  const render=(p,q,gated)=>segment(p,q,2,gated?gray:style.after,gated?[1,3]:[],style.afterWidth);
  const aGated=attenuated(a),bGated=attenuated(b);
  if(aGated===bGated)render(a,b,aGated);
  else{
   const mid=[(a[0]+b[0])/2,null,(a[2]+b[2])/2];
   render(a,mid,aGated);render(mid,b,bGated);
  }
 }
 // Dashed before trace is drawn on top, like both stock cutoff graphs.
 c.beginPath();c.strokeStyle=style.before;c.lineWidth=style.beforeWidth*d;c.setLineDash([4*d,3*d]);
 let down=false;for(const row of history){
  if(!valid(row,1)){down=false;continue;}
  if(down)c.lineTo(x(row[0]),y(row[1]));else{c.moveTo(x(row[0]),y(row[1]));down=true;}
 }
 c.stroke();c.restore();
 if(Number.isFinite(threshold)){
  c.strokeStyle=style.guide;c.lineWidth=1.25*d;c.setLineDash([4*d,3*d]);
  c.beginPath();c.moveTo(left,y(threshold));c.lineTo(right,y(threshold));c.stroke();
 }
 c.restore();
}

// The Pro frequency graph displays raw, measured FFT-bin magnitudes. Use
// the explicit FFT dBFS scale, not the stock time-domain waveform's +24 dB
// headroom; never apply makeup or window-amplitude compensation to the bins.
const LIMITER_SPECTRUM_FLOOR=-80;
function limiterSpectrumY(db,top,bottom){
 const fraction=(Math.max(LIMITER_SPECTRUM_FLOOR,Math.min(0,db))-LIMITER_SPECTRUM_FLOOR)/(-LIMITER_SPECTRUM_FLOOR);
 return bottom-fraction*(bottom-top);
}
function paintFixedLimiterSpectrum(view,frame,rate){
 const {canvas}=view,{w,h,ink,left,right,top,bottom,d}=frame;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const c=canvas.getContext('2d');
 c.clearRect(0,0,w,h);
 if(right<=left||bottom<=top)return;
 const hi=Math.min(20000,rate*.49),span=Math.log(hi/20),map=hz=>left+(right-left)*Math.log(hz/20)/span;
 const marks=[20,100,1000,10000,20000].filter(hz=>hz<=hi);
 paintCutoffChartGrid(c,left,right,top,bottom,[50,200,500,2000,5000].filter(hz=>hz<=hi).map(map),marks.map(map),ink);
 c.font=(9*d)+'px system-ui';c.fillStyle=ink.axis;
 for(const [i,hz] of marks.entries()){
  c.textAlign=i===0?'left':i===marks.length-1?'right':'center';
  c.fillText(hz>=1000?hz/1000+'k':String(hz),map(hz),bottom+11*d);
 }
 const spanY=bottom-top;
 const dbTicks=spanY>=54*d?[0,-20,-40,-60,-80]:spanY>=30*d?[0,-40,-80]:[0,-80];
 c.font=(8*d)+'px system-ui';c.textAlign='right';
 for(const db of dbTicks)c.fillText(String(db),left-4*d,limiterSpectrumY(db,top,bottom)+2*d);
 c.textAlign='left';
 const count=Math.max(2,Math.min(220,Math.round((right-left)/d)));
 const scratch=view.spectrumScratch??=(Array.from({length:2},()=>new Float32Array(2048)));
 const draw=(tap,dashed)=>{
  if(!tap)return 0;
  const [a,b]=scratch;tap.meters[0].getFloatFrequencyData(a);tap.meters[1].getFloatFrequencyData(b);
  const step=rate/(2*a.length),path=new Path2D();
  const at=i=>Math.max(LIMITER_SPECTRUM_FLOOR,Number.isFinite(a[i])?a[i]:-Infinity,Number.isFinite(b[i])?b[i]:-Infinity);
  let seen=0;
  for(let i=0;i<count;i++){
   const u=i/(count-1),x=left+(right-left)*u,bin=20*Math.exp(span*u)/step,lo=Math.floor(bin),frac=bin-lo;
   let db=at(lo)+(at(lo+1)-at(lo))*frac;
   const next=20*Math.exp(span*(u+.5/(count-1)))/step;
   for(let p=Math.ceil(20*Math.exp(span*(u-.5/(count-1)))/step);p<=next;p++)db=Math.max(db,at(p));
   if(db>LIMITER_SPECTRUM_FLOOR)seen++;
   const y=limiterSpectrumY(db,top,bottom);
   if(i)path.lineTo(x,y);else path.moveTo(x,y);
  }
  if(!seen)return 0;
  c.save();
  if(!dashed){
   const fill=new Path2D(path);fill.lineTo(right,bottom);fill.lineTo(left,bottom);fill.closePath();
   c.fillStyle=ink.fill;c.fill(fill);
  }
  c.strokeStyle=dashed?ink.before:ink.after;c.lineWidth=(dashed?1.3:1.65)*d;
  c.setLineDash(dashed?[4*d,3*d]:[]);c.stroke(path);c.restore();
  return seen;
 };
 const after=draw(view.output,false),before=draw(view.input,true);
 canvas.dataset.spectrumPoints=String(Math.min(before,after));
 // The broadband ceiling is displayed in the legend, not drawn through FFT bins.
}
function paintLimiterGrid(c,ink,left,right,top,bottom,d){
 if(right<=left||bottom<=top)return;
 const xAt=age=>right-age*(right-left)/LIMITER_VIEW_MS;
 paintCutoffChartGrid(c,left,right,top,bottom,[500,1500,2500].map(xAt),[0,1000,2000,3000].map(xAt),ink);
 c.font=(9*d)+'px system-ui';c.fillStyle=ink.axis;
 for(const [age,label] of [[3000,'−3 s'],[2000,'−2 s'],[1000,'−1 s'],[0,'Now']]){
  c.textAlign=age?'left':'right';c.fillText(label,xAt(age),bottom+8*d);
 }
 c.textAlign='left';
}
function limiterHeight(a,half){return half*Math.max(0,Math.min(1,(20*Math.log10(Math.max(.001,a))+60)/84));}
function paintLimiterCeiling(c,{ink,pearl,left,right,top,bottom,d,ceiling,oneSided},live){
 if(!Number.isFinite(ceiling)||right<=left||bottom<=top)return;
 const span=oneSided?bottom-top:(bottom-top)/2,y=top+span-limiterHeight(10**(ceiling/20),span);
 const activeInk=oneSided?ink.guide:ink.before;
 c.save();c.strokeStyle=activeInk;c.lineWidth=(oneSided?1.25:live?1.7:1)*d;
 c.globalAlpha=oneSided||live?1:.62;c.setLineDash(oneSided||live?[]:[4*d,3*d]);
 c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke();c.setLineDash([]);
 if(!oneSided){
  c.font=(9*d)+'px system-ui';c.textAlign='right';c.fillStyle=activeInk;
  c.fillText('Ceiling '+String(ceiling)+' dBFS',right-3*d,Math.max(top+9*d,y-4*d));
 }
 c.restore();
}
function paintLimiterTrace(c,history,ink,left,right,top,bottom,d,oneSided=false){
 const span=LIMITER_VIEW_MS,center=oneSided?bottom:(top+bottom)/2,half=center-top;
 const last=history.at(-1)?.[0]??0,height=a=>limiterHeight(a,half);
 const xAt=age=>right-age*(right-left)/span;
 const before=new Path2D(),remaining=new Path2D(),afterTop=new Path2D(),afterBottom=new Path2D(),hits=new Path2D();
 let lastT=-Infinity,prior=null,body=[];
 const step=(path,x,y,nx,ny)=>{
  const dx=(nx-x)/3;path.bezierCurveTo(x+dx,y,nx-dx,ny,nx,ny);
 };
 const area=(path,rows)=>{
  if(!rows.length)return;
  if(rows.length===1){
   const [x,a,b]=rows[0],w=Math.max(.75*d,(right-left)/1000);
   path.rect(x-w*.5,Math.min(a,b),w,Math.abs(b-a));return;
  }
  const [sx,sy]=rows[0];path.moveTo(sx,sy);
  for(let i=1;i<rows.length;i++){
   const [x,y]=rows[i-1],[nx,ny]=rows[i];step(path,x,y,nx,ny);
  }
  path.lineTo(rows.at(-1)[0],rows.at(-1)[2]);
  for(let i=rows.length-2;i>=0;i--){
   const [x,,e]=rows[i+1],[nx,,ne]=rows[i];step(path,x,e,nx,ne);
  }
  path.closePath();
 };
 const add=(path,x,y,px,py)=>{if(prior)step(path,px,py,x,y);else path.moveTo(x,y);};
 const beforeBottom=new Path2D();
 for(const [t,up,down,postUp,postDown] of history){
  if(last-t>span+160)continue;
  if(t-lastT>18){area(remaining,body);body=[];prior=null;}
  const beforePeak=oneSided?Math.max(up,down):up,afterPeak=oneSided?Math.max(postUp,postDown):postUp;
  const x=xAt(last-t),y1=center-height(beforePeak),y2=oneSided?bottom:center+height(down);
  const after1=center-height(afterPeak),after2=oneSided?bottom:center+height(postDown);body.push([x,after1,after2]);
  // Worklet peaks pair driven input with the exact rendered sample. Only the
  // removed amplitude between those measured endpoints gets a neutral mark.
  if(beforePeak-afterPeak>.0001&&after1-y1>.35*d){hits.moveTo(x,y1);hits.lineTo(x,after1);}
  if(!oneSided&&down-postDown>.0001&&y2-after2>.35*d){hits.moveTo(x,after2);hits.lineTo(x,y2);}
  add(before,x,y1,prior?.[0],prior?.[1]);add(beforeBottom,x,y2,prior?.[0],prior?.[2]);
  add(afterTop,x,after1,prior?.[0],prior?.[3]);add(afterBottom,x,after2,prior?.[0],prior?.[4]);
  prior=[x,y1,y2,after1,after2];lastT=t;
 }
 area(remaining,body);
 c.save();
 c.fillStyle=ink.fill;c.fill(remaining);
 c.strokeStyle=ink.after;c.lineWidth=ink.afterWidth*d;c.stroke(afterTop);if(!oneSided)c.stroke(afterBottom);
 c.strokeStyle=ink.before;c.lineWidth=(oneSided?1:ink.beforeWidth)*d;c.setLineDash([4*d,3*d]);
 if(oneSided)c.globalAlpha=.56;
 c.stroke(before);if(!oneSided)c.stroke(beforeBottom);
 c.setLineDash([]);
 if(!oneSided){c.strokeStyle=ink.reducedStroke;c.globalAlpha=.9;c.lineWidth=1.25*d;c.stroke(hits);}
 c.restore();
}

function eqBandHoldButton(E,api,strip,slot,selectedBand){
 const button=E('button','dub-eq-hear-band');button.type='button';button.textContent='Hear Band';
 button.dataset.eqHold='';button.title='Hold to hear the selected band. Keyboard: hold H.';
 button.setAttribute('aria-label','Hear selected EQ band (hold; keyboard H)');
 button.setAttribute('aria-keyshortcuts','H');button.setAttribute('aria-pressed','false');
 let hold=null,handle=null,frame=0;
 function reset(){
  const was=hold;hold=handle=null;
  if(frame){cancelAnimationFrame(frame);frame=0;}
  button.setAttribute('aria-pressed','false');
  if(was?.type==='pointer'&&button.hasPointerCapture?.(was.id))button.releasePointerCapture(was.id);
 }
 function finish(){const previous=handle;reset();previous?.stop();}
 function check(){frame=0;if(!handle?.valid()||!button.isConnected||!button.getClientRects().length||button.closest('[inert],[hidden]')){finish();return;}frame=requestAnimationFrame(check);}
 function start(token){
  if(hold||!api?.holdBand)return false;
  const next=api.holdBand(strip,slot,selectedBand(),button,reset);
  if(!next)return false;
  hold=token;handle=next;button.setAttribute('aria-pressed','true');frame=requestAnimationFrame(check);return true;
 }
 button.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  e.preventDefault();button.focus({preventScroll:true});
  if(start({type:'pointer',id:e.pointerId})){try{button.setPointerCapture(e.pointerId);}catch{finish();}}
 });
 for(const phase of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(phase,e=>{if(hold?.type==='pointer'&&hold.id===e.pointerId)finish();});
 button.addEventListener('keydown',e=>{
  if((e.code!=='KeyH'&&e.key.toLowerCase()!=='h')||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  e.preventDefault();e.stopPropagation();if(!e.repeat)start({type:'key'});
 });
 button.addEventListener('keyup',e=>{
  if((e.code==='KeyH'||e.key.toLowerCase()==='h')&&hold?.type==='key'){e.preventDefault();e.stopPropagation();finish();}
 });
 button.addEventListener('blur',finish);button.addEventListener('click',e=>e.preventDefault());return button;
}
function eqComparePanel(E,track,wrapper,api){
 const plot=wrapper.querySelector('.fx-history-overlap');
 if(!plot||!api?.tracks().includes(track))return null;
 const ui=E('div','eq-compare-panel'),pick=E('select'),listen=E('button'),edit=E('button'),note=E('output');
 const view=E('canvas','eq-compare-ink');view.hidden=true;view.setAttribute('aria-hidden','true');plot.append(view);
 pick.setAttribute('aria-label','Compare EQ with another track');
 const none=E('option');none.textContent='Compare track…';none.value='';pick.append(none);
 for(const t of api.tracks())if(t!==track){const option=E('option');option.value=String(t.id);option.textContent=t.name;pick.append(option);}
 listen.type=edit.type='button';listen.textContent='Hear overlap';edit.textContent='Open EQ';listen.disabled=edit.disabled=true;listen.hidden=edit.hidden=note.hidden=true;
 ui.append(pick,listen,edit,note);let selected=null,link=null,id=0,best=null;
 const showMessage=text=>{note.hidden=false;if(note.textContent!==text)note.textContent=text;};
 function clear(){link?.dispose();link=null;view.hidden=true;best=null;listen.disabled=true;listen.setAttribute('aria-pressed','false');}
 function stop(){clearTimeout(id);id=0;clear();}
 function plotBands(a,b,overlap){
  const d=Math.min(2,devicePixelRatio||1),w=view.clientWidth,h=view.clientHeight;
  if(!w||!h)return;
  const W=Math.round(w*d),H=Math.round(h*d);if(view.width!==W)view.width=W;if(view.height!==H)view.height=H;
  const ctx=view.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  const x=f=>w*(.07+.902*Math.log(Math.max(20,Math.min(20000,f))/20)/Math.log(1000));
  const y=db=>h*(.85-.76*Math.max(0,Math.min(1,(db-EQ_COMPARE_FLOOR)/-EQ_COMPARE_FLOOR)));
  for(const {lo,hi} of overlap){const left=x(lo),right=x(hi);ctx.fillStyle='#ff9b5f38';ctx.fillRect(left,h*.038,right-left,h*.82);}
  for(const [bands,color] of [[a,'#70e6e9'],[b,'#d5a2ff']]){
   ctx.beginPath();bands.forEach((o,i)=>ctx[i?'lineTo':'moveTo'](x(Math.sqrt(o.lo*o.hi)),y(o.db)));ctx.strokeStyle=color;ctx.lineWidth=1.45;ctx.stroke();
  }
 }
 function tick(){
  if(!ui.isConnected){stop();return;}
  const visible=!document.hidden&&ui.getClientRects().length>0;
  if(!visible||!selected){stop();return;}
  if(link&&!link.valid())clear();
  link??=api.connect(track,selected,ui);
  if(!link){showMessage('Play both tracks to compare');id=setTimeout(tick,140);return;}
  const a=link.a(),b=link.b(),overlap=overlapBands(a,b);
  best=overlap[0]??null;view.hidden=false;plotBands(a,b,overlap);
  const audible=link.audible();listen.disabled=!best&&!audible;listen.setAttribute('aria-pressed',String(audible));listen.textContent=audible?'Stop listening':'Hear overlap';
  if(best)showMessage('Likely overlap · '+Math.round(best.lo)+'–'+Math.round(best.hi)+' Hz');
  else showMessage('No clear overlap in this moment');
  id=setTimeout(tick,85);
 }
 pick.onchange=()=>{
  stop();selected=api.tracks().find(t=>String(t.id)===pick.value);
  edit.disabled=!selected?.fx.some(f=>f.type==='peq');edit.hidden=!selected||edit.disabled;listen.hidden=note.hidden=!selected;
  if(selected)tick();
 };
 listen.onclick=()=>{if(link){const audible=link.audition(best);listen.setAttribute('aria-pressed',String(audible));listen.textContent=audible?'Stop listening':'Hear overlap';}};
 edit.onclick=()=>{if(selected)api.edit(selected);};
 return ui;
}

export function renderPremiumFxRack(ctx){
 const{rack,loaded,INSERTS,effectCategoryByType,fxParams,sync,snapshotFxControls,recordFxControls,draw,toggleInsert,showSlot,channelTag,bpm,sampleRate,fxMeterSource,compareProEQ,tuneKeySources,autoTuneKey,followTuneSongKey,meter,E,control,single=false,actionFooter=null,pitchChrome=null}=ctx;
 rack.replaceChildren();actionFooter?.replaceChildren();
 if(!loaded.length){const empty=E('p','fx-rack-empty');empty.textContent='No plug-ins loaded. Use an Insert slot on a track, aux, or Main Master.';rack.append(empty);return}
 const head=E('div','fx-rack-head'),title=E('strong'),hint=E('span');
 title.textContent='Mix Stage Essentials';hint.textContent=loaded.length+' insert'+(loaded.length===1?'':'s')+' — drag knobs, presets, bypass, reset';
 head.append(title,hint);if(!single)rack.append(head);
 const grid=E('div','fx-rack-grid');rack.append(grid);
 for(const[c,f,i]of loaded){
  const def=INSERTS[f.type],q=def.params?Object.assign(f.params??={},fxParams(f.type,f)):fxParams(f.type,f),card=E('article','fx-card fx-hardware'+(f.on?'':' bypassed'));
  const edition=proInsert(f),displayTitle=insertTitle(f,INSERTS);
  const knobPaints=[];let gesture=null;
  // Pointer events are captured at the face before the knob grabs the pointer.
  // A drag records once; keyboard, preset and reset actions remain discrete.
  card.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||!e.target.closest('.fx-knob,input[type=range],.fx-comp-overlay,.dub-eq-plot,.muse-v5-scene'))return;
   const pointer=e.pointerId,token={};gesture=token;
   const done=ev=>{
    if(ev.type==='blur'?ev.target!==window:ev.pointerId!==pointer)return;
    if(gesture===token)gesture=null;
    for(const k of ['pointerup','pointercancel','blur'])window.removeEventListener(k,done,true);
   };
   for(const k of ['pointerup','pointercancel','blur'])window.addEventListener(k,done,true);
  },true);
  const priorFx=()=>snapshotFxControls?.(c,i);
  const stamp=(before,token=null)=>{if(before)recordFxControls?.(c,i,before,token);};
  let tune=null,tuneKeyRow=null,scene=null,cutoffView=null,snap=null,museGlass=null,museGraphButton=null,selectedMuseBand=2;
  if(edition){card.dataset.proEdition=edition[3];card.dataset.museV5='';card.classList.add('muse-v5-face');}
  card.style.setProperty('--fx-accent','var(--dub-plugin-primary,#76b6ff)');
  card.dataset.fx=f.type;
  const screws=E('div','fx-screws');screws.setAttribute('aria-hidden','true');
  screws.append(E('i'),E('i'),E('i'),E('i'));card.append(screws);
  if(edition)screws.classList.add('muse-v5-screws');
  const top=E('div','fx-face-top');
  const brand=E('span','fx-brand');brand.textContent=edition?'MIX STAGE PRO · '+edition[2]:'DUB · MIX STAGE';
  const led=control('','Toggle '+displayTitle+' bypass on '+c.name,()=>toggleInsert?toggleInsert(c,i):(f.on=!f.on,sync(),draw()));
  const category=effectCategoryByType?.get(f.type);
  led.className='fx-led'+(f.on?' on':'');led.setAttribute('aria-pressed',String(!f.on));led.style.setProperty('--fx-accent',category?.accent??'var(--dub-plugin-primary,#76b6ff)');
  if(category)led.dataset.effectCategory=category.name;
  led.title=f.on?'Bypass':'Enable';
  if(f.type==='peq'&&!edition)brand.textContent='DUB / PRO EQ';
  const embeddedStrip=Boolean(rack.closest('#viewerStripEffects'));
  const stripHeading=title=>{
   const block=E('div','dub-strip-heading'),number=E('span','dub-strip-insert-number');
   number.textContent='IN '+String(i+1).padStart(2,'0');number.setAttribute('aria-label','Insert '+(i+1));
   block.append(title,number);return block;
  };
  const stripTitle=embeddedStrip&&f.type!=='dubpitch'?stripHeading(brand):null;
  if(stripTitle){brand.textContent=displayTitle;top.append(stripTitle,led);}
  else top.append(brand,led);
  if(edition){
   top.classList.add('muse-v5-main-head');brand.textContent=edition[1];
   const meta=E('span','muse-v5-meta');meta.textContent=edition[2];
   if(f.type!=='peq'&&f.type!=='limiter')(stripTitle??brand).after(meta);
  }
  card.append(top);
  const name=E('strong','fx-card-name');name.textContent=displayTitle;card.append(name);
  const where=E('span','fx-card-where');
  where.textContent=c.name+' · '+channelTag(c)+' · Insert '+(i+1)+(f.on?'':' · bypassed');card.append(where);
  let roomModelKey=-1,roomModel=null;
  const displayParams=()=>{
   if(f.type!=='reverb')return q;
   const size=edition?(q.roomSize??0):0;
   if(roomModelKey!==size){roomModelKey=size;roomModel=reverbRoomModel(size);}
   return {...q,...reverbGridTiming(q,bpm(),meter?.()),roomModel};
  };
  const multiband=f.type==='multiband';
  const disp=E('div','fx-display');if(!multiband)disp.append(centerpiece(f.type,displayParams(),bpm(),sampleRate,embeddedStrip));
  const ro=E('output','fx-readout');if(!multiband)ro.textContent=readout(f.type,displayParams(),bpm());disp.append(ro);
  const source=()=>fxMeterSource(c,i);
  if(multiband){/* Stock three-band face mounted with the shared knob controls below. */}
  else if(f.type==='dubpitch')tune=dubPitchDisplay(E,source,q,set=>setParams(set),()=>f.on,!!edition);
  else if(f.type==='dubcomp')card.append(compressorHistory(E,source,f,q,disp,!edition));
  else if(f.type==='gate'||f.type==='limiter')card.append(dynamicsDisplay(E,source,f,q,!edition,!!edition));
  else{
   const front=f.type==='widener'?widenerImage(E,source,edition?disp:null):disp;
   const cutoffFilter=f.type==='high'||f.type==='low';
   const effect=effectHistory(E,f.type,source,cutoffFilter||f.type==='trim'?null:front,cutoffFilter?()=>q.value:null,!edition&&f.type!=='peq')||front;
   if(f.type==='widener'){front.publishStereo=effect.publishStereo;if(!edition)effect.querySelector('.fx-history-note')?.remove();}
   card.append(effect);
   if(cutoffFilter)cutoffView=effect;
   if(f.type==='peq'){
    const plot=effect.querySelector('.fx-history-overlap'),caption=E('div','dub-eq-spectrum-key');
    const activity=E('output','dub-eq-signal-state');activity.textContent='Play audio on this track';
    for(const [kind,label,tip] of [['before','Before','Signal before EQ, in dBFS'],['curve','EQ curve','Boost or cut, read against the left dB scale'],['after','After','Signal after EQ, in dBFS']]){
     const tag=E('span',kind);tag.textContent=label;tag.title=tip;caption.append(tag);
    }
    if(plot){
     if(embeddedStrip){
      const footer=E('div','dub-eq-strip-legend');footer.append(caption,activity);effect.append(footer);
     }else plot.append(caption,activity);
     effect.eqSignalState=state=>{
     const text=!f.on?'EQ bypassed':state==='signal'?'':state==='silent'?'No signal on this track':'Play audio on this track';
     if(activity.textContent!==text)activity.textContent=text;activity.hidden=!text;
    };}
    const compare=eqComparePanel(E,c,effect,compareProEQ);if(compare)card.append(compare);
   }
  }
  if(edition&&!tune&&f.type!=='peq'&&f.type!=='limiter'){
   const sceneType=edition[3],standaloneSound=['sat','deess'].includes(sceneType);
   const oldGraph=card.querySelector({comp:'.fx-compressor-history',gate:'.fx-dynamics',limiter:'.fx-dynamics',delay:'.fx-effect-history',reverb:'.fx-effect-history',wide:'.fx-effect-history'}[sceneType]??'.fx-display')??disp;
   oldGraph?.classList.add('muse-v5-secondary');
   if(standaloneSound)disp.remove();
   museGlass=E('section','muse-v5-glass muse-original-glass');
   museGlass.dataset.museTool=sceneType;
   const meter=createProSignalReader(source,{waveform:['tune','comp','limiter','gate','sat','deess'].includes(sceneType),preMakeup:sceneType==='comp',wet:['reverb','delay'].includes(sceneType),stereo:sceneType==='wide'});
   const options={muse:true,band:()=>selectedMuseBand,enabled:()=>f.on,releaseLive:meter.release,interval:['comp','wide','delay','tune'].includes(sceneType)?32:sceneType==='deess'?46:96,readLive(){
    const live=meter.read();if(!live)return null;
    const effect=live.effect,p=sceneType==='tune'?effect.readPitch?.():null;
    return {inDb:live.inDb,outDb:live.outDb,wetDb:live.wetDb,stereo:live.stereo,stereoInput:live.stereoInput,stereoMaster:live.stereoMaster,testTone:live.testTone,waves:live.waves,compressionWaves:live.compressionWaves,reductionDb:effect.readReduction?.(),gateOpen:effect.readGateOpen?.(),sibilance:effect.readSibilance?.(),
      detected:p?.inNote,target:p?.targetNote,cents:p?.cents,applied:p?.applied};
   }};
   scene=mountProScene(E,museGlass,sceneType,()=>sceneType==='delay'?{...q,time:delayTempoMs(q,bpm()),tempo:bpm(),note:DELAY_DIVISIONS[q.division]?.[0]}:displayParams(),options);
   scene?.visual.classList.add('muse-v5-scene');
   if(scene){scene.signal.classList.add('muse-v5-hud');if(sceneType==='comp')scene.caption.classList.add('muse-comp-timing');}
   if(tune)tune.show.prepend(museGlass);else top.after(museGlass);
   if(!standaloneSound&&oldGraph){
    museGraphButton=control('Graph','Show measured graph',()=>{
     const show=card.classList.toggle('muse-v5-graph-open');museGraphButton.setAttribute('aria-pressed',String(show));museGraphButton.textContent=show?'Scene':'Graph';
    });
    museGraphButton.className='muse-v5-pill muse-v5-graph-button';museGraphButton.setAttribute('aria-pressed','false');
    top.insertBefore(museGraphButton,led);
   }
  }
  const timing=f.type==='dubcomp'?E('div','fx-timing'):null;if(timing){renderTiming(timing,q,E);(card.querySelector('.fx-comp-plots')||card).append(timing)}
  const knobs=E('div',f.type==='limiter'?'fx-limiter-button-row':'fx-knobs');if(edition)knobs.classList.add('muse-v5-controls');
  const mb=multiband?createMultibandUI(E,source,q,()=>f.on,sampleRate):null;
  if(mb)knobPaints.push(mb.update);
  const defaults=factoryFxParams(f.type,f.edition);
  const params=def.params||[{key:'value',param:def.param,min:def.min,max:def.max,step:def.step,unit:def.unit,init:def.init}];
  const setParams=values=>{
   const before=priorFx();let changed=false;
   if(mb&&('lowCrossover'in values||'highCrossover'in values)){const low=Math.max(100,Math.min(1000,values.lowCrossover??q.lowCrossover));values={...values,highCrossover:Math.max(1.5*low,values.highCrossover??q.highCrossover)};}
   if(f.type==='dubpitch'&&f.followSongKey===true&&['root','scale','noteMask'].some(k=>Object.hasOwn(values,k))){f.followSongKey=false;changed=true;}
   for(const p of params){
    if(!Object.hasOwn(values,p.key))continue;
    const step=f.type==='high'&&p.key==='value'?1:p.step;
    const v=Math.min(p.max,Math.max(p.min,Math.round(Math.round(values[p.key]/step)*step*1e6)/1e6));
    if(v===(def.params?q[p.key]:f.value))continue;
    if(def.params)q[p.key]=v;else q.value=f.value=v;changed=true;
   }
   if(changed){if(def.params)f.value=q[def.params[0].key];else f.value=q.value;stamp(before,gesture);refreshPremiumFx(f);sync(c,i);}
  };
  if(f.type==='dubpitch'){
   const row=E('div','dub-pitch-selects');
   for(const [key,label,choices] of [['root','Key',PITCH_ROOTS],['scale','Scale',PITCH_SCALES]]){
    const wrap=E('label'),tag=E('span'),input=E('select');tag.textContent=label;
    choices.forEach((name,i)=>{const option=E('option');option.value=String(i);option.textContent=name;input.append(option);});
    const paint=()=>{input.value=String(q[key]);};
    paint();knobPaints.push(paint);input.onchange=()=>setParams({[key]:Number(input.value)});
    wrap.append(tag,input);row.append(wrap);
   }
   if(tuneKeySources){
    const {picker,feedback}=tuneKeyPicker(E,()=>tuneKeySources(c),setParams,autoTuneKey,()=>followTuneSongKey(c,i,f),()=>f.followSongKey===true);
    knobPaints.push(picker.refreshSongKey);row.append(picker,feedback);
   }
   const pitchRange=E('label','tune-voice-range'),rangeName=E('span'),rangeInput=E('select'),rangeHint=E('small','tune-range-help');
   rangeName.textContent='Voice Range';rangeInput.setAttribute('aria-label','Voice Range');
   ['Auto','High Voice'].forEach((name,i)=>{const o=E('option');o.value=String(i);o.textContent=name;rangeInput.append(o);});
   rangeHint.style.gridColumn='1 / -1';
   const showRange=()=>{const n=q.pitchRange===1?1:0;rangeInput.value=String(n);rangeHint.textContent=edition?'Voice detection: '+PITCH_LIMITS[n].join('–')+' Hz':(n?'For very high singing. ':'Standard vocal range. ')+'Detects '+PITCH_LIMITS[n].join('–')+' Hz. If no note is clear, Tune waits.';};
   showRange();knobPaints.push(showRange);rangeInput.onchange=()=>setParams({pitchRange:Number(rangeInput.value)});
   pitchRange.append(rangeName,rangeInput);row.append(pitchRange,rangeHint);
   tuneKeyRow=row;
  }
  if(f.type==='dubdelay'){
   const wrap=E('label','fx-knob-wrap delay-tempo-controls'),lab=E('span','fx-knob-label'),val=E('output','fx-knob-value'),select=E('select'),free=E('input');
   lab.textContent='Tempo';select.setAttribute('aria-label',displayTitle+' tempo division');
   DELAY_DIVISIONS.forEach(([name],i)=>{const choice=E('option');choice.value=String(i);choice.textContent=name;select.append(choice);});
   free.type='number';free.min=30;free.max=1500;free.step=5;free.setAttribute('aria-label',displayTitle+' free delay milliseconds');
   select.onchange=()=>setParams({division:+select.value});
   free.onchange=()=>{if(Number.isFinite(free.valueAsNumber))setParams({time:free.valueAsNumber});else free.value=String(q.time);};
   const paint=()=>{
    select.value=String(q.division);free.hidden=!!q.division;if(document.activeElement!==free)free.value=String(q.time);
    const ms=delayTempoMs(q,bpm());val.textContent=q.division?(+bpm().toFixed(2))+' BPM · '+(+ms.toFixed(1))+' ms':'Milliseconds';
    wrap.dataset.delayMs=String(ms);
   };
   paint();knobPaints.push(paint);wrap.append(lab,select,free,val);knobs.append(wrap);
   if(!edition){
    const rail=E('div','delay-tempo-rail'),dot=E('i');rail.setAttribute('aria-hidden','true');rail.append(dot);disp.append(rail);
    const railPaint=()=>{rail.style.setProperty('--echo-period',delayTempoMs(q,bpm())+'ms');rail.dataset.running=String(f.on&&q.wetLevel>0);};
    railPaint();knobPaints.push(railPaint);
   }
  }
  let paintNodes;
  if(f.type==='graphicEq'){
   const bank=E('div','fx-graphic-bank');bank.setAttribute('aria-label','Graphic EQ faders');
   for(const p of params){
    const wrap=E('label','fx-graphic-band'),name=E('span'),val=E('output'),slider=E('input','fx-graphic-slider');
    name.textContent=p.param;slider.type='range';slider.min=p.min;slider.max=p.max;slider.step=p.step;
    slider.setAttribute('aria-label',(p.param.endsWith('k')?p.param.slice(0,-1)+' kHz':p.param+' Hz')+' band gain');slider.setAttribute('orient','vertical');
    const paint=()=>{const value=q[p.key],at=(p.max-value)/(p.max-p.min)*100;
     slider.value=value;val.textContent=String(value);slider.setAttribute('aria-valuetext',value+' dB');
     slider.style.setProperty('--band-start',Math.min(50,at)+'%');slider.style.setProperty('--band-end',Math.max(50,at)+'%');
     wrap.dataset.gain=value===0?'flat':value>0?'boost':'cut';};
    slider.oninput=()=>setParams({[p.key]:+slider.value});bindFxReset(slider,()=>setParams({[p.key]:defaults[p.key]}));
    knobPaints.push(paint);paint();wrap.append(val,slider,name);bank.append(wrap);
   }
   card.append(bank);
  }else if(f.type==='nodeEq'||f.type==='peq'){
   const bands=f.type==='peq'?PRO_EQ_BANDS:NODE_BANDS;
   const fieldKey=(key,suffix)=>bandParam(bands.find(b=>b.key===key),suffix);
   let selected=bands[2].key;
   const editor=E('div','fx-node-editor dub-eq-controls'),bank=E('div','dub-eq-bank'),fields=E('div','fx-node-fields');
   const buttons=new Map();bank.setAttribute('role','group');bank.setAttribute('aria-label','EQ bands');
   for(const [i,b] of bands.entries()){
    const btn=control('',EQ_BAND_NAMES[i]+' band',()=>{selected=b.key;paintNodes();});
    btn.type='button';btn.className='dub-eq-band';btn.style.setProperty('--band',EQ_BAND_COLORS[i]);
    const title=E('span'),value=E('output');title.textContent=(i+1)+'  '+EQ_BAND_NAMES[i];
    let secondary,bandGain;
    if(f.type==='peq'){
     const dot=E('span','dub-eq-chip-number');dot.textContent=String(i+1);
     secondary=E('span','dub-eq-chip-frequency');bandGain=E('span','dub-eq-chip-gain');value.append(secondary,bandGain);
     title.textContent=EQ_BAND_NAMES[i];title.className='dub-eq-chip-label';btn.append(dot,title,value);
    }else btn.append(title,value);
    buttons.set(b.key,[btn,value,secondary,bandGain]);bank.append(btn);
   }
   const pro=f.type==='peq',bandPower=E('button','dub-eq-power'),inspTitle=E('strong'),inspShape=E('span'),shapeButtons=[];
   if(pro){
    const heading=E('div','dub-eq-inspector-title'),shapes=E('div','dub-eq-shapes');
    heading.append(inspTitle,inspShape);shapes.setAttribute('role','group');shapes.setAttribute('aria-label','Filter shape');
    const icons=['M2 14h4q3 0 6-7 3 7 6 7h4','M2 7h7q3 0 6 7h7','M2 14h7q3 0 6-7h7','M2 7h9q5 0 11 13','M2 20Q8 7 13 7h9','M2 7h4q3 0 6 12 3-12 6-12h4','M2 20q6 0 8-11 2-4 4 0 2 11 8 11'];
    PRO_EQ_SHAPES.forEach(([,name],i)=>{
     const b=E('button');b.type='button';b.title=name;b.setAttribute('aria-label',name+' filter');
     const icon=svgEl('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});
     icon.append(svgEl('path',{d:icons[i],fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round'}));b.append(icon);
     b.onclick=()=>setParams({[selected+'Shape']:i});shapeButtons.push(b);shapes.append(b);
    });
    bandPower.type='button';bandPower.onclick=()=>setParams({[selected+'Enabled']:q[selected+'Enabled']===0?1:0});
    const actions=E('div','dub-eq-band-actions');actions.append(bandPower,eqBandHoldButton(E,compareProEQ,c,i,()=>({hz:q[fieldKey(selected,'Hz')],q:q[fieldKey(selected,'Q')]??1})));
    const expanded=!!rack.closest('#pluginWindows');
    if(expanded)card.classList.add('dub-eq-expanded');
    editor.append(heading,shapes,fields,actions);
    card.append(bank);
   }else editor.append(bank,fields);
   card.append(editor);
   const inputs=new Map(),dialReadout=pro&&!!rack.closest('#viewerStripEffects');
   for(const [suffix,label,unit] of [['Hz','Frequency','Hz'],['','Gain','dB'],['Q','Bandwidth Q','']]){
    const wrap=E('div','fx-node-control'),name=E('span','fx-knob-label'),input=E(dialReadout?'output':'input'),knob=E('button','fx-knob');
    const getParam=()=>params.find(p=>p.key===fieldKey(selected,suffix));
    const range=p=>[p.min,suffix==='Hz'?Math.max(p.min,Math.min(p.max,Math.floor(sampleRate*.49))):p.max];
    const norm=(v,min,max)=>suffix==='Hz'?Math.log(v/min)/Math.log(max/min):(v-min)/(max-min);
    const unnorm=(t,min,max)=>suffix==='Hz'?min*(max/min)**t:min+(max-min)*t;
    const set=(p,v)=>{const [min,max]=range(p);setParams({[p.key]:Math.min(max,Math.max(min,v))});};
    name.textContent=label;if(!dialReadout)input.type='number';input.setAttribute('aria-label',label);
    knob.type='button';const indicator=E('span','fx-knob-indicator'),scale=E('span','fx-knob-scale');indicator.setAttribute('aria-hidden','true');scale.setAttribute('aria-hidden','true');knob.append(scale,indicator);knob.setAttribute('role','slider');knob.setAttribute('aria-label',def.title+' '+label+' knob');
    const bar=E('span','fx-knob-progress-arc');bar.setAttribute('aria-hidden','true');const paintDialArc=mountFxDragRing(bar);knob.prepend(bar);
    if(!dialReadout)input.onchange=()=>{const p=getParam();if(p&&input.value!==''&&Number.isFinite(input.valueAsNumber))set(p,input.valueAsNumber);paintNodes()};
    knob.onpointerdown=e=>{
     if(e.button!==0||!e.isPrimary)return;
     const p=getParam();if(!p)return;
     const [min,max]=range(p),t0=norm(q[p.key],min,max),x=e.clientX,y=e.clientY,id=e.pointerId;
     knob.setPointerCapture(id);
     knob.onpointermove=v=>{if(v.pointerId===id){if(Math.hypot(v.clientX-x,v.clientY-y)>2)knob.dataset.fxDragging='true';const delta=(y-v.clientY+(v.clientX-x)*.36)/(v.shiftKey?520:155);set(p,unnorm(Math.max(0,Math.min(1,t0+delta)),min,max));}};
     knob.onlostpointercapture=()=>{delete knob.dataset.fxDragging;knob.onpointermove=null;};
    };
    knob.onkeydown=e=>{
     const p=getParam();if(!p)return;
     const [min,max]=range(p),delta={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[e.key];
     if(delta!==undefined||e.key==='Home'||e.key==='End'){
      e.preventDefault();set(p,e.key==='Home'?min:e.key==='End'?max:q[p.key]+delta*p.step);
     }
    };
    bindFxReset(knob,()=>{const p=getParam();if(p)set(p,defaults[p.key]);});
    const value=E(dialReadout?'div':'label','fx-node-value');value.append(input,unit);
    wrap.append(name,knob,value);fields.append(wrap);inputs.set(suffix,[wrap,input,knob,range,norm,unit,paintDialArc]);
   }
   paintNodes=()=>{
    selectedMuseBand=bands.findIndex(b=>b.key===selected);
    const color=EQ_BAND_COLORS[bands.findIndex(b=>b.key===selected)];
    editor.style.setProperty('--fx-accent',color);
    const band=bands.find(x=>x.key===selected),mode=pro?eqShape(band,q):band.type;
    if(pro){
     inspTitle.textContent='Band '+(bands.indexOf(band)+1);inspShape.textContent=PRO_EQ_SHAPES.find(x=>x[0]===mode)?.[1]??mode;
     shapeButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===q[selected+'Shape'])));
     const bypassed=q[selected+'Enabled']===0;
     bandPower.textContent=bypassed?'Enable band':'Bypass band';
     bandPower.title=bypassed?'Band bypassed — click to enable':'Band enabled — click to bypass';
     bandPower.setAttribute('aria-pressed',String(bypassed));
    }
    for(const [key,[btn,val,secondary,bandGain]] of buttons){
     btn.setAttribute('aria-pressed',String(key===selected));
     btn.classList.toggle('dub-eq-band-muted',q[key+'Enabled']===0);
     const t=pro?eqShape(bands.find(b=>b.key===key),q):null;
     const hz=fmt(q[fieldKey(key,'Hz')],'Hz'),gain=t&&!eqHasGain(t)?PRO_EQ_SHAPES.find(x=>x[0]===t)[1]:fmt(q[key],'dB');
     if(pro){secondary.textContent=hz+' · ';bandGain.textContent=gain;btn.title=EQ_BAND_NAMES[bands.findIndex(b=>b.key===key)]+' · '+hz+' · '+gain;}
     else val.textContent=hz+' · '+gain;
    }
    for(const [suffix,[wrap,input,knob,range,norm,unit,paintDialArc]] of inputs){const p=params.find(p=>p.key===fieldKey(selected,suffix));const unavailable=!p||pro&&(suffix==='Q'&&!eqHasQ(mode)||suffix===''&&!eqHasGain(mode));
     wrap.hidden=unavailable&&!dialReadout;
     wrap.toggleAttribute('data-unavailable',unavailable);
     knob.disabled=unavailable;
     if(unavailable&&dialReadout){input.textContent='—';knob.removeAttribute('aria-valuenow');knob.setAttribute('aria-valuetext','Not used by this filter shape');continue;}
     if(!p)continue;
     const [min,max]=range(p),value=Math.max(min,Math.min(max,q[p.key])),t=norm(value,min,max);
     if(dialReadout)input.textContent=String(q[p.key]);
     else{input.min=min;input.max=max;input.step=p.step;input.value=q[p.key];}
     knob.style.setProperty('--p',t.toFixed(3));knob.style.setProperty('--turn',(-135+t*270)+'deg');paintDialArc(t);
     knob.setAttribute('aria-valuemin',min);knob.setAttribute('aria-valuemax',max);
     knob.setAttribute('aria-valuenow',value);knob.setAttribute('aria-valuetext',String(value)+(unit?' '+unit:''));
    }
    shapeDubEqHandles(disp.querySelector('.dub-eq-plot'));
    for(const node of disp.querySelectorAll('[data-eq-node]'))node.classList.toggle('selected',node.dataset.eqNode===selected);
   };
   disp.addEventListener('pointerdown',e=>{
    const node=e.target.closest('[data-eq-node]');if(!node||e.button!==0)return;
    const inverse=disp.querySelector('svg')?.getScreenCTM()?.inverse();if(!inverse)return;
    selected=node.dataset.eqNode;paintNodes();
    const xy=event=>new DOMPoint(event.clientX,event.clientY).matrixTransform(inverse);
    const start=xy(e),bandKey=selected,f0=q[fieldKey(bandKey,'Hz')],g0=q[bandKey],id=e.pointerId;
    e.preventDefault();disp.setPointerCapture(id);
    const move=event=>{
     if(event.pointerId!==id)return;
     const p=xy(event),{hi,span}=eqAxes(sampleRate);
     const values={[fieldKey(bandKey,'Hz')]:Math.min(hi,f0*Math.exp((p.x-start.x)/(EQ_R-EQ_L)*span))};
     if(!pro||eqHasGain(eqShape(bands.find(b=>b.key===bandKey),q)))values[bandKey]=g0-(p.y-start.y)*2*EQ_RANGE/(EQ_BOT-EQ_TOP);
     setParams(values);
    };
    const done=event=>{if(event.pointerId!==id)return;disp.removeEventListener('pointermove',move);disp.removeEventListener('lostpointercapture',done);};
    disp.addEventListener('pointermove',move);disp.addEventListener('lostpointercapture',done);
   });
   disp.addEventListener('dblclick',e=>{const key=e.target.closest('[data-eq-node]')?.dataset.eqNode;if(key)setParams({[key]:0});});
   if(pro)disp.addEventListener('wheel',e=>{
    const node=e.target.closest('[data-eq-node]');if(!node)return;
    const band=bands.find(b=>b.key===node.dataset.eqNode),key=bandParam(band,'Q');
    if(!eqHasQ(eqShape(band,q)))return;
    e.preventDefault();selected=band.key;setParams({[key]:q[key]*Math.exp(Math.sign(e.deltaY)*-.12)});paintNodes();
   },{passive:false});
   paintNodes();requestAnimationFrame(()=>shapeDubEqHandles(disp.querySelector('.dub-eq-plot')));
  }
  const deess=f.type==='proDeEsser',deessMore=deess?E('details','dub-deess-more'):null,deessAdvanced=deess?E('div','dub-deess-advanced muse-v5-controls'):null;
  if(f.type!=='peq'&&f.type!=='nodeEq'&&f.type!=='graphicEq')for(const p of (f.type==='limiter'?[params[2],params[0],params[1]]:f.type==='proDeEsser'?[params[2],params[0],params[1],params[3]]:f.type==='reverb'?(['mix',...(edition?['roomSize']:[]),'decay','predelay','lowDamp','wetTrim','highDamp'].map(key=>params.find(p=>p.key===key)).filter(Boolean)):f.type==='dubdelay'?[params[2],params[3],params[5],params[1],params[4]]:f.type==='dubpitch'?['speed','amount','humanize','tolerance'].map(key=>params.find(x=>x.key===key)):params)){
   if(deess&&p.key==='adaptive'||f.type==='reverb'&&['preDivision','decayDivision'].includes(p.key))continue;
   const label=multiband?p.param.replace(/^(Low|Mid|High)\s+(?!(?:Crossover))/i,''):f.type==='limiter'&&p.key==='inputGain'?'Gain':deess?(p.key==='range'?'Amount':p.key==='frequency'?'Focus':p.param):p.param;
   const wrap=E('div','fx-knob-wrap'),lab=E('span','fx-knob-label');wrap.dataset.param=p.key;lab.textContent=label;
   let paintDragRing=null;
   const knobValue=(v)=>p.key==='roomSize'&&v===0?'Legacy':f.type==='dubdelay'&&p.key==='tone'&&v===DELAY_TONE_OFF?'Off':fmt(v,p.unit);
   const val=E('output','fx-knob-value');val.textContent=knobValue(q[p.key]??f.value);
   const knob=E('button','fx-knob');knob.type='button';
   if(mb&&/(Attack|Release)$/.test(p.key))knob.title='Time to reach 90% of a sustained gain change.';
   if(f.type==='dubcomp'&&['attack','release'].includes(p.key))
    knob.title=(p.key==='attack'?'Attack':'Release')+': time to reach 90% of a sustained gain change.';
   if(f.type==='gate'&&['attack','release'].includes(p.key))
    knob.title=(p.key==='attack'?'Attack: time to complete 63% of the opening gain change.':'Release: time to complete 63% of the closing gain change after Hold.')+' About 2.3 times this setting completes 90%.';
   if(f.type==='gate'&&p.key==='hold')knob.title='Hold: time the gate stays open after the detected signal drops below Threshold.';
   if(f.type==='dubdelay'&&p.key==='tone')knob.title='High Cut affects the wet echoes only. Turn fully clockwise for Off.';
   if(f.type==='reverb'&&p.key==='decay')knob.title='Decay: time for wet energy to fall by 60 dB, independent of Room Size.';
   if(f.type==='dubpitch'&&p.key==='amount')knob.title='Amount 0 passes audio through with no added delay. Active correction uses about 25 ms of buffering.';
   const indicator=E('span','fx-knob-indicator'),scale=E('span','fx-knob-scale');indicator.setAttribute('aria-hidden','true');scale.setAttribute('aria-hidden','true');knob.append(scale,indicator);
   const logCutoff=f.type==='high'&&p.key==='value';
   const position=v=>logCutoff?Math.log(v/p.min)/Math.log(p.max/p.min):(v-p.min)/(p.max-p.min);
   const fraction=v=>Math.max(0,Math.min(1,v));
    const syncKey=f.type==='reverb'?(p.key==='predelay'?'preDivision':p.key==='decay'?'decayDivision':null):null;
   const tempoPick=syncKey?E('select','reverb-grid-pick'):null;
   if(tempoPick){
    const choices=syncKey==='preDivision'?REVERB_PRE_DIVISIONS:REVERB_DECAY_DIVISIONS;
    tempoPick.setAttribute('aria-label',displayTitle+' '+label+' sync');
    for(const [i,[name]] of choices.entries()){const o=E('option');o.value=String(i);o.textContent=name;tempoPick.append(o);}
    tempoPick.onchange=()=>setParams({[syncKey]:+tempoPick.value});
   }
   const paint=()=>{
    const synced=!!(tempoPick&&q[syncKey]),effective=synced?displayParams()[p.key]:q[p.key]??f.value;
    const fractionNow=fraction(position(effective));
    knob.style.setProperty('--p',fractionNow.toFixed(3));knob.style.setProperty('--turn',(-135+270*fractionNow)+'deg');paintDragRing?.(fractionNow);
    knob.setAttribute('aria-valuenow',fractionNow===1?Math.min(p.max,effective):effective);
    knob.setAttribute('aria-valuetext',knobValue(effective)+(synced?' (grid synced)':''));
    val.textContent=knobValue(effective);
    if(tempoPick){tempoPick.value=String(q[syncKey]);knob.disabled=synced;wrap.dataset.gridSynced=String(synced);wrap.dataset.effectiveTime=String(effective);}
   };
   knob.setAttribute('role','slider');knob.setAttribute('aria-label',displayTitle+' '+(mb&&!p.key.endsWith('Crossover')?p.key[0].toUpperCase()+p.key.match(/^(low|mid|high)/)[0].slice(1)+' '+label:label));
   knob.setAttribute('aria-valuemin',p.min);knob.setAttribute('aria-valuemax',p.max);
   const set=v=>setParams({[p.key]:v});
   const init=defaults[p.key];
   bindFxReset(knob,()=>set(init));
   if(p.key==='roomSize')knob.title='Room Size adjusts modeled early reflections, not tail decay. Zero preserves the legacy room. Double-click or 0 to reset.';
   if(f.type==='dubcomp'&&p.key==='threshold'){
    const field=disp.closest('.fx-comp-overlay'),wave=field.querySelector('canvas');
    field.addEventListener('pointerdown',ev=>{
     if(ev.button!==0||!ev.isPrimary||ev.target.closest('[data-threshold-grab]')||q.threshold>=0)return;
     const r=wave.getBoundingClientRect(),lanes=1;
     const h=(r.height-17)/lanes,y=ev.clientY-r.top;
     const lane=Math.max(0,Math.min(lanes-1,Math.floor((y-4)/h))),mid=r.top+4+h*(lane+.5),extent=(h/2-5)*.78;
     const sign=ev.clientY<mid?-1:1,amp=10**(q.threshold/20);
     if(extent<=0||Math.abs(ev.clientY-(mid+sign*amp*extent))>12)return;
     const id=ev.pointerId,y0=ev.clientY;ev.preventDefault();field.setPointerCapture(id);
     const move=e=>{if(e.pointerId===id)set(20*Math.log10(Math.max(.001,amp+sign*(e.clientY-y0)/extent)));};
     const done=e=>{if(e.pointerId!==id)return;field.removeEventListener('pointermove',move);field.removeEventListener('lostpointercapture',done);};
     field.addEventListener('pointermove',move);field.addEventListener('lostpointercapture',done);
    });
    disp.addEventListener('pointerdown',ev=>{
     if(ev.button!==0||!ev.target.closest('[data-threshold-grab]'))return;
     const svg=disp.querySelector('svg'),matrix=svg?.getScreenCTM();if(!matrix)return;
     const inverse=matrix.inverse(),id=ev.pointerId,local=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse).x;
     const x0=local(ev),start=q.threshold;
     ev.preventDefault();disp.setPointerCapture(id);
     const move=e=>{if(e.pointerId===id)set(start+60*(local(e)-x0)/244)};
     const done=e=>{if(e.pointerId!==id)return;disp.removeEventListener('pointermove',move);disp.removeEventListener('lostpointercapture',done)};
     disp.addEventListener('pointermove',move);disp.addEventListener('lostpointercapture',done);
    });
   }
   const widenerMarker=!!edition&&f.type==='widener'&&p.key==='width'&&!!rack.closest('#viewerStripEffects');
   const limiterMarker=f.type==='limiter',meterDrag=widenerMarker||limiterMarker;
   {const bar=E('span',widenerMarker?'fx-width-level':limiterMarker?'fx-limiter-level-arc':'fx-knob-progress-arc');bar.setAttribute('aria-hidden','true');paintDragRing=mountFxDragRing(bar);knob.prepend(bar);}
   knob.addEventListener('pointerdown',ev=>{knob.setPointerCapture(ev.pointerId);
    const y0=ev.clientY,x0=ev.clientX,v0=q[p.key]??f.value,range=p.max-p.min,start=position(v0);
    let axis;
    const move=e=>{
     if(e.pointerId!==ev.pointerId)return;
     const dx=e.clientX-x0,dy=y0-e.clientY;
     if(Math.hypot(dx,dy)>2){
      knob.dataset.fxDragging='true';
      if(meterDrag)knob.dataset[widenerMarker?'widenerDrag':'limiterDrag']='true';
     }
     if(f.type==='widener'&&!axis&&Math.hypot(dx,dy)>3)axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
     const delta=(axis==='x'?dx:dy)/(logCutoff&&e.shiftKey?560:140);
     set(logCutoff?p.min*(p.max/p.min)**fraction(start+delta):v0+delta*range);
    };
    const up=()=>{delete knob.dataset.fxDragging;delete knob.dataset.widenerDrag;delete knob.dataset.limiterDrag;knob.removeEventListener('pointermove',move);knob.removeEventListener('pointerup',up);knob.removeEventListener('pointercancel',up);knob.removeEventListener('lostpointercapture',up);};
    knob.addEventListener('pointermove',move);knob.addEventListener('pointerup',up);knob.addEventListener('pointercancel',up);knob.addEventListener('lostpointercapture',up);});
   knob.addEventListener('keydown',ev=>{
    if(ev.key==='ArrowUp'||ev.key==='ArrowRight'){set((q[p.key]??f.value)+p.step);ev.preventDefault();}
    if(ev.key==='ArrowDown'||ev.key==='ArrowLeft'){set((q[p.key]??f.value)-p.step);ev.preventDefault();}
    if(ev.key==='Home'||ev.key==='End'){set(ev.key==='Home'?p.min:p.max);ev.preventDefault();}});
   knobPaints.push(paint);paint();wrap.append(knob,lab,val);if(tempoPick)wrap.append(tempoPick);(mb?(p.key.endsWith('Crossover')?mb.crossovers:mb.bands.get(p.key.match(/^(low|mid|high)/)?.[0])):deess&&['threshold','release'].includes(p.key)?deessAdvanced:knobs).append(wrap);
  }
  if(mb)card.append(mb.shell);else if(!tune)card.append(knobs);
  if(deess){
   const more=E('summary');more.textContent='Advanced';
   const mode=control('','Toggle automatic sibilance threshold',()=>setParams({adaptive:q.adaptive===1?0:1}));
   mode.className='dub-deess-threshold-mode';
   const paintMode=()=>{const active=q.adaptive===1;mode.textContent=active?'Auto threshold':'Manual threshold';mode.setAttribute('aria-pressed',String(active));};
   knobPaints.push(paintMode);paintMode();deessMore.append(more,mode,deessAdvanced);card.append(deessMore);
  }
  const foot=actionFooter||E('div','fx-face-foot');
  const type=f.type,proTune=type==='dubpitch'&&!!edition,presets=proTune?{Snap:PRO_TUNE_SNAP,...PRESETS[type],'Hard Tune':PRO_TUNE_HARD}:PRESETS[type]||{},sel=E('select','fx-preset');
  sel.setAttribute('aria-label',def.title+' preset');
  sel.title=PRESET_TIPS[type]??'Starting points. Audition at matched loudness.';
  const savedId=n=>'saved:'+n;
  const getPresets=()=>new Map([...Object.entries(presets).map(([n,p])=>['factory:'+n,[n,p]]),...customPresets(type).map(p=>[savedId(p.name),[p.name,p.params]])]);
  let menuSignature='';
  const refreshMenu=()=>{
   const option=(value,label)=>{const o=E('option');o.value=value;o.textContent=label;return o;};
   const prompt=option('','Preset');prompt.disabled=true;
   const custom=option('__save','Save Custom…');
   const mapped=getPresets(),choice=presetChoice.get(f);
   const signature=JSON.stringify(Array.from(mapped,([value,[name]])=>[value,name]));
   if(signature!==menuSignature){
    const factory=E('optgroup'),saved=E('optgroup');factory.label='Factory starting points';saved.label='Your presets';
    for(const [value,[name]] of mapped)(value.startsWith('factory:')?factory:saved).append(option(value,name));
    sel.replaceChildren(prompt,factory,...(saved.children.length?[saved]:[]),custom);
    menuSignature=signature;
   }
   sel.value=choice?.type===type&&mapped.has(choice.name)?choice.name:'';
  };
  const normalized=(p,v)=>Number.isFinite(v)?Math.min(p.max,Math.max(p.min,v)):q[p.key];
  refreshMenu();sel.onfocus=refreshMenu;
  sel.onchange=()=>{
   const value=sel.value;if(!value)return;
   if(value==='__save'){
    refreshMenu();
    const settings=Object.fromEntries(params.map(p=>[p.key,normalized(p,q[p.key])]));
    namePreset(E,def,name=>{
     const entries=customPresets(type),same=n=>n.toLowerCase()===name.toLowerCase();
     if(Object.keys(presets).some(same)||entries.some(p=>same(p.name)))throw Error('That preset name is already in use. Choose another.');
     try{localStorage.setItem(presetKey(type),JSON.stringify([...entries,{name,params:settings}]));}
     catch{throw Error('This browser could not save the preset.');}
     presetChoice.set(f,{type,name:savedId(name),params:settings});
     for(const view of fxViews.get(f)??[])view.refreshPresets?.();
    },sel);
    return;
   }
   const preset=getPresets().get(value)?.[1];if(!preset)return;
   const before=priorFx(),picked=fxParams(type,{params:preset,value:preset.value});
   const customPitch=type==='dubpitch'&&value.startsWith('saved:');
   if(customPitch)f.followSongKey=false;
   for(const p of params)if(type!=='dubpitch'||customPitch||!['root','scale','noteMask','pitchRange'].includes(p.key))q[p.key]=normalized(p,picked[p.key]);
   f.value=def.params?q[def.params[0].key]:q.value;
   presetChoice.set(f,{type,name:value,params:Object.fromEntries(params.map(p=>[p.key,q[p.key]]))});
   stamp(before);refreshPremiumFx(f);sync(c,i);
  };
  foot.append(sel);
  const reset=control('Reset','Reset '+def.title+' to defaults',()=>{
   const before=priorFx();presetChoice.delete(f);refreshMenu();
   if(type==='dubpitch')f.followSongKey=false;
   Object.assign(q,defaults);
   f.value=def.params?q[def.params[0].key]:q.value;stamp(before);refreshPremiumFx(f);sync(c,i);});
  reset.className='fx-mini';
  const controls=control('Controls','Open all '+def.title+' controls on '+c.name,()=>showSlot(c,'insert',i));
  controls.className='fx-mini';
  if(tune){
   card.classList.add('tune-river-card');
   if(proTune)card.classList.add('tune-pro-card');
   name.remove();where.remove();top.remove();
   const topbar=pitchChrome?.head??E('div','tune-river-top');
   const title=E('strong','tune-river-brand'),tag=E('span'),topActions=E('div','tune-river-actions');
   title.append('DUB ',tag);tag.textContent=edition?'TUNE PRO':'TUNE';
   const state=riverComparisons.get(f)??{index:0,slots:[null,null]};riverComparisons.set(f,state);
   const compare=control(state.index?'B':'A','Switch Dub Tune A/B settings',()=>{
    const next=1-state.index;
    state.slots[state.index]=Object.fromEntries(params.map(p=>[p.key,q[p.key]]));
    if(state.slots[next])setParams(state.slots[next]);
    state.index=next;compare.textContent=next?'B':'A';compare.setAttribute('aria-pressed',String(!!next));
   });
   compare.className='tune-river-ab';compare.setAttribute('aria-pressed',String(!!state.index));
   const more=E('div','tune-river-more'),summary=E('button','tune-river-more-toggle'),tray=E('div','tune-river-menu');
   const toggleMore=open=>{more.toggleAttribute('open',open);summary.setAttribute('aria-expanded',String(open));};
   summary.type='button';toggleMore(false);summary.onclick=()=>toggleMore(!more.hasAttribute('open'));
   summary.textContent='More';more.append(summary,tray);tray.append(...(proTune?[]:[tune.actions]),reset,...(pitchChrome?.extras??[]));
   tray.addEventListener('click',event=>{if(event.target.closest('button'))toggleMore(false);});
   if(proTune){
    // Advanced controls stay in the existing menu, without resizing the stock four dials.
    for(const [key,label,title] of [['transition','Transition (ms)','0 links note transitions to Retune; higher values slow target-note changes.'],['vibrato','Vibrato (%)','0 preserves the original tuning behavior; higher values retain more pitch variation.']]){
     const p=params.find(p=>p.key===key),wrap=E('label'),input=E('input');wrap.textContent=label+' ';input.type='number';input.min=p.min;input.max=p.max;input.step=p.step;input.title=title;input.setAttribute('aria-label',label);
     const paint=()=>{if(document.activeElement!==input)input.value=String(q[key]);};
     input.onchange=()=>{if(Number.isFinite(input.valueAsNumber))setParams({[key]:input.valueAsNumber});paint();};
     paint();knobPaints.push(paint);wrap.append(input);tray.append(wrap);
    }
    snap=control('Snap','Apply fast, full pitch correction',()=>setParams(PRO_TUNE_SNAP));
    snap.className='tune-river-snap';snap.title='Fast, full pitch correction. Keeps the selected key and scale.';
    const paintSnap=()=>snap.setAttribute('aria-pressed',String(Object.entries(PRO_TUNE_SNAP).every(([k,v])=>q[k]===v)));
    knobPaints.push(paintSnap);paintSnap();topActions.append(snap);
   }
   if(museGraphButton)topActions.append(museGraphButton);
   topActions.append(compare,led,more);
   if(pitchChrome&&!pitchChrome.embedded)topActions.append(pitchChrome.close);
   if(pitchChrome){title.id=pitchChrome.title.id;topbar.hidden=false;topbar.classList.add('tune-river-top');}
   topbar.replaceChildren(embeddedStrip?stripHeading(title):title,sel,topActions);
   if(!pitchChrome)card.append(topbar);
   if(edition)topbar.classList.add('muse-v5-tune-head');
   const body=E('div','tune-river-body'),rail=E('div','tune-river-rail');
   rail.append(tuneKeyRow,knobs);
   if(proTune){
    body.append(rail);
    const row=E('div','tune-pro-note-tools');row.append(tune.actions,tune.status);
    tune.show.replaceChildren(tune.notes,body,row,tune.piano);
   }else{
    body.append(tune.trace,rail);
    tune.show.replaceChildren(...(museGlass?[museGlass]:[]),tune.notes,body,tune.piano,tune.status);
   }
   card.append(tune.show);
  }else{
   foot.append(reset);if(!single)foot.append(controls);if(!actionFooter)card.append(foot);
  }
  grid.append(card);
  let views=fxViews.get(f);if(!views){views=new Set();fxViews.set(f,views);}
  for(const v of views)if(!v.card.isConnected)views.delete(v);
  views.add({card,type,refreshPresets:refreshMenu,refresh(){
   if(!def.params)q.value=f.value;
   for(const paint of knobPaints)paint();
   const chosen=presetChoice.get(f);
   if(chosen?.type===type&&chosen.params&&Object.entries(chosen.params).some(([k,v])=>q[k]!==v))presetChoice.delete(f);
   const choice=presetChoice.get(f);sel.value=choice?.type===type?choice.name:'';
   if(cutoffView)cutoffView.refreshCutoff?.();
   else if(!multiband&&type!=='widener'&&!['proSaturation','proDeEsser'].includes(type))disp.firstElementChild?.replaceWith(centerpiece(type,displayParams(),bpm(),sampleRate,embeddedStrip));
   scene?.update();paintNodes?.();if(!multiband)ro.textContent=readout(type,displayParams(),bpm());if(timing)renderTiming(timing,q,E);
  }});
 }
}

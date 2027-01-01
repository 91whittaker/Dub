// Read-only taps: a single bounded measurement loop serves all visible histories.
import {measureStereoImage} from './stereo-image.js';
const HISTORY=4000,INTERVAL=64,SIZE=2048,FLOOR=-80;
const cyan='#76dafa',warm='#ffbe8d',green='#92efb5',violet='#d1a8ff';
const pearlInk={[cyan]:'#145983',[warm]:'#865309',[green]:'#087048',[violet]:'#69389e','#b3cbfa':'#3a5687'};
// Distinct colors and line styles stay readable on both face finishes.
const FILTER_COLORS={
 glass:{before:'#9eb7dc',after:'#69aaff',fill:'#69aaff29'},
 pearl:{before:'#4d6294',after:'#155fbd',fill:'#155fbd24'}
};
const pluginSpectra={warm:['#ffc078','#965315'],heat:['#b8de55','#39751c'],rainbow:['#5db9d5','#166989']};
export function spectrumInk(pearl){
 const base=FILTER_COLORS[pearl?'pearl':'glass'],p=globalThis.document?.documentElement?.dataset?.universalPalette??'blue',other=pluginSpectra[p]?.[pearl?1:0];
 return other?{...base,after:other,fill:other+'29'}:base;
}
// Shared cutoff chart styling. The caller supplies measured data and axis coordinates.
export const cutoffChartStyle=pearl=>({
 ...spectrumInk(pearl), reducedFill:pearl?'#42bccb35':'#45dfff24', minor:pearl?'#40546a16':'#b5c9de14',
 major:pearl?'#40546a36':'#b5c9de35',
 axis:pearl?'#334b66':'#afc5dc', guide:pearl?'#006b90':'#64deff',
 guideLabel:pearl?'#006487':'#96ebff', beforeWidth:1.3,afterWidth:1.7
});
const CUTOFF_FREQUENCY_MARKS=[20,100,1000,10000,20000];
const cutoffFrequencyText=hz=>hz>=1000?hz/1000+'k':String(hz);
const cutoffFrequencyFont=d=>9*d+'px system-ui';
export function cutoffFrequencyStrokeCoverage(d){
 // Measure the antialiased strokes of the same labels with the same font
 // and pixel ratio. Keep the dial tick ink identical, including perceived weight.
 const sample=globalThis.document?.createElement('canvas');if(!sample)return 1;
 sample.width=Math.ceil(180*d);sample.height=Math.ceil(16*d);
 const c=sample.getContext('2d',{willReadFrequently:true});if(!c)return 1;
 c.font=cutoffFrequencyFont(d);c.textAlign='left';
 for(const [i,hz] of CUTOFF_FREQUENCY_MARKS.entries())c.fillText(cutoffFrequencyText(hz),(4+i*34)*d,12*d);
 const a=c.getImageData(0,0,sample.width,sample.height).data;
 let ink=0,area=0;
 for(let i=3;i<a.length;i+=4)if(a[i]){ink+=a[i];area++;}
 return area?ink/(255*area):1;
}
export function paintCutoffChartGrid(ctx,x0,x1,top,bot,minorX,majorX,style){
 const px=n=>Math.round(n)+.5;
 ctx.lineWidth=1;ctx.strokeStyle=style.minor;ctx.beginPath();
 for(const at of minorX){const x=px(at);ctx.moveTo(x,top);ctx.lineTo(x,bot);}ctx.stroke();
 ctx.strokeStyle=style.major;ctx.beginPath();
 for(const i of [0,.25,.5,.75,1]){const y=px(top+(bot-top)*i);ctx.moveTo(x0,y);ctx.lineTo(x1,y);}
 for(const at of majorX){const x=px(at);ctx.moveTo(x,top);ctx.lineTo(x,bot);}ctx.stroke();
}


const LEVEL={min:FLOOR,max:0,unit:'dBFS',guides:[0,-20,-40,-60,-80]};
const configs={
  nodeEq:{heading:'Live input and output spectrum',spectrum:true,kind:'bands',min:-24,max:24,unit:'dB',guides:[24,12,0,-12,-24],series:[['Low',cyan],['Mid',green],['High',warm]]},
  graphicEq:{heading:'Live input and output spectrum',spectrum:true,kind:'bands',min:-24,max:24,unit:'dB',guides:[24,12,0,-12,-24],series:[['Low',cyan],['Mid',green],['High',warm]]},
  peq:{heading:'Live input and output spectrum',spectrum:true,kind:'bands',min:-24,max:24,unit:'dB',guides:[24,12,0,-12,-24],series:[['Low',cyan],['Mid',green],['High',warm]]},
  high:{heading:'High-pass · before and after',kind:'filter',spectrum:true,series:[['Before','#9eaab6'],['After',cyan]]},
  low:{heading:'Low-pass · before and after',kind:'filter',spectrum:true,series:[['Before','#9eaab6'],['After',cyan]]},
  widener:{heading:'Stereo Correlation · Vectorscope',kind:'phase',min:-1,max:1,unit:'',guides:[1,.5,0,-.5,-1],series:[['Input',violet],['Output',cyan]]},
  reverb:{...LEVEL,heading:'Measured reverb tail',kind:'wet',series:[['Input',cyan],['Wet return',green],['Output',warm],['Dry path', '#b3cbfa']]},
  dubdelay:{...LEVEL,heading:'Measured delay echoes',kind:'wet',series:[['Input',cyan],['Wet return',violet],['Output',warm],['Dry path', '#b3cbfa']]},
  delay:{...LEVEL,heading:'Measured echoes over time',kind:'levels',series:[['Input',cyan],['Echo output',violet]]},
  trim:{heading:'Trim · before and after',kind:'trim',spectrum:true,series:[['Before','#9eaab6'],['After',cyan]]}
};
const views=new Set(),samples=[new Float32Array(SIZE),new Float32Array(SIZE)],bins=new Float32Array(SIZE/2);
let frame=0,lastTick=-Infinity;
function tap(ctx,node,size=SIZE){
 if(!node)return null;
 const up=ctx.createGain();up.channelCount=2;up.channelCountMode='explicit';up.channelInterpretation='speakers';
 const split=ctx.createChannelSplitter(2),analyzers=[0,1].map(i=>{const a=ctx.createAnalyser();a.fftSize=size;a.smoothingTimeConstant=0;split.connect(a,i);return a});
 node.connect(up);up.connect(split);
 return {analyzers,frequency:size===SIZE?null:new Float32Array(size/2),remove(){try{node.disconnect(up)}catch{}up.disconnect();split.disconnect();for(const a of analyzers)a.disconnect();}};
}
function untap(view){for(const t of view.taps??[])t?.remove();view.taps=null;view.effect=null;}
function stereo(t){if(!t)return null;for(let i=0;i<2;i++)t.analyzers[i].getFloatTimeDomainData(samples[i]);return samples;}
function rmsDb(t){
 const x=stereo(t);if(!x)return null;
 let energy=0;for(const c of x)for(const v of c)energy+=v*v;
 return Math.max(FLOOR,10*Math.log10(Math.max(1e-8,energy/(2*SIZE))));
}
function bandPower(t,sr,spectrum){
 const out=[0,0,0];if(!t)return out;if(spectrum)spectrum.fill(-Infinity);
 for(const a of t.analyzers){
  const values=t.frequency??bins;
  a.getFloatFrequencyData(values);
  for(let i=1;i<values.length;i++){
   const hz=i*sr/a.fftSize;if(hz<35||hz>20000||!Number.isFinite(values[i]))continue;
   out[hz<250?0:hz<4000?1:2]+=10**(values[i]/10);if(spectrum)spectrum[i]=Math.max(spectrum[i],values[i]);
  }
 }
 return out;
}
function drawEqSpectrum(g,db,rate,w,h,d,color,fill,aligned=false,dashed=false){
 const left=aligned?w*42/600:8*d,right=aligned?w*584/600:w-8*d;
 const lo=20,hi=Math.min(20000,rate*.49),width=right-left;let n=0,active=false;
 if(!db||width<2)return n;
 g.save();g.strokeStyle=color;if(fill)g.fillStyle=fill;g.lineWidth=(dashed?1.35:1.6)*d;if(dashed)g.setLineDash([4*d,3*d]);
 let previousX=0;
 const finish=()=>{if(!active)return;if(fill){g.lineTo(previousX,h);g.closePath();g.fill();}g.stroke();active=false;};
 const toY=v=>h-2*d-(Math.max(-85,Math.min(-8,v))+85)/77*(h-7*d);
 for(let i=1;i<db.length;i++){
  const hz=i*rate/SIZE;if(hz<lo)continue;if(hz>hi)break;
  if(!Number.isFinite(db[i])||db[i]<-85){finish();continue;}
  const x=left+width*Math.log(hz/lo)/Math.log(hi/lo),y=toY(db[i]);
  if(!active){g.beginPath();if(fill){g.moveTo(x,h);g.lineTo(x,y);}else g.moveTo(x,y);active=true;}
  else g.lineTo(x,y);
  previousX=x;n++;
 }
 finish();g.restore();return n;
}
// Pixel-aligned log-frequency peaks. A separate dBFS scale keeps analyzer
// amplitudes distinct from the white EQ curve's relative gain scale.
function drawProSpectrum(g,db,rate,w,h,d,color,fill,dashed){
 const left=w*42/600,right=w*584/600,top=h*8/196,bottom=h*170/196;
 const hi=Math.min(20000,rate*.49),span=Math.log(hi/20),step=rate/(db.length*2);
 const width=Math.min(600,Math.max(1,Math.floor((right-left)/d)));
 if(!Number.isFinite(step)||!db.some(v=>v>-88))return {count:0,peak:null};
 const frame=new Float32Array(width).fill(-90);
 let peak=null,peakDb=-90,count=0;
 for(let i=1;i<db.length;i++){
  const hz=i*step,v=db[i];if(hz<20||hz>hi||!(v>-90))continue;
  const x=Math.round(Math.log(hz/20)/span*(width-1));frame[x]=Math.max(frame[x],v);count++;
  if(v>peakDb){peakDb=v;peak=hz;}
 }
 const y=v=>bottom-Math.max(0,Math.min(1,(v+90)/90))*(bottom-top);
 const xy=(i,v)=>[left+(right-left)*i/Math.max(1,width-1),y(v)];
 g.save();g.beginPath();g.rect(left,top,right-left,bottom-top);g.clip();
 if(fill){g.beginPath();g.moveTo(left,bottom);for(let i=0;i<width;i++)g.lineTo(...xy(i,frame[i]));g.lineTo(right,bottom);g.fillStyle=fill;g.fill();}
 g.beginPath();for(let i=0;i<width;i++)i?g.lineTo(...xy(i,frame[i])):g.moveTo(...xy(i,frame[i]));
 g.lineWidth=(dashed?1.3:1.7)*d;g.strokeStyle=color;if(dashed)g.setLineDash([4*d,3*d]);g.stroke();g.restore();
 return {count,peak};
}
function drawCutoffFilter(view,d,w,h,ink,pearl){
 const {canvas,spectra,effect,rate}=view,ctx=canvas.getContext('2d');
 const trim=view.cfg.kind==='trim';
 const x0=12*d,x1=w-12*d,top=16*d,bot=h-15*d,hi=Math.min(20000,(rate||48000)*.49),cut=trim?null:Math.min(hi,Math.max(20,view.readCutoff?.()??80));
 if(x1<=x0||bot<=top)return;
 const map=hz=>x0+(x1-x0)*Math.log(hz/20)/Math.log(hi/20),cx=trim?null:map(cut),lowPass=canvas.dataset.effectHistory==='low',y=db=>bot-(Math.max(-90,Math.min(-8,db))+90)/82*(bot-top);
 const style=cutoffChartStyle(pearl);
 ctx.clearRect(0,0,w,h);ctx.font=cutoffFrequencyFont(d);
 if(!trim){ctx.fillStyle=style.reducedFill;ctx.fillRect(lowPass?cx:x0,top,lowPass?x1-cx:cx-x0,bot-top);}
 const majorHz=CUTOFF_FREQUENCY_MARKS,minorHz=[50,200,500,2000,5000];
 paintCutoffChartGrid(ctx,x0,x1,top,bot,minorHz.filter(hz=>hz<=hi).map(map),majorHz.filter(hz=>hz<=hi).map(map),style);
 const label=(t,x,yy,align='left',color=ink)=>{ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(t,x,yy);};
 for(const hz of CUTOFF_FREQUENCY_MARKS)if(hz<=hi)label(cutoffFrequencyText(hz),map(hz),h-4*d,hz===20?'left':hz===20000?'right':'center',style.axis);
 const paint=(db,color,fill)=>{
  const width=Math.max(1,Math.min(600,Math.ceil((x1-x0)/d))),peaks=new Float32Array(width).fill(-90),step=rate/(2*db.length);
  for(let i=1;i<db.length;i++){const hz=i*step;if(hz<20||hz>hi||db[i]<=-90)continue;const k=Math.min(width-1,Math.max(0,Math.round((map(hz)-x0)/(x1-x0)*(width-1))));peaks[k]=Math.max(peaks[k],db[i]);}
  const path=new Path2D();for(let k=0;k<width;k++){const x=x0+(x1-x0)*k/Math.max(1,width-1);if(k===0)path.moveTo(x,y(peaks[k]));else path.lineTo(x,y(peaks[k]));}
  if(fill){const shape=new Path2D(path);shape.lineTo(x1,bot);shape.lineTo(x0,bot);shape.closePath();ctx.fillStyle=fill;ctx.fill(shape);}
  ctx.lineWidth=(fill?style.afterWidth:style.beforeWidth)*d;ctx.strokeStyle=color;if(!fill)ctx.setLineDash([4*d,3*d]);ctx.stroke(path);ctx.setLineDash([]);
 };
 if(effect&&rate>0){
  const palette=spectrumInk(pearl);
  paint(spectra[1],palette.after,palette.fill);
  paint(spectra[0],palette.before,null);
 }
 if(trim){
  label('Broadband gain',x0+5*d,11*d,'left',style.guideLabel);
  return;
 }
 ctx.beginPath();ctx.moveTo(cx,top-2*d);ctx.lineTo(cx,bot);ctx.lineWidth=1.25*d;ctx.strokeStyle=style.guide;ctx.stroke();
 const tag=(cut>=1000?(cut/1000).toFixed(2).replace(/0+$/,'').replace(/\.$/,'')+' kHz':Math.round(cut)+' Hz')+' cutoff';
 label(tag,Math.max(x0+5*d,Math.min(x1-72*d,cx+5*d)),11*d,'left',style.guideLabel);
 canvas.dataset.filterCutoff=String(cut);canvas.dataset.filterReducedRegion=lowPass?'above':'below';
}
const display=(n,cfg)=>n===null?'—':cfg.kind==='phase'?(n>0?'+':'')+n.toFixed(2):cfg.kind==='bands'?(n>0?'+':'')+n.toFixed(1)+' dB':n<=FLOOR?'−∞':n.toFixed(1)+' dBFS';
function render(view,now,values,subtitle){
 const {canvas,cfg,rows,notes,read,valuesText,layered}=view;
 const pearl=document.documentElement.dataset.finish==='pearl',ink=pearl?'#334b66':'#afc5dc',color=c=>pearl?(pearlInk[c]??'#334b66'):c;
 const tracePearl=pearl,paletteKey=String(pearl)+':'+document.documentElement.dataset.universalPalette; // Same measured Before/After ink as cutoff graphs.
 const d=Math.min(cfg.kind==='filter'||cfg.kind==='trim'?3:2,devicePixelRatio||1),w=Math.round(canvas.clientWidth*d),h=Math.round(canvas.clientHeight*d);
 if(w<1||h<1)return;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 if((cfg.spectrum||cfg.kind==='trim')&&view.palettePearl!==paletteKey){
  view.palettePearl=paletteKey;
  const {before,after}=spectrumInk(tracePearl);
  view.wrap.style.setProperty('--spectrum-before',before);
  view.wrap.style.setProperty('--spectrum-after',after);
 }
 if(cfg.kind==='filter'||cfg.kind==='trim'){
  drawCutoffFilter(view,d,w,h,ink,pearl);
  notes.textContent=subtitle;return;
 }
 const g=canvas.getContext('2d'),l=(layered?8:27)*d,r=w-7*d,top=cfg.spectrum?h-17*d:5*d,bot=h-(layered?5:12)*d;
 const y=v=>bot-(Math.max(cfg.min,Math.min(cfg.max,v))-cfg.min)/(cfg.max-cfg.min)*(bot-top);
 g.clearRect(0,0,w,h);g.lineWidth=d;g.font=8*d+'px system-ui';g.fillStyle=ink;
 if(cfg.kind==='phase'){view.dots.forEach((dot,i)=>dot.style.backgroundColor=i?spectrumInk(pearl).after:spectrumInk(pearl).before);read.forEach((node,i)=>{const value=display(values[i],cfg);if(valuesText[i]!==value){valuesText[i]=value;node.textContent=value;}});canvas.dataset.inputCorrelation=values[0]??'';canvas.dataset.outputCorrelation=values[1]??'';return;}
 if(cfg.spectrum){
  const palette=spectrumInk(tracePearl);
  const aligned=['nodeEq','peq'].includes(canvas.dataset.effectHistory);
  const peakHeight=aligned?Math.max(1,h*170/196):top-3*d;
  const pro=canvas.dataset.effectHistory==='peq';
  if(pro){
   const none={count:0,peak:null};
   // Draw OUT first so the dashed IN trace remains visible at unity.
   const out=view.effect?drawProSpectrum(g,view.spectra[1],view.rate,w,h,d,palette.after,palette.fill,false):none;
   const input=view.effect?drawProSpectrum(g,view.spectra[0],view.rate,w,h,d,palette.before,null,true):none;
   canvas.dataset.spectrumBins=String(input.count);
   canvas.dataset.inputPeakHz=input.peak?.toFixed(1)??'';
   canvas.dataset.outputPeakHz=out.peak?.toFixed(1)??'';
   const state=input.count||out.count?'signal':view.effect?'silent':'idle';
   if(view.wrap.dataset.signalState!==state){view.wrap.dataset.signalState=state;view.wrap.eqSignalState?.(state);}

  }else{
   if(view.effect)drawEqSpectrum(g,view.spectra[1],view.rate,w,peakHeight,d,palette.after,palette.fill,aligned);
   const n=view.effect?drawEqSpectrum(g,view.spectra[0],view.rate,w,peakHeight,d,palette.before,null,aligned,true):0;
   canvas.dataset.spectrumBins=String(n);
  }
 }

 if(!layered)for(const n of cfg.guides){
  const py=y(n);g.fillText(String(n),1*d,py+3*d);g.strokeStyle=n===0?'#b0cbdd75':'#819fba30';
  g.beginPath();g.moveTo(l,py);g.lineTo(r,py);g.stroke();
 }
 g.save();g.beginPath();g.rect(l,top,r-l,bot-top+1);g.clip();
 for(let i=0;i<(['nodeEq','peq'].includes(canvas.dataset.effectHistory)?0:cfg.series.length);i++){
  g.strokeStyle=color(cfg.series[i][1]);g.lineWidth=1.25*d;
  g.setLineDash([]);
  g.beginPath();let down=false;
  for(const row of rows){
   const val=row[i+1];if(val===null){down=false;continue;}
   const x=r-(now-row[0])*(r-l)/HISTORY;
   if(down)g.lineTo(x,y(val));else{g.moveTo(x,y(val));down=true;}
  }
  g.stroke();
 }
 g.restore();if(!layered){g.fillStyle=ink;g.fillText('−4 s',l,h-1*d);g.fillText('Now',Math.max(l,r-17*d),h-1*d);}
 if(view.pearl!==pearl){view.pearl=pearl;view.dots.forEach((dot,i)=>dot.style.backgroundColor=color(cfg.series[i][1]));}
 if(notes.textContent!==subtitle)notes.textContent=subtitle;
 notes.style.display=subtitle?'':'none';
 read.forEach((node,i)=>{const value=display(values[i],cfg);if(valuesText[i]!==value){valuesText[i]=value;node.textContent=value;}});
 canvas.dataset.samples=String(rows.length);
 if(cfg.kind==='wet')canvas.dataset.wetDb=values[1]===null?'':String(values[1]);
 if(cfg.kind==='phase'){canvas.dataset.inputCorrelation=values[0]??'';canvas.dataset.outputCorrelation=values[1]??'';}
 if(cfg.kind==='bands')canvas.dataset.bandDelta=JSON.stringify(values);
}
function tick(now){
 frame=0;
 for(const v of views)if(!v.canvas.isConnected){untap(v);views.delete(v);}
 if(!views.size)return;
 frame=requestAnimationFrame(tick);
 if(now-lastTick<INTERVAL)return;lastTick=now;
 for(const v of views){
  const {cfg,rows}=v;
  const visible=!document.hidden&&v.canvas.clientWidth&&v.canvas.clientHeight&&!v.canvas.closest('[hidden],[inert]');
  if(!visible){if(v.taps)untap(v);continue;}
  const source=v.getSource();
  const effect=source?.effect??null;
  if(effect!==v.effect){
   untap(v);rows.length=0;
   if(effect){v.effect=effect;const size=v.canvas.dataset.effectHistory==='peq'||cfg.kind==='filter'||cfg.kind==='trim'?8192:SIZE;v.taps=[tap(source.audio,effect.input,size),tap(source.audio,effect.output,size),cfg.kind==='wet'?tap(source.audio,effect.wetTap):null,cfg.kind==='wet'?tap(source.audio,effect.dryTap):null];}
  }
  const values=cfg.series.map(()=>null);
  let notes=cfg.kind==='bands'?'Low 35–250 Hz · Mid 250 Hz–4 kHz · High 4–20 kHz':'Measured at the insert';
  if(v.taps){
   const [a,b,wet,dry]=v.taps;
   if(cfg.kind==='filter'){
    v.rate=source.audio.sampleRate;bandPower(a,v.rate,v.spectra[0]);bandPower(b,v.rate,v.spectra[1]);
    const low=[0,0],high=[0,0],cut=v.readCutoff?.()??80,step=v.rate/8192;
    for(let i=1;i<v.spectra[0].length;i++){const hz=i*step,pair=hz<cut?low:high;if(hz<20||hz>20000)continue;for(let k=0;k<2;k++)pair[k]+=10**(v.spectra[k][i]/10);}
    const delta=([before,after])=>before>1e-8?10*Math.log10(Math.max(1e-12,after)/before):null;
    const below=delta(low),above=delta(high),fmt=n=>n==null?'—':(n>0?'+':'')+n.toFixed(1)+' dB';
    v.canvas.dataset.filterBelow=below??'';v.canvas.dataset.filterAbove=above??'';
    notes='Below cutoff: '+fmt(below)+' · Above cutoff: '+fmt(above);
   }else if(cfg.kind==='trim'){
    // Same measured stereo spectrum as both cutoff filters; sum actual
    // analyzed-band power for the trim's broadband change, never a setpoint.
    v.rate=source.audio.sampleRate;
    const before=bandPower(a,v.rate,v.spectra[0]).reduce((n,x)=>n+x,0);
    const after=bandPower(b,v.rate,v.spectra[1]).reduce((n,x)=>n+x,0);
    const delta=before>1e-8&&after>0?10*Math.log10(after/before):null;
    v.canvas.dataset.trimMeasuredDb=delta==null?'':String(delta);
    const fmt=delta==null?'—':(delta>=.05?'+':'')+(Math.abs(delta)<.05?0:delta).toFixed(1)+' dB';
    notes='Measured change: '+fmt;
   }else if(cfg.kind==='bands'){
    v.rate=source.audio.sampleRate;const input=bandPower(a,v.rate,v.spectra?.[0]),output=bandPower(b,v.rate,v.spectra?.[1]);
    input.forEach((n,i)=>{if(n>1e-8)values[i]=10*Math.log10(Math.max(1e-12,output[i])/n);});
   }else if(cfg.kind==='phase'){
    values[0]=measureStereoImage(...stereo(a)).correlation;
    values[1]=measureStereoImage(...stereo(b)).correlation;
   }else if(cfg.kind==='wet'){
    values[0]=rmsDb(a);values[1]=rmsDb(wet);values[2]=rmsDb(b);values[3]=rmsDb(dry);
   }else{values[0]=rmsDb(a);values[1]=rmsDb(b);}
   rows.push([now,...values]);
   while(rows.length&&rows[0][0]<now-HISTORY)rows.shift();
  }else {notes=v.suppressIdle?'':cfg.kind==='filter'||cfg.kind==='trim'?'Play audio to compare the two spectra':'Play to see live measurements';if(cfg.kind==='filter'){delete v.canvas.dataset.filterBelow;delete v.canvas.dataset.filterAbove;}if(cfg.kind==='trim')delete v.canvas.dataset.trimMeasuredDb;}
  render(v,now,values,notes);
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const v of views)untap(v);});
export function effectHistory(E,type,getSource,foreground,readCutoff,suppressIdle=false){
 const cfg=configs[type];if(!cfg)return null;
 const wrap=E('section','fx-effect-history'),head=E('strong'),canvas=E('canvas','fx-history-canvas'),legend=E('div','fx-history-legend'),notes=E('p','fx-history-note');
 head.textContent=cfg.heading;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',cfg.heading);canvas.dataset.effectHistory=type;
 const dots=[];const read=cfg.series.map(([label,color])=>{const part=E('span'),dot=E('i'),o=E('output');dot.style.backgroundColor=color;dots.push(dot);o.textContent='—';o.setAttribute('aria-label',label);part.append(dot,label+' ',o);legend.append(part);return o;});
 if(cfg.kind==='filter'){wrap.classList.add('fx-cutoff-filter-live');for(const [i,dot] of dots.entries())dot.className=i?'fx-trace-after':'fx-trace-before';read.forEach(o=>o.hidden=true);canvas.setAttribute('aria-label','Measured before and after frequency spectra. Shading marks the frequencies reduced by the cutoff.');}
 if(cfg.kind==='trim'){wrap.classList.add('fx-trim-one-knob');for(const [i,dot] of dots.entries())dot.className=i?'fx-trace-after':'fx-trace-before';read.forEach(o=>o.hidden=true);canvas.setAttribute('aria-label','Measured before and after frequency spectra of the broadband trim gain.');}
 const layered=!!foreground;
 if(layered){
  const plot=E('div','fx-history-overlap');plot.append(canvas,foreground);
  head.textContent=cfg.heading+(cfg.spectrum||type==='widener'?'':' · last 4 s');wrap.classList.add('layered');if(cfg.spectrum)wrap.classList.add('eq-live-spectrum');wrap.append(head,plot,legend,notes);if(cfg.spectrum){const label=E('p','fx-history-note');label.textContent=['nodeEq','peq'].includes(type)?'Dashed: before · Solid: after · EQ response above':'Dashed: before · Solid: after · Below: band change';wrap.append(label);}
 }else wrap.append(head,canvas,legend,notes);
 const view={wrap,canvas,cfg,getSource,readCutoff,read,dots,notes,layered,suppressIdle,valuesText:[],rows:[],effect:null,taps:null,spectra:cfg.spectrum?[new Float32Array(type==='peq'||cfg.kind==='filter'||cfg.kind==='trim'?4096:SIZE/2),new Float32Array(type==='peq'||cfg.kind==='filter'||cfg.kind==='trim'?4096:SIZE/2)]:null,rate:0};
 if(cfg.kind==='phase'&&foreground){
  // One measured window drives the scope and both legend readouts.
  wrap.publishStereo=(input,output)=>{
   const values=[input?.correlation??null,output?.correlation??null];
   const palette=spectrumInk(document.documentElement.dataset.finish==='pearl');
   wrap.style.setProperty('--spectrum-before',palette.before);wrap.style.setProperty('--spectrum-after',palette.after);
   dots.forEach((dot,i)=>dot.style.backgroundColor=i?palette.after:palette.before);
   read.forEach((node,i)=>{node.textContent=display(values[i],cfg);});
   canvas.dataset.inputCorrelation=values[0]??'';canvas.dataset.outputCorrelation=values[1]??'';
   notes.textContent='Measured at the insert';
  };
  return wrap;
 }
 views.add(view);
 if(cfg.kind==='filter')wrap.refreshCutoff=()=>{
  if(view.cutoffFrame)return;
  view.cutoffFrame=requestAnimationFrame(now=>{
   view.cutoffFrame=0;if(!document.hidden&&canvas.isConnected&&canvas.clientWidth&&canvas.clientHeight&&!canvas.closest('[hidden],[inert]'))render(view,now,null,notes.textContent);
  });
 };
 if(!frame)frame=requestAnimationFrame(tick);return wrap;
}

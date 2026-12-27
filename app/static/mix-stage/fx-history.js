// Read-only taps: a single bounded measurement loop serves all visible histories.
import {measureStereoImage} from './stereo-image.js';
const HISTORY=4000,INTERVAL=64,SIZE=2048,FLOOR=-80;
const cyan='#76dafa',warm='#ffbe8d',green='#92efb5',violet='#d1a8ff';
const pearlInk={[cyan]:'#145983',[warm]:'#865309',[green]:'#087048',[violet]:'#69389e','#b3cbfa':'#3a5687'};
const LEVEL={min:FLOOR,max:0,unit:'dBFS',guides:[0,-20,-40,-60,-80]};
const configs={
  nodeEq:{heading:'Live input and output spectrum',spectrum:true,kind:'bands',min:-24,max:24,unit:'dB',guides:[24,12,0,-12,-24],series:[['Low',cyan],['Mid',green],['High',warm]]},
  graphicEq:{heading:'Live input and output spectrum',spectrum:true,kind:'bands',min:-24,max:24,unit:'dB',guides:[24,12,0,-12,-24],series:[['Low',cyan],['Mid',green],['High',warm]]},
  peq:{heading:'Live input and output spectrum',spectrum:true,kind:'bands',min:-24,max:24,unit:'dB',guides:[24,12,0,-12,-24],series:[['Low',cyan],['Mid',green],['High',warm]]},
  high:{heading:'Measured band change over time',kind:'bands',min:-24,max:24,unit:'dB',guides:[24,12,0,-12,-24],series:[['Low',cyan],['Mid',green],['High',warm]]},
  low:{heading:'Measured band change over time',kind:'bands',min:-24,max:24,unit:'dB',guides:[24,12,0,-12,-24],series:[['Low',cyan],['Mid',green],['High',warm]]},
  widener:{heading:'Stereo Correlation · Vectorscope',kind:'phase',min:-1,max:1,unit:'',guides:[1,.5,0,-.5,-1],series:[['Input',violet],['Output',cyan]]},
  reverb:{...LEVEL,heading:'Measured reverb tail',kind:'wet',series:[['Input',cyan],['Wet return',green],['Output',warm],['Dry path', '#b3cbfa']]},
  dubdelay:{...LEVEL,heading:'Measured delay echoes',kind:'wet',series:[['Input',cyan],['Wet return',violet],['Output',warm],['Dry path', '#b3cbfa']]},
  delay:{...LEVEL,heading:'Measured echoes over time',kind:'levels',series:[['Input',cyan],['Echo output',violet]]},
  trim:{...LEVEL,heading:'Measured levels over time',kind:'levels',series:[['Input',cyan],['Output',warm]]}
};
const views=new Set(),samples=[new Float32Array(SIZE),new Float32Array(SIZE)],bins=new Float32Array(SIZE/2);
let frame=0,lastTick=-Infinity;
function tap(ctx,node){
 if(!node)return null;
 const up=ctx.createGain();up.channelCount=2;up.channelCountMode='explicit';up.channelInterpretation='speakers';
 const split=ctx.createChannelSplitter(2),analyzers=[0,1].map(i=>{const a=ctx.createAnalyser();a.fftSize=SIZE;a.smoothingTimeConstant=0;split.connect(a,i);return a});
 node.connect(up);up.connect(split);
 return {analyzers,remove(){try{node.disconnect(up)}catch{}up.disconnect();split.disconnect();for(const a of analyzers)a.disconnect();}};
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
  a.getFloatFrequencyData(bins);
  for(let i=1;i<bins.length;i++){
   const hz=i*sr/SIZE;if(hz<35||hz>20000||!Number.isFinite(bins[i]))continue;
   out[hz<250?0:hz<4000?1:2]+=10**(bins[i]/10);if(spectrum)spectrum[i]=Math.max(spectrum[i],bins[i]);
  }
 }
 return out;
}
function drawEqSpectrum(g,db,rate,w,h,d,color,fill,aligned=false){
 const left=aligned?w*42/600:8*d,right=aligned?w*584/600:w-8*d;
 const lo=20,hi=Math.min(20000,rate*.49),width=right-left;let n=0,active=false;
 if(!db||width<2)return n;
 g.strokeStyle=color;if(fill)g.fillStyle=fill;g.lineWidth=1.5*d;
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
 finish();return n;
}
const display=(n,cfg)=>n===null?'—':cfg.kind==='phase'?(n>0?'+':'')+n.toFixed(2):cfg.kind==='bands'?(n>0?'+':'')+n.toFixed(1)+' dB':n<=FLOOR?'−∞':n.toFixed(1)+' dBFS';
function render(view,now,values,subtitle){
 const {canvas,cfg,rows,notes,read,valuesText,layered}=view;
 const pearl=document.documentElement.dataset.finish==='pearl',ink=pearl?'#334b66':'#afc5dc',color=c=>pearl?(pearlInk[c]??'#334b66'):c;
 const d=Math.min(2,devicePixelRatio||1),w=Math.round(canvas.clientWidth*d),h=Math.round(canvas.clientHeight*d);
 if(w<1||h<1)return;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const g=canvas.getContext('2d'),l=(layered?8:27)*d,r=w-7*d,top=cfg.spectrum?h-17*d:5*d,bot=h-(layered?5:12)*d;
 const y=v=>bot-(Math.max(cfg.min,Math.min(cfg.max,v))-cfg.min)/(cfg.max-cfg.min)*(bot-top);
 g.clearRect(0,0,w,h);g.lineWidth=d;g.font=8*d+'px system-ui';g.fillStyle=ink;
 if(cfg.spectrum){
  const aligned=canvas.dataset.effectHistory==='nodeEq';
  const peakHeight=aligned?Math.max(1,h*170/196):top-3*d;
  const n=view.effect?drawEqSpectrum(g,view.spectra[0],view.rate,w,peakHeight,d,pearl?'#145983':'#70ceff',pearl?'#2886b733':'#266d996e',aligned):0;
  if(view.effect)drawEqSpectrum(g,view.spectra[1],view.rate,w,peakHeight,d,pearl?'#865309':'#ffd291',null,aligned);
  canvas.dataset.spectrumBins=String(n);
 }

 if(!layered)for(const n of cfg.guides){
  const py=y(n);g.fillText(String(n),1*d,py+3*d);g.strokeStyle=n===0?'#b0cbdd75':'#819fba30';
  g.beginPath();g.moveTo(l,py);g.lineTo(r,py);g.stroke();
 }
 g.save();g.beginPath();g.rect(l,top,r-l,bot-top+1);g.clip();
 for(let i=0;i<(canvas.dataset.effectHistory==='nodeEq'?0:cfg.series.length);i++){
  g.strokeStyle=color(cfg.series[i][1]);g.lineWidth=1.25*d;g.beginPath();let down=false;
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
  const source=v.canvas.clientWidth&&v.canvas.clientHeight?v.getSource():null;
  const effect=source?.effect??null;
  if(effect!==v.effect){
   untap(v);rows.length=0;
   if(effect){v.effect=effect;v.taps=[tap(source.audio,effect.input),tap(source.audio,effect.output),cfg.kind==='wet'?tap(source.audio,effect.wetTap):null,cfg.kind==='wet'?tap(source.audio,effect.dryTap):null];}
  }
  const values=cfg.series.map(()=>null);
  let notes=cfg.kind==='bands'?'Low 35–250 Hz · Mid 250 Hz–4 kHz · High 4–20 kHz':'Measured at the insert';
  if(v.taps){
   const [a,b,wet,dry]=v.taps;
   if(cfg.kind==='bands'){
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
  }else notes='Play to see live measurements';
  render(v,now,values,notes);
 }
}
export function effectHistory(E,type,getSource,foreground){
 const cfg=configs[type];if(!cfg)return null;
 const wrap=E('section','fx-effect-history'),head=E('strong'),canvas=E('canvas','fx-history-canvas'),legend=E('div','fx-history-legend'),notes=E('p','fx-history-note');
 head.textContent=cfg.heading;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',cfg.heading);canvas.dataset.effectHistory=type;
 const dots=[];const read=cfg.series.map(([label,color])=>{const part=E('span'),dot=E('i'),o=E('output');dot.style.backgroundColor=color;dots.push(dot);o.textContent='—';o.setAttribute('aria-label',label);part.append(dot,label+' ',o);legend.append(part);return o;});
 const layered=!!foreground;
 if(layered){
  const plot=E('div','fx-history-overlap');plot.append(canvas,foreground);
  head.textContent=cfg.heading+(cfg.spectrum||type==='widener'?'':' · last 4 s');wrap.classList.add('layered');if(cfg.spectrum)wrap.classList.add('eq-live-spectrum');wrap.append(head,plot,legend,notes);if(cfg.spectrum){const label=E('p','fx-history-note');label.textContent=type==='nodeEq'?'Blue: input · Gold: output · White: EQ response':'Blue: input · Gold: output · Bottom: last 4 s of band change';wrap.append(label);}
 }else wrap.append(head,canvas,legend,notes);
 views.add({canvas,cfg,getSource,read,dots,notes,layered,valuesText:[],rows:[],effect:null,taps:null,spectra:cfg.spectrum?[new Float32Array(SIZE/2),new Float32Array(SIZE/2)]:null,rate:0});
 if(!frame)frame=requestAnimationFrame(tick);return wrap;
}

import {effectHistory} from './fx-history.js?v=10';
import {parametricEqNodes,tuneParametricEq,measureEqResponse,stockFilterNode,eqBandNodes,NODE_BANDS} from './routing.js?v=dec30-batch1528-r1';
import {measureStereoImage,imagePoint} from './stereo-image.js';
// Dub Mix Stage — premium styled FX rack (source, Dec 26 2026)
// Renders every loaded insert as studio hardware: recessed display with a
// live centerpiece per effect, knurled rotary knobs with LED collars,
// presets / bypass / reset. Writes the same insert params as routing.js;
// no audio, Orbit, or routing changes.
const PRESETS={
 graphicEq:{Flat:Object.fromEntries(Array.from({length:9},(_,i)=>["band"+i,0]))},
 nodeEq:{Flat:Object.fromEntries(NODE_BANDS.map(b=>[b.key,0]))},
 peq:{Flat:{low:0,mid:0,midFreq:1000,midQ:1,high:0},Presence:{low:1,mid:4,midFreq:3200,midQ:1.1,high:3},Warmth:{low:4,mid:-1,midFreq:500,midQ:.8,high:-2},Air:{low:-1,mid:1,midFreq:5000,midQ:.7,high:5}},
 widener:{Mono:{width:0},Natural:{width:100},Wide:{width:130},Huge:{width:180}},
 dubcomp:{'Dub Glue':{threshold:-18,ratio:4,attack:10,release:180,makeup:3},Gentle:{threshold:-24,ratio:2,attack:30,release:250,makeup:1},Squash:{threshold:-30,ratio:10,attack:3,release:120,makeup:6},Limiter:{threshold:-6,ratio:20,attack:1,release:80,makeup:0}},
 reverb:{Room:{mix:18,decay:.9,predelay:8},Plate:{mix:28,decay:2.4,predelay:12},Hall:{mix:34,decay:4.5,predelay:30},'Dub Space':{mix:42,decay:6.5,predelay:60}},
 dubdelay:{Slap:{time:120,feedback:18,mix:22,tone:5200},'Dotted 8th':{time:375,feedback:42,mix:30,tone:4200},'Dub Echo':{time:500,feedback:68,mix:38,tone:2600},Ping:{time:250,feedback:55,mix:34,tone:7000}}
};
const ACCENT={gate:"#91e4d8",limiter:"#ffd391",graphicEq:"#9cddbf",nodeEq:"#7fd0ff",peq:'#7fd0ff',widener:'#c9a7ff',dubcomp:'#ffb36b',reverb:'#8ae6cc',dubdelay:'#ff9db1'};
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
function dubEqPlot(q,rate){
 const {hi,span,px,py}=eqAxes(rate), n=193, zero=py(0);
 const svg=svgEl('svg',{viewBox:`0 0 ${EQ_W} ${EQ_H}`,preserveAspectRatio:'none',class:'fx-display-svg dub-eq-plot',role:'group','aria-label':'Dub EQ response and draggable bands'});
 const grid=svgEl('g',{class:'dub-eq-grid','aria-hidden':'true'});
 const line=(x1,y1,x2,y2,cls='')=>grid.append(svgEl('line',{x1,y1,x2,y2,class:cls}));
 const label=(x,y,value,anchor)=>{const el=svgEl('text',{x,y,'text-anchor':anchor});el.textContent=value;grid.append(el)};
 for(const db of [24,12,0,-12,-24]){const y=py(db);line(EQ_L,y,EQ_R,y,db===0?'dub-eq-zero':'');label(EQ_L-6,y+4,(db>0?'+':'')+db,'end');}
 for(const hz of [20,50,100,200,500,1000,2000,5000,10000,20000].filter(h=>h<=hi)){
  const x=px(hz);line(x,EQ_TOP,x,EQ_BOT);label(x,189,hz>=1000?hz/1000+'k':String(hz),hz===20000?'end':hz===20?'start':'middle');
 }
 svg.append(grid);
 const key='dubEQ:'+rate;let model=eqCache.get(key);
 if(!model){const ctx=new OfflineAudioContext(1,1,rate);model=eqBandNodes(ctx,'nodeEq',q);eqCache.set(key,model);}
 const xs=Float32Array.from({length:n},(_,i)=>20*Math.exp(span*i/(n-1)));
 const total=new Float32Array(n);
 const pts=db=>Array.from(db,(v,i)=>[EQ_L+(EQ_R-EQ_L)*i/(n-1),py(v)]);
 for(const [i,b] of NODE_BANDS.entries()){
  const node=model[i];node.frequency.value=Math.min(hi,q[b.key+'Hz']);node.gain.value=q[b.key];
  if(b.type==='peaking')node.Q.value=q[b.key+'Q'];
  const db=measureEqResponse([node],xs);db.forEach((v,j)=>{total[j]+=v;});
  if(!q[b.key])continue;
  const d=pathFrom(pts(db)),color=EQ_BAND_COLORS[i];
  svg.append(svgEl('path',{d:`${d} L${EQ_R} ${zero} L${EQ_L} ${zero} Z`,fill:color,class:'dub-eq-fill'}),
   svgEl('path',{d,stroke:color,fill:'none',class:'dub-eq-band-curve'}));
 }
 svg.append(svgEl('path',{d:pathFrom(pts(total)),class:'dub-eq-response',fill:'none'}));
 for(const [i,b] of NODE_BANDS.entries()){
  const x=px(q[b.key+'Hz']),y=py(q[b.key]),color=EQ_BAND_COLORS[i];
  const hit=svgEl('g',{'data-eq-node':b.key,class:'fx-eq-node','aria-hidden':'true'});
  hit.append(svgEl('circle',{cx:x,cy:y,r:17,class:'fx-eq-hit'}),svgEl('circle',{cx:x,cy:y,r:9,fill:color,class:'dub-eq-dot'}));
  const num=svgEl('text',{x,y:y+4,'text-anchor':'middle'});num.textContent=i+1;hit.append(num);svg.append(hit);
 }
 return svg;
}
function mountedEq(rate,q){
 let v=eqCache.get(rate);
 if(!v){const ctx=new OfflineAudioContext(1,1,rate);v=parametricEqNodes(ctx,q);eqCache.set(rate,v)}
 else tuneParametricEq(v,rate,q);
 return v;
}
// EQ measures the actual filters. Other plots describe settings, not live signal.
const compressorCurvePoints=new WeakMap();
function centerpiece(type,q,bpm,rate){
 if(type==='nodeEq')return dubEqPlot(q,rate);
 const W=260,H=86,svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,class:'fx-display-svg',role:'img','aria-label':type+' display'});
 const grid=svgEl('g',{class:'fx-grid'});
 for(let i=1;i<6;i++)grid.append(svgEl('line',{x1:W*i/6,y1:6,x2:W*i/6,y2:H-6}));
 for(let i=1;i<4;i++)grid.append(svgEl('line',{x1:6,y1:H*i/4,x2:W-6,y2:H*i/4}));
 svg.append(grid);
 const line=(pts,cls='fx-curve')=>svg.append(svgEl('path',{d:pathFrom(pts),class:cls,fill:'none'}));
 const dot=(x,y,r=4)=>svg.append(svgEl('circle',{cx:x,cy:y,r,class:'fx-node'}));
 if(type==='peq'){
  const low=20,high=Math.min(20000,rate*.49),oct=Math.log(high/low);
  const frequencies=Float32Array.from({length:97},(_,i)=>low*Math.exp(oct*i/96));
  const db=measureEqResponse(mountedEq(rate,q),frequencies);
  const px=f=>8+(W-16)*Math.max(0,Math.min(1,Math.log(f/low)/oct));
  const py=g=>H/2-Math.max(-30,Math.min(30,g))*(H/2-8)/30;
  const pts=Array.from(db,(g,i)=>[8+(W-16)*i/96,py(g)]);
  line([[8,H/2],[W-8,H/2]],'fx-zero');line(pts);
  const shown=[120,q.midFreq,8000].map(x=>Math.min(high,Math.max(low,x)));
  const at=measureEqResponse(mountedEq(rate,q),Float32Array.from(shown));
  shown.forEach((f,i)=>dot(px(f),py(at[i])));
 }else if(type==='graphicEq'){
  const min=20,max=Math.min(20000,rate*.49),oct=Math.log(max/min),py=g=>43-g*35/30;
  const key=type+':'+rate;let model=eqCache.get(key);
  if(!model){model={ctx:new OfflineAudioContext(1,1,rate),nodes:null};model.nodes=eqBandNodes(model.ctx,type,q);eqCache.set(key,model)}
  model.nodes.forEach((n,i)=>{n.gain.value=q['band'+i];});
  const freqs=Float32Array.from({length:129},(_,i)=>min*Math.exp(oct*i/128));
  const db=measureEqResponse(model.nodes,freqs);
  line([[8,43],[252,43]],'fx-zero');line(Array.from(db,(g,i)=>[8+244*i/128,py(Math.max(-30,Math.min(30,g)))]));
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
  const beatMs=60000/Math.max(bpm||120,1),fb=q.feedback/100;
  for(let k=0;k<8;k++){const x=14+k*(W-28)/7,amp=(q.wetLevel/Math.max(100,q.wetLevel))*(fb**k);
   if(amp<.01)break;svg.append(svgEl('line',{x1:x,y1:H-10,x2:x,y2:H-10-amp*(H-24),class:'fx-tap'}));dot(x,H-10-amp*(H-24),3);}
  const note=q.time/beatMs,lab=Math.abs(note-.75)<.06?'dotted 8th':Math.abs(note-.5)<.06?'8th':Math.abs(note-1)<.06?'quarter':'';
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
 if(type==='dubdelay'){const beatMs=60000/Math.max(bpm||120,1);return `${q.time} ms · ${(q.time/beatMs).toFixed(2)} BEAT @${Math.round(bpm||120)} · FB ${q.feedback}% · Dry ${Math.round(q.dryLevel)}% / Wet ${Math.round(q.wetLevel)}%`;}
 return '';
}
const scopes=new Set(),histories=new WeakMap(),buffer=new Float32Array(4096);
const waveL=new Float32Array(4096),waveR=new Float32Array(4096),inL=new Float32Array(4096),inR=new Float32Array(4096);
let scopeFrame=0,lastScopeTick=0;
function stereoTap(audio,node,size=1024,matchSpeakerChannels=false){
 const split=audio.createChannelSplitter(2),meters=[0,1].map(i=>{const a=audio.createAnalyser();a.fftSize=size;split.connect(a,i);return a});
 const up=matchSpeakerChannels?audio.createGain():null;
 // Match the phase history's speaker-channel measurement. Without this, a
 // mono insert is read as left-only by ChannelSplitter and correlation is undefined.
 if(up){up.channelCount=2;up.channelCountMode='explicit';up.channelInterpretation='speakers';up.connect(split);}
 node.connect(up||split);
 return {meters,remove(){try{node.disconnect(up||split)}catch{}up?.disconnect();split.disconnect();for(const m of meters)m.disconnect()}};
}
function peakDb(meters,floor=-72){
 let peak=0;for(const m of meters){m.getFloatTimeDomainData(buffer);for(const x of buffer)peak=Math.max(peak,Math.abs(x))}
 return Math.max(floor,20*Math.log10(Math.max(peak,1e-8)));
}
// Signed min/max per time bin from the original stereo input samples.
function captureCompressorWave(state,audio,now){
 const sr=audio.sampleRate,end=audio.currentTime,prior=state.waveClock;
 state.waveClock=end;
 if(prior!==null&&end<=prior)return state.levels?.[0]??-72;
 const n=Math.min(waveL.length,prior===null?1024:Math.max(1,Math.round((end-prior)*sr)));
 state.output.meters[0].getFloatTimeDomainData(waveL);state.output.meters[1].getFloatTimeDomainData(waveR);
 state.input.meters[0].getFloatTimeDomainData(inL);state.input.meters[1].getFloatTimeDomainData(inR);
 const start=waveL.length-n,bins=Math.min(12,Math.max(1,Math.ceil(n/192)));
 let peak=0;
 for(let k=0;k<bins;k++){
  const a=start+Math.floor(k*n/bins),b=start+Math.floor((k+1)*n/bins);
  let loL=Infinity,hiL=-Infinity,loR=Infinity,hiR=-Infinity,loIn=Infinity,hiIn=-Infinity;
  for(let j=a;j<b;j++){
   loL=Math.min(loL,waveL[j]);hiL=Math.max(hiL,waveL[j]);loR=Math.min(loR,waveR[j]);hiR=Math.max(hiR,waveR[j]);
   loIn=Math.min(loIn,inL[j],inR[j]);hiIn=Math.max(hiIn,inL[j],inR[j]);
  }
  peak=Math.max(peak,Math.abs(loL),Math.abs(hiL),Math.abs(loR),Math.abs(hiR));
  state.wave.push([now-(waveL.length-b)*1000/sr,Math.min(loL,loR),Math.max(hiL,hiR),loIn,hiIn]);
 }
 while(state.wave.length>1400||state.wave[0]?.[0]<now-4200)state.wave.shift();
 return Math.max(-72,20*Math.log10(Math.max(peak,1e-8)));
}
function paintCompressorWave(view,now){
 const {wave,state,q,threshold,f}=view,w=wave.clientWidth,lanes=1;
 const db=Math.max(-72,Math.min(0,q.threshold)),thresholdAmp=10**(db/20);
 const label=db+' dBFS';
 const mode='stereo-output';
 if(wave.dataset.mode!==mode){wave.dataset.lanes='1';wave.dataset.mode=mode;wave.setAttribute('aria-label','Stereo peak envelope in one lane, preserving both channels, with orange waveform beyond the threshold guides');}
 if(threshold.textContent!==label)threshold.textContent=label;
 if(!w)return;
 const dpr=Math.min(2,devicePixelRatio||1),W=Math.floor(w*dpr),H=Math.floor(wave.clientHeight*dpr);
 if(wave.width!==W||wave.height!==H){wave.width=W;wave.height=H}
 const c=wave.getContext('2d'),left=(lanes===1?29:19)*dpr,right=W-6*dpr,waveTop=4*dpr,h=Math.max(1,(H-waveTop-13*dpr)/lanes),ux=t=>right-(now-t)*(right-left)/4000;
 c.clearRect(0,0,W,H);c.lineWidth=dpr;c.font=(9*dpr)+'px system-ui';
 const css=getComputedStyle(wave),col=(key,fallback)=>css.getPropertyValue(key).trim()||fallback;
 const grid=col('--fx-scope-grid','#91a3bf44'),normal=col('--fx-scope-in','#85cfff'),hot='#ff983e',mark=col('--fx-scope-threshold','#ffd482');
 wave.dataset.thresholdDb=String(db);
 const rows=state.wave.filter(row=>row[0]>=now-4000&&row[0]<=now);
 let peak=0;
 for(const row of rows)for(let i=1;i<=2;i++)peak=Math.max(peak,Math.abs(row[i]));
 // Unity always sits at the same height; above-unity float samples use
 // permanent logarithmic headroom rather than causing vertical zoom.
 const levelY=value=>{const a=Math.abs(value);return Math.sign(value)*(a<=1?a*.78:.78+.22*(1-Math.exp(-Math.log(a)/Math.log(12))));};
 wave.dataset.displaySpan='fixed';
 const active=f.on!==false&&db<0&&q.ratio>1,pixelRate=(right-left)/4000,tileMs=250;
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
  c.fillStyle=css.color;c.fillText('Out',4*dpr,mid+3*dpr);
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
   const body=new Path2D();
   for(const row of bins){
    const x=(row[0]-id*tileMs)*pixelRate;
    for(const {ym,a} of lanesY){body.moveTo(x,ym(row[a]));body.lineTo(x,ym(row[a+1]));}
   }
   tile={body,first:bins[0],last:bins.at(-1),length:bins.length};tiles.set(id,tile);
  }
 }
 // Paint the identical cached waveform in three non-overlapping bands.
 // Boundaries are the same coordinates as the dashed guides, not input
 // peak projections or instantaneous gain reduction.
 const ym=lanesY[0].ym,upper=ym(thresholdAmp),lower=ym(-thresholdAmp),upUnity=ym(1),downUnity=ym(-1);
 function paintBand(color,top,bottom){
  if(bottom<=top)return;
  c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();c.strokeStyle=color;
  for(const id of groups.keys()){c.save();c.translate(ux(id*tileMs),0);c.stroke(tiles.get(id).body);c.restore();}
  c.restore();
 }
 if(active){
  for(const row of rows){if(row[2]>thresholdAmp)positive++;if(row[1]<-thresholdAmp)negative++;}
  paintBand(hot,upUnity,upper);paintBand(normal,upper,lower);paintBand(hot,lower,downUnity);
 }else paintBand(normal,upUnity,downUnity);
 // Red warns that those measured output samples exceed digital full scale.
 // A float bus can exceed unity even if the final output is attenuated later.
 paintBand('#ff4f62',0,upUnity);paintBand('#ff4f62',downUnity,H);
 wave.dataset.upperFullScale=String(upUnity);wave.dataset.lowerFullScale=String(downUnity);
 wave.dataset.overFullScale=String(rows.filter(row=>row[1]<-1||row[2]>1).length);
 wave.dataset.upperGuide=String(upper);wave.dataset.lowerGuide=String(lower);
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
 state.input?.remove();state.output?.remove();state.input=null;state.output=null;state.effect=null;state.waveClock=null;
}
function scopeTick(now){
 scopeFrame=0;
 for(const view of scopes)if(!view.wave.isConnected){scopes.delete(view);if(![...scopes].some(v=>v.state===view.state))unhook(view.state)}
 if(!scopes.size)return;
 scopeFrame=requestAnimationFrame(scopeTick);
 if(now-lastScopeTick<38)return;lastScopeTick=now;
 const seen=new Set();
 for(const view of scopes){
  const st=view.state,current=view.getSource();
  if(!seen.has(st)){
   seen.add(st);
   if(st.effect!==current?.effect){unhook(st);if(current){st.effect=current.effect;st.input=stereoTap(current.audio,st.effect.input,4096);st.output=stereoTap(current.audio,st.effect.output,4096)}}
   if(current&&st.input&&st.output){
    const reduction=Math.min(72,Math.max(0,st.effect.readReduction?.()||0));
    captureCompressorWave(st,current.audio,now);st.levels=[peakDb(st.input.meters),peakDb(st.output.meters),reduction];
   }
  }
  paintCompressorWave(view,now);paintCompressorLevels(view,!!current);
 }
}
function paintCompressorLevels({transfer,caption,state,f,gr,grFill,grValue,inputValue,outputValue},live){
 const last=live?state.levels:null,n=last?.[2]??0;
 const label=f.on===false?'Bypassed':!last?'Play to see live levels':'';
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
function compressorHistory(E,getSource,f,q,transfer){
 const area=E('div','fx-compressor-history'),legend=E('div','fx-scope-legend'),caption=E('span','fx-scope-readout');
 const wave=E('canvas','fx-scope fx-input-wave'),thresholdLine=E('p','fx-input-threshold'),thresholdLabel=E('span','fx-threshold-label'),threshold=E('output','fx-threshold-value'),inputValue=E('output'),outputValue=E('output');
 wave.setAttribute('role','img');wave.setAttribute('aria-label','Scrolling input and output levels with a threshold line above the stereo waveform and its highlighted crossings');
 for(const [cls,name,value] of [['in','In',inputValue],['out','Out',outputValue]]){
  const label=E('span',cls);value.textContent='—';label.append(name+' ',value);legend.append(label);
 }
 caption.textContent='Play to see live levels';legend.append(caption);
 const plots=E('div','fx-comp-plots'),gr=E('div','fx-gr-meter'),grTitle=E('strong'),grTrack=E('div','fx-gr-track'),grFill=E('i','fx-gr-fill'),grScale=E('div','fx-gr-scale'),grValue=E('output','fx-gr-value');
 let state=histories.get(f);if(!state){state={levels:null,wave:[],waveClock:null};histories.set(f,state)}
 const field=E('div','fx-comp-overlay');
 const modebar=E('div','fx-wave-modebar'),title=E('strong','fx-output-title');title.textContent='Stereo Output';
 thresholdLabel.textContent='Threshold';thresholdLine.append(thresholdLabel,threshold);
 modebar.append(title,thresholdLine);field.append(wave,transfer);plots.append(modebar,field,legend);
 gr.setAttribute('role','meter');gr.setAttribute('aria-label','Live gain reduction');gr.setAttribute('aria-valuemin','0');gr.setAttribute('aria-valuemax','24');gr.setAttribute('aria-valuenow','0');
 grTitle.textContent='GR';grValue.textContent='0.0';
 for(const n of ['0','−6','−12','−18','−24']){const tick=E('span');tick.textContent=n;grScale.append(tick)}
 grTrack.append(grFill,grScale);gr.append(grTitle,grTrack,grValue);area.append(plots,gr);
 scopes.add({transfer,wave,threshold,caption,getSource,state,q,f,gr,grFill,grValue,inputValue,outputValue});
 if(!scopeFrame)scopeFrame=requestAnimationFrame(scopeTick);
 return area;
}
const imageViews=new Set(),imageInputs=[new Float32Array(1024),new Float32Array(1024)];
let imageFrame=0,lastImagePaint=0;
function paintStereoImage(view,phase){
 const {canvas}=view,w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 const d=Math.min(2,devicePixelRatio||1),W=Math.round(w*d),H=Math.round(h*d),cx=W/2,cy=H/2,r=Math.min(W,H)*(0.4);
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
 const g=canvas.getContext('2d');g.clearRect(0,0,W,H);
 const pearl=document.documentElement.dataset.finish==='pearl';
 const glass=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(W,H)*.57);
 glass.addColorStop(0,pearl?'#f7fbff':'#13263c');glass.addColorStop(.62,pearl?'#e4edf6':'#091522');glass.addColorStop(1,pearl?'#d6e4f1':'#050a12');
 g.fillStyle=glass;g.fillRect(0,0,W,H);g.lineWidth=d;
 g.strokeStyle='#6fa2c13c';g.setLineDash([2*d,3*d]);
 g.beginPath();g.moveTo(cx-r,cy);g.lineTo(cx+r,cy);g.moveTo(cx,cy-r);g.lineTo(cx,cy+r);
 g.moveTo(cx-r*.7,cy+r*.7);g.lineTo(cx+r*.7,cy-r*.7);
 g.moveTo(cx+r*.7,cy+r*.7);g.lineTo(cx-r*.7,cy-r*.7);g.stroke();g.setLineDash([]);
 for(const k of [.34,.67,1]){g.strokeStyle=k===1?'#729db982':'#5c85a64c';g.beginPath();g.arc(cx,cy,r*k,0,Math.PI*2);g.stroke();}
 g.beginPath();for(let i=0;i<24;i++){const a=i*Math.PI/12,inside=r-(i%6===0?5:2.7)*d;
  g.moveTo(cx+Math.cos(a)*inside,cy+Math.sin(a)*inside);g.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}
 g.strokeStyle='#99c4dc83';g.stroke();
 g.font='600 '+(7.5*d)+'px ui-monospace, monospace';g.fillStyle=pearl?'#35516d':'#adc6dd';g.textAlign='center';
 if(H>=80*d){g.fillText('MID',cx,9*d);g.fillText('SIDE',cx+r+15*d,cy+3*d);g.fillText('SIDE',cx-r-15*d,cy+3*d);}
 const color=phase!==null&&phase<0?(pearl?'#aa204c':'#ff829c'):phase!==null&&phase<.15?(pearl?'#87560a':'#ffcf75'):(pearl?'#00766d':'#69f7ed');
 const bound=v=>Math.max(-1,Math.min(1,v));
 g.save();g.strokeStyle=color;g.lineJoin='bevel';g.lineCap='round';
 view.trails.forEach((points,i)=>{
  if(points.length<2)return;
  const current=i===view.trails.length-1;
  // Each measured window is a separate open polyline. Never join the
  // ends of different windows or fill a hull between stereo samples.
  g.beginPath();
  for(let j=0;j<points.length;j++){
   const [x,y]=points[j],px=cx+bound(x)*r,py=cy-bound(y)*r;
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
 for(const view of imageViews)if(!view.canvas.isConnected){view.tap?.remove();imageViews.delete(view);}
 if(!imageViews.size)return;
 imageFrame=requestAnimationFrame(tickStereoImages);
 if(now-lastImagePaint<40)return;lastImagePaint=now;
 for(const view of imageViews){
  const current=view.getSource(),rest=current?.effect??null;
  if(view.effect!==rest){view.tap?.remove();view.effect=rest;view.tap=current?stereoTap(current.audio,current.effect.output,1024,true):null;view.trails.length=0;}
  let m={correlation:null,sideDb:null,mono:false};
  if(view.tap){
   view.tap.meters.forEach((meter,i)=>meter.getFloatTimeDomainData(imageInputs[i]));
   m=measureStereoImage(...imageInputs);
   if(m.correlation!==null||m.sideDb!==null){
    const trace=[];for(let i=0;i<imageInputs[0].length;i++)trace.push(imagePoint(imageInputs[0][i],imageInputs[1][i]));
    view.trails.push(trace);if(view.trails.length>3)view.trails.shift();
   }else view.trails.length=0;
  }
  const phase=m.correlation===null?'—':(m.correlation>=0?'+':'')+m.correlation.toFixed(2);
  const side=m.sideDb===null?'—':m.mono?'Mono':m.sideDb===Infinity?'Side only':m.sideDb.toFixed(1)+' dB';
  if(view.phase.textContent!==phase)view.phase.textContent=phase;
  if(view.side.textContent!==side)view.side.textContent=side;
  view.side.title=m.mono?'The signal has no left/right difference for Width to boost.':'Measured side level relative to mid.';
  view.side.dataset.signal=m.mono?'mono':m.sideDb===null?'idle':'stereo';
  view.phase.dataset.polarity=m.correlation===null?'idle':m.correlation<0?'negative':m.correlation<.15?'near-zero':'positive';
  view.canvas.dataset.correlation=m.correlation===null?'':String(m.correlation);
  view.canvas.dataset.sideDb=m.sideDb===null?'':String(m.sideDb);
  view.canvas.dataset.points=String(view.trails.at(-1)?.length??0);
  paintStereoImage(view,m.correlation);
 }
}
function widenerImage(E,getSource,disp){
 const scope=E('div','fx-live-image'),canvas=E('canvas','fx-image-canvas'),read=E('div','fx-image-readouts');
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Measured stereo output trace: mid vertical, side horizontal');
 const phase=E('output'),side=E('output'),p=E('span'),s=E('span');
 phase.setAttribute('aria-label','Stereo output correlation');side.setAttribute('aria-label','Stereo side level relative to mid');
 p.append('Correlation ',phase);s.append('Side/Mid ',side);read.append(p,s);
 scope.append(canvas,disp,read);imageViews.add({canvas,getSource,phase,side,tap:null,effect:null,trails:[]});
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
let dynamicsFrame=0,dynamicsLast=0;
function dynamicsDisplay(E,source,f,q){
 const box=E('section','fx-display fx-dynamics'),canvas=E('canvas','fx-dynamics-canvas'),legend=E('div','fx-dynamics-legend');
 const status=E('strong'),level=E('output'),reduction=E('output'),gate=f.type==='gate';
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label',gate?'Live gate input and output with threshold guide':'Live limiter input and output with ceiling guide');
 level.setAttribute('aria-label',gate?'Gate output peak':'Limiter output peak');reduction.setAttribute('aria-label','Measured attenuation');
 const key=E('small','fx-dynamics-key');key.textContent='Blue: input · Gold: output · Dashed: '+(gate?'threshold':'ceiling');
 legend.append(status,level,reduction);box.append(canvas,legend,key);
 dynamicsViews.add({box,canvas,status,level,reduction,source,f,q,gate,history:[]});
 if(!dynamicsFrame)dynamicsFrame=requestAnimationFrame(tickDynamics);
 return box;
}
const dynDb=v=>v==null?'—':v.toFixed(1);
const dynText=(n,t)=>{if(n.textContent!==t)n.textContent=t};
function tickDynamics(now){
 dynamicsFrame=0;
 for(const v of dynamicsViews)if(!v.canvas.isConnected){v.input?.remove();v.output?.remove();dynamicsViews.delete(v)}
 if(!dynamicsViews.size)return;
 dynamicsFrame=requestAnimationFrame(tickDynamics);
 if(now-dynamicsLast<42)return;dynamicsLast=now;
 for(const v of dynamicsViews){
  const {canvas,source,f,q,gate,status,level,reduction,history}=v,curr=f.on!==false&&canvas.clientWidth?source():null,effect=curr?.effect??null;
  if(v.effect!==effect){
   v.input?.remove();v.output?.remove();v.effect=effect;history.length=0;
   v.input=effect?stereoTap(curr.audio,effect.input,4096):null;v.output=effect?stereoTap(curr.audio,effect.output,4096):null;
  }
  const input=v.input?peakDb(v.input.meters,-96):null,output=v.output?peakDb(v.output.meters,-96):null;
  const n=effect?.readReduction?.(),gr=Number.isFinite(n)?Math.max(0,n):null,open=effect?.readGateOpen?.();
  const threshold=gate?q.threshold:q.ceiling;
  dynText(status,f.on===false?'Bypassed':!curr?'Play to measure':gate?(typeof open==='boolean'?open?'Open':'Closed':gr===null?'Awaiting meter':'Attenuation'):gr===null?'Awaiting meter':gr>.05?'Limiting':'Ready');
  dynText(level,'OUT '+dynDb(output)+(output==null?'':' dBFS'));
  dynText(reduction,'GR '+dynDb(gr)+(gr==null?'':' dB'));
  canvas.dataset.dynamics=f.type;canvas.dataset.attenuation=gr??'';canvas.dataset.output=output??'';canvas.dataset.guide=threshold;
  if(curr)history.push([now,input,output]);
  while(history.length&&history[0][0]<now-4000)history.shift();
  const d=Math.min(2,devicePixelRatio||1),w=Math.round(canvas.clientWidth*d),h=Math.round(canvas.clientHeight*d);
  if(!w||!h)continue;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const c=canvas.getContext('2d'),left=18*d,right=w-7*d,top=11*d,bottom=h-9*d,low=gate?-90:-60,
   y=n=>bottom-(Math.max(low,Math.min(6,n))-low)*(bottom-top)/(6-low),
   x=t=>right-(now-t)*(right-left)/4000;
  const pearl=document.documentElement.dataset.finish==='pearl';
  c.clearRect(0,0,w,h);c.lineWidth=d;c.font=(8*d)+'px system-ui';c.fillStyle=pearl?'#334b66':'#b9cde0';
  for(const db of [0,-20,-40,low]){c.strokeStyle='#7d9ab23d';c.beginPath();c.moveTo(left,y(db));c.lineTo(right,y(db));c.stroke();c.fillText(String(db),1*d,y(db)+2*d)}
  for(const [i,col] of [[1,pearl?'#145983':'#70cfff'],[2,pearl?'#865309':'#ffd391']]){
   c.beginPath();c.strokeStyle=col;
   history.forEach(([t,...peaks],j)=>{const db=peaks[i-1];if(db!=null)c[j?'lineTo':'moveTo'](x(t),y(db));});c.stroke();
  }
  c.strokeStyle=pearl?'#087c86':'#80e7d8';c.setLineDash([4*d,3*d]);c.beginPath();c.moveTo(left,y(threshold));c.lineTo(right,y(threshold));c.stroke();c.setLineDash([]);
 }
}

export function renderPremiumFxRack(ctx){
 const{rack,loaded,INSERTS,fxParams,sync,draw,toggleInsert,showSlot,channelTag,bpm,sampleRate,fxMeterSource,E,control,single=false,actionFooter=null}=ctx;
 rack.replaceChildren();actionFooter?.replaceChildren();
 if(!loaded.length){const empty=E('p','fx-rack-empty');empty.textContent='No plug-ins loaded. Use an Insert slot on a track, aux, or Main Master.';rack.append(empty);return}
 const head=E('div','fx-rack-head'),title=E('strong'),hint=E('span');
 title.textContent='Loaded FX';hint.textContent=loaded.length+' insert'+(loaded.length===1?'':'s')+' — drag knobs, presets, bypass, reset';
 head.append(title,hint);if(!single)rack.append(head);
 const grid=E('div','fx-rack-grid');rack.append(grid);
 for(const[c,f,i]of loaded){
  const def=INSERTS[f.type],q=def.params?Object.assign(f.params??={},fxParams(f.type,f)):fxParams(f.type,f),card=E('article','fx-card fx-hardware'+(f.on?'':' bypassed'));
  const knobPaints=[];
  card.style.setProperty('--fx-accent',ACCENT[f.type]||'#9ac6ff');
  card.dataset.fx=f.type;
  const screws=E('div','fx-screws');screws.setAttribute('aria-hidden','true');
  screws.append(E('i'),E('i'),E('i'),E('i'));card.append(screws);
  const top=E('div','fx-face-top');
  const brand=E('span','fx-brand');brand.textContent='DUB · MIX STAGE';
  const led=control('','Toggle '+def.title+' bypass on '+c.name,()=>toggleInsert?toggleInsert(c,i):(f.on=!f.on,sync(),draw()));
  led.className='fx-led'+(f.on?' on':'');led.setAttribute('aria-pressed',String(!f.on));
  led.title=f.on?'Bypass':'Enable';
  top.append(brand,led);card.append(top);
  const name=E('strong','fx-card-name');name.textContent=def.title;card.append(name);
  const where=E('span','fx-card-where');
  where.textContent=c.name+' · '+channelTag(c)+' · Insert '+(i+1)+(f.on?'':' · bypassed');card.append(where);
  const disp=E('div','fx-display');disp.append(centerpiece(f.type,q,bpm(),sampleRate));
  const ro=E('output','fx-readout');ro.textContent=readout(f.type,q,bpm());disp.append(ro);
  const source=()=>fxMeterSource(c,i);
  if(f.type==='dubcomp')card.append(compressorHistory(E,source,f,q,disp));
  else if(f.type==='gate'||f.type==='limiter')card.append(dynamicsDisplay(E,source,f,q));
  else{
   const front=f.type==='widener'?widenerImage(E,source,disp):disp;
   card.append(effectHistory(E,f.type,source,front)||front);
  }
  const timing=f.type==='dubcomp'?E('div','fx-timing'):null;if(timing){renderTiming(timing,q,E);(card.querySelector('.fx-comp-plots')||card).append(timing)}
  const knobs=E('div','fx-knobs');
  const params=def.params||[{key:'value',param:def.param,min:def.min,max:def.max,step:def.step,unit:def.unit,init:def.init}];
  const setParams=values=>{
   let changed=false;
   for(const p of params){
    if(!Object.hasOwn(values,p.key))continue;
    const v=Math.min(p.max,Math.max(p.min,Math.round(Math.round(values[p.key]/p.step)*p.step*1e6)/1e6));
    if(v===(def.params?q[p.key]:f.value))continue;
    if(def.params)q[p.key]=v;else q.value=f.value=v;changed=true;
   }
   if(changed){if(def.params)f.value=q[def.params[0].key];refreshPremiumFx(f);sync();}
  };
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
    slider.oninput=()=>setParams({[p.key]:+slider.value});slider.ondblclick=()=>setParams({[p.key]:0});
    knobPaints.push(paint);paint();wrap.append(val,slider,name);bank.append(wrap);
   }
   card.append(bank);
  }else if(f.type==='nodeEq'){
   let selected=NODE_BANDS[2].key;
   const editor=E('div','fx-node-editor dub-eq-controls'),bank=E('div','dub-eq-bank'),fields=E('div','fx-node-fields');
   const buttons=new Map();bank.setAttribute('role','group');bank.setAttribute('aria-label','EQ bands');
   for(const [i,b] of NODE_BANDS.entries()){
    const btn=control('',EQ_BAND_NAMES[i]+' band',()=>{selected=b.key;paintNodes();});
    btn.type='button';btn.className='dub-eq-band';btn.style.setProperty('--band',EQ_BAND_COLORS[i]);
    const title=E('span'),value=E('output');title.textContent=(i+1)+'  '+EQ_BAND_NAMES[i];
    btn.append(title,value);buttons.set(b.key,[btn,value]);bank.append(btn);
   }
   editor.append(bank,fields);card.append(editor);
   const inputs=new Map();
   for(const [suffix,label,unit] of [['Hz','Frequency','Hz'],['','Gain','dB'],['Q','Bandwidth Q','']]){
    const wrap=E('div','fx-node-control'),name=E('span','fx-knob-label'),input=E('input'),knob=E('button','fx-knob');
    const getParam=()=>params.find(p=>p.key===selected+suffix);
    const range=p=>[p.min,suffix==='Hz'?Math.max(p.min,Math.min(p.max,Math.floor(sampleRate*.49))):p.max];
    const norm=(v,min,max)=>suffix==='Hz'?Math.log(v/min)/Math.log(max/min):(v-min)/(max-min);
    const unnorm=(t,min,max)=>suffix==='Hz'?min*(max/min)**t:min+(max-min)*t;
    const set=(p,v)=>{const [min,max]=range(p);setParams({[p.key]:Math.min(max,Math.max(min,v))});};
    name.textContent=label;input.type='number';input.setAttribute('aria-label',label);
    knob.type='button';const indicator=E('span','fx-knob-indicator');indicator.setAttribute('aria-hidden','true');knob.append(indicator);knob.setAttribute('role','slider');knob.setAttribute('aria-label','Dub EQ '+label+' knob');
    input.onchange=()=>{const p=getParam();if(p&&input.value!==''&&Number.isFinite(input.valueAsNumber))set(p,input.valueAsNumber);paintNodes()};
    knob.onpointerdown=e=>{
     if(e.button!==0||!e.isPrimary)return;
     const p=getParam();if(!p)return;
     const [min,max]=range(p),t0=norm(q[p.key],min,max),x=e.clientX,y=e.clientY,id=e.pointerId;
     knob.setPointerCapture(id);
     knob.onpointermove=v=>{if(v.pointerId===id){const delta=(y-v.clientY+(v.clientX-x)*.36)/(v.shiftKey?520:155);set(p,unnorm(Math.max(0,Math.min(1,t0+delta)),min,max));}};
     knob.onlostpointercapture=()=>{knob.onpointermove=null;};
    };
    knob.onkeydown=e=>{
     const p=getParam();if(!p)return;
     const [min,max]=range(p),delta={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[e.key];
     if(delta!==undefined||e.key==='Home'||e.key==='End'){
      e.preventDefault();set(p,e.key==='Home'?min:e.key==='End'?max:q[p.key]+delta*p.step);
     }
    };
    knob.ondblclick=()=>{const p=getParam();if(p)set(p,p.init);};
    const value=E('label','fx-node-value');value.append(input,unit);
    wrap.append(name,knob,value);fields.append(wrap);inputs.set(suffix,[wrap,input,knob,range,norm,unit]);
   }
   paintNodes=()=>{
    const color=EQ_BAND_COLORS[NODE_BANDS.findIndex(b=>b.key===selected)];
    editor.style.setProperty('--fx-accent',color);
    for(const [key,[btn,val]] of buttons){
     btn.setAttribute('aria-pressed',String(key===selected));val.textContent=fmt(q[key+'Hz'],'Hz')+' · '+fmt(q[key],'dB');
    }
    for(const [suffix,[wrap,input,knob,range,norm,unit]] of inputs){const p=params.find(p=>p.key===selected+suffix);wrap.hidden=!p;
     if(!p)continue;
     const [min,max]=range(p),value=Math.max(min,Math.min(max,q[p.key])),t=norm(value,min,max);
     input.min=min;input.max=max;input.step=p.step;input.value=q[p.key];
     knob.style.setProperty('--p',t.toFixed(3));knob.style.setProperty('--turn',(-135+t*270)+'deg');
     knob.setAttribute('aria-valuemin',min);knob.setAttribute('aria-valuemax',max);
     knob.setAttribute('aria-valuenow',value);knob.setAttribute('aria-valuetext',String(value)+(unit?' '+unit:''));
    }
    for(const node of disp.querySelectorAll('[data-eq-node]'))node.classList.toggle('selected',node.dataset.eqNode===selected);
   };
   disp.addEventListener('pointerdown',e=>{
    const node=e.target.closest('[data-eq-node]');if(!node||e.button!==0)return;
    const inverse=disp.querySelector('svg')?.getScreenCTM()?.inverse();if(!inverse)return;
    selected=node.dataset.eqNode;paintNodes();
    const xy=event=>new DOMPoint(event.clientX,event.clientY).matrixTransform(inverse);
    const start=xy(e),bandKey=selected,f0=q[bandKey+'Hz'],g0=q[bandKey],id=e.pointerId;
    e.preventDefault();disp.setPointerCapture(id);
    const move=event=>{
     if(event.pointerId!==id)return;
     const p=xy(event),{hi,span}=eqAxes(sampleRate);
     setParams({[bandKey+'Hz']:Math.min(hi,f0*Math.exp((p.x-start.x)/(EQ_R-EQ_L)*span)),[bandKey]:g0-(p.y-start.y)*2*EQ_RANGE/(EQ_BOT-EQ_TOP)});
    };
    const done=event=>{if(event.pointerId!==id)return;disp.removeEventListener('pointermove',move);disp.removeEventListener('lostpointercapture',done);};
    disp.addEventListener('pointermove',move);disp.addEventListener('lostpointercapture',done);
   });
   disp.addEventListener('dblclick',e=>{const key=e.target.closest('[data-eq-node]')?.dataset.eqNode;if(key)setParams({[key]:0});});
   paintNodes();
  }else for(const p of (f.type==='peq'?[params[1],params[2],params[3],params[0],params[4]]:f.type==='reverb'?[params[0],params[1],params[2],params[3],params[5],params[4]]:f.type==='dubdelay'?[params[0],params[2],params[3],params[5],params[1],params[4]]:params)){
   const wrap=E('div','fx-knob-wrap'),lab=E('span','fx-knob-label');wrap.dataset.param=p.key;lab.textContent=p.param;
   const val=E('output','fx-knob-value');val.textContent=fmt(q[p.key]??f.value,p.unit);
   const knob=E('button','fx-knob');knob.type='button';const indicator=E('span','fx-knob-indicator');indicator.setAttribute('aria-hidden','true');knob.append(indicator);
   const frac=()=>((q[p.key]??f.value)-p.min)/(p.max-p.min);
   const paint=()=>{knob.style.setProperty('--p',frac().toFixed(3));
    knob.style.setProperty('--turn',(-135+270*frac())+'deg');
    knob.setAttribute('aria-valuenow',q[p.key]??f.value);val.textContent=fmt(q[p.key]??f.value,p.unit);};
   knob.setAttribute('role','slider');knob.setAttribute('aria-label',def.title+' '+p.param);
   knob.setAttribute('aria-valuemin',p.min);knob.setAttribute('aria-valuemax',p.max);
   const set=v=>setParams({[p.key]:v});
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
   knob.addEventListener('pointerdown',ev=>{knob.setPointerCapture(ev.pointerId);
    const y0=ev.clientY,v0=q[p.key]??f.value,range=p.max-p.min;
    const move=e=>set(v0+(y0-e.clientY)/140*range);
    const up=()=>{knob.removeEventListener('pointermove',move);knob.removeEventListener('pointerup',up);knob.removeEventListener('pointercancel',up);};
    knob.addEventListener('pointermove',move);knob.addEventListener('pointerup',up);knob.addEventListener('pointercancel',up);});
   knob.addEventListener('keydown',ev=>{
    if(ev.key==='ArrowUp'||ev.key==='ArrowRight'){set((q[p.key]??f.value)+p.step);ev.preventDefault();}
    if(ev.key==='ArrowDown'||ev.key==='ArrowLeft'){set((q[p.key]??f.value)-p.step);ev.preventDefault();}
    if(ev.key==='Home'||ev.key==='End'){set(ev.key==='Home'?p.min:p.max);ev.preventDefault();}});
   knobPaints.push(paint);paint();wrap.append(knob,lab,val);knobs.append(wrap);
  }
  card.append(knobs);
  const foot=actionFooter||E('div','fx-face-foot');
  const type=f.type,presets=PRESETS[type]||{},sel=E('select','fx-preset');
  sel.setAttribute('aria-label',def.title+' preset');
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
    sel.replaceChildren(prompt,custom,...Array.from(mapped,([value,[name]])=>option(value,name)));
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
   const picked=fxParams(type,{params:preset,value:preset.value});
   for(const p of params)q[p.key]=normalized(p,picked[p.key]);
   f.value=def.params?q[def.params[0].key]:q.value;
   presetChoice.set(f,{type,name:value,params:Object.fromEntries(params.map(p=>[p.key,q[p.key]]))});
   refreshPremiumFx(f);sync();
  };
  foot.append(sel);
  const reset=control('Reset','Reset '+def.title+' to defaults',()=>{
   presetChoice.delete(f);refreshMenu();
   for(const p of params){if(def.params)q[p.key]=p.init;else q.value=f.value=p.init;}
   if(def.params)f.value=q[def.params[0].key];refreshPremiumFx(f);sync();});
  reset.className='fx-mini';
  const controls=control('Controls','Open all '+def.title+' controls on '+c.name,()=>showSlot(c,'insert',i));
  controls.className='fx-mini';
  foot.append(reset);if(!single)foot.append(controls);if(!actionFooter)card.append(foot);
  grid.append(card);
  let views=fxViews.get(f);if(!views){views=new Set();fxViews.set(f,views);}
  for(const v of views)if(!v.card.isConnected)views.delete(v);
  views.add({card,type,refreshPresets:refreshMenu,refresh(){
   if(!def.params)q.value=f.value;
   for(const paint of knobPaints)paint();
   const chosen=presetChoice.get(f);
   if(chosen?.type===type&&chosen.params&&Object.entries(chosen.params).some(([k,v])=>q[k]!==v))presetChoice.delete(f);
   const choice=presetChoice.get(f);sel.value=choice?.type===type?choice.name:'';
   if(type!=='widener')disp.firstElementChild?.replaceWith(centerpiece(type,q,bpm(),sampleRate));
   paintNodes?.();ro.textContent=readout(type,q,bpm());if(timing)renderTiming(timing,q,E);
  }});
 }
}

import {EQ_HISTORY_TYPES,nativeEqHistorySupported,prepareNativeEqHistoryProfile,eqHistoryStripSupported} from './native-eq-history-profile.js?v=1';
import {EQ_HISTORY_SHAPES} from './native-eq-history-core.js?v=1';
import {connectHistoryPort} from './dsp-history.js?v=custom-history1';
import {multibandNeutral,multibandParams,multibandLatencySamples,prepareMultibandCrossovers,MULTIBAND_BANDS} from './multiband-compressor.js?v=jan1-audit-batch-r2';
import {graphicSectionQ,solveGraphicGains} from './graphic-eq-compensation.js?v=1';
import {prepareMixStageProDSP,prepareSaturationDSP,SATURATION_LATENCY,makeProSaturation,makeProDeEsser} from './mix-stage-pro-dsp.js?v=jan1-custom-history-fade-stop-r4';
export const SLOT_COUNT=5;
const P=(key,param,min,max,step,init,unit)=>({key,param,min,max,step,init,unit});
const paramValue=(value,{min,max,init})=>Number.isFinite(value)?Math.max(min,Math.min(max,value)):init;
export function fxParams(type,slot={}){if(type==='multiband')return multibandParams(slot.params);if(!Object.hasOwn(INSERTS,type))return {};const def=INSERTS[type];
 if(!def.params)return {value:paramValue(slot.value,def)};
 const params=type==='dubdelay'?delayLevels(slot.params??{}):slot.params;
 const out={};for(const q of def.params)out[q.key]=paramValue(params?.[q.key],q);return out}
// Factory values for both a new insert and its Reset action; saved params are separate.
export function factoryFxParams(type,edition){
 const def=INSERTS[type];if(!def)return {};
 const out=def.params?Object.fromEntries(def.params.map(p=>[p.key,p.init])):{value:def.init};
 if(type==='dubdelay')out.division=DELAY_DEFAULT_DIVISION;
 if(type==='reverb'){out.preDivision=1;out.decayDivision=6;}
 if(type==='proDeEsser'){out.adaptive=1;out.range=6;}
 // Most inserts start neutral; cutoff controls start at their least restrictive numeric setting.
 switch(type){
  case 'low':out.value=18000;break;
  case 'high':out.value=20;break;
  case 'comp':case 'delay':out.value=0;break;
  case 'dubcomp':Object.assign(out,{threshold:0,knee:0,makeup:0});break;
  case 'gate':out.threshold=-90;break;
  case 'limiter':out.ceiling=0;break;
  case 'reverb':case 'proSaturation':out.mix=0;break;
  case 'dubdelay':Object.assign(out,{dryLevel:100,wetLevel:0,tone:DELAY_TONE_OFF});break;
  case 'dubpitch':out.amount=0;break;
  case 'widener':out.width=100;break;
  case 'proDeEsser':out.range=0;break;
 }
 return out;
}
// Audible unity state, independent of tempo, timing controls and visual settings.
export function isNeutralInsert(type,q){
 switch(type){
  // Numeric cutoff settings always engage their advertised filters.
  // A bypassed slot, handled separately, remains true unity.
  case 'delay':case 'trim':return q.value===0;
  case 'dubcomp':return q.makeup===0&&q.ratio===1;
  case 'multiband':return multibandNeutral(q);
  case 'gate':return q.range===0||q.threshold===-90;
  case 'reverb':return q.mix===0;
  case 'proSaturation':return q.mix===0&&q.output===0;
  case 'dubdelay':return q.dryLevel===100&&q.wetLevel===0;
  case 'dubpitch':return q.amount===0;
  case 'widener':return q.width===100;
  case 'proDeEsser':return q.range===0;
  case 'graphicEq':return GRAPHIC_BANDS.every((_,i)=>q['band'+i]===0);
  case 'nodeEq':return NODE_BANDS.every(b=>q[b.key]===0);
  case 'peq':return PRO_EQ_BANDS.every(b=>q[b.key+'Enabled']===0||eqHasGain(eqShape(b,q))&&q[b.key]===0);
  default:return false;
 }
}
export const DELAY_DIVISIONS=Object.freeze([['Free (ms)',0],['1/16',.25],['1/8 triplet',1/3],['1/8',.5],['Dotted 1/8',.75],['1/4',1],['Dotted 1/4',1.5],['1/2',2]].map(Object.freeze));
export const DELAY_DEFAULT_DIVISION=4;
// Existing cutoffs top out at 12 kHz; the extended endpoint means true bypass.
export const DELAY_TONE_OFF=20000;
export function delayTempoMs(params,bpm=120){
 const note=DELAY_DIVISIONS[Math.round(params.division??0)]?.[1]??0;
 return note?60000*note/(Number.isFinite(bpm)?Math.min(320,Math.max(30,bpm)):120):params.time;
}
export const REVERB_PRE_DIVISIONS=Object.freeze([['Free (ms)',0],['1/64',1/16],['1/32',1/8],['1/16',1/4],['1/8',1/2],['1/4',1],['1/2',2]].map(Object.freeze));
export const REVERB_DECAY_DIVISIONS=Object.freeze([['Free (s)',0],['1/8',1/2],['1/4',1],['1/2',2],['1/1',4],['½ bar','half-bar'],['1 bar','bar']].map(Object.freeze));
export function reverbGridTiming(params,bpm=120,meter=[4,4]){
 const quarter=60/(Number.isFinite(bpm)?Math.max(30,Math.min(320,bpm)):120);
 const n=Math.max(1,Math.min(9,Number(meter?.[0])||4)),den=[2,4,8,16].includes(Number(meter?.[1]))?Number(meter[1]):4,bar=n*quarter*4/den;
 const pre=REVERB_PRE_DIVISIONS[Math.round(params.preDivision??0)]?.[1];
 const tail=REVERB_DECAY_DIVISIONS[Math.round(params.decayDivision??0)]?.[1];
 return {predelay:pre?1000*quarter*pre:params.predelay,decay:tail==='bar'?bar:tail==='half-bar'?bar/2:tail?quarter*tail:params.decay};
}
export function delayLevels(params={}){
 const bound=(v,max)=>Math.max(0,Math.min(max,v));
 const mix=bound(Number.isFinite(params.mix)?params.mix:30,100);
 const trim=Number.isFinite(params.wetTrim)?Math.max(-24,Math.min(6,params.wetTrim)):0;
 return {...params,dryLevel:bound(Number.isFinite(params.dryLevel)?params.dryLevel:100-mix,100),
  wetLevel:bound(Number.isFinite(params.wetLevel)?params.wetLevel:mix*10**(trim/20),200)};
}
function setDelayLevels(ctx,dry,wet,params,initial){
 const levels=delayLevels(params);
 writeParam(ctx,dry.gain,levels.dryLevel/100,initial);
 writeParam(ctx,wet.gain,levels.wetLevel/100,initial);
}
export function fxTailSeconds(fx=[]){let t=0;for(const s of fx){if(!s.on)continue;const q=fxParams(s.type,s);if(isNeutralInsert(s.type,q))continue;if(s.type==='dubpitch'&&q.amount>0)t+=.07;
 if(s.type==='multiband')t+=.024;
 if(s.type==='delay'||s.type==='dubdelay')t=Math.max(t,(q.time??s.value??250)/1000*8);
 if(s.type==='reverb')t=Math.max(t,reverbImpulseSeconds(q.decay??2.4)+(q.predelay??0)/1000);}return Math.min(12,t)}
function composite(ctx,build){const input=ctx.createGain(),output=ctx.createGain();const {nodes,update,readReduction,wetTap,dryTap,preMakeupTap,readPreMakeupScale,dispose,history}=build(input,output);
 return {input,output,...history,update,readReduction,wetTap,dryTap,preMakeupTap,readPreMakeupScale,disconnect(){dispose?.();input.disconnect();output.disconnect();for(const n of nodes)n.disconnect?.()}}}
function writeParam(ctx,p,v,initial){
 if(initial){p.value=v;return}
 const now=ctx.currentTime;
 if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(now);else p.cancelScheduledValues?.(now);
 p.setTargetAtTime(v,now,.008);
}
function wetDry(ctx,dry,wet,mix,initial,trim=0){
 const x=Math.max(0,Math.min(1,mix/100));
 writeParam(ctx,dry.gain,1-x,initial);writeParam(ctx,wet.gain,x*linear(trim),initial);
}
function wetShelf(ctx,type,at,db){const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=Math.min(at,ctx.sampleRate*.49);n.gain.value=db??0;return n}
const liveImpulseCache=new WeakMap();
export const reverbImpulseSeconds=decay=>1.32*decay;
const roomSizeInt=value=>Number.isFinite(value)?Math.min(100,Math.max(0,Math.round(value))):0;
// Simple rectangular, first-order image-source model in metres. Delays are
// excess path distances relative to the corresponding ear's direct arrival.
export function reverbRoomModel(value){
 const size=roomSizeInt(value);if(size===0)return null;
 const mix=(size-1)/99,dimensions=[4+24*mix,3.2+16.8*mix,2.5+6.5*mix];
 const [L,W,H]=dimensions,source=[L*.30,W*.37,H*.48],ear=[L*.62,W*.57,H*.49];
 const position=sign=>[ear[0],ear[1]+sign*.09,ear[2]];
 const left=position(-1),right=position(1);
 const distance=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
 const directL=distance(source,left),directR=distance(source,right);
 const walls=[
  ['front',0,0,.68],['back',0,L,.64],['left',1,0,.66],['right',1,W,.62],
  ['floor',2,0,.55],['ceiling',2,H,.49]
 ];
 const reflections=walls.map(([wall,axis,plane,reflectivity])=>{
  const image=source.slice();image[axis]=2*plane-image[axis];
  const pathL=distance(image,left),pathR=distance(image,right);
  const leftMs=(pathL-directL)*1000/343,rightMs=(pathR-directR)*1000/343;
  return {wall,delayMs:(leftMs+rightMs)*.5,leftMs,rightMs,
   leftGain:reflectivity*directL/pathL,rightGain:reflectivity*directR/pathR};
 }).sort((a,b)=>a.delayMs-b.delayMs);
 return {dimensions,reflections};
}
function impulse(ctx,decay,roomSize=0){
 const rate=ctx.sampleRate,len=Math.max(1,Math.ceil(rate*reverbImpulseSeconds(decay)));
 const live=typeof ctx.startRendering!=='function'&&typeof ctx.state==='string',bytes=len*8;
 const room=reverbRoomModel(roomSize);
 const key=room?len+':'+decay+':'+roomSize:len;
 let cache=live?liveImpulseCache.get(ctx):null;
 if(live&&!cache){cache=new Map();liveImpulseCache.set(ctx,cache);}
 if(cache?.has(key)){const old=cache.get(key);cache.delete(key);cache.set(key,old);return old;}
 const buf=ctx.createBuffer(2,len,rate);let sum=0;
 for(let c=0;c<2;c++){const d=buf.getChannelData(c);let seed=22222+c*9973;
  for(let i=0;i<len;i++){
   seed=(Math.imul(seed,1103515245)+12345)&0x7fffffff;
   // Broadband RT60: integrated wet energy falls 60 dB over one Decay.
   const t=i/(decay*rate),fade=Math.max(0,Math.min(1,(1.32-t)/.08));
   d[i]=(seed/0x40000000-1)*Math.exp(-Math.log(1000)*t)*fade;sum+=d[i]*d[i];
  }}
 // Preserve the calibrated tail exactly. The added reflections share the
 // same wet gain and pre-delay, with a small energy budget relative to it.
 if(room){
  for(let c=0;c<2;c++){
   const gains=c===0?'leftGain':'rightGain',times=c===0?'leftMs':'rightMs';
   const total=room.reflections.reduce((a,x)=>a+x[gains]**2,0);
   const scale=Math.sqrt(.04*sum/(2*total));
   const d=buf.getChannelData(c);
   for(const x of room.reflections){
    const at=x[times]*rate/1000,i=Math.floor(at),f=at-i,amp=scale*x[gains];
    if(i>=0&&i<len)d[i]+=amp*(1-f);
    if(i+1>=0&&i+1<len)d[i+1]+=amp*f;
   }
  }
 }
 // The synthesized diffuse IR has about twice as many independent taps
 // at double the sample rate. Calibrate its energy, not the sum of its taps:
 // gain falls with sqrt(1/rate), keeping |H(f)|² stable across rates. Preserve
 // the existing 48 kHz wet level as the reference. Timing and mix are separate.
 const rateGain=(44100/48000)*Math.sqrt(48000/rate);
 const result={buffer:buf,scale:.00125*rateGain/Math.max(.000125,Math.sqrt(sum/(2*len)))};
 if(cache&&bytes<=8*1024**2){
  cache.set(key,result);
  let size=[...cache.values()].reduce((n,v)=>n+v.buffer.length*8,0);
  while(cache.size>4||size>8*1024**2){const k=cache.keys().next().value;size-=cache.get(k).buffer.length*8;cache.delete(k);}
 }
 return result;
}
// Single definition used by the audible chain and the frequency display.
export const PRO_EQ_BANDS=[
 {key:'low', hz:'lowHz',freq:120,type:'lowshelf'},
 {key:'body',hz:'bodyHz',q:'bodyQ',freq:350,type:'peaking'},
 {key:'mid',hz:'midFreq',q:'midQ',freq:1000,type:'peaking'},
 {key:'presence',hz:'presenceHz',q:'presenceQ',freq:3600,type:'peaking'},
 {key:'high',hz:'highHz',freq:8000,type:'highshelf'},
];
export const PRO_EQ_SHAPES=[['peaking','Bell'],['lowshelf','Low Shelf'],['highshelf','High Shelf'],['lowpass','Low Pass'],['highpass','High Pass'],['notch','Notch'],['bandpass','Band Pass']];
export const eqShape=(band,q)=>PRO_EQ_SHAPES[q[band.key+'Shape']]?.[0]??band.type;
export const eqHasGain=t=>['peaking','lowshelf','highshelf'].includes(t);
export const eqHasQ=t=>t!=='lowshelf'&&t!=='highshelf';
const eqQ=(type,value)=>type==='lowpass'||type==='highpass'?20*Math.log10(value):value;
export function tuneParametricEqBand(n,b,rate,q,ctx){
 const enabled=q[b.key+'Enabled']!==0,mode=eqShape(b,q),type=enabled?mode:'peaking';
 const hz=Math.min(q[b.hz]??b.freq,rate*.49),gain=enabled&&eqHasGain(mode)?q[b.key]??0:0,Q=eqQ(type,q[b.q??b.key+'Q']??1);
 if(n.type!==type)n.type=type;
 if(ctx){writeParam(ctx,n.gain,gain);writeParam(ctx,n.frequency,hz);writeParam(ctx,n.Q,Q);}
 else {n.gain.value=gain;n.frequency.value=hz;n.Q.value=Q;}
 return n;
}
export function tuneParametricEq(nodes,rate,q){
 return nodes.map((n,i)=>tuneParametricEqBand(n,PRO_EQ_BANDS[i],rate,q));
}
export function parametricEqNodes(ctx,q){
 return tuneParametricEq(PRO_EQ_BANDS.map(()=>ctx.createBiquadFilter()),ctx.sampleRate,q);
}
export function measureEqResponse(nodes,frequencies){
 const magnitudes=new Float32Array(frequencies.length),phases=new Float32Array(frequencies.length),db=new Float32Array(frequencies.length);
 for(const node of nodes){
  node.getFrequencyResponse(frequencies,magnitudes,phases);
  for(let i=0;i<db.length;i++)db[i]+=20*Math.log10(Math.max(1e-9,magnitudes[i]));
 }
 return db;
}
export const GRAPHIC_BANDS=[63,125,250,500,1000,2000,4000,8000,16000];
export const NODE_BANDS=[
 {key:'low',freq:100,type:'lowshelf'},{key:'body',freq:350,type:'peaking'},
 {key:'mid',freq:1000,type:'peaking'},{key:'presence',freq:3600,type:'peaking'},
 {key:'high',freq:9000,type:'highshelf'}
];
export function graphicEqSections(q,rate){
 const commands=GRAPHIC_BANDS.map((_,i)=>q['band'+i]);
 return {gains:solveGraphicGains(rate,GRAPHIC_BANDS,commands),quality:GRAPHIC_BANDS.map(f=>graphicSectionQ(rate,f))};
}
export function eqBandNodes(ctx,type,q){
 const graphic=type==='graphicEq'?graphicEqSections(q,ctx.sampleRate):null;
 const bands=type==='graphicEq'?GRAPHIC_BANDS.map((freq,i)=>({key:'band'+i,freq,type:'peaking'})):NODE_BANDS;
 return bands.map((b,i)=>{
  const n=ctx.createBiquadFilter();n.type=b.type;n.frequency.value=Math.min(q[b.key+'Hz']??b.freq,ctx.sampleRate*.49);
  n.gain.value=graphic?graphic.gains[i]:q[b.key];n.Q.value=graphic?graphic.quality[i]:q[b.key+'Q']??1.414;return n;
 });
}
// Same existing section order, parameters and smoothing as the native
// implementations below. UI response nodes remain native and unchanged.
export function nativeHistoryEqSections(type,q,rate){
 if(type==='low'||type==='high')return [{type:type==='low'?'lowpass':'highpass',frequency:Math.min(q.value,rate*.49),Q:eqQ(type==='low'?'lowpass':'highpass',Math.SQRT1_2),gain:0}];
 if(type==='peq')return PRO_EQ_BANDS.map(b=>{const enabled=q[b.key+'Enabled']!==0,mode=eqShape(b,q),shape=enabled?mode:'peaking';return {type:shape,frequency:Math.min(q[b.hz]??b.freq,rate*.49),Q:eqQ(shape,q[b.q??b.key+'Q']??1),gain:enabled&&eqHasGain(mode)?q[b.key]??0:0};});
 if(type==='graphicEq'){const g=graphicEqSections(q,rate);return GRAPHIC_BANDS.map((f,i)=>({type:'peaking',frequency:Math.min(f,rate*.49),Q:g.quality[i],gain:g.gains[i]}));}
 if(type==='nodeEq')return NODE_BANDS.map(b=>({type:b.type,frequency:Math.min(q[b.key+'Hz']??b.freq,rate*.49),Q:q[b.key+'Q']??1.414,gain:q[b.key]}));
 throw Error('Unsupported EQ history slot');
}
function makeNativeHistoryEq(ctx,type,q,channels,seek,allow){
 if(!allow||!nativeEqHistorySupported()||!ctx[stockKey]?.nativeEqHistoryReady){if(seek)throw Error('Native-equivalent EQ history is not verified in this browser');return null;}
 let sections=nativeHistoryEqSections(type,q,ctx.sampleRate);const parameterData={};
 sections.forEach((s,j)=>{parameterData['shape'+j]=EQ_HISTORY_SHAPES.indexOf(s.type);parameterData['frequency'+j]=s.frequency;parameterData['q'+j]=s.Q;parameterData['gain'+j]=s.gain;});
 const node=new AudioWorkletNode(ctx,'dub-native-eq-history-research',{channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[channels],parameterData,processorOptions:{channels,types:sections.map(s=>s.type),history:seek??null}});
 const history=seek?connectHistoryPort(node,seek):{};
 const update=next=>{
  const fresh=nativeHistoryEqSections(type,next,ctx.sampleRate);
  fresh.forEach((s,j)=>{
   const param=key=>node.parameters.get(key+j);
   if(s.type!==sections[j].type)param('shape').setValueAtTime(EQ_HISTORY_SHAPES.indexOf(s.type),ctx.currentTime);
   if(type==='peq'||type==='graphicEq'||type==='nodeEq')writeParam(ctx,param('gain'),s.gain);
   if(type!=='graphicEq')writeParam(ctx,param('frequency'),s.frequency);
   if(type==='peq'||type==='graphicEq'||type==='nodeEq'&&s.type==='peaking')writeParam(ctx,param('q'),s.Q);
  });sections=fresh;
 };
 return {input:node,output:node,...history,update,disconnect(){try{node.port.postMessage('dispose');}catch{}if(history.closeHistoryPort)history.closeHistoryPort();else node.port.close();node.disconnect();}};
}
function makeBandEq(type){return (ctx,v,q,channels=2,seek=null,allow=false)=>makeNativeHistoryEq(ctx,type,q,channels,seek,allow)??composite(ctx,(input,output)=>{
 const nodes=eqBandNodes(ctx,type,q);
 input.connect(nodes[0]);nodes.forEach((node,i)=>node.connect(nodes[i+1]??output));
 return {nodes,update:p=>{
  const graphic=type==='graphicEq'?graphicEqSections(p,ctx.sampleRate):null;
  nodes.forEach((node,i)=>{
  if(graphic){writeParam(ctx,node.gain,graphic.gains[i]);writeParam(ctx,node.Q,graphic.quality[i]);return;}
  const k=NODE_BANDS[i].key;
  writeParam(ctx,node.gain,p[k]);
  if(type==='nodeEq'){
   writeParam(ctx,node.frequency,Math.min(p[k+'Hz'],ctx.sampleRate*.49));
   if(NODE_BANDS[i].type==='peaking')writeParam(ctx,node.Q,p[k+'Q']);
  }
 })}};
})}
const bandGain=(key,name)=>P(key,name,-15,15,.5,0,'dB');
// Web Audio's automatic makeup is the inverse of the full-scale curve
// raised to 0.6. For implementations without manual makeup, match the
// threshold-to-knee transition used by Chromium and verify in offline tests.
export function compressorAutoMakeupDb(threshold,knee,ratio){
 const slope=1/ratio;
 if(threshold>=0)return 0;
 if(knee<=0)return -.6*threshold*(1-slope);
 const start=linear(threshold),end=linear(threshold+knee);
 const curve=(x,k)=>start-Math.expm1(-k*(x-start))/k;
 let lo=.1,hi=10000,k=5;
 for(let j=0;j<15;j++){
  const diff=Math.log(curve(end*1.001,k)/curve(end,k))/Math.log(1.001);
  if(diff<slope)hi=k;else lo=k;
  k=Math.sqrt(lo*hi);
 }
 const full=end>1?20*Math.log10(curve(1,k)):20*Math.log10(curve(end,k))-(threshold+knee)*slope;
 return Math.max(0,-.6*full);
}

function setChannelMode(node,channels){
 node.channelCount=channels;node.channelCountMode='explicit';node.channelInterpretation='speakers';
}
function nativeCompressor(ctx){
 const C=globalThis.DynamicsCompressorNode;
 if(C&&'makeupGain' in C.prototype){
  try{
   const node=new C(ctx,{makeupGain:0});
   if(node.makeupGain?.value===0)return {node,manual:true};
  }catch{}
 }
 return {node:ctx.createDynamicsCompressor(),manual:false};
}
const stockDynamics=new Set(['gate','limiter','dubpitch','proDeEsser','proSaturation','dubcomp','comp']);
const stockKey=Symbol.for('dub.stockDynamics.v1');
const needsStock=data=>data?.some(strip=>strip.fx?.some(slot=>slot.on&&stockDynamics.has(slot.type)));
const needsPitch=data=>data?.some(strip=>strip.fx?.some(slot=>slot.on&&slot.type==='dubpitch'));
const needsDynamics=data=>data?.some(strip=>strip.fx?.some(slot=>slot.on&&['gate','limiter','dubcomp','comp'].includes(slot.type)));
export async function prepareStockDynamics(ctx,data){
 const pitch=!data||needsPitch(data),dynamics=!data||needsDynamics(data),pro=!data||!!data?.some(strip=>strip.fx?.some(slot=>slot.on&&slot.type==='proDeEsser'));
 const align=prepareMixerAlignment(data,ctx.sampleRate);
 const multiband=!data||data.some(d=>d.fx?.some(s=>s.type==='multiband'));
 const sat=!data||!!data?.some(strip=>strip.fx?.some(slot=>slot.on&&slot.type==='proSaturation'&&fxParams(slot.type,slot).mix>0));
 if(!ctx.audioWorklet||!globalThis.AudioWorkletNode){if(data)throw Error('This insert needs browser AudioWorklet support.');return false;}
 const state=ctx[stockKey]??(ctx[stockKey]={});
 const load=(key,url,label)=>{
  if(state[key+'Ready'])return Promise.resolve(true);
  state[key+'Loading']??=ctx.audioWorklet.addModule(url).then(()=>{state[key+'Ready']=true;return true;}).catch(()=>{state[key+'Loading']=null;throw Error(label+' could not load in this browser.');});
  return state[key+'Loading'];
 };
 const guard=load('pcmGuard','./pcm-guard-worklet.js?v=jan1-pcm-guard-r1','Mixer PCM protection');
 const pdc=load('technicalPdc','./technical-pdc-worklet.js?v=integer-r1','Technical PDC');
 const jobs=[align,guard,pdc];
 const eq=!data||data.some(d=>d.fx?.some(s=>s.on&&EQ_HISTORY_TYPES.has(s.type)));
 if(eq&&await prepareNativeEqHistoryProfile())jobs.push(load('nativeEqHistory','./native-eq-history-worklet.js?v=jan1-native-eq-history-r1','Native-equivalent EQ history'));
 if(pro)jobs.push(prepareMixStageProDSP(ctx));
 if(sat)jobs.push(prepareSaturationDSP(ctx));
 if(dynamics)jobs.push(load('dynamics','./stock-dynamics-worklet.js?v=jan1-custom-history-fade-stop-r4','Mixer Dynamics'));
 if(multiband)jobs.push(load('multiband','./multiband-worklet.js?v=jan1-multiband-history1','Multiband Compressor'));
 if(pitch)jobs.push(load('pitch','./pitch-worklet-build417.js?v=jan1-tune-feature-r1','Dub Tune'));
 if(data){await Promise.all(jobs);return true;}
 const settled=await Promise.allSettled(jobs);
 // No unprotected fallback, even for an empty mixer.
 for(const required of settled.slice(0,3))if(required.status==='rejected')throw required.reason;
 return true;
}
function pitchEffect(ctx,controls,channels,seek=null){
 const node=new AudioWorkletNode(ctx,'dub-pitch',{channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[channels],processorOptions:{controls,seed:seek?.seed??null,captureAt:seek?.captureAt??null,captureFrames:seek?.captureFrames??null}});
 let meter=null;const history=connectHistoryPort(node,seek,data=>{meter=data;});
 return {input:node,output:node,...history,update:controls=>node.port.postMessage({type:'controls',controls}),readPitch:()=>meter?.voiced??null,readPitchSignal:()=>meter?.peak??null,disconnect(){history.closeHistoryPort();node.disconnect();}};
}
function stockEffect(ctx,type,controls,channels,seek=null){
 const node=new AudioWorkletNode(ctx,'dub-stock-dynamics',{channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[channels],processorOptions:{type,controls,history:seek}});
 // The worklet's connect() reads its output. Give meters a separate pre-DSP tap.
 const input=ctx.createGain();input.connect(node);
 let reduction=null,gateOpen=null,signal=null,watchers=0;
 const limiterFrames=[];
 const receive=data=>{reduction=Number.isFinite(data?.reductionDb)?data.reductionDb:null;gateOpen=typeof data?.gateOpen==='boolean'?data.gateOpen:null;signal=data?.signal??null;if(signal?.limiterWave){limiterFrames.push(signal);if(limiterFrames.length>10)limiterFrames.shift();}};
 const history=seek?connectHistoryPort(node,seek,receive):{};if(!seek)node.port.onmessage=({data})=>receive(data);
 return {input,output:node,...history,update:controls=>node.port.postMessage({type:'controls',controls}),readReduction:()=>reduction,readGateOpen:()=>gateOpen,readStockSignal:()=>signal,readLimiterFrames:()=>limiterFrames,
 monitorStockSignal(on){watchers=Math.max(0,watchers+(on?1:-1));if(!watchers)limiterFrames.length=0;if(watchers<=1)node.port.postMessage({type:'monitor',enabled:watchers>0});},
 disconnect(){input.disconnect();if(history.closeHistoryPort)history.closeHistoryPort();else node.port.close();node.disconnect();}};
}
function multibandEffect(ctx,q,channels=2,seek){
 let params=multibandParams(q),reduction=null;
 const node=new AudioWorkletNode(ctx,'dub-multiband',{channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[channels],processorOptions:{controls:params,filters:prepareMultibandCrossovers(ctx.sampleRate,params),seek}});
 const read=data=>{if(Array.isArray(data?.bandReduction)&&data.bandReduction.length===3)reduction=data.bandReduction;};
 const history=seek?connectHistoryPort(node,seek,read):null;if(!history)node.port.onmessage=({data})=>read(data);
 return {...history,input:node,output:node,readBandReduction:()=>reduction?.slice()??null,readReduction:()=>reduction?Math.max(...reduction):0,
  update(value){const next=multibandParams(value),changed=params.lowCrossover!==next.lowCrossover||params.highCrossover!==next.highCrossover;params=next;
   const message={type:'controls',controls:params};if(changed)message.filters=prepareMultibandCrossovers(ctx.sampleRate,params);node.port.postMessage(message);},
  disconnect(){if(history?.closeHistoryPort)history.closeHistoryPort();else node.port.close();node.disconnect();}};
}
export const INSERTS={
 multiband:{title:'Dub Multiband Compressor',params:[P('lowCrossover','Low crossover',100,1000,1,250,'Hz'),P('highCrossover','High crossover',1000,12000,1,3000,'Hz'),...MULTIBAND_BANDS.flatMap(b=>[P(b+'Threshold','Threshold',-60,0,1,-18,'dBFS'),P(b+'Ratio','Ratio',1,20,.1,1,''),P(b+'Attack','Attack',1,200,1,10,'ms'),P(b+'Release','Release',20,1000,1,180,'ms'),P(b+'Makeup','Makeup',-18,18,.1,0,'dB')])],make:(ctx,v,q,channels,seek)=>multibandEffect(ctx,q,channels,seek)},
 proSaturation:{title:'Dub Saturation Pro',params:[P('drive','Drive',0,24,.5,6,'dB'),P('mix','Mix',0,100,1,65,'%'),P('output','Output',-24,12,.5,0,'dB')],make:(ctx,v,q,channels,seek=null)=>makeProSaturation(ctx,q,channels,seek)},
 proDeEsser:{title:'Dub De-Esser Pro',params:[P('frequency','Frequency',2500,12500,50,6400,'Hz'),P('threshold','Threshold',-60,0,1,-31,'dBFS'),P('range','Max reduction',0,18,.5,9,'dB'),P('release','Release',20,400,1,94,'ms'),P('adaptive','Automatic threshold',0,1,1,0,'')],make:(ctx,v,q,channels,seek=null)=>makeProDeEsser(ctx,q,channels,seek)},
 dubpitch:{title:'Dub Tune',param:'Amount',min:0,max:100,step:1,init:85,unit:'%',params:[P('amount','Amount',0,100,1,85,'%'),P('speed','Retune',1,200,1,40,'ms'),P('root','Key',0,11,1,0,''),P('scale','Scale',0,10,1,0,''),P('humanize','Humanize',0,100,1,100,'%'),P('tolerance','Tolerance',0,35,1,0,'¢'),P('noteMask','Custom Notes',0,4095,1,0,''),P('pitchRange','Voice Range',0,1,1,0,''),P('transition','Transition',0,800,1,0,'ms'),P('vibrato','Vibrato',0,100,1,0,'%')],
  make:(ctx,v,q,channels=2,seek=null)=>pitchEffect(ctx,q,channels,seek)},
 gate:{title:'Noise Gate',param:'Threshold',min:-90,max:0,step:1,init:-45,unit:'dBFS',params:[P('threshold','Threshold',-90,0,1,-45,'dBFS'),P('attack','Attack',.1,100,.1,2,'ms'),P('hold','Hold',0,500,1,35,'ms'),P('release','Release',5,2000,5,120,'ms'),P('range','Range',0,90,1,60,'dB')],
  make:(ctx,v,q,channels=2,seek=null)=>stockEffect(ctx,'gate',q,channels,seek)},
 limiter:{title:'Sample Peak Limiter',param:'Ceiling',min:-24,max:0,step:.1,init:-1,unit:'dBFS',params:[P('ceiling','Ceiling',-24,0,.1,-1,'dBFS'),P('release','Release',5,2000,5,80,'ms'),P('inputGain','Input Gain',-24,24,.1,0,'dB')],
  make:(ctx,v,q,channels=2,seek=null)=>stockEffect(ctx,'limiter',q,channels,seek)},
 graphicEq:{title:'Graphic EQ',param:'63 Hz',min:-15,max:15,step:.5,init:0,unit:'dB',
  params:GRAPHIC_BANDS.map((f,i)=>bandGain('band'+i,f>=1000?f/1000+'k':String(f))),make:makeBandEq('graphicEq')},
 nodeEq:{title:'Dub EQ',param:'Low shelf gain',min:-15,max:15,step:.5,init:0,unit:'dB',
  params:NODE_BANDS.flatMap(b=>[
   bandGain(b.key,b.key),P(b.key+'Hz','Frequency',20,20000,1,b.freq,'Hz'),
   ...(b.type==='peaking'?[P(b.key+'Q','Q',.3,12,.1,1.4,'')]:[])
  ]),make:makeBandEq('nodeEq')},
 trim:{title:'Trim',param:'Gain',min:-24,max:12,step:.5,init:0,unit:'dB',make:(ctx,v)=>{const n=ctx.createGain();n.gain.value=linear(v);return simpleEffect(ctx,n,p=>writeParam(ctx,n.gain,linear(p.value)))}},
 low:{title:'Low-pass',param:'Cutoff',min:100,max:18000,step:20,init:18000,unit:'Hz',make:(ctx,v,q,channels=2,seek=null,allow=false)=>makeNativeHistoryEq(ctx,'low',q,channels,seek,allow)??simpleFilter(ctx,'lowpass',v)},
 high:{title:'High-pass',param:'Cutoff',min:20,max:4000,step:5,init:80,unit:'Hz',make:(ctx,v,q,channels=2,seek=null,allow=false)=>makeNativeHistoryEq(ctx,'high',q,channels,seek,allow)??simpleFilter(ctx,'highpass',v)},
 peq:{title:'Dub Pro EQ',param:'Mid gain',min:-15,max:15,step:.1,init:0,unit:'dB',
  params:[
   P('low','Low shelf',-15,15,.1,0,'dB'),P('mid','Mid gain',-15,15,.1,0,'dB'),
   P('midFreq','Mid frequency',20,20000,1,1000,'Hz'),P('midQ','Mid Q',.3,12,.05,1,''),
   P('high','High shelf',-15,15,.1,0,'dB'),
   ...PRO_EQ_BANDS.filter(b=>b.key!=='mid').flatMap(b=>[
    P(b.hz,'Frequency',20,20000,1,b.freq,'Hz'),
    ...(b.q?[P(b.key,'Gain',-15,15,.1,0,'dB'),P(b.q,'Q',.3,12,.05,1,'')]:[])
   ]),
   ...PRO_EQ_BANDS.flatMap(b=>[
    P(b.key+'Shape','Filter shape',0,PRO_EQ_SHAPES.length-1,1,PRO_EQ_SHAPES.findIndex(x=>x[0]===b.type),''),
    P(b.key+'Enabled','Enable band',0,1,1,1,''),
    ...(!b.q?[P(b.key+'Q','Q',.3,12,.05,1,'')]:[])
   ])
  ],
  make:(ctx,v,q,channels=2,seek=null,allow=false)=>makeNativeHistoryEq(ctx,'peq',q,channels,seek,allow)??composite(ctx,(input,output)=>{
   const nodes=parametricEqNodes(ctx,q);
   input.connect(nodes[0]);nodes.forEach((n,i)=>n.connect(nodes[i+1]??output));
   return {nodes,update:p=>nodes.forEach((n,i)=>tuneParametricEqBand(n,PRO_EQ_BANDS[i],ctx.sampleRate,p,ctx))};
  })},
 widener:{title:'Stereo Widener',param:'Width',min:0,max:200,step:1,init:130,unit:'%',
  params:[P('width','Width',0,200,1,130,'%')],
  make:(ctx,v,q,channels=2)=>{
   if(channels===1){const mono=ctx.createGain();setChannelMode(mono,1);return simpleEffect(ctx,mono,()=>{});}
   return composite(ctx,(input,output)=>{const w=q.width/100,split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2),g=[];
   input.channelCount=2;input.channelCountMode='explicit';input.channelInterpretation='speakers';
   input.connect(split);for(let i=0;i<4;i++){const n=ctx.createGain();n.gain.value=(i===0||i===3)?(1+w)/2:(1-w)/2;split.connect(n,i%2);n.connect(merge,0,i>>1);g.push(n)}
   merge.connect(output);return {nodes:[split,merge,...g],update:p=>g.forEach((n,i)=>writeParam(ctx,n.gain,(1+(i===0||i===3?1:-1)*p.width/100)/2))}});}},
 comp:{title:'Compressor',param:'Threshold',min:-60,max:0,step:1,init:-20,unit:'dBFS',make:(ctx,v,q,channels=2,seek=null)=>{
  const controls=threshold=>({threshold,knee:30,ratio:4,attack:9,release:180,legacy:true});
  if(ctx[stockKey]?.dynamicsReady){
   const processor=stockEffect(ctx,'dubcomp',controls(v),channels,seek);
   const write=processor.update;
   return {...processor,update:p=>write(controls(p.value))};
  }
  if(seek)throw Error('Custom compressor history requires its worklet');
  return composite(ctx,(input,output)=>{
   const {node:n,manual}=nativeCompressor(ctx),gain=ctx.createGain(),knee=30,ratio=4;
   const compensate=threshold=>manual?1:linear(-compressorAutoMakeupDb(threshold,knee,ratio));
   n.threshold.value=v;n.knee.value=knee;n.ratio.value=ratio;n.attack.value=.009;n.release.value=.18;
   gain.gain.value=compensate(v);input.connect(n);n.connect(gain);gain.connect(output);
   return {nodes:[n,gain],update:p=>{writeParam(ctx,n.threshold,p.value);writeParam(ctx,gain.gain,compensate(p.value));}};
  });
 }},
 dubcomp:{title:'Dub Compressor',param:'Threshold',min:-48,max:0,step:1,init:-18,unit:'dBFS',
  params:[P('threshold','Threshold',-48,0,1,-18,'dBFS'),P('ratio','Ratio',1,20,.5,4,':1'),P('attack','Attack',1,200,1,10,'ms'),P('release','Release',20,1000,5,180,'ms'),P('makeup','Makeup',0,24,.5,3,'dB'),P('knee','Knee',0,40,1,18,'dB')],
  make:(ctx,v,q,channels=2,seek=null)=>composite(ctx,(input,output)=>{
   if(ctx[stockKey]?.dynamicsReady){
    const comp=stockEffect(ctx,'dubcomp',q,channels,seek),makeup=ctx.createGain();
    setChannelMode(makeup,channels);makeup.gain.value=linear(q.makeup);
    input.connect(comp.input);comp.output.connect(makeup);makeup.connect(output);
    return {nodes:[makeup],preMakeupTap:comp.output,readPreMakeupScale:()=>1,readReduction:comp.readReduction,dispose:()=>comp.disconnect(),history:seek?{restorePitchFrame:comp.restorePitchFrame,restorePitch:comp.restorePitch,seedReadyFrame:comp.seedReadyFrame,armedPitchFrame:comp.armedPitchFrame,restoredPitchFrame:comp.restoredPitchFrame,capturePitch:comp.capturePitch,closeHistoryPort:comp.closeHistoryPort}:null,
     update:p=>{comp.update(p);writeParam(ctx,makeup.gain,linear(p.makeup));}};
   }
   if(seek)throw Error('Custom compressor history requires its worklet');
   const {node:c,manual}=nativeCompressor(ctx),g=ctx.createGain();
   setChannelMode(c,channels);setChannelMode(g,channels);
   const net=p=>linear(p.makeup-(manual?0:compressorAutoMakeupDb(p.threshold,p.knee??18,p.ratio)));
   c.threshold.value=q.threshold;c.ratio.value=q.ratio;c.knee.value=q.knee??18;c.attack.value=q.attack/1000;c.release.value=q.release/1000;g.gain.value=net(q);
   input.connect(c);c.connect(g);g.connect(output);
   return {nodes:[c,g],preMakeupTap:c,readPreMakeupScale:()=>manual?1:linear(-compressorAutoMakeupDb(c.threshold.value,c.knee.value,c.ratio.value)),readReduction:()=>Math.max(0,-c.reduction),update:p=>{writeParam(ctx,c.knee,p.knee??18);writeParam(ctx,c.threshold,p.threshold);writeParam(ctx,c.ratio,p.ratio);writeParam(ctx,c.attack,p.attack/1000);writeParam(ctx,c.release,p.release/1000);writeParam(ctx,g.gain,net(p))}}})},
 reverb:{title:'Reverb',param:'Mix',min:0,max:100,step:1,init:28,unit:'%',
  params:[P('mix','Mix',0,100,1,28,'%'),P('decay','Decay',.3,8,.1,2.4,'s'),P('roomSize','Room Size',0,100,1,0,''),P('predelay','Pre-delay',0,200,1,12,'ms'),P('lowDamp','Low damp',-24,0,1,0,'dB'),P('highDamp','High damp',-24,0,1,0,'dB'),P('wetTrim','Wet trim',-24,6,1,0,'dB'),P('preDivision','Pre-delay division',0,REVERB_PRE_DIVISIONS.length-1,1,0,''),P('decayDivision','Decay division',0,REVERB_DECAY_DIVISIONS.length-1,1,0,'')],
  make:(ctx,v,q,channels=2)=>composite(ctx,(input,output)=>{const dry=ctx.createGain(),wet=ctx.createGain(),pre=ctx.createDelay(4.01),conv=ctx.createConvolver(),calibrated=ctx.createGain();
   // Keep a short stereo source stereo while existing samples leave the
   // delay line; without this, an ended source may be downmixed to mono.
   setChannelMode(pre,channels);
   conv.normalize=false;
   const live=typeof ctx.startRendering!=='function'&&typeof ctx.state==='string';
   let decay=q.decay,targetDecay=decay,room=roomSizeInt(q.roomSize),targetRoom=room,responseTimer=null,lastResponseAt=-Infinity;
   const stopPending=()=>{if(responseTimer!==null){clearTimeout(responseTimer);responseTimer=null;}};
   // Apply the W3C equal-power gain explicitly, without the browser's IR pre-processing.
   function setResponse(seconds,size){const ir=impulse(ctx,seconds,size);conv.buffer=ir.buffer;calibrated.gain.value=ir.scale;}
   function commitResponse(){responseTimer=null;if(ctx.state==='closed'||decay===targetDecay&&room===targetRoom)return;setResponse(targetDecay,targetRoom);decay=targetDecay;room=targetRoom;lastResponseAt=performance.now();}
   const lo=wetShelf(ctx,'lowshelf',250,q.lowDamp),hi=wetShelf(ctx,'highshelf',4500,q.highDamp);wetDry(ctx,dry,wet,q.mix,true,q.wetTrim);pre.delayTime.value=q.predelay/1000;setResponse(decay,room);
   input.connect(dry);dry.connect(output);input.connect(pre);pre.connect(conv);conv.connect(calibrated);calibrated.connect(lo);lo.connect(hi);hi.connect(wet);wet.connect(output);
   return {nodes:[dry,wet,pre,conv,calibrated,lo,hi],wetTap:wet,dryTap:dry,dispose:stopPending,update:p=>{
    wetDry(ctx,dry,wet,p.mix,false,p.wetTrim);writeParam(ctx,pre.delayTime,p.predelay/1000);writeParam(ctx,lo.gain,p.lowDamp??0);writeParam(ctx,hi.gain,p.highDamp??0);
    const size=roomSizeInt(p.roomSize);
    if(targetDecay!==p.decay||targetRoom!==size){
     targetDecay=p.decay;targetRoom=size;
     if(decay===targetDecay&&room===targetRoom){stopPending();return;}
     // First change is immediate; continuous drags are rate-limited so a
     // costly IR rebuild cannot monopolize the main thread. A pending
     // commit always reads the newest parameters (no endless debounce).
     const wait=Math.max(0,100-(performance.now()-lastResponseAt));
     if(!live||wait===0){stopPending();commitResponse();}
     else if(responseTimer===null)responseTimer=setTimeout(commitResponse,wait);
    }
   }}})},
 delay:{title:'Delay (wet)',param:'Time',min:0,max:1000,step:5,init:250,unit:'ms',make:(ctx,v,q,channels=2)=>{const n=ctx.createDelay(2);setChannelMode(n,channels);n.delayTime.value=v/1000;return simpleEffect(ctx,n,p=>writeParam(ctx,n.delayTime,p.value/1000))}},
 dubdelay:{title:'Dub Delay',param:'Time',min:30,max:1500,step:5,init:375,unit:'ms',
  params:[P('time','Time',30,1500,5,375,'ms'),P('feedback','Feedback',0,85,1,42,'%'),P('dryLevel','Dry level',0,100,1,70,'%'),P('wetLevel','Wet level',0,200,1,30,'%'),P('tone','High cut',500,DELAY_TONE_OFF,50,4200,'Hz'),P('lowDamp','Low damp',-24,0,1,0,'dB'),P('division','Tempo division',0,DELAY_DIVISIONS.length-1,1,0,'')],
  make:(ctx,v,q,channels=2)=>composite(ctx,(input,output)=>{
   const dry=ctx.createGain(),wet=ctx.createGain(),first=ctx.createDelay(4.01),repeat=ctx.createDelay(4.01),fb=ctx.createGain(),lp=ctx.createBiquadFilter();
   // Native DelayNode histories otherwise collapse from stereo to mono
   // when a short source ends before the delayed audio has left the FIFO.
   setChannelMode(first,channels);setChannelMode(repeat,channels);
   // A native feedback cycle adds a rendering block. Keep the first echo on
   // an acyclic path and subtract that block only from the return delay.
   const block=(Number.isInteger(ctx.renderQuantumSize)&&ctx.renderQuantumSize>0?ctx.renderQuantumSize:128)/ctx.sampleRate;
   const times=(p,initial=false)=>{
    const seconds=p.time/1000;
    writeParam(ctx,first.delayTime,seconds,initial);writeParam(ctx,repeat.delayTime,Math.max(block,seconds-block),initial);
   };
   const feedback=p=>Math.max(0,Math.min(.85,p.feedback/100)),lo=wetShelf(ctx,'lowshelf',250,q.lowDamp);
   setDelayLevels(ctx,dry,wet,q,true);times(q,true);fb.gain.value=feedback(q);
   lp.type='lowpass';
   // Butterworth damping keeps the loop's filter response at or below unity.
   // The default resonant Q can make feedback below 100% grow at the cutoff.
   lp.Q.value=-3.01029995664;
   const toneIn=ctx.createGain(),color=ctx.createGain(),flat=ctx.createGain();
   function tone(p,initial=false){
    const enabled=p.tone<DELAY_TONE_OFF;
    writeParam(ctx,lp.frequency,Math.min(p.tone,ctx.sampleRate*.49),initial);
    writeParam(ctx,color.gain,enabled?1:0,initial);writeParam(ctx,flat.gain,enabled?0:1,initial);
   }
   input.connect(dry);dry.connect(output);input.connect(first);first.connect(toneIn);
   toneIn.connect(lp);lp.connect(color).connect(lo);toneIn.connect(flat).connect(lo);
   lo.connect(wet);wet.connect(output);lo.connect(fb);fb.connect(repeat);repeat.connect(toneIn);
   tone(q,true);
   return {nodes:[dry,wet,first,repeat,fb,lp,lo,toneIn,color,flat],wetTap:wet,dryTap:dry,update:p=>{
    setDelayLevels(ctx,dry,wet,p,false);times(p);writeParam(ctx,lo.gain,p.lowDamp??0);writeParam(ctx,fb.gain,feedback(p));tone(p);
   }}})}
};
export function stockFilterNode(ctx,type,value){
 const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=Math.min(value,ctx.sampleRate*.49);
 // Web Audio's low/high-pass resonance is in dB, not linear Q.
 n.Q.value=eqQ(type,Math.SQRT1_2);return n;
}
function simpleEffect(ctx,node,update){
 const input=ctx.createGain();input.connect(node);
 return {input,output:node,update,disconnect(){input.disconnect();node.disconnect();}};
}
function simpleFilter(ctx,type,value){const node=stockFilterNode(ctx,type,value);
 return simpleEffect(ctx,node,p=>writeParam(ctx,node.frequency,Math.min(p.value,ctx.sampleRate*.49)))}

export const linear=db=>10**(db/20);
export const DESK_EQ_BANDS=[
 {label:'LOW',hz:100,type:'lowshelf',color:'#b2503e'},
 {label:'LOW MID',hz:350,type:'peaking',color:'#a36516'},
 {label:'HIGH MID',hz:2400,type:'peaking',color:'#167f6e'},
 {label:'HIGH',hz:8500,type:'highshelf',color:'#3d6cad'}
];
export const deskEqValues=value=>DESK_EQ_BANDS.map((_,i)=>typeof value?.[i]==='number'&&Number.isFinite(value[i])?Math.max(-12,Math.min(12,value[i])):0);
export function stripData(id,name,kind){return {id,name,kind,deskEq:[0,0,0,0],level:0,pan:0,mute:false,output:'main',fx:Array.from({length:SLOT_COUNT},()=>({type:'',value:0,on:true})),sends:Array.from({length:SLOT_COUNT},()=>({target:'',db:-18}))}}
// Same mid/side width and 3 dB depth taper as the standalone Orbit Lab.
// Pan stays in the DAW's native panner. The neutral stage is unity.
export function orbitCoefficients(width=1,depth=0){
 const w=Math.min(1.5,Math.max(0,width)),z=Math.min(1,Math.max(0,depth)),a=linear(-3*z);
 return [a*(1+w)/2,a*(1-w)/2];
}
const stripId=d=>d&&typeof d==='object'?d.id:d;
const outputDestination=(source,dest)=>['track','aux'].includes(source?.kind)&&
 (dest?.kind==='aux'||source.kind==='track'&&dest?.kind==='track')&&source.id!==dest.id;
export function canRouteTrackOutput(source,dest,strips){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d]));
 const from=ids.get(stripId(source)),target=ids.get(stripId(dest));
 if(!outputDestination(from,target)||from.sends?.some(s=>s.target===target.id))return false;
 const outputs=resolveStripOutputs(ids);
 return !routeReaches(target.id,from.id,resolveStripSends(ids,outputs),outputs);
}
// Build a safe topology in one pass. Corrupted imported cycles are never
// wired: every participant falls back to Main, while incoming edges survive.
export function resolveStripOutputs(strips){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d])),out=new Map();
 for(const d of ids.values()){
  const target=ids.get(d.output);
  out.set(d.id,d.kind==='main'?null:d.output==='none'&&(d.kind==='track'||d.kind==='aux')?'none':
   outputDestination(d,target)||target?.kind==='bus'&&(d.kind==='track'||d.kind==='aux')?target.id:'main');
 }
 const visited=new Set();
 for(const d of ids.values()){
  if(!['track','aux'].includes(d.kind)||visited.has(d.id))continue;
  const path=[],index=new Map();let current=d.id;
  while(['track','aux'].includes(ids.get(current)?.kind)&&!visited.has(current)){
   if(index.has(current)){for(const id of path.slice(index.get(current)))out.set(id,'main');break;}
   index.set(current,path.length);path.push(current);current=out.get(current);
  }
  for(const id of path)visited.add(id);
 }
 return out;
}
function routeReaches(source,goal,accepted,outputs){
 const seen=new Set(),stack=[source];
 while(stack.length){
  const id=stack.pop();if(id===goal)return true;if(seen.has(id))continue;seen.add(id);
  const output=outputs.get(id);if(output!=null&&output!=='none')stack.push(output);
  for(const send of accepted.get(id)??[])if(send)stack.push(send.target);
 }
 return false;
}
// Keep slot numbers stable. If an imported/corrupted session already has
// a loop, drop the edge that closes it in strip/slot order (never wire it).
export function resolveStripSends(strips,outputs=resolveStripOutputs(strips)){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d])),accepted=new Map();
 for(const d of ids.values()){
  if(d.kind!=='track'&&d.kind!=='aux')continue;
  const sends=[];accepted.set(d.id,sends);
  for(const [i,s] of (d.sends??[]).slice(0,SLOT_COUNT).entries()){
   if(ids.get(s?.target)?.kind!=='aux'||outputs.get(d.id)===s.target||routeReaches(s.target,d.id,accepted,outputs))continue;
   sends[i]={target:s.target,db:Number.isFinite(s.db)?Math.max(-60,Math.min(0,s.db)):-18};
  }
 }
 return accepted;
}
export function canRouteAuxSend(source,dest,strips){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d]));
 const from=ids.get(stripId(source)),to=ids.get(stripId(dest));
 if(!from||!to||to.kind!=='aux'||from.output===to.id)return false;
 const outputs=resolveStripOutputs(ids);
 return ['track','aux'].includes(from.kind)&&!routeReaches(to.id,from.id,resolveStripSends(ids,outputs),outputs);
}
export function trackSoloPlan(strips,outputs=resolveStripOutputs(strips)){
 const tracks=strips.filter(d=>d.kind==='track'),byId=new Map(tracks.map(d=>[d.id,d]));
 const solo=tracks.filter(d=>d.solo);
 if(!solo.length){
  const ids=new Set(tracks.filter(d=>!d.mute).map(d=>d.id));
  return {sources:ids,outputs:ids};
 }
 const reverse=new Map();
 for(const d of tracks){const to=outputs.get(d.id);if(!byId.has(to))continue;const list=reverse.get(to)??[];list.push(d.id);reverse.set(to,list);}
 const visited=new Set(),sources=new Set(),stack=solo.map(d=>d.id);
 while(stack.length){
  const id=stack.pop();if(visited.has(id))continue;visited.add(id);
  if(byId.get(id)?.mute)continue;
  sources.add(id);for(const from of reverse.get(id)??[])stack.push(from);
 }
 const active=new Set(sources);
 for(const d of solo){
  if(d.mute)continue;
  let id=outputs.get(d.id);
  while(byId.has(id)&&!active.has(id)){
   if(byId.get(id).mute)break;
   active.add(id);id=outputs.get(id);
  }
 }
 return {sources,outputs:active};
}
export function auxMonitorPlan(data,outputs=resolveStripOutputs(data),excluded=new Set()){
 const returns=new Set(data.filter(d=>d.kind==='aux'&&d.solo).map(d=>d.id));
 if(!returns.size)return null;
 const sendPlan=resolveStripSends(data),reverse=new Map();
 const connect=(from,to)=>{const list=reverse.get(to)??[];list.push(from);reverse.set(to,list);};
 for(const d of data){
  if(d.kind==='track'||d.kind==='aux')connect(d.id,outputs.get(d.id));
  for(const send of sendPlan.get(d.id)??[])if(send)connect(d.id,send.target);
 }
 const chain=new Set(),stack=[...returns];
 while(stack.length){const id=stack.pop();if(chain.has(id))continue;chain.add(id);for(const from of reverse.get(id)??[])stack.push(from);}
 const feeders=new Set(data.filter(d=>d.kind==='track'&&chain.has(d.id)).map(d=>d.id));
 const carrying=new Set(data.filter(d=>feeders.has(d.id)&&!d.mute).map(d=>d.id));
 const sources=new Set([...carrying].filter(id=>!excluded.has(id))),direct=new Set(returns);
 // Explicit track solos continue to use their ordinary dry paths and FX
 // returns. Automatic aux feeders remain monitor-only unless soloed by hand.
 if(data.some(d=>d.kind==='track'&&d.solo)){
  const manual=trackSoloPlan(data,outputs),fx=[...manual.outputs],seen=new Set(fx);
  for(const id of manual.sources)sources.add(id);
  for(const id of manual.outputs){carrying.add(id);direct.add(id);}
  while(fx.length){
   const id=fx.pop(),targets=[outputs.get(id),...(sendPlan.get(id)??[]).map(s=>s?.target)];
   for(const target of targets){
    if(!data.some(d=>d.id===target&&d.kind==='aux')||seen.has(target))continue;
    seen.add(target);direct.add(target);fx.push(target);
   }
  }
 }
 // Preserve the path to Master when a soloed return outputs into another Aux.
 for(const id of returns){
  let downstream=outputs.get(id);
  while(data.some(d=>d.id===downstream&&d.kind==='aux')&&!direct.has(downstream)){
   direct.add(downstream);downstream=outputs.get(downstream);
  }
 }
 return {returns,feeders,outputs:carrying,sources,direct};
}
// FIR interpolation/decimation delay is exact and sample-rate independent.
export async function prepareMixerAlignment(data,rate){}
export function insertAlgorithmicLatencySamples(rate,slot){
 if(slot?.type==='multiband')return multibandLatencySamples(rate);
 if(!slot?.on||!Object.hasOwn(INSERTS,slot.type))return 0;
 const q=fxParams(slot.type,slot);
 if(isNeutralInsert(slot.type,q))return 0;
 if(slot.type==='dubpitch')return Math.round(rate*.025);
 if(slot.type==='dubcomp'||slot.type==='comp')return Math.floor(rate*.006);
 if(slot.type==='proSaturation'&&q.mix>0)return SATURATION_LATENCY;
 // Delay/Reverb predelay, filter phase, and tails are artistic, not PDC.
 return 0;
}
// Topological longest-path layout. Every fan-in waits for its latest input;
// the faster branches receive only their difference, never the whole latency.
export function planMixerAlignment(strips,rate){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d]));
 const outputs=resolveStripOutputs(ids),sends=resolveStripSends(ids),byStrip=new Map(),indegree=new Map(),edges=new Map(),dest=[];
 for(const d of ids.values()){
  const insertSamples=(d.fx??[]).reduce((sum,s)=>sum+insertAlgorithmicLatencySamples(rate,s),0);
  byStrip.set(d.id,{inputSamples:0,insertSamples,postSamples:0,clipDelaySamples:0,routeDelaySamples:0,sendDelaySamples:[]});
  indegree.set(d.id,0);
 }
 for(const d of ids.values()){
  const children=[],out=outputs.get(d.id);
  if(out===null)dest.push(d.id);else if(ids.has(out))children.push({target:out,index:null});
  (sends.get(d.id)??[]).forEach((send,index)=>{if(send)children.push({target:send.target,index});});
  edges.set(d.id,children);
  for(const {target} of children)indegree.set(target,indegree.get(target)+1);
 }
 const work=[...byStrip.keys()].filter(id=>indegree.get(id)===0);
 for(let j=0;j<work.length;j++){
  const id=work[j],row=byStrip.get(id);
  row.postSamples=row.inputSamples+row.insertSamples;
  row.clipDelaySamples=ids.get(id)?.kind==='track'?row.inputSamples:0;
  for(const {target} of edges.get(id)){
   const child=byStrip.get(target);
   child.inputSamples=Math.max(child.inputSamples,row.postSamples);
   if(indegree.set(target,indegree.get(target)-1).get(target)===0)work.push(target);
  }
 }
 if(work.length!==byStrip.size)throw Error('Cannot align a feedback routing loop.');
 const outputSamples=Math.max(0,...dest.map(id=>byStrip.get(id).postSamples));
 for(const [id,children] of edges){
  const row=byStrip.get(id);
  for(const {target,index} of children){
   const samples=byStrip.get(target).inputSamples-row.postSamples;
   if(index==null)row.routeDelaySamples=samples;else row.sendDelaySamples[index]=samples;
  }
 }
 for(const id of dest){const row=byStrip.get(id);row.routeDelaySamples=outputSamples-row.postSamples;}
 const stableIds=[...ids.keys()].sort((a,b)=>String(typeof a+a).localeCompare(String(typeof b+b)));
 const key=JSON.stringify([rate,outputSamples,stableIds.map(id=>[
  id,outputs.get(id),edges.get(id).map(e=>[e.target,e.index]),byStrip.get(id)
 ])]);
 return {key,sampleRate:rate,outputSamples,outputSeconds:outputSamples/rate,byStrip};
}

export function createRouter(ctx,destination,readTempo,readMeter,options={}){
 const strips=new Map();
 let auxMonitorExcluded=new Set(),lastRouting=[],pendingRouting=null;
 let activeAlignment=planMixerAlignment([],ctx.sampleRate);
 const frozen=()=>typeof options.canReconfigure==='function'&&options.canReconfigure()===false;
 const copyStrip=d=>({...d,fx:d.fx?.map(x=>({...x,params:x.params?{...x.params}:undefined})),sends:d.sends?.map(x=>({...x}))});
 function disposePath(path){
  if(!path||path.samples===undefined)return;
  path.from.disconnect(path.delay??path.to);
  path.delay?.disconnect();path.delay?.port?.close();
  path.delay=null;path.samples=undefined;
 }
 function alignPath(path,samples){
  const channels=path.channels===1?1:2;
  if(path.samples===samples&&(!samples||path.delayChannels===channels))return;
  if(path.delay&&samples&&samples<path.capacity&&path.delayChannels===channels){
   path.delay.parameters.get('delaySamples').value=samples;path.samples=samples;return;
  }
  disposePath(path);
  if(samples){
   if(!ctx[stockKey]?.technicalPdcReady)throw Error('Technical PDC worklet is not ready');
   const capacity=Math.max(Math.ceil(.05*ctx.sampleRate),samples+Math.ceil(.025*ctx.sampleRate))+1;
   const delay=new AudioWorkletNode(ctx,'dub-technical-pdc',{channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[channels],parameterData:{delaySamples:samples},processorOptions:{capacity,channels}});
   path.delay=delay;path.capacity=capacity;path.delayChannels=channels;
   path.from.connect(delay);delay.connect(path.to);
  }else path.from.connect(path.to);
  path.samples=samples;
 }
 function node(d){
  if(strips.has(d.id))return strips.get(d.id);
  const input=ctx.createGain(), output=ctx.createGain(), pan=d.kind==='track'?ctx.createStereoPanner():null;
  if(pan){
   if(d.format==='mono'||d.format==='midi'||d.format==='stereo'){
    input.channelCount=d.format==='stereo'?2:1;input.channelCountMode='explicit';input.channelInterpretation='speakers';
   }
   pan.pan.value=d.pan||0;output.connect(pan)
  }
  let post=output,space=null,panSum=null,balance=null;
  if(pan){
   const split=ctx.createChannelSplitter(2);post=ctx.createChannelMerger(2);panSum=ctx.createGain();pan.connect(panSum);panSum.connect(split);
   space=Array.from({length:4},(_,i)=>{const n=ctx.createGain();split.connect(n,i%2);n.connect(post,0,i>>1);return n.gain;});
  }
  if(d.kind==='aux'||d.kind==='main'){
   // Stereo balance: center is unity; turning one way attenuates the other side without crossfeed.
   output.channelCount=2;output.channelCountMode='explicit';output.channelInterpretation='speakers';
   const split=ctx.createChannelSplitter(2),pair=[ctx.createGain(),ctx.createGain()];
   post=ctx.createChannelMerger(2);output.connect(split);
   for(let k=0;k<2;k++){split.connect(pair[k],k);pair[k].connect(post,0,k);}
   balance={split,pair};
  }
  const preFx=ctx.createGain(),clipInput=d.kind==='track'?ctx.createGain():input;
  if(!ctx[stockKey]?.pcmGuardReady)throw Error('Mixer PCM protection is not ready in this browser.');
  // A one-input/one-output worklet dynamically preserves the input channel count.
  // Sanitize before the desk EQ and any insert, including neutral or empty chains.
  const pcmGuard=new AudioWorkletNode(ctx,'dub-pcm-guard',{channelCountMode:'max',channelInterpretation:'speakers'});
  input.connect(pcmGuard);pcmGuard.connect(preFx);
  const clipPath=clipInput!==input?{from:clipInput,to:input,channels:d.format==='mono'||d.format==='midi'||((!d.format||d.format==='auto')&&d.clips?.length&&d.clips.every(c=>c.buffer?.numberOfChannels===1))?1:2}:null;
  if(clipPath)alignPath(clipPath,0);
  const n={clipPath,routePath:null,sendPaths:[],stripId:d.id,input,clipInput,pcmGuard,preFx,output,pan,panSum,post,space,balance,chain:[],fxKey:null,patches:[],patchKey:null};
  strips.set(d.id,n);setSpace(d,true);if(balance)setPan(d.id,d.pan||0,true);return n;
 }
 function setSpace(d,initial=false){
  const space=strips.get(d.id)?.space;if(!space)return;
  const [same,cross]=orbitCoefficients(d.orbitWidth,d.orbitDepth);
  space.forEach((p,i)=>{const val=i===0||i===3?same:cross;if(initial)p.value=val;else p.setTargetAtTime(val,ctx.currentTime,.015);});
 }
 // A stereo insert may add side information to a mono track, but its
 // centered (mid) signal must still obey the same mono pan law as bypass.
 function routeTrackPan(d,n,monoStereo){
  if(!n.pan||Boolean(n.monoStereo)===monoStereo)return;
  if(monoStereo){
   const mid=ctx.createGain(),subtract=ctx.createGain(),side=ctx.createGain(),midPan=ctx.createStereoPanner();
   setChannelMode(mid,1);
   subtract.gain.value=-1;midPan.pan.value=d.pan||0;
   n.output.disconnect(n.pan);
   n.output.connect(mid);mid.connect(midPan);midPan.connect(n.panSum);
   mid.connect(subtract);subtract.connect(side);n.output.connect(side);
   side.connect(n.pan);
   n.monoStereo={mid,subtract,side,midPan};
  }else{
   const {mid,subtract,side,midPan}=n.monoStereo;
   n.output.disconnect(mid);n.output.disconnect(side);
   for(const part of [mid,subtract,side,midPan])part.disconnect();
   n.monoStereo=null;n.output.connect(n.pan);
  }
 }
 function setPan(id,value,immediate=false){
  const n=strips.get(id),v=Math.max(-1,Math.min(1,value||0));
  for(const p of [n?.pan,n?.monoStereo?.midPan])if(p)writeParam(ctx,p.pan,v,immediate);
  const pair=n?.balance?.pair;
  if(pair){
   writeParam(ctx,pair[0].gain,Math.cos(Math.max(0,v)*Math.PI*.5),immediate);
   writeParam(ctx,pair[1].gain,Math.cos(Math.max(0,-v)*Math.PI*.5),immediate);
  }
 }
 function setDeskEq(d,immediate=false){
  const n=strips.get(d.id);if(!n)return;
  const values=deskEqValues(d.deskEq);
  if(!n.eq&&values.some(Boolean)){
   n.pcmGuard.disconnect(n.preFx);let tail=n.pcmGuard;
   n.eq=DESK_EQ_BANDS.map(band=>{
    const part=ctx.createBiquadFilter();part.type=band.type;part.frequency.value=Math.min(band.hz,ctx.sampleRate*.46);part.Q.value=1;tail.connect(part);tail=part;return part;
   });tail.connect(n.preFx);
  }
  n.eq?.forEach((part,i)=>{
   const value=values[i];if(n.eqGains?.[i]===value)return;
   if(immediate)part.gain.value=value;else part.gain.setTargetAtTime(value,ctx.currentTime,.018);
  });
  n.eqGains=values;
 }
 function updateChain(d,n,seekSeeds=[]){
  // Track format can change on a non-destructive move or undo. Update the
  // existing input node; constructing it only once left legacy mono nodes
  // permanently downmixing even after the model switched to Auto.
  if(d.kind==='track'){
   const explicit=['mono','midi','stereo'].includes(d.format),count=d.format==='mono'||d.format==='midi'?1:2,mode=explicit?'explicit':'max';
   if(n.input.channelCount!==count)n.input.channelCount=count;
   if(n.input.channelCountMode!==mode)n.input.channelCountMode=mode;
  }
  const channels=d.kind==='track'&&(d.format==='mono'||d.format==='midi'||((!d.format||d.format==='auto')&&d.clips?.length&&d.clips.every(c=>c.buffer?.numberOfChannels===1)))?1:2;
  if(n.clipPath)n.clipPath.channels=channels;

  const tempo=d.tempoBpm??readTempo?.()??120,meter=d.tempoMeter??readMeter?.()??[4,4];
  const gridFx=d.fx.some(s=>s.on&&(s.type==='dubdelay'&&s.params?.division>0||
   s.type==='reverb'&&(s.params?.preDivision>0||s.params?.decayDivision>0)));
  const eqHistory=eqHistoryStripSupported(d)&&!!ctx[stockKey]?.nativeEqHistoryReady;
  const key=JSON.stringify([d.fx,channels,gridFx?tempo:null,gridFx?meter:null,eqHistory]);
  if(n.fxKey===key)return;
  let currentChannels=channels;
  const enabled=d.fx.flatMap((s,i)=>{
   if((!s.on&&s.type!=='multiband')||!Object.hasOwn(INSERTS,s.type))return [];
   const params=fxParams(s.type,s);
   if(s.type==='multiband'&&!s.on)for(const b of MULTIBAND_BANDS){params[b+'Ratio']=1;params[b+'Makeup']=0;}
   if(s.type==='dubdelay')params.time=delayTempoMs(params,tempo);
   if(s.type==='reverb')Object.assign(params,reverbGridTiming(params,tempo,meter));
   // Live Tune keeps detecting notes at Amount 0. Its worklet passes
   // samples through without algorithmic delay; offline unity still skips it.
   const monitorDryPitch=s.type==='dubpitch'&&typeof ctx.startRendering!=='function';
   // Gate preserves the same zero-latency node at unity and while
   // attenuating. Replacing it at -90 dB used to restart its Attack and
   // momentarily shave loud playback, even when it should stay open.
   const liveGate=s.type==='gate'&&typeof ctx.startRendering!=='function';
   const neutral=s.type!=='multiband'&&!monitorDryPitch&&!liveGate&&isNeutralInsert(s.type,params);
   const inputChannels=currentChannels;
   if(s.type==='reverb'&&!neutral)currentChannels=2;
   return [{id:i+':'+s.type,s,params,neutral,inputChannels,delay:insertAlgorithmicLatencySamples(ctx.sampleRate,s)}];
  });
  const sig=enabled.map(x=>[x.id,JSON.stringify(x.params),x.neutral,x.delay,x.inputChannels,EQ_HISTORY_TYPES.has(x.s.type)&&eqHistory]);
  const oldChain=n.chain, prior=new Map(n.fxSignature?.map((row,i)=>[row[0],{row,part:oldChain[i]}]));
  const retained=new Set(),made=[];
  let chain;
  try{
   chain=enabled.map(({s,params,neutral,inputChannels},i)=>{
    const [id,p,skip,delay,inChannels]=sig[i],old=prior.get(id);
    const livePitch=s.type==='dubpitch'&&typeof ctx.startRendering!=='function';
    if(old&&old.row[2]===skip&&(old.row[3]===delay||livePitch)&&old.row[4]===inChannels&&old.row[5]===sig[i][5]&&
      (old.row[1]===p||typeof old.part.update==='function')){
     retained.add(old.part);return old.part;
    }
    const part=neutral?{...simpleEffect(ctx,ctx.createGain(),()=>{}),readReduction:()=>0}:INSERTS[s.type].make(ctx,params.value??s.value,params,inputChannels,seekSeeds.find(row=>row.id===d.id&&row.slot+':'+s.type===id)??options.pitchCapture?.find(row=>row.id===d.id&&row.slot+':'+s.type===id)??null,eqHistory);
    made.push(part);return part;
   });
  }catch(error){for(const part of made)part.disconnect();throw error;}
  // Treat slot nodes and the links between them separately. A Trim crossing
  // unity or another insert changing must not clear downstream delay history.
  const edges=parts=>{
   let from=n.preFx;const links=new Map();
   for(const part of parts){links.set(from,part.input||part);from=part.output||part;}
   links.set(from,n.output);return links;
  };
  const oldLinks=n.fxWired?edges(oldChain):new Map(),nextLinks=edges(chain);
  for(const [from,to] of oldLinks)if(nextLinks.get(from)!==to)from.disconnect(to);
  for(const part of oldChain)if(!retained.has(part))part.disconnect();
  for(const [from,to] of nextLinks)if(oldLinks.get(from)!==to)from.connect(to);
  for(let i=0;i<chain.length;i++){
   const old=prior.get(sig[i][0]);
   if(old?.part===chain[i]&&old.row[1]!==sig[i][1])chain[i].update(enabled[i].params);
  }
  n.chain=chain;n.fxSignature=sig;n.fxKey=key;n.fxWired=true;
  routeTrackPan(d,n,channels===1&&currentChannels===2);
 }

 function detachPatches(n){
  for(const path of n.patches){disposePath(path);if(path.gain){n.post.disconnect(path.gain);path.gain.disconnect();}}
  n.patches=[];n.routePath=null;n.sendPaths=[];n.patchMonitor=null;n.sendGains?.clear();
 }
 function setSendLevel(id,index,db){
  const send=strips.get(id)?.sendGains?.get(index);
  if(!send||!Number.isFinite(db))return false;
  const value=Math.max(-60,Math.min(0,db));
  if(send.db!==value){send.db=value;writeParam(ctx,send.node.gain,linear(value),typeof ctx.startRendering==='function');}
  return true;
 }
 function nextPatches(d,n,outputs,sendPlan){
  const route=outputs.get(d.id),sends=(sendPlan.get(d.id)??[]).flatMap((s,index)=>s?[{...s,index}]:[]);
  const key=JSON.stringify([route,sends.map(s=>[s.index,s.target])]);
  if(n.patchKey===key){for(const s of sends)setSendLevel(d.id,s.index,s.db);return null;}
  return {d,n,key,route,sends};
 }
 function connectPatches({n,key,route,sends},ids,align){
  const connect=(to,gain,samples)=>{
   if(gain)n.post.connect(gain);
   const path={from:gain??n.post,to,gain,channels:2};
   alignPath(path,samples);n.patches.push(path);return path;
  };
  if(route!=='none'){
   const out=route===null?destination:node(ids.get(route)).input;
   // Isolate the audible return without cutting post-fader sends.
   const mutedDirect=(ids.get(route)?.kind==='main'||ids.get(route)?.kind==='bus')&&(ids.get(n.stripId)?.kind==='track'||ids.get(n.stripId)?.kind==='aux');
   const gate=mutedDirect?ctx.createGain():null;
   n.routePath=connect(out,gate,align.routeDelaySamples);
   if(gate)n.patchMonitor={gate,last:undefined};
  }
  n.sendGains??=new Map();
  for(const s of sends){
   const g=ctx.createGain(),aux=node(ids.get(s.target)).input;
   g.gain.value=linear(s.db);n.sendPaths[s.index]=connect(aux,g,align.sendDelaySamples[s.index]??0);
   n.sendGains.set(s.index,{node:g,db:s.db});
  }
  n.patchKey=key;
 }
 function applyAlignment(next){
  const prior=activeAlignment;if(prior.key===next.key)return;
  for(const [id,{clipDelaySamples,routeDelaySamples,sendDelaySamples}] of next.byStrip){
   const n=strips.get(id);
   if(n?.clipPath)alignPath(n.clipPath,clipDelaySamples);
   if(n?.routePath)alignPath(n.routePath,routeDelaySamples);
   n?.sendPaths?.forEach((path,i)=>alignPath(path,sendDelaySamples[i]??0));
  }
  activeAlignment=next;
  options.onAlignmentChange?.(next,prior);
 }
 function setGainParam(param,prior,value){
  if(prior===undefined||ctx.state!=='running'||typeof ctx.startRendering==='function'){param.value=value;return;}
  if(prior!==value)param.setTargetAtTime(value,ctx.currentTime,.003);
 }
 function setStripGain(d){
  const n=strips.get(d.id);if(!n)return;
  const value=d.kind==='track'?(n.allowOutput?(Number.isFinite(d.gain)?d.gain:1):0):d.mute?0:linear(d.level);
  setGainParam(n.output.gain,n.lastOutGain,value);n.lastOutGain=value;
 }
 function syncTrackGains(data,outputs=resolveStripOutputs(data)){
  const aux=auxMonitorPlan(data,outputs,auxMonitorExcluded),solo=aux??trackSoloPlan(data,outputs);
  if(!aux)auxMonitorExcluded.clear();
  for(const d of data){
   const n=strips.get(d.id);if(!n)continue;
   if(d.kind==='track'){
    n.allowOutput=solo.outputs.has(d.id);
    const clip=solo.sources.has(d.id)?1:0;
    setGainParam(n.clipInput.gain,n.lastClipGain,clip);n.lastClipGain=clip;
   }
   if(n.patchMonitor){
    const m=n.patchMonitor,value=!aux||aux.direct.has(d.id)?1:0;
    setGainParam(m.gate.gain,m.last,value);m.last=value;
   }
   setStripGain(d);
  }
 }
 function rebuild(data){
  if(frozen()){pendingRouting=data.map(copyStrip);return false;}
  if(nativeEqHistorySupported()&&data.some(d=>d.fx?.some(s=>s.on&&EQ_HISTORY_TYPES.has(s.type)))&&!ctx[stockKey]?.nativeEqHistoryReady)throw Error('Native-equivalent EQ history is not ready');if(needsDynamics(data)&&!ctx[stockKey]?.dynamicsReady)throw Error('Noise Gate and Peak Limiter are not ready in this browser.');if(needsPitch(data)&&!ctx[stockKey]?.pitchReady)throw Error('Dub Tune is not ready in this browser.');const ids=new Map(data.map(d=>[d.id,d])),outputs=resolveStripOutputs(ids),sendPlan=resolveStripSends(ids);
  const plan=planMixerAlignment(ids,ctx.sampleRate);
  for(const [id,n] of strips)if(!ids.has(id)){
   for(const effect of n.chain)effect.disconnect();detachPatches(n);disposePath(n.clipPath);
   routeTrackPan(null,n,false);
   for(const band of n.eq||[])band.disconnect();
   n.pcmGuard.port.close();
   for(const a of new Set([n.input,n.clipInput,n.pcmGuard,n.preFx,n.output,n.pan,n.panSum,n.post,n.balance?.split,...(n.balance?.pair??[])]))a?.disconnect();strips.delete(id);
  }
  const changed=[];
  for(const d of data)node(d);for(const d of data){const n=node(d);setDeskEq(d,ctx.state!=='running'||typeof ctx.startRendering==='function');updateChain(d,n);
   const p=nextPatches(d,n,outputs,sendPlan);if(p)changed.push(p);
  }
  // Remove all stale edges before connecting replacements, so a reroute
  // cannot briefly create a feedback loop on the live audio thread.
  for(const {n} of changed)detachPatches(n);
  for(const p of changed)connectPatches(p,ids,plan.byStrip.get(p.d.id));
  lastRouting=data.map(copyStrip);pendingRouting=null;
  applyAlignment(plan);syncTrackGains(data,outputs);return true;
 }
 function setInsertParams(d,slot){
  if(!d?.fx?.[slot])return false;
  const n=strips.get(d.id),prior=(pendingRouting??lastRouting).find(s=>s.id===d.id);
  if(!n||!prior)return false;
  const merged=copyStrip({...prior,...d,fx:prior.fx.map((s,i)=>i===slot?d.fx[slot]:s)});
  const data=(pendingRouting??lastRouting).map(s=>s.id===d.id?merged:s);
  if(frozen()){pendingRouting=data;return false;}
  if(pendingRouting)return rebuild(data);
  updateChain(merged,n);lastRouting=data;applyAlignment(planMixerAlignment(data,ctx.sampleRate));return true;
 }
 function flushPendingRouting(data){
  if(frozen())return false;
  return pendingRouting?rebuild(data??pendingRouting):true;
 }
 function insertEffect(id,slot,type='dubcomp'){
  const n=strips.get(id),i=n?.fxSignature?.findIndex(([key])=>key===slot+':'+type)??-1;
  return i<0?null:n.chain[i];
 }
 function resetTimeEffects(data,seekSeeds=[]){
  if(frozen())return;
  for(const d of data){const n=strips.get(d.id);if(!n||(!seekSeeds.some(row=>row.id===d.id)&&!d.fx.some(s=>s.on&&(s.type==='delay'||s.type==='dubdelay'||s.type==='reverb'||s.type==='dubpitch'))))continue;
   n.fxKey=null;n.fxSignature=null;updateChain(d,n,seekSeeds);
  }
 }
 return {node,rebuild,alignment:()=>activeAlignment,latencySamples:()=>activeAlignment.outputSamples,flushPendingRouting,setSpace,setPan,setDeskEq,insertEffect,resetTimeEffects,syncTrackGains,setStripGain,setSendLevel,setInsertParams,setAuxMonitorExclusions(data,entries){auxMonitorExcluded=new Set(entries);syncTrackGains(data);}};
}

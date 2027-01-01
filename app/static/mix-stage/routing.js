export const SLOT_COUNT=5;
const P=(key,param,min,max,step,init,unit)=>({key,param,min,max,step,init,unit});
const paramValue=(value,{min,max,init})=>Number.isFinite(value)?Math.max(min,Math.min(max,value)):init;
export function fxParams(type,slot={}){if(!Object.hasOwn(INSERTS,type))return {};const def=INSERTS[type];
 if(!def.params)return {value:paramValue(slot.value,def)};
 const params=type==='dubdelay'?delayLevels(slot.params??{}):slot.params;
 const out={};for(const q of def.params)out[q.key]=paramValue(params?.[q.key],q);return out}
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
export function fxTailSeconds(fx=[]){let t=0;for(const s of fx){if(!s.on)continue;const q=fxParams(s.type,s);if(s.type==='dubpitch')t+=.07;
 if(s.type==='delay'||s.type==='dubdelay')t=Math.max(t,(q.time??s.value??250)/1000*8);
 if(s.type==='reverb')t=Math.max(t,q.decay??2.4);}return Math.min(12,t)}
function composite(ctx,build){const input=ctx.createGain(),output=ctx.createGain();const {nodes,update,readReduction,wetTap,dryTap,dispose}=build(input,output);
 return {input,output,update,readReduction,wetTap,dryTap,disconnect(){dispose?.();input.disconnect();output.disconnect();for(const n of nodes)n.disconnect?.()}}}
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
function impulse(ctx,decay){
 const rate=ctx.sampleRate,len=Math.max(1,Math.floor(rate*decay));
 const live=typeof ctx.startRendering!=='function'&&typeof ctx.state==='string',bytes=len*8;
 let cache=live?liveImpulseCache.get(ctx):null;
 if(live&&!cache){cache=new Map();liveImpulseCache.set(ctx,cache);}
 if(cache?.has(len)){const old=cache.get(len);cache.delete(len);cache.set(len,old);return old;}
 const buf=ctx.createBuffer(2,len,rate);
 for(let c=0;c<2;c++){const d=buf.getChannelData(c);let seed=22222+c*9973;
  for(let i=0;i<len;i++){seed=(seed*1103515245+12345)&0x7fffffff;d[i]=(seed/0x40000000-1)*Math.pow(1-i/len,2.6)}}
 if(cache&&bytes<=8*1024**2){
  cache.set(len,buf);
  let size=[...cache.keys()].reduce((n,k)=>n+k*8,0);
  while(cache.size>4||size>8*1024**2){const k=cache.keys().next().value;cache.delete(k);size-=k*8;}
 }
 return buf;
}
// Single definition used by the audible chain and the frequency display.
export function tuneParametricEq([lo,mid,hi],rate,q){
 lo.type='lowshelf';lo.frequency.value=Math.min(120,rate*.49);lo.gain.value=q.low;
 mid.type='peaking';mid.frequency.value=Math.min(q.midFreq,rate*.49);mid.Q.value=q.midQ;mid.gain.value=q.mid;
 hi.type='highshelf';hi.frequency.value=Math.min(8000,rate*.49);hi.gain.value=q.high;
 return [lo,mid,hi];
}
export function parametricEqNodes(ctx,q){
 return tuneParametricEq(Array.from({length:3},()=>ctx.createBiquadFilter()),ctx.sampleRate,q);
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
export function eqBandNodes(ctx,type,q){
 const bands=type==='graphicEq'?GRAPHIC_BANDS.map((freq,i)=>({key:'band'+i,freq,type:'peaking'})):NODE_BANDS;
 return bands.map(b=>{
  const n=ctx.createBiquadFilter();n.type=b.type;n.frequency.value=Math.min(q[b.key+'Hz']??b.freq,ctx.sampleRate*.49);
  n.gain.value=q[b.key];n.Q.value=q[b.key+'Q']??1.414;return n;
 });
}
function makeBandEq(type){return (ctx,v,q)=>composite(ctx,(input,output)=>{
 const nodes=eqBandNodes(ctx,type,q);
 input.connect(nodes[0]);nodes.forEach((node,i)=>node.connect(nodes[i+1]??output));
 return {nodes,update:p=>nodes.forEach((node,i)=>{
  const k=type==='graphicEq'?'band'+i:NODE_BANDS[i].key;
  writeParam(ctx,node.gain,p[k]);
  if(type==='nodeEq'){
   writeParam(ctx,node.frequency,Math.min(p[k+'Hz'],ctx.sampleRate*.49));
   if(NODE_BANDS[i].type==='peaking')writeParam(ctx,node.Q,p[k+'Q']);
  }
 })};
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
const stockDynamics=new Set(['gate','limiter','dubpitch']);
const stockKey=Symbol.for('dub.stockDynamics.v1');
const needsStock=data=>data?.some(strip=>strip.fx?.some(slot=>slot.on&&stockDynamics.has(slot.type)));
const needsPitch=data=>data?.some(strip=>strip.fx?.some(slot=>slot.on&&slot.type==='dubpitch'));
const needsDynamics=data=>data?.some(strip=>strip.fx?.some(slot=>slot.on&&['gate','limiter'].includes(slot.type)));
export async function prepareStockDynamics(ctx,data){
 const pitch=!data||needsPitch(data),dynamics=!data||needsDynamics(data);
 if(!pitch&&!dynamics)return false;
 if(!ctx.audioWorklet||!globalThis.AudioWorkletNode){if(data)throw Error('This insert needs browser AudioWorklet support.');return false;}
 const state=ctx[stockKey]??(ctx[stockKey]={});
 const load=(key,url,label)=>{
  if(state[key+'Ready'])return Promise.resolve(true);
  state[key+'Loading']??=ctx.audioWorklet.addModule(url).then(()=>{state[key+'Ready']=true;return true;}).catch(()=>{state[key+'Loading']=null;throw Error(label+' could not load in this browser.');});
  return state[key+'Loading'];
 };
 const jobs=[];
 if(dynamics)jobs.push(load('dynamics','./stock-dynamics-worklet.js?v=jan1-custom-history-fade-stop-r4','Noise Gate and Peak Limiter'));
 if(pitch)jobs.push(load('pitch','./pitch-worklet-build277.js','Dub Tune'));
 if(data){await Promise.all(jobs);return true;}
 return (await Promise.allSettled(jobs)).some(r=>r.status==='fulfilled');
}
function pitchEffect(ctx,controls,channels){
 const node=new AudioWorkletNode(ctx,'dub-pitch',{channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[channels],processorOptions:{controls}});
 let meter=null;node.port.onmessage=({data})=>{meter=data;};
 return {input:node,output:node,update:controls=>node.port.postMessage({type:'controls',controls}),readPitch:()=>meter,disconnect(){node.port.close();node.disconnect();}};
}
function stockEffect(ctx,type,controls,channels){
 const node=new AudioWorkletNode(ctx,'dub-stock-dynamics',{channelCount:channels,channelCountMode:'explicit',channelInterpretation:'speakers',outputChannelCount:[channels],processorOptions:{type,controls}});
 let reduction=null,gateOpen=null;
 node.port.onmessage=({data})=>{reduction=Number.isFinite(data?.reductionDb)?data.reductionDb:null;gateOpen=typeof data?.gateOpen==='boolean'?data.gateOpen:null;};
 return {input:node,output:node,update:controls=>node.port.postMessage({type:'controls',controls}),readReduction:()=>reduction,readGateOpen:()=>gateOpen,disconnect(){node.port.close();node.disconnect();}};
}
export const INSERTS={
 dubpitch:{title:'Dub Tune',param:'Amount',min:0,max:100,step:1,init:85,unit:'%',params:[P('amount','Amount',0,100,1,85,'%'),P('speed','Retune',1,200,1,40,'ms'),P('root','Key',0,11,1,0,''),P('scale','Scale',0,4,1,0,'')],
  make:(ctx,v,q,channels=2)=>pitchEffect(ctx,q,channels)},
 gate:{title:'Noise Gate',param:'Threshold',min:-90,max:0,step:1,init:-45,unit:'dBFS',params:[P('threshold','Threshold',-90,0,1,-45,'dBFS'),P('attack','Attack',.1,100,.1,2,'ms'),P('hold','Hold',0,500,1,35,'ms'),P('release','Release',5,2000,5,120,'ms'),P('range','Range',0,90,1,60,'dB')],
  make:(ctx,v,q,channels=2)=>stockEffect(ctx,'gate',q,channels)},
 limiter:{title:'Peak Limiter',param:'Ceiling',min:-24,max:0,step:.1,init:-1,unit:'dBFS',params:[P('ceiling','Ceiling',-24,0,.1,-1,'dBFS'),P('release','Release',5,2000,5,80,'ms'),P('inputGain','Input Gain',-24,24,.1,0,'dB')],
  make:(ctx,v,q,channels=2)=>stockEffect(ctx,'limiter',q,channels)},
 graphicEq:{title:'Graphic EQ',param:'63 Hz',min:-15,max:15,step:.5,init:0,unit:'dB',
  params:GRAPHIC_BANDS.map((f,i)=>bandGain('band'+i,f>=1000?f/1000+'k':String(f))),make:makeBandEq('graphicEq')},
 nodeEq:{title:'Dub EQ',param:'Low shelf gain',min:-15,max:15,step:.5,init:0,unit:'dB',
  params:NODE_BANDS.flatMap(b=>[
   bandGain(b.key,b.key),P(b.key+'Hz','Frequency',20,20000,1,b.freq,'Hz'),
   ...(b.type==='peaking'?[P(b.key+'Q','Q',.3,12,.1,1.4,'')]:[])
  ]),make:makeBandEq('nodeEq')},
 trim:{title:'Trim',param:'Gain',min:-24,max:12,step:.5,init:0,unit:'dB',make:(ctx,v)=>{const n=ctx.createGain();n.gain.value=linear(v);return simpleEffect(ctx,n,p=>writeParam(ctx,n.gain,linear(p.value)))}},
 low:{title:'Low-pass',param:'Cutoff',min:100,max:18000,step:20,init:8200,unit:'Hz',make:(ctx,v)=>simpleFilter(ctx,'lowpass',v)},
 high:{title:'High-pass',param:'Cutoff',min:20,max:4000,step:5,init:80,unit:'Hz',make:(ctx,v)=>simpleFilter(ctx,'highpass',v)},
 peq:{title:'Parametric EQ',param:'Mid gain',min:-15,max:15,step:.5,init:3,unit:'dB',
  params:[P('low','Low shelf',-15,15,.5,2,'dB'),P('mid','Mid gain',-15,15,.5,3,'dB'),P('midFreq','Mid freq',200,6000,10,1000,'Hz'),P('midQ','Mid Q',.3,8,.1,1,''),P('high','High shelf',-15,15,.5,2,'dB')],
  make:(ctx,v,q)=>composite(ctx,(input,output)=>{
   const [lo,mid,hi]=parametricEqNodes(ctx,q);
   input.connect(lo);lo.connect(mid);mid.connect(hi);hi.connect(output);
   return {nodes:[lo,mid,hi],update:p=>{
    writeParam(ctx,lo.gain,p.low);writeParam(ctx,mid.gain,p.mid);
    writeParam(ctx,mid.frequency,Math.min(p.midFreq,ctx.sampleRate*.49));writeParam(ctx,mid.Q,p.midQ);writeParam(ctx,hi.gain,p.high);
   }}})},
 widener:{title:'Stereo Widener',param:'Width',min:0,max:200,step:1,init:130,unit:'%',
  params:[P('width','Width',0,200,1,130,'%')],
  make:(ctx,v,q,channels=2)=>{
   if(channels===1){const mono=ctx.createGain();setChannelMode(mono,1);return simpleEffect(ctx,mono,()=>{});}
   return composite(ctx,(input,output)=>{const w=q.width/100,split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2),g=[];
   input.channelCount=2;input.channelCountMode='explicit';input.channelInterpretation='speakers';
   input.connect(split);for(let i=0;i<4;i++){const n=ctx.createGain();n.gain.value=(i===0||i===3)?(1+w)/2:(1-w)/2;split.connect(n,i%2);n.connect(merge,0,i>>1);g.push(n)}
   merge.connect(output);return {nodes:[split,merge,...g],update:p=>g.forEach((n,i)=>writeParam(ctx,n.gain,(1+(i===0||i===3?1:-1)*p.width/100)/2))}});}},
 comp:{title:'Compressor',param:'Threshold',min:-60,max:0,step:1,init:-20,unit:'dBFS',make:(ctx,v)=>{const n=ctx.createDynamicsCompressor();n.threshold.value=v;n.ratio.value=4;n.attack.value=.009;n.release.value=.18;return simpleEffect(ctx,n,p=>writeParam(ctx,n.threshold,p.value))}},
 dubcomp:{title:'Dub Compressor',param:'Threshold',min:-48,max:0,step:1,init:-18,unit:'dBFS',
  params:[P('threshold','Threshold',-48,0,1,-18,'dBFS'),P('ratio','Ratio',1,20,.5,4,':1'),P('attack','Attack',1,200,1,10,'ms'),P('release','Release',20,1000,5,180,'ms'),P('makeup','Makeup',0,24,.5,3,'dB'),P('knee','Knee',0,40,1,18,'dB')],
  make:(ctx,v,q,channels=2)=>composite(ctx,(input,output)=>{const {node:c,manual}=nativeCompressor(ctx),g=ctx.createGain();
   setChannelMode(c,channels);setChannelMode(g,channels);
   const net=p=>linear(p.makeup-(manual?0:compressorAutoMakeupDb(p.threshold,p.knee??18,p.ratio)));
   c.threshold.value=q.threshold;c.ratio.value=q.ratio;c.knee.value=q.knee??18;c.attack.value=q.attack/1000;c.release.value=q.release/1000;g.gain.value=net(q);
   input.connect(c);c.connect(g);g.connect(output);
   return {nodes:[c,g],readReduction:()=>Math.max(0,-c.reduction),update:p=>{writeParam(ctx,c.knee,p.knee??18);writeParam(ctx,c.threshold,p.threshold);writeParam(ctx,c.ratio,p.ratio);writeParam(ctx,c.attack,p.attack/1000);writeParam(ctx,c.release,p.release/1000);writeParam(ctx,g.gain,net(p))}}})},
 reverb:{title:'Reverb',param:'Mix',min:0,max:100,step:1,init:28,unit:'%',
  params:[P('mix','Mix',0,100,1,28,'%'),P('decay','Decay',.3,8,.1,2.4,'s'),P('predelay','Pre-delay',0,200,1,12,'ms'),P('lowDamp','Low damp',-24,0,1,0,'dB'),P('highDamp','High damp',-24,0,1,0,'dB'),P('wetTrim','Wet trim',-24,6,1,0,'dB')],
  make:(ctx,v,q)=>composite(ctx,(input,output)=>{const dry=ctx.createGain(),wet=ctx.createGain(),pre=ctx.createDelay(1),conv=ctx.createConvolver();
   const live=typeof ctx.startRendering!=='function'&&typeof ctx.state==='string';
   let decay=q.decay,targetDecay=decay,decayTimer=null;
   const stopPending=()=>{if(decayTimer!==null){clearTimeout(decayTimer);decayTimer=null;}};
   function commitDecay(){decayTimer=null;if(ctx.state==='closed'||decay===targetDecay)return;conv.buffer=impulse(ctx,targetDecay);decay=targetDecay;}
   const lo=wetShelf(ctx,'lowshelf',250,q.lowDamp),hi=wetShelf(ctx,'highshelf',4500,q.highDamp);wetDry(ctx,dry,wet,q.mix,true,q.wetTrim);pre.delayTime.value=q.predelay/1000;conv.buffer=impulse(ctx,decay);
   input.connect(dry);dry.connect(output);input.connect(pre);pre.connect(conv);conv.connect(lo);lo.connect(hi);hi.connect(wet);wet.connect(output);
   return {nodes:[dry,wet,pre,conv,lo,hi],wetTap:wet,dryTap:dry,dispose:stopPending,update:p=>{
    wetDry(ctx,dry,wet,p.mix,false,p.wetTrim);writeParam(ctx,pre.delayTime,p.predelay/1000);writeParam(ctx,lo.gain,p.lowDamp??0);writeParam(ctx,hi.gain,p.highDamp??0);
    if(targetDecay!==p.decay){
     targetDecay=p.decay;stopPending();
     if(decay!==targetDecay){if(live)decayTimer=setTimeout(commitDecay,100);else commitDecay();}
    }
   }}})},
 delay:{title:'Delay (wet)',param:'Time',min:30,max:1000,step:5,init:250,unit:'ms',make:(ctx,v)=>{const n=ctx.createDelay(2);n.delayTime.value=v/1000;return simpleEffect(ctx,n,p=>writeParam(ctx,n.delayTime,p.value/1000))}},
 dubdelay:{title:'Dub Delay',param:'Time',min:30,max:1500,step:5,init:375,unit:'ms',
  params:[P('time','Time',30,1500,5,375,'ms'),P('feedback','Feedback',0,85,1,42,'%'),P('dryLevel','Dry level',0,100,1,70,'%'),P('wetLevel','Wet level',0,200,1,30,'%'),P('tone','High cut',500,12000,50,4200,'Hz'),P('lowDamp','Low damp',-24,0,1,0,'dB')],
  make:(ctx,v,q)=>composite(ctx,(input,output)=>{
   const dry=ctx.createGain(),wet=ctx.createGain(),first=ctx.createDelay(2),repeat=ctx.createDelay(2),fb=ctx.createGain(),lp=ctx.createBiquadFilter();
   // A native feedback cycle adds a rendering block. Keep the first echo on
   // an acyclic path and subtract that block only from the return delay.
   const block=(Number.isInteger(ctx.renderQuantumSize)&&ctx.renderQuantumSize>0?ctx.renderQuantumSize:128)/ctx.sampleRate;
   const times=(p,initial=false)=>{
    const seconds=p.time/1000;
    writeParam(ctx,first.delayTime,seconds,initial);writeParam(ctx,repeat.delayTime,Math.max(block,seconds-block),initial);
   };
   const feedback=p=>Math.max(0,Math.min(.85,p.feedback/100)),lo=wetShelf(ctx,'lowshelf',250,q.lowDamp);
   setDelayLevels(ctx,dry,wet,q,true);times(q,true);fb.gain.value=feedback(q);
   lp.type='lowpass';lp.frequency.value=Math.min(q.tone,ctx.sampleRate*.49);
   input.connect(dry);dry.connect(output);input.connect(first);first.connect(lp);
   lp.connect(lo);lo.connect(wet);wet.connect(output);lo.connect(fb);fb.connect(repeat);repeat.connect(lp);
   return {nodes:[dry,wet,first,repeat,fb,lp,lo],wetTap:wet,dryTap:dry,update:p=>{
    setDelayLevels(ctx,dry,wet,p,false);times(p);writeParam(ctx,lo.gain,p.lowDamp??0);writeParam(ctx,fb.gain,feedback(p));writeParam(ctx,lp.frequency,Math.min(p.tone,ctx.sampleRate*.49));
   }}})}
};
export function stockFilterNode(ctx,type,value){const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=Math.min(value,ctx.sampleRate*.49);n.Q.value=.707;return n}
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
export function stripData(id,name,kind){return {id,name,kind,deskEq:[0,0,0,0],level:0,mute:false,output:'main',fx:Array.from({length:SLOT_COUNT},()=>({type:'',value:0,on:true})),sends:Array.from({length:SLOT_COUNT},()=>({target:'',db:-18}))}}
// Same mid/side width and 3 dB depth taper as the standalone Orbit Lab.
// Pan stays in the DAW's native panner. The neutral stage is unity.
export function orbitCoefficients(width=1,depth=0){
 const w=Math.min(1.5,Math.max(0,width)),z=Math.min(1,Math.max(0,depth)),a=linear(-3*z);
 return [a*(1+w)/2,a*(1-w)/2];
}
const stripId=d=>d&&typeof d==='object'?d.id:d;
const trackDestination=(source,dest)=>source?.kind==='track'&&dest?.kind==='track'&&source.id!==dest.id;
export function canRouteTrackOutput(source,dest,strips){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d]));
 const from=ids.get(stripId(source));let next=ids.get(stripId(dest));
 if(!trackDestination(from,next))return false;
 const seen=new Set([from.id]);
 while(next?.kind==='track'){
  if(seen.has(next.id))return false;
  seen.add(next.id);
  next=ids.get(next.output);
 }
 return true;
}
// Build a safe topology in one pass. Corrupted imported cycles are never
// wired: every participant falls back to Main, while incoming edges survive.
export function resolveStripOutputs(strips){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d])),out=new Map();
 for(const d of ids.values()){
  const target=ids.get(d.output);
  out.set(d.id,d.kind==='main'?null:d.output==='none'&&(d.kind==='track'||d.kind==='aux')?'none':
   trackDestination(d,target)||target?.kind==='bus'&&(d.kind==='track'||d.kind==='aux')?target.id:'main');
 }
 const visited=new Set();
 for(const d of ids.values()){
  if(d.kind!=='track'||visited.has(d.id))continue;
  const path=[],index=new Map();let current=d.id;
  while(ids.get(current)?.kind==='track'&&!visited.has(current)){
   if(index.has(current)){for(const id of path.slice(index.get(current)))out.set(id,'main');break;}
   index.set(current,path.length);path.push(current);current=out.get(current);
  }
  for(const id of path)visited.add(id);
 }
 return out;
}
function sendReaches(source,goal,accepted){
 const seen=new Set(),stack=[source];
 while(stack.length){
  const id=stack.pop();if(id===goal)return true;if(seen.has(id))continue;seen.add(id);
  for(const send of accepted.get(id)??[])if(send)stack.push(send.target);
 }
 return false;
}
// Keep slot numbers stable. If an imported/corrupted session already has
// a loop, drop the edge that closes it in strip/slot order (never wire it).
export function resolveStripSends(strips){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d])),accepted=new Map();
 for(const d of ids.values()){
  if(d.kind!=='track'&&d.kind!=='aux')continue;
  const sends=[];accepted.set(d.id,sends);
  for(const [i,s] of (d.sends??[]).slice(0,SLOT_COUNT).entries()){
   if(ids.get(s?.target)?.kind!=='aux'||(d.kind==='aux'&&sendReaches(s.target,d.id,accepted)))continue;
   sends[i]={target:s.target,db:Number.isFinite(s.db)?Math.max(-60,Math.min(0,s.db)):-18};
  }
 }
 return accepted;
}
export function canRouteAuxSend(source,dest,strips){
 const ids=strips instanceof Map?strips:new Map(strips.filter(Boolean).map(d=>[d.id,d]));
 const from=ids.get(stripId(source)),to=ids.get(stripId(dest));
 if(!from||!to||to.kind!=='aux')return false;
 if(from.kind==='track')return true;
 return from.kind==='aux'&&!sendReaches(to.id,from.id,resolveStripSends(ids));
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
export function createRouter(ctx,destination){
 const strips=new Map();
 function node(d){
  if(strips.has(d.id))return strips.get(d.id);
  const input=ctx.createGain(), output=ctx.createGain(), pan=d.kind==='track'?ctx.createStereoPanner():null;
  if(pan){
   if(d.format==='mono'||d.format==='midi'||d.format==='stereo'){
    input.channelCount=d.format==='stereo'?2:1;input.channelCountMode='explicit';input.channelInterpretation='speakers';
   }
   pan.pan.value=d.pan||0;output.connect(pan)
  }
  let post=output,space=null,panSum=null;
  if(pan){
   const split=ctx.createChannelSplitter(2);post=ctx.createChannelMerger(2);panSum=ctx.createGain();pan.connect(panSum);panSum.connect(split);
   space=Array.from({length:4},(_,i)=>{const n=ctx.createGain();split.connect(n,i%2);n.connect(post,0,i>>1);return n.gain;});
  }
  const preFx=ctx.createGain(),clipInput=d.kind==='track'?ctx.createGain():input;input.connect(preFx);
  if(clipInput!==input)clipInput.connect(input);
  const n={input,clipInput,preFx,output,pan,panSum,post,space,chain:[],fxKey:null,patches:[],patchKey:null};
  strips.set(d.id,n);setSpace(d,true);return n;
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
 function setPan(id,value){
  const n=strips.get(id);
  for(const p of [n?.pan,n?.monoStereo?.midPan])p?.pan.setTargetAtTime(value,ctx.currentTime,.012);
 }
 function setDeskEq(d,immediate=false){
  const n=strips.get(d.id);if(!n)return;
  const values=deskEqValues(d.deskEq);
  if(!n.eq&&values.some(Boolean)){
   n.input.disconnect(n.preFx);let tail=n.input;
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
 function updateChain(d,n){
  const channels=d.kind==='track'&&(d.format==='mono'||d.format==='midi'||((!d.format||d.format==='auto')&&d.clips?.length&&d.clips.every(c=>c.buffer?.numberOfChannels===1)))?1:2;
  const stockChannels=d.fx.some(s=>s.on&&(stockDynamics.has(s.type)||['widener','dubcomp','reverb'].includes(s.type)))?channels:null;
  const key=JSON.stringify([d.fx,stockChannels]);
  if(n.fxKey===key)return;
  const enabled=d.fx.flatMap((s,i)=>s.on&&Object.hasOwn(INSERTS,s.type)?[{id:i+':'+s.type,s,params:fxParams(s.type,s)}]:[]);
  const sig=enabled.map(x=>[x.id,JSON.stringify(x.params)]);
  const prior=n.fxSignature;
  if(n.stockChannels===stockChannels&&prior?.length===sig.length&&sig.every(([id,p],i)=>prior[i][0]===id&&(prior[i][1]===p||typeof n.chain[i].update==='function'))){
   enabled.forEach((x,i)=>{if(prior[i][1]!==sig[i][1])n.chain[i].update(x.params)});
  }else{
   n.preFx.disconnect();for(const part of n.chain)part.disconnect();n.chain=[];
   let tail=n.preFx;
   let currentChannels=channels;
   for(const {s,params} of enabled){
    const part=INSERTS[s.type].make(ctx,params.value??s.value,params,currentChannels);
    tail.connect(part.input||part);n.chain.push(part);tail=part.output||part;
    if(s.type==='reverb')currentChannels=2;
   }
   tail.connect(n.output);routeTrackPan(d,n,channels===1&&currentChannels===2);
  }
  n.fxSignature=sig;n.fxKey=key;n.stockChannels=stockChannels;
 }
 function detachPatches(n){
  for(const [path,g] of n.patches){n.post.disconnect(g||path);if(g)g.disconnect();}
  n.patches=[];n.sendGains?.clear();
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
 function connectPatches({n,key,route,sends},ids){
  if(route!=='none'){const out=route===null?destination:node(ids.get(route)).input;n.post.connect(out);n.patches.push([out,null]);}
  n.sendGains??=new Map();
  for(const s of sends){const g=ctx.createGain(),aux=node(ids.get(s.target)).input;g.gain.value=linear(s.db);n.post.connect(g);g.connect(aux);n.patches.push([aux,g]);n.sendGains.set(s.index,{node:g,db:s.db});}
  n.patchKey=key;
 }
 function syncTrackGains(data,outputs=resolveStripOutputs(data)){
  const solo=trackSoloPlan(data,outputs);
  const set=(param,prior,value)=>{
   if(prior===undefined||ctx.state!=='running'||typeof ctx.startRendering==='function'){param.value=value;return;}
   if(prior!==value)param.setTargetAtTime(value,ctx.currentTime,.003);
  };
  for(const d of data){
   const n=strips.get(d.id);if(!n)continue;
   if(d.kind!=='track'){
    const out=d.mute?0:linear(d.level);
    set(n.output.gain,n.lastOutGain,out);n.lastOutGain=out;continue;
   }
   const out=solo.outputs.has(d.id)?(Number.isFinite(d.gain)?d.gain:1):0,clip=solo.sources.has(d.id)?1:0;
   set(n.output.gain,n.lastOutGain,out);set(n.clipInput.gain,n.lastClipGain,clip);
   n.lastOutGain=out;n.lastClipGain=clip;
  }
 }
 function rebuild(data){if(needsDynamics(data)&&!ctx[stockKey]?.dynamicsReady)throw Error('Noise Gate and Peak Limiter are not ready in this browser.');if(needsPitch(data)&&!ctx[stockKey]?.pitchReady)throw Error('Dub Tune is not ready in this browser.');const ids=new Map(data.map(d=>[d.id,d])),outputs=resolveStripOutputs(ids),sendPlan=resolveStripSends(ids);
  for(const [id,n] of strips)if(!ids.has(id)){
   for(const effect of n.chain)effect.disconnect();for(const [,g] of n.patches)g?.disconnect();
   routeTrackPan(null,n,false);
   for(const band of n.eq||[])band.disconnect();
   for(const a of new Set([n.input,n.clipInput,n.preFx,n.output,n.pan,n.panSum,n.post]))a?.disconnect();strips.delete(id);
  }
  const changed=[];
  for(const d of data)node(d);for(const d of data){const n=node(d);setDeskEq(d,ctx.state!=='running'||typeof ctx.startRendering==='function');updateChain(d,n);
   const p=nextPatches(d,n,outputs,sendPlan);if(p)changed.push(p);
  }
  // Remove all stale edges before connecting replacements, so a reroute
  // cannot briefly create a feedback loop on the live audio thread.
  for(const {n} of changed)detachPatches(n);
  for(const p of changed)connectPatches(p,ids);
  syncTrackGains(data,outputs);
 }
 function insertEffect(id,slot,type='dubcomp'){
  const n=strips.get(id),i=n?.fxSignature?.findIndex(([key])=>key===slot+':'+type)??-1;
  return i<0?null:n.chain[i];
 }
 function resetTimeEffects(data){
  for(const d of data){const n=strips.get(d.id);if(!n||!d.fx.some(s=>s.on&&(s.type==='delay'||s.type==='dubdelay'||s.type==='reverb'||s.type==='dubpitch')))continue;
   n.fxKey=null;n.fxSignature=null;updateChain(d,n);
  }
 }
 return {node,rebuild,setSpace,setPan,setDeskEq,insertEffect,resetTimeEffects,syncTrackGains,setSendLevel};
}

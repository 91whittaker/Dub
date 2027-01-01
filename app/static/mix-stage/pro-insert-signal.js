import {makeStereoImageTap} from './stereo-image.js?v=jan1-width-measured-r1';
import {measurePhaseBands} from './stereo-phase-bands.js?v=1';
// Quiet, read-only monitor points. No connections to the master/destination.
const SIZE=512,data=new Float32Array(SIZE),left=new Float32Array(SIZE),right=new Float32Array(SIZE),QUIET=-72;
export const compressorLookaheadSamples=rate=>Math.floor(rate*.006);
function makeTap(ctx,node,size=SIZE,speakerStereo=false){
 const up=speakerStereo?ctx.createGain():null;if(up){up.channelCount=2;up.channelCountMode='explicit';up.channelInterpretation='speakers';}
 const split=ctx.createChannelSplitter(2),a=[ctx.createAnalyser(),ctx.createAnalyser()];
 try{node.connect(up??split);up?.connect(split);for(let i=0;i<2;i++){a[i].fftSize=size;split.connect(a[i],i);}}
 catch(e){try{node.disconnect(up??split);}catch{}up?.disconnect();split.disconnect();a.forEach(n=>n.disconnect());throw e;}
 return {a,release(){try{node.disconnect(up??split);}catch{}up?.disconnect();split.disconnect();a.forEach(n=>n.disconnect());}};
}
function peak(t){
 let v=0;
 for(const a of t.a){a.getFloatTimeDomainData(data);for(let i=0;i<SIZE;i++)v=Math.max(v,Math.abs(data[i]));}
 return v>0?Math.max(QUIET,20*Math.log10(v)):QUIET;
}
function waveform(t){
 let best=null,bestPeak=0;
 for(const a of t.a){
  a.getFloatTimeDomainData(data);let mag=0;
  for(let i=0;i<SIZE;i++)mag=Math.max(mag,Math.abs(data[i]));
  if(mag>bestPeak){bestPeak=mag;best=Array.from({length:96},(_,i)=>data[Math.floor(i*(SIZE-1)/95)]);}
 }
 return best;
}
const masterL=new Float32Array(8192),masterR=new Float32Array(8192),scopeL=new Float32Array(4096),scopeR=new Float32Array(4096);
function stereoScope(t,withTrace=true,master=false,rate=0,phaseState=null){
 if(master){
  const size=t.a[0].fftSize;if(size>masterL.length)return null;
  t.a[0].getFloatTimeDomainData(masterL);t.a[1].getFloatTimeDomainData(masterR);
  left.set(masterL.subarray(size-SIZE,size));right.set(masterR.subarray(size-SIZE,size));
 }else if(phaseState){t.a[0].getFloatTimeDomainData(scopeL);t.a[1].getFloatTimeDomainData(scopeR);left.set(scopeL.subarray(scopeL.length-SIZE));right.set(scopeR.subarray(scopeR.length-SIZE));}
 else{t.a[0].getFloatTimeDomainData(left);t.a[1].getFloatTimeDomainData(right);}
 let cross=0,le=0,re=0,side=0,mid=0,peak=0;
 for(let i=0;i<SIZE;i++){
  const l=left[i],r=right[i];
  cross+=l*r;le+=l*l;re+=r*r;side+=(l-r)**2/4;mid+=(l+r)**2/4;peak=Math.max(peak,Math.abs(l),Math.abs(r));
 }
 if(peak<.0005){if(phaseState){phaseState.band=null;phaseState.next=0;}return null;}
 const correlation=le*re>1e-12?Math.max(-1,Math.min(1,cross/Math.sqrt(le*re))):null;
 const samples=[];if(withTrace){const a=phaseState?scopeL:left,b=phaseState?scopeR:right,start=phaseState?a.length-1536:0;for(let i=start;i<a.length;i++)samples.push([(a[i]-b[i])/2,(a[i]+b[i])/2]);}
 const mono=side<=Math.max(1e-12,mid*1e-8);
 const now=performance.now();
 if(phaseState&&(mono||now>=phaseState.next)){
  phaseState.band=mono?null:measurePhaseBands(master?masterL:scopeL,master?masterR:scopeR,rate);phaseState.next=now+135;
 }
 return {correlation,peak,points:samples,mono,phaseBand:phaseState?.band??null,sideDb:mono?-Infinity:mid<=SIZE*1e-12?Infinity:10*Math.log10(side/mid)};
}
function pairedCompressionPeaks(input,compressed,rate,scale,buffers){
 const n=buffers[0].length,lag=compressorLookaheadSamples(rate),span=n-lag,count=96;
 if(span<count)return [null,null];
 for(let c=0;c<2;c++){
  input.a[c].getFloatTimeDomainData(buffers[c]);compressed.a[c].getFloatTimeDomainData(buffers[c+2]);
 }
 const before=[],after=[];
 for(let i=0;i<count;i++){
  const a=Math.floor(i*span/count),b=Math.floor((i+1)*span/count);
  let dry=0,wet=0;
  for(let j=a;j<b;j++){
   dry=Math.max(dry,Math.abs(buffers[0][j]),Math.abs(buffers[1][j]));
   wet=Math.max(wet,Math.abs(buffers[2][j+lag]),Math.abs(buffers[3][j+lag]));
  }
  before.push(dry);after.push(wet*scale);
 }
 return [before,after];
}
export function createProSignalReader(source,{waveform:wantWave=false,preMakeup:wantCompression=false,wet:wantWet=false,stereo:wantStereo=false}={}){
 const compBuffers=wantCompression?Array.from({length:4},()=>new Float32Array(4096)):null;
 const phaseOut={next:0,band:null},phaseMaster={next:0,band:null};
 let active=null,input=null,output=null,preMakeup=null,wet=null,scopeInput=null,scopeOutput=null;
 function release(){active?.monitorStockSignal?.(false);input?.release();output?.release();preMakeup?.release();wet?.release();scopeInput?.remove();scopeOutput?.remove();scopeInput=scopeOutput=null;active=input=output=preMakeup=wet=null;phaseOut.next=phaseMaster.next=0;phaseOut.band=phaseMaster.band=null;}
 function read(){
  const live=source(),e=live?.effect;
  if(!e?.input||!e?.output){release();return null;}
  if(e!==active){
   release();
   if(e.readStockSignal){e.monitorStockSignal(true);active=e;}
   else try{input=makeTap(live.audio,e.input,wantCompression?4096:SIZE,wantStereo);output=makeTap(live.audio,e.output,wantStereo?4096:SIZE,wantStereo);if(wantCompression&&e.preMakeupTap)preMakeup=makeTap(live.audio,e.preMakeupTap,4096);if(wantWet&&e.wetTap)wet=makeTap(live.audio,e.wetTap);if(wantStereo){scopeInput=makeStereoImageTap(live.audio,e.input,4096);scopeOutput=makeStereoImageTap(live.audio,e.output,4096);}active=e;}catch{release();return null;}
  }
  if(e.readStockSignal){
   const signal=e.readStockSignal(),db=v=>v>0?Math.max(QUIET,20*Math.log10(v)):QUIET;
   return {inDb:db(signal?.input),outDb:db(signal?.output),effect:e,waves:wantWave?signal?.waves?.map(v=>v?Array.from(v):null):null};
  }
  const measuredIn=scopeInput?.read(false),measuredOut=scopeOutput?.read();
  if(measuredOut){const now=performance.now();if(measuredOut.mono||now>=phaseOut.next){phaseOut.band=measuredOut.mono?null:measurePhaseBands(measuredOut.left,measuredOut.right,live.audio.sampleRate);phaseOut.next=now+135;}measuredOut.phaseBand=phaseOut.band;}
  return {inDb:peak(input),outDb:peak(output),testTone:live.testTone,wetDb:wet?peak(wet):null,stereo:measuredOut??null,stereoInput:measuredIn??null,stereoMaster:wantStereo&&live.masterMeters?stereoScope({a:live.masterMeters},false,true,live.audio.sampleRate,phaseMaster):null,effect:e,waves:wantWave?[waveform(input),waveform(output)]:null,compressionWaves:preMakeup?pairedCompressionPeaks(input,preMakeup,live.audio.sampleRate,e.readPreMakeupScale?.()??1,compBuffers):null};
 }
 return {read,release};
}

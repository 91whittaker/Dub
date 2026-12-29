// Interpret measured insert data plus session settings. Never changes DSP or controls.
const audible=n=>Number.isFinite(n)&&n>-68;
const db=(n,decimals=1)=>n.toFixed(decimals)+' dB';
const signed=n=>(n>0?'+':'')+db(n);
export function proInsertInsight(type,q={},live=null,enabled=true){
 const idle=(name,message)=>({state:'idle',name,message});
 const good=(name,message)=>({state:'good',name,message});
 const check=(name,message)=>({state:'check',name,message});
 if(!enabled)return idle('Bypassed','No processing');
 if(live?.outDb>=0)return {state:'action',name:'Peak hit 0',message:'Check this insert’s output level.'};
 if(type==='delay'||type==='reverb'){
  const echo=type==='delay',wet=audible(live?.wetDb),source=audible(live?.inDb);
  const clock=echo?(q.note&&Number.isFinite(q.tempo)&&q.tempo>0?q.note+' · '+Number(q.tempo.toFixed(1))+' BPM grid':Number.isFinite(q.time)?Number(q.time.toFixed(1))+' ms · free time':''):'';
  if(wet){return good(echo?'Echo active':'Reverb active',!source?(echo?'Echoes':'Tail')+' still sounding'+(clock?' · '+clock:''):clock||'Wet signal measured separately from dry');}
  if(source)return idle('Input active',echo?(clock||'Delay input measured')+' · no echo measured yet':'No wet signal measured yet');
  if(clock)return idle('Delay timing',clock);
 }
 if(!audible(live?.inDb))return idle('Ready','Play audio to check the signal.');
 const gr=live.reductionDb;
 switch(type){
  case 'tune':return live.target&&Number.isFinite(live.applied)
   ?good('Pitch tracked','Target '+live.target+' · '+Math.round(live.applied)+'¢ applied')
   :check('No stable note','Try a solo vocal.');
  case 'eq':return good('Spectrum live','Graph: Before/After. Compare: check track overlap.');
  case 'comp':return Number.isFinite(gr)&&gr>=12?check('Heavy compression',db(gr)+' reduction · before makeup')
   :good('Compressor',Number.isFinite(gr)&&gr>.08?(live.phase??'Working')+' · '+db(gr)+' reduction':'No gain reduction');
  case 'limiter':return Number.isFinite(gr)&&gr>.1?good('Peaks limited',db(gr)+' reduction'+(Number.isFinite(q.ceiling)?' · ceiling '+db(q.ceiling):''))
   :good('Limiter',Number.isFinite(gr)?'No limiting at this level':'Waiting for reduction measurement');
  case 'gate':return live.gateOpen===true?good('Gate open','Passing audio')
   :live.gateOpen===false?good('Gate closed',Number.isFinite(gr)&&gr>.1?db(gr)+' attenuation':'Settling toward the set range')
   :idle('Gate detecting','Waiting for gate measurement');
  case 'sat':return good('Saturation',audible(live.outDb)?'Output peak '+signed(live.outDb-live.inDb)+' vs input':'No output measured');
  case 'wide':{
   const image=live.stereo;
   if(image?.phaseBand)return check('Mono loss',image.phaseBand.band+' band may cancel in mono.');
   if(image?.correlation<-.08)return check('Out of phase','Check the mix in mono.');
   if(image?.mono)return good('Mono output',live.stereoInput?.mono?'Input already mono':'Left and right are identical.');
   return good('Stereo active',Number.isFinite(image?.sideDb)?'Side level '+db(image.sideDb)+'FS':'Watch the vectorscope for width and phase.');
  }
  case 'deess': {
   const reduction=live.sibilance?.reduction??gr;
   return Number.isFinite(reduction)&&reduction>.1?good('S band reduced',db(reduction)+' reduction in the S band')
    :good('De-Esser',Number.isFinite(reduction)?'No sibilance reduction at this level':'Waiting for the S band measurement');
  }
  default:return good('Signal active','Input and output measured at this insert.');
 }
}

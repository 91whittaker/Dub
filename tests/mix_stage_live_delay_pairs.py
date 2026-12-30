"""Synthetic actual AudioContext test: processor audio-clock timestamps, not OfflineAudioContext."""
import json,os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 page=b.new_page();page.goto(sys.argv[1],wait_until='domcontentloaded')
 print(json.dumps(page.evaluate("""async ()=>{
 const {stripData,createRouter}=await import('./routing-build407.js?v=dec30-batch1528-r1');
 const sr=48000, results=[];
 const d=(id,k='track')=>Object.assign(stripData(id,id,k),{gain:1,format:'stereo',clips:[]});
 const processor=`class Capture extends AudioWorkletProcessor{
 process(inputs,outputs){
  const input=inputs[0],output=outputs[0],hits=[];
  for(let ch=0;ch<input.length;ch++)for(let i=0;i<input[ch].length;i++){
    let x=input[ch][i];if(Math.abs(x)>1e-5)hits.push([currentFrame+i,ch,x]);
  }
  if(hits.length)this.port.postMessage(hits);
  for(const o of output)o.fill(0);return true;
 }}
 registerProcessor('capture',Capture);`;
 const c=new AudioContext({sampleRate:sr}); await c.resume();
 const url=URL.createObjectURL(new Blob([processor],{type:'text/javascript'}));
 await c.audioWorklet.addModule(url); URL.revokeObjectURL(url);
 async function run(name,second,parallel){
  const capture=new AudioWorkletNode(c,'capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
  capture.connect(c.destination);
  let hits=[];capture.port.onmessage=e=>hits.push(...e.data);
  const a=d(1),b=d(2),v=d('aux-1','aux'),w=d('aux-2','aux'),m=d('main','main');
  const delay=(ms)=>({type:'dubdelay',on:true,value:ms,params:{time:ms,division:0,dryLevel:0,wetLevel:100,feedback:50,tone:20000,lowDamp:0}});
  v.fx[0]=delay(100);w.fx[0]=delay(175);
  a.output=parallel?'main':'none';a.sends[0]={target:v.id,db:0};
  b.output=parallel?'main':'none';if(second)b.sends[0]={target:w.id,db:0};
  const graph=createRouter(c,capture);graph.rebuild([m,v,w,a,b]);
  // Same fixed AudioContext frame for both sources, sufficient scheduling slack.
  const frame=Math.ceil((c.currentTime+.2)*sr/128)*128;
  for(const [t,ch] of second?[[a,0],[b,1]]:[[a,0]]){
    const source=c.createBufferSource();source.buffer=c.createBuffer(2,1024,sr);
    source.buffer.getChannelData(ch)[100]=.5;source.connect(graph.node(t).clipInput);source.start(frame/sr);
  }
  const until=(frame+sr*.72)/sr;while(c.currentTime<until)await new Promise(r=>setTimeout(r,20));
  await new Promise(r=>setTimeout(r,100));capture.disconnect();
  const measured=hits.filter(x=>x[0]>=frame&&x[0]<frame+sr*.7).map(x=>[x[0]-frame,x[1],x[2]]);
  function at(channel,i,want){const found=measured.find(x=>x[0]===i&&x[1]===channel);
   if(!found||Math.abs(found[2]-want)>1e-6)throw Error(name+' expected '+[channel,i,want]+' observed '+JSON.stringify(measured.slice(0,16)));return found[2];}
  const left=[at(0,4900,.5),at(0,9700,.25),at(0,14500,.125)];
  const right=second?[at(1,8500,.5),at(1,16900,.25),at(1,25300,.125)]:[];
  const dry=[0,1].map(ch=>measured.find(x=>x[0]===100&&x[1]===ch)?.[2]??0);
  if(parallel?dry[0]!==.5||dry[1]!==.5:dry.some(Boolean))throw Error(name+' dry wrong: '+JSON.stringify(dry));
  if(!second&&measured.some(x=>x[1]===1))throw Error('Single left signal leaked right');
  results.push({name,left,right,dry,leftOnsets:[4900,9700,14500],rightOnsets:second?[8500,16900,25300]:[],sampleRate:c.sampleRate,captureHits:measured.length});
 }
 await run('single wet return',false,false);await run('two wet returns',true,false);await run('two parallel returns',true,true);
 await c.close();return results;
 }"""),indent=2))

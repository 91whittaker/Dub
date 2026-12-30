"""Run against a local Mix Stage URL with Playwright Chromium. No private inputs."""
import json,sys,os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page();q.goto(sys.argv[1],wait_until='domcontentloaded')
 v=q.evaluate("""async ()=>{
 const {stripData,createRouter,prepareStockDynamics,prepareMixerAlignment,planMixerAlignment}=await import('./routing-build407.js'), results=[];
 const track=(id,kind='track')=>Object.assign(stripData(id,id,kind),{format:'stereo',gain:1,clips:[]});
 const slot=(type,params)=>({type,on:true,value:params.value,params});
 const checks=[['comp',{value:-24}],['dubcomp',{threshold:-24}],['dubpitch',{amount:100}],['proSaturation',{mix:50,drive:5}]];
 const run=async (rate,name,data,origins,left,right,transport)=>{
  await prepareMixerAlignment(data,rate);
  const expected=planMixerAlignment(data,rate),ctx=new OfflineAudioContext(2,Math.round(.6*rate)+expected.outputSamples,rate);
  await prepareStockDynamics(ctx,data);const r=createRouter(ctx,ctx.destination);r.rebuild(data);
  const at=600,leftKey=0,rightKey=1;
  for(const [d,ch] of origins){const src=ctx.createBufferSource(),buf=ctx.createBuffer(2,at+1,rate);buf.getChannelData(ch)[at]=.25;src.buffer=buf;src.connect(r.node(d).clipInput);src.start();}
  const find=x=>{let n=-1;for(let i=0;i<x.length;i++)if(n===-1||Math.abs(x[i])>Math.abs(x[n]))n=i;return n;};
  const rendered=await ctx.startRendering();
  const frames=[find(rendered.getChannelData(0)),find(rendered.getChannelData(1))], want=[at+expected.outputSamples+left,at+expected.outputSamples+right];
  const res={name,rate,frames,want,out:r.latencySamples(),graph:expected.outputSamples};if(transport)res.alignment=Object.fromEntries(r.alignment().byStrip);
  results.push(res);
  if(frames[0]!==want[0]||frames[1]!==want[1]||r.latencySamples()!==expected.outputSamples)throw Error(JSON.stringify(res));
 };
 for(const rate of [44100,48000,96000]){
  for(const [type,params] of checks){
   const l=track(1),r=track(2),m=track('main','main');
   r.fx[0]=slot(type,params);await run(rate,type,[l,r,m],[[l,0],[r,1]],0,0);
  }
  {
   // Left reaches B via an insert-bearing output, right is B's own clip.
   const a=track(1),b=track(2),m=track('main','main');a.output=b.id;
   a.fx[0]=slot('comp',{value:-24});await run(rate,'track fan-in',[a,b,m],[[a,0],[b,1]],0,0,true);
  }
  {
   // Parallel dry and send returns plus compressed Master; disconnected
   // high-latency channel does not pad the entire song.
   const l=track(1),r=track(2),aux=track('aux','aux'),m=track('main','main'),unused=track(3);
   r.output='none';r.sends[0]={target:aux.id,db:0};aux.fx[0]=slot('proSaturation',{mix:50});
   m.fx[0]=slot('comp',{value:-24});
   unused.output='none';unused.fx[0]=slot('dubpitch',{amount:100});unused.fx[1]=slot('dubpitch',{amount:99});
   await run(rate,'parallel aux/main',[l,r,aux,m,unused],[[l,0],[r,1]],0,0,true);
  }
 }
 {
   const rate=48000,l=track(1),r=track(2),m=track('main','main');
   l.fx[0]=slot('comp',{value:-24});
   r.fx[0]=slot('delay',{value:150});await run(rate,'wet creative delay',[l,r,m],[[l,0],[r,1]],0,7200);
 }
 {
   const rate=48000,l=track(1),r=track(2),m=track('main','main');
   l.fx[0]=slot('comp',{value:-24});r.fx[0]=slot('reverb',{mix:100,decay:.3,predelay:75,preDivision:0,decayDivision:0});
   const data=[l,r,m],len=rate*.8,ctx=new OfflineAudioContext(2,len,rate);
   await prepareStockDynamics(ctx,data);const router=createRouter(ctx,ctx.destination);router.rebuild(data);
   for(const [channel,c] of [[l,0],[r,1]]){
    const source=ctx.createBufferSource(),input=ctx.createBuffer(2,4096,rate);input.getChannelData(c)[600]=.25;
    source.buffer=input;source.connect(router.node(channel).clipInput);source.start();
   }
   const out=await ctx.startRendering(),first=ch=>out.getChannelData(ch).findIndex(x=>Math.abs(x)>1e-6),frames=[first(0),first(1)],want=[888,4488];
   if(frames.some((n,i)=>n!==want[i]))throw Error('Creative pre-delay removed or shifted '+JSON.stringify(frames));
   results.push({name:'wet creative reverb predelay',rate,frames,want});
 }
 {
  const rate=48000,l=track(1),r=track(2),m=track('main','main'),ctx=new AudioContext({sampleRate:rate});await ctx.resume();
  await prepareStockDynamics(ctx,[{fx:[slot('comp',{value:-24})]}]);
  let lock=false,change=0;const router=createRouter(ctx,ctx.destination,undefined,undefined,{canReconfigure:()=>!lock,onAlignmentChange:()=>++change});
  router.rebuild([l,r,m]);const zero=router.alignment(),post=router.node(l).post;
  l.gain=.8;router.rebuild([l,r,m]);if(router.alignment()!==zero)throw Error('gain changed plan identity');
  lock=true;l.fx[0]=slot('comp',{value:-24});if(router.rebuild([l,r,m])!==false||router.latencySamples()!==0)throw Error('recording lock leaked');
  lock=false;if(!router.flushPendingRouting()||router.latencySamples()!==288||router.node(l).post!==post)throw Error('flush or tap failed');
  const comp=router.alignment();l.fx[0].value=-36;if(!router.setInsertParams(l,0)||router.alignment()!==comp)throw Error('active parameter edit changed timing');
  l.fx[0].on=false;if(!router.setInsertParams(l,0)||router.latencySamples()!==0||router.node(l).post!==post)throw Error('bypass realign failed');
  results.push({name:'gain/lock/flush/bypass',change,stable:true});await ctx.close();
 }
 return results;
 }""")
 print(json.dumps(v))

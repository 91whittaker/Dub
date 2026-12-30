from playwright.sync_api import sync_playwright
import json,os,sys
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 page=b.new_page()
 page.goto(sys.argv[1])
 r=page.evaluate("""async()=>{
 const {createRouter,stripData,factoryFxParams,prepareStockDynamics}=await import('./routing-build407.js');
 const rows=[];
 for(const rate of [44100,48000,96000])for(const type of ['comp','dubcomp','limiter'])for(let mode=0;mode<4;mode++){
  const len=Math.ceil(rate*.6),ctx=new OfflineAudioContext(2,len,rate);
  const d=stripData(1,'A','audio'), m=stripData('main','M','main');
  const q=factoryFxParams(type);
  if(type==='dubcomp'&&mode===1)Object.assign(q,{threshold:-18,attack:10});
  if(type==='dubcomp'&&mode===3)Object.assign(q,{ratio:1});
  if(type==='comp'&&mode===1)q.value=-18;
  const data=[d,m];d.fx[0]={type,value:q.value,params:q,on:mode!==2};
  await prepareStockDynamics(ctx,data);const r=createRouter(ctx,ctx.destination);r.rebuild(data);
  const lag=r.latencySamples(),input=ctx.createBuffer(2,len,rate),a=input.getChannelData(0),x=input.getChannelData(1),n=Math.floor(rate*.1),off=Math.floor(rate*.35);
  x.fill(.001);a.fill(.001);
  const loud=mode===1?.5:10**(.2);
  if(mode===3){a[n]=loud;}else a.fill(loud,n,off);
  const s=ctx.createBufferSource();s.buffer=input;s.connect(r.node(d).clipInput);s.start();
  let y=(await ctx.startRendering()),l=y.getChannelData(0),rr=y.getChannelData(1);
  const abs=x=>20*Math.log10(Math.max(1e-16,Math.abs(x)));
  const peak=Math.max(...l.subarray(n+lag,off+lag));
  rows.push({rate,type,mode,lag,first:abs(l[n+lag]),before:abs(rr[n+lag-1]) + 60,settled:abs(l[off+lag-1]),peak:abs(peak),tail:abs(rr[off+lag+rate/10])+60});
 }
 return rows;
 }""")
 print(json.dumps(r,indent=2))

 for row in r:
  rate,typ,mode=row['rate'],row['type'],row['mode']
  if typ=='limiter':
   assert row['lag']==0,row
   if mode in (0,3):assert abs(row['peak'])<1e-5,row
   if mode==2:assert abs(row['peak']-4)<1e-5,row
  if typ in ('comp','dubcomp'):
   if mode==0:assert row['settled']<3,row
   if mode==1:
    assert row['lag']==int(rate*.006) and row['first']<-12 and row['before']<-1,row
   if mode==2:assert row['lag']==0 and abs(row['peak']-4)<1e-5,row

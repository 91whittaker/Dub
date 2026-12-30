"""8x saturation alias + technical latency regression via actual routed WebAudio.
Run with release page URL and CHROMIUM_EXECUTABLE. Synthetic sine and impulse only.
"""
from playwright.sync_api import sync_playwright
import json,os,sys
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 pg=b.new_page();pg.goto(sys.argv[1])
 r=pg.evaluate("""async()=>{
 const {createRouter,stripData,prepareStockDynamics}=await import('./routing-build407.js');
 const R=[];
 for(const rate of [44100,48000,96000])for(const drive of [6,24])for(const mix of [65,100])for(const F of [997,9000]){
 const len=rate*2,ctx=new OfflineAudioContext(2,len,rate),x=stripData(1,'A','track'),m=stripData('main','M','main');
 x.fx[0]={type:'proSaturation',on:true,params:{drive,mix,output:0}};
 await prepareStockDynamics(ctx,[x,m]);const router=createRouter(ctx,ctx.destination);router.rebuild([x,m]);
 const lag=router.latencySamples(),s=ctx.createBufferSource(),buf=ctx.createBuffer(2,len,rate);s.buffer=buf;
 for(let c=0;c<2;c++){const a=buf.getChannelData(c);for(let i=0;i<len-rate/4;i++)a[i]=.50118723*Math.sin(i*2*Math.PI*F/rate);a[len-Math.floor(rate/8)-1]=.1;}
 s.connect(router.node(x).clipInput);s.start();
 const y=(await ctx.startRendering()).getChannelData(0);
 const mag=(a,f)=>{let I=0,Q=0;for(let i=rate/2;i<rate*1.5;i++){const w=2*Math.PI*f*i/rate;I+=a[i]*Math.cos(w);Q+=a[i]*Math.sin(w);}return Math.hypot(I,Q);};
 const alias=Math.abs(((3*F+rate/2)%rate+rate)%rate-rate/2),fund=mag(y,F);
 let ir=0;const at=len-Math.floor(rate/8)-1;
 for(let i=at-500;i<at+500;i++)if(Math.abs(y[i])>Math.abs(y[at+ir]))ir=i-at;
 R.push({rate,drive,mix,F,lag,ir,level:20*Math.log10(fund/(rate*.50118723/2)),H3dBc:20*Math.log10(mag(y,alias)/fund)});
 }
 return R;
 }""");print(json.dumps(r))

 for row in r:
  assert row['lag']==row['ir']==80,row
  if row['rate']==48000 and row['F']==9000 and row['mix']==100:
   assert row['H3dBc'] < (-95 if row['drive']==6 else -58),row

"""Actual router Worklet and export on authentic Mix Stage browser entry (synthetic PCM)."""
import os,sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page();q.goto(sys.argv[1],wait_until='domcontentloaded')
 out=q.evaluate("""async()=>{const R=await import('./routing-build407.js?v=dec30-batch1528-r1'),M=await import('./session-mix-build352.js?v=dec30-batch1528-r1');const rate=48000,n=rate,buffer=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:rate});for(let i=0;i<n;i++)for(let c=0;c<2;c++)buffer.getChannelData(c)[i]=.2*Math.sin(2*Math.PI*53*i/rate);
 const mk=(active,insert=true,bypass=false)=>{const t=R.stripData(1,'QA','track'),main=R.stripData('main','Master','main');Object.assign(t,{format:'stereo',gain:1,clips:[{at:0,buffer,length:1,from:0}]});if(insert)t.fx[0]={on:!bypass,type:'multiband',params:{...R.factoryFxParams('multiband'),lowThreshold:-32,lowRatio:active?4:1,lowAttack:1}};return [t,main];};
 const dry=await M.renderSessionMix(mk(false,false),rate),neut=await M.renderSessionMix(mk(false),rate),act=await M.renderSessionMix(mk(true),rate),bypass=await M.renderSessionMix(mk(true,true,true),rate);
 let bypassErr=0,err=0,dr=0,ar=0;for(let i=0;i<n;i++){err=Math.max(err,Math.abs(dry.getChannelData(0)[i]-neut.getChannelData(0)[i]));bypassErr=Math.max(bypassErr,Math.abs(dry.getChannelData(0)[i]-bypass.getChannelData(0)[i]));if(i>24000){dr+=dry.getChannelData(0)[i]**2;ar+=act.getChannelData(0)[i]**2;}}
 const ctx=new AudioContext({sampleRate:rate}),d=mk(true);await R.prepareStockDynamics(ctx,d);const router=R.createRouter(ctx,ctx.destination);router.rebuild(d);const src=ctx.createBufferSource();src.buffer=buffer;src.connect(router.node(d[0]).clipInput);src.start();await ctx.resume();await new Promise(r=>setTimeout(r,600));
 const part=router.insertEffect(1,0,'multiband'),gr=part.readBandReduction();d[0].fx[0].params.lowRatio=5;router.setInsertParams(d[0],0);const retained=part===router.insertEffect(1,0,'multiband');await ctx.close();
 return {neutralParity:err,bypassParity:bypassErr,bypassFrames:bypass.length,neutralFrames:neut.length,activeFrames:act.length,offlineReductionDb:10*Math.log10(dr/ar),liveBandReduction:gr,activeLatency:R.planMixerAlignment(mk(true),rate).outputSamples,neutralLatency:R.planMixerAlignment(mk(false),rate).outputSamples,retained};}""")
 print(json.dumps(out),flush=True)
 assert out['neutralParity']==0 and out['neutralFrames']==48000 and out['activeLatency']==1024 and out['neutralLatency']==1024 and out['bypassParity']==0 and out['bypassFrames']==48000 and out['offlineReductionDb']>10 and out['liveBandReduction'][0]>10 and out['retained']
 b.close()

"""Verify aligned routed-print taps without using real user recordings."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as play:
    browser=play.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    page=browser.new_page()
    page.goto(sys.argv[1],wait_until='domcontentloaded')
    result=page.evaluate("""async()=>{
      const {createRouter,stripData,factoryFxParams,prepareStockDynamics}=await import('./routing-build407.js');
      const {attachPrintInput}=await import('./printed-input.js');
      const results=[];
      for(const detached of [false,true]){
        const rate=48000, frame=2048, ctx=new OfflineAudioContext(2,12000,rate);
        const track=(id)=>Object.assign(stripData(id,String(id),'track'),{format:'stereo',gain:1});
        const a=track(1),b=track(2),bus=track(3),master=stripData('main','Master','main');
        a.output=bus.id;b.output=bus.id;if(detached)bus.output='none';
        a.fx[0]={type:'dubcomp',on:true,params:{...factoryFxParams('dubcomp'),threshold:-12,ratio:2}};
        const strips=[a,b,bus,master];
        await prepareStockDynamics(ctx,strips);
        const sink=ctx.createGain(),capture=ctx.createGain(),router=createRouter(ctx,sink);
        router.rebuild(strips);capture.connect(ctx.destination);
        const tap=attachPrintInput(ctx,router,[a,b],capture,2);
        for(const [ch,t] of [a,b].entries()){
          const buf=ctx.createBuffer(2,rate/4,rate);buf.getChannelData(ch)[frame]=.2;
          const s=ctx.createBufferSource();s.buffer=buf;s.connect(router.node(t).clipInput);s.start();
        }
        const output=await ctx.startRendering();
        const peak=x=>x.reduce((best,v,i)=>Math.abs(v)>Math.abs(x[best])?i:best,0);
        const both=[peak(output.getChannelData(0)),peak(output.getChannelData(1))];
        results.push({detached,extra:tap.extraSamples,both,main:router.alignment().outputSamples});
      }
      return results;
    }""")
    assert result==[
        {"detached":False,"extra":0,"both":[2336,2336],"main":288},
        {"detached":True,"extra":288,"both":[2336,2336],"main":0},
    ],result
    print(result)

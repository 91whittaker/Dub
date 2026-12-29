"""Run against a local Mix Stage URL with Playwright Chromium. Synthetic audio only."""
import os, sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 page=browser.new_page()
 page.goto(sys.argv[1],wait_until="domcontentloaded")
 results=page.evaluate("""async ()=>{
 const {INSERTS,prepareStockDynamics,fxParams,compressorAutoMakeupDb}=await import('./routing-build407.js');
 const defs={
   gate:{threshold:-30,attack:2,hold:35,release:60,range:50},
   limiter:{ceiling:-6,inputGain:8,release:5},
   dubcomp:{threshold:-24,ratio:4,knee:0,attack:8,release:90,makeup:0},
   comp:{value:-24},
   proDeEsser:{frequency:6500,threshold:-28,release:70,range:12,adaptive:0}
 };
 const base=(n)=>{
   const t=n/48000;return t<.75?.01*Math.sin(2*Math.PI*1000*t):.50*Math.sin(2*Math.PI*1000*t);
 };
 function measure(a,n0,n1){let s=0;for(let n=n0;n<n1;n++)s+=a[n]*a[n];return Math.sqrt(s/(n1-n0));}
 function mag(a,n0,n1,f){let c=0,s=0;for(let n=n0;n<n1;n++){const phase=2*Math.PI*f*n/48000;c+=a[n]*Math.cos(phase);s+=a[n]*Math.sin(phase);}return Math.hypot(c,s);}
 const db=x=>20*Math.log10(x);
 const results={autoMakeup:compressorAutoMakeupDb(-24,30,4)};
 for(const [type,params] of Object.entries(defs)){
   const ctx=new OfflineAudioContext(1,72000,48000);
   const fixture=ctx.createBuffer(1,72000,48000),a=fixture.getChannelData(0);
   for(let n=0;n<a.length;n++){const t=n/48000;
    a[n]=type==='comp'&&n===35000?.95:type==='limiter'?.65*Math.sin(2*Math.PI*40*t):type==='proDeEsser'?.15*Math.sin(2*Math.PI*600*t)+.2*Math.sin(2*Math.PI*6500*t):base(n);
   }
   const vals=fxParams(type,{value:params.value,params});
   const node=ctx.createBufferSource();node.buffer=fixture;
   await prepareStockDynamics(ctx,[{fx:[{type,on:true}]}]);
   const fx=INSERTS[type].make(ctx,params.value,vals,1);node.connect(fx.input);fx.output.connect(ctx.destination);node.start();
   const y=(await ctx.startRendering()).getChannelData(0);
   const g=(a0,a1)=>db(measure(y,a0,a1)/measure(a,a0,a1));
   if(type==='limiter'){const m0=mag(y,48000,72000,40),m=Array.from({length:10},(_,i)=>mag(y,48000,72000,40*(i+2)));
    results[type]={peak:db(y.reduce((k,v)=>Math.max(k,Math.abs(v)),0)),thd_pct:Math.hypot(...m)/m0*100};
   }else if(type==='proDeEsser')results[type]={body:db(mag(y,48000,72000,600)/mag(a,48000,72000,600)),sib:db(mag(y,48000,72000,6500)/mag(a,48000,72000,6500))};
   else results[type]={impulse:type==='comp'?db(Math.abs(y[35288])):null,quiet:g(22000,33000),loud:g(54000,69000),peak:db(y.reduce((k,v)=>Math.max(k,Math.abs(v)),0))};
 }
 return results;
 }""")

 print(results)
 assert abs(results['gate']['quiet']+50)<.02 and abs(results['gate']['loud'])<.02
 assert abs(results['limiter']['peak']+6)<.01 and results['limiter']['thd_pct']<.1
 assert abs(results['dubcomp']['quiet'])<.02 and -13.6<results['dubcomp']['loud']<-11.7
 assert abs(results['comp']['quiet'])<.05 and results['comp']['loud']< -1.4
 assert results['comp']['impulse'] < -.4, 'legacy compressor must not add hidden makeup to near-full transients'
 assert abs(results['proDeEsser']['body'])<.1 and -8<results['proDeEsser']['sib']<-5

"""Verify the formerly ineffective low Auto Threshold steps on actual PCM."""
import json
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
    page=b.new_page()
    page.goto(sys.argv[1],wait_until="domcontentloaded")
    r=page.evaluate("""async()=>{
      const {prepareStockDynamics,INSERTS}=await import('./routing-build407.js?v=graphic-unified1-pdc-edge1-tail-deess1');
      const rate=48000,length=36000,f=6400;
      async function trial(threshold,range=18){
        const context=new OfflineAudioContext(1,length,rate);
        const params={frequency:f,threshold,range,release:94,adaptive:1};
        await prepareStockDynamics(context,[{fx:[{on:true,type:'proDeEsser',params}]}]);
        const input=context.createBuffer(1,length,rate);const x=input.getChannelData(0);
        for(let i=0;i<length;i++)x[i]=.7*Math.sin(2*Math.PI*500*i/rate)+.24*Math.sin(2*Math.PI*f*i/rate);
        const s=context.createBufferSource();s.buffer=input;
        const d=INSERTS.proDeEsser.make(context,0,params,1);s.connect(d.input);d.output.connect(context.destination);s.start();
        const y=(await context.startRendering()).getChannelData(0);
        const amp=z=>{let re=0,im=0;for(let i=28800;i<33600;i++){const w=2*Math.PI*f*i/rate;re+=z[i]*Math.cos(w);im+=z[i]*Math.sin(w);}return Math.hypot(re,im)};
        return {sibilance:20*Math.log10(amp(y)/amp(x)),same:y.every((v,i)=>v===x[i])};
      }
      const detents=[];for(let t=-60;t<=-54;t++)detents.push((await trial(t)).sibilance);
      return {detents,zero:(await trial(-60,0)).same};
    }""")
    print(json.dumps(r))
    assert r["zero"] and all(.45<b-a<.55 for a,b in zip(r["detents"],r["detents"][1:])),r

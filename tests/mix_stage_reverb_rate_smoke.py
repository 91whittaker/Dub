"""Cross-rate reverb energy, wall-clock RT60, pre-delay.
Run: CHROMIUM_EXECUTABLE=... python tests/mix_stage_reverb_rate_smoke.py MIX_STAGE_URL
--report reports without asserting; permits a before/fix comparison.
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"), args=["--no-sandbox"])
    page = browser.new_page()
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    result = page.evaluate("""async()=>{
      const {INSERTS,factoryFxParams}=await import('./routing-build407.js');
      const rows=[];
      for(const rate of [44100,48000,96000]){
        for(const [decay,roomSize,predelay] of [[.5,0,10],[2.4,0,200],[2.4,50,10]]){
          const length=Math.ceil((decay*1.32+predelay/1000+.02)*rate);
          const c=new OfflineAudioContext(2,length,rate), b=c.createBuffer(2,1,rate);
          b.getChannelData(0)[0]=b.getChannelData(1)[0]=.25;
          const s=c.createBufferSource();s.buffer=b;
          const patch=INSERTS.reverb.make(c,0,{...factoryFxParams('reverb'),decay,roomSize,predelay,mix:100},2);
          s.connect(patch.input);patch.output.connect(c.destination);s.start();
          const y=await c.startRendering(),out=y.getChannelData(0),right=y.getChannelData(1);
          const total=out.reduce((a,v,i)=>a+v*v+right[i]*right[i],0)/.125;
          const onset=out.findIndex(v=>Math.abs(v)>1e-7);
          let energy=0;
          const edc=new Float64Array(out.length);
          for(let i=out.length-1;i>=0;i--)edc[i]=energy+=out[i]**2;
          let n=0,x=0,z=0,xx=0,xz=0;
          for(let i=onset;i<edc.length;i++){
            const v=10*Math.log10(edc[i]/edc[onset]);if(v>-5||v<-35)continue;
            const t=(i-onset)/rate;n++;x+=t;z+=v;xx+=t*t;xz+=t*v;
          }
          rows.push({rate,decay,roomSize,predelay,onset,timeErrorSamples:onset-predelay*rate/1000,
            energyDb:10*Math.log10(total),t30:-60/((n*xz-x*z)/(n*xx-x*x))});
        }
      }
      return rows;
    }""")
    print(json.dumps(result,indent=2))
    if "--report" not in sys.argv:
        anchor={(r["decay"],r["roomSize"]):r["energyDb"] for r in result if r["rate"]==48000}
        for r in result:
            expected=anchor[(r["decay"],r["roomSize"])]
            assert abs(r["energyDb"]-expected)<.12,r
            assert abs(r["timeErrorSamples"])<=1.001,r
            assert abs(r["t30"]-r["decay"])/r["decay"]<.02,r

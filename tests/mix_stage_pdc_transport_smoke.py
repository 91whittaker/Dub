"""Full UI optional smoke: audible scheduled pulse, output clock, and metronome.
Uses a generated WAV, no source audio/assets. Run on a locally serving build.
"""
import io
import json
import math
import os
import struct
import sys
import wave

from playwright.sync_api import expect, sync_playwright

wav = io.BytesIO()
with wave.open(wav, "wb") as f:
    f.setparams((1, 2, 48000, 0, "NONE", ""))
    f.writeframes(b"".join(struct.pack("<h",
        round(7000 * math.cos(2 * math.pi * 601 * n / 48000)) if 24000 <= n < 26400 else 0)
        for n in range(48000 * 2)))
with sync_playwright() as play:
    b = play.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),
        args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    p = b.new_page(viewport={"width":1360,"height":850})
    p.add_init_script("""(() => {
      window.qa={sources:[], clicks:[], destinationCalls:[],speakerFrames:[],firstAudible:null};
      const link=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(target,...args){
        if(target===this.context.destination && this.context instanceof AudioContext){
          const ctx=this.context, node=this;
          // The output monitor deliberately excludes metronome taps; each click is logged separately.
          qa.destinationCalls.push({name:node.constructor.name,t:ctx.currentTime});
          if(!qa.routeSeen && node.constructor.name==='GainNode'){
            qa.routeSeen=true;
            qa.installCapture(ctx,node);
          }
        }
        return link.call(this,target,...args);
      };
      qa.installCapture=(ctx,node)=>{
        qa.clockContext=ctx;
        const clock=document.querySelector('#clock');
        new MutationObserver(()=>{
          const output=ctx.getOutputTimestamp?.();
          const delta=(performance.now()-(output?.performanceTime??0))/1000;
          const heard=output?.contextTime+delta;
          if(qa.sources.length && output?.contextTime>0 && Math.abs(delta)<.10 &&
             heard < ctx.currentTime+.01 && ctx.currentTime-heard < .16){
            qa.speakerFrames.push({heard:qa.outputTime?.(ctx,performance.now())??heard,clock:clock.textContent});
          }
        }).observe(clock,{childList:true,characterData:true,subtree:true});
        const source=`class Capture extends AudioWorkletProcessor{
          process(inputs){const L=inputs[0]?.[0];if(L){
            const i=L.findIndex(v=>Math.abs(v)>.025);if(i>=0)this.port.postMessage([currentFrame+i,sampleRate]);
          }return true}
        }registerProcessor('pdc-ui-capture',Capture)`;
        const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
        qa.installPromise=ctx.audioWorklet.addModule(url).then(()=>{
          const tap=new AudioWorkletNode(ctx,'pdc-ui-capture');link.call(node,tap);link.call(tap,ctx.destination);
          tap.port.onmessage=e=>{
            if(!qa.sources.length||qa.firstAudible)return;
            const [frame,rate]=e.data;
            qa.firstAudible={time:frame/rate,renderClock:ctx.currentTime,clock:document.querySelector('#clock').textContent,
              pixel:parseFloat(document.querySelector('#scroll').style.getPropertyValue('--playhead-x'))};
          };
        }).finally(()=>URL.revokeObjectURL(url));
      };
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(when,from,...args){
        if(this.buffer?.duration===2)qa.sources.push({when,from:from??0,now:this.context.currentTime,sampleRate:this.context.sampleRate});
        return start.call(this,when,from,...args);
      };
      const osc=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(when,...args){
        qa.clicks.push({when,now:this.context.currentTime});return osc.call(this,when,...args);
      };
    })()""")
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    if p.locator("#projectNew").is_visible():
        p.locator("#projectNew").click()
    p.locator("#import").set_input_files({"name":"pdc-synthetic.wav","mimeType":"audio/wav","buffer":wav.getvalue()})
    expect(p.locator("#tracks .clip")).to_have_count(1,timeout=12000)
    expect(p.locator("#importBtn")).to_have_text("Import",timeout=15000)
    if not p.locator("[data-insert-drop]:visible").count():
        p.locator("#mixerBtn").click()
    track=p.locator("#tracks .clip").evaluate("e=>e.closest('.lane').dataset.track")
    p.locator(f'[data-slot-track="{track}"][data-slot-kind="insert"][data-slot-index="0"]:visible').first.click()
    p.get_by_role("button",name="Utility",exact=True).click()
    p.get_by_role("button",name="Dub Saturation Pro",exact=True).click()
    mix=p.get_by_role("slider",name="Dub Saturation Pro Mix",exact=True)
    mix.press("End")
    expect(mix).to_have_attribute("aria-valuenow","100")
    p.keyboard.press("Escape")
    p.evaluate("async () => { qa.outputTime=(await import('./metronome.js')).outputTime }")
    p.locator("#metro").click()
    p.locator("#play").click()
    p.wait_for_function("qa.firstAudible!==null",timeout=8000)
    p.wait_for_timeout(150)
    r=p.evaluate("({source:qa.sources.at(0),clicks:qa.clicks,first:qa.firstAudible,destinationCalls:qa.destinationCalls,speakerFrames:qa.speakerFrames})")
    r["readoutAssessment"]={"status":"not assessed (no dense valid output-clock observations)"}
    comparable=sorted((f for f in r["speakerFrames"] if f["clock"].count(":")>=3),
                      key=lambda f:f["heard"])
    onset=r["first"]["time"]
    nearby=[f for f in comparable if abs(f["heard"]-onset)<=.075]
    if (len(nearby)>=4 and nearby[0]["heard"]<=onset<=nearby[-1]["heard"] and
        max(b["heard"]-a["heard"] for a,b in zip(nearby,nearby[1:]))<=.045):
        nearest=min(nearby,key=lambda f:abs(f["heard"]-onset))
        hh,mm,ss,ff=map(int,nearest["clock"].split("·")[-1].strip().split(":"))
        elapsed=hh*3600+mm*60+ss+ff/30
        readout_error=abs(elapsed-(.5+nearest["heard"]-onset))
        r["readoutAssessment"]={"status":"pass" if readout_error<.060 else "fail",
                                "elapsed":elapsed,"errorSeconds":readout_error,
                                "outputClock":nearest["heard"],"nearbyFrames":len(nearby)}
    print(json.dumps(r,indent=2))
    if "--report" not in sys.argv:
        assert r["clicks"] and r["source"] and r["first"]["pixel"]>0,r
        rate=r["source"]["sampleRate"]
        latency=onset-r["source"]["when"]-(.5-r["source"]["from"])
        assert abs(latency*rate-80)<=2,r  # 8× matched FIR technical latency, measured independently.
        # At default 120 BPM the second grid click and media pulse meet at Master.
        assert min(abs(click["when"]-onset)*rate for click in r["clicks"])<=2,r
        assert r["readoutAssessment"]["status"]!="fail",r

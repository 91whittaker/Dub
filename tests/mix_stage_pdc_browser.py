"""Regression for Mix Stage delay compensation; no user media needed.

Usage: CHROMIUM_EXECUTABLE=... python tests/mix_stage_pdc_browser.py http://localhost:8000/mix-stage/
--report prints measurements without asserting (useful against pre-fix builds).
"""
import argparse
import json
import os

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--report", action="store_true")
args = parser.parse_args()

with sync_playwright() as play:
    browser = play.chromium.launch(
        executable_path=os.getenv("CHROMIUM_EXECUTABLE"),
        args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
    )
    page = browser.new_page()
    page.goto(args.url, wait_until="domcontentloaded")
    results = page.evaluate("""async () => {
      const {stripData, factoryFxParams, createRouter, prepareStockDynamics} =
        await import('./routing-build407.js');
      const {renderSessionMix, previewMixWindow} = await import('./session-mix-build352.js');
      const results = [];
      const effects = [
        ['comp', {value:-12}],
        ['dubcomp', {threshold:-18,makeup:0,knee:0}],
        ['proSaturation', {drive:6,mix:65,output:0}],
        ['dubpitch', {amount:100,speed:2,humanize:0,tolerance:0}],
      ];
      const fx = (type, values) => ({
        type, on:true, value:values.value, params:{...factoryFxParams(type),...values}
      });
      const track = (id,buffer,pan=0,format='stereo') => {
        const t=stripData(id,'Synthetic impulse '+id,'track');
        Object.assign(t,{gain:1,pan,format,clips:[{at:0,buffer}],tempoBpm:120,tempoMeter:[4,4]});
        return t;
      };
      const bus = (id,kind) => {
        const t=stripData(id,id,kind);
        Object.assign(t,{gain:1,tempoBpm:120,tempoMeter:[4,4]});
        if(kind==='main') t.output=null;
        return t;
      };
      const impulse = (ctx,rate,format,side) => {
        const buffer=ctx.createBuffer(format==='mono'?1:2,Math.round(.28*rate),rate);
        buffer.getChannelData(format==='mono'?0:side)[Math.round(.08*rate)]=.25;
        buffer.getChannelData(format==='mono'?0:side)[buffer.length-1]=.125;
        return buffer;
      };
      const peak = (array,start,end) => {
        let index=-1,amplitude=0;
        for(let i=start;i<Math.min(end,array.length);i++){
          if(Math.abs(array[i])>amplitude){index=i;amplitude=Math.abs(array[i]);}
        }
        return {index,amplitude};
      };
      const evaluate = (name,out,rate,expected,skip=0) => {
        const left=out.getChannelData(0),right=out.getChannelData(1);
        const width=Math.round(rate*.058);
        const at=Math.round(rate*expected);
        const a=peak(left,Math.max(skip,at-150),at+width);
        const b=peak(right,Math.max(skip,at-150),at+width);
        const endL=peak(left,left.length-10,left.length);
        const endR=peak(right,right.length-10,right.length);
        results.push({name,rate,at,left:a,right:b,endL,endR,frames:out.length});
      };
      for(const rate of [44100,48000,96000]){
        const bufferPool=new OfflineAudioContext(2,1,rate);
        for(const format of ['mono','stereo']){
          const L=()=>track(1,impulse(bufferPool,rate,format,0),format==='mono'?-1:0,format);
          const R=()=>track(2,impulse(bufferPool,rate,format,1),format==='mono'?1:0,format);
          for(const [type,params] of effects){
            const l=L(),r=R(),master=bus('main','main');r.fx[0]=fx(type,params);
            evaluate(format+':'+type,await renderSessionMix([l,r,master],rate),rate,.08);
          }
          {
            const l=L(),r=R(),master=bus('main','main'),aux=bus('aux-pdc','aux');
            // R reaches master only through a post-fader send; L takes the dry main route.
            r.output='none';r.sends[0]={target:aux.id,db:0};
            aux.fx[0]=fx('comp',{value:-12});
            aux.fx[1]=fx('proSaturation',{drive:6,mix:65,output:0});
            master.fx[0]=fx('dubcomp',{threshold:-18,makeup:0,knee:0});
            const strips=[l,r,aux,master];
            evaluate(format+':parallel-aux/master',await renderSessionMix(strips,rate),rate,.08);
            evaluate(format+':preview-seek',await renderSessionMix(previewMixWindow(strips,.04,.25),rate),rate,.04);
          }
          {
            const l=L(),r=R(),master=bus('main','main');
            r.fx[0]=fx('dubpitch',{amount:0});
            r.fx[1]=fx('proSaturation',{mix:0,output:0});
            r.fx[2]=fx('dubcomp',{ratio:1,makeup:0});
            evaluate(format+':neutral',await renderSessionMix([l,r,master],rate),rate,.08);
          }
        }
      }
      {
        const rate=48000,ctx=new OfflineAudioContext(2,1,rate);
        const l=track(1,impulse(ctx,rate,'stereo',0)),r=track(2,impulse(ctx,rate,'stereo',1)),m=bus('main','main');
        l.fx[0]=fx('proSaturation',{drive:6,mix:65,output:0});
        r.fx[0]=fx('delay',{value:250});
        const out=await renderSessionMix([l,r,m],rate);
        const first=peak(out.getChannelData(0),0,rate*.2),echo=peak(out.getChannelData(1),0,rate*.35);
        results.push({name:'intentional wet delay',rate,first,echo,expectedGap:12000,frames:out.length});
        r.fx[0]=fx('reverb',{mix:100,decay:.3,roomSize:0,predelay:75,preDivision:0,decayDivision:0});
        const reverbed=await renderSessionMix([l,r,m],rate);
        const a=reverbed.getChannelData(1), onset=a.findIndex(x=>Math.abs(x)>1e-7);
        results.push({name:'intentional reverb predelay',rate,onset,at:7440,frames:reverbed.length});
      }
      {
        const rate=48000, ctx=new AudioContext({sampleRate:rate});
        const l=track(1,impulse(ctx,rate,'stereo',0)),r=track(2,impulse(ctx,rate,'stereo',1)),m=bus('main','main');
        r.fx[0]=fx('proSaturation',{drive:6,mix:65,output:0});
        r.fx[1]=fx('dubcomp',{threshold:-18,makeup:0,knee:0});
        const strips=[l,r,m];
        try {
          const code=`class Capture extends AudioWorkletProcessor{process(inputs){const pair=inputs[0]; if(pair?.length===2)this.port.postMessage([currentFrame,pair[0].slice(),pair[1].slice()]);return true}} registerProcessor('pdc-test-capture',Capture)`;
          const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
          await ctx.audioWorklet.addModule(url);URL.revokeObjectURL(url);
          await prepareStockDynamics(ctx,strips);
          const sink=new AudioWorkletNode(ctx,'pdc-test-capture');sink.connect(ctx.destination);
          const router=createRouter(ctx,sink);router.rebuild(strips);
          await ctx.resume();
          for(const offset of [0,.04]){
            const n=Math.round((ctx.currentTime+.10)*rate),len=Math.round(rate*.23);
            const channels=[new Float32Array(len),new Float32Array(len)];
            const done=new Promise((resolve,reject)=>{
              const timeout=setTimeout(()=>reject(Error('real-time capture timed out')),4000);
              sink.port.onmessage=e=>{
                const [f,a,b]=e.data;const start=Math.max(n,f),end=Math.min(n+len,f+a.length);
                if(end>start) [a,b].forEach((src,i)=>channels[i].set(src.subarray(start-f,end-f),start-n));
                if(f+a.length>=n+len){clearTimeout(timeout);resolve();}
              };
            });
            for(const t of [l,r]){
              const s=ctx.createBufferSource();s.buffer=t.clips[0].buffer;
              s.connect(router.node(t).clipInput);s.start(n/rate,offset);
            }
            await done;
            results.push({name:'realtime'+(offset?':seek':''),rate,
              left:peak(channels[0],0,len),right:peak(channels[1],0,len),
              at:Math.round((.08-offset)*rate)});
          }
        } finally {await ctx.close()}
      }
      return results;
    }""")
print(json.dumps(results, indent=2))
if not args.report:
    errors = []
    for row in results:
        if row["name"] == "intentional wet delay":
            ok = abs(row["echo"]["index"]-row["first"]["index"]-row["expectedGap"]) <= 1
        elif row["name"] == "intentional reverb predelay":
            ok = abs(row["onset"]-row["at"]) <= 1
        else:
            L, R = row["left"], row["right"]
            ok = min(L["amplitude"],R["amplitude"]) > .015 and abs(L["index"]-R["index"]) <= 1
            if not row["name"].startswith("realtime"):
                ok = ok and abs(L["index"]-row["at"]) <= 1
            # Realtime can retain common lookahead; both paths must still move together.
            if row["name"].endswith(":neutral"):
                ok = ok and abs(L["amplitude"]-R["amplitude"]) < 1e-6
            if row["name"].endswith(":parallel-aux/master"):
                ok = ok and min(row["endL"]["amplitude"],row["endR"]["amplitude"]) > .015
        if not ok:
            errors.append(row)
    assert not errors, json.dumps(errors, indent=2)

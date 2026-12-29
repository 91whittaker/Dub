"""Check grid math and short stereo reverb in the actual browser DSP.
Run: CHROMIUM_EXECUTABLE=... python tests/mix_stage_reverb_timing_smoke.py MIX_STAGE_URL
"""
import os
import sys

from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),
                                args=['--no-sandbox'])
    page = browser.new_page()
    page.goto(sys.argv[1], wait_until='domcontentloaded')
    result = page.evaluate("""async () => {
        const m = await import('./routing-build407.js');
        const rate=48000;
        const grid = [];
        for(const den of [2,4,8,16]) for(let num=2;num<=9;num++){
          const expected = 60000 / 120 / 1000 * num * 4 / den;
          const sync = m.reverbGridTiming({preDivision:4,decayDivision:6},120,[num,den]);
          if(sync.decay!==expected || sync.predelay!==250)
            throw Error(JSON.stringify({den,num,expected,sync}));
          grid.push([num,den,sync.decay]);
        }
        async function render(size, channels, pre, mix){
          const c=new OfflineAudioContext(2,rate,rate), b=c.createBuffer(channels,size,rate);
          const first=b.getChannelData(0);
          for(let i=0;i<32;i++) first[i]=.3*Math.cos(2*Math.PI*8000*i/rate);
          if(channels===2) b.copyToChannel(first.map(v=>-v),1);
          const s=c.createBufferSource();s.buffer=b;
          const fx=m.INSERTS.reverb.make(c,0,{...m.factoryFxParams('reverb'),
                decay:.3,mix,predelay:pre,preDivision:0,decayDivision:0},channels);
          s.connect(fx.input);fx.output.connect(c.destination);s.start();
          return await c.startRendering();
        }
        let checks=0;
        for(const channels of [1,2])for(const pre of [0,100,200])for(const mix of [0,100]){
          const a=await render(32,channels,pre,mix), b=await render(24000,channels,pre,mix);
          for(let c=0;c<2;c++){
            const x=a.getChannelData(c),y=b.getChannelData(c);
            if(!x.some(v=>Math.abs(v)>1e-4))throw Error('Missing wet or dry output');
            if(x.some((v,i)=>v!==y[i]))throw Error('Short source changed reverb channels');
          }
          checks++;
        }
        return {meterChecks:grid.length, shortClipChecks:checks};
    }""")
    print(result)
    browser.close()

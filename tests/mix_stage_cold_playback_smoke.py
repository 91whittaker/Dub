"""Entry-point regression for slow optional modules and first Space playback."""
import io, json, math, os, struct, sys, wave
from playwright.sync_api import expect, sync_playwright
audio=io.BytesIO()
with wave.open(audio,'wb') as w:
    w.setparams((1,2,48000,0,'NONE',''))
    w.writeframes(b''.join(struct.pack('<h',round(5000*math.sin(2*math.pi*601*i/48000)))
                          for i in range(48000*3)))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/mix-chromium'),
                              args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for delay in [0,1100]:
        page=browser.new_page(viewport={'width':1360,'height':850})
        page.add_init_script("""(() => {
          window.qa={mods:[]};
          document.addEventListener('keydown', e=>{if(e.code==='Space')qa.key=performance.now()},true);
          const link=AudioNode.prototype.connect;
          AudioNode.prototype.connect=function(target,...args){
           if(target===this.context.destination&&!qa.tap&&this.context instanceof AudioContext){
            qa.tap=this.context.createAnalyser();qa.tap.fftSize=256;link.call(this,qa.tap);
           }
           return link.call(this,target,...args);
          };
          const start=AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start=function(when,from,...args) {
              if(this.buffer?.duration===3){
               qa.source={t:performance.now(),lead:1000*(when-this.context.currentTime)};
               window.qaClock={ctx:this.context,when,from};
              }
              return start.call(this,when,from,...args);
          };
          const add=Worklet.prototype.addModule;
          Worklet.prototype.addModule=function(url,...rest) {
              const module={url,begin:performance.now()};qa.mods.push(module);
              const lag=DELAY&&/worklet|mix-stage.pro.dsp/.test(url)?DELAY:0;
              return new Promise(r=>setTimeout(r,lag)).then(()=>add.call(this,url,...rest))
                  .then(val=>{module.end=performance.now();return val});
          };
        })()""".replace('DELAY',str(delay)))
        page.goto(sys.argv[1],wait_until='domcontentloaded')
        if page.locator('#projectNew').is_visible():page.locator('#projectNew').click()
        page.locator('#import').set_input_files({'name':'startup-tone.wav','mimeType':'audio/wav','buffer':audio.getvalue()})
        expect(page.locator('#tracks .clip')).to_have_count(1,timeout=12000)
        expect(page.locator('#importBtn')).to_have_text('Import',timeout=15000)
        page.evaluate("""()=>{
          qa.key=performance.now(); qa.frames=[];
          const scroll=document.querySelector('#scroll');
          function tick(){
           const t=performance.now(),x=parseFloat(scroll.style.getPropertyValue('--playhead-x'));
           if(x>0&&qa.marker===undefined)qa.marker=t;
           if(qa.tap&&qa.signal===undefined){
            const a=new Float32Array(qa.tap.fftSize);qa.tap.getFloatTimeDomainData(a);
            if(a.some(v=>Math.abs(v)>.02))qa.signal=t;
           }
           if(qa.source)qa.frames.push([t,x]);
           if(t-qa.key<5500&&(!qa.marker||t-qa.marker<550))requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        }""")
        page.keyboard.press('Space')
        page.wait_for_function("qa.signal!==undefined&&qa.marker!==undefined",timeout=6500)
        result=page.evaluate("""()=>({scheduleMs:qa.source.t-qa.key,leadMs:qa.source.lead,
             markerMs:qa.marker-qa.key,signalMs:qa.signal-qa.key,mods:qa.mods.map(x=>({name:x.url,done:x.end!==undefined})),
             outputProgress:qaClock.ctx.getOutputTimestamp?.()??null, framesSinceStart:qa.frames.length})""")
        print(json.dumps({'simulatedOptionalDelayMs':delay,**result}),flush=True)
        if delay:
            assert result['scheduleMs']<450 and result['markerMs']<1000 and result['signalMs']<1000,result
            assert not result['mods'], result
        page.close()

"""Actual Channel Strip band bypass, two synthetic stereo tones."""
import array,io,math,os,sys,wave,json
from playwright.sync_api import sync_playwright,expect
w=io.BytesIO()
with wave.open(w,'wb') as f:
 f.setparams((2,2,48000,0,'NONE',''))
 z=array.array('h')
 for i in range(48000*12):
  a=round(1200*(math.sin(2*math.pi*750*i/48000)+math.sin(2*math.pi*6000*i/48000)))
  z.extend((a,a))
 f.writeframes(z.tobytes())
hook="""
globalThis.eqQA={
 install(){const t=tracks.find(t=>t.clips.length);initFx(t.fx[0],'peq','pro');Object.assign(t.fx[0].params,{mid:12,midFreq:750,midQ:12,presence:-12,presenceHz:6000,presenceQ:12,high:0,low:0});active=t.id;draw();return t.id;},
 get(){return structuredClone(tracks.find(t=>t.clips.length)?.fx[0]??null);},
 playing(){return running;},
 name(){return currentProject?.name??null;},
 meter(){const a=new Float32Array(analyserL.fftSize);analyserL.getFloatTimeDomainData(a);return [750,6000].map(f=>{let r=0,s=0;for(let i=0;i<a.length;i++){const t=i*2*Math.PI*f/audio.sampleRate;r+=a[i]*Math.cos(t);s+=a[i]*Math.sin(t);}return 20*Math.log10(2*Math.hypot(r,s)/a.length);});},
 async bounce(){const z=await renderSessionMix(audioRenderRouting(),48000),a=z.getChannelData(0).slice(48000,autobound(z.length));function autobound(n){return Math.min(n,96000);}return [750,6000].map(f=>{let r=0,s=0;for(let i=0;i<a.length;i++){const t=i*2*Math.PI*f/48000;r+=a[i]*Math.cos(t);s+=a[i]*Math.sin(t);}return 20*Math.log10(2*Math.hypot(r,s)/a.length);});},
 async save(){await saveLocalRecovery();}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1440,'height':950});url=sys.argv[1]
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
 q.goto(url,wait_until='domcontentloaded');q.locator('#import').set_input_files({'name':'synthetic-eq.wav','mimeType':'audio/wav','buffer':w.getvalue()})
 expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
 tid=q.evaluate('eqQA.install()')
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip')
 strip=q.locator('#viewerStripEffects')
 power=strip.locator('.dub-eq-power');expect(power).to_be_visible()
 mid=strip.locator('.dub-eq-band').nth(2);mid.click()
 expect(power).to_have_attribute('aria-pressed','false')
 q.evaluate("document.querySelector('#play').click()");q.wait_for_function('eqQA.playing()');q.wait_for_timeout(850)
 before=q.evaluate('eqQA.meter()')
 curve=strip.locator('.dub-eq-response').first.get_attribute('d')
 power.click();q.wait_for_timeout(500)
 after=q.evaluate('eqQA.meter()');state=q.evaluate('eqQA.get()')
 print('live boost bypass',json.dumps({'before':before,'after':after,'diff':[after[i]-before[i] for i in range(2)],'button':power.get_attribute('aria-pressed'),'midEnabled':state['params']['midEnabled']}),flush=True)
 assert state['params']['midEnabled']==0 and abs(after[0]-before[0]+12)<.2 and abs(after[1]-before[1])<.2
 expect(power).to_have_attribute('aria-pressed','true');expect(power).to_have_text('Enable band');assert strip.locator('.dub-eq-response').first.get_attribute('d')!=curve;expect(strip.locator('[data-eq-node=mid]').first).to_have_class(__import__('re').compile('dub-eq-band-muted'));expect(mid).to_have_class(__import__('re').compile('dub-eq-band-muted'))
 export=q.evaluate('eqQA.bounce()'); print('export live parity',export,after,flush=True);assert max(abs(x-y) for x,y in zip(export,after))<.2
 power.click();q.wait_for_timeout(500)
 back=q.evaluate('eqQA.meter()');assert max(abs(x-y) for x,y in zip(back,before))<.2
 highmid=strip.locator('.dub-eq-band').nth(3);highmid.click();power.click();q.wait_for_timeout(500)
 cut=q.evaluate('eqQA.meter()');assert abs(cut[1]-before[1]-12)<.2 and abs(cut[0]-before[0])<.2
 print('live cut bypass',cut,flush=True)
 low=strip.locator('.dub-eq-band').nth(0);low.click();power.click();q.wait_for_timeout(300);assert max(abs(x-y) for x,y in zip(q.evaluate('eqQA.meter()'),cut))<.2;expect(power).to_have_attribute('aria-pressed','true')
 q.evaluate("document.querySelector('#stop').click()");q.wait_for_function('!eqQA.playing()');mid.click();power.click();assert q.evaluate('eqQA.get().params.midEnabled')==0;expect(mid).to_have_class(__import__('re').compile('dub-eq-band-muted'))
 q.locator('#projectSaveAs').evaluate('e=>e.click()');q.locator('#projectName').fill('EQ Band Bypass QA');q.locator('#projectName').press('Enter');q.wait_for_function('eqQA.name()==="EQ Band Bypass QA"&&!document.querySelector("#projectHub").open',timeout=15000)
 q.evaluate('eqQA.save()')
 q.reload(wait_until='domcontentloaded')
 q.wait_for_function("!!globalThis.eqQA&&eqQA.get()?.params?.midEnabled===0",timeout=20000)
 q.locator('#projectOpen').evaluate('e=>e.click()');expect(q.locator('#projectHub')).to_be_visible(timeout=12000)
 named=q.locator('#projectAll optgroup[label="Named saves"] option').filter(has_text='EQ Band Bypass QA');expect(named).to_have_count(1)
 q.locator('#projectAll').select_option(value=named.get_attribute('value'));q.locator('#projectAllOpen').click()
 q.wait_for_function("!!globalThis.eqQA&&eqQA.name()==='EQ Band Bypass QA'&&eqQA.get()?.params?.midEnabled===0",timeout=15000);print('reload state',q.evaluate('eqQA.get().params'),flush=True)
 b.close()

"""Real Mix Stage browser gate: transparent bass, no threshold-click dropout,
measured quiet attenuation and unchanged neighboring channel."""
import array,base64,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1]
fixture=io.BytesIO()
with wave.open(fixture,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''))
 vals=array.array('h')
 for n in range(48000*24):
  quiet=(n//48000)%8 in (5,6,7)
  vals.extend((round((200 if quiet else 6000)*math.sin(2*math.pi*40*n/48000)),round((200 if quiet else 6000)*math.sin(2*math.pi*100*n/48000))))
 w.writeframes(vals.tobytes())
probe="""class Probe extends AudioWorkletProcessor {
 constructor(){super();this.n=0;this.batch=[];this.parity=0;}
 process(ins,outs){let a=ins[0],l=a?.[0],r=a?.[1],q=0,s=0;
 for(let n=0;n<128;n++){q+=(l?.[n]??0)**2;s+=(r?.[n]??0)**2;}
 let u=ins[1],v=ins[2],m=0;for(let c=0;c<2;c++)for(let i=0;i<128;i++)m=Math.max(m,Math.abs((u?.[c]?.[i]??0)-(v?.[c]?.[i]??0)));
 this.batch.push([++this.n,currentFrame,Math.sqrt(q/128),Math.sqrt(s/128),m]);
 if(this.batch.length===16){this.port.postMessage(this.batch);this.batch=[];}
 for(const c of outs[0]??[])c.fill(0);
 return true;
 }
 }registerProcessor('gate-smoke-probe',Probe);"""
hook="""
globalThis.gateQA={
 isPlaying(){return running;},
 install(){let t=tracks.find(x=>x.clips.length);initFx(t.fx[0],'gate','pro');t.fx[0].params.attack=75;return t.fx[0].params;},
 threshold(threshold){let t=tracks.find(x=>x.clips.length);t.fx[0].params.threshold=threshold;syncRackRouting(t,0);},
 async attach(probe){await audio.audioWorklet.addModule(URL.createObjectURL(new Blob([probe],{type:'text/javascript'})));
  const n=new AudioWorkletNode(audio,'gate-smoke-probe',{numberOfInputs:3,numberOfOutputs:1,outputChannelCount:[2]});this.records=[];n.port.onmessage=e=>this.records.push(...e.data);compareMonitor.connect(n);
  const t=tracks.find(x=>x.clips.length);router.node(t).preFx.connect(n,0,1);router.insertEffect(t.id,0,'gate').output.connect(n,0,2);
  n.connect(audio.destination);
 },
 reset(){this.records.length=0;},
 state(){const t=tracks.find(x=>x.clips.length),cur=router?.insertEffect(t.id,0,'gate');return {time:audio.currentTime,position:position(),running,same:cur===this.part, reduction:cur?.readReduction?.(), records:this.records.slice()};},
 remember(){const t=tracks.find(x=>x.clips.length);this.part=router.insertEffect(t.id,0,'gate');},
 seek(t){loc(t);},
 open(){openPluginWindow(tracks.find(x=>x.clips.length),0);},
}
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1240,'height':850})
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
 q.goto(url,wait_until='domcontentloaded')
 q.locator('#import').set_input_files({'name':'synthetic-bass.wav','mimeType':'audio/wav','buffer':fixture.getvalue()})
 expect(q.locator('#tracks .clip')).to_have_count(1)
 expect(q.locator('#importBtn')).to_have_text('Import',timeout=12000)
 print('Default Gate',q.evaluate('gateQA.install()'),flush=True)
 q.locator('#play').click()
 q.wait_for_function('gateQA.isPlaying()',timeout=8000)
 q.evaluate('x=>gateQA.attach(x)',probe);q.evaluate('gateQA.remember()')
 q.evaluate('gateQA.open()')
 door=q.locator('#pluginWindows [data-gate-leaf]').first
 expect(door).to_be_visible(timeout=6000)
 q.wait_for_timeout(500)
 print('Door at neutral:',door.get_attribute('height'),flush=True)
 if os.getenv('DUB_EXPECT_GATE_FIXED','1')=='1':
  assert float(door.get_attribute('height'))<20,'Neutral Gate did not show the passing/open state'
 q.wait_for_function("document.querySelector('#pluginWindows [data-pro-scene=gate]')?.dataset.gateState==='open'" if os.getenv('DUB_EXPECT_GATE_FIXED','1')=='1' else 'true')
 baseline=q.evaluate('gateQA.state()')
 assert baseline['records'] and max(x[4] for x in baseline['records'])==0,'Neutral differs from pre-insert source'
 print('Neutral exact parity: zero sample difference over '+str(128*len(baseline['records']))+' stereo frames',flush=True)
 q.evaluate('gateQA.reset()');q.evaluate('gateQA.threshold(-24)');q.wait_for_timeout(900)
 live=q.evaluate('gateQA.state()')
 source=[x for x in baseline['records'] if x[2]>.01]
 samples=[x for x in live['records'] if live['position']<5]
 print('Live active',{'sameNode':live['same'],'observations':len(samples),'peakBefore':max(x[2] for x in source),'peakAfter':max(x[2] for x in samples),'minimumAfter':min(x[2] for x in samples),'zeroBlocks':sum(x[2]<1e-4 for x in samples),'reduction':live['reduction']},flush=True)
 assert abs(max(x[2] for x in samples)/max(x[2] for x in source)-1)<.005
 if os.getenv('DUB_EXPECT_GATE_FIXED','1')=='1':
  assert live['same'],'Neutral→active threshold changed live worklet'
  assert min(x[2] for x in samples)>.01,'Gate caused low-end interruption on its strong steady input'
  assert all(y[0]-x[0]==1 for x,y in zip(samples,samples[1:]))
 q.evaluate('gateQA.seek(5.3)');q.wait_for_timeout(850);q.evaluate('gateQA.reset()');q.wait_for_timeout(450)
 quiet=q.evaluate('gateQA.state()')
 print('Door after below-threshold audio:',door.get_attribute('height'),flush=True)
 if os.getenv('DUB_EXPECT_GATE_FIXED','1')=='1':
  assert q.locator('#pluginWindows [data-pro-scene=gate]').get_attribute('data-gate-state')=='closed'
 assert float(door.get_attribute('height'))>70,'Gate door did not close below threshold'
 actual=[x[2] for x in quiet['records']]
 print('Quiet active',{'min':min(actual),'max':max(actual),'reduction':quiet['reduction'],'observations':len(actual)},flush=True)
 assert len(actual)>20 and max(actual)<0.00015 and quiet['reduction']>38
 b.close()

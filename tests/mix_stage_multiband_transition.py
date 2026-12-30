"""Playback/PDC activation measured via actual Mix Stage entry, synthetic waveform."""
import io,wave,math,array,sys,os,json
from playwright.sync_api import expect,sync_playwright
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''))
 a=array.array('h')
 for n in range(48000*12):
  v=round(5000*math.cos(2*math.pi*997*n/48000));a.extend((v,v))
 w.writeframes(a.tobytes())
hook="""
globalThis.mbQ={
 install(){initFx(tracks.find(t=>t.clips.length).fx[0],'multiband');},
 playing(){return running;},
 set(ratio){const t=tracks.find(t=>t.clips.length);if(ratio===0){if(t.fx[0].on)toggleInsert(t,0);return;}if(!t.fx[0].on)toggleInsert(t,0);t.fx[0].params.lowRatio=ratio;syncRackRouting(t,0);},
 info(){return {running,offset,current:audiblePosition(),latency:playbackAlignment,frame:audio.currentTime,records:this.records?.slice()??[]};},
 async probe(){const s=`class P extends AudioWorkletProcessor{constructor(){super();this.a=[];this.n=0}process(i,o){const x=i[0]?.[0];let v=0;if(x)for(let n=0;n<x.length;n++)v+=x[n]**2;this.a.push([++this.n,currentFrame,Math.sqrt(v/128)]);if(this.a.length===8){this.port.postMessage(this.a);this.a=[];}for(const c of o[0]??[])c.fill(0);return true;}}registerProcessor('mb-transition',P);`;
 await audio.audioWorklet.addModule(URL.createObjectURL(new Blob([s],{type:'text/javascript'})));const p=new AudioWorkletNode(audio,'mb-transition');this.records=[];p.port.onmessage=e=>this.records.push(...e.data);compareMonitor.connect(p);p.connect(audio.destination);
 },
 clear(){this.records.length=0;}, guards(){const t=tracks.find(t=>t.clips.length);return {remove:editInsert(t,0,f=>initFx(f,'')),add:editInsert(t,1,f=>initFx(f,'multiband')),type:t.fx[0].type};}}
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1280,'height':850});url=sys.argv[1]
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
 q.goto(url,wait_until='domcontentloaded');q.locator('#import').set_input_files({'name':'synthetic-pdc.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
 expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
 q.evaluate('mbQ.install()');q.locator('#play').click();q.wait_for_function('mbQ.playing()')
 q.evaluate('mbQ.probe()');q.wait_for_timeout(500)
 guards=q.evaluate('mbQ.guards()');print('Guard',guards,flush=True);assert guards=={'remove':False,'add':False,'type':'multiband'}
 for ratio in [4,1,4,0,4]:
  q.evaluate('mbQ.clear()');q.wait_for_timeout(120);a=q.evaluate('mbQ.info()')
  q.evaluate('(ratio)=>mbQ.set(ratio)',ratio)
  q.wait_for_timeout(700);z=q.evaluate('mbQ.info()');blocks=z['records'];zeros=sum(v[2]<.0001 for v in blocks);gaps=sum(y[0]-x[0]!=1 for x,y in zip(blocks,blocks[1:]))
  row={'ratio':ratio,'before':a['latency'],'after':z['latency'],'running':z['running'],'cursorProgress':z['current']-a['current'],'realProgress':z['frame']-a['frame'],'zeroBlocks':zeros,'missingCallbackSequence':gaps,'blocks':len(blocks)};print(json.dumps(row),flush=True)
  assert z['running'] and z['latency']==1024/48000 and gaps==0 and zeros==0
 b.close()

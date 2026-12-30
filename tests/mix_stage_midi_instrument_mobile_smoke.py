"""Disposable synthetic MIDI notes only. Usage: python script http://127.0.0.1:PORT/mix-stage/"""
import os,sys,struct,math,json
from playwright.sync_api import sync_playwright,expect

# One sustained MIDI 127 note, 6 sec @ 120 BPM / PPQ 480.
def vlq(v):
 a=[v&127];v>>=7
 while v:a.insert(0,(v&127)|128);v>>=7
 return bytes(a)
events=b'\x00\x90\x7f\x64'+vlq(5760)+b'\x80\x7f\x00\x00\xff\x2f\x00'
mid=b'MThd'+struct.pack('>IHHH',6,0,1,480)+b'MTrk'+struct.pack('>I',len(events))+events
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 page=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
 page.add_init_script("""(()=>{
  window.midiStarts=[];window.midiFingerprint=buf=>{
   const x=buf.getChannelData(0);let hash=2166136261, peak=0,energy=0;
   const bits=new Uint32Array(x.buffer,x.byteOffset,x.length);
   for(let i=0;i<x.length;i++){hash=Math.imul(hash^bits[i],16777619);peak=Math.max(peak,Math.abs(x[i]));energy+=x[i]*x[i];}
   return {hash:hash>>>0,peak,rms:Math.sqrt(energy/x.length),rate:buf.sampleRate,frames:buf.length};
  };
  const original=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...a){
   const result=original.apply(this,a);
   const buf=this.buffer;if(buf&&buf.length>200000)window.midiStarts.push({...window.midiFingerprint(buf),args:a,contextTime:this.context.currentTime});
   return result;
  };
 })()""")
 page.goto(sys.argv[1],wait_until='domcontentloaded')
 if page.locator('#projectNew').is_visible():page.locator('#projectNew').click()
 page.locator('#import').set_input_files({'name':'isolated-high-note.mid','mimeType':'audio/midi','buffer':mid})
 row=page.locator('#tracks .row[data-midi-track]').last
 expect(row.locator('.midi-clip')).to_have_count(1,timeout=20000)
 picker=row.locator('.midi-instrument-picker');expect(picker).to_be_enabled()
 expect(picker).to_have_value('piano')
 picker.scroll_into_view_if_needed()
 geometry=row.evaluate("""r=>{const p=r.querySelector('.midi-instrument-picker').getBoundingClientRect(),i=r.querySelector('.inlineSlots').getBoundingClientRect(),h=r.querySelector('.track').getBoundingClientRect(),l=r.querySelector('.lane').getBoundingClientRect(); const hit=document.elementFromPoint(p.x+p.width/2,p.y+p.height/2);return{pickerBottom:p.bottom,insertTop:i.top,laneHeight:l.height,headerHeight:h.height,hit:hit?.className}}""")
 assert geometry['pickerBottom']<=geometry['insertTop']+.5, geometry
 assert abs(geometry['laneHeight']-geometry['headerHeight'])<=1,geometry
 assert 'midi-instrument-picker' in geometry['hit'],geometry
 print('mobile geometry: '+json.dumps(geometry),flush=True)
 # Compute independent expected instrument buffers from parsed MIDI + public DSP function.
 expected=page.evaluate("""async bytes=>{
  const {readMidi}=await import('./midi-track.js?v=keith-qa1');
  const {renderMidiInstrument,midiRenderRate}=await import('./midi-instruments.js?v=midi-render-recovery2');
  const data=readMidi(Uint8Array.from(bytes).buffer), rate=midiRenderRate(data),result={};
  for(const voice of ['piano','guitar','organ']){const s=renderMidiInstrument(data,voice,rate);const b=new AudioBuffer({sampleRate:rate,length:s.length,numberOfChannels:1});b.copyToChannel(s,0);result[voice]=window.midiFingerprint(b)}
  return result;
 }""",list(mid))
 assert all(v['rate']==48000 and v['peak']>.02 and v['rms']>.001 for v in expected.values()),expected
 assert len({v['hash'] for v in expected.values()})==3,expected
 # Stopped replacement before a single Play. The real buffer passed to WebAudio must be guitar.
 picker.select_option('guitar')
 expect(picker).to_have_value('guitar');expect(picker).to_be_enabled(timeout=15000)
 page.locator('#play').click()
 page.wait_for_function("h=>window.midiStarts.some(x=>x.hash===h)",arg=expected['guitar']['hash'],timeout=5000)
 assert page.evaluate("window.midiStarts.filter(x=>x.hash==="+str(expected['piano']['hash'])+").length")==0
 expect(page.locator('#play')).to_have_attribute('aria-label','Pause')
 # Live replacement should schedule new organ PCM without restarting at clip start.
 page.wait_for_timeout(350)
 picker.select_option('organ')
 expect(picker).to_have_value('organ');expect(picker).to_be_enabled(timeout=15000)
 page.wait_for_function("h=>window.midiStarts.some(x=>x.hash===h)",arg=expected['organ']['hash'],timeout=5000)
 starts=page.evaluate('window.midiStarts')
 guitar=next(x for x in starts if x['hash']==expected['guitar']['hash'])
 organ=next(x for x in starts if x['hash']==expected['organ']['hash'])
 assert len(organ['args'])>=2 and organ['args'][1]>.15,starts
 assert organ['contextTime']>=guitar['contextTime'],starts
 expect(page.locator('#play')).to_have_attribute('aria-label','Pause')
 print('actual stopped guitar + live organ source: '+json.dumps(starts),flush=True)
 page.locator('#stop').click()
 b.close()

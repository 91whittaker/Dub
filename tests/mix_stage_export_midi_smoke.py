import io,math,os,struct,sys,wave,json
from playwright.sync_api import sync_playwright,expect
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''))
 w.writeframes(b''.join(struct.pack('<h',round(math.sin(2*math.pi*601*i/48000)*8000)) for i in range(24000)))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 page=b.new_page(viewport={'width':1360,'height':850},accept_downloads=True)
 page.add_init_script("""(()=>{const input=new EventTarget();Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([['qa',input]])})});window.midiSend=data=>{const e=new Event('midimessage');e.data=Uint8Array.from(data);input.dispatchEvent(e)}})()""")
 page.goto(sys.argv[1],wait_until='domcontentloaded')
 if page.locator('#projectNew').is_visible():page.locator('#projectNew').click()
 result=page.evaluate("""async()=>{
 const {stripData}=await import('./routing-build407.js'),{writeTimelineMidi,readMidi,midiNotesBuffer}=await import('./midi-track.js'),{exportSession}=await import('./audio-export-build352.js');
 const rate=48000,b=new AudioBuffer({numberOfChannels:1,length:24000,sampleRate:rate});b.getChannelData(0)[0]=.25;
 const note={events:[{note:63,velocity:102,channel:2,start:.2,end:.8}],duration:.8},c={at:1.25,from:.3,length:.4,midi:note,buffer:midiNotesBuffer(note)};
 const a=stripData(1,'Audio tracks','track'),m=stripData(2,'MIDI Track','track'),main=stripData('main','Master','main');
 a.clips=[{at:0,buffer:b}];a.gain=m.gain=main.gain=1;a.format='mono';m.format='midi';m.clips=[c];m.tempoBpm=120;m.tempoMeter=[4,4];main.output=null;
 const result=await exportSession([a,m,main],{mode:'mix',format:'wav',speed:1,rate,filename:'My Song'});
 const midi=readMidi(await result.sidecars[0].blob.arrayBuffer());
 const mp3=await exportSession([a,m,main],{mode:'mix',format:'mp3',speed:1,rate,filename:'My Song'});
 const pcm=await new OfflineAudioContext(2,1,rate).decodeAudioData(await mp3.blob.arrayBuffer());
 const stem=await exportSession([m,main],{mode:'stems',format:'wav',speed:1,rate,sessionName:'Test'});
 const dat=new DataView(await stem.blob.arrayBuffer()),zipName=new TextDecoder().decode(new Uint8Array(dat.buffer,30,dat.getUint16(26,true)));
 return {name:result.name,midi:midi.events[0],sideName:result.sidecars[0].name,stemName:stem.name,entry:zipName,wavBytes:result.blob.size,mp3Name:mp3.name,mp3Duration:pcm.duration};
 }""")
 print(json.dumps(result),flush=True)
 assert result['mp3Name']=='My Song.mp3' and .49<=result['mp3Duration']<.60
 assert result['name']=='My Song.wav' and result['midi']['note']==63 and result['midi']['channel']==2 and result['midi']['velocity']==102
 assert abs(result['midi']['start']-1.25)<.001 and abs(result['midi']['end']-1.65)<.001
 assert result['sideName'].endswith('.mid') and result['entry']==result['sideName'] and result['entry'].startswith('DUB-MIDI Track-')
 # Real UI: default bounce, formats, name and downloaded WAV.
 page.locator('#import').set_input_files({'name':'pulse.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
 expect(page.locator('#tracks .clip')).to_have_count(1,timeout=15000)
 if not page.locator('#export').is_visible():page.get_by_role('button',name='File',exact=True).click()
 page.locator('#export').click()
 expect(page.locator('#exportStart')).to_have_text('Bounce WAV')
 page.locator('#exportFormat').select_option('mp3');expect(page.locator('#exportStart')).to_have_text('Bounce MP3')
 page.locator('#exportFormat').select_option('wav')
 page.locator('#exportFilename').fill('UI Mix')
 with page.expect_download() as dl:page.locator('#exportStart').click()
 assert dl.value.suggested_filename=='UI Mix.wav'
 # MIDI track is added via existing dialog; attach a simulated supported MIDI device.
 page.keyboard.press('t')
 page.locator('[data-track-kind=midi]').click()
 page.wait_for_timeout(300)
 row=page.locator('#tracks .row[data-midi-track]').last
 row.get_by_role('button',name='Arm ',exact=False).click()
 expect(row.locator('button.record')).to_have_attribute('aria-pressed','true')
 page.locator('#rec').click()
 page.wait_for_timeout(500)
 page.evaluate('midiSend([0x92,63,110])')
 page.wait_for_timeout(300)
 page.evaluate('midiSend([0x82,63,0])')
 page.locator('#stop').click()
 expect(row.locator('.midi-clip')).to_have_count(1,timeout=10000)
 print('MIDI R + note-on/off + Stop passed',flush=True)
 if not page.locator('#export').is_visible():page.get_by_role('button',name='File',exact=True).click()
 page.locator('#export').click()
 page.locator('#exportFilename').fill('MIDI Bounce')
 with page.expect_download() as audio:page.locator('#exportStart').click()
 expect(page.locator('#exportMidiFiles a')).to_have_count(1)
 with page.expect_download() as note:page.locator('#exportMidiFiles a').click()
 assert note.value.suggested_filename.endswith('.mid')
 print('Bounce plus clickable MIDI data passed',flush=True)

"""Exercise hosted rate policy via actual Studio import/save/export and synthetic mic.
Test only: simulate a 96 kHz default AudioContext and expose state in served module for assertions.
"""
import struct,math,io,wave,json,sys,os
from pathlib import Path
from playwright.sync_api import sync_playwright
d=Path(__file__).resolve().parents[1]/'app/static/mix-stage'
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO()
with wave.open(f,'wb') as s:
 s.setparams((1,2,96000,0,'NONE',''))
 s.writeframes(b''.join(struct.pack('<h',round(10000*math.sin(i*2*math.pi*997/96000))) for i in range(96000)))
data=f.getvalue()
addon="""
window.qaRate=()=>({live:audio?.sampleRate,render:sessionRenderRate(),clips:tracks.flatMap(t=>t.clips.map(c=>[c.name,c.buffer.sampleRate,c.buffer.duration,c.original?.size??null])),recording:!!recording,saving});
window.qaExports=async()=>{
 const result=[];
 for(const mode of ['mix','stems'])for(const format of ['wav','mp3']){
  const out=await exportSession(audioRenderRouting(),{mode,format,speed:1,rate:sessionRenderRate(),sessionName:'Rate QA'});
  const raw=await out.blob.arrayBuffer(),view=new DataView(raw);
  const inner=mode==='stems'?raw.slice(30+view.getUint16(26,true)+view.getUint16(28,true),30+view.getUint16(26,true)+view.getUint16(28,true)+view.getUint32(18,true)):raw;
  // Read original encoded-rate header, not resampling decodeAudioData.
  let rate;
  if(format==='wav')rate=new DataView(inner).getUint32(24,true);
  else{const b=new Uint8Array(inner);let i=0;while(i+3<b.length&&(b[i]!==255||((b[i+1]&224)!==224)))i++;rate=[44100,48000,32000][(b[i+2]>>2)&3];}
  result.push({mode,format,rate});
 }
 return result;
};
window.qaArchive=async(b64)=>{
 const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),file=new File([bytes],'Old 96k.wav',{type:'audio/wav'});
 const old=await new OfflineAudioContext(2,1,96000).decodeAudioData(bytes.buffer.slice(0));
 const tr=tracks[0],save=tr.clips;tr.clips=[{name:'Old 96k',buffer:old,original:file,at:0}];
 try{
 const payload=packSession('Old 96k',captureTemplate({tracks,auxes,buses,main:mainStrip,bpm:120,meter:'4/4'}),tracks,{});
 const restored=await unpackSession(payload,{decode:(f,{rate}={})=>decodeFile(f,{stem:true,archiveRate:rate})});
 const c=restored.clips[0][0];return {rate:c.buffer.sampleRate,duration:c.buffer.duration,original: Array.from(new Uint8Array(await c.original.arrayBuffer())).every((v,i)=>v===bytes[i])};
 }finally{tr.clips=save}
 };
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 q=b.new_context(permissions=['microphone']).new_page()
 q.add_init_script("""let real=window.AudioContext;window.qaRequests=[];window.AudioContext=class extends real{constructor(o={}){super({...o,sampleRate:o.sampleRate||96000});qaRequests.push([o.sampleRate??null,this.sampleRate]);}};""")
 def route(r):
  n=r.request.url.split('?')[0].rsplit('/',1)[-1];f=d/n
  if f.is_file():r.fulfill(body=f.read_text()+(addon if n=='studio-muse-ready.js' else ''),content_type='text/html' if n=='index.html' else 'application/javascript')
  else:r.continue_()
 q.route(url+'**',route)
 q.goto(url+'index.html')
 q.wait_for_function('typeof qaRate==="function"')
 q.locator('#import').set_input_files({'name':'QA 96k.wav','mimeType':'audio/wav','buffer':data})
 q.wait_for_function('qaRate().clips.length===1',timeout=30000)
 q.locator('#play').click();q.wait_for_function('qaRate().live===48000')
 assert q.evaluate('qaRate()').get('clips')==[['QA 96k.wav',48000,1,len(data)]]
 print('import + playback',q.evaluate('qaRate()'),q.evaluate('qaRequests'),flush=True)
 q.locator('#stop').click()
 # native hosted File → Save As / reload persistence
 q.locator('#projectSaveAs').evaluate('e=>e.click()');q.locator('#projectName').fill('48k QA');q.locator('#projectName').press('Enter')
 q.wait_for_function("sessionStorage.getItem('dub-tab-saved-project')&&!sessionStorage.getItem('dub-tab-saved-project').startsWith('draft:')")
 q.reload(wait_until='domcontentloaded');q.wait_for_function('typeof qaRate==="function"&&qaRate().clips.length===1')
 print('reload',q.evaluate('qaRate()'),flush=True)
 import base64
 assert q.evaluate('qaArchive',base64.b64encode(data).decode())=={'rate':96000,'duration':1,'original':True}
 print('legacy archive original byte exact',flush=True)
 rates=q.evaluate('qaExports()');assert all(x['rate']==48000 for x in rates),rates;print('riff/mp3 encoded headers',rates,flush=True)
 q.locator('#track-2 button.record').click();q.locator('#rec').click();q.wait_for_function('qaRate().recording')
 q.wait_for_timeout(450);q.locator('#stop').click();q.wait_for_function('!qaRate().recording&&!qaRate().saving&&qaRate().clips.length>1')
 assert q.evaluate('qaRate()')['clips'][-1][1]==48000
 print('mic committed',q.evaluate('qaRate()'),flush=True)

"""Test actual HTML audio preview against offline WAV export bytes."""
import io,wave,math,struct,json,sys,os
from playwright.sync_api import sync_playwright
url=sys.argv[1]
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE','not compressed'))
 w.writeframes(b''.join(struct.pack('<hh',round(24576*math.sin(2*math.pi*i/48)),round(16384*math.sin(2*math.pi*i/48))) for i in range(48000)))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(accept_downloads=True,viewport={'width':1280,'height':850})
 page.goto(url,wait_until='domcontentloaded')
 if page.locator('#projectNew').is_visible():page.locator('#projectNew').click()
 page.locator('#import').set_input_files({'name':'preview-qa.wav','mimeType':'audio/wav','buffer':f.getvalue()})
 page.wait_for_function("document.querySelectorAll('#tracks .clip').length===1")
 def download():
  page.locator('[aria-controls=commands-file]').click()
  page.locator('#export').click();page.locator('#exportFormat').select_option('wav')
  with page.expect_download() as d:page.locator('#exportStart').click()
  return d.value.path().read_bytes()
 def preview():
  page.evaluate("document.querySelector('#outputDialog').showModal()")
  page.locator('#renderListen').click()
  page.wait_for_function("document.querySelector('#outputNote').textContent.startsWith('Ready.')")
  d=page.evaluate("""async () => {
   const a=document.querySelector('#previewAudio'),blob=await (await fetch(a.src)).arrayBuffer(),v=new DataView(blob),rate=v.getUint32(24,true);
   await new Promise((yes,no)=>{if(a.readyState>=1)return yes();a.addEventListener('loadedmetadata',yes,{once:true});a.addEventListener('error',()=>no(a.error.message),{once:true});});
   const c=new OfflineAudioContext(2,1,rate); const audio=await c.decodeAudioData(blob.slice(0)); let maxDiff=0,peak=0;
   for(let i=0;i<audio.length;i++)for(let j=0;j<2;j++){const s=v.getFloat32(44+4*(i*2+j),true);peak=Math.max(peak,Math.abs(s));maxDiff=Math.max(maxDiff,Math.abs(audio.getChannelData(j)[i]-s))}
   return {rate,bits:v.getUint16(34,true),format:v.getUint16(20,true),peak,maxDiff,channels:audio.numberOfChannels,duration:a.duration,note:document.querySelector('#outputNote').textContent,bytes:Array.from(new Uint8Array(blob))};
  }""")
  page.evaluate("document.querySelector('#previewAudio').play()")
  page.wait_for_function("document.querySelector('#previewAudio').currentTime > 0")
  page.evaluate("document.querySelector('#outputDialog').close()")
  return d
 for boost in [False,True]:
  if boost:
   g=page.locator('#tracks .track-fader-control:visible').first
   g.press('PageUp');g.press('PageUp');assert float(g.get_attribute('aria-valuenow'))>3,g.get_attribute('aria-valuenow')
  export=download();out=preview(); same=bytes(out.pop('bytes'))==export
  assert same,(len(export),out)
  assert (out['bits'],out['format'],out['maxDiff'],out['channels'])==(32,3,0,2),out
  assert (out['peak']>1)==boost and ('may clip' in out['note'])==boost,out
  print(json.dumps({'boost':boost,'byteIdenticalToExport':same,**out}),flush=True)
 b.close()

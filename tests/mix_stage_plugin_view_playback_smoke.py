"""Audio-thread continuity while using actual plugin chain, viewer/mixer and transitions."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*40):a.extend((round(7000*math.sin(i*2*math.pi*317/48000)),round(6300*math.sin(i*2*math.pi*443/48000))))
 w.writeframes(a.tobytes())
hook="""
window.qaPlayback={
 setup(){const t=tracks.find(x=>x.clips.length);initFx(t.fx[0],'graphicEq');initFx(t.fx[1],'low');t.fx[1].value=6820;initFx(t.fx[2],'dubcomp');initFx(t.fx[3],'widener');t.fx[3].params.width=178;active=t.id;syncRouting();draw();choose(t);},
 async start(){const code=`class Monitor extends AudioWorkletProcessor{process(inputs,outputs){const a=inputs[0],n=a[0]?.length||128;let sq=0;for(const ch of a)for(const v of ch)sq+=v*v;(this.rows??=[]).push([currentFrame,n,Math.sqrt(sq/Math.max(1,n*a.length))]);if(this.rows.length===16){this.port.postMessage(this.rows);this.rows=[];}for(const ch of outputs[0])ch.fill(0);return true}}registerProcessor('qa-playback-monitor',Monitor)`;const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));await audio.audioWorklet.addModule(url);URL.revokeObjectURL(url);const node=new AudioWorkletNode(audio,'qa-playback-monitor');master.connect(node);node.connect(audio.destination);window.qaPlayback.rows=[];node.port.onmessage=e=>window.qaPlayback.rows.push(...e.data);window.qaPlayback.node=node;},
 results(){const rows=this.rows.slice(2);return {running,blocks:rows.length,silent:rows.filter(r=>r[2]<.000001).length,gaps:rows.slice(1).filter((r,i)=>r[0]!==rows[i][0]+rows[i][1]).length,minRms:Math.min(...rows.map(r=>r[2])),position:audiblePosition()};}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 q=b.new_page(viewport={'width':1024,'height':768},has_touch=True);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
 q.goto(url);q.locator('#import').set_input_files({'name':'test-playback-stereo.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
 q.evaluate('qaPlayback.setup()');q.locator('#play').click();q.wait_for_timeout(450);q.evaluate('qaPlayback.start()')
 q.locator('#dubViewBtn').click()
 for mode in ['channel-strip','mixer-console','listen','depth-surface','scope','loudness','channel-strip']:
  q.locator('#dubDockView').select_option(mode);q.wait_for_timeout(420)
  if mode=='channel-strip':
   slider=q.locator('#viewerStripEffects .fx-graphic-slider').nth(3)
   slider.evaluate("e=>{e.value=2;e.dispatchEvent(new Event('input',{bubbles:true}))}")
  print(mode,q.evaluate('qaPlayback.results()'),flush=True)
 q.locator('#dubViewClose').click();q.wait_for_timeout(500)
 stats=q.evaluate('qaPlayback.results()');print('FINAL',stats,'errors',errors,flush=True)
 assert stats['running'] and stats['blocks']>500 and not stats['silent'] and not errors,stats
 # Host scheduling gaps are reported, not silently equated with no audible glitch.
 b.close()

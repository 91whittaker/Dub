"""The same measured waveform is recolored against current threshold; GR uses measured samples."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO();rate=48000
with wave.open(f,'wb') as w:
 w.setparams((2,2,rate,0,'NONE',''));a=array.array('h')
 for i in range(rate*16):
  n=round(19000*math.sin(i*2*math.pi*317/rate));a.extend((n,n))
 w.writeframes(a.tobytes())
host="""
window.qaComp=()=>{const t=tracks.find(t=>t.clips.length);initFx(t.fx[0],'dubcomp');Object.assign(t.fx[0].params,{threshold:-24,ratio:4,attack:10,release:100,makeup:0});t.fx[0].value=-24;active=t.id;syncRouting();draw();choose(t);};
"""
hook="""
window.qaCompShade=()=>{
 const v=[...scopes].find(v=>v.wave.isConnected&&v.wave.clientWidth),now=performance.now(),original=v.q.threshold;
 if(!v)return null;
 const raw=JSON.stringify(v.state.wave);
 const snap=t=>{v.q.threshold=t;paintCompressorWave(v,now);const canvas=v.wave,bytes=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let gray=0,orange=0;
 for(let i=0;i<bytes.length;i+=4){if(bytes[i+3]>150&&Math.max(bytes[i],bytes[i+1],bytes[i+2])-Math.min(bytes[i],bytes[i+1],bytes[i+2])<38)gray++;if(bytes[i]>180&&bytes[i+1]>80&&bytes[i+1]<180&&bytes[i+2]<80&&bytes[i+3]>150)orange++;}
 return {hits:+canvas.dataset.hits,bins:+canvas.dataset.bins,peak:canvas.dataset.peak,shade:canvas.dataset.thresholdShade,gray,orange,guide:canvas.dataset.upperGuide};};
 const narrow=snap(-32),wide=snap(0),again=snap(-32);v.q.threshold=original;paintCompressorWave(v,now);
 return {narrow,wide,again,unchanged:raw===JSON.stringify(v.state.wave),mean:measuredAverageReduction([[0,2],[.1,2],[.2,4],[.3,4]]),actual:measuredAverageReduction(v.state.reductionHistory)};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1200,'height':850});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+host))
 q.route('**/fx-rack-muse.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'fx-rack-muse.js').text()+hook))
 q.goto(url);q.locator('#import').set_input_files({'name':'test-compressor-steady.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
 q.evaluate('qaComp()');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip');cv=q.locator('#viewerStripEffects .fx-input-wave');expect(cv).to_be_visible()
 q.locator('#play').evaluate('(e)=>e.click()')
 avg=q.locator('#viewerStripEffects .fx-gr-average')
 q.wait_for_function("Number(document.querySelector('#viewerStripEffects .fx-gr-average')?.dataset.averageGrDb)>1",timeout=12000)
 for theme in ['pearl','glass']:
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',theme);q.wait_for_timeout(850)
  z=q.evaluate('qaCompShade()');print(theme,z,'visible average',avg.inner_text(),flush=True)
  assert z['narrow']['hits']>0 and z['wide']['hits']==0 and z['narrow']==z['again'] and z['unchanged'],z
  assert z['narrow']['bins']==z['wide']['bins'] and z['narrow']['peak']==z['wide']['peak'] and z['narrow']['shade'] in ('#77838d','#8b9aa6')
  assert z['narrow']['orange']==0 and z['wide']['orange']==0 and z['narrow']['gray']>z['wide']['gray'],z
  assert abs(z['mean']-3)<1e-9 and z['actual']>1,z
 assert not errors,errors
 b.close()

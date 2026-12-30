"""Theme-accurate saved/tiled/recording/fallback ink through hosted entry."""
import os,sys,math,array,io,wave
from playwright.sync_api import sync_playwright,expect
buf=io.BytesIO()
with wave.open(buf,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(16000*math.sin(2*math.pi*500*i/48000)) for i in range(48000*6))).tobytes())
hooks="""
window.qaWaveInk={
 darkClip(){tracks[0].color='#101030';draw();},
 detail(){const a=waveItems[0];paintAudioWave(a,600,1024,true);const r=a.el.getBoundingClientRect();paintWaveDetail(a,r,r.left,r.left+300,600,1024);},
 fallback(){const a=waveItems[0];a.cv.dataset.tile='';a.cv.getContext=()=>null;paintAudioWave(a,px(),1024,true);},
 capture(){const row=$('tracks').querySelector('.lane[data-track]');const el=E('div','capture-region'),c=E('canvas','capture-wave');el.style.width='200px';el.append(c);row.append(el);const peaks=newCapturePeaks();peaks.append(Float32Array.from({length:48000},(_,i)=>.7*Math.sin(i*.3)));paintCaptureWave(c,peaks,48000,200,0,200);},
 info(){return [...document.querySelectorAll('#tracks .clipwave:not([hidden]),#tracks .capture-wave')].map(el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el);if(el.tagName.toLowerCase()==='svg')return {type:'svg',stroke:el.firstChild?.getAttribute('stroke'),filter:cs.filter};const data=el.getContext('2d')?.getImageData(0,0,el.width,el.height).data;if(!data)return {type:'none'};let black=0,white=0,other=0;for(let i=0;i<data.length;i+=4){if(data[i+3]!==255)continue;if(data[i]===0&&data[i+1]===0&&data[i+2]===0)black++;else if(data[i]===255&&data[i+1]===255&&data[i+2]===255)white++;else other++;}return {type:el.className,black,white,other,pixels:el.width*el.height,filter:cs.filter,fill:getComputedStyle(el.closest('.clip')??el.parentElement).backgroundColor};});}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w,h in [(1200,850),(390,844)]:
  q=b.new_page(viewport={'width':w,'height':h})
  def route(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text()+hooks)
  q.route('**/studio-muse-ready.js?*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'wave-ink.wav','mimeType':'audio/wav','buffer':buf.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
  q.wait_for_function("qaWaveInk.info().some(x=>x.black>0)",timeout=12000);initial=q.evaluate('qaWaveInk.info()');print(w,'initial',initial,flush=True)
  assert initial[0]['filter']=='brightness(0)' and initial[0]['black']>0 and initial[0]['other']==0
  q.evaluate('qaWaveInk.darkClip()')
  q.locator('#finish').evaluate('(e)=>{e.value="pearl";e.dispatchEvent(new Event("change"))}')
  q.wait_for_function("qaWaveInk.info().some(x=>x.white>0)",timeout=10000)
  light=q.evaluate('qaWaveInk.info()');assert light[0]['filter']=='none' and light[0]['white']>0,light
  q.locator('#finish').evaluate('(e)=>{e.value="glass";e.dispatchEvent(new Event("change"))}')
  q.wait_for_function("qaWaveInk.info().some(x=>x.black>0)",timeout=10000)
  q.evaluate('qaWaveInk.detail()');detail=q.evaluate('qaWaveInk.info()');print(w,'detail',detail,flush=True);assert any(x['type'].endswith('clipwave-detail') and x['black']>0 and x['filter']=='brightness(0)' for x in detail),detail
  q.evaluate('qaWaveInk.fallback()');fallback=q.evaluate('qaWaveInk.info()');assert any(x['type']=='svg' and x['stroke']=='#000000' and x['filter']=='brightness(0)' for x in fallback),fallback
  q.evaluate('qaWaveInk.capture()');capture=q.evaluate('qaWaveInk.info()');assert any(x['type']=='capture-wave' and x['black']>0 and x['other']==0 for x in capture),capture
  print(w,'white exact',light,'fallback and capture',capture,flush=True)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface');frame=q.frame_locator('#dubMixView')
  expect(frame.locator('#dubFrontCyanToggle')).to_be_visible()
  coords=frame.locator('#dubFrontCyanToggle').evaluate("""el=>{const d=el.ownerDocument;return Object.fromEntries(['dubFrontCyanToggle','dubSurfaceActions','dubSurfaceTop','dubViewerCanvas','dubSurfaceSplit','dubSurfaceFlip','dubPeakGuide'].map(id=>{const e=d.getElementById(id),r=e.getBoundingClientRect();return [id,{parent:e.parentElement.id,rect:[r.x,r.y,r.width,r.height],size:getComputedStyle(e).fontSize}]}))}""")
  print(w,'official hosted toolbar',coords,flush=True)
  assert coords['dubFrontCyanToggle']['parent']==coords['dubSurfaceSplit']['parent']==coords['dubSurfaceFlip']['parent']=='dubSurfaceActions',coords
  assert coords['dubFrontCyanToggle']['size']==coords['dubSurfaceSplit']['size']
  assert 'live front only' not in frame.locator('#audioViewer').inner_text().lower()
  q.screenshot(path=f'/tmp/dub-current-hosted-cyan-{w}.png');q.close()
 b.close()

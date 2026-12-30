"""Browser actual PCM analyser: finite quiet bass/treble plus strong midrange."""
import sys,os,io,math,wave,array
from playwright.sync_api import sync_playwright,expect
hook="""
window.qaHDCurrent=()=>{
 const f=history.filter(q=>q.nativeFlat).at(-1);if(!f)return null;
 const bins=f.nativeFlat,out=[];
 for(const [lo,hi] of [[45,75],[990,1010],[14980,15020]]){
  let db=-Infinity,hz=null;
  for(let i=0;i<bins.length;i+=2)if(bins[i]>=lo&&bins[i]<=hi&&bins[i+1]>db){hz=bins[i];db=bins[i+1];}
  out.push({hz,db:db+fftBinOffset});
 }
 return {out,rawCount:bins.length/2,rendered:!!nativeFlatDraw};
};
"""
rate=48000;wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,4,rate,0,'NONE',''));w.writeframes(array.array('i',(round(2147483647*(.05*math.sin(2*math.pi*996.09375*i/rate)+.0001*math.sin(2*math.pi*15000*i/rate)+.00003*math.sin(2*math.pi*58.59375*i/rate))) for i in range(rate*8))).tobytes())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':1200,'height':850})
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1])
 q.locator('#import').set_input_files({'name':'synthetic HD spectrum.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
 expect(q.locator('#tracks .clip')).to_have_count(1)
 q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('2d')
 expect(q.frame_locator('#dubMixView').locator('#dub2DColorKey')).to_be_visible()
 f=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 q.locator('#finish').evaluate('(e)=>{e.value="pearl";e.dispatchEvent(new Event("change"));}')
 q.locator('#dubDockColor').select_option('blue')
 q.locator('#play').evaluate('e=>e.click()')
 f.wait_for_function('qaHDCurrent()?.rendered&&qaHDCurrent().out[0].db>-100&&qaHDCurrent().out[1].db>-35&&qaHDCurrent().out[2].db>-90',timeout=12000)
 q.wait_for_timeout(450)
 stats=f.evaluate('qaHDCurrent()');print(stats,flush=True)
 assert -95<stats['out'][0]['db']<-85 and -31<stats['out'][1]['db']<-22 and -85<stats['out'][2]['db']<-75,stats
 q.screenshot(path='/tmp/dub-hd-floor-actual-playback.png')
 b.close()

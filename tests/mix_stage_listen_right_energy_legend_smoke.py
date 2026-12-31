"""Right-side energy rulers in mono/stereo, calibrated to measured palette and visible on touch layouts."""
import os,sys,math,wave,io,array
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));w.writeframes(array.array('h',(x for i in range(48000*45) for x in (round(13000*math.sin(2*math.pi*95*i/48000)),round(7000*math.sin(2*math.pi*997*i/48000))))).tobytes())
hook="""window.qaLegend=()=>{listenSpectrum(history.at(-1));const cv=listenUI.spectrum,g=cv.getContext('2d'),w=cv.clientWidth,h=cv.clientHeight,d=Math.min(2,devicePixelRatio||1),n=listenUI.channel.value==='stereo'?2:1;return {rulers:Array.from({length:n},(_,side)=>{const base=(side+1)*h/n-9,A=h/n-22;return [.1,.4,.8].map(v=>{const px=Math.round((w-38+7)*d),py=Math.round((base-A*v)*d),actual=Array.from(g.getImageData(px,py,1,1).data),expected=listenInk(v).match(/\\d+/g).map(Number);return {actual,expected};});}),width:w,height:h};};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-webgl'])
 for (ww,hh),theme in [((1200,850),'pearl'),((1024,720),'glass'),((844,390),'pearl'),((390,844),'glass')]:
  q=b.new_page(viewport={'width':ww,'height':hh},has_touch=ww<1100);err=[];q.on('pageerror',lambda e:err.append(str(e)))
  def route(r):
   res=r.fetch();r.fulfill(response=res,body=res.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  q.locator('#import').set_input_files({'name':'energy-legend-test.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
  q.locator('#play').click();q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen');fr=q.frame_locator('#dubMixView');fr.locator('#dlSpectrum').wait_for(state='visible');frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);outer=q.locator('#dubDockListenColor');expect(outer).to_be_visible();r=outer.bounding_box();assert r['x']+r['width']<=ww+1,r
  for mode in ['sum','stereo']:
   fr.locator('#dlChannel').select_option(mode)
   for palette in ['warm','blue','heat','rainbow']:
    outer.select_option(palette);record=frame.evaluate('qaLegend()');assert len(record['rulers'])==(1 if mode=='sum' else 2),record
    for rail in record['rulers']:
     for sample in rail:assert sample['actual'][3]==255 and max(abs(a-b) for a,b in zip(sample['actual'][:3],sample['expected']))<27,(ww,theme,mode,palette,record)
     assert len({tuple(x['actual']) for x in rail})==3,record
    print(theme,ww,mode,palette,'visible',record['height'],flush=True)
   if mode=='stereo':q.screenshot(path=f'/tmp/dub-right-rulers-{theme}-{ww}.png')
  assert not err,err;q.close()
 b.close()

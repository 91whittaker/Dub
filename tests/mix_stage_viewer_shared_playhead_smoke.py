"""Opening and switching paused viewers follows the same session position before any playback."""
import io,wave,math,array,os,sys
from playwright.sync_api import sync_playwright,expect
from viewer_family_test_helpers import select_view
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO();rate=48000
with wave.open(f,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*(300 if i<rate*5 else 997 if i<rate*10 else 2000)*i/rate)) for i in range(rate*15))).tobytes())
hosthook='''window.qaSeek=t=>loc(t,true);window.qaShared=()=>({position:position(),running,audio:!!audio,clock:viewerSessionClock().seconds,header:Number($('dubViewerPosition').dataset.seconds)});'''
viewhook='''window.qaSharedFrame=()=>({t:viewerTime(),front:splitFront?.t??history.at(-1)?.t??null,rows:splitActive()?splitRows.length:history.length,scopeRows:scopeRows.length,scopeFront:scopeRows.at(-1)?.t??null,listenRows:history.filter(f=>f.listenRaw?.length).length,peaks:splitFront?.rows[Number(splitReversed)]?.peaks?.[0]?.[0]??history.at(-1)?.peaks?.[0]??null});'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for viewport in [{'width':1200,'height':850},{'width':1024,'height':768}]:
  q=b.new_page(viewport=viewport,has_touch=viewport['width']<1100);err=[];q.on('pageerror',lambda e:err.append(str(e)));src=q.request.get(url+'studio-muse-ready.js').text()+'\n'+hosthook;q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'));q.route('**/dub-runtime/**',lambda r:r.abort());
  def route(r):
   a=r.fetch();r.fulfill(response=a,body=a.text().replace('  const stageControlObservers=new Set();',viewhook+'\n  const stageControlObservers=new Set();'))
  q.route('**/dub-viewer/embed.html*',route);q.goto(url);q.locator('#import').set_input_files({'name':'seek-position-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000);q.evaluate('qaSeek(8)');assert not q.evaluate('qaShared().running');q.locator('#dubViewBtn').click();select_view(q,'depth-surface');fr=q.frame_locator('#dubMixView');expect(fr.locator('#dubViewerCanvas')).to_be_visible();frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);frame.wait_for_function('qaSharedFrame().rows>=85&&Math.abs(qaSharedFrame().front-8)<.01',timeout=20000);print(viewport,'paused first Surface',q.evaluate('qaShared()'),frame.evaluate('qaSharedFrame()'),flush=True)
  for mode in ['2d','depth-waterfall','scope','listen','loudness','mixer-console','channel-strip','orbit']:
   select_view(q,mode);q.wait_for_function('Math.abs(qaShared().header-8)<.01');assert q.evaluate('qaShared().position')==8
   if mode not in ['mixer-console','channel-strip','orbit']:
    frame.wait_for_function('Math.abs(qaSharedFrame().t-8)<.01');
    if mode=='loudness':expect(fr.locator('#dubLoudnessView')).to_have_attribute('data-playhead-time','8',timeout=30000)
    if mode=='scope':frame.wait_for_function('qaSharedFrame().scopeRows>=80&&Math.abs(qaSharedFrame().scopeFront-8)<.01',timeout=15000)
    if mode=='listen':frame.wait_for_function('qaSharedFrame().listenRows>=85&&Math.abs(qaSharedFrame().front-8)<.01',timeout=15000)
   print(viewport,mode,'paused clock',q.evaluate('qaShared()'),flush=True)
  q.locator('#dubViewClose').click();q.evaluate('qaSeek(3)');q.locator('#dubViewBtn').click();select_view(q,'depth-surface');frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);frame.wait_for_function('qaSharedFrame().rows>=44&&Math.abs(qaSharedFrame().front-3)<.01',timeout=22000);q.wait_for_function('qaShared().header===3')
  q.locator('#dubViewDock').focus();q.keyboard.press('Space');expect(q.locator('#play')).to_have_attribute('data-running','true');q.wait_for_function('qaShared().header>3.2');q.keyboard.press('Space');expect(q.locator('#play')).not_to_have_attribute('data-running','true');assert not err,err;q.close()
 b.close()

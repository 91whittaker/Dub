"""Rapid hosted scrubs, measured front and full history, no stale bitmap."""
import io,math,os,sys,time,wave,array
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
baseline='baseline' in sys.argv
rate=48000;wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(8500*math.sin(2*math.pi*(300 if i<rate*6 else 997 if i<rate*12 else 2000 if i<rate*18 else 5000)*i/rate)) for i in range(rate*26))).tobytes())
hosthook="""
window.qaScrubLoc=t=>loc(t,true);
window.qaScrubTap=()=>({running,offset,position:audiblePosition(),arrow:arrowScrub?.position??null,epoch:viewerEpoch});
window.qaScrubPause=()=>transportPause();
"""
hook="""
window.qaScrubView=()=>({t:viewerTime(),front:splitFront?.t??history.at(-1)?.t??null,rows:splitActive()?splitRows.length:history.length,first:splitActive()?splitRows[0]?.t??null:history[0]?.t??null,peaks:splitFront?.rows[Number(splitReversed)]?.peaks?.map(p=>p[0])??[],busy:stagePreviewBusy,cached:stageRowCache.size,bitmapAt:surfaceHistoryPresentedAt,epoch:String(stageEpoch)});
window.qaBitmapViolations=[];let qaDraw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
 if(surfaceHistoryBitmap&&image===surfaceHistoryBitmap&&(stageState().scrubbing||!viewerRunning())){
   const front=splitFront?.t??history.at(-1)?.t;
   if(Number.isFinite(front)&&(surfaceHistoryPresentedAt>front+.001||front-surfaceHistoryPresentedAt>.069))qaBitmapViolations.push({front,bitmap:surfaceHistoryPresentedAt,t:viewerTime()});
 }return qaDraw.call(this,image,...args);
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for device in ['desktop','mobile']:
  context=b.new_context(viewport={'width':950,'height':720} if device=='desktop' else {'width':430,'height':820},is_mobile=device=='mobile',has_touch=device=='mobile',device_scale_factor=1)
  q=context.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',route)
  src=q.request.get(url+'studio-muse-ready.js').text()+hosthook
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'))
  q.goto(url);q.locator('#import').set_input_files({'name':'time-marked-synthetic.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface')
  iframe=q.frame_locator('#dubMixView');expect(iframe.locator('#dubViewerCanvas')).to_be_visible();f=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaScrubTap().running');f.wait_for_function('qaScrubView().rows>=6',timeout=10000)
  q.evaluate('qaScrubPause()')
  for name,t,hz in [('cold',8,997),('far',20,5000),('reverse',4,300),('visited',8,997)]:
   start=time.monotonic();q.evaluate('(t)=>qaScrubLoc(t)',t)
   f.wait_for_function('(t)=>Math.abs((qaScrubView().front??-100)-t)<.001',arg=t,timeout=12000)
   quick=f.evaluate('qaScrubView()');ms=round(1000*(time.monotonic()-start))
   assert abs(quick['peaks'][0]-hz)<15,(device,name,quick)
   f.wait_for_function('(t)=>Math.abs((qaScrubView().front??-100)-t)<.001&&qaScrubView().rows>=Math.floor(Math.min(t,6)*15)',arg=t,timeout=16000)
   full=f.evaluate('qaScrubView()');print(device,name,'first front ms',ms,'quick rows',quick['rows'],'full',full,flush=True)
  # Rapid seek commands through actual transport: visited and previously
  # unvisited positions, both directions. A superseded request can't land
  # on the final cursor with the wrong tone.
  start=time.monotonic();q.evaluate('()=>{for(const t of [7.9,8.1,5,15,15.2,18.3,9,20.2,4.2])qaScrubLoc(t)}')
  f.wait_for_function('Math.abs((qaScrubView().front??-100)-4.2)<.001&&qaScrubView().rows>=62',timeout=16000)
  final=f.evaluate('qaScrubView()');print(device,'burst final',final,'ms',round(1000*(time.monotonic()-start)),flush=True)
  assert abs(final['peaks'][0]-300)<15
  # Real hosted keyboard scrubs while paused, then while playing.
  if device=='desktop' and not baseline:
   q.locator('#dubViewDock').focus();q.keyboard.down('ArrowUp');q.wait_for_timeout(500)
   held=q.evaluate('qaScrubTap()');assert held['arrow'] is not None and held['arrow']>4.2,held
   q.keyboard.up('ArrowUp');q.wait_for_timeout(200);paused=q.evaluate('qaScrubTap()');assert not paused['running'] and paused['offset']>4.2,paused
   q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaScrubTap().running');q.locator('#dubViewDock').focus()
   q.keyboard.down('ArrowDown');q.wait_for_timeout(500);held=q.evaluate('qaScrubTap()');assert held['arrow'] is not None,held
   q.keyboard.up('ArrowDown');q.wait_for_timeout(200);assert q.evaluate('qaScrubTap().running')
   print('desktop actual held arrows paused/playing',paused,q.evaluate('qaScrubTap()'),flush=True)
  if not baseline:assert not f.evaluate('qaBitmapViolations'),f.evaluate('qaBitmapViolations')
  print(device,'bitmap deviations',f.evaluate('qaBitmapViolations'),'errors',errors,flush=True);assert not errors,errors
  context.close()
 b.close()

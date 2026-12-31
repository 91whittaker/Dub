"""Rapid hosted scrubs, measured front and full history, no stale bitmap."""
import io,math,os,sys,time,wave,array
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
baseline='baseline' in sys.argv
hosthook="""
window.qaLongFixture=()=>{const rate=48000,n=rate*100,buffer=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:rate});for(let ch=0;ch<2;ch++){const a=buffer.getChannelData(ch);for(let i=0;i<n;i++)a[i]=.13*Math.sin(2*Math.PI*(i<rate*70?317:1097)*i/rate+ch*.6);}const t=tracks[0];t.format='stereo';t.clips=[{name:'synthetic stereo',at:0,from:0,length:100,buffer}];initFx(t.fx[0],'trim');t.fx[0].on=true;t.fx[0].value=3;initFx(t.fx[1],'widener');t.fx[1].on=true;t.fx[1].params.width=180;draw();};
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
 for device in ['mobile']:
  context=b.new_context(viewport={'width':950,'height':720} if device=='desktop' else {'width':430,'height':820},is_mobile=device=='mobile',has_touch=device=='mobile',device_scale_factor=1)
  q=context.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   resp=r.fetch();r.fulfill(response=resp,body=resp.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',route)
  src=q.request.get(url+'studio-muse-ready.js').text()+hosthook
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'))
  q.goto(url);q.evaluate('qaLongFixture()');expect(q.locator('#tracks .clip')).to_have_count(1)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface')
  iframe=q.frame_locator('#dubMixView');expect(iframe.locator('#dubViewerCanvas')).to_be_visible();f=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaScrubTap().running');f.wait_for_function('qaScrubView().rows>=6',timeout=10000)
  q.evaluate('qaScrubPause()')
  q.evaluate('qaScrubLoc(82)')
  f.wait_for_function('Math.abs(qaScrubView().front-82)<.001&&qaScrubView().rows>=30',timeout=12000)
  for direction in ['ArrowUp','ArrowDown']:
   q.locator('#dubViewDock').focus()
   q.keyboard.down(direction)
   samples=[]
   for i in range(10):
    q.wait_for_timeout(130);v=f.evaluate('qaScrubView()');samples.append(v)
    print(direction,round(v['t'],2),v['front'],v['rows'],v['busy'],v['peaks'],flush=True)
   valid=[v for v in samples if v['front'] is not None and abs(v['front']-v['t'])<=.075]
   assert len(valid)>=9,(device,direction,[(v['t'],v['front']) for v in samples])
   q.keyboard.up(direction)
   q.wait_for_timeout(800)
   print('released',f.evaluate('qaScrubView()'),flush=True)
  if not baseline:assert not f.evaluate('qaBitmapViolations'),f.evaluate('qaBitmapViolations')
  print(device,'bitmap deviations',f.evaluate('qaBitmapViolations'),'errors',errors,flush=True);assert not errors,errors
  context.close()
 b.close()

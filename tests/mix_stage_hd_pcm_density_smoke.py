"""Actual audio-thread captured history fills gaps in HD and Listening when renderer stalls."""
import io,array,math,wave,os,sys
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*20))).tobytes())
hook="""window.qaScopeFit=()=>({scopeMode,scopeTraceOnly,depthScale,depthX,w:canvas.clientWidth,default:scopeDefaultPose()});window.qaPCMHistory=()=>({running:listenPCMRunning,rows:listenPCMRows.map(f=>f.t),measured:listenPCMRows.at(-1)?.listenRaw?.length??0,peak:listenPCMRows.at(-1)?(()=>{const r=listenPCMRows.at(-1).listenRaw;let best=-Infinity,hz=0;for(let i=0;i<r.length;i+=2)if(r[i+1]>best){best=r[i+1];hz=r[i];}return {best,hz};})():null,listen:history.filter(f=>f.listenRaw?.length).map(f=>f.t),epoch:String(stageEpoch),t:viewerTime()});"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-webgl']);q=b.new_page(viewport={'width':844,'height':610},has_touch=True);err=[];q.on('pageerror',lambda e:err.append(str(e)))
 def route(r):
  res=r.fetch();r.fulfill(response=res,body=res.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
 q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'continuous-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000);q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('2d');fr=q.frame_locator('#dubMixView');expect(fr.locator('#dub2DColorKey')).to_be_visible();frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u);q.locator('#play').evaluate('e=>e.click()');frame.wait_for_function('qaPCMHistory().rows.length>=12',timeout=15000);before=frame.evaluate('qaPCMHistory()');print('before stall',before,flush=True)
 frame.evaluate('()=>{const end=performance.now()+420;while(performance.now()<end){}}');q.wait_for_timeout(500);after=frame.evaluate('qaPCMHistory()');print('after 420ms UI stall',after,flush=True)
 gaps=lambda rows:[b-a for a,b in zip(rows,rows[1:])];assert max(gaps(after['rows']))<.028 and after['rows'][-1]-before['rows'][-1]>.4,after
 assert max(gaps(after['listen']))>.12,after
 assert abs(after['peak']['hz']-997)<6,after
 q.locator('#dubDockView').select_option('scope');frame.wait_for_function('!qaPCMHistory().running');scope=frame.evaluate('qaScopeFit()');print('scope initial fit',scope,flush=True);assert abs(scope['depthScale']-.86)<.001 and scope['depthX']>0,scope;q.locator('#dubDockView').select_option('listen');frame.wait_for_function('qaPCMHistory().running');q.wait_for_timeout(500);assert not err,err;q.locator('#dubDockView').select_option('channel-strip');assert not q.locator('#dubDockColorWrap').is_visible();q.close();b.close()

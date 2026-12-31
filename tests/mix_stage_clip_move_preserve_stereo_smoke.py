import os,sys,io,wave,statistics,numpy as np
from playwright.sync_api import sync_playwright,expect
rate=48000;t=np.arange(rate*18)/rate
l=.24*np.sin(2*np.pi*317*t);r=.22*np.sin(2*np.pi*443*t);wav=io.BytesIO()
with wave.open(wav,'wb') as w:w.setparams((2,2,rate,0,'NONE',''));w.writeframes(np.column_stack((l,r)).astype('float32').__mul__(32767).astype('<i2').tobytes())
host="""window.qaMoveScope={undo:()=>stepHistory(true),redo:()=>stepHistory(false),addMono:()=>newTrack('Intentional Mono','mono').id,select(i){choose(tracks[i]);},move(d){const t=tracks.find(t=>t.clips.length),c=t.clips[0];choose(t);setSelection([clipId(c)]);return nudgeSelectedClips(0,d);},info:()=>tracks.map(t=>({id:t.id,name:t.name,format:t.format,clips:t.clips.length,channels:t.clips[0]?.buffer.numberOfChannels??0,route:router?.node(t)?.input?.channelCountMode,routeCount:router?.node(t)?.input?.channelCount})),master:()=>{const l=new Float32Array(analyserL.fftSize),r=new Float32Array(analyserR.fftSize);analyserL.getFloatTimeDomainData(l);analyserR.getFloatTimeDomainData(r);let a=0,b=0,c=0;for(let i=0;i<l.length;i++){a+=l[i]*l[i];b+=r[i]*r[i];c+=l[i]*r[i];}return {rho:c/Math.sqrt(a*b),side:Math.sqrt((a+b-2*c)/l.length/4),mid:Math.sqrt((a+b+2*c)/l.length/4),running};}};"""
hook="""window.qaScopeRead=()=>{let a=0,b=0,c=0;const [l,r]=levelFrames;for(let i=0;i<l.length;i++){a+=l[i]*l[i];b+=r[i]*r[i];c+=l[i]*r[i];}return {rho:c/Math.sqrt(a*b),side:Math.sqrt((a+b-2*c)/l.length/4),mid:Math.sqrt((a+b+2*c)/l.length/4),display:listenUI.correlation.textContent};};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for label,base in [('before',sys.argv[1])]+([('after',sys.argv[2])] if len(sys.argv)>2 else []):
  base=base.rstrip('/')+'/'
  q=b.new_page(viewport={'width':1024,'height':740},has_touch=True);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(base+'studio-muse-ready.js').text()+host))
  def route(r):
   rr=r.fetch();r.fulfill(response=rr,body=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-viewer/embed.html*',route);q.goto(base)
  q.locator('#import').set_input_files({'name':'stereo-calibration.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen');expect(q.frame_locator('#dubMixView').locator('#dlPhase')).to_be_visible(timeout=20000)
  f=q.frame(url=lambda s:'/dub-viewer/embed.html' in s);q.locator('#play').evaluate('e=>e.click()')
  f.wait_for_function('qaScopeRead()?.side>.04',timeout=15000)
  print(label,'original',q.evaluate('qaMoveScope.info()'),q.evaluate('qaMoveScope.master()'),f.evaluate('qaScopeRead()'),flush=True)
  q.evaluate('qaMoveScope.select(1)');q.wait_for_timeout(250);s=f.evaluate('qaScopeRead()');print(label,'selection only',s,flush=True);assert s['side']>.04
  # User's actual P/semicolon path: same stereo file, same time, other track.
  assert q.evaluate('qaMoveScope.move(1)');q.wait_for_timeout(700)
  after=q.evaluate('qaMoveScope.info()')
  # Independent Web Audio analyser reads occasionally straddle a render
  # quantum. Compare the median of seven live windows, not one transient.
  ms=[];vs=[]
  for _ in range(7):
   ms.append(q.evaluate('qaMoveScope.master()'));vs.append(f.evaluate('qaScopeRead()'));q.wait_for_timeout(40)
  m={k:statistics.median(x[k] for x in ms) for k in ('rho','side','mid')}
  v={k:statistics.median(x[k] for x in vs) for k in ('rho','side','mid')}
  print(label,'moved',after,m,v,flush=True)
  assert after[1]['clips']==1 and after[1]['channels']==2
  if label=='before':assert m['side']<.01 and v['side']<.01
  else:
   assert m['side']>.04 and v['side']>.04 and abs(m['rho'])<.12 and abs(v['rho'])<.12
   q.evaluate('qaMoveScope.undo()');q.wait_for_timeout(700)
   a=q.evaluate('qaMoveScope.info()');m=q.evaluate('qaMoveScope.master()');assert a[0]['clips']==1 and a[1]['format']=='mono' and m['side']>.04,(a,m)
   q.evaluate('qaMoveScope.redo()');q.wait_for_timeout(700)
   a=q.evaluate('qaMoveScope.info()');m=q.evaluate('qaMoveScope.master()');assert a[1]['clips']==1 and a[1]['format']=='auto' and m['side']>.04,(a,m)
   q.evaluate('qaMoveScope.addMono()');q.evaluate('qaMoveScope.move(1)');q.wait_for_timeout(500)
   a=q.evaluate('qaMoveScope.info()');m=q.evaluate('qaMoveScope.master()');assert a[1]['clips']==1 and a[2]['format']=='mono' and a[2]['clips']==0 and m['side']>.04,(a,m)
   print('undo, redo, explicit mono rejection, stereo master preserved',a,m,flush=True)
   # Exercise the actual touch long-press and vertical drag onto stock lane.
   q.evaluate('qaMoveScope.undo()');q.wait_for_timeout(700);assert q.evaluate('qaMoveScope.info()')[0]['clips']==1
   q.locator('#dubViewClose').click();clip=q.locator('#track-1 .clip');target=q.locator('#track-2 .lane');expect(clip).to_be_visible()
   cb=clip.bounding_box();tb=target.bounding_box();x=cb['x']+min(100,cb['width']*.4);y=cb['y']+cb['height']*.5;dest_y=tb['y']+tb['height']*.5
   touch=q.context.new_cdp_session(q)
   touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]});q.wait_for_timeout(500)
   touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':(y+dest_y)*.5}]});q.wait_for_timeout(80)
   touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':dest_y}]});q.wait_for_timeout(80)
   touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});q.wait_for_timeout(700)
   a=q.evaluate('qaMoveScope.info()');m=q.evaluate('qaMoveScope.master()');assert a[1]['clips']==1 and a[1]['format']=='auto' and m['side']>.04,(a,m)
   print('actual touch vertical move preserved stereo',a,m,flush=True)
  assert not errors,errors;q.close()
 b.close()

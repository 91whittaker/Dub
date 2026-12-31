"""Actual hosted whole-song LOUDNESS measurement and 3D circular waterfall workflow."""
import io,wave,os,sys,numpy as np,math
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1];f=io.BytesIO();rate=48000;t=np.arange(rate*12)/rate
amp=np.where(t<3,.125,np.where(t<5,0,np.where(t<9,.5,.0625)))
a=(amp*np.sin(2*np.pi*997*t)*32767).astype('<i2')
with wave.open(f,'wb') as w:w.setparams((1,2,rate,0,'NONE',''));w.writeframes(a.tobytes())
hook="""window.qaLoudnessTransport=()=>({t:position(),running});window.qaLoudnessHistory=viewerLoudnessHistory;"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for theme,width,height in [('pearl',1200,850),('glass',1200,850),('pearl',390,844),('glass',844,390)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<1000);errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
  src=q.request.get(base+'studio-muse-ready.js').text()+'\n'+hook;q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'))
  q.goto(base);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  q.locator('#import').set_input_files({'name':'calibrated-quiet-silence-hot.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000);expect(q.locator('#tracks .clip')).to_have_count(1)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('loudness');fr=q.frame_locator('#dubMixView');panel=fr.locator('#dubLoudnessView');expect(panel).to_be_visible(timeout=20000);expect(panel).to_have_attribute('data-analysis','ready',timeout=60000)
  frame=q.frame(url=lambda u:'/dub-viewer/embed.html' in u)
  q.locator('#dubDockColor').select_option('rainbow')
  counts=panel.evaluate('e=>({...e.dataset})');print(theme,width,height,'landscape',counts,flush=True)
  real=q.evaluate("""async()=>{const d=await qaLoudnessHistory();return {status:d.status,integrated:d.integrated,rows:d.rows.length,m:d.rows.find(x=>x.t===1.5),hot:d.rows.find(x=>x.t===7.5),silent:d.rows.find(x=>x.t===4.5)}}""");print('actual measured',real,flush=True)
  assert real['status']=='ready' and real['rows']>=119 and real['integrated'] is not None,real
  assert abs((real['hot']['m']-real['m']['m'])-12.0412)<.12,real
  assert int(counts['measuredRows'])>0 and int(counts['unknownRows'])>0,counts
  def seek(t):
   fr.locator('#dubLoudnessSeek').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"))}',t)
   q.wait_for_function('(t)=>Math.abs(qaLoudnessTransport().t-t)<.11',arg=t)
   expect(fr.locator('#dubLoudnessTime')).to_have_text(f'0:{int(t):02}.{int(t*10)%10}')
   return fr.locator('#dubLoudnessM').inner_text()
  low=seek(1.5);hot=seek(7.5);print('UI quiet/hot',low,hot,flush=True)
  assert abs(float(hot.replace('−','-'))-float(low.replace('−','-'))-12.0412)<.2
  d=panel.evaluate('e=>({...e.dataset})');assert abs(float(d['playheadValue'])-real['hot']['m'])<.01,d
  for palette in ['blue','heat','rainbow']:
   q.locator('#dubDockColor').select_option(palette)
   parity=frame.evaluate('''(a)=>{const rail=document.querySelector('#dubLoudnessMBar'),D=globalThis.DubListeningHD;const level=Math.max(0,Math.min(1,(a.db-D.DB_FLOOR)/-D.DB_FLOOR));return {got:rail.style.getPropertyValue('--meter-ink'),expected:'rgb('+D.color(a.palette,level).join(',')+')',height:rail.style.getPropertyValue('--level')}}''',{'palette':palette,'db':real['hot']['m']})
   assert parity['got']==parity['expected'],parity
  q.locator('#dubDockColor').select_option('rainbow')
  q.screenshot(path=f'/tmp/dub-loudness-circular-{theme}-{width}.png')
  d0=panel.evaluate('e=>({...e.dataset})');cur=fr.locator('#dubLoudnessCursor');r=cur.bounding_box();x=r['x']+r['width']*.5;y=r['y']+r['height']*.5
  q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+min(50,r['width']*.15),y+15,steps=4);q.mouse.up();q.wait_for_function("document.querySelector('#dubMixView').contentDocument.querySelector('#dubLoudnessView').dataset.yaw!=="+repr(d0['yaw']))
  assert abs(q.evaluate('qaLoudnessTransport().t')-7.5)<.11
  fr.locator('#dubLoudnessZoomIn').click();q.wait_for_function("Number(document.querySelector('#dubMixView').contentDocument.querySelector('#dubLoudnessView').dataset.windowEnd)-Number(document.querySelector('#dubMixView').contentDocument.querySelector('#dubLoudnessView').dataset.windowStart)<7")
  d1=panel.evaluate('e=>({...e.dataset})');assert int(d1['measuredRows'])<int(d0['measuredRows']),d1
  assert float(d1['timeLength'])>float(d0['timeLength']),d1
  if width<1000:
   cd=q.context.new_cdp_session(q);delta=min(25,r['width']*.12);a=[{'x':x-delta,'y':y,'id':1},{'x':x+delta,'y':y,'id':2}];bb=[{'x':x-delta*1.7,'y':y,'id':1},{'x':x+delta*1.7,'y':y,'id':2}];cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':a});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':bb});cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});q.wait_for_timeout(150);d2=panel.evaluate('e=>({...e.dataset})');assert float(d2['windowEnd'])-float(d2['windowStart'])<float(d1['windowEnd'])-float(d1['windowStart']),d2
  if width==1200:
   fr.locator('#dubLoudnessZoomIn').click();fr.locator('#dubLoudnessZoomIn').click();q.wait_for_timeout(120)
   follow=fr.locator('#dubLoudnessFollow');expect(follow).to_have_attribute('aria-pressed','true');follow.click();fixed=panel.get_attribute('data-window-start');end=float(panel.get_attribute('data-window-end'))
   q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('(end)=>qaLoudnessTransport().t>end+.04',arg=end,timeout=6000);expect(panel).to_have_attribute('data-playhead-visible','false',timeout=3000);assert panel.get_attribute('data-window-start')==fixed
   follow.click();expect(panel).to_have_attribute('data-playhead-visible','true',timeout=3000);assert panel.get_attribute('data-window-start')!=fixed
   q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('!qaLoudnessTransport().running');seek(7.5);print('Inspect pinned; Follow recovered moving playhead',flush=True)
  fr.locator('#dubLoudnessFull').click();q.wait_for_function("document.querySelector('#dubMixView').contentDocument.querySelector('#dubLoudnessView').dataset.windowStart==='0'");expect(fr.locator('#dubLoudnessM')).to_have_text(hot)
  assert counts['shape']=='circular-3d',counts;fr.locator('#dubLoudnessWindow').select_option('s');counts=panel.evaluate('e=>({...e.dataset})');assert int(counts['unknownRows'])>=29,counts
  q.screenshot(path=f'/tmp/dub-loudness-actual-{theme}-{width}-shortterm.png')
  fr.locator('#dubLoudnessPeakSeek').click()
  dims=panel.evaluate("e=>({w:e.clientWidth,h:e.clientHeight,scroll:e.scrollHeight,plot:e.querySelector('.dloud-plot').getBoundingClientRect().height,inner:e.querySelector('.dloud-readouts').scrollHeight})");assert dims['plot']>65,dims
  print(theme,width,'peak seek',q.evaluate('qaLoudnessTransport()'),dims,flush=True)
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaLoudnessTransport().running');q.wait_for_timeout(500);expect(panel).to_have_attribute('data-analysis','ready');assert float(panel.get_attribute('data-playhead-time'))>8.8;assert panel.get_attribute('data-playhead-pigment')
  q.locator('#dubDockView').select_option('depth-surface');expect(panel).to_be_hidden();expect(fr.locator('#dubViewerCanvas')).to_be_visible()
  assert not errs,errs
  q.close()
 b.close()

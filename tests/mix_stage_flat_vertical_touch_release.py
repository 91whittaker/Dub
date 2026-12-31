"""Actual hosted vertical flat Surface gesture, measured preview latency and final history."""
import io,math,os,sys,statistics,time,wave,array
from playwright.sync_api import sync_playwright,expect
rate=48000;wav=io.BytesIO();dur=35
with wave.open(wav,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(8500*math.sin(2*math.pi*(300 if i<rate*10 else 997 if i<rate*16 else 2000 if i<rate*22 else 5000)*i/rate)) for i in range(rate*dur))).tobytes())
hosthook="""
window.qaFlatLoc=t=>loc(t,true);window.qaFlatPause=()=>transportPause();window.qaFlatHost=()=>({t:viewerSessionClock().seconds,running,position:position(),scrub:viewerHistoryScrub});
"""
hook="""
window.qaFlatStats={};window.qaFlatEvents=[];window.qaFlatRecording=false;
const qaWrap=(fn,name)=>function(...args){const at=performance.now();try{return fn.apply(this,args);}finally{(qaFlatStats[name]??=[]).push(performance.now()-at);}};
paint=qaWrap(paint,'paint');displayCachedStageRows=qaWrap(displayCachedStageRows,'display');scrubMeasuredRow=qaWrap(scrubMeasuredRow,'rowBuild');setStageHistory=qaWrap(setStageHistory,'setHistory');
window.qaFlat=()=>({t:viewerTime(),front:history.at(-1)?.t??null,rows:history.length,first:history[0]?.t??null,mode:useColorSurface,busy:stagePreviewBusy,cache:stageRowCache.size,flatAxis:flatSwipe?.axis??null,stats:Object.fromEntries(Object.entries(qaFlatStats).map(([name,v])=>[name,{n:v.length,avg:v.reduce((a,b)=>a+b,0)/v.length,p95:v.slice().sort((a,b)=>a-b)[Math.floor(v.length*.95)]}]))});
window.qaFlatBegin=()=>{qaFlatStats={};qaFlatEvents=[];qaFlatRecording=true;};
canvas.addEventListener('pointermove',()=>{if(qaFlatRecording){const q=qaFlat();qaFlatEvents.push({event:performance.now(),t:q.t,front:q.front,rows:q.rows,busy:q.busy});}});
window.qaFlatToggle=()=>toggleSurfaceShape();
window.qaFlatBurst=()=>{if(!flatSwipe)throw Error('No active pointer');const a=flatSwipe,at=performance.now();for(let i=1;i<=20;i++)canvas.dispatchEvent(new PointerEvent('pointermove',{pointerId:a.id,isPrimary:true,button:0,clientX:a.x,clientY:a.y-canvas.clientHeight*.18*i/20,cancelable:true,bubbles:true}));return {ms:performance.now()-at,...qaFlat()};};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for label,base in [('baseline',sys.argv[1]),('candidate',sys.argv[2])] if len(sys.argv)>2 else [('baseline',sys.argv[1])]:
  for device in ['tablet']:
   context=b.new_context(viewport={'width':1200,'height':850} if device=='desktop' else {'width':844,'height':610},has_touch=device=='tablet',device_scale_factor=1);q=context.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   def route(r):
    rr=r.fetch();body=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1)
    # Time incoming PCM worker response independent of the end-of-job UI paint.
    body=body.replace('if(e.data.partial)ingest(e.data.frames);else resolve(e.data);','if(e.data.partial){if(window.qaFlatRecording)(qaFlatStats.partial??=[]).push(performance.now());ingest(e.data.frames);}else resolve(e.data);',1)
    r.fulfill(response=rr,body=body)
   q.route('**/dub-viewer/embed.html*',route);src=q.request.get(base+'studio-muse-ready.js').text()+'\n'+hosthook;q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'));q.route('**/dub-runtime/**',lambda r:r.abort())
   q.goto(base);q.locator('#import').set_input_files({'name':'synthetic-markers.wav','mimeType':'audio/wav','buffer':wav.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=30000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=25000)
   q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('depth-surface');fr=q.frame_locator('#dubMixView');expect(fr.locator('#dubViewerCanvas')).to_be_visible(timeout=15000);f=q.frame(url=lambda u:'/dub-viewer/embed.html' in u)
   q.locator('#play').evaluate('e=>e.click()');q.wait_for_function('qaFlatHost().running');f.wait_for_function('qaFlat().rows>=4 || qaFlat().t>.5',timeout=15000)
   q.evaluate('qaFlatPause()');f.evaluate('qaFlatToggle()');f.wait_for_function('qaFlat().mode')
   q.evaluate('qaFlatLoc(17)');f.wait_for_function('Math.abs(qaFlat().front-17)<.002&&qaFlat().rows>=85&&!qaFlat().busy',timeout=20000)
   r=fr.locator('#dubViewerCanvas').bounding_box();x=r['x']+r['width']*.58;y=r['y']+r['height']*.5;dy=r['height']*.24;f.evaluate('qaFlatBegin()')
   samples=[];cd=q.context.new_cdp_session(q);cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
   # actual held vertical gesture, forward/backward on same pointer.
   for a in [i/10 for i in range(1,11)]+[1-i/10*2 for i in range(1,11)]+[-1+i/10 for i in range(1,6)]:
    cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-a*dy,'id':1}]});q.wait_for_timeout(40);s=f.evaluate('qaFlat()');samples.append((s['t'],s['front'],s['rows'],s['busy']))
   burst=f.evaluate('qaFlatBurst()');print(label,device,'20-event burst',burst,flush=True)
   releaseStart=time.monotonic();last=f.evaluate('qaFlat()');cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});f.wait_for_function('!qaFlat().busy && qaFlat().rows>=85 && Math.abs(qaFlat().t-qaFlat().front)<.002',timeout=20000)
   release=(time.monotonic()-releaseStart)*1000;end=f.evaluate('qaFlat()');events=f.evaluate('qaFlatEvents');valid=sum(front is not None and 0<=t-front+.001<=.069 for t,front,rows,busy in samples);full=sum(rows>=85 for t,front,rows,busy in samples);print(label,device,'valid',valid,'of',len(samples),'full',full,'releaseMs',round(release,1),'samples',samples,'stats',end['stats'],'final',end['t'],end['front'],end['rows'],flush=True)
   assert end['mode'] and abs(end['t']-end['front'])<.002 and end['rows']>=85 and not errors,(end,errors)
   context.close()
 b.close()

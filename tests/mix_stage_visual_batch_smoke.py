"""Actual Mix Stage entry: source clip color across edit/save and hosted glass/scrub."""
import array, io, math, os, sys, wave
from playwright.sync_api import sync_playwright, expect
url=sys.argv[1].rstrip('/')+'/'
def wav(sec=5):
 o=io.BytesIO()
 with wave.open(o,'wb') as w:
  w.setparams((1,2,48000,0,'NONE',''))
  w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*(140 if i<48000*2 else 930)*i/48000)) for i in range(sec*48000))).tobytes())
 return o.getvalue()
host="""
window.qaVisual={
 seek(t){loc(t);},
 status(){return {running,viewerLinked,audio:audio?.state,master:!!master,offset,epoch:viewerEpoch};},
 source(){return tracks.map(t=>({id:t.id,color:channelAccent(t),clips:t.clips.map(c=>({id:clipId(c),color:c.color,at:c.at}))}));},
 select(t,i){const row=tracks[t];active=row.id;timelineTrackSelection=null;setSelection([clipId(row.clips[i])]);draw();},
 target(t,time){active=tracks[t].id;timelineTrackSelection=null;setSelection([]);editCursor=time;draw();},
 async savedColors(){const file=packSession('Clip color test',projectSetup(),tracks,projectTiming(),projectDetails);const copy=await unpackSession(file,{decode:(f,{rate}={})=>decodeFile(f,{stem:true,archiveRate:rate})});return copy.clips.map(cs=>cs.map(c=>c.color??null));},
};
"""
child="""
window.qaMeasuredFlat=()=>{
 const row=(t,db)=>({t,nativeFlat:Float32Array.of(20,db,100,db,500,db,2000,db,10000,db,19995,db)});
 const frames=[row(0,-30),row(.11,-30),row(.31,-30),row(.42,-30)];
 paintNativeFlat({x:0,y:0,w:320,h:190},frames,spectrumAxis(),0,.42);
 const d=nativeFlatDraw,cell=t=>d.g.getImageData(Math.floor(t/.42*d.w),Math.floor(d.h/2),1,1).data;
 const a=Array.from(cell(.055)),b=Array.from(cell(.21)),z=Array.from(cell(.365));
 return {early:a,longGap:b,late:z};
};
window.qaSeekNative=()=>({busy:stagePreviewBusy,worker:!!stagePreviewWorker,clock:stageState().seconds,frames:history.length,modes:[flatMode,splitActive()],native:history.filter(f=>f.nativeFlat?.length).length,peaks:history.filter(f=>f.surfaceEdgeRaw?.length).map(f=>f.peaks)});
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
 errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def patch(route,code,anchor=None):
  r=route.fetch();s=r.text();route.fulfill(response=r,body=s.replace(anchor,code+'\n'+anchor,1) if anchor else s+code)
 q.route('**/studio-muse-ready.js?*',lambda r:patch(r,host))
 q.route('**/dub-viewer/embed.html*',lambda r:patch(r,child,'  const stageControlObservers=new Set();'))
 q.goto(url,wait_until='domcontentloaded')
 q.locator('#finish').evaluate('(e)=>{e.value="glass";e.dispatchEvent(new Event("change"));}')
 for i in range(2):
  q.locator('#import').set_input_files({'name':f'color-{i}.wav','mimeType':'audio/wav','buffer':wav()})
  expect(q.locator('#tracks .clip')).to_have_count(i+1,timeout=20000)
  expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
 a=q.evaluate('qaVisual.source()'); print('initial',a,flush=True);assert len(a)>=2 and a[0]['color']!=a[1]['color']
 q.evaluate('qaVisual.select(0,0)');q.evaluate('qaVisual.target(0,2)');q.evaluate('qaVisual.select(0,0)')
 q.locator('#split').evaluate('e=>e.click()')
 expect(q.locator('#tracks .clip')).to_have_count(3)
 q.evaluate('qaVisual.select(0,1)');q.locator('#cut').evaluate('e=>e.click()')
 q.evaluate('qaVisual.target(1,7)');q.locator('#paste').evaluate('e=>e.click()')
 expect(q.locator('#tracks .clip')).to_have_count(3)
 colors=q.evaluate('qaVisual.source()');print('edited',colors,flush=True)
 assert [c.get('color') for c in colors[1]['clips']]==[a[0]['color']]
 assert q.evaluate('qaVisual.savedColors()')[1]==[a[0]['color']]
 clip=q.locator(f'#track-{colors[1]["id"]} .clip').first
 metrics=clip.evaluate('''e=>{const cv=e.querySelector('canvas.clipwave'),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let black=0;for(let i=0;i<d.length;i+=4)if(d[i+3]===255&&d[i]===0&&d[i+1]===0&&d[i+2]===0)black++;return {black,pigment:e.style.getPropertyValue('--clip-dark'),fill:getComputedStyle(e).backgroundColor}}''')
 assert metrics['black']>0 and metrics['pigment']==a[0]['color'],metrics
 print('actual black pixels',metrics,flush=True)
 for width,height in [(390,844),(844,390)]:
  q.set_viewport_size({'width':width,'height':height})
  q.evaluate('scrollTo(0,700)')
  top=q.evaluate('''()=>{const bar=document.querySelector('.command-bar'),a=bar.getBoundingClientRect().top,sc=document.getElementById('scroll');sc.scrollTop=999;return {before:a,after:bar.getBoundingClientRect().top,doc:scrollY,scroll:sc.scrollTop,overscroll:getComputedStyle(document.documentElement).overscrollBehaviorY}}''')
  assert top['before']==top['after']==0 and top['doc']==0 and top['scroll']>0 and top['overscroll']=='none',top
  print('mobile top held',width,height,top,flush=True)
 q.set_viewport_size({'width':390,'height':844})
 q.locator('#play').click();q.wait_for_function('qaVisual.status().running');q.locator('#play').click();q.wait_for_function('!qaVisual.status().running');
 q.locator('#dubViewBtn').click();sel=q.locator('#dubDockView')
 sel.select_option('channel-strip');channel=q.locator('#dubChannelStrip').evaluate('e=>getComputedStyle(e).backgroundColor')
 assert q.locator('.dub-dock-head').evaluate('e=>getComputedStyle(e).backgroundColor')==channel
 for local in [('orbit','#dubOrbit'),('mixer-console','#dubMixerConsole')]:
  sel.select_option(local[0]); color=q.locator(local[1]).evaluate('e=>getComputedStyle(e).backgroundColor'); assert color==channel,(local,color,channel)
 frame=q.frame_locator('#dubMixView');view=frame.locator('#audioViewer')
 for mode in ('depth','depth-surface','scope','listen','2d'):
  sel.select_option(mode);expect(view).to_have_attribute('data-fit-hosted',mode)
  viewer=view.evaluate('e=>getComputedStyle(e).backgroundColor')
  assert channel==viewer,(mode,channel,viewer)
 print('matched dark backgrounds in Channel Strip, Orbit, Console, Waterfall, Surface, Scope, Listening and HD',channel,flush=True)
 gap=view.evaluate('e=>e.ownerDocument.defaultView.qaMeasuredFlat()');print('shared shell',channel,'measured seams',gap,flush=True)
 assert gap['early']==gap['late'] and gap['early']!=gap['longGap'] and gap['early']!=[0,0,0,255],gap
 print('pre-seek host',q.evaluate('qaVisual.status()'),flush=True)
 q.evaluate('qaVisual.seek(8.8)')
 frame.locator('#dubViewerCanvas').evaluate('e=>e.ownerDocument.defaultView.dubMixViewer.sync()')
 child_frame=q.frame(url=lambda v:'/dub-viewer/embed.html' in v)
 try: child_frame.wait_for_function('qaSeekNative().native>0',timeout=19000)
 except Exception:
  print('seek trace',q.evaluate('qaVisual.status()'),child_frame.evaluate('qaSeekNative()'),errors,flush=True);raise
 measured=child_frame.evaluate('qaSeekNative()');peaks=measured.pop('peaks');print('selected unplayed position',measured,'final peak',peaks[-1],'silence rows',peaks.count('—'),flush=True)
 assert measured['native']==measured['frames'] and peaks[-1].startswith('932 Hz') and peaks.count('—')>=20,(measured,peaks)
 assert not errors,errors
 b.close()

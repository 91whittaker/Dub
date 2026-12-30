import array,io,math,os,sys,wave,json
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(32767*.3*math.sin(2*math.pi*997*i/48000)) for i in range(48000*12))).tobytes())
hook="""window.qaEQ={load(){const t=tracks.find(t=>t.clips.length);[['high',undefined],['low',undefined],['peq','pro']].forEach(([type,ed],i)=>editInsert(t,i,slot=>initFx(slot,type,ed,t.kind)));return t.id;}};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1480,'height':900});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  resp=r.fetch();r.fulfill(response=resp,body=resp.text()+hook)
 q.route('**/studio-muse-ready.js?*',route);q.goto(sys.argv[1]);q.locator('#import').set_input_files([{'name':'eq-test-a.wav','mimeType':'audio/wav','buffer':f.getvalue()},{'name':'eq-test-b.wav','mimeType':'audio/wav','buffer':f.getvalue()}]);expect(q.locator('#tracks .clip')).to_have_count(2,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=12000)
 selected=q.evaluate('qaEQ.load()');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip');q.locator('#viewerStripSelect').select_option(str(selected))
 card=q.locator('#viewerStripEffects .fx-card[data-fx=peq]');expect(card).to_be_visible()
 q.locator('#play').evaluate('e=>e.click()');q.wait_for_timeout(400)
 for width,height in [(1480,900),(390,844),(844,390)]:
  q.set_viewport_size({'width':width,'height':height})
  for theme in ['glass','pearl']:
   q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme);q.wait_for_timeout(300)
   dims=card.evaluate("""e=>{const b=s=>{const a=e.querySelector(s),r=a?.getBoundingClientRect();return r?[r.x,r.y,r.width,r.height,r.bottom]:null};const colors=a=>{let s=getComputedStyle(a);return {bg:s.backgroundColor,img:s.backgroundImage,ink:s.color,edge:s.borderColor,shadow:s.boxShadow,before:s.getPropertyValue('--spectrum-before').trim(),after:s.getPropertyValue('--spectrum-after').trim()}};
 const filter=document.querySelector('#viewerStripEffects [data-fx=high] .fx-cutoff-filter-live');
 const graph=e.querySelector('.fx-effect-history');const grid=e.querySelector('.dub-eq-grid line');return {face:[e.getBoundingClientRect().width,e.getBoundingClientRect().height],head:b('.fx-face-top'),graph:b('.fx-effect-history'),bank:b('.dub-eq-bank'),band:b('.dub-eq-band'),middle:b('.dub-eq-controls'),shape:b('.dub-eq-shapes button'),action:b('.dub-eq-power'),compare:b('.eq-compare-panel'),pick:b('.eq-compare-panel select'),knob:b('.fx-node-control .fx-knob'),body:e.closest('.plugin-window-body').getBoundingClientRect().toJSON(),colors:{graph:colors(graph),filter:colors(filter),grid:getComputedStyle(grid).stroke,gridOpacity:getComputedStyle(grid).strokeOpacity,axis:getComputedStyle(e.querySelector('.dub-eq-grid text')).fill},bins:graph.querySelector('canvas')?.dataset.spectrumBins};}""")
   print(width,theme,json.dumps(dims),flush=True)
   card.evaluate('e=>e.scrollIntoView({block:"nearest",inline:"nearest"})');q.screenshot(path=f'/tmp/dub-pro-eq-strip-{os.getenv("RUN","candidate")}-{width}-{theme}.png')
   assert dims['compare'][1]>=dims['middle'][4]-1
   if height>=476:assert dims['pick'][4] <= dims['body']['bottom']+2,(width,theme,dims)
   else:
    pick=card.locator('.eq-compare-panel select');pick.evaluate('e=>e.scrollIntoView({block:"end"})');q.wait_for_timeout(80);assert pick.evaluate('e=>{let r=e.getBoundingClientRect(),b=e.closest(".plugin-window-body").getBoundingClientRect();return r.bottom<=b.bottom+2&&r.top>=b.top-2}'),(width,theme,dims)
    print('short landscape scrolling: compare accessible',flush=True)
   assert card.locator('.dub-eq-shapes button').count()==7
   if os.getenv('RUN')=='candidate':
    assert all(dims['colors']['graph'][k]==dims['colors']['filter'][k] for k in ['bg','edge','ink']),dims
    assert all(dims['colors']['graph'][k]==dims['colors']['filter'][k] for k in ['before','after']),dims
  if width==1480:
   pick=card.locator('.eq-compare-panel select');opts=pick.locator('option').all_text_contents();print('compare options',opts,flush=True);assert len(opts)>1
   pick.select_option(index=len(opts)-1);expect(card.get_by_role('button',name='Hear overlap')).to_be_visible();pick.select_option(index=0)
 assert not errors,errors
 b.close()

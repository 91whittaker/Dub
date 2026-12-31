"""Continuous shared channel numbering, console mouse/touch reorder and shortcuts."""
import os,sys,io,array,wave,math
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO()
with wave.open(f,'wb') as w:w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(7000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*5))).tobytes())
hook="""window.qaChannelSetup=()=>{while(tracks.length<6)newTrack('Audio '+(tracks.length+1),'auto');addAuxReturn('Aux Alpha');addAuxReturn('Aux Beta');syncRouting();draw();};
window.qaChannelBus=()=>{const d=stripData('bus-1','Monitor Bus','bus');buses.push(d);syncRouting();draw();};
window.qaChannelInfo=()=>({order:orderedDisplayRows().map(d=>({id:String(d.id),name:d.name,kind:d.kind})),selected:String(stripOverride?.id??active),routes:routingData().map(d=>[String(d.id),d.name,d.output,d.sends.map(s=>s.target),d.fx.map(f=>f.type)]).sort((a,b)=>a[0].localeCompare(b[0])),durable:!recoveryWrite&&recoveryStamp===projectStamp()});
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for theme,width,height,ctrl in [('glass',1200,850,'Meta'),('pearl',844,610,'Control')]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<1000);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  src=q.request.get(base+'studio-muse-ready.js').text()+'\n'+hook;q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'));q.route('**/dub-runtime/**',lambda r:r.abort())
  q.goto(base);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"));}',theme)
  q.locator('#import').set_input_files({'name':'synthetic.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1,timeout=20000);expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
  q.evaluate('qaChannelSetup()');info=lambda:q.evaluate('qaChannelInfo()');initial=info();routes=initial['routes'];assert len(initial['order'])==9,initial
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('mixer-console')
  expect(q.locator('#consoleBank .console-strip')).to_have_count(9)
  def assert_console():
   order=info()['order'];d=q.locator('#consoleBank .console-strip').evaluate_all("nodes=>nodes.map(n=>({id:n.dataset.channel,header:n.querySelector('.muse-ch-num').textContent,bottom:n.querySelector('.desk-channel-number').textContent}))")
   assert [x['id'] for x in d]==[x['id'] for x in order],(d,order)
   assert [x['bottom'] for x in d]==[str(i+1).zfill(2) for i in range(len(d))],d
   assert [x['header'].split()[-1] for x in d]==[str(i+1).zfill(2) for i in range(len(d))],d
   return d
  assert_console()
  def focus_board():q.locator('.muse-desk-scroll').focus()
  def press(key):focus_board();q.keyboard.press(key)
  press('7');assert info()['selected']==initial['order'][6]['id'],info()
  press('9');assert info()['selected']=='main',info()
  press(ctrl+'+Alt+2');assert info()['order'][1]['id']=='main',info()
  press('2');assert info()['selected']=='main'
  # Aux is at position 7 or 8 after moving Master, select canonical index.
  idx=next(i for i,x in enumerate(info()['order']) if x['name']=='Aux Alpha')
  press(str(idx+1));press(('Control' if ctrl=='Meta' else 'Meta')+'+Alt+5');assert info()['order'][4]['name']=='Aux Alpha',info()
  assert_console();assert info()['routes']==routes
  # Mouse drag actual console header (not fader) into visible neighbor's slot.
  q.locator('.muse-desk-scroll').evaluate('e=>e.scrollLeft=0');q.wait_for_timeout(100)
  before=info()['order'];source=q.locator('#consoleBank .console-strip').nth(0).locator('.muse-ch-num');target=q.locator('#consoleBank .console-strip').nth(2).locator('.muse-ch-num')
  a=source.bounding_box();z=target.bounding_box()
  ax=a['x']+a['width']/2;ay=a['y']+a['height']/2;zx=z['x']+z['width']/2;zy=z['y']+z['height']/2
  q.mouse.move(ax,ay);q.mouse.down();q.mouse.move(zx,zy,steps=12);q.mouse.up();q.wait_for_timeout(100)
  assert info()['order'][2]['id']==before[0]['id'],(info(),before);assert_console();assert info()['routes']==routes
  # Real touch drag Master (or aux) across visible console neighbors.
  q.locator('.muse-desk-scroll').evaluate('e=>e.scrollLeft=0');q.wait_for_timeout(100)
  before=info()['order'];source=q.locator('#consoleBank .console-strip').nth(0).locator('.muse-ch-num');target=q.locator('#consoleBank .console-strip').nth(1).locator('.muse-ch-num')
  a=source.bounding_box();z=target.bounding_box();ax=a['x']+a['width']/2;ay=a['y']+a['height']/2;zx=z['x']+z['width']/2;zy=z['y']+z['height']/2
  if width<1000:
   cd=q.context.new_cdp_session(q);cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':ax,'y':ay,'id':1}]})
   for i in range(1,9):cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':ax+(zx-ax)*i/8,'y':ay+(zy-ay)*i/8,'id':1}]})
   cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  else:q.mouse.move(ax,ay);q.mouse.down();q.mouse.move(zx,zy,steps=8);q.mouse.up()
  q.wait_for_timeout(100);assert info()['order'][1]['id']==before[0]['id'],(info(),before);assert_console();assert info()['routes']==routes
  # Keyboard numbering follows actual new order, not IDs.
  for key in ['7','9']:
   press(key);assert info()['selected']==info()['order'][int(key)-1]['id'],info()
  # Channel Strip and timeline share same reordered canonical sequence.
  q.locator('#dubDockView').select_option('channel-strip');order=info()['order']
  options=q.locator('#viewerStripSelect option').evaluate_all("opts=>opts.map(o=>[o.value,o.textContent])")
  assert [o[0] for o in options]==[d['id'] for d in order],options
  assert [o[1].split(' · ')[0] for o in options]==[str(i+1).zfill(2) for i in range(9)],options
  badge=q.locator('#viewerFaderBank .viewer-channel-fader>button[data-channel-number]').evaluate_all("ns=>ns.map(n=>n.dataset.channelNumber)")
  assert badge==[str(i+1).zfill(2) for i in range(9)],badge
  q.locator('#dubViewClose').click()
  timeline=q.locator('#tracks .row[data-timeline-strip]').evaluate_all("ns=>ns.map(n=>[n.dataset.timelineStrip,n.querySelector('[data-channel-number]')?.dataset.channelNumber])")
  assert timeline==[[d['id'],str(i+1).zfill(2)] for i,d in enumerate(order)],(timeline,order)
  # Real bus keeps its canonical number even though timeline has no bus lane.
  q.evaluate('qaChannelBus()');q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('mixer-console')
  expect(q.locator('#consoleBank .console-strip')).to_have_count(10);assert_console()
  press('0');q.keyboard.press('1');q.keyboard.press('0');q.keyboard.press('Enter');assert info()['selected']==info()['order'][9]['id'],info()
  busidx=next(i for i,d in enumerate(info()['order']) if d['kind']=='bus')
  if busidx+1<=9:press(str(busidx+1))
  else:press('0');q.keyboard.press('1');q.keyboard.press('0');q.keyboard.press('Enter')
  press(ctrl+'+Alt+3');assert info()['order'][2]['kind']=='bus',info();assert_console()
  expected=[d['name'] for d in info()['order']];q.wait_for_function('qaChannelInfo().durable',timeout=20000)
  q.reload(wait_until='domcontentloaded');expect(q.locator('#tracks .clip')).to_have_count(1,timeout=40000)
  q.wait_for_function('qaChannelInfo().order.length===10',timeout=20000)
  assert [d['name'] for d in info()['order']]==expected,(expected,info())
  print(theme,'PASS shared numbering + Ctrl/Meta Alt reorder, mouse/touch, selection 7/9, 10+ prefix, bus and recovery',expected,flush=True)
  assert not errors,errors;q.close()
 b.close()

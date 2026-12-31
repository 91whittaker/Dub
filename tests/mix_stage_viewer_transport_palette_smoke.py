from viewer_family_test_helpers import select_view
import os,sys,io,wave,array,math
from playwright.sync_api import sync_playwright,expect
wav=io.BytesIO()
with wave.open(wav,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*12))).tobytes())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-webgl','--autoplay-policy=no-user-gesture-required'])
 for theme,width,height in [('glass',1200,850),('pearl',844,390)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=width<1000,is_mobile=width<1000)
  errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
  q.add_init_script(f"localStorage.setItem('mix-stage-finish','{theme}')")
  q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(sys.argv[1]);q.locator('#import').set_input_files({'name':'keyboard-tone.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
  expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
  q.locator('#dubViewBtn').click();s=q.locator('#dubDockView');dock=q.locator('#dubViewDock');play=q.locator('#play')
  def test_focus(el,mode):
   el.focus();q.keyboard.press('Space');expect(play).to_have_attribute('data-running','true',timeout=5000)
   outline=el.evaluate('e=>getComputedStyle(e).outlineStyle')
   if os.environ.get('BASELINE')!='1':assert outline=='none',(mode,outline)
   q.keyboard.press('Space');expect(play).not_to_have_attribute('data-running','true',timeout=5000)
   q.keyboard.press('Enter');expect(play).not_to_have_attribute('data-running','true',timeout=5000)
   print(theme,width,mode,'play/pause/stop',outline,flush=True)
  for mode in ['2d','depth-surface','depth-waterfall','scope','listen','loudness','mixer-console','channel-strip','orbit']:
   select_view(q,mode)
   if mode in ['mixer-console','channel-strip','orbit']:test_focus(dock,mode);continue
   frame=q.frame_locator('#dubMixView')
   plot=frame.locator('#dlSpectrum' if mode=='listen' else '#dubLoudnessCursor' if mode=='loudness' else '#dubViewerCanvas')
   expect(plot).to_be_visible(timeout=16000)
   test_focus(dock,mode+' dock')
   # A physical viewer click should not lose the transport keys. Also test
   # canvas keyboard focus, including Listening's non-interactive spectrum.
   plot.evaluate('e=>{if(e.tabIndex<0)e.tabIndex=0;e.focus()}')
   test_focus(plot,mode+' plot')
   if mode=='depth-waterfall':
    for style in ['depth-waterfall','depth-hybrid','depth']:
     frame.locator('#dubWireStyle').select_option(style);test_focus(plot,'Waterfall '+style)
   if mode=='scope':
    q.frame(url=lambda u:'/dub-viewer/embed.html' in u).evaluate("dubMixViewer.setView('scope-trace')")
    expect(frame.locator('#audioViewer')).to_have_attribute('data-fit-hosted','scope-trace')
    test_focus(plot,'flat Scope')
   if mode in ['depth-surface','depth-waterfall','scope']:
    q.locator('#dubDockColor').select_option('rainbow')
    col=frame.locator('#dubSamplePeakRail b').nth(9).evaluate("e=>e.style.getPropertyValue('--meter-segment-ink')")
    if os.environ.get('BASELINE')!='1':
     assert col,mode
     for id in ['dubSamplePeakRail','dubMomentaryLufsRail']:
      assert frame.locator('#'+id+' b').nth(9).evaluate("e=>e.style.getPropertyValue('--meter-segment-ink')")==col
    q.locator('#dubDockColor').select_option('blue')
    col2=frame.locator('#dubSamplePeakRail b').nth(9).evaluate("e=>e.style.getPropertyValue('--meter-segment-ink')")
    if os.environ.get('BASELINE')!='1':assert col!=col2,(mode,col,col2)
   if mode in ['depth-surface','depth-waterfall','scope','loudness']:
    ids=['dubLoudnessLivePeakRail','dubLoudnessLiveLufsRail'] if mode=='loudness' else ['dubSamplePeakRail','dubMomentaryLufsRail']
    dock.focus();q.keyboard.press('Space');expect(play).to_have_attribute('data-running','true')
    for id in ids:
     rail=frame.locator('#'+id);expect(rail).to_be_visible();expect(rail).not_to_have_attribute('aria-valuenow','-60',timeout=7000)
    vals=[float(frame.locator('#'+i).get_attribute('aria-valuenow')) for i in ids]
    # An exported .275FS 997-Hz tone, centered by the default pan law.
    # Ensure actual calibrated readings are present, and palette changes do
    # not change the measured values. Equal numbers at 997 Hz are valid.
    assert all(-40<v<0 for v in vals) and abs(vals[0]+14.2)<.4,(mode,vals)
    q.locator('#dubDockColor').select_option('heat');q.wait_for_timeout(250)
    nextvals=[float(frame.locator('#'+i).get_attribute('aria-valuenow')) for i in ids]
    assert max(abs(a-b) for a,b in zip(vals,nextvals))<1.0,(mode,vals,nextvals)
    print(theme,mode,'meter values',vals,nextvals,flush=True)
    dock.focus();q.keyboard.press('Enter');expect(play).not_to_have_attribute('data-running','true')
   print('errors',errs,flush=True)
  assert not errs,errs
  q.close()
 b.close()

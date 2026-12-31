"""Trim shares the stock LP face dimensions and palette without DSP changes."""
import io,wave,math,array,os,sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO();rate=48000
with wave.open(f,'wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',(round(9000*math.sin(2*math.pi*997*i/rate)) for i in range(rate*12))).tobytes())
hook="""window.qaTrimLP=()=>{const t=tracks[0];initFx(t.fx[0],'low');initFx(t.fx[1],'trim');t.fx[1].value=3;syncRouting();draw();choose(t);};window.qaParams=()=>JSON.stringify(tracks[0].fx.slice(0,2));"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for theme,width,height in [('glass',820,1180),('pearl',844,390)]:
  q=b.new_page(viewport={'width':width,'height':height},has_touch=True);errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
  src=q.request.get(url+'studio-muse-ready.js').text()+'\n'+hook
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'));q.route('**/dub-runtime/**',lambda r:r.abort());q.goto(url)
  q.locator('#finish').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"))}',theme)
  q.locator('#import').set_input_files({'name':'synthetic-trim.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import')
  q.evaluate('qaTrimLP()');before=q.evaluate('qaParams()')
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('channel-strip')
  low=q.locator('#viewerStripEffects [data-fx=low]');trim=q.locator('#viewerStripEffects [data-fx=trim]');expect(low).to_be_visible();expect(trim).to_be_visible()
  q.locator('#play').evaluate('e=>e.click()');q.wait_for_timeout(350)
  def info(card):return card.evaluate('e=>{const k=e.querySelector(".fx-knob"),h=e.querySelector(".fx-effect-history"),c=h.querySelector("canvas"),s=getComputedStyle(h),r=c.getBoundingClientRect();return {knob:k.getBoundingClientRect().width,plot:r.height,card:e.getBoundingClientRect().height,before:s.getPropertyValue("--spectrum-before").trim(),after:s.getPropertyValue("--spectrum-after").trim()}}')
  for pal in ['blue','warm','heat','rainbow']:
   q.locator('#masterSpecPalette').select_option(pal,force=True);q.wait_for_function("document.documentElement.dataset.universalPalette===arguments[0]",arg=pal) if False else q.wait_for_timeout(180)
   a,bv=info(low),info(trim);print(theme,pal,a,bv,flush=True)
   assert abs(a['knob']-bv['knob'])<=2 and abs(a['plot']-bv['plot'])<=26,(a,bv)
   assert a['before']==bv['before'] and a['after']==bv['after'] and a['after'],(a,bv)
  assert before==q.evaluate('qaParams()') and not errs,errs
  q.close()
 b.close()

import os,sys,io,wave,array,math
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(4000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*8))).tobytes())
url=sys.argv[1].rstrip('/')+'/'
hook="""window.qaKeyContext={read:()=>({zoom:+$('zoom').value,clips:arranged().map(c=>({id:clipId(c),gain:clipGainDb(c),at:c.at})),selected:selectedClips().length,position:audiblePosition()}),clear:()=>{timelineTrackSelection=null;setSelection([]);paintSelection();$('scroll').focus();},select:()=>{const cs=arranged();timelineTrackSelection=null;setSelection(cs.map(clipId));paintSelection();$('scroll').focus();}};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page();q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook));q.goto(url);q.locator('#import').set_input_files({'name':'test-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000)
 q.evaluate('qaKeyContext.clear()');before=q.evaluate('qaKeyContext.read()');q.keyboard.press('Equal');after=q.evaluate('qaKeyContext.read()');assert after['zoom']>before['zoom'] and after['clips']==before['clips'],(before,after)
 q.keyboard.press('Minus');down=q.evaluate('qaKeyContext.read()');assert down['zoom']<after['zoom'] and down['clips']==before['clips']
 q.evaluate('qaKeyContext.select()');picked=q.evaluate('qaKeyContext.read()');q.keyboard.press('Equal');up=q.evaluate('qaKeyContext.read()');assert up['zoom']==picked['zoom'] and up['clips'][0]['gain']>picked['clips'][0]['gain'] and up['clips'][0]['at']==picked['clips'][0]['at']
 q.keyboard.press('Minus');restored=q.evaluate('qaKeyContext.read()');assert restored['clips']==picked['clips'] and restored['zoom']==picked['zoom']
 print('Plain +/-: zoom with no clip selection; gain with selected clip; unchanged positions PASS',flush=True);b.close()

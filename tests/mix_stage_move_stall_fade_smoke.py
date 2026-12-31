"""Move a clip from a plugin-loaded mono track, test playback and forced frozen-clock recovery, and group fade shortcut."""
import array,io,math,os,sys,wave
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((2,2,48000,0,'NONE',''));a=array.array('h')
 for i in range(48000*24):a.extend((round(7000*math.sin(i*2*math.pi*317/48000)),round(6300*math.sin(i*2*math.pi*443/48000))))
 w.writeframes(a.tobytes())
hook="""
window.qaMove={
 setup(){const target=tracks.find(t=>t.format==='mono'&&!t.clips.length),source=tracks.find(t=>t.clips.length);target.clips=source.clips.splice(0);initFx(target.fx[0],'graphicEq');initFx(target.fx[1],'low');target.fx[1].value=6820;initFx(target.fx[2],'dubcomp');initFx(target.fx[4],'dubpitch');target.fx[4].params.amount=0;active=target.id;setSelection([clipId(target.clips[0])]);syncRouting();draw();},
 inspect(){const rms=(a)=>{if(!a)return 0;const v=new Float32Array(a.fftSize);a.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)};const measure=t=>Math.max(...trackNode(t).meters.map(rms));return {tracks:tracks.map(t=>({name:t.name,clips:t.clips.length,level:audio&&router?measure(t):0,fx:t.fx.map(f=>f.type)})),running,position:audiblePosition(),raw:audio?.currentTime??null,context:audio?.state??null,pending:!!pendingLiveEdit,retiring:retiringVoices.size,scheduled:scheduled.size,master:Math.max(rms(analyserL),rms(analyserR))};},
 freeze(){const ctx=audio,time=ctx.currentTime;window.qaFrozen=ctx;Object.defineProperty(ctx,'currentTime',{configurable:true,get:()=>time});},
 sameContext(){return audio===window.qaFrozen;},
 fades(){return tracks.flatMap(t=>t.clips.map(c=>clipFade(c)));},
 duplicate(){const t=tracks.find(t=>t.clips.length),c=t.clips[0];t.clips.push({...c,cid:undefined,at:c.at+clipTime(c)});setSelection(t.clips.map(clipId));draw();}
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for theme,mod in [('glass','Control'),('pearl','Meta')]:
  q=b.new_page(viewport={'width':1200,'height':850},has_touch=theme=='pearl');errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.add_init_script(f"localStorage.setItem('mix-stage-finish','{theme}')")
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
  q.goto(url);q.locator('#import').set_input_files({'name':'synthetic-moving-clip.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
  q.evaluate('qaMove.setup()');q.locator('#play').click()
  q.wait_for_function("qaMove.inspect().tracks[1].level>.01&&qaMove.inspect().position>.2",timeout=15000)
  print(theme,'before move',q.evaluate('qaMove.inspect()'),flush=True)
  q.locator('#play').focus();q.keyboard.press('p')
  q.wait_for_function("qaMove.inspect().tracks[0].clips===1&&qaMove.inspect().tracks[1].clips===0")
  q.wait_for_function("qaMove.inspect().tracks[0].level>.01&&qaMove.inspect().tracks[1].level<.001&&!qaMove.inspect().pending",timeout=15000)
  print(theme,'after move',q.evaluate('qaMove.inspect()'),flush=True)
  # Recreate the reported "running" with frozen render time; the raw graph is
  # retired only in this synthetic, ordinary-playback test. No page reload.
  q.evaluate('qaMove.freeze()');expect(q.locator('#play')).not_to_have_attribute('data-running','true',timeout=5000)
  expect(q.locator('#status')).to_contain_text('Audio engine stopped advancing',timeout=5000)
  frozen=q.evaluate('qaMove.inspect()');assert frozen['context'] is None and frozen['scheduled']==0 and frozen['retiring']==0 and frozen['tracks'][0]['clips']==1,frozen
  q.locator('#play').click();q.wait_for_function("qaMove.inspect().running&&!qaMove.sameContext()&&qaMove.inspect().tracks[0].level>.01&&qaMove.inspect().tracks[1].level<.001",timeout=15000)
  resumed=q.evaluate('qaMove.inspect()');print(theme,'recovered',frozen,resumed,flush=True)
  assert resumed['position']>=frozen['position']-.01 and resumed['tracks'][1]['fx']==frozen['tracks'][1]['fx']
  q.locator('#play').click();expect(q.locator('#play')).not_to_have_attribute('data-running','true')
  q.evaluate('qaMove.duplicate()');q.locator('#play').focus();q.keyboard.press(mod+'+f')
  expect(q.locator('#clipFadeDialog')).to_be_visible();q.locator('#clipFadeIn').fill('150');q.locator('#clipFadeOut').fill('200');q.locator('#clipFadeForm button[type=submit]').click()
  fades=q.evaluate('qaMove.fades()');print(theme,'fades',fades,flush=True);assert len(fades)==2 and all(abs(x['in']-.15)<1e-8 and abs(x['out']-.2)<1e-8 for x in fades),fades
  q.keyboard.press(mod+'+z');assert all(not x for x in q.evaluate('qaMove.fades()'))
  assert not errors,errors;q.close()
 b.close()

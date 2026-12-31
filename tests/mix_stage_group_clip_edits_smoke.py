"""Actual keyboard/mouse group track edits and reversible selection; synthetic tones."""
import io,math,wave,array,os,sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
f=io.BytesIO()
with wave.open(f,'wb') as w:
 w.setparams((1,2,48000,0,'NONE',''));w.writeframes(array.array('h',(round(8000*math.sin(2*math.pi*997*i/48000)) for i in range(48000*3))).tobytes())
hook="""window.qaGroup=()=>({ids:tracks.map(t=>String(t.id)),group:timelineTrackSelection?[...timelineTrackSelection]:null,selected:selectedClips().map(({t,c})=>[String(t.id),clipId(c)]),loc:editCursor,counts:tracks.map(t=>t.clips.length),clipTimes:tracks.map(t=>t.clips.map(c=>[c.at,clipTime(c)])),clipboard:clipboard?.length??0});window.qaSetEdit=t=>setEditCursor(t,false,false);window.qaClipSetup=()=>{const t=tracks[0],c=t.clips[0];t.clips=[0,4,8].map((at,i)=>({...c,at,cid:++clipSequence}));chooseRoutingStrip(t);setSelection([]);setEditCursor(0,false,false);draw()};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-webgl'])
 for mod in ['Meta','Control']:
  q=b.new_page(viewport={'width':1280,'height':900});errors=[];q.on('pageerror',lambda e:errors.append(str(e)));src=q.request.get(url+'studio-muse-ready.js').text()+hook
  q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=src,content_type='application/javascript'));q.goto(url)
  q.locator('#import').set_input_files([{'name':f'{i}-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()} for i in range(3)])
  expect(q.locator('#importBtn')).to_have_text('Import',timeout=20000);q.wait_for_function('qaGroup().counts.filter(n=>n===1).length===3');a=q.evaluate('qaGroup()');ids=[i for i,n in zip(a['ids'],a['counts']) if n==1];print(mod,'initial',a,flush=True)
  def head(i,mods=[]):q.locator(f'#track-{ids[i]} .track-name-label').click(modifiers=mods)
  head(0);q.locator('#play').focus()
  for arrow,n in [('Down',2),('Down',3),('Up',2),('Up',1)]:
   q.keyboard.press(mod+'+Shift+Arrow'+arrow);st=q.evaluate('qaGroup()');assert set(st['group'])==set(a['ids'][:n]),(mod,arrow,st);print(mod,'track range',arrow,n,flush=True)
  head(0);head(1,[mod]);head(2,[mod]);state=q.evaluate('qaGroup()');print(mod,'group',state,flush=True);assert set(state['group'])==set(ids[:3]),state
  head(1,[mod]);assert set(q.evaluate('qaGroup().group'))=={ids[0],ids[2]};head(1,[mod]);assert len(q.evaluate('qaGroup().group'))==3
  q.locator('#play').focus();q.keyboard.press(mod+'+c');assert q.evaluate('qaGroup().clipboard')==3
  q.evaluate('qaSetEdit(1.5)');q.keyboard.press('w');assert sorted(q.evaluate('qaGroup().counts'))==[0,2,2,2],q.evaluate('qaGroup()')
  q.keyboard.press(mod+'+z');assert q.evaluate('qaGroup().counts')==a['counts']
  head(0);head(1,[mod]);head(2,[mod]);q.locator('#play').focus();q.keyboard.press(mod+'+x');assert not any(q.evaluate('qaGroup().counts'))
  q.evaluate('qaSetEdit(0)');q.keyboard.press(mod+'+v');q.wait_for_function('qaGroup().counts.filter(n=>n===1).length===3');q.keyboard.press('Delete');assert not any(q.evaluate('qaGroup().counts'));q.keyboard.press(mod+'+z');assert q.evaluate('qaGroup().counts')==a['counts']
  q.evaluate('qaClipSetup()');q.locator('#play').focus()
  for k,n in [(']',1),(']',2),(']',3),('[',2),('[',1),('[',0)]:
   q.keyboard.press(mod+'+Shift+'+k);st=q.evaluate('qaGroup()');assert len(st['selected'])==n,(mod,k,n,st);print(mod,k,n,st['loc'],flush=True)
  q.keyboard.press(mod+'+]');assert abs(q.evaluate('qaGroup().loc')-3)<.01
  assert not errors,errors;q.close()
 b.close()

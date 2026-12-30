from playwright.sync_api import sync_playwright
import json,os,sys
addon="""
window.qaBeatTap=(group,pinned,mark)=>{
 const b=new OfflineAudioContext(1,1,48000).createBuffer(1,48000*group*5,48000),d=b.getChannelData(0);
 for(let k=0;k<group*9;k++){const at=Math.round((.18+k*.5)*48000),strong=k%group===group-2,a=strong?.8:.28,f=strong?70:380;
 for(let j=0;j<2400;j++)d[at+j]+=a*Math.sin(j*2*Math.PI*f/48000)*Math.exp(-j/700);}
 const track=instrumentalTrack();track.clips=[{name:'QA reference',buffer:b,at:0,from:0,length:b.duration}];
 $('meter').value=(group===7?'7/8':group+'/4');$('beatTapOpen').click();gridOrigin=.18;gridPinned=pinned;beatMap=null;beatMapZero=0;beatTapUnit=group===7?8:4;
 beatTaps=Array.from({length:12},(_,k)=>({ms:1000+500*k,at:.194+.5*k,downbeat:mark&&k===1}));
 renderBeatTap();const before={bpm:bpm(),origin:gridOrigin,canUse:beatTapResult.canUse,phaseSafe:beatTapResult.phaseSafe,rate:sig()};
 $('beatTapAlign').click();return {before,after:{bpm:bpm(),origin:gridOrigin,meter:$('meter').value,status:$('status').textContent}};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 q=b.new_page();url=sys.argv[1]
 js=q.request.get(url+'studio-muse-ready.js').text()+addon
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=js,content_type='application/javascript'))
 q.goto(url,wait_until='domcontentloaded');q.wait_for_function('typeof qaBeatTap==="function"')
 for group,pinned,mark in [(4,False,False),(5,False,False),(7,False,False),(4,True,False),(4,True,True)]:
  v=q.evaluate('a=>qaBeatTap(...a)',[group,pinned,mark]);print(v,flush=True)
  expect=.18+(0 if pinned and not mark else .5 if mark else (group-2)*.5)
  assert abs(v['after']['origin']-expect)<.008
  assert v['after']['bpm']==(60 if group==7 else 120)

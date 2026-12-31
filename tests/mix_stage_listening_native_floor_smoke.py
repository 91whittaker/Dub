"""Listening renderer: quiet measured colors, genuine time gaps, native row height."""
import os,sys
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/')+'/'
hook="""window.qaListenFloor=(H)=>{
 const raw=[];for(let hz=20;hz<=20000;hz+=4){raw.push(hz,hz===440?-28:hz>2000?-110:-100);}
 const f={t:2,listenRaw:Float32Array.from(raw),listenPCM:true},quiet=listenHeatColumn(f,H),g=quiet.getContext('2d'),a=g.getImageData(0,0,1,quiet.height).data;
 const y=Math.max(0,quiet.height-1-Math.floor(Math.log(440/20)/Math.log(1000)*quiet.height));const rgb=[...a.slice(y*4,y*4+4)];
 const floor=[...a.slice(4,8)],alpha=[];for(let i=3;i<a.length;i+=4)alpha.push(a[i]);
 const silent={t:3,listenRaw:Float32Array.from(raw.map((x,i)=>i%2?-Infinity:x)),listenPCM:true},s=listenHeatColumn(silent,H),sa=s.getContext('2d').getImageData(0,0,1,s.height).data;
 listenStrip=null;const frames=[...Array.from({length:48},(_,i)=>({...f,t:1+i/48})),...Array.from({length:48},(_,i)=>({...f,t:4+i/48}))];
 listenNow(6,frames);
 const R=listenStrip.raster,g2=R.getContext('2d'),wh=[R.width,R.height];
 const gap=[...g2.getImageData(Math.round(R.width*.5),Math.round(R.height*.5),1,1).data],measured=[...g2.getImageData(Math.round(R.width*1.25/6),Math.round(R.height*.5),1,1).data];
 // Contiguous measured frames can interpolate display colors horizontally.
 // Their timestamps and source measurements stay immutable.
 const hot=Float32Array.from(raw.map((v,i)=>i%2?-28:v)),flat=Float32Array.from(raw.map((v,i)=>i%2?-110:v));
 const switchFrames=Array.from({length:48},(_,i)=>({t:1+i/48,listenPCM:true,listenRaw:i<24?flat:hot}));
 switchFrames.push({t:4,listenPCM:true,listenRaw:hot});
 listenStrip=null;listenNow(6,switchFrames);
 const nr=listenStrip.raster,ng=nr.getContext('2d'),cy=Math.round(nr.height*.5),mid=Math.round(nr.width*1.5/6);
 const colors=[];for(let x=mid-4;x<=mid+4;x++)colors.push([...ng.getImageData(x,cy,1,1).data].join(','));
 const distinct=new Set(colors);
 return {height:quiet.height,alphaMin:Math.min(...alpha),floor,peak:rgb,silence:[...sa.slice(4,8)],gap,measured,interpolatedColors:distinct.size,wh,backing:listenUI.now.height,
 colorFloor:globalThis.DubListeningHD.color(listenUI.palette.value,0,.82),palette:listenUI.palette.value};
};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for theme in ['pearl','glass']:
  q=b.new_page(viewport={'width':1024,'height':740},device_scale_factor=2,has_touch=True)
  def route(r):
   rr=r.fetch();r.fulfill(response=rr,body=rr.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();',1))
  q.route('**/dub-runtime/**',lambda r:r.abort());q.route('**/dub-viewer/embed.html*',route)
  q.goto(base);q.locator('#finish').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("change"))}',theme)
  q.locator('#dubViewBtn').click();q.locator('#dubDockView').select_option('listen')
  expect(q.frame_locator('#dubMixView').locator('#dlNow')).to_be_visible(timeout=20000);f=q.frame(url=lambda u:'dub-viewer/embed.html' in u);f.wait_for_function('!!window.qaListenFloor')
  for pal in ['rainbow','warm','heat','blue']:
   q.locator('#dubDockListenColor').select_option(pal)
   d=f.evaluate('qaListenFloor(720)');print(theme,pal,d,flush=True)
   assert d['palette']==pal,d
   assert d['height']==720 and d['alphaMin']==255,d
   assert d['floor']==d['colorFloor']+[255] and d['silence']==d['floor'],d
   assert d['peak']!=d['floor'] and d['peak'][3]==255,d
   assert d['gap'][3]==0 and d['measured'][3]==255,d
   assert d['interpolatedColors']>=3,d
   assert d['wh'][1]==min(1200,max(320,d['backing'])),d
  q.close()
 b.close()

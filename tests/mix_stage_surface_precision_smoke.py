"""Measure actual raised mono and stereo surface rows, using only generated tones."""
import os,sys
from playwright.sync_api import sync_playwright
url=sys.argv[1].rstrip('/')+'/dub-viewer/embed.html'
hook="""window.qaSurfaceBins=()=>{
 const s=splitFront?.rows?.[0],f=history.at(-1),raw=f?.nativeFlat;
 const pick=(x,h,hz)=>{const aim=frequencyPosition(hz,s?.frame?.splitAxis??spectrumAxis());let best=-1;
 for(let i=0;i<x.length;i++)if(Math.abs(x[i]-aim)<.027&&(best<0||h[i]>h[best]))best=i;
 return best<0?null:{value:h[best],at:x[best],aim};};
 const mono=f?.adaptiveProfile;
 return {split:splitActive(),mono:mono?{n:mono.x.length,peaks:[63,997,9300].map(hz=>pick(mono.x,mono.h,hz))}:null,
 stereo:s?{n:s.x.length,peaks:[63,997,9300].map(hz=>pick(s.x,s.h,hz))}:null,rows:history.length,
 measured:raw?.length??0,fallback:(window.qaMonoFallbackCount??0)+Number(!!surfaceHistoryBitmap),mesh:!!surfaceGPU&&!surfaceGPU.el.hidden};
};"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1100,'height':760});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  response=r.fetch();r.fulfill(response=response,body=response.text().replace('  const stageControlObservers=new Set();',hook+'\n  const stageControlObservers=new Set();').replace('if(!rows.length)return false;\n      const lastRow','if(!rows.length)return false;window.qaMonoFallbackCount=(window.qaMonoFallbackCount||0)+1;\n      const lastRow'))
 q.route('**/dub-viewer/embed.html*',route);q.goto(url)
 q.evaluate("""async()=>{const ctx=new AudioContext({sampleRate:48000});await ctx.resume();const gain=ctx.createGain();gain.gain.value=.13;
 for(const hz of [63,997,9300]){const o=ctx.createOscillator();o.frequency.value=hz;o.connect(gain);o.start();}
 window.qaAudio={ctx,gain};dubMixViewer.setView('depth-surface');dubMixViewer.attach({tap:gain,clock:()=>({seconds:ctx.currentTime,duration:30,running:true,epoch:1})});}""")
 q.wait_for_timeout(2500);print('initial',q.evaluate('qaSurfaceBins()'),errors,flush=True)
 q.wait_for_function("qaSurfaceBins().stereo?.peaks?.every(p=>p?.value>.25)",timeout=15000)
 st=q.evaluate('qaSurfaceBins()');print('stereo',st,flush=True)
 q.locator('#dubSurfaceSplit').click()
 q.wait_for_function("!qaSurfaceBins().split&&qaSurfaceBins().mono?.peaks.every(p=>p?.value>.25)",timeout=20000)
 q.wait_for_function('qaSurfaceBins().mesh||qaSurfaceBins().fallback>0');mo=q.evaluate('qaSurfaceBins()');print('mono',mo,flush=True)
 for r in [st['stereo'],mo['mono']]:
  for peak in r['peaks']:assert abs(peak['at']-peak['aim'])<.015,peak
 assert not errors,errors
 b.close()

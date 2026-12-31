"""Low-memory long-session seek with instantaneous stock inserts matches full routed output."""
import os,sys
from playwright.sync_api import sync_playwright
hook="""
window.qaWindowedScrub=async()=>{
 const rate=48000,n=rate*100,buffer=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:rate});
 for(let i=0;i<n;i++){const hz=i<rate*50?317:1097;buffer.getChannelData(0)[i]=.13*Math.sin(2*Math.PI*hz*i/rate);buffer.getChannelData(1)[i]=.07*Math.cos(2*Math.PI*hz*i/rate);}
 const t=tracks[0];t.format='stereo';t.clips=[{name:'synthetic stereo',at:0,from:0,length:100,buffer}];
 initFx(t.fx[0],'trim');t.fx[0].on=true;t.fx[0].value=3;
 initFx(t.fx[1],'widener');t.fx[1].on=true;t.fx[1].params.width=180;
 const strips=audioRenderRouting(),full=await renderSessionMix(strips,rate),r=await viewerSeekPCM(82,{historySpan:6,prefetch:1.5});
 if(!r)return {ready:false,bytes:n*8,low:viewerLowMemory()};
 let error=0,amp=0;
 for(let ch=0;ch<2;ch++){const expected=full.getChannelData(ch),samples=r.channels[ch];for(let k=0;k<samples.length;k++){error=Math.max(error,Math.abs(samples[k]-expected[r.base+k]));amp=Math.max(amp,Math.abs(samples[k]));}}
 initFx(t.fx[2],'reverb');t.fx[2].on=true;t.fx[2].params.mix=40;
 const stateful=await viewerSeekPCM(82,{historySpan:6,prefetch:1.5});
 return {ready:true,error,amp,base:r.base,count:r.channels[0].length,bytes:n*8,low:viewerLowMemory(),statefulAllowed:!!stateful};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 q=b.new_page(viewport={'width':844,'height':610},has_touch=True)
 def route(r):
  resp=r.fetch()
  r.fulfill(response=resp,body=resp.text()+'\n'+hook)
 q.route('**/studio-muse-ready.js?*',route);q.route('**/dub-runtime/**',lambda r:r.abort())
 q.goto(sys.argv[1]);q.wait_for_function('typeof qaWindowedScrub==="function"')
 z=q.evaluate('qaWindowedScrub()');print(z,flush=True)
 assert z['ready'] and z['low'] and z['bytes']>32*1024**2 and z['amp']>.03 and z['error']<1e-5 and not z['statefulAllowed'],z
 b.close()

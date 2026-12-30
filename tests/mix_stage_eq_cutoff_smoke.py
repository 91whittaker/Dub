"""Verify exact HP/LP advertised endpoints with settled sine waves."""
import json,sys,os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox']);q=b.new_page();q.goto(sys.argv[1],wait_until='domcontentloaded')
 rows=q.evaluate("""async()=>{
 const R=await import('./routing-build407.js'),S=await import('./session-mix-build352.js'),rows=[];
 for(const rate of [44100,48000,96000])for(const [type,f] of [['high',20],['low',18000]]){
 const N=4*rate,b=new AudioBuffer({numberOfChannels:2,length:N,sampleRate:rate});
 const x=b.getChannelData(0);for(let i=0;i<N;i++)x[i]=.3*Math.sin(2*Math.PI*f*i/rate);
 const t=R.stripData(1,'t','track'),m=R.stripData('main','m','main');t.gain=m.gain=1;t.format='stereo';t.clips=[{buffer:b,at:0}];m.output=null;
 for(const on of [true,false]){t.fx[0]={type,on,value:f};const a=(await S.renderSessionMix([t,m],rate)).getChannelData(0);let vx=0,vy=0;
 for(let i=rate*2;i<rate*3;i++){vx+=x[i]**2;vy+=a[i]**2;}
 rows.push({rate,type,hz:f,on,gainDb:10*Math.log10(vy/vx)});
 }}
 return rows;
 }""")
 print(json.dumps(rows,indent=2))
 for row in rows:
  assert abs(row["gainDb"]-(-3.01029995664 if row["on"] else 0))<.003,row

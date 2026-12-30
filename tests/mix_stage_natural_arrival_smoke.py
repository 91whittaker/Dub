"""Check settled Natural transition on the actual browser worklet and a dry control."""
import base64,json,math,os,sys
import numpy as np
from scipy.signal import butter,sosfiltfilt,hilbert
from playwright.sync_api import sync_playwright

rate=48000
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 page=b.new_page(); base=sys.argv[1].rstrip('/')+'/'
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and '/dub-runtime/' not in r.request.url else r.abort())
 page.goto(base,wait_until='domcontentloaded')
 signals=page.evaluate("""async()=>{
 const R=await import('./routing-build407.js'),{FACTORY_PRESETS}=await import('./dub-factory-presets.js');
 const result=[];
 for(const [low,high,ramp] of [[57,56,30],[54,52,48]])for(const mode of ['Dry','Stock','Natural']){
  const rate=48000,N=67200,ctx=new OfflineAudioContext(1,N,rate),source=ctx.createBuffer(1,N,rate),x=source.getChannelData(0);
  let phase=0;
  for(let i=0;i<N;i++){
   const midi=low+(high-low)*Math.max(0,Math.min(1,(i-28800)/(ramp*48)));
   phase+=2*Math.PI*440*2**((midi-69)/12)/rate;x[i]=.18*(Math.sin(phase)+.22*Math.sin(2*phase));
  }
  await R.prepareStockDynamics(ctx,[{fx:[{type:'dubpitch',on:true}]}]);
  const params=R.fxParams('dubpitch',{params:mode==='Dry'?{amount:0}:mode==='Natural'?FACTORY_PRESETS.dubpitch.Natural:{}});
  const effect=R.INSERTS.dubpitch.make(ctx,0,params,1),s=ctx.createBufferSource();s.buffer=source;s.connect(effect.input);effect.output.connect(ctx.destination);s.start();
  const y=(await ctx.startRendering()).getChannelData(0),bytes=new Uint8Array(y.buffer);let string='';
  for(let i=0;i<bytes.length;i+=16384)string+=String.fromCharCode(...bytes.subarray(i,i+16384));
  result.push({low,high,ramp,mode,encoded:btoa(string),dryError:mode==='Dry'?y.reduce((m,v,i)=>Math.max(m,Math.abs(v-x[i])),0):null});
 }
 return result;
 }""")
 rows=[]
 for d in signals:
  x=np.frombuffer(base64.b64decode(d.pop('encoded')),dtype='<f4');low,high,ramp=d['low'],d['high'],d['ramp']
  f=lambda m:440*2**((m-69)/12)
  phase=np.unwrap(np.angle(hilbert(sosfiltfilt(butter(4,(f(high)*.67,f(low)*1.46),btype='bandpass',fs=rate,output='sos'),x))))
  w=np.arange(-576,577,dtype=float);den=np.dot(w,w);lag=0 if d['mode']=='Dry' else 1200
  ts=np.arange(.6+ramp/1000+.018,.91,.004)
  notes=np.array([69+12*np.log2(np.dot(w,phase[i-576:i+577])*rate/(den*2*np.pi*440)) for i in (ts*rate+lag).astype(int)])
  overshoot=max(0,float(np.max((high-notes)*100)))
  q=lambda a,b:float(np.mean(x[round(a*rate)+lag:round(b*rate)+lag]**2))
  dip=min(10*math.log10(max(q(t-.008,t+.008),1e-20)/q(1.06,1.2)) for t in ts)
  d.update(overshootCents=overshoot,dipDb=dip);rows.append(d)
  assert np.isfinite(x).all() and np.max(abs(x))<1,d
  if d['mode']=='Dry':assert d['dryError']==0,d
  assert overshoot<15 and dip>-6,d
 print(json.dumps(rows,indent=2))

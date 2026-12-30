"""Finite impulse and settled response against independent RBJ coefficients."""
import base64,os,sys,json
import numpy as np
from scipy.signal import freqz
from playwright.sync_api import sync_playwright
def rbj(kind,f0,G,Q,fs):
    w=2*np.pi*min(f0,fs*.49)/fs;c,s=np.cos(w),np.sin(w);A=10**(G/40)
    if kind=='peaking':a=s/(2*Q);b=[1+a*A,-2*c,1-a*A];d=[1+a/A,-2*c,1-a/A]
    elif kind in('lowshelf','highshelf'):
        a=s/2*np.sqrt(2);k=2*np.sqrt(A)*a;g=1 if kind=='lowshelf' else -1
        b=[A*((A+1)-g*(A-1)*c+k),g*2*A*((A-1)-g*(A+1)*c),A*((A+1)-g*(A-1)*c-k)]
        d=[(A+1)+g*(A-1)*c+k,-g*2*((A-1)+g*(A+1)*c),(A+1)+g*(A-1)*c-k]
    else:
        a=s/(2*Q);d=[1+a,-2*c,1-a]
        b={'lowpass':[(1-c)/2,1-c,(1-c)/2],'highpass':[(1+c)/2,-(1+c),(1+c)/2],'bandpass':[a,0,-a],'notch':[1,-2*c,1]}[kind]
    return b,d
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 pg=b.new_page();pg.goto(sys.argv[1],wait_until='domcontentloaded')
 JS="""async ({type,params,value,rate,N,on})=>{
 const R=await import('./routing-build407.js'),S=await import('./session-mix-build352.js');
 const x=new AudioBuffer({numberOfChannels:2,length:N,sampleRate:rate});x.getChannelData(0)[0]=.125;
 const t=R.stripData(1,'t','track'),m=R.stripData('main','m','main');t.gain=m.gain=1;t.format='stereo';t.clips=[{at:0,buffer:x}];m.output=null;
 t.fx[0]={type,on,value,params:{...R.factoryFxParams(type),...params}};
 const o=await S.renderSessionMix([t,m],rate),v=o.getChannelData(0);
 const data=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);let s='';
 for(let i=0;i<data.length;i+=32768)s+=String.fromCharCode.apply(null,data.subarray(i,i+32768));
 return {raw:btoa(s),other:o.getChannelData(1).some(x=>x!==0)};
 }"""
 def measure(type,params,value,rate,N,secs,on=True):
  j=pg.evaluate(JS,dict(type=type,params=params,value=value,rate=rate,N=N,on=on))
  h=np.frombuffer(base64.b64decode(j['raw']),np.float32).astype(float)/.125
  H=np.fft.rfft(h);w=np.arange(len(H))*2*np.pi/N;R=np.ones_like(H)
  if on:
   for sec in secs:R*=freqz(*rbj(*sec,rate),worN=w)[1]
  mask=np.abs(R)>.01;mask[0]=False; e=np.abs(20*np.log10(np.abs(H[mask])/np.abs(R[mask])));imax=np.flatnonzero(mask)[np.argmax(e)]
  audible=mask&(w*rate/(2*np.pi)>=20)&(w*rate/(2*np.pi)<=20000)
  audibleError=float(np.max(np.abs(20*np.log10(np.abs(H[audible])/np.abs(R[audible])))))
  cutoff=None
  if type in ('high','low'):
   i=int(round(value/rate*N));cutoff=float(20*np.log10(abs(H[i])))
  return dict(err=float(np.max(e)),audibleError=audibleError,cutoff=cutoff,hz=float(imax*rate/N),tailPeak=float(np.max(abs(h[-1024:]))),bleed=j['other'])
 out=[]
 for rate in (44100,48000,96000):
  for type,value,kind in [('high',20,'highpass'),('low',18000,'lowpass')]:
   for on in (True,False):
    e=measure(type,{},value,rate,131072,[(kind,value,0,2**-.5)],on);out.append(dict(rate=rate,type=type,params=value,on=on,**e))
  for q in (1,12):
   params={'bodyShape':4,'bodyEnabled':1,'bodyHz':20,'bodyQ':q,'body':0}
   rows=[measure('peq',params,0,rate,N,[('highpass',20,0,q)]) for N in (65536,524288)]
   out.append(dict(rate=rate,type='peq',params=params,short=rows[0],long=rows[1]))
 # Match Claude's exact seed order for 20 random Dub EQ five-band matrices.
 rng=np.random.default_rng(5);bands=[('low','lowshelf'),('body','peaking'),('mid','peaking'),('presence','peaking'),('high','highshelf')]
 for _ in range(20):
  for _ in bands:rng.integers(0,3);rng.integers(40,16000);rng.integers(-15,16);rng.choice([.3,.7,2,8])
 worst=None
 for j in range(20):
  params={};secs=[]
  for k,t in bands:
   f=float(rng.integers(20,20000));G=float(rng.integers(-15,16));q=float(rng.choice([.3,1.4,12]));params[k]=G;params[k+'Hz']=f
   if t=='peaking':params[k+'Q']=q
   secs.append((t,f,G,q))
  row=measure('nodeEq',params,0,96000,65536,secs)
  if worst is None or row['err']>worst[0]['err']:worst=(row,params,secs)
 short,params,secs=worst
 out.append(dict(rate=96000,type='nodeEq',params=params,short=short,long=measure('nodeEq',params,0,96000,524288,secs)))
 print(json.dumps(out,indent=2))
 if "--report" not in sys.argv:
  for row in out:
   if 'long' in row:
    assert row['long']['audibleError']<.12 and not row['long']['bleed'],row
   else:
    if row['on']:assert row['audibleError']<.06,row
    else:assert row['err']==0,row
    assert not row['bleed'],row

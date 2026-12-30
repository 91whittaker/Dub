"""Independent RBJ response check of wet-only Dub Delay; 3 sample rates, 8 tones."""
import json,math,os,sys,cmath
from playwright.sync_api import sync_playwright
F=[125,250,500,1000,2100,4200,8400,12000]
def coeff(kind,f,fs,db=0):
 w=2*math.pi*f/fs;c=math.cos(w);s=math.sin(w)
 if kind=='lowpass':
  a=s/math.sqrt(2);return [(1-c)/2,1-c,(1-c)/2],[1+a,-2*c,1-a]
 A=10**(db/40);a=s/math.sqrt(2);k=2*math.sqrt(A)*a
 return [A*((A+1)-(A-1)*c+k),2*A*((A-1)-(A+1)*c),A*((A+1)-(A-1)*c-k)],[(A+1)+(A-1)*c+k,-2*((A-1)+(A+1)*c),(A+1)+(A-1)*c-k]
def at(b,a,f,fs):
 z=cmath.exp(-2j*math.pi*f/fs)
 return sum(x*z**i for i,x in enumerate(b))/sum(x*z**i for i,x in enumerate(a))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 pg=b.new_page();pg.goto(sys.argv[1])
 rows=pg.evaluate("""async freqs=>{
 const {INSERTS,factoryFxParams}=await import('./routing-build407.js');const rows=[];
 for(const rate of [44100,48000,96000])for(const [tone,damp] of [[20000,0],[4200,0],[4200,-12],[12000,-6]]){
 const ctx=new OfflineAudioContext(2,rate*2,rate),src=ctx.createBufferSource(),b=ctx.createBuffer(2,rate,rate);b.getChannelData(0)[32]=.25;
 src.buffer=b;const q={...factoryFxParams('dubdelay'),time:250,dryLevel:0,wetLevel:100,feedback:50,tone,lowDamp:damp,division:0};
 const fx=INSERTS.dubdelay.make(ctx,0,q,2);src.connect(fx.input);fx.output.connect(ctx.destination);src.start();
 const y=(await ctx.startRendering()).getChannelData(0),d=Math.round(rate*.25),res=[];
 for(let n=1;n<=3;n++)for(const f of freqs){let re=0,im=0;for(let i=0;i<Math.floor(rate*.2);i++){const w=2*Math.PI*f*i/rate,x=y[32+n*d+i]/.25;re+=x*Math.cos(w);im-=x*Math.sin(w);}res.push({n,f,re,im});}
 rows.push({rate,tone,damp,res});
 }return rows;
 }""", F)
 errs=[]
 for row in rows:
  fs,tone,damp=row['rate'],row['tone'],row['damp']
  for x in row['res']:
   n,f=x['n'],x['f']
   ref=at(*coeff('lowshelf',250,fs,damp),f,fs)
   if tone<20000:ref*=at(*coeff('lowpass',tone,fs),f,fs)
   ref=ref**n*.5**(n-1);got=complex(x['re'],x['im'])
   if abs(ref)<1e-5:continue
   errs.append((abs(20*math.log10(abs(got/ref))), abs(cmath.phase(got/ref)*180/math.pi),fs,tone,damp,n,f))
 print(json.dumps({'comparisons':len(errs),'worstMagnitudeDb':max(errs),'worstPhaseDegrees':max(errs,key=lambda a:a[1])}))
 assert max(x[0] for x in errs)<.03,sorted(errs,reverse=True)[:4]
 assert max(x[1] for x in errs)<.5,sorted(errs,key=lambda a:a[1],reverse=True)[:4]

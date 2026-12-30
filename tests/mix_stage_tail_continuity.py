import json,os,sys
from playwright.sync_api import sync_playwright
p=sync_playwright().start();b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox']);pg=b.new_page();pg.goto(sys.argv[1])
r=pg.evaluate('''async()=>{
 const R=await import('./routing-build407.js');
 async function go(type,side,mode){
  const rate=48000,ctx=new OfflineAudioContext(2,rate*2,rate);
  const t=R.stripData('t1','T','track'),m=R.stripData('main','M','main');t.format='stereo';t.gain=1;m.gain=1;
  const delay={...R.factoryFxParams('dubdelay'),division:0,time:250,feedback:60,wetLevel:100};
  const reverb={...R.factoryFxParams('reverb'),decay:1.2,predelay:0,mix:100};
  const [e,k]=side==='upstream'?[1,0]:[0,1];
  const neutral=mode==='reverse'?-0.5:0;
  t.fx[e]={type,on:true,params:type==='reverb'?reverb:delay};
  t.fx[k]={type:'trim',on:true,value:neutral};
  await R.prepareStockDynamics(ctx,[t,m]);
  const route=R.createRouter(ctx,ctx.destination);route.rebuild([t,m]);const initial=route.insertEffect(t.id,e,type);
  const lat0=route.latencySamples(), same=[], states=[];
  const b=ctx.createBuffer(2,480,rate);b.getChannelData(0).fill(.5);b.getChannelData(1).fill(.5);
  const s=ctx.createBufferSource();s.buffer=b;s.connect(route.node(t).clipInput);s.start(0);
  const action=(at,fn)=>ctx.suspend(at).then(()=>{fn();same.push(initial===route.insertEffect(t.id,e,type));states.push(route.latencySamples());ctx.resume();});
  if(mode==='trim')action(.6,()=>{t.fx[k].value=-.5;route.rebuild([t,m])});
  if(mode==='trimApi')action(.6,()=>{t.fx[k].value=-.5;route.setInsertParams(t,k)});
  if(mode==='reverse')action(.6,()=>{t.fx[k].value=0;route.setInsertParams(t,k)});
  if(mode==='twice'){action(.58,()=>{t.fx[k].value=-.5;route.rebuild([t,m])});action(.65,()=>{t.fx[k].value=0;route.setInsertParams(t,k)});}
  if(mode==='bypass')action(.6,()=>{t.fx[e].on=false;route.rebuild([t,m])});
  if(mode==='remove')action(.6,()=>{t.fx[e]={type:null,on:false};route.rebuild([t,m])});
  if(mode==='reset')action(.6,()=>route.resetTimeEffects([t,m]));
  const out=await ctx.startRendering(),pks=[];
  for(let c=0;c<2;c++){const o=out.getChannelData(c);pks.push([.74,.99,1.24].map(a=>o.subarray(a*rate|0,(a+.04)*rate|0).reduce((x,v)=>Math.max(x,Math.abs(v)),0)));}
  return {type,side,mode,same,lat0,states,pks};
 }
 const out=[];
 for(const type of ['dubdelay','reverb'])for(const side of ['upstream','downstream'])for(const mode of ['none','trim','trimApi','reverse','twice','bypass','remove','reset']){
  out.push(await go(type,side,mode));
 }return out;
}''')

candidate={(x['type'],x['side'],x['mode']):x for x in r}
assert len(candidate)==32
gain=10**(-.5/20)
for (type,side,mode),row in candidate.items():
 expected=candidate[type,side,'none']['pks']
 factor=1
 if mode in ['trim','trimApi'] and side=='downstream' or mode=='reverse' and side=='upstream':factor=gain
 if mode in ['bypass','remove','reset']:
  factor=0
  assert not any(row['same']),row
 elif mode!='none':
  assert all(row['same']) and not any(row['states']),row
 for actual,wanted in zip((v for ch in row['pks'] for v in ch),(v*factor for ch in expected for v in ch)):
  assert abs(actual-wanted)<5e-8,(row,actual,wanted)
print(json.dumps({'verified':len(candidate),'scenarios':r}))
b.close();p.stop()

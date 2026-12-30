"""Render stock EQ and gain stages in Chromium with controlled signals.
Run with python tests/mix_stage_eq_accuracy.py http://localhost:PORT/mix-stage/.
"""
import os,sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 page=b.new_page();page.goto(sys.argv[1],wait_until='domcontentloaded')
 out=page.evaluate("""async()=>{
  const m=await import('./routing-build407.js'), rate=48000,N=48000;
  const rms=x=>Math.sqrt(x.reduce((n,v)=>n+v*v,0)/x.length);
  const db=x=>20*Math.log10(Math.max(1e-12,x));
  const peak=x=>x.reduce((a,b)=>Math.max(a,Math.abs(b)),0);
  const diff=(a,b)=>a.map((v,i)=>v-b[i]);
  function at(x,f){let a=0,c=0;for(let i=0;i<x.length;i++){const k=2*Math.PI*f*i/rate;a+=x[i]*Math.sin(k);c+=x[i]*Math.cos(k);}return Math.hypot(a,c)*2/x.length;}
  async function render(type, override={}, mode='active', hz=[88,1000,8000], amp=.14){
   const ctx=new OfflineAudioContext(2,N,rate),t=m.stripData(1,'Test','track'),master=m.stripData('main','Master','main'),p=m.stripData('aux-anchor','Aux','aux');
   t.format='stereo'; master.output=null;
   t.fx[0]={type,edition:'pro',on:mode!=='bypass',params:{...m.factoryFxParams(type,'pro'),...override},...(!m.INSERTS[type].params&&Number.isFinite(override.value)?{value:override.value}: {})};
   if(!Number.isFinite(t.fx[0].value)&&!m.INSERTS[type].params)t.fx[0].value=m.factoryFxParams(type).value;
   const routes=[t,p,master];await m.prepareStockDynamics(ctx,routes);
   const r=m.createRouter(ctx,ctx.destination);r.rebuild(routes);
   const buffer=ctx.createBuffer(2,N,rate);
   for(let c=0;c<2;c++){const data=buffer.getChannelData(c);for(let i=0;i<N;i++)data[i]=hz.reduce((a,f,j)=>a+amp*Math.sin(2*Math.PI*f*i/rate+(c&&j===1?.3:0)),0);}
   const src=ctx.createBufferSource();src.buffer=buffer;src.connect(r.node(t).clipInput);src.start();
   return (await ctx.startRendering()).getChannelData(0).slice(N/2);
  }
  const matrix=[
   ['high',{value:1000},[88,1000,8000],[-42.25,-3.0103,0]],
   ['low',{value:1000},[88,1000,8000],[0,-3.0103,-37.80]],
   ['trim',{value:6},[88,1000,8000],[6,6,6]],
   ['graphicEq',{band4:7},[88,1000,8000],[0,7,0]],
   ['nodeEq',{mid:-8},[88,1000,8000],[0,-8,0]],
   ['peq',{mid:5,presence:0},[88,1000,8000],[0,5,0]],
   ['peq',{midShape:4,midQ:Math.SQRT1_2},[88,1000,8000],[-42.25,-3.0103,0]]
  ];
  const rows=[];
  for(const [type,params,f,wanted] of matrix){
   const base=await render(type,{},'bypass',f),neutral=await render(type,{},'neutral',f),active=await render(type,params,'active',f);
   rows.push({type,params,wanted,neutralMax:peak(diff(neutral,base)),values:f.map(x=>db(at(active,x)/at(base,x))),peak:peak(active),rms:rms(active)});
  }
  // Every graphic slider must change its own labeled center by its actual setting.
  for(const [idx, hz] of m.GRAPHIC_BANDS.entries()){
   const key='band'+idx, base=await render('graphicEq',{},'bypass',[hz]),
     tuned=await render('graphicEq',{[key]:-6},'active',[hz]);
   rows.push({type:'graphicEq',params:{[key]:-6},wanted:[-6],values:[db(at(tuned,hz)/at(base,hz))]});
  }
  // Every movable bell and every Pro EQ filter shape has a measured target.
  for(const b of m.NODE_BANDS.filter(x=>x.type==='peaking')){
   const hz=b.freq+116, base=await render('nodeEq',{},'bypass',[hz]),
     tuned=await render('nodeEq',{[b.key]:6,[b.key+'Hz']:hz,[b.key+'Q']:2},'active',[hz]);
   rows.push({type:'nodeEq',params:{[b.key]:6,hz},wanted:[6],values:[db(at(tuned,hz)/at(base,hz))]});
  }
  for(const [idx,[shape]] of m.PRO_EQ_SHAPES.entries()){
   const base=await render('peq',{},'bypass',[1000]), params={midShape:idx,midQ:Math.SQRT1_2,mid:8},
     tuned=await render('peq',params,'active',[1000]), got=db(at(tuned,1000)/at(base,1000));
   const target=({peaking:8,lowshelf:4,highshelf:4,lowpass:-3.0103,highpass:-3.0103,notch:-60,bandpass:0})[shape];
   rows.push({type:'peq',params:{shape},wanted:[target],values:[shape==='notch'?Math.max(got,-60):got]});
  }
  for(const [type,f] of [['low',760],['high',1300]]){
   const base=await render(type,{},'bypass',[f],.92),active=await render(type,{value:1000},'active',[f],.92);
   rows.push({type,headroomHz:f,peakBefore:peak(base),peakAfter:peak(active),gain:db(rms(active)/rms(base))});
  }
  return {count:Object.keys(m.INSERTS).length,rows};
 }""")
 print(json.dumps(out))

 assert out['count']==17,out['count']
 for row in out['rows']:
  if 'headroomHz' in row:
   assert row['peakAfter'] <= row['peakBefore'] and row['gain'] < 0,row
  else:
   if row['type'] not in ('high','low'):assert row.get('neutralMax',0)<1e-7,row
   assert all(abs(a-b)<.3 for a,b in zip(row['values'],row['wanted'])),row

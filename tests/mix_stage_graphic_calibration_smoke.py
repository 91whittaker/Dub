"""Test calibrated Graphic EQ using rendered tones, session reopen and neutral routing."""
import os,sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 q=b.new_page();q.goto(sys.argv[1],wait_until='domcontentloaded')
 out=q.evaluate('''async()=>{
 const m=await import('./routing-build407.js?v=graphic-unified1'), B=m.GRAPHIC_BANDS;
 const profiles={all10:[10,10,10,10,10,10,10,10,10],all15:B.map(()=>15),allNeg15:B.map(()=>-15),allNegative:[-10,-10,-10,-10,-10,-10,-10,-10,-10],mixed:[0,0,0,10,10,-9,0,0,0],adjacent:[0,0,0,10,10,0,0,0,0],topPair:[0,0,0,0,0,0,0,10,10],alternate:[15,-15,15,-15,15,-15,15,-15,15],zero:B.map(()=>0)};
 const results=[];
 for(const rate of [44100,48000,96000])for(const [name,cmd] of Object.entries(profiles)){
  const ctx=new OfflineAudioContext(1,rate*2,rate);
  const freq=[...B,...B.slice(1).map((b,i)=>Math.round(Math.sqrt(b*B[i])))];
  const x=ctx.createBuffer(1,rate*2,rate),a=x.getChannelData(0);
  for(let i=0;i<a.length;i++)for(const f of freq)a[i]+=.005*Math.sin(2*Math.PI*f*i/rate);
  const params=Object.fromEntries(cmd.map((v,i)=>['band'+i,v]));
  const fx=m.INSERTS.graphicEq.make(ctx,0,params), src=ctx.createBufferSource();src.buffer=x;src.connect(fx.input);fx.output.connect(ctx.destination);src.start();
  const y=(await ctx.startRendering()).getChannelData(0);
  const measured=freq.map(f=>{let re=0,im=0;for(let i=rate;i<2*rate;i++){const w=2*Math.PI*f*i/rate;re+=y[i]*Math.cos(w);im+=y[i]*Math.sin(w)}return 20*Math.log10(Math.hypot(re,im)*2/rate/.005)});
  const predicted=m.measureEqResponse(m.eqBandNodes(ctx,'graphicEq',params),Float32Array.from(freq));
  const between=measured.slice(9), neighbor=[];for(let i=0;i<8;i++)if(cmd[i]===cmd[i+1]&&cmd[i]!==0)neighbor.push(+(between[i]-cmd[i]).toFixed(3));
  const row={rate,name,centerError:+Math.max(...measured.slice(0,9).map((v,i)=>Math.abs(v-cmd[i]))).toFixed(3),plotError:+Math.max(...measured.map((v,i)=>Math.abs(v-predicted[i]))).toFixed(3),equalNeighborErrors:neighbor,exact:name==='zero'?a.every((v,i)=>Object.is(v,y[i])):undefined};
  results.push(row);
 }
 const templates=await import('./session-templates-midi-picker.js?v=graphic-unified1'), sessions=await import('./local-sessions-midi-picker.js?v=graphic-unified1');
 const main=m.stripData('main','Master','main'),track=m.stripData(1,'Synthetic','track');
 track.clips=[];
 track.fx[0]={type:'graphicEq',on:true,params:{band3:10}};
 track.fx[1]={type:'graphicEq',on:true,params:{band3:10}};
 const setup=templates.captureTemplate({tracks:[track],auxes:[],buses:[],main,bpm:120,meter:'4/4'});
 setup.tracks[0].fx[0].params.responseMode=0;
 const project=sessions.packSession('Graphic QA',setup,[track],{});
 const row=await sessions.writeLocalSession(null,'Graphic QA',project);
 const reopened=await sessions.unpackSession((await sessions.readLocalSession(row.id)).blob);
 const rates=[];
 for(const rate of [44100,48000,96000]){
  const render=async(type)=>{
   const t=m.stripData(1,'T','track');t.format='mono';
   if(type)t.fx[0]={type:'graphicEq',on:true,params:{}};
   const ctx=new OfflineAudioContext(2,rate,rate),router=m.createRouter(ctx,ctx.destination);router.rebuild([t,main]);
   const b=ctx.createBuffer(1,rate,rate),d=b.getChannelData(0);
   for(let i=0;i<d.length;i++)d[i]=.17*Math.sin(i*.11);
   const src=ctx.createBufferSource();src.buffer=b;src.connect(router.node(t).clipInput);src.start();
   return (await ctx.startRendering()).getChannelData(0);
  };
  const a=await render(false),b=await render(true);
  rates.push([rate,a.every((x,i)=>Object.is(x,b[i]))]);
 }
 return {results,reopened:reopened.setup.tracks[0].fx.slice(0,2).map(f=>({gain:f.params.band3,hasMode:Object.hasOwn(f.params,'responseMode'),engine:m.graphicEqSections(f.params,48000).gains})),rates};
}''')
 print(json.dumps(out,indent=2),flush=True)
 assert all(x['centerError'] <= .002 and all(abs(y)<=1.01 for y in x['equalNeighborErrors']) for x in out['results']), out
 assert out['reopened'][0]==out['reopened'][1] and out['reopened'][0]['gain']==10 and not out['reopened'][0]['hasMode'],out
 assert all(exact for _,exact in out['rates']),out

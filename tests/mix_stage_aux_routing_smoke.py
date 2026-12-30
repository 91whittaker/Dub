"""Private regression: same Mix Stage surface, synthetic impulses only."""
import json,os,sys
from playwright.sync_api import sync_playwright,expect

HOOKS=r"""
globalThis.auxQa={
 setup(){if(!tracks.length)newTrack('Alpha','stereo');tracks[0].name='Alpha';tracks[0].format='stereo';
  const b=newTrack('Bravo','stereo'),a=addAuxReturn('Verb Return'),d=addAuxReturn('Delay Return');
  initFx(a.fx[0],'reverb',undefined,a.kind);initFx(d.fx[0],'dubdelay',undefined,d.kind);
  initFx(tracks[0].fx[0],'reverb',undefined,'track');tracks[0].sends[0]={target:a.id,db:-18};
  draw();renderMixerConsole();return [b.id,a.id,d.id];},
 state(){return JSON.parse(JSON.stringify(routingData().map(d=>({id:d.id,name:d.name,output:d.output,fx:d.fx,sends:d.sends,gain:d.gain}))));},
 async audioTests(){
  const {stripData,resolveStripOutputs,resolveStripSends,canRouteAuxSend,canRouteTrackOutput,createRouter}=await import('./routing-build407.js?v=dec30-aux-graph1');
  const {captureTemplate,checkedTemplate}=await import('./session-templates-midi-picker.js?v=dec30-aux-template1');
  const {sessionMixBounds,renderSessionMix}=await import('./session-mix-build352.js?v=dec30-aux-graph1');
  const SR=48000,results=[];
  const d=(id,k='track')=>Object.assign(stripData(id,id,k),{gain:1,format:'stereo',clips:[]});
  const run=async caseName=>{
   const live=caseName==='live-reverb', c=live?new AudioContext({sampleRate:SR}):new OfflineAudioContext(2,SR*2,SR);
   if(live)await c.resume();
   const a=d(1),b=d(2),v=d('aux-1','aux'),w=d('aux-2','aux'),m=d('main','main'),data=[m,v,w,a,b];
   initFx(v.fx[0],caseName.includes('delay')?'dubdelay':'reverb',undefined,v.kind);
   if(caseName.includes('delay'))Object.assign(v.fx[0].params,{division:0,time:100,feedback:0});
   else Object.assign(v.fx[0].params,{preDivision:0,predelay:50,decayDivision:0,decay:.4});
   if(caseName==='isolate-2') {
    initFx(w.fx[0],'reverb',undefined,w.kind);Object.assign(w.fx[0].params,{predelay:199,preDivision:0,decay:.9,decayDivision:0});
   }
   if(caseName==='direct-aux')a.output=v.id;
   else if(caseName==='parallel')a.sends[0]={target:v.id,db:-12};
   else{a.output='none';a.sends[0]={target:v.id,db:0};}
   const graph=createRouter(c,c.destination);graph.rebuild(data);
   const source=c.createBufferSource(),input=c.createBuffer(2,1024,SR);input.getChannelData(0)[100]=.5;source.buffer=input;
   if(live){
    const an=c.createAnalyser(),buf=new Float32Array(1024);an.fftSize=buf.length;graph.node(v).post.connect(an);
    source.connect(graph.node(a).clipInput);source.start(c.currentTime+.05);
    let peak=0;for(let i=0;i<37;i++){await new Promise(r=>setTimeout(r,10));an.getFloatTimeDomainData(buf);for(const f of buf)peak=Math.max(peak,Math.abs(f));}
    await c.close();if(peak<1e-4)throw Error('Silent real-time aux');results.push({caseName,peak});return;
   }
   source.connect(graph.node(a).clipInput);source.start();
   const rendered=await c.startRendering(),ch=rendered.getChannelData(0);
   const dry=ch[100],wet=Array.from(ch.subarray(2400)).reduce((s,x)=>s+x*x,0)**.5;
   if(caseName==='parallel'?Math.abs(dry-.5)>1e-6:Math.abs(dry)>1e-7)throw Error(caseName+' dry '+dry);
   if(wet<1e-4)throw Error(caseName+' wet '+wet);
   const first=ch.findIndex(x=>Math.abs(x)>1e-7);
   if(caseName==='wet-delay'&&(first!==4900||Math.abs(ch[first]-.5)>1e-6))throw Error('Expected 100ms echo; got '+first+': '+ch[first]);
   a.clips=[{buffer:input,at:0,from:0,length:input.duration}];
   const end=sessionMixBounds(data),exported=await renderSessionMix(data,SR);
   if(end.tailEnd<=end.end||exported.length<4900||Math.abs(exported.getChannelData(0)[100]-dry)>1e-6)throw Error('Export route/tail mismatch');
   results.push({caseName,first,dry,wet,tail:end.tailEnd,exportFrames:exported.length});
   return ch;
  };
  const baseline=await run('wet-reverb');
  const isolated=await run('isolate-2');
  if(baseline.some((x,i)=>x!==isolated[i]))throw Error('Second reverb altered first');
  await run('direct-aux');await run('parallel');await run('wet-delay');await run('live-reverb');
  async function delayNetwork(serial,second){
   const a=d(1),b=d(2),v=d('aux-1','aux'),w=d('aux-2','aux'),m=d('main','main');
   const c=new OfflineAudioContext(2,SR,SR),graph=createRouter(c,c.destination);
   for(const [track,ms] of [[v,100],[w,175]]){initFx(track.fx[0],'dubdelay',undefined,track.kind);Object.assign(track.fx[0].params,{time:ms,division:0,feedback:50});}
   a.output='none';a.sends[0]={target:v.id,db:0};
   if(serial)v.output=w.id;
   if(second){b.output='none';b.sends[0]={target:w.id,db:0};}
   const strips=[m,a,b,v,w];graph.rebuild(strips);
   for(const [track,ch] of second?[[a,0],[b,1]]:[[a,0]]){
    const src=c.createBufferSource();src.buffer=c.createBuffer(2,1024,SR);src.buffer.getChannelData(ch)[100]=.5;
    src.connect(graph.node(track).clipInput);src.start();
   }
   const pcm=await c.startRendering(),L=pcm.getChannelData(0),R=pcm.getChannelData(1);
   const attack=arr=>arr.findIndex(x=>Math.abs(x)>1e-7);
   const near=(arr,i,expected)=>Math.abs(arr[i]-expected)<1e-6;
   if(serial){
    if(attack(L)!==13300||!near(L,13300,.5)||!near(L,18100,.25)||!near(L,21700,.25))throw Error('Serial delay timing/gain');
   }else if(attack(L)!==4900||!near(L,4900,.5)||!near(L,9700,.25)||second&&(attack(R)!==8500||!near(R,8500,.5)||!near(R,16900,.25)))throw Error('Separate delay timing/gain');
   results.push({caseName:serial?'serial delays':second?'two independent delays':'single delay reference',
    leftFirst:attack(L),rightFirst:attack(R),leftFirstGain:L[attack(L)],leftRepeatGain:L[serial?18100:9700],rightRepeatGain:R[16900]});
   return L;
  }
  const singleDelay=await delayNetwork(false,false),doubleDelay=await delayNetwork(false,true);
  if(singleDelay.some((x,i)=>x!==doubleDelay[i])){const dif=singleDelay.map((x,i)=>Math.abs(x-doubleDelay[i])),max=dif.reduce((a,b)=>Math.max(a,b),0);if(max>1e-7)throw Error('Second delay altered first: '+max+' at '+dif.indexOf(max)+' first vals '+singleDelay[dif.indexOf(max)]+' '+doubleDelay[dif.indexOf(max)]);}
  await delayNetwork(true,false);
  const a=d(1),v=d('aux-1','aux'),w=d('aux-2','aux'),m=d('main','main');
  const strips=[m,a,v,w];a.output=v.id;v.output=w.id;
  if(canRouteTrackOutput(w.id,v.id,strips)||canRouteAuxSend(w.id,v.id,strips))throw Error('Cycle validation failed');
  if(canRouteAuxSend(a.id,v.id,strips))throw Error('Output duplicates send');
  a.sends[0]={target:v.id,db:-10};if(resolveStripSends(strips).get(a.id)[0])throw Error('Imported duplicate send wired');
  const template=checkedTemplate(captureTemplate({tracks:[a],auxes:[v,w],buses:[],main:m,bpm:120,meter:'4/4'}));
  if(template.tracks[0].output!==v.id||template.auxes[0].output!==w.id||template.tracks[0].sends[0].target)throw Error('Output-to-Aux template lost routing');
  a.output='main';if(canRouteTrackOutput(a.id,v.id,strips))throw Error('Send duplicates output');
  w.sends[0]={target:v.id,db:0};if(resolveStripSends(strips).get(w.id)[0])throw Error('Corrupt send loop wired');
  w.output=v.id;if(resolveStripOutputs(strips).get(v.id)!=='main'||resolveStripOutputs(strips).get(w.id)!=='main')throw Error('Corrupt output loop wired');
  return results;
 },
};
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
    q=b.new_page(viewport={'width':1600,'height':1000})
    url=sys.argv[1].rstrip('/')+'/'
    script=q.request.get(url+'studio-muse-ready.js').text()+HOOKS
    q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=script))
    q.goto(url+'?view=mixer-console',wait_until='domcontentloaded')
    q.wait_for_function('!!globalThis.auxQa')
    bravo,aux,aux2=q.evaluate('auxQa.setup()')
    expect(q.get_by_role('button',name='Flip Alpha fader between channel and selected send')).to_be_visible()
    q.get_by_role('button',name='Flip Alpha fader between channel and selected send').click()
    slider=q.get_by_role('slider',name='Alpha Send A level')
    expect(slider).to_have_attribute('aria-valuenow','-18')
    slider.press('ArrowUp')
    assert q.evaluate('auxQa.state().find(d=>d.name==="Alpha").sends[0].db')>-18
    rect=slider.bounding_box();x=rect['x']+rect['width']/2;y=rect['y']+rect['height']/2
    old=float(slider.get_attribute('aria-valuenow'))
    q.mouse.move(x,y);q.mouse.down();q.mouse.move(x,y-48,steps=6);q.mouse.up()
    assert float(slider.get_attribute('aria-valuenow'))>old
    assert q.evaluate('auxQa.state().find(d=>d.name==="Alpha").gain')==1
    copied=float(slider.get_attribute('aria-valuenow'))
    q.get_by_role('button',name='Flip Alpha fader between channel and selected send').click()
    base=q.get_by_role('slider',name='Alpha channel volume');expect(base).to_have_attribute('aria-valuenow','0')
    base.press('ArrowDown')
    q.get_by_role('button',name='Flip Alpha fader between channel and selected send').click()
    assert abs(float(slider.get_attribute('aria-valuenow'))-copied)<.01
    def shift_drag(src,dst):
        a,c=src.bounding_box(),dst.bounding_box()
        q.keyboard.down('Shift');q.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2);q.mouse.down()
        q.mouse.move(c['x']+c['width']/2,c['y']+c['height']/2,steps=8);q.mouse.up();q.keyboard.up('Shift')
    shift_drag(q.get_by_role('button',name='Alpha patch Send A'),q.get_by_role('button',name='Bravo patch Send B'))
    tracks=q.evaluate('auxQa.state().filter(d=>d.name==="Alpha"||d.name==="Bravo")')
    assert tracks[0]['sends'][0]==tracks[1]['sends'][1] and tracks[0]['sends'][0]['target']==aux,tracks
    q.keyboard.press('Control+z')
    assert not q.evaluate('auxQa.state().find(d=>d.name==="Bravo").sends[1].target')
    shift_drag(q.get_by_role('button',name='Alpha insert 1',exact=True),q.get_by_role('button',name='Bravo insert 2',exact=True))
    tracks=q.evaluate('auxQa.state().filter(d=>d.name==="Alpha"||d.name==="Bravo")')
    assert tracks[0]['fx'][0]==tracks[1]['fx'][1] and tracks[0]['fx'][0]['type']=='reverb',tracks
    expect(q.locator('select[aria-label="Alpha output destination"] option[value="'+aux+'"]')).to_have_count(0)
    q.locator('select[aria-label="Alpha output destination"]').select_option(aux2,force=True)
    assert q.evaluate('auxQa.state().find(d=>d.name==="Alpha").output')==aux2
    print('PASS Flip keyboard and pointer, original gain preserved, Shift-drag send and insert, send undo, Output-to-Aux selector',flush=True)
    print(json.dumps(q.evaluate('auxQa.audioTests()')),flush=True)

import array,io,math,os,sys,wave,json
from playwright.sync_api import sync_playwright,expect
f=io.BytesIO(); a=array.array('h',(round(7000*math.sin(i*2*math.pi*317/48000)) for i in range(48000*12)))
with wave.open(f,'wb') as w:w.setparams((1,2,48000,0,'NONE',''));w.writeframes(a.tobytes())
hook='''
window.qaFx={
 setup(){const t=tracks.find(x=>x.clips.length);initFx(t.fx[0],'trim');t.fx[0].value=-6;initFx(t.fx[1],'reverb');t.fx[1].params.mix=1;t.fx[1].params.decay=2.4;t.fx[1].params.decayDivision=0;t.fx[1].params.preDivision=0;active=t.id;syncRouting();draw();this.t=t;},
 async monitor(){const code=`class Monitor extends AudioWorkletProcessor{process(inputs,outputs){const a=inputs[0],n=a[0]?.length||128;let sq=0;for(const ch of a)for(const v of ch)sq+=v*v;(this.rows??=[]).push([currentFrame,n,Math.sqrt(sq/Math.max(1,n*a.length))]);if(this.rows.length===8){this.port.postMessage(this.rows);this.rows=[];}for(const ch of outputs[0])ch.fill(0);return true}}registerProcessor('qa-latency-monitor',Monitor)`;const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));await audio.audioWorklet.addModule(u);URL.revokeObjectURL(u);const n=new AudioWorkletNode(audio,'qa-latency-monitor');master.connect(n);n.connect(audio.destination);this.rows=[];n.port.onmessage=e=>this.rows.push(...e.data);this.node=n;},
 change(){this.changed=audio.currentTime;this.t.fx[0].value=6;syncRackRouting(this.t,0);},
 reverb(){this.reverbAt=performance.now();this.t.fx[1].params.decay=4.1;syncRackRouting(this.t,1);},
 stats(){let pre=this.rows.filter(r=>r[0]/audio.sampleRate<this.changed&&r[0]/audio.sampleRate>this.changed-.15),post=this.rows.filter(r=>r[0]/audio.sampleRate>=this.changed),avg=a=>a.reduce((s,r)=>s+r[2],0)/a.length,base=avg(pre),idx=post.findIndex((r,i)=>i+3<post.length&&post.slice(i,i+3).every(r=>r[2]>base*2.5));return {base,final:avg(post.slice(-30)),changeMs:idx<0?null:(post[idx][0]/audio.sampleRate-this.changed)*1000,gaps:post.slice(1).filter((r,i)=>r[0]!==post[i][0]+post[i][1]).length,blocks:post.length};}
};
'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-webgl'])
 for url in sys.argv[1:]:
  url=url.rstrip('/')+'/'
  q=b.new_page(viewport={'width':1024,'height':768});q.add_init_script('''window.qaConvs=[];const setter=Object.getOwnPropertyDescriptor(ConvolverNode.prototype,'buffer');Object.defineProperty(ConvolverNode.prototype,'buffer',{get:setter.get,set(v){qaConvs.push([performance.now(),v.length]);setter.set.call(this,v)}});const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer?.duration===12)window.qaStarted=performance.now();return start.apply(this,args)};''')
  q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(content_type='text/javascript',body=q.request.get(url+'studio-muse-ready.js').text()+hook))
  q.goto(url);q.locator('#import').set_input_files({'name':'tone.wav','mimeType':'audio/wav','buffer':f.getvalue()});expect(q.locator('#tracks .clip')).to_have_count(1);expect(q.locator('#importBtn')).to_have_text('Import',timeout=15000)
  q.evaluate('qaFx.setup()');q.locator('#play').click();q.wait_for_timeout(400);q.evaluate('qaFx.monitor()');q.wait_for_timeout(350)
  # Real audio still renders, but drawing/RAF callbacks may be delayed by heavy visual work.
  q.evaluate('''()=>{const original=requestAnimationFrame;window.requestAnimationFrame=fn=>setTimeout(()=>original(fn),160);qaFx.change()}''');q.wait_for_timeout(650)
  stats=q.evaluate('qaFx.stats()');q.evaluate('qaFx.reverb()');q.wait_for_timeout(650);rv=q.evaluate('''()=>qaConvs.filter(x=>x[0]>=qaFx.reverbAt).map(x=>x[0]-qaFx.reverbAt)''')
  q.locator('#play').click();q.wait_for_timeout(300);hot=[]
  for i in range(3):
   q.evaluate("document.querySelector('#play').addEventListener('click',()=>window.qaPress=performance.now(),{once:true,capture:true})");q.locator('#play').click();q.wait_for_timeout(350);hot.append(q.evaluate('qaStarted-qaPress'));q.locator('#play').click();q.wait_for_timeout(300)
  print(json.dumps({'url':url,'audio':stats,'reverbCommitMs':rv,'hotScheduleMs':hot}),flush=True);q.close()
 b.close()

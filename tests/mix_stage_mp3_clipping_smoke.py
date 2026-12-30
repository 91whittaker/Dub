"""Verify fixed-gain MP3 export refuses over-full-scale samples; WAV preserves them."""
import json,os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 pg=b.new_page();pg.goto(sys.argv[1])
 result=pg.evaluate("""async()=>{
 const {stripData}=await import('./routing-build407.js');
 const {exportSession}=await import('./audio-export-build352.js');
 const {sessionMixBounds,renderSessionMix}=await import('./session-mix-build352.js');
 const rate=48000;
 const build=(amp)=>{const t=stripData('t','T','track'),m=stripData('main','Master','main');
 t.gain=m.gain=1;t.format='stereo';const b=new AudioBuffer({length:4800,sampleRate:rate,numberOfChannels:2});
 for(let c=0;c<2;c++)b.getChannelData(c).fill(amp);
 t.clips=[{at:0,buffer:b}];t.fx[0]={type:'delay',on:true,value:0};return [t,m];};
 const options=(format,mode='mix')=>({mode,format,speed:1,rate});
 let clipped={},good={};
 for(const mode of ['mix','stems']){
  try{await exportSession(build(1.585),options('mp3',mode));clipped[mode]='NO WARNING';}catch(e){clipped[mode]=e.message}
  good[mode]=(await exportSession(build(.5),options('mp3',mode))).blob.size;
 }
 const route=build(1.585);
 const wav=await exportSession(route,options('wav')),v=new DataView(await wav.blob.arrayBuffer());
 const bounds=sessionMixBounds(route),rendered=await renderSessionMix(route,rate);
 return {clipped,good,wavPeak:v.getFloat32(44,true),frames:rendered.length,bounds};
 }""");print(json.dumps(result))
 assert all('MP3 would clip' in s and 'Nothing was exported' in s for s in result['clipped'].values()),result
 assert all(x>0 for x in result['good'].values()),result
 assert abs(result['wavPeak']-1.585)<1e-6,result
 assert result['frames']==4800 and result['bounds']['tailEnd']==result['bounds']['end'],result

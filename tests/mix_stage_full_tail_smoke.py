"""Browser regression for preserving full FX tails under export capacity."""
import json
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),
        args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    page = browser.new_page()
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    page.on("console", lambda msg: print(msg.text,file=sys.stderr,flush=True))
    evidence = page.evaluate("""async withMp3=>{
      const {stripData}=await import('./routing-build407.js');
      const {sessionMixBounds,renderSessionMix}=await import('./session-mix-build352.js');
      const {exportSession}=await import('./audio-export-build352.js');
      const results=[];
      const expect=(ok,str,value)=>{if(!ok)throw Error(str+': '+JSON.stringify(value));};
      const db=x=>20*Math.log10(x);
      function fixture(rate,count,feedback,wetLevel){
        const buf=new OfflineAudioContext(2,1,rate).createBuffer(2,rate/100,rate);
        buf.getChannelData(0)[0]=.25;
        const t=stripData(1,'Tail Test','track'),m=stripData('main','Master','main');
        t.gain=1;t.clips=[{buffer:buf,at:0}];t.format='stereo';t.tempoBpm=30;m.gain=1;m.output=null;
        const make=(dryLevel)=>({type:'dubdelay',on:true,params:{time:1500,division:7,feedback,wetLevel,dryLevel,tone:20000,lowDamp:0}});
        const auxes=[];
        if(count===1)t.fx[0]=make(100);
        else{
          t.output='none';let last=t;
          for(let i=0;i<count;i++){
            const a=stripData('a'+i,'Aux '+i,'aux');a.gain=1;a.tempoBpm=30;a.fx[0]=make(0);
            last.sends[0]={target:a.id,db:0};if(last.kind==='aux')last.output='none';
            auxes.push(a);last=a;
          }
        }
        return [t,...auxes,m];
      }
      function samplesFromWav(blob){
        return blob.arrayBuffer().then(buffer=>({
          buffer,v:new DataView(buffer),
          frame(n,c=0){return this.v.getFloat32(44+(n*2+c)*4,true)},
          frames(){return this.v.getUint32(40,true)/8}
        }));
      }
      const params=(rate,format='wav',mode='mix',speed=1)=>({rate,format,mode,speed});
      const long=fixture(48000,1,85,200),b=sessionMixBounds(long),rendered=await exportSession(long,params(48000));
      const wav=await samplesFromWav(rendered.blob),afterCap=wav.frame(92*48000);
      const terminal=wav.frame(228*48000);
      expect(wav.frames()===10944480&&Math.abs(afterCap-.5*.85**22)<5e-8&&Math.abs(terminal-.5*.85**56)<2e-9&&wav.frame(92*48000,1)===0,
        'full float WAV', {frames:wav.frames(),afterCap,terminal});
      results.push({name:'single delay 48 kHz float WAV',bounds:b,frames:wav.frames(),afterCap,afterCapDb:db(afterCap),terminal,WavSize:rendered.blob.size});
      console.log(JSON.stringify(results.at(-1)));
      const fit96=fixture(96000,2,50,100),mult=await renderSessionMix(fit96,96000),ml=mult.getChannelData(0);
      const sample=ml[92*96000],expected=.25*22*.5**21;
      expect(mult.length===9984960&&Math.abs(sample-expected)<2e-10&&mult.getChannelData(1)[92*96000]===0,
        '96 kHz powered serial sends', {frames:mult.length,sample,expected});
      results.push({name:'two active Aux sends 96 kHz',bounds:sessionMixBounds(fit96),frames:mult.length,sample,expected});
      console.log(JSON.stringify(results.at(-1)));
      const fit48=fixture(48000,2,70,100),multi=await renderSessionMix(fit48,48000),m=multi.getChannelData(0);
      const multiAfter=m[92*48000],target=.25*22*.7**21;
      expect(multi.length===9600480&&Math.abs(multiAfter-target)<3e-8,'two active Aux sends', {frames:multi.length,multiAfter,target});
      results.push({name:'two active Aux sends 48 kHz',bounds:sessionMixBounds(fit48),frames:multi.length,multiAfter,target});
      console.log(JSON.stringify(results.at(-1)));
      for(const [rate,tr,speed,stage] of [[96000,fixture(96000,1,85,200),1,'96k WAV'],[96000,fixture(96000,2,70,100),2,'96k intermediate'],[48000,fit48,.5,'48k speed']]){
        let message='';try{await exportSession(tr,params(rate,'wav','mix',speed));}catch(e){message=e.message;}
        expect(/128 MiB.*effect tails.*Nothing was exported or shortened/.test(message),'explicit capacity error',message);
        results.push({name:stage,message});
      }
      const raw=await exportSession(long,params(48000,'wav','stems'));
      const zip=new DataView(await raw.blob.arrayBuffer());
      const entryOffset=30+zip.getUint16(26,true)+zip.getUint16(28,true);
      const stemFrames=zip.getUint32(entryOffset+40,true)/8;
      const stemStart=zip.getFloat32(entryOffset+44,true);
      expect(stemFrames===480&&stemStart===.25,'raw stem unaffected',{stemFrames,stemStart});
      results.push({name:'raw stereo stem unchanged',stemFrames,stemStart});
      if(withMp3){
        const mp3=await exportSession(long,params(96000,'mp3'));
        const pcm=await (new OfflineAudioContext(2,1,48000)).decodeAudioData(await mp3.blob.arrayBuffer());
        const y=pcm.getChannelData(0),lo=92*48000-2500,hi=92*48000+4500;
        let peak=0;for(let i=lo;i<hi;i++)peak=Math.max(peak,Math.abs(y[i]));
        expect(pcm.duration>=228&&peak>.002,'MP3 full tail',{duration:pcm.duration,peak});
        results.push({name:'MP3 tail (uses supported 48 kHz encode rate)',duration:pcm.duration,post90Peak:peak,size:mp3.blob.size});
      }
      return results;
    }""", "--mp3" in sys.argv)
    print(json.dumps(evidence,indent=2))

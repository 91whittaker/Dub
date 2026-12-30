// Fixed native VST3 test. Does not add an insert, read selection, or alter mix audio.
export function makeVst3TestPilot(){
 const root='/mix-stage/api/vst3-test';
 let dlg=null,busy=false,objectUrl=null,revision=0;
 function open(returnFocus){
  if(!dlg){
   dlg=document.createElement('dialog');dlg.className='export-dialog';dlg.id='dub-vst3-test-dialog';dlg.setAttribute('aria-labelledby','dub-vst3-test-title');
   dlg.innerHTML='<div class="mixhead"><h2 id="dub-vst3-test-title">Dub · VST3 Test</h2><form method="dialog"><button value="close">Close</button></form></div><div class="outputbody"><p>Temporary first-party native VST3 test. This is an offline synthetic probe, not a live browser insert. It neither reads track audio nor changes the selected insert.</p><p>Half-gain fixture · 48 kHz · 0.5 seconds · no uploaded audio.</p><button type="button" data-vst3-run disabled>Run native VST3 test</button><p data-vst3-result role="status">Checking availability…</p><pre data-vst3-evidence hidden></pre><button type="button" data-vst3-audition hidden>Audition native output</button><audio data-vst3-audio controls hidden preload="none"></audio></div>';
   document.body.append(dlg);
   const run=dlg.querySelector('[data-vst3-run]'),result=dlg.querySelector('[data-vst3-result]'),evidence=dlg.querySelector('[data-vst3-evidence]'),audition=dlg.querySelector('[data-vst3-audition]'),audio=dlg.querySelector('[data-vst3-audio]');
   function clearAudio(){audio.pause();audio.removeAttribute('src');audio.load();audio.hidden=audition.hidden=true;if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null;}
   dlg.addEventListener('close',()=>{revision++;clearAudio();});
   dlg.refreshVst3=async()=>{
    const current=++revision;run.disabled=true;result.textContent='Checking availability…';evidence.hidden=true;clearAudio();
    try{
     const r=await fetch(root+'/state',{cache:'no-store'}),s=await r.json();
     if(current!==revision)return;
     if(!r.ok||!s.available){result.textContent='Native VST3 tester is unavailable on this deployment. No live VST3 insert is supported.';return;}
     result.textContent='Native '+s.mode+' test ready. No session audio will be used.';run.disabled=busy;
    }catch{if(current===revision)result.textContent='Native VST3 tester is unavailable.';}
   };
   run.onclick=async()=>{
    if(busy)return;busy=true;const current=revision;run.disabled=true;result.textContent='Running fixed native VST3 render…';evidence.hidden=true;clearAudio();
    const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),20000);
    try{
     const r=await fetch(root+'/run',{method:'POST',headers:{'X-Dub-VST3-Test':'1'},cache:'no-store',signal:abort.signal}),data=await r.json();
     if(!r.ok||data.status!=='passed'||!Array.isArray(data.reports)||data.reports[0]?.factory!=='Dub QA half-gain')throw Error();
     if(current!==revision)return;
     result.textContent='Native VST3 test passed. No insert was added.';
     evidence.textContent=[data.engine,...data.reports.map(r=>r.factory+' · 48 kHz / '+r.frames+' frames\nInput peaks L/R '+r.inputPeak.map(n=>n.toFixed(6)).join(' / ')+'\nMeasured output L/R '+r.outputPeak.map(n=>n.toFixed(6)).join(' / ')+(r.sampleMaxError!==undefined?'\nMax sample error '+r.sampleMaxError:''))].join('\n\n');
     evidence.hidden=false;
     if(typeof data.audioWavBase64==='string'&&data.audioWavBase64.length===256060){
      const raw=Uint8Array.from(atob(data.audioWavBase64),c=>c.charCodeAt(0));objectUrl=URL.createObjectURL(new Blob([raw],{type:'audio/wav'}));audition.hidden=false;
     }
    }catch{if(current===revision)result.textContent='Native VST3 test failed or is unavailable. No insert was added.';}
    finally{clearTimeout(timeout);busy=false;if(current===revision)run.disabled=false;else if(dlg.open)void dlg.refreshVst3();}
   };
   audition.onclick=()=>{if(!objectUrl)return;audio.src=objectUrl;audio.hidden=false;void audio.play().catch(()=>{result.textContent='Use the audio play control to audition the native output.';});};
  }
  dlg.onclose=()=>{if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});};
  if(!dlg.open){dlg.showModal();void dlg.refreshVst3();}
 }
 return {open};
}

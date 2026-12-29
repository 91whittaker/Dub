export function resolvedPrintInput(rows,destination,resolveOutputs){
 const effective=resolveOutputs(rows),sources=rows.filter(d=>d.id!==destination.id&&effective.get(d.id)===destination.id);
 return {kind:sources.length?'route':'mic',sources,channels:destination.format==='mono'?1:2,label:sources.length===1?sources[0].name:sources.length>1?'Routed mix ('+sources.length+')':'Mic'};
}
export function attachPrintInput(ctx,router,sources,capture,channels){
 const tap=ctx.createGain(),silent=ctx.createGain(),alignment=router.alignment?.();
 const playback=alignment?.outputSamples??0;
 const taps=sources.map(s=>({post:router.node(s).post,samples:alignment?.byStrip.get(s.id)?.postSamples??0}));
 const end=Math.max(playback,...taps.map(t=>t.samples));
 tap.channelCount=channels;tap.channelCountMode='explicit';tap.channelInterpretation='speakers';silent.gain.value=0;
 for(const t of taps){
  const samples=end-t.samples;
  if(samples>0){t.delay=ctx.createDelay(samples/ctx.sampleRate+.001);t.delay.delayTime.value=samples/ctx.sampleRate;t.post.connect(t.delay);t.delay.connect(tap);}
  else t.post.connect(tap);
 }
 function disconnect(){for(const t of taps){t.post.disconnect(t.delay??tap);t.delay?.disconnect();}tap.disconnect();capture.disconnect();silent.disconnect();}
 tap.connect(capture);capture.connect(silent);silent.connect(ctx.destination);
 return {tap,silent,extraSamples:end-playback,disconnect};
}

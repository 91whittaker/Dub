export function resolvedPrintInput(rows,destination,resolveOutputs){
 const effective=resolveOutputs(rows),sources=rows.filter(d=>d.id!==destination.id&&effective.get(d.id)===destination.id);
 return {kind:sources.length?'route':'mic',sources,channels:destination.format==='mono'?1:2,label:sources.length===1?sources[0].name:sources.length>1?'Routed mix ('+sources.length+')':'Mic'};
}
export function attachPrintInput(ctx,router,sources,capture,channels){
 const tap=ctx.createGain(),silent=ctx.createGain(),outputs=sources.map(s=>router.node(s).post);
 tap.channelCount=channels;tap.channelCountMode='explicit';tap.channelInterpretation='speakers';silent.gain.value=0;
 function disconnect(){for(const post of outputs)post.disconnect(tap);tap.disconnect();capture.disconnect();silent.disconnect();}
 for(const post of outputs)post.connect(tap);tap.connect(capture);capture.connect(silent);silent.connect(ctx.destination);
 return {tap,silent,disconnect};
}

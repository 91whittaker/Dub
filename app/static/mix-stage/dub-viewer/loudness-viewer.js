// The chart consumes calibrated measured LUFS windows from the existing
// session renderer; no waveform inference, normalization or synthetic values.
(()=>{
 const MIN=-60,MAX=0,TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const fmt=t=>{const s=Math.max(0,Math.floor(Number(t)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
 const exact=t=>fmt(t)+'.'+Math.floor((Number(t)||0)*10+1e-6)%10;
 const num=n=>Number.isFinite(n)?n.toFixed(1).replace('-','−'):'—';
 const lufsLabel=n=>Number.isFinite(n)&&n<-100?'≤−100':num(n);
 const color=(kind,v)=>{
   const palette=kind==='blue'?'blue':kind==='warm'?'warm':kind==='heat'?'heat':'rainbow';
   // Geometry remains -60..0 LUFS, but pigment uses the same absolute
   // numeric palette ruler as Listening Mode, so a value has one color.
   const floor=globalThis.DubListeningHD?.DB_FLOOR??-83;
   const db=MIN+clamp(v)*(MAX-MIN),level=clamp((db-floor)/-floor);
   const c=globalThis.DubListeningHD?.color(palette,level)??[48,145,200];
   return 'rgb('+c.join(',')+')';
 };
 const unit=db=>clamp((db-MIN)/(MAX-MIN));
 function mount(root,{history,seek,clock,theme}){
  const panel=document.createElement('section');panel.id='dubLoudnessView';panel.hidden=true;panel.setAttribute('aria-label','Whole-song loudness');
  panel.innerHTML=`<div class="dloud-head"><div class="dloud-title"><strong>Loudness · Whole song</strong><small>Measured master mix · circular waterfall</small></div><div class="dloud-controls"><label>Window <select id="dubLoudnessWindow" aria-label="Loudness measurement window"><option value="m">Momentary · 400 ms</option><option value="s">Short-term · 3 s</option></select></label><div class="dloud-reference"><label>Reference <select id="dubLoudnessTarget" aria-label="Loudness reference" title="Playback normalization references, not mandatory mastering levels"><optgroup label="Playback references"><option value="spotify">Spotify · −14</option><option value="youtube">YouTube · ≈−14</option><option value="apple">Apple Music / iTunes · ≈−16</option><option value="spotify-loud">Spotify Loud · −11</option><option value="spotify-quiet">Spotify Quiet · −19</option></optgroup><optgroup label="Basic reference levels"><option value="-14" selected>−14 LUFS</option><option value="-16">−16 LUFS</option><option value="-18">−18 LUFS</option><option value="-23">EBU R128 · −23</option><option value="custom">Custom</option><option value="off">Off</option></optgroup></select></label><label id="dubLoudnessCustomWrap" hidden><input id="dubLoudnessCustom" type="number" min="-60" max="0" step=".1" value="-14" inputmode="decimal" aria-label="Custom integrated LUFS reference"> LUFS</label></div><button id="dubLoudnessRefresh" type="button">Analyze</button><div class="dloud-zoom" aria-label="Time zoom"><button id="dubLoudnessZoomOut" type="button" aria-label="Zoom out in time">−</button><button id="dubLoudnessZoomIn" type="button" aria-label="Zoom in on time">+</button><button id="dubLoudnessFull" type="button">Full song</button><button id="dubLoudnessFollow" type="button" aria-pressed="true" title="Keep the current playback position visible">Follow</button></div></div></div>
  <div class="dloud-body"><div class="dloud-plot"><canvas id="dubLoudnessChart" aria-hidden="true"></canvas><canvas id="dubLoudnessCursor" tabindex="0" role="slider" aria-label="Rotate by dragging, pinch to zoom time, tap to seek in loudness history" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="0:00"></canvas></div>
   <aside class="dloud-live-meters" aria-label="Live master meters"><span class="dloud-live-scale" aria-hidden="true"><b>0</b><b>−30</b><b>−60</b></span><label><b>dBFS</b><span id="dubLoudnessLivePeakRail" class="dloud-live-rail" role="meter" aria-label="Current sample peak dBFS" aria-valuemin="-60" aria-valuemax="0" aria-valuenow="-60" aria-valuetext="No reading"><i></i></span><output id="dubLoudnessLivePeak">—</output></label><label><b>LUFS</b><span id="dubLoudnessLiveLufsRail" class="dloud-live-rail" role="meter" aria-label="Momentary loudness LUFS" aria-valuemin="-60" aria-valuemax="0" aria-valuenow="-60" aria-valuetext="No reading"><i></i></span><output id="dubLoudnessLiveLufs">—</output></label></aside>
   <aside class="dloud-readouts"><h3>At playhead <output id="dubLoudnessTime">0:00</output></h3>
   <div class="dloud-stat"><span>Momentary · 400 ms</span><output id="dubLoudnessM">—</output><small>LUFS</small><div class="dloud-meter"><i id="dubLoudnessMBar"></i></div></div>
   <div class="dloud-stat"><span>Short-term · 3 s</span><output id="dubLoudnessS">—</output><small>LUFS</small><div class="dloud-meter"><i id="dubLoudnessSBar"></i></div></div>
   <div class="dloud-stat"><span>Whole song · Integrated</span><output id="dubLoudnessI">—</output><small>LUFS</small><small id="dubLoudnessIntegratedDelta" title="Integrated loudness compared with reference; not an automatic gain change">—</small></div>
   <div class="dloud-highest"><span class="dloud-small" id="dubLoudnessPeak">Loudest window —</span><button id="dubLoudnessPeakSeek" type="button" disabled>Go to peak</button></div>
   <div class="dloud-live"><h3>Live master</h3><div><span class="dloud-small">Momentary</span><output id="dubLoudnessLiveM">—</output></div><div><span class="dloud-small">Short-term</span><output id="dubLoudnessLiveS">—</output></div><div><span class="dloud-small">True peak</span><output id="dubLoudnessLiveTP">—</output></div></div></aside></div>
   <div class="dloud-foot"><div class="dloud-seekline"><span>0:00</span><input id="dubLoudnessSeek" type="range" min="0" max="0" value="0" step=".1" aria-label="Seek in loudness history" disabled><output id="dubLoudnessEnd">0:00</output></div>
   <div class="dloud-keyline"><span class="dloud-key">≤−60 <i></i> 0 LUFS</span><span id="dubLoudnessLegend">Outward = LUFS · rising turn = time · dashed gap = no reading</span><span id="dubLoudnessDelta">Reference −14 LUFS</span></div><div id="dubLoudnessStatus" class="dloud-state" role="status">Choose audio to measure the whole mix.</div></div>`;
  root.append(panel);
  const el=id=>panel.querySelector('#dubLoudness'+id),chart=el('Chart'),cursor=el('Cursor'),g=chart.getContext('2d'),cg=cursor.getContext('2d');
  const metric=el('Window'),target=el('Target'),range=el('Seek'),status=el('Status'),refresh=el('Refresh');
  const custom=el('Custom'),customWrap=el('CustomWrap'),presets={spotify:-14,youtube:-14,apple:-16,'spotify-loud':-11,'spotify-quiet':-19};
  const checkedCustom=()=>custom.value.trim()!==''&&Number.isFinite(custom.valueAsNumber)&&custom.valueAsNumber>=MIN&&custom.valueAsNumber<=MAX?custom.valueAsNumber:null;
  const referenceDb=()=>target.value==='off'?null:target.value==='custom'?checkedCustom():presets[target.value]??(Number.isFinite(Number(target.value))?Number(target.value):null);
  function syncReference(){customWrap.hidden=target.value!=='custom';custom.setAttribute('aria-invalid',String(target.value==='custom'&&checkedCustom()===null));panel.dataset.reference=referenceDb()??'';panel.dataset.referencePreset=target.value;}
  try{const saved=localStorage.getItem('dub-loudness-reference-preset');if([...target.options].some(o=>o.value===saved))target.value=saved;const stored=localStorage.getItem('dub-loudness-custom-reference');if(stored!==null&&Number.isFinite(Number(stored))&&Number(stored)>=MIN&&Number(stored)<=MAX)custom.value=stored;}catch{}
  syncReference();
  const difference=(value,reference)=>Math.abs(value-reference)<.05?'on target':Math.abs(value-reference).toFixed(1)+' LU '+(value>reference?'above':'below');
  let lastLiveDraw=-Infinity,lastLiveFrame=null;
  let data=null,visible=false,pending=false,requestId=0,state='empty',lastReason='',timer=0,lastAttempt=-Infinity,lastDraw=-Infinity,lastStatusCheck=-Infinity,lastTime=-Infinity,geometry=null,hot=null,pointer=null,rangeDragging=false,palette='rainbow';
  let yaw=-.7,pitch=.56,windowStart=0,windowSpan=1,following=true,gesture=null,contacts=new Map(),gestureFrame=0;
  const redraw=()=>{if(!gestureFrame)gestureFrame=requestAnimationFrame(()=>{gestureFrame=0;drawBase();});};
  const css=(node,key,value)=>node.style.setProperty(key,value);
  function updateRamp(){const stops=Array.from({length:61},(_,i)=>color(palette,i/60)).join(',');css(panel,'--meter-ramp','linear-gradient(90deg,'+stops+')');css(panel,'--live-meter-ramp','linear-gradient(to top,'+stops+')');}
  updateRamp();
  function currentDuration(){return Math.max(0,Number(data?.duration??clock().duration)||0)}
  function label(state,v){return state==='silence'?'−∞':state==='measured'?lufsLabel(v):'—'}
  function getRow(t){
   if(data?.status==='partial'&&t>data.coverageSeconds+1e-6)return null;
   const rows=data?.rows??[];let lo=0,hi=rows.length;
   while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].t<=t+.000001)lo=mid+1;else hi=mid;}
   const row=rows[lo-1];
   if(data?.live&&row&&t>row.t+1e-6&&rows[lo]?.cellStart>t+1e-6)return null;
   return row&&t-row.t<=(data.hopSeconds??.1)+.00001?row:null;
  }
  function setMeter(name,row,key){const st=row?.[key+'State'],value=row?.[key];el(name).textContent=label(st,value);el(name).title=Number.isFinite(value)?num(value)+' LUFS':'';const meter=el(name+'Bar');css(meter,'--level',st==='measured'?(100*unit(value))+'%':'0%');css(meter,'--meter-ink',color(palette,unit(value??MIN)));}
  function updateNumbers(t,now){
   el('Time').textContent=exact(t);range.value=String(t);cursor.setAttribute('aria-valuenow',String(t));cursor.setAttribute('aria-valuetext',exact(t));
   const row=getRow(t);setMeter('M',row,'m');setMeter('S',row,'s');el('I').textContent=label(data?.integratedState,data?.integrated);
   const reference=referenceDb(),value=row?.[metric.value],measured=row?.[metric.value+'State']==='measured';
   const approximate=['youtube','apple'].includes(target.value)?'≈':'';
   el('Delta').textContent=target.value==='off'?'Reference off':reference===null?'Enter −60 to 0 LUFS':(approximate?'Approx. reference ':'Reference ')+num(reference)+' LUFS'+(measured&&Number.isFinite(value)?' · '+(metric.value==='m'?'M ':'S ')+difference(value,reference):'');
   const integrated=data?.integrated;
   el('IntegratedDelta').textContent=reference!==null&&data?.integratedState==='measured'&&Number.isFinite(integrated)?'I · '+difference(integrated,reference):'—';
   el('IntegratedDelta').title=reference!==null?'Integrated difference from '+approximate+num(reference)+' LUFS. Reference only; does not change playback or export.':'No reference selected';
   for(const [key,rail,out,unitName] of [['peak','LivePeakRail','LivePeak','dBFS'],['m','LiveLufsRail','LiveLufs','LUFS']]){
    const value=now.running?now.live?.[key]:null,measured=Number.isFinite(value),db=measured?Math.max(MIN,Math.min(MAX,value)):MIN,node=el(rail);
    css(node,'--fill',((db-MIN)/(MAX-MIN)*100)+'%');node.setAttribute('aria-valuenow',String(db));
    node.setAttribute('aria-valuetext',measured?num(value)+' '+unitName:'No reading');el(out).textContent=measured?num(value):'—';
   }
   for(const [key,out] of [['m','LiveM'],['s','LiveS'],['tp','LiveTP']]){const value=now.running?now.live?.[key]:null;el(out).textContent=Number.isFinite(value)?num(value)+(key==='tp'?' dBTP':' LUFS'):'—';}
  }
  function bounds(){const dur=currentDuration(),seekable=Math.min(dur,Math.max(0,Number(data?.seekableDuration??clock().duration)||0));range.max=String(seekable);range.disabled=seekable<=0;cursor.setAttribute('aria-valuemax',String(seekable));el('End').textContent=fmt(seekable);return seekable}
  function changeStatus(kind,reason=''){state=kind;lastReason=reason;
   status.textContent=kind==='loading'?'Measuring the full routed master mix…':(kind==='ready'||kind==='partial')?(reason||'Whole song measured · 100 ms time cells; values end at their actual measurement time.'):(reason||'Choose audio to measure the whole mix.');
   refresh.disabled=pending;refresh.textContent=pending?'Analyzing…':kind==='ready'?'Re-analyze':'Analyze';
   panel.dataset.analysis=kind;if(!data&&visible)drawBase();
  }
  function clearData(){data=null;hot=null;el('Peak').textContent='Loudest window —';el('PeakSeek').disabled=true;drawBase();}
  async function request(force=false){
   if(!visible||pending||!history)return;
   const now=clock(),stamp=performance.now();
   if(!force&&stamp-lastAttempt<900)return;
   lastAttempt=stamp;const id=++requestId;pending=true;changeStatus('loading');
   try{
    const showPartial=result=>{
     if(!visible||id!==requestId||result?.status!=='partial'||result.isCurrent&&!result.isCurrent()||data?.live&&clock().running)return;
     data=result;changeStatus('partial',result.reason);drawBase();bounds();sync(true);
    };
    const result=await history(showPartial);
    if(!visible||id!==requestId)return;
    pending=false;
    if(result?.status==='ready'&&(!result.isCurrent||result.isCurrent())){
     data=result;changeStatus('ready',result.source+' · measured '+(result.hopSeconds*1000).toFixed(0)+' ms time cells'+(result.duration>result.seekableDuration+.01?' · measured FX tail is beyond editable timeline':'')+(result.integratedReason?' · '+result.integratedReason:''));drawBase();bounds();sync(true);return;
    }
    if(result?.status==='partial'&&(!result.isCurrent||result.isCurrent())){showPartial(result);return;}
    if(data?.live&&clock().running)return;
    clearData();changeStatus(result?.status??'unavailable',result?.reason??'Loudness analysis is unavailable.');
   }catch(_){if(id!==requestId||!visible)return;pending=false;clearData();changeStatus('unavailable','Could not analyze this mix. Try Analyze while stopped.');}
   finally{if(id===requestId){pending=false;refresh.disabled=false;}}
  }
  // One complete turn spans the selected time range. Radius is calibrated
  // LUFS; the helix rises with time to distinguish the first and last window.
  // All geometry uses measured 100 ms cells, never interpolated across gaps.
  function drawBase(){
   if(!visible||!g)return;
   const rect=chart.getBoundingClientRect();if(rect.width<10||rect.height<10)return;
   const d=Math.min(2,devicePixelRatio||1),w=rect.width,h=rect.height;
   for(const c of [chart,cursor]){const W=Math.round(w*d),H=Math.round(h*d);if(c.width!==W)c.width=W;if(c.height!==H)c.height=H;}
   const dark=theme()!=='pearl',ink=dark?'#d9e7f1':'#273f53',grid=dark?'#64748b70':'#6f8aa05f',subtle=dark?'#a0afc0':'#60798e';
   const cp=Math.cos(pitch),sp=Math.sin(pitch),length=.85*(1+Math.min(1.8,Math.log2(1/windowSpan)*.48));
   const scale=Math.max(12,Math.min((w-38)/2.2,(h-55)/Math.max(2,2*sp+length*cp))),cx=w/2,cy=h/2+7;
   const project=(t,z=0)=>{const a=t*TAU+yaw-Math.PI/2,r=.13+.87*clamp(z),x=r*Math.cos(a),depth=r*Math.sin(a),height=(t-.5)*length;return [cx+x*scale,cy+(depth*sp-height*cp)*scale,depth*cp+height*sp];};
   const line=(a,b)=>{g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();};
   const path=(pts,close=false)=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));if(close)g.closePath();};
   const curve=(a,b,z)=>{const n=Math.max(2,Math.ceil((b-a)*180));path(Array.from({length:n+1},(_,i)=>project(a+(b-a)*i/n,z)));g.stroke();};
   const timeLabel=t=>currentDuration()>=60?fmt(t):exact(t);
   g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);g.lineWidth=.8;g.strokeStyle=grid;
   for(const db of [-60,-48,-36,-24,-12,0])curve(0,1,unit(db));
   // Sparse time spokes and an explicit radial ruler, independent of palette.
   const dur=currentDuration(),begin=dur*windowStart,end=dur*(windowStart+windowSpan),span=Math.max(.0001,end-begin),rows=data?.rows??[],key=metric.value,hop=data?.hopSeconds??.1;
   const toTurn=t=>(t-begin)/span;
   for(let i=0;i<=4;i++){const q=i/4;line(project(q,0),project(q,1));}
   const refs=[],cells=[],unknown=[];hot=null;let covered=begin;
   for(let ri=0;ri<rows.length;ri++){
    const row=rows[ri],st=row[key+'State'],v=row[key];
    if(st==='measured'&&Number.isFinite(v)&&(!hot||v>hot.v))hot={v,t:row.t};
    const a=Math.max(begin,rows[ri-1]?.t??row.t-hop,data?.live?(row.cellStart??row.t-hop):row.t-hop),b=Math.min(end,row.t);
    if(!(b>a))continue;
    if(a>covered+1e-8)unknown.push([toTurn(covered),toTurn(a)]);covered=Math.max(covered,b);
    const u=clamp(toTurn(a)),vtime=clamp(toTurn(b));
    if(st==='measured'&&Number.isFinite(v)){
     const z=unit(v),q=[project(u,0),project(u,z),project(vtime,z),project(vtime,0)];
     cells.push({a:u,b:vtime,z,v,t:row.t,points:q,depth:q.reduce((sum,p)=>sum+p[2],0)/4});
    }else if(st==='silence')refs.push([u,vtime]);else unknown.push([u,vtime]);
   }
   if(dur>0&&covered<end-1e-8)unknown.push([toTurn(covered),1]);
   // Open ribbon and radial waterfall fins rather than an opaque volume.
   // Sort by actual camera depth so rotation changes visible geometry.
   cells.sort((a,b)=>a.depth-b.depth);
   for(const cell of cells){const pigment=color(palette,cell.z),q=cell.points;g.strokeStyle=pigment;g.fillStyle=pigment;g.globalAlpha=.24;path(q,true);g.fill();g.globalAlpha=.58;g.lineWidth=.55;line(q[0],q[1]);g.globalAlpha=1;g.lineWidth=1.6;line(q[1],q[2]);}
   g.globalAlpha=1;g.strokeStyle=subtle;g.lineWidth=1.8;for(const [a,b] of refs)curve(a,b,0);
   g.strokeStyle=subtle;g.lineWidth=1;g.setLineDash([2,3]);for(const [a,b] of unknown)curve(a,b,0);g.setLineDash([]);
   const ref=referenceDb();if(ref!==null){g.strokeStyle=dark?'#e2edf7':'#254f68';g.lineWidth=1.1;g.setLineDash([4,4]);curve(0,1,unit(ref));g.setLineDash([]);}
   // Labels remain fixed-size through orbit and time zoom. Give the scale
   // its own unambiguous radial ruler rather than projecting a fake axis.
   g.font='650 10px system-ui';g.fillStyle=ink;g.textAlign='left';g.textBaseline='top';g.fillText('LUFS · radial distance',8,7);
   const rulerW=Math.min(112,w*.38),rx=8,ry=27;g.strokeStyle=ink;g.lineWidth=.8;line([rx,ry],[rx+rulerW,ry]);g.textAlign='center';
   for(const db of [-60,-30,0]){const x=rx+unit(db)*rulerW;line([x,ry-3],[x,ry+3]);g.fillText(String(db).replace('-','−'),x+(db===-60?10:0),ry+5);}
   g.textAlign='right';g.fillText(dur?timeLabel(begin)+' – '+timeLabel(end):'No measured history',w-8,7);
   g.textAlign='center';g.textBaseline='middle';if(dur>0)for(let i=0;i<=4;i++){const t=i/4,p=project(t,1);g.fillStyle=dark?'#151b24dd':'#f7fafddd';const label=timeLabel(begin+t*span),tw=g.measureText(label).width+6;const x=clamp(p[0],tw/2+2,w-tw/2-2),y=clamp(p[1]+(i===4?-10:9),49,h-9);g.fillRect(x-tw/2,y-7,tw,14);g.fillStyle=ink;g.fillText(label,x,y);}
   if(!rows.length){g.font='650 13px system-ui';g.fillText(state==='loading'?'Measuring master…':'No measured history',cx,cy);}
   geometry={w,h,d,project,cells,begin,end,span};
   const hotInTail=hot&&hot.t>Number(data?.seekableDuration??dur)+.001;el('Peak').textContent=hot?(data?.status==='partial'?'Loudest measured ':'Loudest ')+exact(hot.t)+' · '+num(hot.v)+' LUFS'+(hotInTail?' · FX tail':''):'Loudest window —';el('PeakSeek').disabled=!hot||hotInTail;
   panel.dataset.measuredRows=String(cells.length);panel.dataset.silentRows=String(refs.length);panel.dataset.unknownRows=String(unknown.length);panel.dataset.duration=String(dur);panel.dataset.shape='circular-3d';panel.dataset.windowStart=String(begin);panel.dataset.windowEnd=String(end);panel.dataset.yaw=String(yaw);panel.dataset.pitch=String(pitch);panel.dataset.timeLength=String(length);panel.dataset.following=String(following);
   el('ZoomOut').disabled=windowSpan>=.999;el('ZoomIn').disabled=dur<=0||span<=Math.min(dur,Math.max(1,10*hop))+.001;el('Full').disabled=windowSpan>=.999;
   drawCursor(clock().seconds??0);
  }
  function drawCursor(t){
   if(!geometry||!cg)return;const {w,h,d,project,begin,end,span,cells}=geometry;
   cg.setTransform(d,0,0,d,0,0);cg.clearRect(0,0,w,h);panel.dataset.playheadTime=String(t);panel.dataset.playheadVisible=String(!!currentDuration()&&t>=begin-.001&&t<=end+.001);
   if(!currentDuration()||t<begin-.001||t>end+.001){panel.dataset.playheadValue='';panel.dataset.playheadPigment='';if(currentDuration()){const dark=theme()!=='pearl';cg.font='650 11px system-ui';cg.fillStyle=dark?'#d9e7f1':'#273f53';cg.textAlign='right';cg.textBaseline='top';cg.fillText((t<begin?'← ':'')+'Playhead '+exact(t)+(t>end?' →':''),w-8,23);cg.textAlign='left';}return;}
   const u=clamp((t-begin)/span),p=project(u,0),q=project(u,1),row=getRow(t),measured=row?.[metric.value+'State']==='measured',z=measured?unit(row[metric.value]):0,tip=project(u,z),dark=theme()!=='pearl',outline=dark?'#e5faff':'#183949',pigment=measured?color(palette,z):outline;
   // The entire history remains visible; a short luminous contour follows
   // actual elapsed measured cells. Missing windows are never bridged.
   for(const cell of cells){const age=t-cell.t;if(age<-.00001||age>.55)continue;const pts=cell.points,a=pts[1],b=pts[2];cg.strokeStyle=color(palette,cell.z);cg.globalAlpha=.18+.64*(1-age/.55);cg.lineWidth=2.8;cg.beginPath();cg.moveTo(a[0],a[1]);cg.lineTo(b[0],b[1]);cg.stroke();}
   cg.globalAlpha=1;
   // Highlight the current measured radial slice without changing its value.
   cg.strokeStyle=outline;cg.lineWidth=.9;cg.setLineDash([3,3]);cg.beginPath();cg.moveTo(p[0],p[1]);cg.lineTo(q[0],q[1]);cg.stroke();cg.setLineDash([]);
   if(measured){cg.strokeStyle=outline;cg.lineWidth=4.7;cg.beginPath();cg.moveTo(p[0],p[1]);cg.lineTo(tip[0],tip[1]);cg.stroke();cg.strokeStyle=pigment;cg.lineWidth=3;cg.beginPath();cg.moveTo(p[0],p[1]);cg.lineTo(tip[0],tip[1]);cg.stroke();cg.shadowColor=pigment;cg.shadowBlur=8;}
   cg.fillStyle=pigment;cg.strokeStyle=outline;cg.lineWidth=1.6;cg.beginPath();cg.arc(tip[0],tip[1],5,0,TAU);cg.fill();cg.stroke();cg.shadowBlur=0;
   cg.font='650 10px system-ui';cg.textAlign='left';const marker=measured?num(row[metric.value])+' LUFS':row?.[metric.value+'State']==='silence'?'−∞ LUFS':'No reading';const tw=cg.measureText(marker).width+10,x=clamp(tip[0]+8,2,w-tw-2),y=clamp(tip[1]-18,43,h-18);cg.fillStyle=dark?'#101827e8':'#f7fafde8';cg.fillRect(x,y,tw,16);cg.fillStyle=outline;cg.textBaseline='middle';cg.fillText(marker,x+5,y+8);
   panel.dataset.playheadTime=String(t);panel.dataset.playheadValue=measured?String(row[metric.value]):'';panel.dataset.playheadPigment=pigment;
  }
  function zoomWindow(factor,anchor=clock().seconds??0,originalSpan=windowSpan,originalStart=windowStart){
   const dur=currentDuration();if(!dur)return;const minimum=Math.min(1,Math.max(1,10*(data?.hopSeconds??.1))/dur),next=clamp(originalSpan*factor,minimum,1);
   const center=clamp(anchor/dur,originalStart,originalStart+originalSpan),part=clamp((center-originalStart)/originalSpan);
   windowSpan=next;windowStart=clamp(center-part*next,0,1-next);
   const u=clamp((clock().seconds??0)/dur);if(following&&(u<windowStart||u>windowStart+windowSpan))setFollow(false);redraw();
  }
  function fullWindow(){windowStart=0;windowSpan=1;redraw();}
  function setFollow(on){following=!!on;el('Follow').setAttribute('aria-pressed',String(following));el('Follow').textContent=following?'Follow':'Inspect';panel.dataset.following=String(following);}
  function followTime(t,anticipate=false){const dur=currentDuration();if(!following||windowSpan>=.9999||!dur)return false;
   const u=clamp(t/dur),end=windowStart+windowSpan;
   if(u>=windowStart&&u<=end&&(!anticipate||u<windowStart+.86*windowSpan||end>=.99999))return false;
   const next=clamp(u-.20*windowSpan,0,1-windowSpan);if(Math.abs(next-windowStart)<1e-7)return false;windowStart=next;return true;}

  function sync(force=false){
   if(!visible)return;const now=clock(),stamp=performance.now();
   if(data?.live&&(!now.running||!now.liveHistory)){clearData();changeStatus('stale',now.running?'Waiting for measured live windows.':'Playback stopped · preparing whole-song analysis.');lastLiveFrame=null;}
   if(now.running&&data?.status!=='ready'&&now.liveHistory){
    const next=now.liveHistory,frame=next.rows.at(-1)?.t;
    if((frame!==lastLiveFrame||data?.revision!==next.revision)&&stamp-lastLiveDraw>=250&&next.isCurrent()){
     data=next;lastLiveFrame=frame;lastLiveDraw=stamp;changeStatus('partial',next.reason);drawBase();
    }
   }
   if(stamp-lastStatusCheck>=850||force){
    lastStatusCheck=stamp;
    if(data&&data.isCurrent&&!data.isCurrent()){clearData();lastLiveFrame=null;changeStatus('stale',now.running?'Waiting for measured live windows.':'Mix changed. Pause and analyze the current master.');}
    if(!pending&&!now.running&&Number(now.duration)>0&&(!data&&(state==='paused-required'||state==='stale'||state==='empty'||state==='loading')||data?.status==='partial'&&data.retry))request();
   }
   if(!force&&stamp-lastDraw<44)return;
   lastDraw=stamp;const duration=bounds(),t=clamp(Number(now.seconds)||0,0,duration);
   if(pointer===null&&!rangeDragging){if(followTime(t,now.running))drawBase();if(force||t!==lastTime){lastTime=t;drawCursor(t);}updateNumbers(t,now);}
  }
  function go(t){const max=bounds();if(!max||!Number.isFinite(t))return;t=clamp(t,0,max);const u=t/Math.max(.0001,currentDuration());if(u<windowStart||u>windowStart+windowSpan){windowStart=clamp(u-windowSpan/2,0,1-windowSpan);drawBase();}seek?.(t);drawCursor(t);updateNumbers(t,clock());}
  function pointIn(p,points){let yes=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [x,y]=points[i],[a,b]=points[j];if((y>p[1])!==(b>p[1])&&p[0]<(a-x)*(p[1]-y)/(b-y)+x)yes=!yes;
   }return yes}
  function timeAt(e){
   if(!geometry)return null;const rect=cursor.getBoundingClientRect(),p=[e.clientX-rect.left,e.clientY-rect.top],{cells,project,begin,span}=geometry;
   for(let i=cells.length-1;i>=0;i--)if(pointIn(p,cells[i].points))return clamp(cells[i].t,begin,begin+span);
   let closest=Infinity,time=null;for(let i=0;i<=180;i++){const u=i/180,a=project(u,0),b=project(u,1),dx=b[0]-a[0],dy=b[1]-a[1],f=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/Math.max(.01,dx*dx+dy*dy)),dist=Math.hypot(p[0]-a[0]-f*dx,p[1]-a[1]-f*dy);if(dist<closest){closest=dist;time=begin+u*span;}}
   return closest<20?time:null;
  }
  const distance=()=>{const a=[...contacts.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0;};
  cursor.addEventListener('pointerdown',e=>{if(e.button!==0)return;contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});cursor.setPointerCapture(e.pointerId);pointer=e.pointerId;
   if(contacts.size===1){gesture={x:e.clientX,y:e.clientY,yaw,pitch,moved:false,pinch:false};}
   else if(contacts.size===2){const a=[...contacts.values()];const mid={clientX:(a[0].x+a[1].x)/2,clientY:(a[0].y+a[1].y)/2};gesture={pinch:true,moved:true,distance:Math.max(1,distance()),span:windowSpan,start:windowStart,anchor:timeAt(mid)??clock().seconds??0};}
  });
  cursor.addEventListener('pointermove',e=>{if(!contacts.has(e.pointerId)||!gesture)return;contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(gesture.pinch){if(contacts.size===2)zoomWindow(gesture.distance/Math.max(1,distance()),gesture.anchor,gesture.span,gesture.start);return;}
   const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.hypot(dx,dy)>5)gesture.moved=true;if(gesture.moved){yaw=gesture.yaw+dx*.012;pitch=clamp(gesture.pitch+dy*.008,.10,1.38);redraw();}
  });
  cursor.addEventListener('pointerup',e=>{if(!contacts.has(e.pointerId))return;contacts.delete(e.pointerId);if(!contacts.size){const tap=gesture&&!gesture.moved&&!gesture.pinch;pointer=null;gesture=null;if(tap){const t=timeAt(e);if(t!==null)go(t);}else sync(true);}});
  cursor.addEventListener('pointercancel',()=>{contacts.clear();pointer=null;gesture=null;sync(true);});
  cursor.addEventListener('wheel',e=>{e.preventDefault();zoomWindow(Math.exp(clamp(e.deltaY,-100,100)*.006),timeAt(e)??clock().seconds??0);},{passive:false});
  cursor.addEventListener('keydown',e=>{if(['+','=','-','0'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();if(e.key==='0')fullWindow();else zoomWindow(e.key==='-'?2:.5);return;}if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();const t=clock().seconds??0,step=e.shiftKey?5:1;go(e.key==='Home'?0:e.key==='End'?bounds():t+(['ArrowLeft','ArrowDown'].includes(e.key)?-step:step));});
  el('ZoomIn').onclick=()=>zoomWindow(.5);el('ZoomOut').onclick=()=>zoomWindow(2);el('Full').onclick=fullWindow;el('Follow').onclick=()=>{setFollow(!following);if(followTime(clock().seconds??0))drawBase();else sync(true);};
  range.addEventListener('pointerdown',()=>{rangeDragging=true});range.addEventListener('pointerup',()=>{rangeDragging=false;});range.addEventListener('pointercancel',()=>{rangeDragging=false;sync(true)});range.addEventListener('input',()=>{drawCursor(Number(range.value));updateNumbers(Number(range.value),clock());});range.addEventListener('change',()=>{rangeDragging=false;go(Number(range.value))});
  metric.onchange=()=>{drawBase();sync(true)};
  function updateReference(){syncReference();try{localStorage.setItem('dub-loudness-reference-preset',target.value);if(checkedCustom()!==null)localStorage.setItem('dub-loudness-custom-reference',custom.value);}catch{}drawBase();sync(true);}
  target.onchange=updateReference;custom.addEventListener('input',updateReference);custom.addEventListener('change',updateReference);
  refresh.onclick=()=>request(true);el('PeakSeek').onclick=()=>{if(hot)go(hot.t)};
  new ResizeObserver(()=>{if(visible)drawBase()}).observe(chart.parentElement);
  return {setActive(active){if(visible===active)return;visible=active;panel.hidden=!active;if(!active){clearInterval(timer);timer=0;requestId++;pending=false;return;}if(data&&data.isCurrent&&!data.isCurrent())clearData();drawBase();sync(true);if((!data||data.live)&&!pending)request(true);timer=setInterval(()=>sync(),120);},
    reset(){requestId++;pending=false;windowStart=0;windowSpan=1;setFollow(true);clearData();changeStatus('empty');if(visible){sync(true);request(true);}},
    setPalette(value){if(!['blue','warm','heat','rainbow'].includes(value)||palette===value)return;palette=value;updateRamp();drawBase();sync(true);},
    repaint(){drawBase();sync(true)},sync};
 }
 globalThis.DubLoudnessView=Object.freeze({mount});
})();

// The chart consumes calibrated measured LUFS windows from the existing
// session renderer; no waveform inference, normalization or synthetic values.
(()=>{
 const MIN=-60,MAX=0,TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const fmt=t=>{const s=Math.max(0,Math.floor(Number(t)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
 const exact=t=>fmt(t)+'.'+Math.floor((Number(t)||0)*10+1e-6)%10;
 const num=n=>Number.isFinite(n)?n.toFixed(1).replace('-','−'):'—';
 const lufsLabel=n=>Number.isFinite(n)&&n<-100?'≤−100':num(n);
 const color=(kind,v)=>{
   const palette=kind==='blue'?'blue':kind==='heat'?'heat':'rainbow';
   const c=globalThis.DubListeningHD?.color(palette,clamp(v))??[48,145,200];
   return 'rgb('+c.join(',')+')';
 };
 const unit=db=>clamp((db-MIN)/(MAX-MIN));
 function mount(root,{history,seek,clock,theme}){
  const panel=document.createElement('section');panel.id='dubLoudnessView';panel.hidden=true;panel.setAttribute('aria-label','Whole-song loudness');
  panel.innerHTML=`<div class="dloud-head"><div class="dloud-title"><strong>Loudness · Whole song</strong><small>Measured master mix · LUFS over time</small></div><div class="dloud-controls"><label>Window <select id="dubLoudnessWindow" aria-label="Loudness measurement window"><option value="m">Momentary · 400 ms</option><option value="s">Short-term · 3 s</option></select></label><label>Reference <select id="dubLoudnessTarget" aria-label="Loudness reference"><option value="-14">−14 LUFS</option><option value="-16">−16 LUFS</option><option value="-18">−18 LUFS</option><option value="-23">−23 LUFS</option><option value="off">Off</option></select></label><button id="dubLoudnessRefresh" type="button">Analyze</button></div></div>
  <div class="dloud-body"><div class="dloud-plot"><canvas id="dubLoudnessChart" aria-hidden="true"></canvas><canvas id="dubLoudnessCursor" tabindex="0" role="slider" aria-label="Seek by loudness history" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="0:00"></canvas></div>
   <aside class="dloud-readouts"><h3>At playhead <output id="dubLoudnessTime">0:00</output></h3>
   <div class="dloud-stat"><span>Momentary · 400 ms</span><output id="dubLoudnessM">—</output><small>LUFS</small><div class="dloud-meter"><i id="dubLoudnessMBar"></i></div></div>
   <div class="dloud-stat"><span>Short-term · 3 s</span><output id="dubLoudnessS">—</output><small>LUFS</small><div class="dloud-meter"><i id="dubLoudnessSBar"></i></div></div>
   <div class="dloud-stat"><span>Whole song · Integrated</span><output id="dubLoudnessI">—</output><small>LUFS</small></div>
   <div class="dloud-highest"><span class="dloud-small" id="dubLoudnessPeak">Loudest window —</span><button id="dubLoudnessPeakSeek" type="button" disabled>Go to peak</button></div>
   <div class="dloud-live"><h3>Live master</h3><div><span class="dloud-small">Momentary</span><output id="dubLoudnessLiveM">—</output></div><div><span class="dloud-small">Short-term</span><output id="dubLoudnessLiveS">—</output></div><div><span class="dloud-small">True peak</span><output id="dubLoudnessLiveTP">—</output></div></div></aside></div>
   <div class="dloud-foot"><div class="dloud-seekline"><span>0:00</span><input id="dubLoudnessSeek" type="range" min="0" max="0" value="0" step=".1" aria-label="Seek in loudness history" disabled><output id="dubLoudnessEnd">0:00</output></div>
   <div class="dloud-keyline"><span class="dloud-key">≤−60 <i></i> 0 LUFS</span><span>Dashed baseline = no reading · solid baseline = measured silence</span><span id="dubLoudnessDelta">Reference −14 LUFS</span></div><div id="dubLoudnessStatus" class="dloud-state" role="status">Choose audio to measure the whole mix.</div></div>`;
  root.append(panel);
  const el=id=>panel.querySelector('#dubLoudness'+id),chart=el('Chart'),cursor=el('Cursor'),g=chart.getContext('2d'),cg=cursor.getContext('2d');
  const metric=el('Window'),target=el('Target'),range=el('Seek'),status=el('Status'),refresh=el('Refresh');
  let data=null,visible=false,pending=false,requestId=0,state='empty',lastReason='',timer=0,lastAttempt=-Infinity,lastDraw=-Infinity,lastStatusCheck=-Infinity,lastTime=-Infinity,geometry=null,hot=null,pointer=null,rangeDragging=false,palette='rainbow';
  const css=(node,key,value)=>node.style.setProperty(key,value);
  function updateRamp(){css(panel,'--meter-ramp','linear-gradient(90deg,'+Array.from({length:13},(_,i)=>color(palette,i/12)).join(',')+')');}
  updateRamp();
  function currentDuration(){return Math.max(0,Number(data?.duration??clock().duration)||0)}
  function label(state,v){return state==='silence'?'−∞':state==='measured'?lufsLabel(v):'—'}
  function getRow(t){
   const rows=data?.rows??[];let lo=0,hi=rows.length;
   while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].t<=t+.000001)lo=mid+1;else hi=mid;}
   const row=rows[lo-1];return row&&t-row.t<=(data.hopSeconds??.1)+.00001?row:null;
  }
  function setMeter(name,row,key){const st=row?.[key+'State'],value=row?.[key];el(name).textContent=label(st,value);el(name).title=Number.isFinite(value)?num(value)+' LUFS':'';const meter=el(name+'Bar');css(meter,'--level',st==='measured'?(100*unit(value))+'%':'0%');css(meter,'--meter-ink',color(palette,unit(value??MIN)));}
  function updateNumbers(t,now){
   el('Time').textContent=exact(t);range.value=String(t);cursor.setAttribute('aria-valuenow',String(t));cursor.setAttribute('aria-valuetext',exact(t));
   const row=getRow(t);setMeter('M',row,'m');setMeter('S',row,'s');el('I').textContent=label(data?.integratedState,data?.integrated);
   const reference=Number(target.value),value=row?.[metric.value],measured=row?.[metric.value+'State']==='measured';
   el('Delta').textContent=target.value==='off'?'Reference off':measured&&Number.isFinite(value)?'Reference '+num(reference)+' · '+(value<-100?'≥'+Math.abs(-100-reference).toFixed(1):Math.abs(value-reference).toFixed(1))+' LU '+(value>reference?'above':'below'):'Reference '+num(reference)+' LUFS';
   for(const [key,out] of [['m','LiveM'],['s','LiveS'],['tp','LiveTP']]){const value=now.running?now.live?.[key]:null;el(out).textContent=Number.isFinite(value)?num(value)+(key==='tp'?' dBTP':' LUFS'):'—';}
  }
  function bounds(){const dur=currentDuration(),seekable=Math.min(dur,Math.max(0,Number(data?.seekableDuration??clock().duration)||0));range.max=String(seekable);range.disabled=seekable<=0;cursor.setAttribute('aria-valuemax',String(seekable));el('End').textContent=fmt(seekable);return seekable}
  function changeStatus(kind,reason=''){state=kind;lastReason=reason;
   status.textContent=kind==='loading'?'Measuring the full routed master mix…':kind==='ready'?(reason||'Whole song measured · 100 ms time cells; values end at their actual measurement time.'):(reason||'Choose audio to measure the whole mix.');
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
    const result=await history();
    if(!visible||id!==requestId)return;
    pending=false;
    if(result?.status==='ready'&&(!result.isCurrent||result.isCurrent())){
     data=result;changeStatus('ready',result.source+' · measured '+(result.hopSeconds*1000).toFixed(0)+' ms time cells'+(result.duration>result.seekableDuration+.01?' · measured FX tail is beyond editable timeline':'')+(result.integratedReason?' · '+result.integratedReason:''));drawBase();bounds();sync(true);return;
    }
    clearData();changeStatus(result?.status??'unavailable',result?.reason??'Loudness analysis is unavailable.');
   }catch(_){if(id!==requestId||!visible)return;pending=false;clearData();changeStatus('unavailable','Could not analyze this mix. Try Analyze while stopped.');}
   finally{if(id===requestId){pending=false;refresh.disabled=false;}}
  }
  // A linear-time solid landscape: X is elapsed time, height is calibrated
  // LUFS and width is fixed presentation geometry, not a second measurement.
  function drawBase(){
   if(!visible||!g)return;
   const rect=chart.getBoundingClientRect();if(rect.width<10||rect.height<10)return;
   const d=Math.min(2,devicePixelRatio||1),w=rect.width,h=rect.height;
   for(const c of [chart,cursor]){const W=Math.round(w*d),H=Math.round(h*d);if(c.width!==W)c.width=W;if(c.height!==H)c.height=H;}
   const dark=theme()!=='pearl',ink=dark?'#d9e7f1':'#273f53',grid=dark?'#64748b77':'#5a799966',subtle=dark?'#a0afc0':'#60798e';
   const left=w<300?37:47,right=w<300?13:23,depth=Math.min(50,Math.max(11,w*.11));
   const slant=Math.min(28,Math.max(8,h*.10)),bottom=h-25,span=Math.max(14,w-left-right-depth),rise=Math.max(12,bottom-slant-24);
   const project=(t,z=0,y=0)=>[left+clamp(t)*span+y*depth,bottom-clamp(z)*rise-y*slant];
   const line=(a,b)=>{g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();};
   const poly=pts=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()};
   g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);g.lineWidth=1;g.strokeStyle=grid;
   g.font='600 10px system-ui';g.textAlign='right';g.textBaseline='middle';g.fillStyle=ink;
   for(const db of [-60,-48,-36,-24,-12,0]){
    const z=unit(db),p=project(0,z);line(p,project(0,z,1));line(project(0,z,1),project(1,z,1));
    g.fillText(String(db).replace('-','−'),p[0]-5,p[1]);
   }
   const dur=currentDuration(),rows=data?.rows??[],key=metric.value,hop=data?.hopSeconds??.1;
   const refs=[],cells=[],unknown=[];hot=null;let covered=0;
   if(dur>0&&rows.length)for(let ri=0;ri<rows.length;ri++){
    const row=rows[ri],prior=rows[ri-1]?.t??row.t-hop;
    const a=clamp(Math.max(prior,row.t-hop)/dur),b=clamp(row.t/dur),st=row[key+'State'],v=row[key];
    if(!(b>a))continue;
    if(a>covered+1e-8)unknown.push([covered,a]);covered=Math.max(covered,b);
    if(st==='measured'&&Number.isFinite(v)){
     const z=unit(v),front=[project(a,0),project(a,z),project(b,z),project(b,0)],
       top=[project(a,z),project(a,z,1),project(b,z,1),project(b,z)],
       side=[project(b,0),project(b,z),project(b,z,1),project(b,0,1)];
     cells.push({a,b,z,v,t:row.t,front,top,side});if(!hot||v>hot.v)hot={v,t:row.t};
    }else if(st==='silence')refs.push([a,b]);else unknown.push([a,b]);
   }
   if(dur>0&&covered<1-1e-8)unknown.push([covered,1]);
   // Render from the far end back toward the foreground. Each cell is backed
   // by an actual measured interval; gaps are never interpolated into shapes.
   for(let i=cells.length-1;i>=0;i--){
    const q=cells[i],paint=color(palette,q.z);g.fillStyle=paint;
    g.globalAlpha=.46;poly(q.side);g.fill();
    g.globalAlpha=.82;poly(q.front);g.fill();
    g.globalAlpha=1;poly(q.top);g.fill();g.strokeStyle=paint;g.lineWidth=.5;g.stroke();
   }
   g.globalAlpha=1;g.strokeStyle=grid;g.lineWidth=.6;line(project(0),project(1));g.strokeStyle=subtle;g.lineWidth=1.8;for(const [a,b] of refs)line(project(a),project(b));
   g.lineWidth=1;g.setLineDash([2,3]);for(const [a,b] of unknown)line(project(a),project(b));g.setLineDash([]);
   if(target.value!=='off'){
    const ref=unit(Number(target.value));g.strokeStyle=dark?'#f0f4fa':'#254f68';g.lineWidth=1.5;g.setLineDash([5,4]);line(project(0,ref),project(1,ref));g.setLineDash([]);
   }
   g.strokeStyle=ink;g.lineWidth=1;
   g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';const tickCount=w<320?2:4;
   if(dur>0)for(let i=0;i<=tickCount;i++){const t=i/tickCount,p=project(t);line(p,[p[0],p[1]+4]);g.fillText(fmt(t*dur),p[0],p[1]+13);}
   g.font='700 10px system-ui';g.textAlign='left';g.fillText('LUFS',5,10);
   if(!rows.length){g.font='650 13px system-ui';g.textAlign='center';g.fillText(state==='loading'?'Measuring master…':'No measured history',left+span/2,Math.max(15,bottom-rise*.5));}
   geometry={w,h,d,project,cells,left,span,depth};
   const hotInTail=hot&&hot.t>Number(data.seekableDuration??dur)+.001;el('Peak').textContent=hot?'Loudest '+exact(hot.t)+' · '+num(hot.v)+' LUFS'+(hotInTail?' · FX tail':''):'Loudest window —';el('PeakSeek').disabled=!hot||hotInTail;
   panel.dataset.measuredRows=String(cells.length);panel.dataset.silentRows=String(refs.length);panel.dataset.unknownRows=String(unknown.length);panel.dataset.duration=String(dur);panel.dataset.shape='linear-3d';
   drawCursor(clock().seconds??0);
  }
  function drawCursor(t){
   if(!geometry||!cg)return;const {w,h,d,project}=geometry,dur=currentDuration();
   cg.setTransform(d,0,0,d,0,0);cg.clearRect(0,0,w,h);if(!dur)return;
   const x=clamp(t/dur),p=project(x),q=project(x,1);
   cg.strokeStyle=theme()==='pearl'?'#183949':'#e5faff';cg.lineWidth=1.4;cg.beginPath();cg.moveTo(...p);cg.lineTo(...q);cg.stroke();
   cg.fillStyle='#15a8ad';cg.beginPath();cg.arc(...p,4,0,TAU);cg.fill();cg.stroke();
  }
  function sync(force=false){
   if(!visible)return;const now=clock(),stamp=performance.now();
   if(stamp-lastStatusCheck>=850||force){
    lastStatusCheck=stamp;
    if(data&&data.isCurrent&&!data.isCurrent()){clearData();changeStatus('stale','Mix changed. Pause and analyze the current master.');}
    if(!data&&!pending&&!now.running&&Number(now.duration)>0&&(state==='paused-required'||state==='stale'||state==='empty'||state==='loading'))request();
   }
   if(!force&&stamp-lastDraw<44)return;
   lastDraw=stamp;const duration=bounds(),t=clamp(Number(now.seconds)||0,0,duration);
   if(pointer===null&&!rangeDragging){if(force||t!==lastTime){lastTime=t;drawCursor(t);}updateNumbers(t,now);}
  }
  function go(t){const max=bounds();if(!max||!Number.isFinite(t))return;t=clamp(t,0,max);seek?.(t);drawCursor(t);updateNumbers(t,clock());}
  function pointIn(p,points){let yes=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [x,y]=points[i],[a,b]=points[j];if((y>p[1])!==(b>p[1])&&p[0]<(a-x)*(p[1]-y)/(b-y)+x)yes=!yes;
   }return yes}
  function timeAt(e){
   if(!geometry)return null;const rect=cursor.getBoundingClientRect(),p=[e.clientX-rect.left,e.clientY-rect.top],{cells,left,span}=geometry;
   if(p[1]<geometry.project(0)[1]-4)for(const q of cells){if(pointIn(p,q.front)||pointIn(p,q.top)||pointIn(p,q.side))return q.t;}
   return clamp((p[0]-left)/span)*currentDuration();
  }
  cursor.addEventListener('pointerdown',e=>{if(e.button!==0)return;pointer=e.pointerId;cursor.setPointerCapture(pointer);const t=timeAt(e);if(t!==null)drawCursor(t);});
  cursor.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;const t=timeAt(e);if(t!==null)drawCursor(t);});
  cursor.addEventListener('pointerup',e=>{if(e.pointerId!==pointer)return;pointer=null;const t=timeAt(e);if(t!==null)go(t);});
  cursor.addEventListener('pointercancel',()=>{pointer=null;sync(true);});
  cursor.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();const t=clock().seconds??0,step=e.shiftKey?5:1;go(e.key==='Home'?0:e.key==='End'?bounds():t+(['ArrowLeft','ArrowDown'].includes(e.key)?-step:step));});
  range.addEventListener('pointerdown',()=>{rangeDragging=true});range.addEventListener('pointerup',()=>{rangeDragging=false;});range.addEventListener('pointercancel',()=>{rangeDragging=false;sync(true)});range.addEventListener('input',()=>{drawCursor(Number(range.value));updateNumbers(Number(range.value),clock());});range.addEventListener('change',()=>{rangeDragging=false;go(Number(range.value))});
  metric.onchange=target.onchange=()=>{drawBase();sync(true)};
  refresh.onclick=()=>request(true);el('PeakSeek').onclick=()=>{if(hot)go(hot.t)};
  new ResizeObserver(()=>{if(visible)drawBase()}).observe(chart.parentElement);
  return {setActive(active){if(visible===active)return;visible=active;panel.hidden=!active;if(!active){clearInterval(timer);timer=0;requestId++;pending=false;return;}if(data&&data.isCurrent&&!data.isCurrent())clearData();drawBase();sync(true);if(!data&&!pending)request(true);timer=setInterval(()=>sync(),120);},
    reset(){requestId++;pending=false;clearData();changeStatus('empty');if(visible){sync(true);request(true);}},
    setPalette(value){if(!['blue','heat','rainbow'].includes(value)||palette===value)return;palette=value;updateRamp();drawBase();sync(true);},
    repaint(){drawBase();sync(true)},sync};
 }
 globalThis.DubLoudnessView=Object.freeze({mount});
})();

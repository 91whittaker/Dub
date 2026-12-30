// Stock Multiband UI. Only measured DSP reduction is displayed.
export function createMultibandUI(E,source,params,enabled,sampleRate=48000){
 const shell=E('section','fx-multiband'),crossovers=E('div','fx-multiband-crossovers');
 const map=E('div','fx-multiband-map'),ranges=new Map(),bands=new Map();
 const hz=n=>n>=1000?+(n/1000).toFixed(2)+'k Hz':Math.round(n)+' Hz';
 const names=['low','mid','high'],labels=['Low','Mid','High'];
 const strips=names.map((name,i)=>{
  const el=E('div','fx-multiband-range'),label=E('b'),range=E('span');
  label.textContent=labels[i];el.dataset.band=name;el.append(label,range);map.append(el);ranges.set(name,[el,range]);return el;
 });
 shell.append(map,crossovers);
 const meterRows=names.map((name,i)=>{
  const box=E('section','fx-multiband-band'),head=E('header'),tag=E('strong'),controls=E('div','fx-multiband-knobs');
  box.dataset.band=name;tag.textContent=labels[i];const title=E('span','fx-multiband-gr-label');title.textContent='GR';
  const meter=E('div','fx-multiband-gr'),fill=E('i'),value=E('output');
  meter.setAttribute('role','meter');meter.setAttribute('aria-label',labels[i]+' band measured gain reduction');meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax','24');meter.setAttribute('aria-valuenow','0');meter.setAttribute('aria-valuetext','No measured value');meter.append(fill);
  value.textContent='—';value.setAttribute('aria-label',labels[i]+' band gain reduction in dB');head.append(tag,title,meter,value);
  box.append(head,controls);shell.append(box);bands.set(name,controls);return {meter,fill,value};
 });
 const status=E('p','fx-multiband-status');status.textContent='Play audio to measure gain reduction';const latency=E('small','fx-multiband-latency');latency.textContent='Linear phase · '+((sampleRate>56000?2048:1024)*1000/sampleRate).toFixed(1)+' ms · compensated while installed';shell.append(status,latency);
 const position=frequency=>Math.max(0,Math.min(1,Math.log(frequency/20)/Math.log(Math.min(20000,sampleRate/2)/20)));
 function update(){
  const low=params.lowCrossover,high=params.highCrossover,edges=[20,low,high,Math.min(20000,sampleRate/2)];
  names.forEach((name,i)=>{const [el,range]=ranges.get(name);const width=Math.max(0,position(edges[i+1])-position(edges[i]));el.style.flexGrow=String(width);range.textContent=hz(edges[i])+'–'+hz(edges[i+1]);});
 }
 function paint(){
  if(!shell.isConnected)return;
  if(!document.hidden&&shell.getClientRects().length){
   const live=enabled()?source()?.effect?.readBandReduction?.():null;
   const valid=live&&live.length===3&&Array.from(live).every(x=>Number.isFinite(x)&&x>=0);
   const text=!enabled()?'Bypassed':valid?'Measured band reduction · dB':'Play audio to measure gain reduction';
   if(status.textContent!==text)status.textContent=text;
   meterRows.forEach(({meter,fill,value},i)=>{
    const reduction=valid?live[i]:null,shown=valid?(reduction>0?'−':'')+Math.abs(reduction).toFixed(1)+' dB':'—';
    if(value.textContent!==shown)value.textContent=shown;
    fill.style.width=(valid?Math.min(100,reduction/24*100):0)+'%';
    meter.setAttribute('aria-valuenow',String(valid?Math.min(24,reduction):0));
    meter.setAttribute('aria-valuetext',valid?reduction.toFixed(1)+' dB gain reduction':'No measured value');
   });
  }
  setTimeout(paint,90);
 }
 setTimeout(paint,0);
 update();
 return {shell,crossovers,bands,update};
}

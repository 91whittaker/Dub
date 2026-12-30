// Standard MIDI File formats 0 and 1, with a PPQ clock.
const MAX_BYTES=2*1024*1024,MAX_EVENTS=60000;
export const isMidiFile=f=>/\.(mid|midi)$/i.test(f.name)||/^audio\/(?:x-)?midi$/i.test(f.type);
export function readMidi(buffer){
 const b=new Uint8Array(buffer),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const bad=()=>{throw Error('invalid or truncated MIDI file')};
 if(b.length>MAX_BYTES)throw Error('MIDI files must be 2 MB or smaller');
 if(b.length<14||v.getUint32(0)!==0x4d546864)bad();
 const h=v.getUint32(4),format=v.getUint16(8),tracks=v.getUint16(10),ppq=v.getUint16(12);
 if(h<6||h+8>b.length||!tracks||tracks>256)bad();
 if(format>1||(format===0&&tracks!==1)||!ppq||(ppq&0x8000))throw Error('use a format 0 or 1 MIDI file with PPQ timing');
 let p=h+8,eventCount=0;const notes=[],tempos=[{tick:0,us:500000}];
 for(let track=0;track<tracks;track++){
  if(p+8>b.length||v.getUint32(p)!==0x4d54726b)bad();
  const limit=p+8+v.getUint32(p+4);p+=8;if(limit>b.length)bad();
  const get=()=>{if(p>=limit)bad();return b[p++]},vlq=()=>{let n=0;for(let i=0;i<4;i++){const x=get();n=n*128+(x&127);if(x<128)return n;}bad();};
  const value=()=>{const x=get();if(x>=128)bad();return x;};
  const active=new Map();let tick=0,running=0;
  const finish=(on,to)=>{if(to>on.tick)notes.push({...on,to});};
  while(p<limit){
   if(++eventCount>MAX_EVENTS)throw Error('too many MIDI events');
   tick+=vlq();
   let status=b[p];if(status>=128){p++;running=status<240?status:0;}else{status=running;if(!status)bad();}
   if(status===255){
    const kind=get(),len=vlq();if(p+len>limit)bad();
    if(kind===81&&len===3){const us=(b[p]<<16)|(b[p+1]<<8)|b[p+2];if(us)tempos.push({tick,us});}
    p+=len;if(kind===47)break;continue;
   }
   if(status===240||status===247){const len=vlq();if(p+len>limit)bad();p+=len;continue;}
   if(status>=240)bad();
   const kind=status>>4,channel=status&15,note=value(),velocity=(kind===12||kind===13)?0:value();
   if(kind!==8&&kind!==9)continue;
   const key=channel*128+note;
   if(kind===9&&velocity>0){const list=active.get(key)??[];list.push({tick,note,velocity,channel,track});active.set(key,list);}
   else if(active.has(key)){const list=active.get(key);finish(list.shift(),tick);if(!list.length)active.delete(key);}
  }
  for(const list of active.values())for(const on of list)finish(on,tick);
  p=limit;
 }
 if(!notes.length)throw Error('this MIDI file has no playable notes');
 tempos.sort((a,b)=>a.tick-b.tick);
 const clock=[];let at=0,last=0,us=500000;
 for(const point of tempos){at+=(point.tick-last)*us/ppq/1e6;clock.push({...point,at});last=point.tick;us=point.us;}
 function time(tick){let lo=0,hi=clock.length;while(lo+1<hi){const mid=(lo+hi)>>1;if(clock[mid].tick<=tick)lo=mid;else hi=mid;}const c=clock[lo];return c.at+(tick-c.tick)*c.us/ppq/1e6;}
 const events=notes.map(n=>({...n,start:time(n.tick),end:time(n.to)})).sort((a,b)=>a.start-b.start);
 const duration=events.reduce((max,n)=>Math.max(max,n.end),0);
 return {format,ppq,tracks,tempos,events,duration};
}
export function midiNotesBuffer(data,rate=24000){
 const duration=data.duration;
 if(!Number.isFinite(duration)||duration<=0||!Number.isSafeInteger(Math.ceil(duration*rate)))throw Error('Invalid MIDI note duration');
 return {midiNotesOnly:true,duration,sampleRate:rate,length:Math.ceil(duration*rate),numberOfChannels:1};
}
export function midiPreview(data,rate=24000){
 if(data.duration>900)throw Error('MIDI audio preview is limited to 15 minutes');
 const frames=Math.ceil((data.duration+.015)*rate),work=data.events.reduce((n,e)=>n+Math.ceil((e.end-e.start)*rate),0);
 if(work>24000000)throw Error('MIDI arrangement is too dense for the built-in preview');
 const output=new Float32Array(frames);
 for(const e of data.events){
  const from=Math.round(e.start*rate),to=Math.min(frames,Math.round(e.end*rate)),step=2*Math.PI*440*2**((e.note-69)/12)/rate,a=.11*e.velocity/127;
  if(step>=Math.PI)continue;
  for(let i=from;i<to;i++){const j=i-from;output[i]+=Math.sin(j*step)*a*Math.min(1,j/(rate*.004),(to-i)/(rate*.014));}
 }
 for(let i=0;i<frames;i++){const x=output[i];output[i]=x/(1+Math.abs(x));}
 return output;
}
export function paintMidi(canvas,data,from,duration,width,left,right,color,height=42){
 const css=Math.ceil(right-left);if(css<1)return;
 const dpr=Math.min(2,devicePixelRatio||1),w=Math.ceil(css*dpr),h=Math.round(height*dpr),begin=from+left/width*duration,end=from+right/width*duration;
 canvas.style.height=height+'px';canvas.style.left=left+'px';canvas.style.width=css+'px';canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d'),min=data.events.reduce((m,n)=>Math.min(m,n.note),127),max=data.events.reduce((m,n)=>Math.max(m,n.note),0);
 const low=min-2,high=max+2,step=h/(high-low+1);g.clearRect(0,0,w,h);g.fillStyle=color;
 for(const n of data.events){
  if(n.start>=end)break;if(n.end<=begin)continue;
  const x=(Math.max(n.start,begin)-begin)*w/(end-begin),to=(Math.min(n.end,end)-begin)*w/(end-begin);
  g.globalAlpha=.4+.6*n.velocity/127;g.fillRect(x,(high-n.note)*step,Math.max(dpr,to-x),Math.max(dpr,step*.68));
 }
 g.globalAlpha=1;
}

// Export the actual editable notes (not a synthesized audio rendition).
// The timeline stores seconds, including imported tempo changes. A session
// tempo establishes the PPQ clock while preserving the notes' absolute times.
export function writeTimelineMidi(clips,bpm=120,meter=[4,4],speed=1,sessionEnd=0){
 const ppq=960,us=Math.max(1,Math.min(0xffffff,Math.round(60000000/(bpm*speed))));
 const tick=s=>Math.max(0,Math.round(s/speed*1000000/us*ppq));
 const bytes=[],u16=(a,n)=>a.push(n>>>8&255,n&255),u32=(a,n)=>a.push(n>>>24&255,n>>>16&255,n>>>8&255,n&255);
 const text=(a,s)=>a.push(...Array.from(s,c=>c.charCodeAt(0)));
 const vlq=n=>{const list=[n&127];while((n=Math.floor(n/128))>0)list.unshift((n&127)|128);if(list.length>4)throw Error('MIDI timeline too long');return list;};
 const events=[];let end=tick(sessionEnd);
 for(const c of clips){
  if(!c.midi)continue;
  const from=c.from??0,limit=from+(c.length??c.midi.duration-from);
  for(const n of c.midi.events){
   const start=Math.max(from,n.start),stop=Math.min(limit,n.end);
   if(stop<=start)continue;
   const a=tick(c.at+start-from),b=Math.max(a+1,tick(c.at+stop-from)),ch=n.channel&15;
   events.push([a,1,0x90|ch,n.note&127,Math.max(1,n.velocity&127)],[b,0,0x80|ch,n.note&127,0]);end=Math.max(end,b);
  }
 }
 events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const track=[0,255,81,3,us>>>16&255,us>>>8&255,us&255,0,255,88,4,meter[0]||4,Math.log2(meter[1]||4)|0,24,8];
 let last=0;for(const [at,_,status,note,velocity] of events){track.push(...vlq(at-last),status,note,velocity);last=at;}
 track.push(...vlq(end-last),255,47,0);
 text(bytes,'MThd');u32(bytes,6);u16(bytes,0);u16(bytes,1);u16(bytes,ppq);
 text(bytes,'MTrk');u32(bytes,track.length);
 const output=new Uint8Array(bytes.length+track.length);output.set(bytes);output.set(track,bytes.length);return output;
}

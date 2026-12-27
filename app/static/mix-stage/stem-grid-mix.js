// Dry analysis only. Keep time placement and stereo; ignore mixer edits and solo.
const RATE=12000, MAX_SECONDS=299, GRID_LPF_HZ=1400;
const wait=()=>new Promise(r=>setTimeout(r,0));
export async function buildTrackoutReference(tracks,{cancel=()=>false}={}){
 const eligible=tracks.filter(t=>t.clips?.some(c=>c.buffer&&c.duration>0));
 if(eligible.length<2)throw Error('Import audio on at least two tracks.');
 const clips=eligible.flatMap(t=>t.clips.filter(c=>c.buffer&&c.duration>0));
 let start=Infinity,end=0;
 for(const c of clips){start=Math.min(start,c.at);end=Math.max(end,c.at+c.duration);}
 const frames=Math.floor(Math.min(MAX_SECONDS,end-start)*RATE);
 if(frames<4.8*RATE)throw Error('Use at least five seconds of trackouts for grid analysis.');
 const channels=[new Float32Array(frames),new Float32Array(frames)];
 let tick=performance.now(),used=0;
 const yieldIfNeeded=async()=>{if(performance.now()-tick>7){await wait();tick=performance.now();if(cancel())throw Error('The trackouts changed. Run the grid analysis again.');}};
 for(const track of eligible){
  let usedTrack=false;
  for(const {buffer,at,sourceStart,duration} of track.clips){
   if(!buffer||!duration)continue;
   const left=Math.max(0,Math.ceil((at-start)*RATE)),right=Math.min(frames,Math.ceil((at+duration-start)*RATE));
   if(right<=left)continue;
   usedTrack=true;
   const rate=buffer.sampleRate,ratio=rate/RATE,src=sourceStart*rate+(start-at)*rate;
   const l=buffer.getChannelData(0),r=buffer.numberOfChannels>1?buffer.getChannelData(1):l;
   for(let i=left;i<right;i++){
    const p=src+i*ratio,lo=Math.max(0,Math.floor(p)),hi=Math.min(l.length,Math.max(lo+1,Math.floor(p+ratio)));
    if(hi<=lo)continue;
    let a=0,b=0;for(let j=lo;j<hi;j++){a+=l[j];b+=r[j];}
    channels[0][i]+=a/(hi-lo);channels[1][i]+=b/(hi-lo);
    if((i&16383)===16383)await yieldIfNeeded();
   }
  }
  if(usedTrack)used++;
  await yieldIfNeeded();
 }
 if(cancel())throw Error('The trackouts changed. Run the grid analysis again.');
 // Apply the same low-pass both directions, to avoid shifting beat edges.
 const omega=2*Math.PI*GRID_LPF_HZ/RATE,c=Math.cos(omega),alpha=Math.sin(omega)/Math.SQRT2,den=1+alpha;
 const b0=(1-c)/2/den,b1=2*b0,b2=b0,a1=-2*c/den,a2=(1-alpha)/den;
 for(const samples of channels)for(const backwards of [false,true]){
  let z1=0,z2=0;
  for(let j=0;j<samples.length;j++){
   const i=backwards?samples.length-1-j:j,x=samples[i],y=b0*x+z1;
   z1=b1*x-a1*y+z2;z2=b2*x-a2*y;
   samples[i]=y;
   if((j&65535)===65535)await yieldIfNeeded();
  }
 }
 let peak=0;
 for(let i=0;i<frames;i++){
  peak=Math.max(peak,Math.abs(channels[0][i]),Math.abs(channels[1][i]));
  if((i&65535)===65535)await yieldIfNeeded();
 }
 if(peak<.00001)throw Error('The combined trackouts are silent.');
 const scale=.94/peak;
 for(let i=0;i<frames;i++){channels[0][i]*=scale;channels[1][i]*=scale;if((i&65535)===65535)await yieldIfNeeded();}
 return {channels,rate:RATE,start,seconds:frames/RATE,used,limited:end-start>MAX_SECONDS};
}

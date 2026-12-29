/* Encoder library: LameJS (LGPL); see vendor/NOTICE.txt. */
importScripts('./vendor/lame.min.js');
let job=null;
function begin(channels,rate,length){
 if(![1,2].includes(channels)||!Number.isSafeInteger(length)||length<1)throw Error('Invalid MP3 source');
 return {encoder:new lamejs.Mp3Encoder(channels,rate,192),out:[],buf:Array.from({length:channels},()=>new Int16Array(1152)),offset:0,length,peak:0};
}
function encode(j,channels){
 const n=channels[0]?.length;
 if(channels.length!==j.buf.length||!n||channels.some(ch=>ch.length!==n)||j.offset+n>j.length||((j.offset+n<j.length)&&n%1152))throw Error('Invalid MP3 block');
 for(let i=0;i<n;i+=1152){
  const count=Math.min(1152,n-i),blocks=j.buf.map((a,c)=>{
   for(let k=0;k<count;k++){const v=Math.max(-1,Math.min(1,channels[c][i+k]));a[k]=Math.round(v*(v<0?32768:32767));}
   return a.subarray(0,count);
  });
  const data=j.encoder.encodeBuffer(...blocks);if(data.length)j.out.push(new Uint8Array(data));
  if((j.offset+i)/j.length>=j.peak+.1){j.peak=(j.offset+i)/j.length;self.postMessage({pct:Math.floor(j.peak*100)});}
 }
 j.offset+=n;
}
function finish(j){
 const tail=j.encoder.flush();if(tail.length)j.out.push(new Uint8Array(tail));
 self.postMessage({blob:new Blob(j.out,{type:'audio/mpeg'})});
}
self.onmessage=({data})=>{
 try{
  if(data.type==='begin'){
   job=begin(data.channelCount,data.rate,data.length);self.postMessage({next:0});
  }else if(data.type==='chunk'){
   if(!job||data.offset!==job.offset)throw Error('Unexpected MP3 block');
   encode(job,data.channels);
   if(job.offset===job.length){finish(job);job=null;}else self.postMessage({next:job.offset});
  }else{
   const {channels,rate}=data,j=begin(channels.length,rate,channels[0].length);
   encode(j,channels);finish(j);
  }
 }catch(e){job=null;self.postMessage({error:e?.message||'MP3 conversion failed'});}
};

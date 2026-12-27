/* Encoder library: LameJS (LGPL); see vendor/NOTICE.txt. */
importScripts('./vendor/lame.min.js');
self.onmessage=({data})=>{
 try{
  const {channels,rate}=data,n=channels[0].length;
  const encoder=new lamejs.Mp3Encoder(channels.length,rate,192);
  const out=[],buf=channels.map(()=>new Int16Array(1152));let peak=0;
  for(let i=0;i<n;i+=1152){const count=Math.min(1152,n-i),blocks=buf.map((a,c)=>{
   for(let j=0;j<count;j++){const v=Math.max(-1,Math.min(1,channels[c][i+j]));a[j]=Math.round(v*(v<0?32768:32767));}
   return a.subarray(0,count);
  });
   const data=encoder.encodeBuffer(...blocks);if(data.length)out.push(new Uint8Array(data));
   if(i/n>=peak+.1){peak=i/n;self.postMessage({pct:Math.floor(peak*100)});}
  }
  const tail=encoder.flush();if(tail.length)out.push(new Uint8Array(tail));
  self.postMessage({blob:new Blob(out,{type:'audio/mpeg'})});
 }catch(e){self.postMessage({error:e?.message||'MP3 conversion failed'});}
};

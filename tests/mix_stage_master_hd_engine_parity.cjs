const fs=require('fs'),vm=require('vm'),assert=require('assert');
function eng(file,only,rate,stereo){
 const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync(file,'utf8'),ctx);let result;
 const local={postMessage:r=>result=r},n=8192,W=24,left=new Float32Array(n*W),right=stereo?new Float32Array(n*W):null,valid=new Uint8Array(W).fill(1);
 for(let x=0;x<W;x++)for(let i=0;i<n;i++){const k=x*n+i;left[k]=x%4===0?0:.13*Math.sin(2*Math.PI*(61+x*19)*i/rate)+.04*Math.cos(2*Math.PI*993*i/rate);if(right)right[k]=x%4===0?0:.31*Math.sin(2*Math.PI*(80+x*57)*i/rate)+.008*Math.cos(2*Math.PI*8613*i/rate);}
 ctx.DubListeningHD.engine((db,floor)=>!(db>floor)?0:Math.min(255,Math.round(255*(db-floor)/-floor)),-83,256,local,only);
 local.onmessage({data:{left,right,valid,W,rate,total:W*n/rate}});return result;
}
for(const rate of [44100,48000,96000])for(const stereo of [false,true]){
 const b=eng(process.argv[2],false,rate,stereo),c=eng(process.argv[3],true,rate,stereo),regular=eng(process.argv[3],false,rate,stereo);
 let zeros=0;
 for(let i=0;i<b.out.length;i++){assert.equal(c.out[i],Math.max(b.L[i],b.R?.[i]??0));assert.equal(b.out[i],regular.out[i]);assert.equal(b.L[i],regular.L[i]);if(stereo)assert.equal(b.R[i],regular.R[i]);if(i%24%4===0){assert.equal(c.out[i],0);zeros++;}}
 console.log(rate,stereo,'exact',b.out.length,'known silent',zeros);
}

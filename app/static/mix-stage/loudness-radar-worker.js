// Local, whole-master BS.1770 stereo/mono measurement; no audio output.
// K coefficients rederived at actual PCM sample rate; 400 ms and 3 s
// trailing rectangular windows, 400 ms / 100 ms-hop gated integration.
const OFFSET=-.691, HOP=.1, ABS_GATE=10**((-70-OFFSET)/10);
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const lufs=e=>e>0?OFFSET+10*Math.log10(e):null;
const reading=(e,complete)=>!complete?{value:null,state:'unmeasured'}:e===0?{value:null,state:'silence'}:{value:lufs(e),state:'measured'};
export function kWeighting(rate){
 const k1=Math.tan(Math.PI*1681.974450955533/rate),q1=.7071752369554196;
 const vh=10**(3.999843853973347/20),vb=vh**.4996667741545416,d1=1+k1/q1+k1*k1;
 const shelf=[(vh+vb*k1/q1+k1*k1)/d1,2*(k1*k1-vh)/d1,(vh-vb*k1/q1+k1*k1)/d1,2*(k1*k1-1)/d1,(1-k1/q1+k1*k1)/d1];
 const k2=Math.tan(Math.PI*38.13547087602444/rate),q2=.5003270373238773,d2=1+k2/q2+k2*k2;
 const high=[1,-2,1,2*(k2*k2-1)/d2,(1-k2/q2+k2*k2)/d2];
 return {shelf,high};
}
export function createLoudnessAnalyzer(rate,nch,totalFrames){
 if(!Number.isInteger(rate)||rate<8000||rate>192000||rate%10!==0||![1,2].includes(nch)||!Number.isSafeInteger(totalFrames)||totalFrames<=0)throw Error('Radar requires measured mono/stereo PCM at a supported sample rate.');
 const {shelf,high}=kWeighting(rate),hop=rate/10,M=4*hop,S=30*hop;
 const mem=new Float64Array(nch*4),ring=new Float64Array(S),buckets=[],blocks=[],rows=[];
 let count=0,cursor=0,bucket=0,nonzero=false;
 function filter(x,c,p){const y=c[0]*x+mem[p];mem[p]=c[1]*x-c[3]*y+mem[p+1];mem[p+1]=c[2]*x-c[4]*y;return y;}
 function tailEnergy(n){let sum=0,p=cursor-n;if(p<0)p+=S;for(let i=0;i<n;i++){sum+=ring[p];if(++p===S)p=0;}return sum/n;}
 function row(m,s){
  const a=reading(m,count>=M),b=reading(s,count>=S);
  rows.push({t:count/rate,m:a.value,s:b.value,mState:a.state,sState:b.state});
 }
 function push(channels){
  if(channels.length!==nch||channels.some(c=>c.length!==channels[0].length)||count+channels[0].length>totalFrames)throw Error('Radar PCM coverage mismatch.');
  const left=channels[0],right=channels[1];
  for(let i=0;i<left.length;i++){
   const l=left[i],r=right?right[i]:0;
   if(!Number.isFinite(l)||!Number.isFinite(r))throw Error('Radar cannot measure non-finite PCM.');
   if(l!==0||r!==0)nonzero=true;
   const a=filter(filter(l,shelf,0),high,2),b=right?filter(filter(r,shelf,4),high,6):0,e=a*a+b*b;
   if(!Number.isFinite(e))throw Error('Radar weighted signal is non-finite.');
   bucket+=e;ring[cursor]=e;if(++cursor===S)cursor=0;count++;
   if(count%hop===0){
    buckets.push(bucket);bucket=0;if(buckets.length>30)buckets.shift();
    const m=count>=M?buckets.slice(-4).reduce((s,x)=>s+x,0)/M:0,s=count>=S?buckets.reduce((s,x)=>s+x,0)/S:0;
    if(count>=M)blocks.push(m);row(m,s);
   }
  }
 }
 function finish(){
  if(count!==totalFrames)throw Error('Radar requires complete programme PCM.');
  // Exact last partial hop, if any; never include it in standard integrated
  // overlapping 400 ms gates. Every display timestamp is a window endpoint.
  if(count%hop)row(count>=M?tailEnergy(M):0,count>=S?tailEnergy(S):0);
  const first=blocks.filter(e=>e>=ABS_GATE),gate=first.length?mean(first)/10:Infinity,passed=first.filter(e=>e>=gate);
  return {duration:count/rate,hopSeconds:HOP,rows,integrated:passed.length?lufs(mean(passed)):null,
   integratedState:passed.length?'measured':count>=M&&!nonzero?'silence':'unmeasured',
   integratedReason:passed.length?null:count<M?'Programme shorter than 400 ms.':nonzero?'Programme below the −70 LUFS absolute gate.':null,
   integratedBlocks:blocks.length,gatedBlocks:passed.length};
 }
 return {push,finish};
}
export function analyzeLoudness(channels,rate){
 const analyzer=createLoudnessAnalyzer(rate,channels.length,channels[0]?.length??0);
 analyzer.push(channels);return analyzer.finish();
}
// Incremental worker transfer: one bounded chunk at a time, not a second
// whole-programme PCM copy. Ack gives backpressure to the host.
if(typeof self!=='undefined'&&!('document' in globalThis)){
 let analyzer=null,token=null;
 self.onmessage=({data})=>{
  try{
   if(data.type==='start'){token=data.token;analyzer=createLoudnessAnalyzer(data.rate,data.channels,data.totalFrames);self.postMessage({type:'ack',token});}
   else if(token===data.token&&analyzer){
    if(data.type==='chunk'){analyzer.push(data.channels);self.postMessage({type:'ack',token});}
    else if(data.type==='finish'){const result=analyzer.finish();analyzer=null;self.postMessage({type:'result',token,result});}
   }
  }catch(e){analyzer=null;self.postMessage({type:'error',token,error:String(e?.message??e)});}
 };
}

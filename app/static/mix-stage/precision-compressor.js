const toGain=db=>10**(db/20);
const bound=(v,lo,hi,def)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):def;
export const compressorLookaheadSamples=rate=>Math.floor(rate*.006);

// Linked peak compressor. Timing is T90 in dB: on a sustained step, the
// envelope completes 90% of the specified gain change in the selected time.
export class PrecisionCompressor {
 constructor(rate,params={}){
  this.rate=rate;this.type='dubcomp';this.reductionDb=0;
  this.lag=compressorLookaheadSamples(rate);this.cursor=0;
  this.history=[new Float32Array(this.lag),new Float32Array(this.lag)];
  this.peaks=new Float64Array(this.lag+2);this.frames=new Float64Array(this.lag+2);
  this.frame=0;this.head=0;this.tail=0;
  this.set(params);
 }
 set(p){
  this.threshold=bound(p.threshold,p.legacy?-60:-48,0,-18);
  this.slope=1-1/bound(p.ratio,1,20,4);
  this.knee=bound(p.knee,0,40,18);
  const pole=ms=>-Math.expm1(-Math.log(10)*1000/(ms*this.rate));
  this.attack=pole(bound(p.attack,1,200,10));this.release=pole(bound(p.release,20,1000,180));
 }
 process(input,output){
  if(!output.length)return;
  let db=this.reductionDb,at=this.cursor,n=this.frame,h=this.head,t=this.tail;
  const l=this.history[0],r=this.history[1],k=this.knee,peaks=this.peaks,frames=this.frames,cap=peaks.length;
  for(let j=0;j<output[0].length;j++){
   const a=l[at],b=r[at];
   const x=input[0]?.[j]??0,y=input[1]?.[j]??0;
   l[at]=x;r[at]=y;
   if(++at===this.lag)at=0;
   // The delayed output sees the leading edge before it arrives. Include the
   // output sample itself in the detector window so a short peak cannot end
   // its own gain reduction before reaching the output.
   const peak=Math.max(Math.abs(x),Math.abs(y));
   while(h!==t&&frames[h]<n-this.lag)h=(h+1)%cap;
   while(h!==t){const prev=(t+cap-1)%cap;if(peaks[prev]>peak)break;t=prev;}
   peaks[t]=peak;frames[t]=n++;t=(t+1)%cap;
   const over=20*Math.log10(Math.max(1e-12,peaks[h]))-this.threshold;
   const target=this.slope*(over>=k/2?over:k>0&&over>-k/2?(over+k/2)**2/(2*k):0);
   db+=(target-db)*(target>db?this.attack:this.release);
   const gain=toGain(-db);
   output[0][j]=a*gain;if(output[1])output[1][j]=b*gain;
  }
  this.cursor=at;this.frame=n;this.head=h;this.tail=t;this.reductionDb=db;
 }
}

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
  let db=this.reductionDb,at=this.cursor;const l=this.history[0],r=this.history[1],k=this.knee;
  for(let j=0;j<output[0].length;j++){
   const a=l[at],b=r[at];
   l[at]=input[0]?.[j]??0;r[at]=input[1]?.[j]??0;
   if(++at===this.lag)at=0;
   const over=20*Math.log10(Math.max(1e-12,Math.abs(a),Math.abs(b)))-this.threshold;
   const target=this.slope*(over>=k/2?over:k>0&&over>-k/2?(over+k/2)**2/(2*k):0);
   db+=(target-db)*(target>db?this.attack:this.release);
   const gain=toGain(-db);
   output[0][j]=a*gain;if(output[1])output[1][j]=b*gain;
  }
  this.cursor=at;this.reductionDb=db;
 }
}

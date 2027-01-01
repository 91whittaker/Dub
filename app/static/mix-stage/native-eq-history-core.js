// Research-only Chrome157/Linux-compatible static Biquad arithmetic.
// Exact static mono native reference independently established by Jojo;
// stereo, automation and other OS/browser compatibility still require tests.
const F=Math.fround,LN10=Math.LN10,SHAPES=['peaking','lowshelf','highshelf','lowpass','highpass','notch','bandpass'];
export const EQ_HISTORY_SHAPES=Object.freeze(SHAPES);
export function nativeEqCoefficients(rate,type,frequency,Q,gain,out=new Float64Array(5)){
 const f=Math.max(0,Math.min(rate/2,F(frequency))),q=F(Q),db=F(gain);
 const w=Math.PI*(f/(rate/2)),sn=Math.sin(w),c=Math.cos(w);
 const A=F(Math.exp(F(db*LN10/40))),g=F(Math.exp(F(q*LN10*.05))),alpha=sn/(2*Math.max(q,1e-12)),alphaDb=sn/(2*g);
 const shelfAlpha=.5*sn*Math.sqrt(2),S=2*Math.sqrt(A)*shelfAlpha;
 let b0,b1,b2,a0,a1,a2;
 const flat=v=>{out[0]=v;out[1]=out[2]=out[3]=out[4]=0;return out;};
 if(f===0||f===rate/2){
  if(type==='lowpass')return flat(f===0?0:1);
  if(type==='highpass')return flat(f===0?1:0);
  if(type==='bandpass')return flat(0);
  if(type==='lowshelf')return flat(f===0?1:A*A);
  if(type==='highshelf')return flat(f===0?A*A:1);
  return flat(1);
 }
 switch(type){
  case 'peaking': b0=1+alpha*A;b1=-2*c;b2=1-alpha*A;a0=1+alpha/A;a1=-2*c;a2=1-alpha/A;break;
  case 'lowpass': b0=(1-c)/2;b1=1-c;b2=b0;a0=1+alphaDb;a1=-2*c;a2=1-alphaDb;break;
  case 'highpass': b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+alphaDb;a1=-2*c;a2=1-alphaDb;break;
  case 'bandpass': b0=alpha;b1=0;b2=-alpha;a0=1+alpha;a1=-2*c;a2=1-alpha;break;
  case 'notch': b0=1;b1=-2*c;b2=1;a0=1+alpha;a1=-2*c;a2=1-alpha;break;
  case 'lowshelf':{
   const plus=A+1,minus=A-1;b0=A*(plus-minus*c+S);b1=2*A*(minus-plus*c);b2=A*(plus-minus*c-S);a0=plus+minus*c+S;a1=-2*(minus+plus*c);a2=plus+minus*c-S;break;}
  case 'highshelf':{
   const plus=A+1,minus=A-1;b0=A*(plus+minus*c+S);b1=-2*A*(minus+plus*c);b2=A*(plus+minus*c-S);a0=plus-minus*c+S;a1=2*(minus-plus*c);a2=plus-minus*c-S;break;}
  default:throw Error('Unsupported native-equivalent EQ shape');
 }
 out[0]=b0/a0;out[1]=b1/a0;out[2]=b2/a0;out[3]=a1/a0;out[4]=a2/a0;return out;
}
export class NativeEqHistoryCore{
 constructor(rate,channels,types){
  if(!Number.isFinite(rate)||![1,2].includes(channels)||!types.length||types.length>9||types.some(t=>!SHAPES.includes(t)))throw Error('Invalid EQ history configuration');
  this.rate=rate;this.channels=channels;this.types=[...types];this.state=new Float32Array(channels*types.length*4);
  this.coeffs=types.map(()=>new Float64Array(5));this.last=types.map(()=>[NaN,NaN,NaN]);
 }
 process(input,output,params){
  const count=this.types.length,frames=output[0]?.length??0;
  for(let i=0;i<frames;i++){
   for(let j=0;j<count;j++){
    const sample=name=>{const a=params[name+j];return a.length===1?a[0]:a[i];};
    const f=sample('frequency'),q=sample('q'),g=sample('gain'),last=this.last[j],shape=params['shape'+j]?.[0];
    if(Number.isInteger(shape)&&SHAPES[shape]&&SHAPES[shape]!==this.types[j]){this.types[j]=SHAPES[shape];last[0]=NaN;for(let c=0;c<this.channels;c++)this.state.fill(0,(c*count+j)*4,(c*count+j)*4+4);}
    if(last[0]!==f||last[1]!==q||last[2]!==g){nativeEqCoefficients(this.rate,this.types[j],f,q,g,this.coeffs[j]);last[0]=f;last[1]=q;last[2]=g;}
   }
   for(let c=0;c<output.length;c++){
    const raw=input[c]?.[i],z=this.state;let x=Number.isFinite(raw)?raw:0;
    for(let j=0;j<count;j++){
     const k=(c*count+j)*4,b=this.coeffs[j],y=F(b[0]*x+b[1]*z[k]+b[2]*z[k+1]-b[3]*z[k+2]-b[4]*z[k+3]);
     z[k+1]=z[k];z[k]=x;z[k+3]=z[k+2];z[k+2]=y;x=y;
    }
    output[c][i]=x;
   }
  }
 }
 snapshot(){return {version:1,profile:'chrome157-linux-f32',rate:this.rate,channels:this.channels,types:this.types.slice(),state:this.state.slice()};}
 restore(s){if(s?.version!==1||s.profile!=='chrome157-linux-f32'||s.rate!==this.rate||s.channels!==this.channels||!Array.isArray(s.types)||s.types.length!==this.types.length||s.types.some(t=>!SHAPES.includes(t))||!(s.state instanceof Float32Array)||s.state.length!==this.state.length||!s.state.every(Number.isFinite))throw Error('Incompatible EQ history snapshot');this.types=[...s.types];this.last.forEach(a=>a[0]=NaN);this.state.set(s.state);}
}

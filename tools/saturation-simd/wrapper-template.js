const i0=x=>{let t=1,s=1;for(let i=1;i<30;i++){t*=x*x/(4*i*i);s+=t;if(t<1e-15*s)break;}return s;},B=8.6,base=i0(B);
const filter=(half)=>{const taps=[];let sum=0;for(let j=1;j<half*2;j+=2){const x=j-half,v=Math.sin(Math.PI*x/2)/(Math.PI*x)*i0(B*Math.sqrt(1-(x/half)**2))/base;taps.push([j,v]);sum+=v;}
 return {half,weights:Float64Array.from(taps.slice(0,taps.length/2),([j,v])=>v*.5/sum)};};
const filters=[filter(64),filter(24),filter(16)],L=2*filters.reduce((s,f,i)=>s+f.half/2**(i+1),0);
export const SATURATION_LATENCY=L;
const curve=Float64Array.from({length:4097},(_,i)=>Math.tanh(1.75*(i/2048-1))/1.75);
class Up{
 constructor(f){this.f=f;this.a=new Float64Array(512);this.p=0;this.out=new Float64Array(2);}
 tick(x){const a=this.a,p=this.p,f=this.f;a[p+256]=a[p]=x;this.out[0]=a[p+256-f.half/2];let y=0;for(let j=0;j<f.weights.length;j++)y+=f.weights[j]*(a[p+256-j]+a[p+256-(f.half-1-j)]);this.out[1]=2*y;this.p=(p+1)&255;return this.out;}
}
class Down{
 constructor(f){this.f=f;this.a=new Float64Array(512);this.p=0;this.out=0;}
 tick(x){const a=this.a,p=this.p,f=this.f;a[p+256]=a[p]=x;this.p=(p+1)&255;if(p&1)return false;
 let z=.5*a[p+256-f.half];for(let j=0;j<f.weights.length;j++){const at=2*j+1;z+=f.weights[j]*(a[p+256-at]+a[p+256-(2*f.half-at)]);}this.out=z;return true;}
}
const create=()=>({up:filters.map(f=>new Up(f)),down:filters.map(f=>new Down(f))});
function sample(s,x,drive=1,nonlinear=false){
 const up=s.up,down=s.down,a=up[0].tick(x);let y=0;
 for(let i=0;i<2;i++){const b=up[1].tick(a[i]);for(let j=0;j<2;j++){const c=up[2].tick(b[j]);for(let k=0;k<2;k++){let v=c[k];
 if(nonlinear){const z=(Math.max(-1,Math.min(1,v*drive))+1)*2048,n=z|0;v=n===4096?curve[n]:curve[n]+(curve[n+1]-curve[n])*(z-n);}
 if(down[2].tick(v)&&down[1].tick(down[2].out)&&down[0].tick(down[1].out))y=down[0].out;
 }}}
 return y;
}
// Exact finite composite linear response for dry; avoid running duplicate resampler.
const dryKernel=(()=>{const state=create();return Float64Array.from({length:2*L+3},(_,n)=>sample(state,n===0?1:0));})();

// Generated from the documented LLVM SIMD kernel. Module uses only private fixed memory.
const data='__BASE64_WASM__';
const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',bytes=new Uint8Array(Math.floor(data.replace(/=+$/,'').length*6/8));
let bits=0,acc=0,pos=0;for(const c of data){if(c==='=')break;acc=(acc<<6)|chars.indexOf(c);bits+=6;if(bits>=8){bits-=8;bytes[pos++]=acc>>bits&255;}}
let engine=null;try{if(typeof WebAssembly!=='undefined'&&WebAssembly.validate(bytes))engine=new WebAssembly.Module(bytes);}catch(_){/* Use exactly the same filter and transfer in scalar JS. */}
if(typeof AudioWorkletProcessor!=='undefined'){
 class Sat8 extends AudioWorkletProcessor{
  static get parameterDescriptors(){return [{name:'drive',defaultValue:0,minValue:0,maxValue:24,automationRate:'a-rate'}];}
  constructor(){
   super();this.wasm=new WebAssembly.Instance(engine);const a=this.wasm.exports.memory.buffer;
   const w=new Float64Array(a,57600,52);let i=0;for(const f of filters){w.set(f.weights,i);i+=f.weights.length;}
   new Float64Array(a,58112,163).set(dryKernel);
   const cv=new Float64Array(a,60000,4098);cv.set(curve);cv[4097]=cv[4096];
   this.input=new Float64Array(a,94000,256);this.drives=new Float64Array(a,96048,256);
   this.wet=new Float64Array(a,98096,256);this.dry=new Float64Array(a,100144,256);
   this.silentFrames=0;this.port.onmessage=e=>{if(e.data==='dispose')this.disposed=true;};
  }
  process(ins,outs,params){
   if(this.disposed)return false;const [a]=ins,[wet,dry]=outs;if(!wet.length)return true;
   let active=false;outer:for(const channel of a)for(const v of channel)if(v){active=true;break outer;}
   if(!active&&this.silentFrames>=dryKernel.length){for(const o of [...wet,...dry])o.fill(0);return true;}
   const n=wet[0].length;
   // Support even a future non-128 frame render quantum, still fixed 128-frame scratch.
   for(let lo=0;lo<n;lo+=128){const count=Math.min(128,n-lo);
    for(let j=0;j<count;j++){const i=lo+j;
     this.drives[j]=10**((params.drive.length===1?params.drive[0]:params.drive[i])/20);
     const l=a[0]?.[i],r=a[1]?.[i];this.input[2*j]=Number.isFinite(l)?l:0;this.input[2*j+1]=Number.isFinite(r)?r:0;
    }
    this.wasm.exports.run(count);
    for(let c=0;c<wet.length;c++)for(let j=0;j<count;j++){wet[c][lo+j]=this.wet[2*j+c];dry[c][lo+j]=this.dry[2*j+c];}
   }
   this.silentFrames=active?0:Math.min(dryKernel.length,this.silentFrames+n);return true;
  }
 }

 class ScalarSat8 extends AudioWorkletProcessor{
  static get parameterDescriptors(){return [{name:'drive',defaultValue:0,minValue:0,maxValue:24,automationRate:'a-rate'}];}
  constructor(){super();this.channels=Array.from({length:2},()=>({wet:create(),dry:new Float64Array(512)}));this.p=0;this.silentFrames=0;this.port.onmessage=e=>{if(e.data==='dispose')this.disposed=true;};}
  process(ins,outs,params){
   if(this.disposed)return false;const [a]=ins,[wet,dry]=outs;
   if(!wet.length)return true;
   let active=false;outer:for(const channel of a)for(const v of channel)if(v){active=true;break outer;}
   if(!active&&this.silentFrames>=dryKernel.length){for(const o of [...wet,...dry])o.fill(0);return true;}
   let p=this.p;
   for(let i=0;i<wet[0].length;i++){const drive=10**((params.drive.length===1?params.drive[0]:params.drive[i])/20);
    for(let c=0;c<wet.length;c++){const state=this.channels[c],value=a[c]?.[i],x=Number.isFinite(value)?value:0,mem=state.dry;mem[p+256]=mem[p]=x;wet[c][i]=sample(state.wet,x,drive,true);
     let d=dryKernel[L]*mem[p+256-L];for(let j=0;j<L;j++)d+=dryKernel[j]*(mem[p+256-j]+mem[p+256-(2*L-j)]);dry[c][i]=d;}
    p=(p+1)&255;
   }
   this.silentFrames=active?0:Math.min(dryKernel.length,this.silentFrames+wet[0].length);this.p=p;return true;
  }
 }

 registerProcessor('dub-saturation-8x-v1',engine?Sat8:ScalarSat8);
}

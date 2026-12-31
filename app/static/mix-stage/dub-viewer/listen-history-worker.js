// Measure fixed-cadence scrolling spectra from captured master PCM, even
// when the UI thread misses animation frames. Never interpolate missing PCM.
// HD-only multiresolution analysis: a calibrated long low-frequency
// observation and shorter treble window. Other listening modes unchanged.
importScripts('./bass-window-data.js?v=dec31-window-r1');
const plans=new Map();let rate=0,gen=-1,expected=-1,ring=null,head=0,used=0,hd=false;
const focusCount=rate=>rate>56000?32768:18432;
function plan(n){if(plans.has(n))return plans.get(n);const rev=new Uint32Array(n),win=new Float64Array(n),cos=new Float64Array(n/2),sin=new Float64Array(n/2);for(let i=0;i<n;i++){let v=i,k=0;for(let b=n;b>1;b>>=1){k=k*2+(v&1);v>>=1;}rev[i]=k;win[i]=.42-.5*Math.cos(2*Math.PI*i/n)+.08*Math.cos(4*Math.PI*i/n);}for(let i=0;i<n/2;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=-Math.sin(2*Math.PI*i/n);}const p={rev,win,cos,sin,re:new Float64Array(n),im:new Float64Array(n)};plans.set(n,p);return p;}
function measure(n,custom=false){const {rev,win,cos,sin,re,im}=plan(n),coeff=custom?(rate>56000?globalThis.DubBassWindows.slow:globalThis.DubBassWindows.fast):win,count=coeff.length,pad=n-count,off=(head-count+ring.length)%ring.length;im.fill(0);for(let i=0;i<n;i++)re[rev[i]]=i<pad?0:ring[(off+i-pad)%ring.length]*coeff[i-pad];for(let k=2;k<=n;k*=2){const h=k/2,stride=n/k;for(let a=0;a<n;a+=k)for(let j=0;j<h;j++){const i=a+j,z=i+h,v=j*stride,r=re[z]*cos[v]-im[z]*sin[v],m=re[z]*sin[v]+im[z]*cos[v];re[z]=re[i]-r;im[z]=im[i]-m;re[i]+=r;im[i]+=m;}}return {re,im,count};}
function reset(g,r,h=false){gen=g;rate=r;hd=!!h;ring=new Float32Array(hd?32768:rate>56000?32768:16384);head=used=0;expected=-1;}
self.onmessage=({data:q})=>{if(q.reset){reset(q.generation,q.rate,q.hd);return;}if(!(q.pcm instanceof Float32Array)||!Number.isFinite(q.rate)||q.rate<22050||q.rate>192000||!Number.isInteger(q.first)||q.end-q.first!==q.pcm.length)return;if(q.generation!==gen||q.rate!==rate||expected!==-1&&q.first!==expected)reset(q.generation,q.rate,hd);expected=q.end;for(const x of q.pcm){ring[head]=x;head=(head+1)%ring.length;used=Math.min(used+1,ring.length);}if(used<(hd?focusCount(rate):ring.length))return;
 const edge=Math.ceil(250*8192/rate)*rate/8192,treble=Math.ceil(5000*4096/rate)*rate/4096;
 const regions=hd?[[32768,20,edge,true],[8192,edge,treble],[4096,treble,20000.01]]:[[ring.length,20,180],[8192,180,20000.01]];
 const raw=[];for(const [n,lo,hi,custom] of regions){const {re,im,count}=measure(n,custom),step=rate/n;for(let i=Math.ceil(lo/step);i<Math.min(n/2,Math.ceil(hi/step));i++){const v=Math.hypot(re[i],im[i])/count;raw.push(i*step,v>0?20*Math.log10(v):-Infinity);}}
 const row=Float32Array.from(raw);self.postMessage({generation:gen,end:q.end,rate,hd,raw:row},[row.buffer]);
};

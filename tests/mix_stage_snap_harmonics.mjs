// Formant-rich synthetic voice with drift, breaths, and note changes. No audio files required.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const data=await readFile(new URL('../app/static/mix-stage/pitch-build417.js',import.meta.url));
const {DubPitch}=await import('data:text/javascript;base64,'+data.toString('base64'));
const rate=48000, block=128, seconds=3.6, N=Math.floor(seconds*rate/block)*block;
const source=new Float32Array(N);let phase=0,pulse=1234567;
const notes=[57,60,64,60,57,64],steps=[56.61,60.42,63.52,60.27,57.41,64.39];
const harmonics=Array.from({length:34},(_,k)=>{let f=(k+1)*242;return (.17+.85*Math.exp(-((f-760)**2)/(2*175**2))+.55*Math.exp(-((f-1310)**2)/(2*200**2))+.19*Math.exp(-((f-2650)**2)/(2*270**2)))/(k+1);});
for(let i=0;i<N;i++){
 const t=i/rate, seg=Math.min(notes.length-1,Math.floor(t/.6)),pos=t-seg*.6;
 const glide=seg?Math.max(0,1-pos/.035):0,m=steps[seg]*(1-glide)+steps[seg-1<0?0:seg-1]*glide+.22*Math.sin(2*Math.PI*5.3*t);
 phase+=2*Math.PI*440*2**((m-69)/12)/rate;
 pulse=(1664525*pulse+1013904223)>>>0;
 const env=Math.min(1,Math.max(0,(pos-.065)*80),Math.max(0,(.57-pos)*90));
 source[i]=.43*env*harmonics.reduce((a,x,k)=>a+x*Math.sin((k+1)*phase+.6*k),0)+(pos>=.024&&pos<.069?.025*Math.sin(2*Math.PI*4700*t)*(pulse/2**32-.5):0);
}
const controls={root:0,scale:1,amount:100,speed:2,humanize:0,tolerance:0};
function render(C,p){const d=new C(rate);d.set(p);const out=new Float32Array(N);for(let i=0;i<N;i+=block)d.process([source.subarray(i,i+block)],[out.subarray(i,i+block)]);return out;}
function pitch(y,start,ref){
 const len=1100, aim=rate/(440*2**((ref-69)/12)),lo=Math.floor(aim*.89),hi=Math.ceil(aim*1.12),vals=[];
 for(let k=lo;k<=hi;k++){let xy=0,xx=0,yy=0;for(let j=0;j<len;j++){const a=y[start+j],b=y[start+j+k];xy+=a*b;xx+=a*a;yy+=b*b;}vals.push(xy/Math.sqrt(xx*yy));}
 let ix=vals.indexOf(Math.max(...vals));const [l,m,r]=[vals[ix-1],vals[ix],vals[ix+1]],d=l-2*m+r;
 const period=lo+ix+(Number.isFinite(d)&&d<0?.5*(l-r)/d:0);
 return {cents:1200*Math.log2(aim/period),corr:m};
}
function assess(y){
 const data=[];for(let s=0;s<notes.length;s++)for(let offset=.10;offset<.51;offset+=.012){const start=Math.floor((s*.6+offset+.025)*rate);data.push(pitch(y,start,notes[s]));}
 function pct(a,p){return a.slice().sort((x,y)=>x-y)[Math.floor(p*(a.length-1))];}
 let rawNoise=0,noise=0,deriv=0;
 for(let s=0;s<notes.length;s++)for(let j=Math.floor((s*.6+.03)*rate);j<Math.floor((s*.6+.052)*rate);j++){const a=source[j],b=y[j+1200];rawNoise+=a*a;noise+=(a-b)**2;}
 for(let i=1;i<y.length;i++)deriv=Math.max(deriv,Math.abs(y[i]-y[i-1]));
 return {median_error_cents:pct(data.map(d=>Math.abs(d.cents)),.5),p90_error_cents:pct(data.map(d=>Math.abs(d.cents)),.9),p10_period_similarity:pct(data.map(d=>d.corr),.1),unvoiced_error_rms_ratio:Math.sqrt(noise/rawNoise),max_sample_jump:deriv};
}
const snap=assess(render(DubPitch,controls));
console.log(snap);
assert.ok(snap.p90_error_cents<9,'Snap must hold the note on a drifting harmonic source');
assert.ok(snap.p10_period_similarity>.993,'Snap should retain the periodic vocal shape');
assert.ok(snap.unvoiced_error_rms_ratio<1e-5,'Unvoiced input must stay unchanged');
const dry=render(DubPitch,{...controls,amount:0});
assert.deepEqual(dry,source,'Amount zero must stay sample exact');

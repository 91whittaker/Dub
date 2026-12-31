// Dub Viewer integration of the original V6 Kaleidoscope.
// Visualization only: the actual Stage Master tap, no file source or transport.
(function(){
function mount(root,{tap,clock,palette}){
 const panel=document.createElement('section');panel.id='dubKaleidoscopeView';panel.hidden=true;
 panel.innerHTML=`<header><span><b>Kaleidoscope</b><small>Master spectrum · beat-synced</small></span><div class="dk-controls"><label>Symmetry <select data-key="sym"><option>6</option><option selected>8</option><option>12</option><option>16</option></select></label><label>Detail <select data-key="style"><option value="0">Filaments</option><option value="1">Glass</option><option value="2">Ribbons</option></select></label><label>Intensity <input data-key="sens" type="range" min=".6" max="1.6" step=".05" value="1"></label><label>Bass band peak dBFS <input data-key="threshold" type="range" min="-45" max="0" step="1" value="-12"><output data-key="thresholdValue">−12 dB</output></label></div></header><div class="dk-stage"><canvas data-key="view" role="img" aria-label="Audio-reactive kaleidoscope based on master spectrum"></canvas></div><footer><output data-key="mode">Press Play to measure master mix</output><output data-key="syncStatus">Session grid</output><output data-key="dominant">Dominant band: —</output></footer>`;
 root.append(panel);
 const $=key=>panel.querySelector('[data-key="'+key+'"]'), view=$('view'),stage=panel.querySelector('.dk-stage'),N=48;
 const T=48,dbMin=-80,dbMax=0,bandEdges=Array.from({length:N+1},(_,i)=>20*Math.pow(1000,i/N));
 const smooth=new Float32Array(N),energy=new Float32Array(N),texData=new Uint8Array(N*T),previousEnergy=new Float32Array(N);
 let context=null,analyser=null,source=null,spectrum=null,fastAnalyser=null,fastSpectrum=null,fastWave=null,bassHP=null,bassLP=null,bassSplit=null,bassAnalysers=[],bassWave=null,sink=null,last=0,gl=null,program=null,texture=null,loc={},fallback=null,drawCount=0;
 let active=false,raf=0,primedAt=Infinity,prevSeconds=null,prevEpoch=null,measured=false,latestClock={};
const colors={
 rainbow:[[122,26,221],[30,55,247],[0,212,255],[0,229,66],[255,232,0],[255,24,12]],
 blue:[[8,13,30],[18,45,101],[31,106,194],[80,190,240],[162,222,255],[237,249,255]],
 warm:[[22,13,21],[100,36,67],[181,70,65],[224,137,66],[246,202,125],[255,243,209]],
 heat:[[0,24,0],[0,90,0],[31,179,0],[224,228,0],[255,156,0],[255,24,0]]
};
let motion=[0,0,0,0],envelope=[0,0,0,0],lastHistory=-Infinity,historyRows=0,centroid=.5,flux=0,bassLight=0,centroidTarget=.5,fluxTarget=0,bassDb=-160,regularPulse=0,bassMove=0;
class PulseEngine {
 constructor(){this.reset();}
 reset(){this.bassBase=-80;this.regBase=0;this.bassClock=1;this.regClock=1;this.bassAmp=0;this.regAmp=0;this.bassArmed=true;this.regArmed=true;}
 step(db,level,threshold,dt){
  let rise=db-this.bassBase,regularRise=level-this.regBase;
  this.bassBase+=(Math.max(-80,db)-this.bassBase)*(1-Math.exp(-dt/.38));
  this.regBase+=(level-this.regBase)*(1-Math.exp(-dt/.28));
  this.bassClock+=dt;this.regClock+=dt;
  if(db<threshold-4||rise<2.5)this.bassArmed=true;
  if(regularRise<.025)this.regArmed=true;
  if(this.bassArmed&&db>=threshold&&rise>=5&&this.bassClock>=.18){
   this.bassAmp=Math.min(1,.65+Math.max(0,db-threshold)/10+Math.max(0,rise-5)/45);
   this.bassClock=0;this.bassArmed=false;
  }
  if(this.regArmed&&level>.19&&regularRise>.065&&this.regClock>=.14){
   this.regAmp=Math.min(1,.25+regularRise*2.1);this.regClock=0;this.regArmed=false;
  }
  // For ordinary activity, use a half-sine that starts and finishes at rest.
  let regular=this.regClock<.32?this.regAmp*Math.sin(Math.PI*this.regClock/.32):0;
  // Bass hits attack rapidly and fall with a quarter-cosine, never a flash.
  let u=this.bassClock,bass=u<.025?this.bassAmp*Math.sin(Math.PI*.5*u/.025):u<.42?this.bassAmp*Math.pow(Math.cos(Math.PI*.5*(u-.025)/.395),2):0;
  return {bass,regular};
 }
}
const pulses=new PulseEngine();
function resetHistory(){texData.fill(0);previousEnergy.fill(0);historyRows=0;lastHistory=-Infinity;flux=0;centroid=.5;bassLight=0;regularPulse=0;bassMove=0;centroidTarget=.5;fluxTarget=0;motion.fill(0);envelope.fill(0);bassDb=-160;pulses.reset();}
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
function rgb(v,key=palette()){let z=clamp(v)*(colors[key].length-1),i=Math.min(colors[key].length-2,Math.floor(z)),t=z-i;return colors[key][i].map((x,j)=>Math.round(x+(colors[key][i+1][j]-x)*t));}
function css(v,key){return 'rgb('+rgb(v,key).join(',')+')';}
function readBands(data,rate,fft,out){const step=rate/fft;for(let j=0;j<N;j++){let lo=bandEdges[j],hi=Math.min(bandEdges[j+1],rate/2);if(hi<=lo){out[j]=0;continue;}let sum=0,wt=0;const first=Math.max(1,Math.floor(lo/step-.5)),end=Math.min(data.length,Math.ceil(hi/step+.5));for(let i=first;i<end;i++){const w=Math.max(0,Math.min(hi,(i+.5)*step)-Math.max(lo,(i-.5)*step));if(w>0){sum+=w*Math.pow(10,Math.max(-160,data[i])/10);wt+=w;}}const db=wt?10*Math.log10(Math.max(1e-16,sum/wt)):-160;out[j]=clamp((db-dbMin)/(dbMax-dbMin));}}
const vertex='attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}';
const fragment=`
precision mediump float;
uniform vec2 res;uniform sampler2D bands;uniform float symmetry,detail,sensitivity,signalGate,paletteKind;uniform vec4 pulse;uniform float centerBand,fluxPulse,historyFill,bassGlow,regularPulse,bassMove;uniform vec3 c0,c1,c2,c3,c4,c5;
float band(float x){return texture2D(bands,vec2(clamp(x,.011,.989),.0104167)).r;}
float hist(float x,float age){return texture2D(bands,vec2(clamp(x,.011,.989),clamp(age,.0104167,.9895833))).r;}
vec3 palette(float x){float f=clamp(x,0.,1.)*5.;if(f<1.)return mix(c0,c1,f);if(f<2.)return mix(c1,c2,f-1.);if(f<3.)return mix(c2,c3,f-2.);if(f<4.)return mix(c3,c4,f-3.);return mix(c4,c5,f-4.);}
void main(){
 vec2 uv=(gl_FragCoord.xy-res*.5)/min(res.x,res.y)*2.;float r=length(uv);
 float theta=atan(uv.y,uv.x);float w=6.2831853/max(4.,symmetry);
 float folded=abs(mod(theta+w*.5,w)-w*.5)/(w*.5);
 float x=clamp(r/.91,0.,1.);float e=band(x);float bass=band(.12);float mids=band(.49);float high=band(.83);
 // Frequency is radial. Symmetry and decorative line texture do not create additional frequency measurements.
 float phase=folded*3.1415926;float taper=sin(3.14159*x);float bassFast=clamp(pulse.x*sensitivity,0.,1.);float midFast=clamp(pulse.y*sensitivity,0.,1.);float highFast=clamp(pulse.z*sensitivity,0.,1.);float loud=clamp(pulse.w*sensitivity,0.,1.);
 float edge=min(.970,.32+.025*bassFast+.065*loud+.22*pow(abs(cos(phase)),1.5+4.*midFast)+.033*highFast*cos(phase*8.)+.29*bassMove+.105*regularPulse);
 float shape=1.-smoothstep(edge-.045,edge+.045,r);
 float soft=exp(-abs(r-edge)*32.)*.33;
 float fold=sin(phase*(2.+2.*midFast)+r*(13.+mids*12.+7.*highFast))* (.018+.12*e+.04*bassFast+.115*bassMove+.045*regularPulse);
 // Each mirrored lobe travels through real retained measurements. Strong
 // recent frequencies seed filaments; old samples fade rather than re-paint.
 float age=clamp(r*.88+folded*.135+fold*.24,.011,.989);
 float spectralCoord=clamp(.13+.74*folded+.25*sin(r*5.+phase*.8+centerBand*3.)*sin(3.1416*x),.011,.989);
 if(paletteKind>1.5)spectralCoord=clamp(folded+.18*sin(r*5.+phase*.8+centerBand*3.)*sin(3.1415926*folded),.001,.999);
 float waveEnergy=hist(spectralCoord,age);
 float nearEnergy=hist(spectralCoord,max(.011,age-.065));
 float priorEnergy=hist(spectralCoord,min(.989,age+.085));
 float rising=max(0.,nearEnergy-priorEnergy);
 float trail=(1.-age*.68)*smoothstep(0.,.08,historyFill-age+.06);
 float ringEnergy=hist(x,age);
 float drive=max(waveEnergy,ringEnergy*.88);
 // A measured onset accent moves through existing geometry; no synthetic spin.
 fold+=sin(phase*3.+r*18.)*fluxPulse*.12;

 float lattice=sin(r*(74.+40.*high+30.*highFast)+phase*6.+fold*10.);
 float fine=pow(.5+.5*sin(phase*(34.+10.*high)+r*95.+lattice*2.),11.);
 float weave=pow(.5+.5*cos(r*116.+phase*3.+fold*16.),8.);
 float contour=pow(.5+.5*cos((r+fold)*31.+phase*2.),10.);
 float spokes=pow(max(0.,cos(phase*2.)),28.);float halo=exp(-abs(r-edge)*10.)*.13;
 float styleGlow=detail<.5 ? (.42*fine+.32*weave+.45*contour) : detail<1.5 ? (.25*lattice*lattice+.62*contour+.2*spokes) : (.24*weave+.65*pow(.5+.5*sin(r*30.+phase*4.+fold*16.),5.));
 float k=clamp(drive*sensitivity,0.,1.);
 float hueMix=clamp(spectralCoord*.74+k*.26,0.,1.);
 vec3 energyCol=palette(k);
 vec3 toneCol=palette(hueMix);
 vec3 col=mix(energyCol,toneCol,.36+clamp(rising*3.,0.,1.)*.35);
 // Heat means energy only, and Rainbow retains its full frequency hues.
 if(paletteKind>.5&&paletteKind<1.5)col=energyCol;
 if(paletteKind>1.5)col=palette(spectralCoord);
 float deepBloom=pow(clamp(rising*3.+fluxPulse*.18+.15*drive,0.,1.),1.1);
 float flowLum=trail*(.3+.92*k)+deepBloom;

 vec3 light=col*(shape*(.105+1.00*styleGlow)*flowLum+soft*.55+halo*.5)*signalGate;
 light+=mix(col,paletteKind>.5?col:vec3(.92,.98,1.),.26)*shape*deepBloom*(.2+.55*contour+.45*fine)*signalGate;
 light+=(paletteKind>1.5?col:palette(clamp(.75*k+.22,0.,1.)))*shape*fine*contour*.18*signalGate*trail;
 light+=(paletteKind>1.5?col:palette(k))*exp(-r*7.)*.21*signalGate;
 // Gentle, short-lived light bloom on measured bass attacks; no global flash.
 light+=mix(col,paletteKind>.5?col:vec3(.68,.84,1.),.29)*bassGlow*signalGate*(exp(-r*6.)*.12+shape*(.055+.075*contour)+soft*.08);
 vec3 background=vec3(.013,.019,.034)+vec3(.009,.012,.025)*exp(-r*r*2.);
 if(paletteKind>.5&&paletteKind<1.5)background=vec3(.013,.013,0.);
 if(paletteKind>1.5)background=vec3(.009);
 gl_FragColor=vec4(background+light*(.85+.72*loud+.16*regularPulse),1.);
}`;
function initGL(){try{gl=view.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!gl)return false;function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);let p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,N,T,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,texData);for(let a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.LINEAR);for(let a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);for(let k of ['res','bands','symmetry','detail','sensitivity','signalGate','paletteKind','pulse','centerBand','fluxPulse','historyFill','bassGlow','regularPulse','bassMove','c0','c1','c2','c3','c4','c5'])loc[k]=gl.getUniformLocation(program,k);gl.uniform1i(loc.bands,0);return true;}catch(e){console.warn('WebGL renderer unavailable',e);return false;}}

let initialized=false;
function initRenderer(){if(initialized)return;initialized=true;if(!initGL()){const replacement=view.cloneNode();view.replaceWith(replacement);fallback=replacement.getContext('2d');gl=null;}}
function disconnect(){if(source&&analyser)try{source.disconnect(analyser);}catch(_){}if(source&&bassHP)try{source.disconnect(bassHP);}catch(_){}for(const n of [analyser,fastAnalyser,bassHP,bassLP,bassSplit,...bassAnalysers,sink])try{n?.disconnect();}catch(_){}source=analyser=fastAnalyser=bassHP=bassLP=bassSplit=sink=context=null;bassAnalysers=[];measured=false;}
function connect(){const node=tap();if(node===source)return;if(source)disconnect();if(!node)return;
 source=node;context=node.context;analyser=context.createAnalyser();analyser.fftSize=8192;analyser.smoothingTimeConstant=0;
 fastAnalyser=context.createAnalyser();fastAnalyser.fftSize=2048;fastAnalyser.smoothingTimeConstant=0;
 sink=context.createGain();sink.gain.value=0;source.connect(analyser);analyser.connect(fastAnalyser);fastAnalyser.connect(sink);sink.connect(context.destination);
 spectrum=new Float32Array(analyser.frequencyBinCount);fastSpectrum=new Float32Array(fastAnalyser.frequencyBinCount);fastWave=new Float32Array(fastAnalyser.fftSize);
 // Independent, muted stereo bass measurement. 20–220 Hz, two-pole
 // Butterworth edges, 42.7 ms peak window at 48 kHz. Not a true-peak meter.
 bassHP=context.createBiquadFilter();bassHP.type='highpass';bassHP.frequency.value=20;bassHP.Q.value=Math.SQRT1_2;
 bassLP=context.createBiquadFilter();bassLP.type='lowpass';bassLP.frequency.value=220;bassLP.Q.value=Math.SQRT1_2;
 bassSplit=context.createChannelSplitter(2);source.connect(bassHP);bassHP.connect(bassLP);bassLP.connect(bassSplit);
 bassAnalysers=Array.from({length:2},(_,i)=>{const a=context.createAnalyser();a.fftSize=2048;a.smoothingTimeConstant=0;bassSplit.connect(a,i);a.connect(sink);return a;});
 bassWave=new Float32Array(2048);
 primedAt=context.currentTime+analyser.fftSize/context.sampleRate;
 resetHistory();energy.fill(0);smooth.fill(0);
}
function fit(){const canvas=gl?view:fallback.canvas,w=stage.clientWidth,h=stage.clientHeight,ratio=Math.min(1.5,devicePixelRatio,1400/Math.max(w,h));let W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;if(gl)gl.viewport(0,0,W,H);}return [W,H];}
function draw2d(w,h,active){let g=fallback,R=Math.min(w,h)*(.30+.025*motion[0]+.07*motion[3]+.14*bassMove+.055*regularPulse);g.fillStyle=palette()==='heat'?'#040400':'#060912';g.fillRect(0,0,w,h);if(active<.01)return;g.save();g.translate(w/2,h/2);let n=Number($('sym').value),gain=Number($('sens').value);for(let k=0;k<n;k++){g.save();g.rotate(k*Math.PI*2/n);for(let i=1;i<N;i++){let e=clamp(smooth[i]*gain),r=R*i/(N-1),a=Math.PI/n*(.15+.68*e);g.strokeStyle=css(palette()==='rainbow'?i/(N-1):e);g.globalAlpha=.2+.65*e;g.lineWidth=.65+e;g.beginPath();g.moveTo(r*Math.cos(a),-r*Math.sin(a));g.quadraticCurveTo(r*(1+.16*e),0,r*Math.cos(a),r*Math.sin(a));g.stroke();}g.restore();}g.restore();}
function readFast(){fastAnalyser.getFloatFrequencyData(fastSpectrum);fastAnalyser.getFloatTimeDomainData(fastWave);let step=context.sampleRate/fastAnalyser.fftSize;for(let j=0;j<3;j++){let bounds=[[20,220],[220,2200],[2200,16000]][j],peak=-160;for(let i=Math.max(1,Math.ceil(bounds[0]/step));i<Math.min(fastSpectrum.length,Math.ceil(bounds[1]/step));i++)peak=Math.max(peak,fastSpectrum[i]);envelope[j]=clamp((peak+62)/52);}
 // Stereo bass peak, avoiding cancellation and strongest-bin underreading.
 let bp=0;for(const a of bassAnalysers){a.getFloatTimeDomainData(bassWave);for(const v of bassWave)bp=Math.max(bp,Math.abs(v));}
 bassDb=20*Math.log10(Math.max(1e-8,bp));envelope[0]=clamp((bassDb+46)/40);let square=0,peak=0;for(const v of fastWave){square+=v*v;peak=Math.max(peak,Math.abs(v));}let rms=Math.sqrt(square/fastWave.length);envelope[3]=clamp((20*Math.log10(Math.max(1e-8,Math.max(rms,peak*.55)))+52)/45);}

function tick(t){raf=0;if(!active||document.hidden)return;raf=requestAnimationFrame(tick);
 initRenderer();connect();let dt=Math.min(.1,Math.max(.001,(t-last)/1000||.016));last=t;
 const q=latestClock=clock()||{},seconds=Number(q.seconds)||0,running=!!q.running&&!q.scrubbing;
 const epochChanged=prevEpoch!==null&&q.epoch!==prevEpoch;
 if(epochChanged||prevSeconds!==null&&(seconds<prevSeconds-.06||seconds>prevSeconds+.3)){resetHistory();energy.fill(0);smooth.fill(0);if(context)primedAt=context.currentTime+analyser.fftSize/context.sampleRate;}
 prevSeconds=seconds;prevEpoch=q.epoch;
 measured=running&&!!analyser&&context.state==='running'&&context.currentTime>=primedAt;
 if(measured){analyser.getFloatFrequencyData(spectrum);readBands(spectrum,context.sampleRate,analyser.fftSize,energy);readFast();$('mode').textContent='Live measured master · '+(context.sampleRate/1000).toFixed(1)+' kHz';}
 else if(!source||running){energy.fill(0);$('mode').textContent=running?'Measuring master mix…':'Press Play to measure master mix';}
 else $('mode').textContent='Paused · measured frame';
 if(!measured){envelope.fill(0);bassDb=-160;}
 for(let j=0;j<4;j++){let tau=envelope[j]>motion[j] ? (j===0?.026:.035):.091;motion[j]+=(envelope[j]-motion[j])*(1-Math.exp(-dt/tau));}
 const pulseResult=pulses.step(bassDb,envelope[3],Number($('threshold').value),dt);
 regularPulse=measured&&Number.isFinite(q.gridIndex)&&q.gridIndex>=0?.5+.5*Math.cos(Math.PI*2*q.gridIndex):0;
 // Strong sustained bass adds measured lift on existing beat pulses, while
 // attacks still trigger the faster independent transient expansion.
 const threshold=Number($('threshold').value),lift=measured&&bassDb>=threshold?clamp((bassDb-threshold+3)/12):0;
 bassLight=pulseResult.bass;bassMove=Math.max(pulseResult.bass,lift*regularPulse);
 $('syncStatus').textContent=Number.isFinite(q.bpm)?q.bpm.toFixed(1)+' BPM · Session grid':'Session grid unavailable';
 let max=0;for(let j=0;j<N;j++){let fac=1-Math.exp(-dt/(energy[j]>smooth[j] ? .027 : .075));smooth[j]+=(energy[j]-smooth[j])*fac;max=Math.max(max,smooth[j]);}
 if(measured&&t-lastHistory>=29){
   lastHistory=t;texData.copyWithin(N,0,N*(T-1));let sum=0,moment=0,positive=0,top=-1,topValue=0;
   for(let j=0;j<N;j++){texData[j]=Math.round(clamp(energy[j])*255);let power=Math.pow(10,(energy[j]*80-80)/10);sum+=power;moment+=power*j/(N-1);positive+=Math.max(0,energy[j]-previousEnergy[j]);previousEnergy[j]=energy[j];if(energy[j]>topValue){topValue=energy[j];top=j;}}
   historyRows=Math.min(T,historyRows+1);centroidTarget=sum>1e-9?moment/sum:centroidTarget;fluxTarget=clamp(positive/4);$('dominant').textContent=top<0?'Dominant band: —':'Dominant band: '+Math.round(bandEdges[top])+'–'+Math.round(bandEdges[top+1])+' Hz';
 }else fluxTarget*=Math.exp(-dt/.095);
 centroid+=(centroidTarget-centroid)*(1-Math.exp(-dt/.080));flux+=(fluxTarget-flux)*(1-Math.exp(-dt/(fluxTarget>flux?.025:.11)));
 let [w,h]=fit(),a=clamp(Math.max(max*3,envelope[0]*.7)),k=palette();
 if(gl){gl.useProgram(program);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,T,gl.LUMINANCE,gl.UNSIGNED_BYTE,texData);gl.uniform2f(loc.res,w,h);gl.uniform1f(loc.symmetry,Number($('sym').value));gl.uniform1f(loc.detail,Number($('style').value));gl.uniform1f(loc.sensitivity,Number($('sens').value));gl.uniform1f(loc.signalGate,a);gl.uniform1f(loc.paletteKind,k==='heat'?1:k==='rainbow'?2:0);gl.uniform4f(loc.pulse,...motion);gl.uniform1f(loc.centerBand,centroid);gl.uniform1f(loc.fluxPulse,flux);gl.uniform1f(loc.historyFill,historyRows/T);gl.uniform1f(loc.bassGlow,bassLight);gl.uniform1f(loc.regularPulse,regularPulse);gl.uniform1f(loc.bassMove,bassMove);(colors[k]||colors.blue).forEach((v,i)=>gl.uniform3f(loc['c'+i],...v.map(x=>x/255)));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
 else draw2d(w,h,a);
 drawCount++;
}

function setActive(on){if(active===on)return;active=on;panel.hidden=!on;
 if(!on){if(raf)cancelAnimationFrame(raf);raf=0;disconnect();resetHistory();energy.fill(0);smooth.fill(0);prevSeconds=prevEpoch=null;return;}
 last=0;raf=requestAnimationFrame(tick);
}
$('threshold').addEventListener('input',()=>$('thresholdValue').textContent=$('threshold').value.replace('-','−')+' dB');
function wake(){if(active&&!raf&&!document.hidden)raf=requestAnimationFrame(tick);}
document.addEventListener('visibilitychange',wake);
return {setActive,stats:()=>({renderer:gl?'WebGL':fallback?'Canvas':'Uninitialized',active,drawCount,measured,energy:Array.from(energy),motion:motion.slice(),bassDb,bassMove,regularPulse,historyRows,centroid,flux,bpm:latestClock.bpm,seconds:latestClock.seconds,gridIndex:latestClock.gridIndex,palette:palette(),attached:!!source})};
}
globalThis.DubKaleidoscopeView=Object.freeze({mount});
})();

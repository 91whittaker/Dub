// Dub Viewer integration of the original V6 Kaleidoscope.
// Visualization only: the actual Stage Master tap, no file source or transport.
(function(){
function mount(root,{tap,clock,palette,spectralRows=()=>[],syncSpectral=()=>{}}){
 const panel=document.createElement('section');panel.id='dubKaleidoscopeView';panel.hidden=true;
 panel.innerHTML=`<header><span><b>Kaleidoscope</b><small>Master spectrum · beat-synced</small></span><div class="dk-controls"><label>Response <select data-key="response" aria-label="Compare musical response"><option value="vocal" selected>Vocal + rhythm</option><option value="original">Original</option><option value="melody">Melody + voice</option></select></label><label>Walls <select data-key="walls" aria-label="Tunnel wall display"><option value="reactive" selected>Reactive Visual</option><option value="spectrum">Spectrum</option><option value="circular">Circular</option></select></label><label>Flip sides <input data-key="flipSides" type="checkbox" checked aria-label="Flip left and right wall frequency direction"></label><label data-key="guideWrap" hidden>Guide <input data-key="guide" type="checkbox" checked aria-label="Show circular frequency, time and level guides"></label><label>Symmetry <select data-key="sym"><option selected>6</option><option>8</option><option>12</option><option>16</option></select></label><label>Detail <select data-key="style"><option value="0">Filaments</option><option value="1">Glass</option><option value="2">Ribbons</option></select></label><label>Music colors <input data-key="musicColors" type="checkbox" checked aria-label="Musical center colors"></label><label>Voice glow <input data-key="voiceTint" type="checkbox" checked aria-label="Show estimated vocal glow"></label><label>Intensity <input data-key="sens" type="range" min=".6" max="1.6" step=".05" value="1"></label><label>Bass band peak dBFS <input data-key="threshold" type="range" min="-45" max="0" step="1" value="-12"><output data-key="thresholdValue">−12 dB</output></label></div></header><div class="dk-stage"><canvas data-key="view" role="img" aria-label="Audio-reactive kaleidoscope based on master spectrum"></canvas><canvas data-key="circleGuide" class="dk-circle-guide" hidden aria-hidden="true"></canvas><div data-key="wallLegend" class="dk-wall-legend" hidden><div><b>Frequency</b><span data-key="wallRamp"></span><span>20 Hz → 20k across wall</span></div><div data-key="wallEnergyRow"><b>Energy</b><span class="dk-energy-ramp"></span><span>−83 → 0 dBFS</span></div><div data-key="wallDepth">Edge: latest · Center: ~12s history</div><div data-key="circleLevels" class="dk-circle-levels" hidden><span data-key="circleEnergy" class="dk-circle-energy"></span><span class="dk-level-ticks"><span style="left:0%">−83</span><span style="left:27.71%">−60</span><span style="left:51.81%">−40</span><span style="left:75.90%">−20</span><span style="left:100%">0 dBFS</span></span></div><output data-key="wallRead">Tap a wall to inspect</output><output data-key="circlePeaks" hidden></output></div></div><footer><output data-key="musicStatus" hidden><span data-key="musicBass">● Bass</span> · <span data-key="musicTone">● Tone</span> · <span data-key="musicHigh">● Attack</span></output><output data-key="voiceStatus" hidden></output><output data-key="mode">Press Play to measure master mix</output><output data-key="syncStatus">Session grid</output><output data-key="dominant">Dominant band: —</output><output data-key="resonances" aria-live="off">Resonant peaks: —</output></footer>`;
 root.append(panel);
 const $=key=>panel.querySelector('[data-key="'+key+'"]'), view=$('view'),stage=panel.querySelector('.dk-stage'),N=48;
 const T=48,WN=640,WT=576,WR=48,wallFloor=-83,dbMin=-80,dbMax=0,bandEdges=Array.from({length:N+1},(_,i)=>20*Math.pow(1000,i/N));
 const smooth=new Float32Array(N),energy=new Float32Array(N),texData=new Uint8Array(N*T),previousEnergy=new Float32Array(N);
 let context=null,analyser=null,source=null,spectrum=null,fastAnalyser=null,fastSpectrum=null,fastWave=null,bassHP=null,bassLP=null,bassSplit=null,bassAnalysers=[],bassWave=null,stereoSplit=null,stereoAnalysers=[],stereoWaves=[],stereoSpectra=[],sink=null,last=0,gl=null,program=null,texture=null,loc={},fallback=null,drawCount=0;
 let wallTexture=null,wallColorsTexture=null,wallSlot=null,wallHover=null,wallSelection=null,wallPalette=null,wallLutPalette=null,voiceMark=0;const wallData=new Uint8Array(WN*WT*2),wallStamp=new Float64Array(WT).fill(NaN);const wallExact=new Float32Array(WN*WT),wallFreq=Array.from({length:WN+1},(_,i)=>20*1000**(i/WN));let wallLastRaw=null,wallDirty=true,wallHead=0;const wallDirtyRows=new Set();
 let active=false,raf=0,primedAt=Infinity,prevSeconds=null,prevEpoch=null,measured=false,latestClock={},travelPhase=0;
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
const bassMorphology=(()=>{
// Causal, analysis-only, fixed-time spectral morphology. Uncertain source
// mixtures never receive a confident global drop merely for loud low bins.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const RATE=12000,N=1024,WINDOW=768,HOP=.010;
const window=Float64Array.from({length:WINDOW},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(WINDOW-1)));
const norm=window.reduce((a,b)=>a+b*b,0)*N/2;
function fft(re,im){
 for(let i=1,j=0;i<N;i++){let bit=N>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){const x=re[i];re[i]=re[j];re[j]=x;}}
 for(let s=2;s<=N;s*=2){const h=s/2,ang=-2*Math.PI/s,wr=Math.cos(ang),wi=Math.sin(ang);for(let j=0;j<N;j+=s){let ur=1,ui=0;for(let k=0;k<h;k++){const a=j+k,b=a+h,x=re[b]*ur-im[b]*ui,y=re[b]*ui+im[b]*ur;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;const z=ur*wr-ui*wi;ui=ur*wi+ui*wr;ur=z;}}}
}
class BassMorphology{
 constructor(){this.re=new Float64Array(N);this.im=new Float64Array(N);this.power=new Float64Array(N/2);this.raw=[];this.resP=new Float64Array(N/2);this.reset();}
 reset(){this.lastTime=-Infinity;this.frames=[];this.event=null;this.lastDrop=-Infinity;this.floor=-100;this.trail=0;this.drop=0;this.report={drop:0,global:0,local:0,trail:0};this.armed=true;this.bassIdentity=false;this.bassCandidate=0;this.tonalPressure=0;}
 features(waves,rate,offset){
  const p=this.power;p.fill(0);this.raw.length=0;const step=rate/RATE;
  for(const wave of waves){this.re.fill(0);this.im.fill(0);
   const start=wave.length-offset-WINDOW*step;
   for(let i=0;i<WINDOW;i++){let x=0,wt=0,a=start+i*step,b=a+step;for(let k=Math.floor(a);k<Math.ceil(b);k++){const w=Math.max(0,Math.min(k+1,b)-Math.max(k,a));x+=(Number.isFinite(wave[k])?wave[k]:0)*w;wt+=w;}this.re[i]=(wt?x/wt:0)*window[i];}this.raw.push(this.re.slice(0,WINDOW));
   fft(this.re,this.im);for(let i=1;i<N/2;i++)p[i]=Math.max(p[i],(this.re[i]**2+this.im[i]**2)/norm);
  }
  const bin=RATE/N,band=(lo,hi)=>{let s=0;for(let i=Math.max(1,Math.ceil(lo/bin));i<Math.min(p.length,Math.ceil(hi/bin));i++)s+=p[i];return s;};
  const low=band(25,220),sub=band(25,85),body=band(220,2000),high=band(2000,5500),total=low+body+high;const upperBody=band(300,2000)/Math.max(1e-12,low);
  let peak=0,k=0,centroid=0;for(let i=Math.ceil(25/bin);i<Math.ceil(220/bin);i++){centroid+=p[i]*i*bin;if(p[i]>peak){peak=p[i];k=i;}}
  let hz=0;if(k){const y0=Math.log(p[k-1]+1e-20),y1=Math.log(p[k]+1e-20),y2=Math.log(p[k+1]+1e-20),delta=.5*(y0-y2)/(y0-2*y1+y2);hz=(k+(Number.isFinite(delta)?clamp(delta,-.5,.5):0))*bin;}
  // Body share and harmonic peaks are scale-invariant. No raw FFT gain.
  let harmonics=0,formants=0,peaks=[];
  if(hz>30)for(let h=2;h<=16;h++){const f=hz*h;if(f>3000)break;let j=Math.round(f/bin);let v=Math.max(p[j-1]||0,p[j]||0,p[j+1]||0);
   if(v>peak*.003&&f>220){harmonics++;formants+=v;peaks.push([h,v/peak]);}}
  let second=0,secondDistinct=false;if(hz){const j=Math.round(2*hz/bin);second=Math.max(p[j-1]||0,p[j]||0,p[j+1]||0)/Math.max(1e-12,peak);for(let n=j-1;n<=j+1;n++)if(n>k+1&&p[n]>p[n-1]&&p[n]>=p[n+1]&&p[n]>peak*.012)secondDistinct=true;}
  let voicePitch=0,voiceFit=0;
  if(body>low*.025&&low>1e-7&&hz>30){
   const pp=[];for(let i=Math.ceil(230/bin);i<Math.ceil(2800/bin);i++)if(p[i]>=p[i-1]&&p[i]>p[i+1]&&p[i]>body*.001){
    const y0=Math.log(p[i-1]+1e-20),y1=Math.log(p[i]+1e-20),y2=Math.log(p[i+1]+1e-20),d=.5*(y0-y2)/(y0-2*y1+y2);
    pp.push({f:(i+clamp(Number.isFinite(d)?d:0,-.5,.5))*bin,w:Math.sqrt(p[i])});
   }
   const totalWeight=pp.reduce((s,p)=>s+p.w,0);
   if(pp.length>=3)for(let f=Math.max(36,hz*.63);f<=Math.min(260,hz*1.6);f+=1){
    let sum=0,odd=0,even=0;for(const p of pp){const k=Math.round(p.f/f),e=Math.abs(p.f-k*f),score=Math.exp(-.5*(e/(7+p.f*.012))**2)*p.w;sum+=score;if(k%2)odd+=score;else even+=score;}
    const c=sum/Math.max(1e-12,totalWeight)*(.78+.22*Math.min(1,Math.min(odd,even)/Math.max(1e-12,Math.max(odd,even))*3))-.035*Math.abs(Math.log(f/hz));
    if(c>voiceFit){voiceFit=c;voicePitch=f;}
   }
  }
  let upperRidges=0;
  if(peak>1e-9)for(let i=Math.ceil(300/bin);i<Math.ceil(2500/bin);i++)if(p[i]>p[i-1]&&p[i]>=p[i+1]&&p[i]>peak*.00015)upperRidges++;
  return {upperBody,upperRidges,voicePitch,voiceFit,second,secondDistinct,low,bodyPower:body,lowBins:Array.from(p.slice(2,20)),db:10*Math.log10(Math.max(1e-12,low))+3,hz,centroid:low>1e-12?centroid/low:0,sub:sub/Math.max(1e-12,low),dominance:low/Math.max(1e-12,total),body:body/Math.max(1e-12,low),high:high/Math.max(1e-12,total),harmonics,formants:formants/Math.max(1e-12,low)};
 }
 residual(pitch,slope,curve){
  const rp=this.resP;rp.fill(0);
  for(const raw of this.raw){
   const x=Float64Array.from(raw);
   for(let h=1;h<=Math.min(7,Math.ceil(270/pitch));h++){
    const a=[new Float64Array(WINDOW),new Float64Array(WINDOW),new Float64Array(WINDOW),new Float64Array(WINDOW)];
    const matrix=Array.from({length:4},()=>new Float64Array(5));
    for(let i=0;i<WINDOW;i++){const dt=(i-(WINDOW-1)/2)/RATE,phase=2*Math.PI*h*(pitch*dt+.5*slope*dt*dt+curve*dt**3/6);const c=Math.cos(phase)*window[i],s=Math.sin(phase)*window[i],t=dt/.032;
     a[0][i]=c;a[1][i]=s;a[2][i]=c*t;a[3][i]=s*t;
     for(let j=0;j<4;j++){matrix[j][4]+=a[j][i]*x[i];for(let k=0;k<4;k++)matrix[j][k]+=a[j][i]*a[k][i];}
    }
    for(let i=0;i<4;i++){let k=i;for(let j=i+1;j<4;j++)if(Math.abs(matrix[j][i])>Math.abs(matrix[k][i]))k=j;if(k!==i)[matrix[k],matrix[i]]=[matrix[i],matrix[k]];const divisor=matrix[i][i];if(Math.abs(divisor)<1e-9)continue;for(let j=i;j<5;j++)matrix[i][j]/=divisor;for(let j=0;j<4;j++)if(j!==i){const v=matrix[j][i];for(let k=i;k<5;k++)matrix[j][k]-=v*matrix[i][k];}}
    for(let i=0;i<WINDOW;i++)for(let j=0;j<4;j++)x[i]-=a[j][i]*matrix[j][4];
   }
   this.re.fill(0);this.re.set(x);this.im.fill(0);fft(this.re,this.im);
   for(let i=2;i<20;i++)rp[i]=Math.max(rp[i],(this.re[i]**2+this.im[i]**2)/norm);
  }
  let sum=0,moment=0;for(let i=3;i<19;i++){sum+=rp[i];moment+=rp[i]*i*RATE/N;}
  return {power:sum,centroid:sum>1e-12?moment/sum:0};
 }
 frame(f,t,threshold){
  const prev=this.frames.at(-1),dt=prev?clamp(t-prev.t,.001,.10):HOP;
  const prior=this.frames.filter(r=>r.t>=t-.10&&r.t<t-.025);
  const priorHz=prior.length?prior.reduce((s,r)=>s+r.hz,0)/prior.length:0;
  const priorBody=prior.length?Math.max(...prior.map(r=>r.body)):0;
  const rise=f.db-this.floor;
  const strong=f.db>=threshold; // approximate peak from windowed low RMS
  const voice=f.body>.055&&(f.harmonics>=2||f.formants>.018);
  let vp=f.voiceFit>.68?f.voicePitch:0;
  const prevPitch=prev?.phasePitch||0;
  if(vp&&prevPitch&&Math.abs(Math.log(vp/prevPitch))>.14){vp=f.hz>0&&Math.abs(Math.log(f.hz/prevPitch))<.14?f.hz:0;}
  f.phasePitch=vp;
  const prevP=prevPitch||vp,priorP=this.frames.at(-2)?.phasePitch||prevP;
  let phaseResidual={power:0,centroid:0};

  const voiceHistory=prior.filter(r=>r.body>.055&&(r.harmonics>=2||r.formants>.018)&&r.voiceFit>.68).length>=3;
  const ref=this.frames.filter(r=>r.t>=t-.075&&r.t<t-.020).at(0);
  const fastRise=ref?f.db-ref.db:0;
  const bodyRatio=ref&&ref.bodyPower>1e-8?f.bodyPower/ref.bodyPower:1;
  let residual=0,reference=0;
  if(ref&&ref.bodyPower>1e-8)for(let j=0;j<f.lowBins.length;j++){
   residual+=Math.max(0,f.lowBins[j]-ref.lowBins[j]*bodyRatio);reference+=f.lowBins[j];
  }
  const residualShare=residual/Math.max(1e-10,reference);
  const independent=ref&&ref.db>threshold-20&&ref.body>.02&&residualShare>.07&&fastRise>2.0;
  if(!strong||fastRise<0.5&&f.db<this.floor+1)this.armed=true;
  const start=strong&&fastRise>=(independent?2:4)&&(!prev||f.db>prev.db+.2)&&(this.armed||independent)&&t-this.lastDrop>=.18&&!this.event;
  if(start){this.event={t,maxDb:f.db,maxHz:f.hz,minHz:f.hz,maxCentroid:f.centroid,maxBody:f.body,voiceHistory,prevBody:priorBody,minBody:f.body,maxHarmonics:f.harmonics,startRise:fastRise,independent:false,resMax:0,resMaxNorm:0,resMin:Infinity,maxResidual:0,phaseMax:0,phaseCentMax:0,phaseDb:-120,reference:ref};this.armed=false;}
  if(this.event&&vp&&strong&&voice){const slope=clamp((vp-prevP)/Math.max(.005,dt),-1100,1100),curve=clamp((vp-2*prevP+priorP)/Math.max(.000025,dt*dt),-20000,20000);phaseResidual=this.residual(vp,slope,curve);}
  const phaseShare=phaseResidual.power/Math.max(1e-12,f.low);
  let confirmed=0,global=0,local=0,reason='uncertain';
  if(this.event){const e=this.event;e.maxDb=Math.max(e.maxDb,f.db);e.maxHz=Math.max(e.maxHz,f.hz);e.minHz=Math.min(e.minHz,f.hz||e.minHz);e.maxCentroid=Math.max(e.maxCentroid,f.centroid);e.maxBody=Math.max(e.maxBody,f.body);e.minBody=Math.min(e.minBody,f.body);e.maxHarmonics=Math.max(e.maxHarmonics,f.harmonics);
   const r=e.reference;
   if(r&&r.body>.02&&r.bodyPower>1e-8){let add=0,sum=0,moment=0,ratio=f.bodyPower/r.bodyPower;
    const p0=r.voiceFit>.68?r.voicePitch:r.hz,p1=f.voiceFit>.68?f.voicePitch:f.hz;
    const warp=p0>0&&p1>0?clamp(p1/p0,.55,1.8):1;
    for(let j=0;j<f.lowBins.length;j++){const k=(j+2)/warp-2,base=(r.lowBins[Math.floor(k)]||0)*(1-(k-Math.floor(k)))+(r.lowBins[Math.ceil(k)]||0)*(k-Math.floor(k));const z=Math.max(0,f.lowBins[j]-base*ratio);add+=z;moment+=z*(j+2)*RATE/N;sum+=f.lowBins[j];}
    const residualCent=add>1e-10?moment/add:0;
    const share=add/Math.max(1e-10,sum);
    if(share>.07&&f.db-r.db>2){
      e.maxResidual=Math.max(e.maxResidual,share);
      e.resMax=Math.max(e.resMax,residualCent);e.resMaxNorm=Math.max(e.resMaxNorm,residualCent/Math.max(35,p1));e.resMin=Math.min(e.resMin,residualCent);
      const independentFall=e.maxResidual>.12&&e.resMax-residualCent>23&&residualCent<125&&e.resMax>85&&e.resMaxNorm-residualCent/Math.max(35,p1)>.30;
      const independentSub=share>.28&&f.body<r.body*.65&&residualCent<p1*.82&&f.db-r.db>4;
      if(independentFall||independentSub)e.independent=true;
    }
   }
   if(phaseShare>.003){e.phaseDb=Math.max(e.phaseDb,10*Math.log10(Math.max(1e-12,phaseResidual.power))+3);e.phaseMax=Math.max(e.phaseMax,phaseShare);e.phaseCentMax=Math.max(e.phaseCentMax,phaseResidual.centroid);}
   const phaseIndependent=e.phaseMax>.012&&phaseShare>.003&&e.phaseCentMax-phaseResidual.centroid>23&&phaseResidual.centroid<125&&e.phaseCentMax>85;
   e.independent=phaseIndependent||(e.independent&&e.phaseMax>.025);
   const age=t-e.t,fall=e.maxHz>0?(e.maxHz-f.hz)/e.maxHz:0;
   const lowNew=f.dominance>.82&&f.body<.13&&f.db>=threshold;
   const sweep=fall>(voiceHistory?.25:.18)&&e.maxHz>(voiceHistory?72:57)&&f.hz<105&&lowNew&&(!voiceHistory||f.body<priorBody*.58);
   const pureBass=f.hz<95&&f.body<.008&&e.maxBody<.025&&e.maxHarmonics<2&&lowNew&&!e.voiceHistory&&e.startRise>16&&f.second>.014;
   if(age>=.025&&(sweep||e.independent||age>=.040&&pureBass)){confirmed=clamp((e.maxDb-threshold+12)/15,.3,1);reason=sweep?'falling-low-ridge':e.independent?'independent-low-ridge':'low-tonal-onset';
    // Class-uncertain low hits still earn a local response, never a huge
    // global flare. Independent voiced-mixture kick amplitude is measured
    // on the phase-subtracted low residual, not total vocal loudness.
    const isolatedSweep=sweep&&!e.voiceHistory&&!voice&&f.body<.035;
    const audibleIndependent=e.independent&&e.phaseDb>=threshold-3&&e.phaseMax>.045;
    global=isolatedSweep?confirmed:audibleIndependent?clamp((e.phaseDb-threshold+10)/10,.5,1):0;
    local=global?0:Math.min(.28,confirmed*.28);
    this.lastDrop=t;this.event=null;this.bassIdentity=isolatedSweep||global>0||f.secondDistinct;this.bassCandidate=reason==='low-tonal-onset'?f.hz:0;}
   else if(age>=.15||!strong&&age>.035)this.event=null;
  }
  // Sustained push requires low-only energy, not a voiced harmonic body.
  if(!strong||voice){this.bassIdentity=false;this.bassCandidate=0;}
  if(this.bassCandidate){
   if(f.hz<=0||Math.abs(Math.log(f.hz/this.bassCandidate))>.11){this.bassCandidate=0;this.bassIdentity=false;}
   else if(f.secondDistinct&&f.body<.008)this.bassIdentity=true;
  }
  const sustain=this.bassIdentity&&strong&&f.body<.008&&f.dominance>.94&&f.hz<95&&f.harmonics<2;
  this.trail+=( (sustain?clamp((f.db-threshold+7)/12):0)-this.trail)*(1-Math.exp(-dt/(sustain?.15:.075)));
  // A pure low instrument note need not have a second harmonic to be bass.
  // It still never opens the transient/global-drop classifier. Confirm a
  // stable, high-dominance, nearly harmonic-free low ridge over actual time.
  // Vibrato, pitch glides, voiced formants, and amplitude accents disarm it.
  const lowOnly=r=>r.hz>=32&&r.hz<=128&&r.db>=threshold&&r.dominance>.94&&r.body<.055&&r.upperBody<.001&&r.upperRidges<2&&r.high<.001&&r.harmonics<=1;
  const stableFrames=this.frames.filter(r=>r.t>=t-.18).concat(f);
  const stability=stableFrames.length>=15&&stableFrames.every(lowOnly)&&
      Math.max(...stableFrames.map(v=>v.hz))/Math.max(1e-9,Math.min(...stableFrames.map(v=>v.hz)))<1.027&&
      f.db-stableFrames[0].db<1.0;
  // Conservative sustained push, no new hit or larger transient. The cap
  // is intentionally lower than a verified 808 or independently proven kick.
  const pressureTarget=stability?.55*clamp((f.db-threshold+5)/10):0;
  this.tonalPressure+=(pressureTarget-this.tonalPressure)*(1-Math.exp(-dt/(stability?.16:.05)));

  this.floor+=(f.db-this.floor)*(1-Math.exp(-dt/.25));this.frames.push({...f,t,voice});while(this.frames.length&&this.frames[0].t<t-.2)this.frames.shift();
  this.report={...f,t,drop:confirmed,global,local,trail:Math.max(this.trail,this.tonalPressure),stableTonal:this.tonalPressure,voice,reason,priorHz,priorBody,phaseResidual:phaseResidual.power/Math.max(1e-12,f.low),phaseCent:phaseResidual.centroid,event:this.event?{age:t-this.event.t,resMax:this.event.resMax,maxResidual:this.event.maxResidual,refT:this.event.reference?.t}:null,independent};return this.report;
 }
 push(waves,rate,time,threshold){
  if(!waves?.length||!Number.isFinite(time)||!Number.isFinite(rate)||rate<24000){this.reset();return this.report;}
  const available=(Math.min(...waves.map(w=>w.length))-WINDOW*rate/RATE)/rate;
  if(available<0){this.reset();return this.report;}
  if(time<this.lastTime-.0001||time-this.lastTime>.25){this.reset();}
  if(this.lastTime===-Infinity)this.lastTime=time-HOP;
  const rows=[];const oldest=time-available;
  let t=this.lastTime+HOP;if(t<oldest)t=time; // no invented frames for unavailable history
  for(;t<=time+.00001;t+=HOP){const offset=Math.max(0,Math.round((time-t)*rate));rows.push(this.frame(this.features(waves,rate,offset),t,threshold));this.lastTime=t;}
  // Never repeat an event when RAF runs before a new audio-clock hop.
  return {...this.report,drop:Math.max(0,...rows.map(r=>r.drop)),global:Math.max(0,...rows.map(r=>r.global)),local:Math.max(0,...rows.map(r=>r.local)),rows};
 }
}

return new BassMorphology();})();
let morphClock=1,morphGain=0,morphLocal=0,morphTrail=0,morphReport=null,morphRecentPeaks=[];
function resetMorphology(){bassMorphology.reset();morphClock=1;morphGain=0;morphLocal=0;morphTrail=0;morphReport=null;morphRecentPeaks=[];}
function morphologyMotion(measured,dt,threshold,level){
 if(!measured){bassMorphology.reset();morphTrail=0;morphRecentPeaks=[];morphReport=null;}
 else{
  const now=context.currentTime;
  morphRecentPeaks.push({t:now,db:level});while(morphRecentPeaks.length&&morphRecentPeaks[0].t<now-.18)morphRecentPeaks.shift();
  const r=bassMorphology.push(stereoWaves,context.sampleRate,now,threshold);
  // Preserve existing filtered stereo bass peak dBFS threshold, not only
  // the model's windowed low RMS estimate. Peak history covers causal decision lag.
  const above=morphRecentPeaks.some(p=>p.db>=threshold);
  if(r.global>0&&above){morphClock=0;morphGain=r.global;}
  if(r.local>0)morphLocal=Math.max(morphLocal,r.local);
  morphTrail=above?r.trail||0:0;
  morphReport={global:above?r.global||0:0,local:r.local||0,trail:morphTrail,reason:r.reason||'uncertain'};
 }
 morphLocal*=Math.exp(-dt/.12);
 const elapsed=morphClock;morphClock+=dt;
 const full=elapsed<.025?morphGain*Math.sin(Math.PI*.5*elapsed/.025):elapsed<.42?morphGain*Math.pow(Math.cos(Math.PI*.5*(elapsed-.025)/.395),2):0;
 return {full,local:morphLocal,trail:morphTrail};
}

// Attribution and amplitude only; no slower envelopes, no new spin,
// no shader/palette changes. Regular grid motion and verified bass hits
// remain energetic. Uncertain local transients never drive overall growth.
function attributionMotion({full,trail,lift,regularPulse,local,strike,voiced,syllable,air,mid,high,held}){
 const bass=Math.max(full,lift*trail*(.28+.72*regularPulse));
 const voiceCue=voiced>.16||syllable>.22;
 const highOnly=!voiceCue&&high>.16&&mid<high*.45;
 const cap=held?(highOnly?.18:.15):highOnly?.18:.28;
 return {bass,local:Math.min(cap,Math.max(Math.min(.28,local),Math.max(0,strike)*cap)),cap};
}

// Display-only hold: retain the visual geometry of a measured, stable tone.
// Wall history, FFT measurements, dBFS and pulse detectors keep running.
class HeldNoteGeometry {
 constructor(){this.reset();}
 reset(){this.age=0;this.weight=0;this.note=null;this.level=-160;this.anchor=null;this.releasing=false;}
 step({hz,db,tonality,level,measured},visual,dt){
  const valid=measured&&hz>0&&Number.isFinite(hz)&&Number.isFinite(db)&&db>-58&&level>.15&&tonality>.58;
  const close=valid&&this.note!==null&&Math.abs(12*Math.log2(hz/this.note))<.38&&Math.abs(db-this.level)<4;
  if(!close){if(this.anchor)this.releasing=true;this.age=0;this.note=valid?hz:null;this.level=valid?db:-160;}
  else this.age+=dt;
  // Acquire only after the attack and stable tone linger. Release on an
  // amplitude jump, different note, silence or broad/noisy spectrum.
  const holding=close&&this.age>=.22&&!this.releasing;
  const blend=1-Math.exp(-dt/(holding?.075:.16));
  if(holding&&!this.anchor)this.anchor={...visual,motion:visual.motion.slice(),music:visual.music.slice(),vocal:visual.vocal.slice(),melody:visual.melody.slice(),order:visual.order.slice()};
  this.weight+=((holding?1:0)-this.weight)*blend;
  if(!holding&&this.weight<.025){this.anchor=null;this.weight=0;this.releasing=false;}
  if(!this.anchor)return visual;
  // Small measured variation remains, but no independently animated wobble.
  // A note change releases the old shape before a new hold can latch.
  const weight=this.weight*.97,mix=(a,b)=>a+(b-a)*weight,circular=(a,b,period)=>a+((((b-a+period*.5)%period+period)%period)-period*.5)*weight;
  const a=this.anchor;
  return {...visual,
   motion:visual.motion.map((v,i)=>mix(v,a.motion[i])),
   music:visual.music.map((v,i)=>mix(v,a.music[i])),
   vocal:visual.vocal.map((v,i)=>mix(v,a.vocal[i])),
   melody:visual.melody.map((v,i)=>i===1?circular(v,a.melody[i],Math.PI*2):mix(v,a.melody[i])),
   order:visual.order.map((v,i)=>mix(v,a.order[i])),
   bassMove:mix(visual.bassMove,a.bassMove),regularPulse:mix(visual.regularPulse,a.regularPulse),
   center:mix(visual.center,a.center),flux:mix(visual.flux,a.flux),
   heldBand:mix(visual.heldBand,a.heldBand),vocalCenter:mix(visual.vocalCenter,a.vocalCenter),formant:mix(visual.formant,a.formant),
   voicePhase:circular(visual.voicePhase,a.voicePhase,Math.PI*2),
   travelPhase:(circular(visual.travelPhase,a.travelPhase,1)+1)%1};
 }
}
const heldGeometry=new HeldNoteGeometry();
// A sustained low note may have no energy in the existing 220Hz+ flatness
// window. Use measured low-peak concentration, not synthetic pitch labels.
function heldToneScore(spectrum,peak,rate,score){
 if(!peak||peak.hz>=220||!spectrum?.length)return score;
 const bin=rate/8192,k=Math.round(peak.hz/bin);let total=0,near=0;
 for(let i=1;i<spectrum.length;i++){const q=10**(Math.max(-160,spectrum[i])/10);total+=q;if(Math.abs(i-k)<=2)near+=q;}
 return Math.max(score,total>1e-8?near/total:0);
}
// Signal features, not instrument labels. The transient attack and long,
// tonal sustain are independent envelopes; stereo energy supplies direction.
class MusicalResponse {
 constructor(){this.reset();}
 reset(){this.midBase=0;this.highBase=0;this.strike=0;this.hold=0;this.tonalAge=0;this.balance=0;this.spread=0;this.lastProfile=null;this.center=.5;}
 step({mid,high,bands,tonality,level,left,right,side},dt){
  const rise=Math.max(0,mid-this.midBase,high-this.highBase);
  this.midBase+=(mid-this.midBase)*(1-Math.exp(-dt/.22));
  this.highBase+=(high-this.highBase)*(1-Math.exp(-dt/.22));
  const attack=clamp((rise-.045)*4.2)*clamp(level*2.5);
  this.strike=Math.max(attack,this.strike*Math.exp(-dt/.17));
  let total=0,cent=0,diff=0;const profile=new Float32Array(bands.length);
  for(let i=0;i<bands.length;i++){let p=10**((bands[i]*80-80)/10);profile[i]=p;total+=p;cent+=p*i/(bands.length-1);}
  if(total>1e-8){for(let i=0;i<profile.length;i++){profile[i]/=total;if(this.lastProfile)diff+=Math.abs(profile[i]-this.lastProfile[i]);}}
  const stable=!!this.lastProfile&&diff<.33&&level>.18&&tonality>.62;
  this.lastProfile=profile;
  this.tonalAge=stable?Math.min(.65,this.tonalAge+dt):Math.max(0,this.tonalAge-dt*2.5);
  const holdTarget=clamp((this.tonalAge-.10)/.26)*clamp((level-.1)*1.8);
  this.hold+=(holdTarget-this.hold)*(1-Math.exp(-dt/(holdTarget>this.hold?.09:.35)));
  if(total>1e-8){const center=cent/total;this.center+=(center-this.center)*(1-Math.exp(-dt/(this.hold>.25?.35:.07)));}
  const lr=left+right;
  const balance=lr>1e-8?(right-left)/lr:0,spread=lr>1e-8?clamp(side/(2*lr)):0;
  this.balance+=(balance-this.balance)*(1-Math.exp(-dt/.10));this.spread+=(spread-this.spread)*(1-Math.exp(-dt/.12));
 }
}
const musical=new MusicalResponse();let stereoEnergy={left:0,right:0,side:0},tonality=0;
// Timing-based signal cues, not a classifier or a stem separator. An
// approximate periodicity estimate uses the stronger stereo channel, so
// antiphase vocals/tones cannot disappear in a mono average.
class VocalResponse {
 constructor(){this.samples=new Float32Array(512);this.reset();}
 reset(){this.base=[0,0,0,0];this.previous=null;this.syllable=0;this.air=0;this.plosive=0;this.voiced=0;this.formant=0;this.f0=0;this.confidence=0;this.dominance=0;this.kickScale=1;this.phase=0;this.center=.56;this.periodAt=-Infinity;this.kickGate=1;}
 approach(key,target,dt,attack,release){this[key]+=(target-this[key])*(1-Math.exp(-dt/(target>this[key]?attack:release)));}
 periodic(waves,rate,clock){
  if(clock-this.periodAt<.065)return;this.periodAt=clock;
  if(!waves?.length)return;
  const ch=stereoEnergy.left>=stereoEnergy.right?waves[0]:waves[1],stride=Math.max(1,Math.round(rate/6000)),fs=rate/stride,n=Math.min(this.samples.length,Math.floor(ch.length/stride));
  let avg=0;for(let j=0;j<n;j++){let v=0;for(let k=0;k<stride;k++)v+=ch[ch.length-n*stride+j*stride+k];this.samples[j]=v/stride;avg+=this.samples[j];}avg/=n;
  let power=0;for(let j=0;j<n;j++){this.samples[j]-=avg;power+=this.samples[j]*this.samples[j];}
  let best=0,lag=0,prior=0,prevprev=0,maxLag=Math.min(Math.floor(fs/55),Math.floor(n/3)),minLag=Math.ceil(fs/500);
  if(power/n>1e-6)for(let k=minLag;k<=maxLag;k++){let xy=0,xx=0,yy=0;for(let j=k;j<n;j++){const a=this.samples[j],b=this.samples[j-k];xy+=a*b;xx+=a*a;yy+=b*b;}const c=xx*yy>1e-14?xy/Math.sqrt(xx*yy):0;if(k>minLag+1&&prior>prevprev&&prior>=c&&prior>.62&&(prior>best+.045||!lag)){best=prior;lag=k-1;}prevprev=prior;prior=c;}
  this.confidence=clamp((best-.58)/.36);this.f0=lag&&this.confidence>.25?fs/lag:0;
 }
 step(data,rate,fft,measured,level,dt,clock,waves,short){
  const edges=[[30,150],[150,900],[1800,6500],[6500,16000]],p=[0,0,0,0],max=[-160,-160,-160,-160],step=rate/fft;let total=0,mean=0,formantPower=0;
  if(measured)for(let i=Math.max(1,Math.ceil(30/step));i<Math.min(data.length,Math.ceil(16000/step));i++){const hz=i*step,db=data[i],power=10**(Math.max(-160,db)/10);total+=power;for(let j=0;j<4;j++){if(hz>=edges[j][0]&&hz<edges[j][1]){p[j]+=power;max[j]=Math.max(max[j],db);break;}}if(hz>=150&&hz<6500){mean+=power*clamp(Math.log(hz/20)/Math.log(1000));formantPower+=power;}}
  // Short FFT supplies temporal attack cues; the stereo long FFT still
  // supplies anti-cancellation power, tonal profile and frequency history.
  if(measured&&short?.length){const jump=rate/(short.length*2);for(let j=1;j<4;j++){let peak=-160;for(let i=Math.ceil(edges[j][0]/jump);i<Math.min(short.length,Math.ceil(edges[j][1]/jump));i++)peak=Math.max(peak,short[i]);max[j]=Math.max(max[j],peak);}}
  const features=max.map(v=>clamp((v+66)/48)),rise=features.map((v,i)=>Math.max(0,v-this.base[i]));for(let i=0;i<4;i++)this.base[i]+=(features[i]-this.base[i])*(1-Math.exp(-dt/.18));
  const active=measured&&total>1e-8,profile=p.map(v=>total>1e-12?v/total:0),change=this.previous?profile.reduce((sum,v,i)=>sum+Math.abs(v-this.previous[i]),0):0;this.previous=profile;
  if(active)this.periodic(waves,rate,clock);else{this.f0=0;this.confidence=0;}
  this.dominance=active?profile[0]:0;
  const bodyCue=clamp(features[1]*1.25),presenceCue=clamp(features[2]*1.3),formantCue=clamp(Math.min(bodyCue,presenceCue)*1.45),periodic=this.confidence*clamp(level*3+features[1]);
  const syllableTarget=active?clamp(Math.max(rise[1],rise[2])*3.2)*clamp(formantCue*1.5):0;
  const airTarget=active?clamp(features[3]*1.4)*clamp((profile[3]+rise[3])*3.0)*(1-.65*periodic):0;
  const plosiveTarget=active?clamp(Math.max(rise[1],rise[2])*4)*clamp((profile[1]+profile[2]+profile[3])*2)*(1-.60*periodic):0;
  const voiceTarget=active?periodic*clamp((features[1]+features[2])*.85):0;
  this.approach('syllable',syllableTarget,dt,.012,.16);this.approach('air',airTarget,dt,.006,.09);this.approach('plosive',plosiveTarget,dt,.012,.10);this.approach('voiced',voiceTarget,dt,.045,.55);this.approach('formant',active?clamp(change*2.0)*formantCue:0,dt,.035,.42);
  // High-confidence low-band dominance is never attenuated. Ambiguous
  // bass is reduced only when concurrent body/presence and syllable attack
  // provide competing evidence. Low-dominance non-kick impulses receive
  // localized ripples rather than a full-screen bass expansion.
  const conflict=clamp(formantCue*this.syllable*2.0),ambiguous=this.dominance>=.35&&this.dominance<.65;
  const scale=this.dominance>=.65?1:ambiguous?1-.75*conflict:this.dominance<.35&&formantCue>.25?clamp(this.dominance/.35)*(1-.75*conflict):1;
  // Do not let a previously rejected plosive spring back into global
  // expansion as its competing presence fades. A real dominant kick
  // immediately restores its full scale; otherwise latch through the tail.
  if(this.dominance>=.65)this.kickGate=1;else if(scale<this.kickGate)this.kickGate=scale;else if(bassDb<Number($('threshold').value)-6)this.kickGate+=(scale-this.kickGate)*(1-Math.exp(-dt/.30));
  this.kickScale=Math.min(scale,this.kickGate);
  if(formantPower>1e-9)this.center+=(mean/formantPower-this.center)*(1-Math.exp(-dt/.08));
  // Slow, measured-pitch-dependent flow, not a rotating synthetic beat.
  if(active&&this.f0>0)this.phase=(this.phase+dt*(.35+clamp(this.f0/500)*.75)*this.voiced)%6.2831853;
 }
}
const vocal=new VocalResponse();
// Audition-only third mode. Its visual features consume the same stereo Master measurements and beat grid.
function autocorrPitch(buf,sr){let N=Math.min(buf.length,2048),rms=0;for(let i=0;i<N;i++)rms+=buf[i]*buf[i];rms=Math.sqrt(rms/N);
 if(rms<1e-4)return{freq:0,confidence:0,rms};
 let minLag=Math.max(2,Math.floor(sr/1200)),maxLag=Math.min(N-2,Math.ceil(sr/65));
 let d=new Float32Array(maxLag+2),run=0;
 for(let lag=1;lag<=maxLag+1;lag++){let s=0,m=N-lag;for(let i=0;i<m;i++){let diff=buf[i]-buf[i+lag];s+=diff*diff}
  run+=s;d[lag]=run>0?s*lag/run:1}
 let lag=-1;for(let l=minLag;l<=maxLag;l++){if(d[l]<0.15){lag=l;while(lag+1<=maxLag&&d[lag+1]<d[lag])lag++;break}}
 if(lag<0){let bv=1e9;for(let l=minLag;l<=maxLag;l++)if(d[l]<bv){bv=d[l];lag=l}}
 let y0=d[lag-1],y1=d[lag],y2=d[lag+1],den=y0-2*y1+y2,shift=den?Math.max(-.5,Math.min(.5,.5*(y0-y2)/den)):0;
 return{freq:sr/(lag+shift),confidence:Math.max(0,Math.min(1,1-y1)),rms}}
// Measured chroma + chord templates. No hardcoded chord: confidence is cosine
// similarity of measured pitch-class energy; below 0.55 the ring fades out.
const CHORD_TEMPLATES={major:[0,4,7],minor:[0,3,7],dim:[0,3,6],sus2:[0,2,7],sus4:[0,5,7]};
const CHORD_LOBES={major:6,minor:6,dim:4,sus2:8,sus4:8};
const CHORD_TWIST={major:.175,minor:-.175,dim:0,sus2:.087,sus4:-.087};
const NOTE_NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
function chromaChord(a,bin){let chroma=new Array(12).fill(0),total=0,peaks=[];
 for(let i=2;i<a.length-1;i++){let f=i*bin;if(f<110||f>2500)continue;
  if(a[i]<-70||a[i]<a[i-1]||a[i]<a[i+1])continue; // local spectral peaks only
  peaks.push({f,w:Math.sqrt(Math.pow(10,a[i]/20))})}
 // Harmonic suppression: a single note's overtones (2x,3x,... of a stronger
 // lower peak) are not independent pitch-class evidence. Without this, one
 // held note/vowel reads as a triad (its 3rd/5th harmonics spell one).
 peaks.sort((p,q)=>q.w-p.w);peaks=peaks.slice(0,64);
 for(let p of peaks){let harm=false;
  for(let q of peaks){if(q===p||q.f>=p.f||q.w<p.w*.8)continue;
   let r=p.f/q.f,k=Math.round(r);
   // bin-quantized peak freqs: allow FFT bin error scaled by harmonic number
   if(k>=2&&k<=10&&Math.abs(p.f-k*q.f)<=bin*(.75+k*.5)){harm=true;break}}
  let midi=69+12*Math.log2(p.f/440),pc=((Math.round(midi)%12)+12)%12;
  let w=harm?p.w*.06:p.w;chroma[pc]+=w;total+=w}
 if(total<=0)return{root:-1,quality:null,confidence:0,margin:0,chroma,lobes:0,twist:0,name:'uncertain',distinct:0};
 let norm=Math.sqrt(chroma.reduce((s,v)=>s+v*v,0)),best=null,second=0;
 for(let root=0;root<12;root++)for(let q in CHORD_TEMPLATES){let t=new Array(12).fill(0);
  CHORD_TEMPLATES[q].forEach(iv=>t[(root+iv)%12]=1);
  let dot=0;for(let i=0;i<12;i++)dot+=chroma[i]*t[i];
  let conf=dot/(norm*Math.sqrt(3));
  if(!best||conf>best.confidence){second=best?best.confidence:0;best={root,quality:q,confidence:conf}}
  else if(conf>second)second=conf}
 best.margin=best.confidence-second;best.chroma=chroma;best.rawConfidence=best.confidence;
 // Distinct pitch-class evidence gate: a bare single pitch class has cosine
 // 1/sqrt(3)=.577 to every triad template containing it, above any .55 gate.
 // Require >=3 distinct pitch classes, all 3 template tones present at
 // >=22% of the strongest pitch class, a clear margin, and cosine >=.70.
 let maxPc=Math.max(...chroma);
 best.distinct=chroma.filter(v=>v>=.25*maxPc).length;
 let coverage=CHORD_TEMPLATES[best.quality]
  .filter(iv=>chroma[(best.root+iv)%12]>=.22*maxPc).length;
 let evidenced=best.distinct>=3&&coverage>=3&&best.margin>=.03&&best.confidence>=.70;
 if(!evidenced)best.confidence=Math.min(best.confidence,.54);
 best.lobes=evidenced?CHORD_LOBES[best.quality]:0;
 best.twist=evidenced?CHORD_TWIST[best.quality]:0;
 best.name=evidenced?NOTE_NAMES[best.root]+' '+best.quality:'uncertain';return best}

class MelodyTravel {
 constructor(){this.wave=new Float32Array(1024);this.reset();}
 reset(){this.hz=0;this.conf=0;this.semi=0;this.priorSemi=null;this.noteSemi=null;this.order=7;this.prevOrder=7;this.fade=1;this.hold=false;this.heldForm=null;this.heldBright=null;this.form=null;this.cent=1200;this.centTarget=1200;this.formTarget=null;this.priorForm=null;this.priorBright=null;this.formRate=0;this.brightRate=0;this.stable=0;this.theta=-2.2;this.radius=.42;this.w=0;this.vr=0;this.spring=0;this.springV=0;this.kickPrevious=false;this.level=0;this.lastAnalysis=-Infinity;this.chord=null;this.trail=[];this.trailAt=-Infinity;}
 analyze(data,rate,waves,seconds){if(seconds-this.lastAnalysis<.055)return;this.lastAnalysis=seconds;
  let ch=stereoEnergy.left>=stereoEnergy.right?waves[0]:waves[1];if(!ch?.length)return;
  const stride=Math.max(1,Math.round(rate/8000)),fs=rate/stride,n=Math.min(this.wave.length,Math.floor(ch.length/stride));
  for(let i=0;i<n;i++){let a=0;for(let j=0;j<stride;j++)a+=ch[ch.length-n*stride+i*stride+j];this.wave[i]=a/stride;}
  const r=autocorrPitch(this.wave.subarray(0,n),fs);this.hz=r.confidence>=.60&&r.freq>=65&&r.freq<=1200?r.freq:0;this.conf=this.hz?r.confidence:0;this.level=clamp((20*Math.log10(Math.max(1e-8,r.rms))+48)/30);
  const bin=rate/8192;let lo=0,mid=0,hi=0,cn=0,cd=0;
  for(let i=Math.ceil(250/bin);i<Math.min(data.length,Math.ceil(4000/bin));i++){let f=i*bin,w=10**(Math.max(-160,data[i])/20);cn+=f*w;cd+=w;if(f<900)lo+=w;else if(f<1500)mid+=w;else hi+=w;}
  if(cd>1e-7){this.centTarget=cn/cd;let z=lo+mid+hi;this.formTarget=clamp(Math.log2((hi+.35*mid+.02*z)/(lo+.02*z)),-3.5,1);if(this.form===null)this.form=this.formTarget;}
  this.chord=this.level>.12?chromaChord(data,bin):null;
 }
 step(data,rate,waves,measured,seconds,dt,kick){if(!measured){this.reset();return;}this.analyze(data,rate,waves,seconds);
  let a=1-Math.exp(-dt/.09);if(Number.isFinite(this.centTarget))this.cent+=(this.centTarget-this.cent)*a;if(this.form!==null&&Number.isFinite(this.formTarget))this.form+=(this.formTarget-this.form)*a;
  const bright=clamp(Math.log2(Math.max(200,this.cent)/900),-1.2,1.6),form=this.form??-1.5;
  if(this.priorForm!==null)this.formRate=.65*this.formRate+.35*Math.abs(form-this.priorForm)/dt;if(this.priorBright!==null)this.brightRate=.65*this.brightRate+.35*Math.abs(bright-this.priorBright)/dt;this.priorForm=form;this.priorBright=bright;
  if(this.hz){const ns=12*Math.log2(this.hz/220);this.semi+=(ns-this.semi)*(1-Math.exp(-dt/.12));if(this.noteSemi===null)this.noteSemi=ns;
   let interval=Math.abs(ns-this.noteSemi);if(interval>=1.7&&this.conf>.65){let next=interval<3?7:interval<5?11:interval<8?13:interval<12?15:17;if(next!==this.order){this.prevOrder=this.order;this.order=next;this.fade=0;}this.noteSemi=ns;}}
  const pitchMotion=this.priorSemi===null?0:Math.abs(this.semi-this.priorSemi)*100/dt;this.priorSemi=this.semi;this.fade=Math.min(1,this.fade+dt/.18);
  let target=-2.2+.42*this.semi+bright+.45*form;while(target-this.theta>Math.PI)target-=2*Math.PI;while(target-this.theta<-Math.PI)target+=2*Math.PI;
  const moving=this.formRate>.8||this.brightRate>.35||(this.hold&&(Math.abs(form-this.heldForm)>.35||Math.abs(bright-this.heldBright)>.12));const was=this.hold;const voiced=this.level>.18&&this.conf>=.60;
  this.stable=voiced&&pitchMotion<35&&!moving&&Math.abs(target-this.theta)<.15?this.stable+dt:0;this.hold=this.stable>.14;if(this.hold&&!was){this.heldForm=form;this.heldBright=bright;}
  let travelTime=dt;while(travelTime>1e-6){const step=Math.min(travelTime,.016);if(!this.hold&&voiced){this.w+=(14*(target-this.theta)-5.2*this.w)*step;this.vr+=(16*(.34+.16*clamp((this.semi+12)/24)+.18*this.level-this.radius)-5.8*this.vr)*step;}else{this.w*=Math.exp(-step/.05);this.vr*=Math.exp(-step/.05);}this.theta+=this.w*step;this.radius=clamp(this.radius+this.vr*step,.25,.72);travelTime-=step;}
  const onset=kick>.18;if(onset&&!this.kickPrevious)this.springV+=Math.min(4.2,1.6+kick*2.6);this.kickPrevious=onset;let time=dt;while(time>1e-6){let h=Math.min(time,.004);this.springV+=(-180*this.spring-10*this.springV)*h;this.spring+=this.springV*h;time-=h;}this.spring=clamp(this.spring,-.12,.22);
  if(seconds-this.trailAt>.075){this.trailAt=seconds;this.trail.unshift({theta:this.theta,radius:this.radius,level:voiced?this.level:0});this.trail.length=Math.min(6,this.trail.length);}
 }
}
const melody=new MelodyTravel();

let resonances=[],harmonicFundamental=null;
// Measured spectral peaks. Estimated harmonic grouping is not instrument ID.
function trackResonances(data,rate,fft,dt){
 const step=rate/fft,raw=[];
 for(let i=Math.max(5,Math.ceil(30/step));i<Math.min(data.length-5,Math.floor(16000/step));i++){
  const d=data[i];if(!Number.isFinite(d)||d<-76||d<data[i-1]||d<=data[i+1])continue;
  const base=Math.max(data[i-4],data[i+4]);if(d-base<5)continue;
  const den=data[i-1]-2*d+data[i+1],delta=Number.isFinite(den)&&Math.abs(den)>1e-4?clamp(.5*(data[i-1]-data[i+1])/den,-.5,.5):0;
  const hz=(i+delta)*step,db=d-.25*(data[i-1]-data[i+1])*delta;
  raw.push({hz,db,prominence:Math.min(40,d-base)});
 }
 raw.sort((a,b)=>b.db-a.db);const strongest=raw.slice(0,16);
 resonances=strongest.slice(0,8).map(p=>{
  const old=resonances.find(r=>Math.abs(r.hz-p.hz)<=Math.max(step*1.5,p.hz*.012));
  return {...p,age:old?Math.min(2,old.age+dt):0};
 }).sort((a,b)=>a.hz-b.hz);
 let best=null;
 for(const f of strongest){if(f.hz>1200||f.hz<50)continue;
  const matches=strongest.filter(p=>{const n=Math.round(p.hz/f.hz);return n>=1&&n<=10&&Math.abs(p.hz-n*f.hz)<=Math.max(step*1.4,p.hz*.006);});
  const distinct=new Set(matches.map(p=>Math.round(p.hz/f.hz)));
  if(distinct.size<3||!distinct.has(1)||!distinct.has(2))continue;
  if(!best||distinct.size>best.count||distinct.size===best.count&&f.db>best.db)best={hz:f.hz,db:f.db,count:distinct.size};
 }
 harmonicFundamental=best;
}

function resetHistory(){resetMorphology();heldGeometry.reset();voiceMark=0;wallSlot=null;wallLastRaw=null;wallSelection=null;wallDirty=true;wallHead=0;wallDirtyRows.clear();wallData.fill(0);wallStamp.fill(NaN);wallExact.fill(0);texData.fill(0);previousEnergy.fill(0);historyRows=0;lastHistory=-Infinity;flux=0;centroid=.5;bassLight=0;regularPulse=0;bassMove=0;centroidTarget=.5;fluxTarget=0;motion.fill(0);envelope.fill(0);bassDb=-160;pulses.reset();musical.reset();vocal.reset();melody.reset();stereoEnergy={left:0,right:0,side:0};tonality=0;resonances=[];harmonicFundamental=null;}
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
function rgb(v,key=palette()){let z=clamp(v)*(colors[key].length-1),i=Math.min(colors[key].length-2,Math.floor(z)),t=z-i;return colors[key][i].map((x,j)=>Math.round(x+(colors[key][i+1][j]-x)*t));}
function css(v,key){return 'rgb('+rgb(v,key).join(',')+')';}
function readBands(data,rate,fft,out){const step=rate/fft;for(let j=0;j<N;j++){let lo=bandEdges[j],hi=Math.min(bandEdges[j+1],rate/2);if(hi<=lo){out[j]=0;continue;}let sum=0,wt=0;const first=Math.max(1,Math.floor(lo/step-.5)),end=Math.min(data.length,Math.ceil(hi/step+.5));for(let i=first;i<end;i++){const w=Math.max(0,Math.min(hi,(i+.5)*step)-Math.max(lo,(i-.5)*step));if(w>0){sum+=w*Math.pow(10,Math.max(-160,data[i])/10);wt+=w;}}const db=wt?10*Math.log10(Math.max(1e-16,sum/wt)):-160;out[j]=clamp((db-dbMin)/(dbMax-dbMin));}}
const vertex='attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}';
const fragment=`
precision mediump float;
#ifdef GL_FRAGMENT_PRECISION_HIGH
#define WALLPREC highp
#else
#define WALLPREC mediump
#endif
uniform vec2 res;uniform sampler2D bands;uniform sampler2D wallBands;uniform sampler2D wallColors;uniform float wallMode;uniform float wallFlip;uniform float wallSpanRows;uniform WALLPREC float wallHead;uniform float musicColors;uniform vec3 voiceColor;uniform float voiceMark;uniform float symmetry,detail,sensitivity,signalGate,paletteKind;uniform vec4 pulse;uniform float centerBand,fluxPulse,historyFill,bassGlow,regularPulse,bassMove;uniform vec2 inwardTravel;uniform vec4 musicalMotion;uniform vec4 melodyState,melodyOrder,melodyChord;uniform vec3 melodyTrail[6];uniform vec4 vocalMotion;uniform vec2 vocalShape;uniform float heldBand;uniform vec4 peakA,peakB,peakLevelA,peakLevelB;uniform vec3 c0,c1,c2,c3,c4,c5;
float ridge(float x,float f,float g){return g*exp(-abs(x-f)*120.);}
float band(float x){return texture2D(bands,vec2(clamp(x,.011,.989),.0104167)).r;}
float hist(float x,float age){return texture2D(bands,vec2(clamp(x,.011,.989),clamp(age,.0104167,.9895833))).r;}
vec3 palette(float x){float f=clamp(x,0.,1.)*5.;if(f<1.)return mix(c0,c1,f);if(f<2.)return mix(c1,c2,f-1.);if(f<3.)return mix(c2,c3,f-2.);if(f<4.)return mix(c3,c4,f-3.);return mix(c4,c5,f-4.);}
vec4 sampleHDWall(float frequency,float age01){
 // Same nearest measured frequency/time cells as HD Rainbow. Do not
 // average a narrow transient or red peak into adjacent quiet cells.
 float u=clamp(frequency,.5/640.,1.-.5/640.);
 WALLPREC float t=clamp(age01,0.,1.)*wallSpanRows;
 WALLPREC float row=min(wallSpanRows,floor(t+.5));
 return texture2D(wallBands,vec2(u,(mod(wallHead+row,576.)+.5)/576.));
}
vec3 wallPigment(vec4 sample,vec3 quietFloor){
 float e=sample.r;
 vec3 hd=texture2D(wallColors,vec2((e*255.+.5)/256.,.5)).rgb;
 return hd*step(.999,sample.a);
}
void main(){
 vec2 uv=(gl_FragCoord.xy-res*.5)/min(res.x,res.y)*2.;float r=length(uv);
 float theta=atan(uv.y,uv.x);float w=6.2831853/max(4.,symmetry);
 float folded=abs(mod(theta+w*.5,w)-w*.5)/(w*.5);
 float x=clamp(r/.91,0.,1.);float e=band(x);float bass=band(.12);float mids=band(.49);float high=band(.83);
 // Frequency is radial. Symmetry and decorative line texture do not create additional frequency measurements.
 float phase=folded*3.1415926;float taper=sin(3.14159*x);float bassFast=clamp(pulse.x*sensitivity,0.,1.);float midFast=clamp(pulse.y*sensitivity,0.,1.);float highFast=clamp(pulse.z*sensitivity,0.,1.);float loud=clamp(pulse.w*sensitivity,0.,1.);
 float response=inwardTravel.x;
 float strike=musicalMotion.x*response,held=musicalMotion.y*response;
 float voiced=vocalMotion.x*response,syllable=vocalMotion.y*response,air=vocalMotion.z*response;
 float melodyLift=melodyState.x*melodyState.y*response;
 float edge=min(.970,.32+.025*bassFast+.065*loud+.22*pow(abs(cos(phase)),1.5+4.*midFast)+.033*highFast*cos(phase*8.)+.29*bassMove+.105*regularPulse+.055*strike*cos(phase*2.)+.035*held+.035*melodyLift*cos(phase*3.+melodyState.z));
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
 fold+=sin(phase*3.+r*18.)*(fluxPulse*.12+strike*.04)+sin(phase*3.+r*19.+vocalShape.y)*(.025*voiced+.018*syllable)+sin(phase*9.+r*75.)*.012*air;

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
 float deepBloom=pow(clamp(rising*3.+fluxPulse*.18+.15*drive+.12*strike,0.,1.),1.1);
 float flowLum=trail*(.3+.92*k)+deepBloom;

 vec3 light=col*(shape*(.105+1.00*styleGlow)*flowLum+soft*.55+halo*.5)*signalGate;
 light+=mix(col,paletteKind>.5?col:vec3(.92,.98,1.),.26)*shape*deepBloom*(.2+.55*contour+.45*fine)*signalGate;
 light+=(paletteKind>1.5?col:palette(clamp(.75*k+.22,0.,1.)))*shape*fine*contour*.18*signalGate*trail;
 light+=(paletteKind>1.5?col:palette(k))*exp(-r*7.)*.21*signalGate;
 // Gentle, short-lived light bloom on measured bass attacks; no global flash.
 light+=mix(col,paletteKind>.5?col:vec3(.68,.84,1.),.29)*bassGlow*signalGate*(exp(-r*6.)*.12+shape*(.055+.075*contour)+soft*.08);
 // Voice stays in the existing palette and silhouette; no new overlay or geometry.
 float voicePetal=voiceMark*response*exp(-abs(x-heldBand)*8.)*pow(.5+.5*sin(phase*3.+r*19.+vocalShape.y),5.);
 light+=palette(paletteKind>1.5?heldBand:k)*voicePetal*shape*signalGate*.18;
 if(musicColors>.5)light+=palette(.56)*held*exp(-abs(x-heldBand)*12.)*shape*signalGate*.08;
 vec3 background=vec3(.013,.019,.034)+vec3(.009,.012,.025)*exp(-r*r*2.);
 if(paletteKind>.5&&paletteKind<1.5)background=vec3(.013,.013,0.);
 if(paletteKind>1.5)background=vec3(.009);
 vec3 foreground=light*(.85+.72*loud+.16*regularPulse);
 // Same original-size filament core in every wall mode. Only the measured
 // background changes; neither wall geometry nor palette modifies the core.
 vec3 wall=vec3(0.);
 bool reactiveVisual=wallMode>2.5;
 if(response>.5&&(wallMode<.5||reactiveVisual)){
  // Original Visual hyperspace/mirror tunnel (historic private revision
  // bf3600a). It is artistic, not a numeric spectrum wall: reciprocal
  // perspective and actual measured energy animate its reflected ribs.
  // The approved dense foreground remains in its original coordinates.
  float screenRadius=r;
  float a=mod(theta+w*.5,w)-w*.5;
  float faceU=clamp(tan(a)/tan(w*.5),-1.,1.);
  if(wallFlip>.5&&abs(uv.x)>=abs(uv.y))faceU=-faceU;
  float zWall=1.15/max(.22,screenRadius*cos(a));
  float tWall=6.2831853*(zWall*1.24+inwardTravel.y);
  float transverse=.5+.5*faceU;
  float frequency=clamp(.03+.94*abs(faceU),.011,.989);
  float ageWall=clamp((zWall-.36)*.32,.011,.989);
  float m=hist(frequency,ageWall)*smoothstep(0.,.07,historyFill-ageWall+.06);
  float mirrorEnergy=clamp(.42*band(frequency)+.58*m,0.,1.);
  vec3 mc=palette(paletteKind>1.5?frequency:clamp(mirrorEnergy*sensitivity,0.,1.));
  {
   // Use actual HD wall history to color the existing perspective ribs.
   // A local onset strengthens the measured pigment, not overall brightness
   // or bass growth. Retain the original art in unavailable history cells.
   vec4 hitColor=sampleHDWall(frequency,ageWall);
   vec4 earlierColor=sampleHDWall(frequency,min(1.,ageWall+2./max(1.,wallSpanRows)));
   float valid=step(.999,hitColor.a),priorValid=step(.999,earlierColor.a);
   float attack=smoothstep(.025,.16,max(0.,hitColor.r-earlierColor.r))*priorValid;
   mc=mix(mc,wallPigment(hitColor,vec3(0.)),(reactiveVisual?1.:0.)*valid*(.60+.20*attack));
  }
  // Large wall planes and reflected geometric ribs, not a circular overlay.
  // Their straight radial seams visibly run all the way to the viewport edge.
  float rimLine=pow(abs(faceU),23.);
  float ridge=pow(.5+.5*cos(tWall),15.);
  float bevel=pow(.5+.5*cos(tWall+.48),19.);
  float diamond=pow(.5+.5*cos(tWall+transverse*6.2831853),10.)*
                pow(.5+.5*cos(tWall-transverse*6.2831853),5.);
  float longRays=pow(.5+.5*cos(transverse*12.56637+sin(tWall)),9.);
  float hit=.18*bassMove+.12*regularPulse+.12*strike;
  float wallFace=.10+.085*mirrorEnergy+.10*pow(abs(faceU),2.);
  float wallL=wallFace+(ridge*.37+bevel*.14+diamond*.30+longRays*.10)*(.34+.78*mirrorEnergy+hit)+rimLine*(.21+.19*mirrorEnergy+.16*bassMove);
  float surround=smoothstep(.64,.95,screenRadius);
  float innerShadow=smoothstep(.66,1.22,screenRadius);
  // Preserve the current dark-ink coverage: the flowing background is
  // behind the petals, not additive white glare over the core.
  float ink=clamp(max(foreground.r,max(foreground.g,foreground.b)),0.,1.);
  float petalCoverage=shape*signalGate*(.55+.20*clamp(styleGlow,0.,1.));
  float behind=1.-ink;
  wall=mc*wallL*surround*(.55+.45*innerShadow)*signalGate*(.85+.72*loud+.16*regularPulse)*behind*behind*(1.-petalCoverage);
 }else if(response>.5){
  // Exactly the same four-wall map and circular radial map used for the
  // numeric inspection. No phase warping or fake interpolated measurements.
  vec2 screen=(gl_FragCoord.xy-res*.5)/(res*.5);
  float distanceFromPoint=max(abs(screen.x),abs(screen.y));
  bool side=abs(screen.x)>=abs(screen.y);
  float along=side?sign(screen.x)*screen.y/max(.0001,abs(screen.x)):sign(screen.y)*screen.x/max(.0001,abs(screen.y));
  if(side&&wallFlip>.5)along=-along;
  float wallFrequency=clamp(.5+.5*along,0.,1.);
  if(wallMode>1.5){
   distanceFromPoint=r/length(res/min(res.x,res.y));
   wallFrequency=clamp(1.-abs(1.-2.*abs(theta)/3.14159265359),0.,1.);
  }
  float pointWeight=smoothstep(0.,.035,distanceFromPoint);
  float frequency=mix(.5,wallFrequency,pointWeight);
  float historyAge=clamp(1.-distanceFromPoint,0.,1.);
  vec4 wallSample=sampleHDWall(frequency,historyAge);
  vec3 floorHue=paletteKind>1.5?texture2D(wallColors,vec2((.10*255.+.5)/256.,.5)).rgb:palette(.20);
  floorHue=floorHue/max(.01,max(floorHue.r,max(floorHue.g,floorHue.b)));
  // Keep real quiet cells readable without introducing brightness into
  // invalid/missing measurements. The pigment is still the actual HD ramp.
  vec3 pigment=wallPigment(wallSample,floorHue*.055);
  // Spectrum and Circular remain the clean unwarped measurement maps.
  float optical=1.;
  // Keep dark petal pigment opaque as well as glowing tips. Brightness
  // alone is not coverage: the original core has intentionally dark ink.
  // Coverage follows the actual petal silhouette and signal gate, so the
  // open spaces between petals still carry measured wall detail.
  float ink=clamp(max(foreground.r,max(foreground.g,foreground.b)),0.,1.);
  float petalCoverage=shape*signalGate*(.55+.20*clamp(styleGlow,0.,1.));
  float behind=1.-ink;
  // A valid open wall pixel is the actual HD pigment, not a dimmed
  // additive wash. Preserve the approved petal occlusion and missing data.
  float coverage=step(.999,wallSample.a)*optical*behind*behind*(1.-petalCoverage);
  wall=(pigment-background)*coverage;
 }
 gl_FragColor=vec4(background+foreground+wall,1.);
}`;
function initGL(){try{gl=view.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!gl)return false;function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);let p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,N,T,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,texData);for(let a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.LINEAR);for(let a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);wallTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,wallTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,WN,WT,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,wallData);for(let a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.NEAREST);for(let a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);wallColorsTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,wallColorsTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,256,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array(768));for(let a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.LINEAR);for(let a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);gl.activeTexture(gl.TEXTURE0);for(let k of ['res','bands','wallBands','wallColors','wallMode','wallFlip','wallSpanRows','wallHead','musicColors','voiceColor','voiceMark','symmetry','detail','sensitivity','signalGate','paletteKind','pulse','centerBand','fluxPulse','historyFill','bassGlow','regularPulse','bassMove','musicalMotion','inwardTravel','melodyState','melodyOrder','melodyChord','melodyTrail[0]','vocalMotion','vocalShape','heldBand','peakA','peakB','peakLevelA','peakLevelB','c0','c1','c2','c3','c4','c5'])loc[k]=gl.getUniformLocation(program,k);gl.uniform1i(loc.bands,0);gl.uniform1i(loc.wallBands,1);gl.uniform1i(loc.wallColors,2);return true;}catch(e){console.warn('WebGL renderer unavailable',e);return false;}}

let initialized=false;
function initRenderer(){if(initialized)return;initialized=true;if(!initGL()){const replacement=view.cloneNode();view.replaceWith(replacement);fallback=replacement.getContext('2d');gl=null;}}
function disconnect(){if(source&&analyser)try{source.disconnect(analyser);}catch(_){}if(source&&bassHP)try{source.disconnect(bassHP);}catch(_){}if(source&&stereoSplit)try{source.disconnect(stereoSplit);}catch(_){}for(const n of [analyser,fastAnalyser,bassHP,bassLP,bassSplit,...bassAnalysers,stereoSplit,...stereoAnalysers,sink])try{n?.disconnect();}catch(_){}source=analyser=fastAnalyser=bassHP=bassLP=bassSplit=sink=context=null;bassAnalysers=[];stereoSplit=null;stereoAnalysers=[];stereoWaves=[];stereoSpectra=[];measured=false;}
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
 stereoSplit=context.createChannelSplitter(2);source.connect(stereoSplit);
 stereoAnalysers=Array.from({length:2},(_,i)=>{const a=context.createAnalyser();a.fftSize=2048;a.smoothingTimeConstant=0;stereoSplit.connect(a,i);a.connect(sink);a.fftSize=8192;return a;});
 stereoSpectra=stereoAnalysers.map(a=>new Float32Array(a.frequencyBinCount));
 stereoWaves=stereoAnalysers.map(a=>new Float32Array(a.fftSize));
 primedAt=context.currentTime+analyser.fftSize/context.sampleRate;
 resetHistory();energy.fill(0);smooth.fill(0);
}
function fit(){const canvas=gl?view:fallback.canvas,w=stage.clientWidth,h=stage.clientHeight,ratio=Math.min(1.5,devicePixelRatio,1400/Math.max(w,h));let W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;if(gl)gl.viewport(0,0,W,H);}return [W,H];}
function drawClassic2d(w,h,active,shape){const motion=shape.motion,bassMove=shape.bassMove,regularPulse=shape.regularPulse;let g=fallback,R=Math.min(w,h)*(.30+.025*motion[0]+.07*motion[3]+.14*bassMove+.055*regularPulse+($('response').value==='original'?0:.028*shape.music[0]+.018*shape.music[1]));g.fillStyle=palette()==='heat'?'#040400':'#060912';g.fillRect(0,0,w,h);if(active<.01)return;g.save();g.translate(w/2,h/2);let n=Number($('sym').value),gain=Number($('sens').value);for(let k=0;k<n;k++){g.save();g.rotate(k*Math.PI*2/n);for(let i=1;i<N;i++){let e=clamp(smooth[i]*gain),r=R*i/(N-1),a=Math.PI/n*(.15+.68*e);g.strokeStyle=css(palette()==='rainbow'?i/(N-1):e);g.globalAlpha=.2+.65*e;g.lineWidth=.65+e;g.beginPath();g.moveTo(r*Math.cos(a),-r*Math.sin(a));g.quadraticCurveTo(r*(1+.16*e),0,r*Math.cos(a),r*Math.sin(a));g.stroke();}g.restore();}g.restore();}
function draw2d(w,h,active,shape){return drawClassic2d(w,h,active,shape);}
function readFast(){fastAnalyser.getFloatFrequencyData(fastSpectrum);fastAnalyser.getFloatTimeDomainData(fastWave);let step=context.sampleRate/fastAnalyser.fftSize;for(let j=0;j<3;j++){let bounds=[[20,220],[220,2200],[2200,16000]][j],peak=-160;for(let i=Math.max(1,Math.ceil(bounds[0]/step));i<Math.min(fastSpectrum.length,Math.ceil(bounds[1]/step));i++)peak=Math.max(peak,fastSpectrum[i]);envelope[j]=clamp((peak+62)/52);}
 // Stereo bass peak, avoiding cancellation and strongest-bin underreading.
 let bp=0;for(const a of bassAnalysers){a.getFloatTimeDomainData(bassWave);for(const v of bassWave)bp=Math.max(bp,Math.abs(v));}
 bassDb=20*Math.log10(Math.max(1e-8,bp));envelope[0]=clamp((bassDb+46)/40);let square=0,peak=0;for(const v of fastWave){square+=v*v;peak=Math.max(peak,Math.abs(v));}let rms=Math.sqrt(square/fastWave.length);envelope[3]=clamp((20*Math.log10(Math.max(1e-8,Math.max(rms,peak*.55)))+52)/45);
 // Spectral flatness over the audible tonal band: close to one means
 // concentrated or harmonic content, zero means broadband noise.
 let power=0,logs=0,count=0;for(let i=Math.ceil(220/step);i<Math.min(fastSpectrum.length,Math.ceil(6000/step));i++){const p=10**(Math.max(-100,fastSpectrum[i])/10);power+=p;logs+=Math.log(p);count++;}
 tonality=count&&power>1e-7?clamp(1-Math.exp(logs/count)/(power/count)):0;
 stereoAnalysers.forEach((a,i)=>a.getFloatTimeDomainData(stereoWaves[i]));let lp=0,rp=0,sp=0;
 for(let i=0;i<stereoWaves[0].length;i++){const l=stereoWaves[0][i],r=stereoWaves[1][i];lp+=l*l;rp+=r*r;sp+=(l-r)*(l-r);}
 stereoEnergy={left:lp/stereoWaves[0].length,right:rp/stereoWaves[0].length,side:sp/stereoWaves[0].length};
}

function advanceWall(slot){
 if(wallSlot===null||slot<wallSlot||slot-wallSlot>=WT){wallData.fill(0);wallStamp.fill(NaN);wallExact.fill(-Infinity);wallHead=0;wallDirtyRows.clear();wallDirty=true;}
 else if(slot>wallSlot){const jump=slot-wallSlot;wallData.copyWithin(jump*WN*2,0,(WT-jump)*WN*2);wallData.fill(0,0,jump*WN*2);wallExact.copyWithin(jump*WN,0,(WT-jump)*WN);wallExact.fill(-Infinity,0,jump*WN);wallStamp.copyWithin(jump,0,WT-jump);wallStamp.fill(NaN,0,jump);wallHead=(wallHead+WT-jump)%WT;for(let i=0;i<jump;i++)wallDirtyRows.add((wallHead+i)%WT);}
 wallSlot=slot;
}
function nativeHDColumn(raw,db,bytes,offset){globalThis.DubListeningHD.nativeColumn(raw,wallFreq,db,bytes,offset);}
function recordWall(seconds){
 const rows=spectralRows()??[],latest=rows.at(-1);
 if(!latest||!Number.isFinite(latest.t)||Math.abs(latest.t-seconds)>2.5||latest===wallLastRaw)return;
 const slot=Math.round(latest.t*WR);
 advanceWall(slot);
 const start=wallLastRaw?rows.indexOf(wallLastRaw)+1:0;
 for(let i=Math.max(0,start);i<rows.length;i++){const item=rows[i],age=slot-Math.round(item.t*WR);if(age<0)break;wallLastRaw=item;if(age>=WT||!item.listenRaw?.length||!item.listenPCM)continue;
  wallStamp[age]=item.t;nativeHDColumn(item.listenRaw,wallExact,wallData,age*WN);wallDirtyRows.add((wallHead+age)%WT);}
}
function visibleWallRows(){let n=WT-1;while(n>95&&!Number.isFinite(wallStamp[n]))n--;return Math.max(95,n);}
function classicLook(){return $('response').value==='original';}
function wantsHD(){return active&&!classicLook();}
function spectrumWallActive(){return wantsHD()&&['spectrum','circular'].includes($('walls').value);}
$('walls').addEventListener('change',()=>{wallHover=null;wallSelection=null;wallPalette=null;syncSpectral();});
$('response').addEventListener('change',syncSpectral);
// Fixed, labelled measurement guides on a separate transparent canvas;
// never part of the audio-reactive shader or the measured wall pigment.
let guideCache='',peakReadAt=-Infinity;
function circleGuide(g,w,h,span){
 const cx=w/2,cy=h/2,R=Math.hypot(w,h)/2,marks=[],placed=[];
 g.clearRect(0,0,w,h);g.font='11px system-ui,sans-serif';g.textBaseline='middle';g.textAlign='center';
 const guideInk='rgba(230,236,244,.84)',strokeInk='rgba(5,9,15,.92)';
 function label(text,x,y){const a=g.measureText(text).width+5,b=12;x=Math.max(a/2+3,Math.min(w-a/2-3,x));y=Math.max(9,Math.min(h-9,y));const box={x:x-a/2,y:y-b/2,w:a,h:b};if(placed.some(p=>box.x<p.x+p.w+3&&box.x+box.w+3>p.x&&box.y<p.y+p.h+3&&box.y+box.h+3>p.y))return false;placed.push(box);g.lineWidth=3;g.strokeStyle=strokeInk;g.strokeText(text,x,y);g.fillStyle=guideInk;g.fillText(text,x,y);marks.push({text,x,y});return true;}
 function tick(x,y,u,v){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=2.4;g.strokeStyle=strokeInk;g.stroke();g.lineWidth=.8;g.strokeStyle=guideInk;g.stroke();}
 // Frequency scale follows the shader's mirrored angular mapping exactly.
 const freqs=[[20,'20 Hz'],[50,'50'],[100,'100'],[250,'250'],[500,'500'],[1000,'1k'],[2000,'2k'],[5000,'5k'],[10000,'10k'],[20000,'20k Hz']];
 for(const i of [0,9,1,2,3,4,5,6,7,8]){const [hz,text]=freqs[i];const base=Math.PI/2*Math.log(hz/20)/Math.log(1000),angle=i%2?Math.PI-base:base,dx=Math.cos(angle),dy=-Math.sin(angle),r=Math.min((cx-5)/Math.max(1e-8,Math.abs(dx)),(cy-5)/Math.max(1e-8,Math.abs(dy)));const x=cx+dx*r,y=cy+dy*r;if(label(text,x-13*dx,y-13*dy))tick(x,y,x-5*dx,y-5*dy);}
 // Time is radial distance from the actual outer rim (the corner radius),
 // not distance to whichever clipped edge happens to be nearest.
 const dx=cx/R,dy=cy/R,step=span>8?2:span>3?1:.5;
 for(let age=0;age<span;age+=step){const r=(1-age/span)*R,x=cx+dx*r,y=cy+dy*r;if(r<Math.min(w,h)*.40)continue;const text=age===0?'Now':'−'+age+'s';if(label(text,x-12,y+10))tick(x-3,y+3,x+3,y-3);}
 return marks;
}
function updateCircularGuide(circular,wallOn){
 const visible=circular&&wallOn&&$('guide').checked,canvas=$('circleGuide');$('guideWrap').hidden=!circular||!wallOn;canvas.hidden=!visible;$('circleLevels').hidden=!visible;$('circlePeaks').hidden=!visible;$('wallEnergyRow').hidden=visible;
 if(!visible){guideCache='';return;}
 const w=stage.clientWidth,h=stage.clientHeight,span=visibleWallRows()/WR,ratio=Math.min(devicePixelRatio||1,2),key=[w,h,ratio,span.toFixed(1)].join('|');
 if(w>0&&h>0&&guideCache!==key){guideCache=key;canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);const g=canvas.getContext('2d');g.setTransform(ratio,0,0,ratio,0,0);circleGuide(g,w,h,span);}
 const now=performance.now();if(now-peakReadAt<160)return;peakReadAt=now;
 const peaks=[];let age=0;while(age<4&&!Number.isFinite(wallStamp[age]))age++;
 if(age>=4){$('circlePeaks').textContent='Live peaks: waiting for measured data';return;}
 const at=age*WN;for(let i=1;i<WN-1;i++){const db=wallExact[at+i];if(wallData[(at+i)*2+1]&&db>wallFloor&&db>=wallExact[at+i-1]&&db>wallExact[at+i+1])peaks.push({i,db});}
 peaks.sort((a,b)=>b.db-a.db);const selected=[];for(const p of peaks){if(selected.every(q=>Math.abs(p.i-q.i)>8))selected.push(p);if(selected.length===3)break;}
 $('circlePeaks').textContent='Live peaks: '+(selected.map(p=>Math.round(Math.sqrt(wallFreq[p.i]*wallFreq[p.i+1]))+' Hz '+p.db.toFixed(1)+' dBFS').join(' · ')||'below floor');
}
function showWallInfo(){
 const circular=$('walls').value==='circular',wallOn=!!gl&&spectrumWallActive();$('wallLegend').hidden=!wallOn;
 $('walls').disabled=!gl||$('response').value==='original';$('flipSides').disabled=!gl||classicLook()||circular;updateCircularGuide(circular,wallOn);
 if(!wallOn)return;
 $('wallDepth').textContent=(circular?'Outer rim: latest · Center: ':'Edge: latest · Center: ')+(visibleWallRows()/WR).toFixed(1)+'s ago';
 const key=palette();if(wallPalette!==key){wallPalette=key;const count=key==='rainbow'?64:8;const stops=Array.from({length:count+1},(_,i)=>globalThis.DubListeningHD.spectrumPigment(key,i/count));$('wallRamp').style.background='linear-gradient(90deg,'+stops.map(v=>'rgb('+v.join(',')+')').join(',')+')';$('wallRamp').parentElement.lastElementChild.textContent=circular?'20 Hz ↔ 20k · mirrored quadrants':'20 Hz ↔ 20k · four walls';$('wallRamp').parentElement.firstElementChild.textContent='Frequency';const energyRamp=panel.querySelector('.dk-energy-ramp');energyRamp.style.background=$('wallRamp').style.background;$('circleEnergy').style.background=energyRamp.style.background;$('wallRamp').style.background='linear-gradient(90deg,#999,#999)';}
 if(circular&&wallSelection){$('wallRead').textContent=wallSelection;return;}
 if(!wallHover){if(!wallLastRaw)$('wallRead').textContent='Waiting for measured HD history…';else if(!Number.isFinite(wallStamp[WT-1]))$('wallRead').textContent='Building 12-second history · tap to inspect';else $('wallRead').textContent='Tap a wall to inspect';return;}const {x,y}=wallHover;const rect=stage.getBoundingClientRect(),min=Math.min(rect.width,rect.height),u=(x-.5)*rect.width*2/min,v=(.5-y)*rect.height*2/min,r=Math.hypot(u,v),theta=Math.atan2(v,u),w=Math.PI*2/Number($('sym').value);
 const sx=(x-.5)*2,sy=(.5-y)*2,dist=circular?r/(Math.hypot(rect.width,rect.height)/min):Math.max(Math.abs(sx),Math.abs(sy)),side=Math.abs(sx)>=Math.abs(sy),along=side?Math.sign(sx)*sy/Math.max(.0001,Math.abs(sx)):Math.sign(sy)*sx/Math.max(.0001,Math.abs(sy)),uWall=circular?clamp(1-Math.abs(1-2*Math.abs(theta)/Math.PI)):clamp(.5+.5*(side&&$('flipSides').checked?-along:along)),q=clamp(dist/.035),pointWeight=q*q*(3-2*q),transverse=.5+(uWall-.5)*pointWeight,row=Math.round(clamp(1-dist)*visibleWallRows()),band=Math.min(WN-1,Math.floor(transverse*WN));
 if(!Number.isFinite(wallStamp[row])||!wallData[(row*WN+band)*2+1]){$('wallRead').textContent='No measured sample at this moment';return;}
 const val=wallExact[row*WN+band],db=val<=wallFloor?'≤ −83':val.toFixed(1),time=wallStamp[row],minu=Math.floor(time/60),sec=(time%60).toFixed(2).padStart(5,'0');$('wallRead').textContent=(circular?'Selected':(side?(sx>0?'Right':'Left'):(sy>0?'Top':'Bottom')))+' · '+wallFreq[band].toFixed(wallFreq[band]<100?1:0)+'–'+wallFreq[band+1].toFixed(wallFreq[band+1]<100?1:0)+' Hz · '+db+' dBFS · '+minu+':'+sec;
 if(circular)wallSelection=$('wallRead').textContent;
}
stage.addEventListener('pointerdown',e=>{if(!spectrumWallActive())return;const box=stage.getBoundingClientRect();wallSelection=null;wallHover={x:clamp((e.clientX-box.left)/box.width),y:clamp((e.clientY-box.top)/box.height)};showWallInfo();},{capture:true});
function tick(t){raf=0;if(!active||document.hidden)return;raf=requestAnimationFrame(tick);
 initRenderer();connect();let dt=Math.min(.1,Math.max(.001,(t-last)/1000||.016));last=t;
 const q=latestClock=clock()||{},seconds=Number(q.seconds)||0,running=!!q.running&&!q.scrubbing;
 const epochChanged=prevEpoch!==null&&q.epoch!==prevEpoch;
 if(epochChanged||prevSeconds!==null&&(seconds<prevSeconds-.06||seconds>prevSeconds+.3)){resetHistory();energy.fill(0);smooth.fill(0);if(context)primedAt=context.currentTime+analyser.fftSize/context.sampleRate;}
 prevSeconds=seconds;prevEpoch=q.epoch;
 measured=running&&!!analyser&&context.state==='running'&&context.currentTime>=primedAt;
 if(measured){
 stereoAnalysers.forEach((a,i)=>a.getFloatFrequencyData(stereoSpectra[i]));
 for(let i=0;i<spectrum.length;i++){let p=(10**(stereoSpectra[0][i]/10)+10**(stereoSpectra[1][i]/10))*.5;spectrum[i]=p>1e-16?10*Math.log10(p):-160;}
 readBands(spectrum,context.sampleRate,analyser.fftSize,energy);readFast();trackResonances(spectrum,context.sampleRate,analyser.fftSize,dt);$('mode').textContent='Live measured master · '+(context.sampleRate/1000).toFixed(1)+' kHz';}
 else if(!source||running){energy.fill(0);resonances=[];harmonicFundamental=null;$('mode').textContent=running?'Measuring master mix…':'Press Play to measure master mix';}
 else $('mode').textContent='Paused · measured frame';
 if(!measured){envelope.fill(0);bassDb=-160;stereoEnergy={left:0,right:0,side:0};tonality=0;}
 const isMelody=$('response').value==='melody',refined=$('response').value!=='original';
 const depthClock=Number.isFinite(q.gridIndex)&&q.gridIndex>=0?q.gridIndex*.62:seconds*.95;travelPhase=((depthClock%1)+1)%1;
 vocal.step(spectrum||[],context?.sampleRate||48000,8192,measured,envelope[3],dt,seconds,stereoWaves,fastSpectrum);
 // Harmonic/periodic and spectral-body evidence, never a claimed stem classifier.
 const voiceTarget=measured&&refined?clamp(vocal.voiced*1.40)*clamp(.35+.65*vocal.confidence)*(1-.78*clamp((vocal.dominance-.55)/.45)):0;
 if(running)voiceMark+=(voiceTarget-voiceMark)*(1-Math.exp(-dt/(voiceTarget>voiceMark?.045:.48)));
 const voiceOn=refined&&$('voiceTint').checked,vc=palette()==='heat'?[1,.69,.08]:[.82,.30,1];
 $('musicColors').disabled=!refined;$('musicStatus').hidden=!refined||!$('musicColors').checked;for(const [label,hue] of [['musicBass',.27],['musicTone',.56],['musicHigh',.88]])$(label).style.color=css(hue);
 $('voiceStatus').hidden=!voiceOn;$('voiceStatus').textContent=voiceMark>.16?'◉ Vocal-like energy':'○ Vocal cue';$('voiceStatus').style.color=voiceMark>.16?'rgb('+vc.map(x=>Math.round(x*255)).join(',')+')':'';

 musical.step({mid:envelope[1],high:envelope[2],bands:energy,tonality,level:measured?envelope[3]:0,...stereoEnergy},dt);
 for(let j=0;j<4;j++){let tau=envelope[j]>motion[j] ? (j===0?.026:.035):.091;motion[j]+=(envelope[j]-motion[j])*(1-Math.exp(-dt/tau));}
 const pulseResult=pulses.step(bassDb,envelope[3],Number($('threshold').value),dt);
 regularPulse=measured&&Number.isFinite(q.gridIndex)&&q.gridIndex>=0?.5+.5*Math.cos(Math.PI*2*q.gridIndex):0;
 // Strong sustained bass adds measured lift on existing beat pulses, while
 // attacks still trigger the faster independent transient expansion.
 const threshold=Number($('threshold').value),lift=measured&&bassDb>=threshold?clamp((bassDb-threshold+3)/12):0;
 const morphology=refined?morphologyMotion(measured,dt,threshold,bassDb):null;
 let attribution=null;
 if(refined){
  // Apply scale to display inputs, not to detector state or its time constants.
  attribution=attributionMotion({full:morphology.full,trail:morphology.trail,lift,regularPulse,local:morphology.local,strike:musical.strike,voiced:vocal.voiced,syllable:vocal.syllable,air:vocal.air,mid:motion[1],high:motion[2],held:heldGeometry.weight>.8});
  bassLight=morphology.full;bassMove=attribution.bass;
  musical.strike=Math.max(musical.strike,morphology.local);
 }
 else{resetMorphology();bassLight=pulseResult.bass;bassMove=Math.max(pulseResult.bass,lift*regularPulse);}

 if(isMelody){melody.step(spectrum||[],context?.sampleRate||48000,stereoWaves,measured,seconds,dt,bassLight);if(measured)$('mode').textContent='Live master · '+(melody.hz?Math.round(melody.hz)+' Hz':'Pitch uncertain')+(melody.hold?' · HOLD':'')+(melody.chord?.name&&melody.chord.name!=='uncertain'?' · '+melody.chord.name:'');}else melody.reset();
 $('syncStatus').textContent=Number.isFinite(q.bpm)?q.bpm.toFixed(1)+' BPM · Session grid':'Session grid unavailable';
 let max=0;for(let j=0;j<N;j++){let fac=1-Math.exp(-dt/(energy[j]>smooth[j] ? .027 : .075));smooth[j]+=(energy[j]-smooth[j])*fac;max=Math.max(max,smooth[j]);}
 if(measured&&t-lastHistory>=29){
   lastHistory=t;texData.copyWithin(N,0,N*(T-1));let sum=0,moment=0,positive=0,top=-1,topValue=0;
   for(let j=0;j<N;j++){texData[j]=Math.round(clamp(energy[j])*255);let power=Math.pow(10,(energy[j]*80-80)/10);sum+=power;moment+=power*j/(N-1);positive+=Math.max(0,energy[j]-previousEnergy[j]);previousEnergy[j]=energy[j];if(energy[j]>topValue){topValue=energy[j];top=j;}}
   const strongest=resonances.slice().sort((a,b)=>b.db-a.db).slice(0,3).sort((a,b)=>a.hz-b.hz);$('resonances').textContent=strongest.length?'Peaks: '+strongest.map(p=>Math.round(p.hz)).join(' · ')+' Hz':'Resonant peaks: —';$('resonances').title=harmonicFundamental?'Estimated harmonic series near '+Math.round(harmonicFundamental.hz)+' Hz; measured spectral peaks':'Measured spectral peaks, not an instrument identification';
   historyRows=Math.min(T,historyRows+1);centroidTarget=sum>1e-9?moment/sum:centroidTarget;fluxTarget=clamp(positive/4);$('dominant').textContent=top<0?'Dominant band: —':'Dominant band: '+Math.round(bandEdges[top])+'–'+Math.round(bandEdges[top+1])+' Hz';
 }else fluxTarget*=Math.exp(-dt/.095);
 centroid+=(centroidTarget-centroid)*(1-Math.exp(-dt/.080));flux+=(fluxTarget-flux)*(1-Math.exp(-dt/(fluxTarget>flux?.025:.11)));
 if(running&&wantsHD())recordWall(seconds);
 const peak=resonances.reduce((best,p)=>!best||p.db>best.db?p:best,null);
 const heldShape=heldGeometry.step({hz:harmonicFundamental?.hz||peak?.hz||0,db:peak?.db??-160,tonality:heldToneScore(spectrum,peak,context?.sampleRate||48000,tonality),level:envelope[3],measured},
 {motion:motion.slice(),music:[attribution?.local??musical.strike,musical.hold,musical.balance,musical.spread],vocal:[vocal.voiced,vocal.syllable,vocal.air,vocal.plosive],
 melody:[melody.level,melody.theta,melody.radius],order:[melody.prevOrder,melody.order,melody.fade,melody.spring],
 bassMove,regularPulse,center:centroid,flux,heldBand:refined&&vocal.voiced>.10?vocal.center:musical.center,vocalCenter:vocal.center,formant:vocal.formant,voicePhase:vocal.phase,travelPhase},dt);
 const shape=$('response').value==='original'?{...heldShape,motion,regularPulse,bassMove,center:centroid,flux}:{...heldShape,bassMove,music:[Math.min(attribution?.cap??.35,Math.max(heldShape.music[0],attribution?.local??0)),...heldShape.music.slice(1)]};
 let [w,h]=fit(),a=clamp(Math.max(max*3,envelope[0]*.7)),k=palette();
 if(gl){gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,T,gl.LUMINANCE,gl.UNSIGNED_BYTE,texData);gl.activeTexture(gl.TEXTURE1);if(wallDirty){gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,WN,WT,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,wallData);wallDirty=false;wallDirtyRows.clear();}else if(wallDirtyRows.size){for(const slot of wallDirtyRows){const age=(slot-wallHead+WT)%WT;gl.texSubImage2D(gl.TEXTURE_2D,0,0,slot,WN,1,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,wallData.subarray(age*WN*2,(age+1)*WN*2));}wallDirtyRows.clear();}if(k!==wallLutPalette){wallLutPalette=k;const lut=new Uint8Array(768);for(let i=0;i<256;i++)lut.set(globalThis.DubListeningHD.spectrumPigment(k,i/255),i*3);gl.activeTexture(gl.TEXTURE2);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,1,gl.RGB,gl.UNSIGNED_BYTE,lut);}gl.activeTexture(gl.TEXTURE0);gl.uniform1f(loc.wallMode,$('walls').value==='circular'?2:$('walls').value==='spectrum'?1:3);gl.uniform1f(loc.wallFlip,$('flipSides').checked?1:0);gl.uniform1f(loc.wallSpanRows,visibleWallRows());gl.uniform1f(loc.wallHead,wallHead);gl.uniform1f(loc.musicColors,$('musicColors').checked?1:0);gl.uniform3f(loc.voiceColor,...vc);gl.uniform1f(loc.voiceMark,voiceOn?voiceMark:0);gl.uniform2f(loc.res,w,h);gl.uniform1f(loc.symmetry,Number($('sym').value));gl.uniform1f(loc.detail,Number($('style').value));gl.uniform1f(loc.sensitivity,Number($('sens').value));gl.uniform1f(loc.signalGate,a);gl.uniform1f(loc.paletteKind,k==='heat'?1:k==='rainbow'?2:0);gl.uniform4f(loc.pulse,...shape.motion);gl.uniform1f(loc.centerBand,shape.center);gl.uniform1f(loc.fluxPulse,shape.flux);gl.uniform1f(loc.historyFill,historyRows/T);gl.uniform1f(loc.bassGlow,bassLight);gl.uniform1f(loc.regularPulse,shape.regularPulse);gl.uniform1f(loc.bassMove,shape.bassMove);gl.uniform4f(loc.musicalMotion,...shape.music);gl.uniform2f(loc.inwardTravel,refined?1:0,shape.travelPhase);gl.uniform4f(loc.melodyState,isMelody?1:0,isMelody&&melody.conf>.55?shape.melody[0]:0,shape.melody[1],shape.melody[2]);gl.uniform4f(loc.melodyOrder,...shape.order);const mc=melody.chord;gl.uniform4f(loc.melodyChord,isMelody&&mc?.name!=='uncertain'?(mc?.confidence||0):0,mc?.lobes||0,mc?.twist||0,(mc?.root||0)/12);const mt=new Float32Array(18);melody.trail.forEach((tr,i)=>mt.set([tr.theta,tr.radius,tr.level],i*3));gl.uniform3fv(loc['melodyTrail[0]'],mt);gl.uniform1f(loc.heldBand,shape.heldBand);gl.uniform4f(loc.vocalMotion,...(refined?shape.vocal:[0,0,0,0]));gl.uniform2f(loc.vocalShape,...(refined?[shape.formant,shape.voicePhase]:[0,0]));
 const pos=Array(8).fill(0),lv=Array(8).fill(0);
 resonances.forEach((p,i)=>{pos[i]=clamp(Math.log(p.hz/20)/Math.log(1000));lv[i]=clamp((p.db+76)/60)*(.45+.55*clamp(p.age/.4));});
 gl.uniform4fv(loc.peakA,pos.slice(0,4));gl.uniform4fv(loc.peakB,pos.slice(4));gl.uniform4fv(loc.peakLevelA,lv.slice(0,4));gl.uniform4fv(loc.peakLevelB,lv.slice(4));
 (colors[k]||colors.blue).forEach((v,i)=>gl.uniform3f(loc['c'+i],...v.map(x=>x/255)));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
 else draw2d(w,h,a,shape);
 showWallInfo();drawCount++;
}

function setActive(on){if(active===on)return;active=on;panel.hidden=!on;
 if(!on){if(raf)cancelAnimationFrame(raf);raf=0;disconnect();resetHistory();energy.fill(0);smooth.fill(0);prevSeconds=prevEpoch=null;return;}
 last=0;raf=requestAnimationFrame(tick);
}
$('threshold').addEventListener('input',()=>$('thresholdValue').textContent=$('threshold').value.replace('-','−')+' dB');
function wake(){if(active&&!raf&&!document.hidden)raf=requestAnimationFrame(tick);}
document.addEventListener('visibilitychange',wake);
return {setActive,wantsHD,stats:()=>({classicLook:classicLook(),bassMorphology:morphReport,renderer:gl?'WebGL':fallback?'Canvas':'Uninitialized',active,drawCount,measured,heldGeometry:heldGeometry.weight,energy:Array.from(energy),motion:motion.slice(),bassDb,bassMove,regularPulse,musical:{strike:musical.strike,hold:musical.hold,center:musical.center,balance:musical.balance,spread:musical.spread,tonality},resonances:resonances.map(p=>({...p})),harmonicFundamental,response:$('response').value,wallMode:$('walls').value,sideFlip:$('flipSides').checked,spectrumWalls:4,musicColors:$('musicColors').checked,wallRows:Array.from(wallStamp).filter(Number.isFinite).length,voiceMark,travelPhase,melody:{hz:melody.hz,confidence:melody.conf,hold:melody.hold,angle:melody.theta,radius:melody.radius,order:melody.order,fade:melody.fade,spring:melody.spring,formant:melody.form,brightness:melody.cent,chord:melody.chord?.name||'uncertain',trail:melody.trail.map(t=>({...t}))},vocal:{voiced:vocal.voiced,syllable:vocal.syllable,air:vocal.air,plosive:vocal.plosive,formant:vocal.formant,f0:vocal.f0,confidence:vocal.confidence,dominance:vocal.dominance,kickScale:vocal.kickScale},historyRows,centroid,flux,bpm:latestClock.bpm,seconds:latestClock.seconds,gridIndex:latestClock.gridIndex,palette:palette(),attached:!!source})};
}
globalThis.DubKaleidoscopeView=Object.freeze({mount});
})();

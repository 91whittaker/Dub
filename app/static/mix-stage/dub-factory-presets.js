// Original, source-dependent starting points. Selection is always explicit.
const graphic=(...db)=>Object.fromEntries(db.map((v,i)=>['band'+i,v]));
const flatEQ={low:0,body:0,mid:0,presence:0,high:0};
const parametric=(settings={})=>({...flatEQ,lowHz:120,bodyHz:350,midFreq:1000,presenceHz:3600,highHz:8000,bodyQ:1,midQ:1,presenceQ:1,...settings});
const delay=(division,time,feedback,dryLevel,wetLevel,tone,lowDamp=0)=>({division,time,feedback,dryLevel,wetLevel,tone,lowDamp});
export const FACTORY_PRESETS={
 dubpitch:{
  Natural:{amount:82,speed:50,humanize:100,tolerance:4},
  Firm:{amount:92,speed:22,humanize:60,tolerance:2},
  Hard:{amount:100,speed:4,humanize:0,tolerance:0},
  'Gentle doubles':{amount:68,speed:80,humanize:100,tolerance:8},
 },
 graphicEq:{
  Flat:graphic(0,0,0,0,0,0,0,0,0),
  'Vocal clarity':graphic(-3,-1.5,-1,-.5,0,1,1.5,.5,0),
  'Drum punch':graphic(1.5,.5,-1.5,-.5,0,.5,1,1,0),
  'Warm playback':graphic(.5,1,.5,0,0,0,-.5,-1,-1.5),
  'Air lift':graphic(0,0,-.5,-.5,0,.5,.5,1,1),
 },
 nodeEq:{
  Flat:{...flatEQ},
  'Vocal clarity':{...flatEQ,low:-2,lowHz:115,body:-2,bodyHz:300,bodyQ:1.1,presence:1.5,presenceHz:3300,high:1,highHz:9200},
  'Less boxy':{...flatEQ,body:-2.5,bodyHz:420,bodyQ:1.3,presence:.5,presenceHz:2700},
  'Warmer tone':{...flatEQ,low:1.5,lowHz:150,high:-1.5,highHz:6700},
 },
 peq:{
  Flat:parametric(),
  'Vocal cleanup':parametric({low:-1.5,lowHz:115,body:-2.5,bodyHz:280,bodyQ:1.25,presence:1.5,presenceHz:3300,high:.7,highHz:10000}),
  'Drum punch':parametric({low:1.5,lowHz:80,body:-2,bodyHz:360,bodyQ:1.1,presence:1.2,presenceHz:3600,high:1,highHz:8500}),
  Presence:parametric({low:.5,mid:1.8,midFreq:2800,midQ:1.1,high:1}),
  Warmth:parametric({low:2,lowHz:150,mid:-.5,midFreq:550,high:-.8,highHz:7000}),
  Air:parametric({mid:-.7,midFreq:350,midQ:.8,high:2,highHz:10500}),
  'Gentle mix tilt':parametric({low:-.5,lowHz:175,high:.6,highHz:10000}),
 },
 high:{
  'Sub rumble · 35 Hz':{value:35},
  'Vocal low cut · 80 Hz':{value:80},
  'Light cleanup · 120 Hz':{value:120},
  'Space for bass · 200 Hz':{value:200},
 },
 low:{
  'Soft top · 14 kHz':{value:14000},
  'Warm bed · 8 kHz':{value:8000},
  'Behind the vocal · 5 kHz':{value:5000},
  'Band-limited · 2.5 kHz':{value:2500},
 },
 trim:{
  'Unity · 0 dB':{value:0},
  'Headroom · −6 dB':{value:-6},
  'Pad · −12 dB':{value:-12},
  'Small lift · +3 dB':{value:3},
 },
 widener:{
  Mono:{width:0},'Tight stereo':{width:75},Natural:{width:100},
  'Gentle width':{width:115},Wide:{width:130},Huge:{width:180},
 },
 comp:{
  'Gentle start':{value:-12},'Leveling start':{value:-20},'Firm start':{value:-28},
 },
 dubcomp:{
  'Lead vocal':{threshold:-18,ratio:3,attack:12,release:100,makeup:0,knee:18},
  'Drum punch':{threshold:-16,ratio:4,attack:28,release:90,makeup:0,knee:12},
  'Dub Glue':{threshold:-12,ratio:2,attack:30,release:150,makeup:0,knee:20},
  Gentle:{threshold:-20,ratio:2,attack:30,release:250,makeup:0,knee:24},
  Squash:{threshold:-26,ratio:8,attack:3,release:100,makeup:0,knee:10},
  Limiter:{threshold:-6,ratio:20,attack:1,release:80,makeup:0,knee:0},
 },
 gate:{
  'Vocal cleanup':{threshold:-48,attack:2,hold:85,release:180,range:16},
  'Tight drums':{threshold:-32,attack:1,hold:30,release:85,range:45},
  'Quiet guitar':{threshold:-55,attack:4,hold:65,release:210,range:24},
  'Hard stop':{threshold:-37,attack:1,hold:20,release:40,range:70},
 },
 limiter:{
  'Clean ceiling':{ceiling:-1,release:100,inputGain:0},
  'Extra margin':{ceiling:-2,release:125,inputGain:0},
  'Quick peak control':{ceiling:-1.5,release:55,inputGain:0},
  'Dense bus':{ceiling:-2,release:180,inputGain:0},
 },
 proSaturation:{
  'Clean color':{drive:3,mix:40,output:0},
  'Warm tape feel':{drive:8,mix:38,output:-.5},
  'Parallel grit':{drive:18,mix:26,output:-1},
  'Soft drum edge':{drive:10,mix:48,output:-1},
 },
 proDeEsser:{
  'Balanced vocal':{frequency:6400,threshold:-31,range:6,release:94,adaptive:1},
  'Low, broad S':{frequency:5000,threshold:-31,range:5,release:80,adaptive:1},
  'Bright, sharp S':{frequency:8200,threshold:-29,range:5,release:75,adaptive:1},
  'Gentle S control':{frequency:6800,threshold:-28,range:3,release:110,adaptive:1},
 },
 reverb:{
  Room:{mix:13,decay:.8,predelay:8,lowDamp:-6,highDamp:-3,wetTrim:0},
  Plate:{mix:19,decay:1.8,predelay:28,lowDamp:-5,highDamp:-3,wetTrim:0},
  Hall:{mix:23,decay:3.2,predelay:45,lowDamp:-6,highDamp:-4,wetTrim:0},
  'Dub Space':{mix:34,decay:5.5,predelay:55,lowDamp:-9,highDamp:-6,wetTrim:0},
  'Grid plate':{mix:18,preDivision:2,decayDivision:3,lowDamp:-6,highDamp:-4,wetTrim:0},
  'One-bar room':{mix:20,preDivision:1,decayDivision:6,lowDamp:-6,highDamp:-4,wetTrim:0},
  'Room aux · wet only':{mix:100,decay:1.1,predelay:14,lowDamp:-6,highDamp:-3,wetTrim:0},
 },
 delay:{
  'Slap · 105 ms':{value:105},'Short throw · 240 ms':{value:240},'Long throw · 525 ms':{value:525},
 },
 dubdelay:{
  Slap:delay(0,105,12,100,16,5800,-4),
  'Eighth echo':delay(3,250,26,100,18,4700,-6),
  'Dotted 8th':delay(4,375,34,100,24,5200,-6),
  'Dub Echo':delay(5,500,59,100,28,2800,-9),
  'Triplet echo':delay(2,165,22,100,18,6100,-4),
  'Beat aux · wet only':delay(4,375,35,0,100,4300,-6),
 },
};
export const PRESET_TIPS={
 dubpitch:'Pick your key first. Faster correction gives a more obvious tuned sound.',
 comp:'Threshold depends on how loud the source is; check gain reduction.',
 dubcomp:'Lower threshold until the reduction fits the source. Match bypass loudness.',
 gate:'Set threshold just above the noise and below what you want to keep.',
 limiter:'Watch gain reduction. Ceiling is sample-level, not a true-peak guarantee.',
 widener:'Check the widened signal in mono; widening does not create stereo from mono.',
 high:'Raise the cutoff only until rumble goes, before the source thins.',
 low:'Lower the cutoff until the top softens, without hiding detail you need.',
 reverb:'Use a note value for grid sync or Free for manual timing. Wet-only presets are for aux tracks.',
 dubdelay:'Tempo presets follow the song grid. Wet-only presets are for an aux.',
 delay:'This older insert is wet only, for a parallel path.',
 proSaturation:'Compare at similar loudness before judging the color.',
 proDeEsser:'Set Focus on the harsh S, then use only as much Amount as needed.',
};

import {DspHistory,historyParameters} from './dsp-history.js';
import {NativeEqHistoryCore} from './native-eq-history-core.js';
class NativeEqHistoryWorklet extends AudioWorkletProcessor{
 static get parameterDescriptors(){const list=[];for(let j=0;j<9;j++){list.push({name:'shape'+j,defaultValue:0,minValue:0,maxValue:6,automationRate:'k-rate'},{name:'frequency'+j,defaultValue:350,minValue:0,maxValue:96000,automationRate:'a-rate'},{name:'q'+j,defaultValue:1,minValue:-100,maxValue:1000,automationRate:'a-rate'},{name:'gain'+j,defaultValue:0,minValue:-60,maxValue:60,automationRate:'a-rate'});}return [...list,...historyParameters()];}
 constructor({processorOptions:p={}}={}){super();this.core=new NativeEqHistoryCore(sampleRate,p.channels??2,p.types??['peaking']);this.history=new DspHistory(this.port,p.history??{},()=>this.core.snapshot(),s=>this.core.restore(s));this.port.onmessage=e=>{if(e.data==='dispose')this.disposed=true;};}
 process(inputs,outputs,params){if(this.disposed)return false;return this.history.process(inputs,outputs,params,(a,b,p)=>{this.core.process(a[0]??[],b[0]??[],p);return true;});}
}
registerProcessor('dub-native-eq-history-research',NativeEqHistoryWorklet);

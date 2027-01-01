import {estimateDubKey} from './dub-key-scan.js?v=jan1-combined-tune-arm-r1';
self.onmessage=({data})=>{
 try{self.postMessage(estimateDubKey(data.chunks,{vocal:data.vocal}));}
 catch{self.postMessage({state:'unclear',reason:'Could not analyze this audio'});}
};

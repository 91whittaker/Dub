export const CAPTURE_LOOKBACK_SECONDS=120;
// Chunks are stored only in memory, and only a contiguous suffix can be restored.
export function createLeadIn(epoch,track,origin,rate){
 return {epoch,track,origin,rate,parts:[],startFrame:null,endFrame:null,ready:false};
}
export function keepLeadInChunk(lead,frame,samples){
 if(!samples?.length||!Number.isSafeInteger(frame))return;
 if(lead.endFrame!==frame){lead.parts=[];lead.startFrame=frame;}
 lead.endFrame=frame+samples.length;
 lead.parts.push({frame,samples});
 const floor=lead.endFrame-lead.rate*CAPTURE_LOOKBACK_SECONDS;
 // Trim whole chunks in the live path; the exact cap is applied upon punch-in.
 while(lead.parts.length>1&&lead.parts[0].frame+lead.parts[0].samples.length<=floor)lead.parts.shift();
 lead.startFrame=lead.parts[0].frame;
}
export function takeLeadIn(lead,frame){
 if(!lead||lead.endFrame!==frame||!lead.parts.length)return [];
 const floor=Math.max(Math.ceil(lead.origin*lead.rate),frame-lead.rate*CAPTURE_LOOKBACK_SECONDS);
 return lead.parts.flatMap(x=>{
  const skip=Math.max(0,floor-x.frame);
  return skip<x.samples.length?[x.samples.subarray(skip)]:[];
 });
}

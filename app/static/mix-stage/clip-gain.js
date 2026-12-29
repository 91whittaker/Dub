export function clipGainDb(clip){
 const db=clip?.gainDb;
 return Number.isFinite(db)?Math.max(-60,Math.min(24,db)):0;
}
export const clipGainAmplitude=clip=>10**(clipGainDb(clip)/20);
export function clipGainLabel(db){return (db>0?'+':'')+db+' dB';}

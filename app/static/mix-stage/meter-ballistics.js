// Display smoothing only. Raw peaks still drive clip and hold indicators.
const FLOOR=-60;
export function meterEnvelope(previous,raw,seconds,active=true){
 const elapsed=Math.min(.14,Math.max(0,Number(seconds)||0));
 const last=Math.max(FLOOR,Number.isFinite(previous)?previous:FLOOR);
 const target=Number.isFinite(raw)?Math.max(FLOOR,Math.min(0,raw)):FLOOR;
 if(target>last)return target-(target-last)*Math.exp(-elapsed/.018);
 const drop=elapsed*(active?40:165);
 return target>=last-drop?target:last-drop;
}
export function meterWindowSamples(sampleRate,elapsed,fftSize){
 const horizon=Math.max(.051,Math.min(.105,(Number(elapsed)||0)+.016));
 return Math.min(fftSize,Math.max(128,Math.ceil(sampleRate*horizon)));
}

export const METER_CLIP_HOLD_MS=500;
export function formatMeterPeak(db,clipped=false){
 if(!Number.isFinite(db)||db<=-59.9)return '−∞';
 const label=db.toFixed(1);
 return label==='-0.0'||label==='0.0'?(clipped?'0.0':'−0.1'):label;
}

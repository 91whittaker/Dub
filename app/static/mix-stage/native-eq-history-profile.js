// Exact native sonic equivalence has been independently verified only on
// Chrome/Chromium 157.0.8103.78 Linux. Other engines retain native EQ and
// remain unsupported for exact EQ state restore; no UA-family extrapolation.
const VERIFIED='157.0.8103.78';
export const EQ_HISTORY_TYPES=new Set(['peq','graphicEq','nodeEq','low','high']);
let profile=null,pending=null;
export function nativeEqHistorySupported(){return profile===VERIFIED;}
export function nativeEqHistoryProfile(){return profile;}
export async function prepareNativeEqHistoryProfile(){
 if(pending)return pending;
 pending=(async()=>{
  const nav=globalThis.navigator;
  if(!nav)return null;
  const ua=nav.userAgent??'',platform=nav.userAgentData?.platform??nav.platform??'';
  if(!/Linux/i.test(platform)||/Android|Edg\/|OPR\//i.test(ua)||!/(?:HeadlessChrome|Chrome)\/157\./.test(ua))return null;
  const direct=ua.match(/(?:HeadlessChrome|Chrome)\/(\d+\.\d+\.\d+\.\d+)/)?.[1];
  if(direct===VERIFIED)return profile=VERIFIED;
  try{
   const hi=await nav.userAgentData?.getHighEntropyValues?.(['fullVersionList','platform']);
   if(hi?.platform&&hi.platform!=='Linux')return null;
   if(hi?.fullVersionList?.some(b=>['Chromium','Google Chrome','HeadlessChrome'].includes(b.brand)&&b.version===VERIFIED))return profile=VERIFIED;
  }catch{}
  return null;
 })();
 return pending;
}

// Explicit track format fixes channel count through silence/clip changes.
// Auto tracks can change native Biquad channel state as voices enter/leave.
export function eqHistoryStripSupported(strip){return nativeEqHistorySupported()&&(strip.kind!=='track'||['mono','stereo','midi'].includes(strip.format));}

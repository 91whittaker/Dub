export const CLOCK_FORMATS=Object.freeze({frames24:24,frames25:25,frames30:30,frames60:60,clock:0,seconds:0});
export const DEFAULT_CLOCK_FORMAT='frames30';
const pad=n=>String(n).padStart(2,'0');
export function validClockFormat(key){return Object.hasOwn(CLOCK_FORMATS,key)?key:DEFAULT_CLOCK_FORMAT;}
export function displayClockTime(value,key,places=2){
 const time=Number.isFinite(value)?Math.max(0,value):0,format=validClockFormat(key),rate=CLOCK_FORMATS[format];
 if(rate){
  const total=Math.floor(time*rate+1e-7),seconds=Math.floor(total/rate);
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60,total%rate].map(pad).join(':');
 }
 const factor=10**places,total=Math.floor(time*factor+1e-7),whole=Math.floor(total/factor);
 const fraction=places?'.'+String(total%factor).padStart(places,'0'):'';
 if(format==='seconds')return String(whole)+fraction;
 return pad(Math.floor(whole/60))+':'+pad(whole%60)+fraction;
}

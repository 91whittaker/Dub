import {MARKER_SWATCH_ORDER} from './marker-swatch-order.js';
export const MARKER_COLOR='#d39a4d';
export const MARKER_LIMIT=2048;
const catalog=new Set(MARKER_SWATCH_ORDER);
export function defaultMarkerColor(id){
 if(id<=MARKER_SWATCH_ORDER.length)return MARKER_SWATCH_ORDER[Math.max(0,id-1)]??MARKER_COLOR;
 let n=id;
 for(;;n++){
  const color='#'+((Math.imul(n,0x9e3779))&0xffffff).toString(16).padStart(6,'0');
  if(!catalog.has(color))return color;
 }
}
function channels(hex){
 const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 const [r,g,b]=v,l=Math.cbrt(.4122215*r+.5363325*g+.051446*b),m=Math.cbrt(.2119035*r+.6806995*g+.107397*b),s=Math.cbrt(.0883025*r+.2817188*g+.6299787*b);
 return [.2104543*l+.7936178*m-.004072*s,1.9779985*l-2.4285922*m+.4505937*s,.025904*l+.7827718*m-.8086758*s];
}
export function chooseMarkerColor(sequence,markers,at){
 const taken=new Set(markers.map(m=>m.color.toLowerCase())),colors=[markers.findLast(m=>m.at<=at),markers.find(m=>m.at>at)].filter(Boolean).map(m=>channels(m.color));
 let i=sequence+1;
 for(;i<sequence+80;i++){
  const color=defaultMarkerColor(i);if(taken.has(color))continue;
  const coords=channels(color);
  if(i<=6||colors.every(v=>Math.hypot(...v.map((x,j)=>x-coords[j]))>.13))return {color,sequence:i};
 }
 while(taken.has(defaultMarkerColor(i)))i++;
 return {color:defaultMarkerColor(i),sequence:i};
}
export function markerColor(s){return typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s)?s.toLowerCase():MARKER_COLOR;}
export function markerName(s,fallback='Marker'){
 return typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,64)||fallback:fallback;
}
export function markerTime(t){return typeof t==='number'&&Number.isFinite(t)?Math.min(86400,Math.max(0,t)):0;}
export function normalizeSessionMarkers(values){
 const found=new Set(),result=[];
 for(const item of Array.isArray(values)?values.slice(0,MARKER_LIMIT):[]){
  if(!Number.isSafeInteger(item?.id)||item.id<1||item.id>1e7||found.has(item.id)||!Number.isFinite(item.at))continue;
  found.add(item.id);result.push({id:item.id,at:markerTime(item.at),name:markerName(item.name,'Marker '+item.id),color:markerColor(item.color)});
 }
 return result.sort((a,b)=>a.at-b.at||a.id-b.id);
}

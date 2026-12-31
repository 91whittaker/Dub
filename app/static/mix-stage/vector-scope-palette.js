// Reuse the Listening spectral LUT for displayed radial mid/side intensity.
// The geometry remains the measured stereo trajectory, not FFT frequency.
import './listening-hd.js?v=dec31-rainbow-restore-r1';
const PALETTES=['warm','blue','heat','rainbow'];
export function selectedScopePalette(){
 let p;try{p=localStorage.getItem('dubListenPalette');}catch{}
 if(PALETTES.includes(p))return p;
 p=typeof document==='undefined'?null:document.getElementById('masterSpecPalette')?.value;
 return PALETTES.includes(p)?p:'warm';
}
export const scopeInk=(palette,t)=>'rgb('+globalThis.DubListeningHD.color(palette,.25+.75*Math.min(1,Math.max(0,t)),1).join(',')+')';
export function cachedScopeGradient(view,g,x,y,r,palette){
 const key=[x,y,r,view.canvas.width,view.canvas.height,palette].join('/');
 if(view.scopePaletteKey!==key||!view.scopePaletteGradient){
  const gr=g.createRadialGradient(x,y,0,x,y,r);
  for(let i=0;i<=8;i++)gr.addColorStop(i/8,scopeInk(palette,i/8));
  view.scopePaletteKey=key;view.scopePaletteGradient=gr;
 }
 return view.scopePaletteGradient;
}

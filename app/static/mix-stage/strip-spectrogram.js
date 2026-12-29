// Append one measured stereo frame to a row-major, logarithmic frequency history.
export function pushStripSpectrum(history, cols, rows, left, right, sampleRate, fftSize){
 const binHz=sampleRate/fftSize,maxHz=Math.min(20000,sampleRate/2),ratio=maxHz/20;
 for(let row=0;row<rows;row++){
  const upper=20*ratio**(1-row/rows),lower=20*ratio**(1-(row+1)/rows);
  const low=Math.max(1,Math.ceil(lower/binHz)),high=Math.min(left.length-1,right.length-1,Math.ceil(upper/binHz)-1);
  let power=0;
  for(let bin=low;bin<=high;bin++){
   const l=Number.isFinite(left[bin])?10**(left[bin]/10):0,r=Number.isFinite(right[bin])?10**(right[bin]/10):0;
   power=Math.max(power,(l+r)*.5);
  }
  const start=row*cols;
  history.copyWithin(start,start+1,start+cols);
  history[start+cols-1]=power?Math.round(4095*Math.max(0,Math.min(1,(10*Math.log10(power)+95)/95))):0;
 }
}

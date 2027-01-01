// Invalid PCM is not a meaningful audio level. Do not normalize or clamp
// valid float samples (including over-full-scale values).
export function invalidPcmCount(samples){let n=0;for(let i=0;i<samples.length;i++)if(!Number.isFinite(samples[i]))n++;return n;}
export function sanitizePcmInPlace(samples){let n=0;for(let i=0;i<samples.length;i++)if(!Number.isFinite(samples[i])){samples[i]=0;n++;}return n;}
export function assertFiniteAudioBuffer(buffer,where='Audio'){for(let c=0;c<buffer.numberOfChannels;c++){const bad=invalidPcmCount(buffer.getChannelData(c));if(bad)throw Error(`${where} contains invalid PCM in channel ${c+1}. Nothing was imported or exported.`);}return buffer;}
export function sanitizeAudioBuffer(buffer){let n=0;for(let c=0;c<buffer.numberOfChannels;c++)n+=sanitizePcmInPlace(buffer.getChannelData(c));return n;}

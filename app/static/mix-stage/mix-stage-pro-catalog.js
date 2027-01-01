export const PRO_SUITE=Object.freeze([
 ['dubpitch','Dub Tune Pro','Pitch Correction','tune','TUNE PRO'],
 ['peq','Dub Pro EQ','Graph First','eq','EQ PRO'],
 ['dubdelay','Dub Delay Pro','Sonar Echo','delay','DLY PRO'],
 ['reverb','Dub Reverb Pro','Mist Chamber','reverb','VERB PRO'],
 ['dubcomp','Dub Compressor Pro','The Squeeze','comp','COMP PRO'],
 ['limiter','Dub Limiter Pro','The Ceiling','limiter','LIMIT PRO'],
 ['gate','Dub Gate Pro','The Door','gate','GATE PRO'],
 ['proSaturation','Dub Saturation Pro','The Warmth','sat','SAT PRO'],
 ['widener','Dub Widener Pro','The Stage','wide','WIDE PRO'],
 ['proDeEsser','Dub De-Esser Pro','The Tamer','deess','DE-ESS PRO']
].map(row=>Object.freeze(row)));
const BY_TYPE=new Map(PRO_SUITE.map(row=>[row[0],row]));
export function proInsert(f){return f?.edition==='pro'||f?.type==='proSaturation'||f?.type==='proDeEsser'?BY_TYPE.get(f.type):undefined;}
export function insertTitle(f,defs){return proInsert(f)?.[1]??(f?.type==='peq'?'Parametric EQ · Legacy':defs[f?.type]?.title)??f?.unavailable?.name;}

export const PRO_TUNE_SNAP=Object.freeze({amount:100,speed:2,humanize:0,tolerance:0,transition:0,vibrato:0});

// Explicit hard quantization preset; legacy Hard/Snap values and key/scale unchanged.
export const PRO_TUNE_HARD=Object.freeze({amount:100,speed:1,humanize:0,tolerance:0,transition:1,vibrato:0});

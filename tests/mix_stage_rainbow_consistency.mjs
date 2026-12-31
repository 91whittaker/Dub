import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {paletteLut} from '../app/static/mix-stage/master-palettes.js';
const source=fs.readFileSync('./app/static/mix-stage/listening-hd.js','utf8');vm.runInThisContext(source);
const embed=fs.readFileSync('./app/static/mix-stage/dub-viewer/embed.html','utf8'),start=embed.indexOf('  const rainbowRGB=Array.from'),end=embed.indexOf('  // Consistent display-only rainbow',start);
const lut=vm.runInThisContext(embed.slice(start,end)+'\nrainbowRGB');
const m=paletteLut('rainbow');
for(let i=1;i<=64;i++){
 const expected=lut[i].split(',').map(Number),v=i/64,listen=DubListeningHD.color('rainbow',v),j=Math.round(v*4095)*4;
 assert.deepEqual(listen,expected);assert.deepEqual(Array.from(m.slice(j,j+3)),expected);
}
assert.equal(DubListeningHD.color('rainbow',1)[0],107);
assert.deepEqual(DubListeningHD.color('rainbow',0),[9,14,25]);
console.log('64 measured colors match across viewer, Listening, master RGB; empty color preserved');

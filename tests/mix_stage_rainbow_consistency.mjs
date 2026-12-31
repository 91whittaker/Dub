import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {paletteLut} from '../app/static/mix-stage/master-palettes.js';
const root='./app/static/mix-stage/';
vm.runInThisContext(fs.readFileSync(root+'listening-hd.js','utf8'));
const embed=fs.readFileSync(root+'dub-viewer/embed.html','utf8'),a=embed.indexOf('  const scopeRainbowRGB=Array.from'),b=embed.indexOf('  // Consistent display-only rainbow',a);
const {scope,ramp}=vm.runInNewContext(embed.slice(a,b)+'\n({scope:scopeRainbowRGB,ramp:rainbowRGB})');
const actual=fs.readFileSync(root+'utilities-spectrogram-verbatim.js','utf8'),x=actual.indexOf('  const rainbowRGB=Array.from'),y=actual.indexOf('  const listenPaints=',x);
const master=vm.runInNewContext(actual.slice(x,y)+'\nrainbowRGB'),m=paletteLut('rainbow');
for(let i=1;i<=64;i++){
 const expected=ramp[i].split(',').map(Number),v=i/64,base=scope[i].split(',').map(Number),j=Math.round(v*4095)*4;
 assert.deepEqual(DubListeningHD.color('rainbow',v,1),base);
 assert.deepEqual(DubListeningHD.color('rainbow',v,.64),expected);
 assert.deepEqual(Array.from(m.slice(j,j+3)),expected);
 assert.equal(master[i],ramp[i]);assert.deepEqual(expected,base.map(c=>Math.round(c*.64)));
}
assert.equal(DubListeningHD.color('rainbow',1,1)[0],130);
assert.deepEqual(DubListeningHD.color('rainbow',0,1),[9,14,25]);
assert.ok(embed.includes('q=>scopeRainbowRGB[Math.round(q*64)]'));
assert.ok(embed.includes('palette=rainbow3D?scopeRainbowPigment'));
assert.ok(embed.includes('D.color(palette3D.value,clip(v),1)'));
console.log('Restored scope LUT independently; actual Master HD, flat, Surface, Listening spectral RGB matched');

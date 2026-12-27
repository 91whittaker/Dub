import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

register('./query-loader.mjs', pathToFileURL('./tests/'));

const {
 GRID_LEARN_KEY,LEARN_THRESHOLD,alternativeCandidate,chooseDefaultKind,defaultCandidate,
 detectedCandidate,emptyLearnStore,gridsDiffer,readLearnStore,recordGridCorrection,
 shouldAutoApplyGrid,situationKey,writeLearnStore
}=await import('../app/static/mix-stage/grid-compare.js');

function memoryStorage(seed={}){
 const data={...seed};
 return {
  getItem:key=>Object.hasOwn(data,key)?data[key]:null,
  setItem:(key,value)=>{data[key]=String(value);},
  removeItem:key=>{delete data[key];},
  data
 };
}

function pulseOffer({downbeat=true,halfBeatCorrected=false,origin=1}={}){
 const step=.5,fullMap=Array.from({length:32},(_,i)=>origin+i*step);
 return {
  bpmValue:120,meterValue:'4/4',origin,suggested:origin,suggestionMeasured:true,
  map:fullMap.slice(),fullMap,barBeatIndex:0,downbeat,halfBeatCorrected,
  originWas:0,compareBeatIndex:downbeat?null:0
 };
}

test('cyan alternative is a distinct half-beat or bar-phase grid',()=>{
 const confirmed=pulseOffer({downbeat:true});
 const detected=detectedCandidate(confirmed);
 const half=alternativeCandidate(confirmed,emptyLearnStore());
 assert.equal(half.kind,'half-beat');
 assert.equal(half.label,'Other half-beat');
 assert.ok(gridsDiffer(detected,half));
 assert.ok(Math.abs(half.at-(detected.at+.25))<1e-9);

 const unconfirmed=pulseOffer({downbeat:false});
 const bar=alternativeCandidate(unconfirmed,emptyLearnStore());
 assert.equal(bar.kind,'bar-phase');
 assert.equal(bar.label,'Bar 1 one beat later');
 assert.ok(gridsDiffer(detectedCandidate(unconfirmed),bar));
 assert.ok(Math.abs(bar.at-(unconfirmed.origin+.5))<1e-9);
});

test('change-grid corrections store rejected and corrected timing only',()=>{
 const offer=pulseOffer({downbeat:false});
 const rejected=detectedCandidate(offer),corrected=alternativeCandidate(offer,emptyLearnStore());
 const store=recordGridCorrection(emptyLearnStore(),{
  situation:situationKey(offer),rejected,corrected,toward:'alternative'
 });
 assert.equal(store.counts.toAlternative,1);
 assert.equal(store.counts.toAutomatic,0);
 assert.equal(store.corrections.length,1);
 assert.deepEqual(Object.keys(store.corrections[0].rejected).sort(),['barOne','beatOffset','bpm','kind','meter']);
 assert.equal(store.corrections[0].rejected.barOne,1);
 assert.equal(store.corrections[0].corrected.barOne,1.5);
 assert.equal(store.corrections[0].corrected.kind,'bar-phase');
 assert.equal(JSON.stringify(store).includes('wav'),false);
});

test('counts persist separately for each choice and stay local to storage',()=>{
 const storage=memoryStorage();
 let store=emptyLearnStore();
 const offer=pulseOffer();
 store=recordGridCorrection(store,{situation:situationKey(offer),rejected:detectedCandidate(offer),corrected:alternativeCandidate(offer,store),toward:'alternative'});
 store=recordGridCorrection(store,{situation:situationKey(offer),rejected:alternativeCandidate(offer,store),corrected:detectedCandidate(offer),toward:'automatic'});
 assert.equal(writeLearnStore(storage,store),true);
 const loaded=readLearnStore(storage);
 assert.equal(loaded.counts.toAlternative,1);
 assert.equal(loaded.counts.toAutomatic,1);
 assert.equal(storage.data[GRID_LEARN_KEY].includes('fingerprint'),false);
 assert.equal(readLearnStore(memoryStorage()).counts.toAlternative,0);
});

test('repeated corrections change the automatic default without requiring confirmation',()=>{
 const offer=pulseOffer({downbeat:false});
 let store=emptyLearnStore();
 assert.equal(chooseDefaultKind(offer,store),'detected');
 assert.equal(defaultCandidate(offer,store).appliedKind,'detected');
 for(let i=0;i<LEARN_THRESHOLD;i++){
  store=recordGridCorrection(store,{
   situation:situationKey(offer),
   rejected:detectedCandidate(offer),
   corrected:alternativeCandidate(offer,store),
   toward:'alternative'
  });
 }
 assert.equal(chooseDefaultKind(offer,store),'alternative');
 assert.equal(defaultCandidate(offer,store).appliedKind,'alternative');
 assert.equal(defaultCandidate(offer,store).kind,'bar-phase');
 store=recordGridCorrection(store,{
  situation:situationKey(offer),
  rejected:alternativeCandidate(offer,store),
  corrected:detectedCandidate(offer),
  toward:'automatic'
 });
 assert.equal(chooseDefaultKind(offer,store),'detected');
});

test('automatic apply skips a saved session grid and a mid-analysis origin edit',()=>{
 const offer=pulseOffer();
 assert.equal(shouldAutoApplyGrid({offer,originEdit:0,barOneEstablished:false,manual:false,gridPinned:false}),true);
 assert.equal(shouldAutoApplyGrid({offer,originEdit:0,barOneEstablished:true,manual:false,gridPinned:false}),false);
 assert.equal(shouldAutoApplyGrid({offer,originEdit:0,barOneEstablished:true,manual:true,gridPinned:false}),true);
 assert.equal(shouldAutoApplyGrid({offer,originEdit:1,barOneEstablished:false,manual:true,gridPinned:false}),false);
 assert.equal(shouldAutoApplyGrid({offer:{...offer,origin:null},originEdit:0,barOneEstablished:false,manual:false,gridPinned:false}),false);
});

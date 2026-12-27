import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

register('./query-loader.mjs', pathToFileURL('./tests/'));

const {
 alternativeCandidate,chooseDefaultKind,defaultCandidate,detectedCandidate,
 emptyLearnStore,gridsDiffer,learnedOption,recordGridCorrection,situationKey
}=await import('../app/static/mix-stage/grid-compare.js');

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
 assert.ok(gridsDiffer(detected,half));
 const unconfirmed=pulseOffer({downbeat:false});
 const bar=alternativeCandidate(unconfirmed,emptyLearnStore());
 assert.equal(bar.kind,'bar-phase');
 assert.ok(Math.abs(bar.at-(unconfirmed.origin+.5))<1e-9);
});

test('one local correction is enough for that user and does not need three repeats',()=>{
 const offer=pulseOffer({downbeat:false});
 let local=emptyLearnStore();
 assert.equal(learnedOption(offer,local,emptyLearnStore()),'0');
 local=recordGridCorrection(local,{
  situation:situationKey(offer),
  rejected:detectedCandidate(offer),
  corrected:alternativeCandidate(offer,local),
  toward:'alternative',
  option:'1'
 });
 assert.equal(learnedOption(offer,local,emptyLearnStore()),'1');
 assert.equal(defaultCandidate(offer,local,{},emptyLearnStore()).appliedKind,'alternative');
});

test('shared corrections from other users change the default and can adapt back',()=>{
 const offer=pulseOffer({downbeat:false});
 const shared={version:1,counts:{toAlternative:2,toAutomatic:0},bySituation:{
  [situationKey(offer)]:{toAlternative:2,toAutomatic:0,options:{'1':2}}
 },corrections:[]};
 assert.equal(chooseDefaultKind(offer,emptyLearnStore(),shared),'alternative');
 assert.equal(defaultCandidate(offer,emptyLearnStore(),{},shared).option,'1');
 shared.bySituation[situationKey(offer)]={toAlternative:2,toAutomatic:2,options:{'1':2,'0':2}};
 shared.counts={toAlternative:2,toAutomatic:2};
 assert.equal(learnedOption(offer,emptyLearnStore(),shared),'0');
});

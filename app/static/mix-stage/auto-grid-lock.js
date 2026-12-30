// Auto-grid policy deliberately stricter than manual candidate review.
export function autoGridHoldReason(result,state){
 const r=result??{},s=state??{};
 if(!r.instrumentalAuto&&!r.manualApply)return 'Compare candidate before changing a non-instrumental grid';
 if(s.gridPinned||s.barOneEstablished||s.userMeterSet||s.userTempoSet)return 'Your current grid is protected; use Compare Grids to change it';
 if(!s.editOK||s.recording)return 'Finish the current edit or recording first';
 if(s.tempoEdit!==r.bpmWas||s.meterEdit!==r.meterWas||s.originEdit!==r.originWas)return 'Tempo, meter or Bar 1 changed during analysis';
 if(r.gridReason)return r.gridReason;
 if(r.recalled)return 'Your saved grid is available for review';
 if(!r.completeSource)return 'The entire unchanged source was not analyzed';
 if(r.shortPulse)return 'Short pulse estimate needs confirmation';
 if(!(r.meterConfidence==='high'||r.meterConfidence==='estimated'&&r.meterCorroborated))return 'Meter confidence is insufficient for automatic grid lock';
 if(!r.downbeat||!r.gridLock?.strong)return r.gridLock?.reason||'Repeated bar accents or Bar 1 are not confirmed';
 if(!Number.isFinite(r.bpmValue)||r.bpmValue<35||r.bpmValue>320||!/^([2-9])\/(2|4|8|16)$/.test(r.meterValue??''))return 'Tempo or meter is not confirmed';
 if(r.tempoFamily?.ambiguous)return 'Half/double tempo is unresolved';
 if(r.modelCoverage&&(!r.modelCoverage.exactAgreement||r.modelCoverage.read!==r.modelCoverage.windows))return 'Tempo or meter differs across the file';
 if(!r.suggestionMeasured||!Number.isFinite(r.origin)||!Number.isFinite(r.suggested)||!r.fullMap||r.fullMap.length<12||!Number.isInteger(r.barBeatIndex)||Math.abs(r.fullMap[r.barBeatIndex]-r.suggested)>.001)return 'A complete verified beat map is unavailable';
 // Grid clock's independent low-band estimate cannot contradict model tempo.
 if(r.clockFit&&Math.abs(r.clockFit.bpm*(4/Number(r.meterValue.split('/')[1]))-r.bpmValue)/r.bpmValue>.035)return 'Independent beat-clock tempo conflicts with the estimate';
 if(s.running)return 'Stop playback to apply the verified grid';
 return null;
}

export function canAutoLockGrid(result,state){return autoGridHoldReason(result,state)===null;}

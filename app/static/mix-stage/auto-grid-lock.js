// Auto-grid policy deliberately stricter than manual candidate review.
export function canAutoLockGrid(result,state){
 const r=result??{},s=state??{};
 if(!r.instrumentalAuto||!s.editOK||s.recording||s.gridPinned||s.barOneEstablished||s.userMeterSet||s.userTempoSet||s.running)return false;
 if(s.tempoEdit!==r.bpmWas||s.meterEdit!==r.meterWas||s.originEdit!==r.originWas)return false;
 if(r.gridReason||r.shortPulse||!(r.meterConfidence==='high'||r.meterConfidence==='estimated'&&r.meterCorroborated)||r.recalled||!r.completeSource||!r.downbeat||!r.gridLock?.strong)return false;
 if(!Number.isFinite(r.bpmValue)||r.bpmValue<35||r.bpmValue>320||!/^([2-9])\/(2|4|8|16)$/.test(r.meterValue??''))return false;
 if(r.tempoFamily?.ambiguous)return false;
 if(r.modelCoverage&&(!r.modelCoverage.exactAgreement||r.modelCoverage.read!==r.modelCoverage.windows))return false;
 if(!r.suggestionMeasured||!Number.isFinite(r.origin)||!Number.isFinite(r.suggested)||!r.fullMap||r.fullMap.length<12||!Number.isInteger(r.barBeatIndex)||Math.abs(r.fullMap[r.barBeatIndex]-r.suggested)>.001)return false;
 // Grid clock's independent low-band estimate cannot contradict model tempo.
 if(r.clockFit&&Math.abs(r.clockFit.bpm*(4/Number(r.meterValue.split('/')[1]))-r.bpmValue)/r.bpmValue>.035)return false;
 return true;
}

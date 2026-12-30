import {renderMidiInstrument} from './midi-instruments.js?v=midi-render-recovery2';
self.onmessage=({data:{id,notes,instrument,rate}})=>{
 try{
  const samples=renderMidiInstrument(notes,instrument,rate);
  self.postMessage({id,samples},[samples.buffer]);
 }catch(error){self.postMessage({id,error:error?.message??String(error)});}
};

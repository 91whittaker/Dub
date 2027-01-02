// A pointer/touch gesture on a one-shot workspace control should not own
// subsequent DAW shortcuts. Keyboard navigation and active editors keep focus.
const CONTROL='button,select,summary,input[type=button],input[type=submit],input[type=reset],input[type=range],input[type=checkbox],input[type=radio],input[type=color],[role=button],[role=slider],[role=menuitem],[role=option],[role=switch],[role=checkbox],[role=radio],[role=tab],[role=combobox]';
const EDIT='textarea,input:not([type=button],[type=submit],[type=reset],[type=range],[type=checkbox],[type=radio],[type=color]),[contenteditable]:not([contenteditable=false]),[role=textbox],[role=searchbox],[role=spinbutton]';
const origin=e=>e.composedPath?.()[0]??e.target;
const closest=(el,sel)=>el?.closest?.(sel)??null;
function nativeOpen(el){try{return !!el?.matches?.('select:open');}catch{return false;}}
function controlAt(el){
 let c=closest(el,CONTROL);
 if(!c){const label=closest(el,'label');if(label?.control?.matches?.(CONTROL))c=label.control;}
 return c&&!c.disabled&&c.getAttribute('aria-disabled')!=='true'&&!closest(c,EDIT)?c:null;
}
const activator=e=>[' ','Spacebar','Space','UIKeyInputSpace','Enter','Return','UIKeyInputReturn'].includes(e.key)||['Space','Enter','NumpadEnter'].includes(e.code)||e.keyCode===13||e.keyCode===32;
const keyboardChoice=e=>!e.ctrlKey&&!e.metaKey&&!e.altKey&&(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown','Backspace','Escape'].includes(e.key)||e.key?.length===1||activator(e));
export function createWorkspaceFocus({focusWorkspace,inScope=()=>true,blocked=()=>false,onCommit=()=>{}}={}){
 const docs=new WeakSet();let gesture=null,modality='keyboard',epoch=0;
 function cancel(){gesture=null;epoch++;}
 function selection(doc){try{const s=doc.getSelection?.();return !!s&&!s.isCollapsed;}catch{return false;}}
 function isBlocked(doc,c){return !!doc.querySelector('dialog[open],[aria-modal="true"]:not([hidden])')||blocked(doc,c)||nativeOpen(c)||!!closest(doc.activeElement,'[role=combobox][aria-expanded=true],[aria-haspopup=menu][aria-expanded=true]');}
 function later(doc,fn,delay=0){return (doc.defaultView?.setTimeout??setTimeout)(fn,delay);}
 function transfer(g){
  if(gesture!==g||!g.committed||g.epoch!==epoch)return;
  const {doc,control}=g;
  if(nativeOpen(control)){if((g.openRetries??0)<8){g.openRetries=(g.openRetries??0)+1;later(doc,()=>transfer(g),40);}return;}
  if(!g.notified){g.notified=true;onCommit(control,doc,g.event);}
  const active=doc.activeElement;
  // Do not interrupt a native chooser, an intentional edit, a selection,
  // another active pointer, or a modal/menu opened by the action.
  if(closest(active,EDIT)||selection(doc)||isBlocked(doc,control))return;
  // Programmatic focus after a DOM rebuild can be body or an anchor to
  // a closed menu. Never take focus from an unrelated canvas/workspace.
  if(active&&active!==doc.body&&active!==doc.documentElement&&!controlAt(active)&&active!==control)return;
  cancel();focusWorkspace?.(doc);
 }
 function commit(g,e){
  if(gesture!==g||g.epoch!==epoch)return;
  g.committed=true;g.event=e;
  // Bubble runs after control handlers; a task fallback also handles controls
  // that stop propagation during pointer capture or replace themselves.
  later(g.doc,()=>transfer(g));
 }
 function install(doc){
  if(!doc||docs.has(doc))return;docs.add(doc);
  doc.addEventListener('pointerdown',e=>{
   cancel();modality='pointer';if(e.button!==0||e.isPrimary===false)return;
   const c=controlAt(origin(e));if(!c||!inScope(c,doc))return;
   gesture={doc,control:c,id:e.pointerId,epoch,committed:false};
   // Native select can close without a change (same option). Only observe
   // this where the engine actually reports an open chooser. Never close it.
   if(c.matches('select')){const g=gesture;let seen=false,ticks=0;const watch=()=>{if(gesture!==g||g.committed)return;const open=nativeOpen(c);if(open)seen=true;if(seen&&!open){commit(g,e);return;}if(++ticks<(seen?750:10))later(doc,watch,40);};later(doc,watch);}
  },true);
  (doc.defaultView??doc).addEventListener('keydown',e=>{
   if(e.key==='Tab'){cancel();modality='keyboard';return;}
   // Keyboard steps in a select opened by pointer mean deliberate keyboard
   // navigation. Don't reclaim focus on its resulting changes.
   if(gesture?.doc===doc&&gesture.control.matches('select,[role=combobox]')&&!gesture.committed&&keyboardChoice(e)){
    cancel();modality='keyboard';
   }else if(gesture?.doc===doc&&!gesture.committed&&activator(e)){cancel();modality='keyboard';}
   else if(!gesture&&controlAt(origin(e))&&keyboardChoice(e))modality='keyboard';
  },true);
  doc.addEventListener('pointercancel',e=>{const g=gesture;if(g?.doc!==doc||g.id!==e.pointerId)return;if(g.control.matches('input[type=range],[role=slider]'))commit(g,e);else if(!g.control.matches('select,input[type=color]'))cancel();},true);
  doc.addEventListener('pointerup',e=>{
   const g=gesture;if(g?.doc!==doc||g.id!==e.pointerId)return;
   if(g.control.matches('input[type=range],[role=slider]'))commit(g,e);
  },true);
  doc.addEventListener('click',e=>{
   const g=gesture;if(g?.doc!==doc||g.committed)return;
   const c=controlAt(origin(e));if(c!==g.control||!g.control.contains(origin(e)))return;
   // Select/color pickers commit via change, not the opening click.
   if(!g.control.matches('select,input[type=color],input[type=range],[role=slider]'))commit(g,e);
  },true);
  doc.addEventListener('change',e=>{
   const g=gesture;if(g?.doc!==doc||g.control!==controlAt(origin(e)))return;
   if(g.control.matches('select,input[type=color],input[type=checkbox],input[type=radio]'))commit(g,e);
  },true);
  for(const type of ['change','click','pointerup'])doc.addEventListener(type,()=>{
   const g=gesture;if(g?.doc===doc&&g.committed)transfer(g);
  });
  doc.addEventListener('focusin',e=>{
   const g=gesture;if(g?.doc!==doc)return;
   // Focus can legitimately move to a newly opened editor/modal. Invalidate
   // the pointer claim; its later change must not pull focus away.
   if(closest(origin(e),EDIT)||closest(origin(e),'dialog[open],[aria-modal=true]'))cancel();
  },true);
  doc.defaultView?.addEventListener('pagehide',()=>{if(gesture?.doc===doc)cancel();});
 }
 function keyboardOwns(e){const target=origin(e);const doc=target?.ownerDocument,c=controlAt(target);return activator(e)&&(!!c&&(modality==='keyboard'||!!doc&&isBlocked(doc,c))||!!doc&&selection(doc));}
 // A handler may remove its own button and deliberately restore focus to
 // another control (e.g. a plug-in close). Complete only the matching real
 // pointer claim after that restoration; keyboard/programmatic activation
 // has no claim and retains the handler's normal keyboard focus.
 function finishPointerCommit(e){
  const g=gesture,target=origin(e);
  if(!g||g.epoch!==epoch||g.control!==controlAt(target)||g.doc!==target?.ownerDocument)return false;
  if(!g.committed)commit(g,e);
  transfer(g);return true;
 }
 return {install,keyboardOwns,finishPointerCommit};
}

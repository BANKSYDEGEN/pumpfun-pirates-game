import {createObjectivePayment,validObjectiveReceipt} from './objectivePayment.js';
// Pending metadata is local journal context only. Recovery cannot invoke
// a new payout: it queries an existing exact server receipt, then adopts
// through the shared ACK sequence before any device-local story change.
const MARK='directObjectivePendingV1';
const actionOf=a=>a==='isl_crate'?'haul':'wave';
export function createDirectObjectiveFactory({mode,identity,captureOwner,flushLocal,snapshotGold,adoptReceipt,call,uuid,storage,storageKey,recoveryScope,captureRecoveryVoyage,notify=()=>{}}){
 const read=()=>JSON.parse(storage?.getItem(storageKey)||'{}');
 function write(x,same){if(!same())throw Error('Account identity changed');const raw=JSON.stringify(x);storage.setItem(storageKey,raw);if(storage.getItem(storageKey)!==raw)throw Error('Objective pending receipt not saved');}
 let runtimeReq=null,recoveryFlight=null;
 const acknowledge=async(r,baseline,sameOwner)=>sameOwner()&&r.syncMode==='direct'&&await adoptReceipt(r,baseline)&&sameOwner();
 function clearMarker(req,same){
  if(!storage)return;const x=read();if(x[MARK]?.body?.reqId!==req)return;delete x[MARK];write(x,same);
 }
 function clearIfPersisted(marker,same){
  const scope=recoveryScope?.(actionOf(marker.action));
  // Null is uninitialized/storage failure, not proof of journal advancement.
  if(scope?.persisted&&scope.persisted!==marker.ticket){clearMarker(marker.body.reqId,same);return true;}
  return false;
 }
 function reserve(action,body,scope,baseline,same){
  if(!storage||!recoveryScope)return {ok:true,marker:null};
  const journal=recoveryScope(actionOf(action));
  if(!journal?.eligible)return {ok:true,marker:null};
  if(!journal.current||journal.persisted!==journal.current)return {ok:false,error:'mission journal not saved'};
  const x=read(),old=x[MARK];
  if(old&&old.body?.reqId!==body.reqId){
   // No new payout from an absent receipt. A genuinely new physical
   // objective may replace a previously read-only checked, unpaid attempt.
   if(old.scope!==scope||old.noReceipt!==true)return {ok:false,error:'previous payment pending'};
  }
  const marker={scope,ticket:journal.current,action,body:{...body},baseline,noReceipt:false};
  if(old?.body?.reqId!==body.reqId){x[MARK]=marker;write(x,same);}
  return {ok:true,marker:old?.body?.reqId===body.reqId?old:marker};
 }
 const factory=({action,run,tier,wave,voyage,onPaid})=>{
  if(mode()!==true)return null;
  const scope=identity(),owned=captureOwner(),sameOwner=()=>owned()&&identity()===scope;
  if(!scope||!sameOwner())return null;
  let preflushed=false,active=null,marker=null,baseline=null;
  const payment=createObjectivePayment({action,run,tier,wave,reqId:uuid(),sameOwner,voyage,onPaid:r=>{
    if(marker)try{clearIfPersisted(marker,sameOwner);}catch{}
    onPaid?.(r);
   },call,adopt:r=>acknowledge(r,baseline,sameOwner)});
  async function start(){
   if(!sameOwner()){if(runtimeReq===payment.body.reqId)runtimeReq=null;return {state:'terminal',error:'identity_changed'};}
   if(!preflushed){
    let r;try{r=await flushLocal()}catch{}
    if(!sameOwner())return {state:'terminal',error:'identity_changed'};
    if(r?.ok!==true||r.error||r.held||r.frozen)return {state:'pending',error:'save synchronization pending'};
    baseline=snapshotGold();if(!Number.isFinite(baseline))return {state:'pending',error:'save synchronization pending'};preflushed=true;
   }
   if(!marker&&storage&&recoveryScope){
    let r;try{r=reserve(action,payment.body,scope,baseline,sameOwner);}catch{return {state:'pending',error:'objective journal not saved'};}
    if(!r.ok)return {state:'pending',error:r.error};
    marker=r.marker;if(marker)runtimeReq=payment.body.reqId;
   }
   const r=await payment.attempt();
   if(r.state!=='pending'&&runtimeReq===payment.body.reqId)runtimeReq=null;
   // A definite no-payment rejection may leave a receipt-only marker. It
   // cannot create money on reload and does not erase prior server proof.
   return r;
  }
  return {sameOwner,body:payment.body,get hasReceipt(){return payment.hasReceipt},attempt(){if(!active)active=start().finally(()=>{active=null});return active;}};
 };
 async function recover(){
  if(mode()!==true||runtimeReq||!storage||!recoveryScope)return;
  const scope=identity(),owned=captureOwner(),same=()=>owned()&&identity()===scope;
  if(!scope||!same())return;
  let marker;try{marker=read()[MARK];}catch{return;}
  if(!marker||marker.scope!==scope||!marker.ticket||!['isl_crate','isl_horde'].includes(marker.action))return;
  const body=marker.body;
  if(body?.paymentVersion!=="direct-v1"||typeof body.reqId!=='string'||typeof body.run!=='string')return;
  let r;try{r=await call(marker.action,{...body,recoverOnly:true});}catch{return;}
  if(!same())return;
  if(!validObjectiveReceipt(marker.action,body,r)||r.retry!==true||r.syncMode!=='direct'){
   if(r?.error==='no confirmed payment'&&!marker.noReceipt){
    try{const x=read();if(x[MARK]?.body?.reqId===body.reqId){x[MARK]={...marker,noReceipt:true};write(x,same);notify('No confirmed payment yet. Retry the actual objective if needed.');}}catch{}
   }
   return;
  }
  if(!await acknowledge(r,marker.baseline,same)||!same())return;
  const current=recoveryScope(actionOf(marker.action));
  if(current?.eligible&&current.current===marker.ticket&&current.persisted===marker.ticket){
    const event=captureRecoveryVoyage?.();event?.(actionOf(marker.action));
  }
  try{if(clearIfPersisted(marker,same))notify('Previous objective payment recovered.');}catch{}
 }
 factory.pending=()=>{if(mode()!==true)return false;try{return !!runtimeReq||!!(read()[MARK]&&read()[MARK].scope===identity());}catch{return true;}};
 factory.recover=()=>{if(!recoveryFlight)recoveryFlight=recover().finally(()=>{recoveryFlight=null;});return recoveryFlight;};
 return factory;
}

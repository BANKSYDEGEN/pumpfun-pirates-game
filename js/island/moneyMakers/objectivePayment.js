export function validObjectiveReceipt(action,body,r){
 const {reqId,run,tier,wave}=body,crate=action==='isl_crate',kind=crate?'crate':'horde';
 const nominal=crate?(tier==='standard'?100:tier==='cutthroat'?220:0):[60,90,120,160,520][wave-1];
 return nominal>0&&r?.ok===true&&!r.practice&&r.protocol==='island_objective_direct_v1'&&r.reqId===reqId&&r.kind===kind&&r.run===run
   &&r.tier===(crate?tier:null)&&r.wave===(crate?null:wave)&&r.delta===nominal&&Number.isInteger(r.credited)&&r.credited>=0&&r.credited<=nominal
   &&Number.isInteger(r.gold)&&r.gold>=0&&r.gold<=1e7&&Number.isInteger(r.rev)&&r.rev>=0&&typeof r.owner==='boolean'&&typeof r.retry==='boolean'&&r.syncMode==='direct';
}
// One live, already-physical objective operation. Caller creates this only
// after a valid fence delivery or all authored wave enemies actually fell.
// Never practice or add local money; the server chooses amounts and caps.
const retryable=r=>{
 if(!r)return true;const err=String(r.error||'');if(/identity.changed/i.test(err))return false;
 // A transport failure has no authoritative HTTP status. The request
 // may already have committed, regardless of browser-specific error text.
 return !Number.isInteger(r.status)||r.status===0||r.status>=500||/offline|network|failed to fetch|timeout|busy|slow down|payment paused|payment unavailable|payment receipt unavailable/i.test(err);
};
const paymentError=r=>r?.error||'offline';
export function createObjectivePayment({action,run,tier,wave,reqId,sameOwner,voyage,call,adopt,onPaid}){
 const crate=action==='isl_crate',kind=crate?'crate':'horde',nominal=crate?(tier==='standard'?100:tier==='cutthroat'?220:0):[60,90,120,160,520][wave-1];
 const body=Object.freeze({paymentVersion:"direct-v1",reqId,run,...(crate?{tier}:{wave})});
 let active=null,result=null,attempts=0,receipt=null,notified=false;
 const changed=()=>({state:'terminal',error:'identity_changed'});
 const validate=r=>validObjectiveReceipt(action,body,r);
 async function runAttempt(){
  if(!sameOwner())return result=changed();
  if(result)return result;
  if(!['isl_crate','isl_horde'].includes(action)||!nominal||typeof reqId!=='string'||!/^[A-Za-z0-9_:-]{8,64}$/.test(reqId)||typeof run!=='string'||!/^[A-Za-z0-9_-]{8,40}$/.test(run))return result={state:'terminal',error:'bad request'};
  if(!receipt){
   // The same actual operation, including tier/wave and request ID, is
   // retained across manual/automatic retries. Never substitute a new run.
   attempts++;
   let r;try{r=await call(action,body)}catch{}
   if(!sameOwner())return result=changed();
   if(!validate(r)){
    if(r?.ok===true)return {state:'pending',error:'payment receipt unavailable'};
    return retryable(r)?{state:'pending',error:paymentError(r)}:(result={state:'terminal',error:paymentError(r)});
   }
   // A replay is progress-bearing only after this runtime operation tried
   // the exact same request. A first response replay is historical.
   if(r.retry&&attempts===1)return result={state:'terminal',error:'historical receipt'};
   receipt=r;
  }
  // Adoption is explicitly separated from the receipt: callers must not
  // rebase a stale local save or mirror account gold twice. When a shared
  // account synchronization interlock is needed, keep the receipt pending
  // until that integration confirms adoption.
  let adopted=false;try{adopted=await adopt(receipt)}catch{}
  if(!sameOwner())return result=changed();
  if(!adopted)return {state:'pending',error:'payment synchronization pending'};
  result={state:'paid',receipt};
  if(!notified){notified=true;try{voyage?.(crate?'haul':'wave');}catch{}try{onPaid?.(receipt);}catch{}}
  return result;
 }
 function attempt(){
  if(!active)active=runAttempt().finally(()=>{active=null;});
  return active;
 }
 return {attempt,body,sameOwner,get settled(){return result!==null;},get attempts(){return attempts;},get hasReceipt(){return receipt!==null;}};
}

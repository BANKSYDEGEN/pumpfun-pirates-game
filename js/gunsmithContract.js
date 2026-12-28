// v2 gunsmith order contract. Keep one durable intent per local identity and retry the exact request.
// Storage failure is fail-closed: never issue an untracked economic mutation.
export const GUNSMITH_MODES = new Set(['off','active','paused']);
export const GUNSMITH_TIER_PARTS=[1,3,6];
export const GUNSMITH_ATTACHMENT_PARTS={ 'val:acc_stock':2,'val:acc_bayonet':3,'val:acc_horn':4,'val:acc_scope':5 };
export const gunsmithLevelParts=lv=>Number.isInteger(lv)&&lv>=1&&lv<20?({5:3,10:6,15:12}[lv]||1):null;
export const gunsmithView=r=>r?.ok===true&&r.contract===2&&GUNSMITH_MODES.has(r.mode)&&Number.isSafeInteger(r.parts)&&r.parts>=0&&typeof r.owner==='boolean'&&typeof r.scope==='string'&&/^[0-9a-f]{64}$/.test(r.scope)
 ? {mode:r.mode,parts:r.parts,owner:r.owner,scope:r.scope}: {mode:'unavailable',parts:0,owner:false};
const sameIntent=(a,b)=>a.scope===b.scope&&a.op===b.op&&a.item===b.item&&(a.gid||null)===(b.gid||null);
const terminal=(r,o)=>r?.ok===false&&r.contract===2&&r.status===409&&r.terminal===true&&r.scope===o.scope&&r.req===o.req&&r.op===o.op&&r.from===o.item&&String(r.gid||'').toLowerCase()===String(o.gid||'').toLowerCase();
const req=()=>Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
export async function gunsmithIntent({storage,key,intent,send,current,makeReq=req}){
 const {op,item,gid,scope}=intent;
 if(!key||!current()||typeof scope!=='string'||!/^[0-9a-f]{64}$/.test(scope)||!['level','buy'].includes(op)||typeof item!=='string'||(op==='level'&&!gid)||(op==='buy'&&gid))return {ok:false,error:'gunsmith unavailable'};
 let prior,order;
 try{
  const raw=storage.getItem(key);prior=raw?JSON.parse(raw):null;
  if(prior&&(!/^[a-f0-9]{32}$/.test(prior.req)||!sameIntent(prior,intent)))return {ok:false,error:'previous gunsmith order pending; reopen the same item'};
  order=prior||{op,item,gid:gid||null,scope,req:makeReq()};
  storage.setItem(key,JSON.stringify(order));
  if(storage.getItem(key)!==JSON.stringify(order))return {ok:false,error:'could not save order'};
 }catch{return {ok:false,error:'could not save order'};}
 if(!current())return {ok:false,error:'identity_changed'};
 let r;
 try{r=await send({...order,contract:2});}catch{return {ok:false,error:'order not confirmed; retry same item'};}
 if(!current())return {ok:false,error:'identity_changed'};
 const success=r?.ok===true&&r.contract===2&&r.scope===scope&&r.req===order.req&&r.op===op&&r.price===0&&Number.isSafeInteger(r.parts)&&r.parts>=0&&
  (op==='buy'?r.item===item:r.from===item&&String(r.gid).toLowerCase()===String(gid).toLowerCase());
 // Failed transport, malformed receipt, paused identity or retryable lock failure keep the intent.
 // A definitive rejection is returned only by a matching v2 handler, never by an old endpoint.
 if(success||(terminal(r,order))){
  try{if(storage.getItem(key)===JSON.stringify(order))storage.removeItem(key);}catch{}
 }
 return success?r:r?.ok===false?r:{ok:false,error:'order not confirmed; retry same item'};
}

export async function recoverGunsmithIntent({storage,key,scope,read,current}){
 if(!key||!scope||!current())return false;
 try{
  const raw=storage.getItem(key);if(!raw)return false;
  const prior=JSON.parse(raw);
  if(prior.scope!==scope||!/^([a-f0-9]{32})$/.test(prior.req))return false;
  const r=await read({...prior,contract:2});
  if(current()&&terminal(r,prior)){if(storage.getItem(key)===raw)storage.removeItem(key);return true;}
  if(!current()||r?.ok!==true||r.contract!==2||r.scope!==scope||r.replay!==true||r.req!==prior.req||r.op!==prior.op||r.price!==0||
    (prior.op==='level'?(r.from!==prior.item||String(r.gid).toLowerCase()!==String(prior.gid).toLowerCase()):r.item!==prior.item))return false;
  if(storage.getItem(key)===raw)storage.removeItem(key);
  return true;
 }catch{return false;}
}


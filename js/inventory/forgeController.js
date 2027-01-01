import {FORGE_RECIPES,forgeRecipe,forgeBatch,readForgeState,validForgeReceipt} from './forgeRecipes.js';
const PREFIX='pfp_forge_pending_v1:';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const SCOPE=/^[0-9a-f]{64}$/;
const terminal=new Set(['bad_recipe','not_enough_material','inventory_full','already_owned','request_conflict','identity','bad_request']);
export function createForgeController({scope,reach,load,order,update=()=>{},store=globalThis.localStorage,uuid=()=>crypto.randomUUID()}){
 let state=null,ownerScope=null,busy=false;
 const current=async()=>{const s=await scope();return SCOPE.test(s||'')?s:null;};
 const key=(s,id)=>PREFIX+s+':'+id;
 function readPending(s){
  if(!s)return null;
  try{let best=null;for(let i=0;i<store.length;i++){
   const k=store.key(i);if(typeof k!=='string'||!k.startsWith(PREFIX+s+':'))continue;
   const id=k.slice((PREFIX+s+':').length);if(!UUID.test(id))continue;
   const p=JSON.parse(store.getItem(k));if(!p||p.requestId!==id||!forgeBatch(forgeRecipe(p.recipe),p.batches)||!Number.isFinite(p.t))continue;
   if(!best||p.t<best.t||(p.t===best.t&&p.requestId<best.requestId))best=p;
  }return best;}catch{return null;}
 }
 function view(){const pending=readPending(ownerScope);
  return {state,recipes:state?FORGE_RECIPES.filter(r=>state.recipeIds.includes(r.id)):[],pending,busy,reach:reach()===true};
 }
 async function refresh(){
  const s=await current();if(!s){ownerScope=null;state=null;return false;}
  if(ownerScope!==s){ownerScope=s;state=null;}
  let r;try{r=await load();}catch{r=null;}
  if(s!==await current()){ownerScope=null;state=null;return false;}
  state=readForgeState(r);return !!state;
 }
 async function submit(p,s){
  if(!reach())return {status:'move_to_forge'};
  if(s!==await current())return {status:'identity_changed'};
  let r;try{r=await order({requestId:p.requestId,recipe:p.recipe,batches:p.batches});}catch{r=null;}
  if(s!==await current())return {status:'identity_changed'};
  if(validForgeReceipt(r,p)){
   try{store.removeItem(key(s,p.requestId));}catch{}
   // Ownership and bag display refresh only after the authoritative receipt.
   await refresh();if(s===await current())try{await update(r);}catch{}
   return {status:'finished',receipt:r};
  }
  if(r?.terminal===true&&r.requestId===p.requestId&&terminal.has(r.why)){
   try{store.removeItem(key(s,p.requestId));}catch{}
   await refresh();return {status:r.why};
  }
  return {status:'receipt_unknown'};
 }
 async function craft(id,batches){
  if(busy)return {status:'busy'};if(!reach())return {status:'move_to_forge'};
  busy=true;try{
   const s=await current();if(!s||s!==ownerScope||!state)return {status:'identity_changed'};
   if(readPending(s))return {status:'recover_pending'};
   const c=forgeRecipe(id);if(!forgeBatch(c,batches)||!state.recipeIds.includes(id))return {status:'bad_recipe'};
   if(c.kind==='gear'&&(state.owner||state.gear[c.output]))return {status:'already_owned'};
   if(state.stock[c.input]<batches*c.cost)return {status:'not_enough_material'};
   const p={requestId:uuid(),recipe:id,batches,t:Date.now()};if(!UUID.test(p.requestId))return {status:'storage_unavailable'};
   // Never issue an order that cannot be recovered after a network timeout.
   try{const k=key(s,p.requestId),json=JSON.stringify(p);store.setItem(k,json);if(store.getItem(k)!==json)return {status:'storage_unavailable'};}catch{return {status:'storage_unavailable'};}
   return await submit(p,s);
  }finally{busy=false;}
 }
 async function recover(){
  if(busy)return {status:'busy'};if(!reach())return {status:'move_to_forge'};
  busy=true;try{const s=await current();if(!s||s!==ownerScope)return {status:'identity_changed'};
   const p=readPending(s);return p?await submit(p,s):{status:'no_pending'};
  }finally{busy=false;}
 }
 return {view,refresh,craft,recover,invalidate(){ownerScope=null;state=null;}};
}

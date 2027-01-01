// This narrowly scoped Edge handler reaches the generic retail RPCs and one read-only receipt.
// No admin, currency-credit, arbitrary item grant or player-save operation.
const tokenOk=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{24,128}$/.test(s);
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
export async function retailAction({db,sha256,json},body){
 if(!body||typeof body!=='object'||Array.isArray(body))return json(400,{ok:false,error:'invalid request'});
 const token=body.token,dk=body.dk,acct=body.acct;
 let raw,proof=null;
 if(token!==undefined){
  if(!tokenOk(token)||dk!==undefined||acct!==undefined)return json(401,{ok:false,error:'identity'});
  proof=await sha256(token);
  const {data,error}=await db.from('pvp_sessions').select('wallet,expires_at').eq('token_hash',proof).maybeSingle();
  if(error||!data||Date.parse(data.expires_at)<=Date.now()||!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(data.wallet))return json(401,{ok:false,error:'identity'});
  raw='wallet:'+data.wallet;
 }else{
  if(typeof dk!=='string'||!/^[A-Za-z0-9_-]{24,64}$/.test(dk)||acct!==undefined&&!tokenOk(acct))return json(401,{ok:false,error:'identity'});
  raw='dev:'+(await sha256('pfp-dev:'+dk)).slice(0,24);if(acct)proof=await sha256(acct);
 }
 const {data:pid,error}=await db.rpc('pvp_main',{p_id:raw});
 if(error||typeof pid!=='string')return json(401,{ok:false,error:'identity'});
 let name,args;
 if(body.action==='state'||body.action==='receipt'){
  if(body.action==='receipt'&&!uuid(body.requestId))return json(400,{ok:false,error:'request'});
  name='pfp_retail_state_v1';args={p_raw:raw,p_pid:pid,p_proof:proof,p_req:body.action==='receipt'?body.requestId:null};
 }else if(body.action==='chest'){
  const {kind,ref}=body;
  if(!(kind==='map'&&uuid(ref)||kind==='wreck'&&typeof ref==='string'&&/^dt_[0-9a-f]{32}$/.test(ref)||kind==='ruin'&&['jungle_ruin_chest','j_moss','j_idol','j_ledge'].includes(ref)))return json(400,{ok:false,error:'request'});
  name='pfp_retail_chest_receipt_v1';args={p_raw:raw,p_pid:pid,p_proof:proof,p_kind:kind,p_ref:ref};
 }else if(body.action==='eat'){
  if(!uuid(body.requestId)||typeof body.item!=='string'||!(/^(fish:(minnow|perch|snapper|eel|pike|carp|koi|leviathan)|isl:(shore_crab|blue_claw_crab|spiny_king_crab|golden_emperor_crab|cottage_spiced_rum|reserve_spiced_rum))$/).test(body.item))return json(400,{ok:false,error:'not food'});
  name='pfp_food_eat_v1';args={p_raw:raw,p_pid:pid,p_proof:proof,p_req:body.requestId,p_item:body.item};
 }else if(body.action==='treasure_accessory'){
  const slot=body.slot,item=body.item;
  const write=slot!==undefined||item!==undefined||body.scope!==undefined;
  if(write&&(!(slot==='ring'&&['none','treasure_silver_ring','treasure_gem_ring'].includes(item)||slot==='necklace'&&['none','treasure_jewel_chain','treasure_idol_pendant'].includes(item))||body.scope!==pid))return json(409,{ok:false,error:'invalid or changed pirate'});
  name='pvp_treasure_accessory';args={p_raw:raw,p_expected:pid,p_slot:write?slot:null,p_item:write?item:null,p_login_hash:proof};
 }else if(body.action==='forge_state'||body.action==='forge_state_v2'){
  name=body.action==='forge_state_v2'?'pfp_forge_state_v2':'pfp_forge_state_v1';args={p_raw:raw,p_pid:pid,p_proof:proof};
 }else if(body.action==='forge_craft'){
  if(!uuid(body.requestId)||typeof body.recipe!=='string'||!/^[a-z_]{3,32}$/.test(body.recipe)||!int(body.batches,1,99))return json(400,{ok:false,error:'request'});
  name='pfp_forge_craft_v1';args={p_raw:raw,p_pid:pid,p_proof:proof,p_req:body.requestId,p_recipe:body.recipe,p_batches:body.batches};
 }else if(body.action==='order'){
  if(!uuid(body.requestId)||!int(body.gold,0,10000000)||!int(body.rev,0,2147483647))return json(400,{ok:false,error:'request'});
  const o=body.op;let op;
  if(o?.op==='buy'&&typeof o.shop==='string'&&/^[a-z_]{2,48}$/.test(o.shop)&&typeof o.item==='string'&&/^val:ship_[a-z_]{2,15}$/.test(o.item)&&int(o.qty,1,9999)&&int(o.unitPrice,1,100000))
   op={op:'buy',shop:o.shop,item:o.item,qty:o.qty,unitPrice:o.unitPrice};
  else if(o?.op==='skin'&&['golden','diamond','opal','leviathan','celestial','sunking','poseidon'].includes(o.skin)&&int(o.price,1,1000000))op={op:'skin',skin:o.skin,price:o.price};
  else if(o?.op==='install'&&typeof o.track==='string'&&/^[a-z]{2,16}$/.test(o.track)&&int(o.level,0,7))
   op={op:'install',track:o.track,level:o.level};
  else return json(400,{ok:false,error:'operation'});
  name='pfp_retail_order_v1';args={p_raw:raw,p_pid:pid,p_proof:proof,p_req:body.requestId,p_op:op,p_gold:body.gold,p_rev:body.rev};
 }else return json(400,{ok:false,error:'unknown action'});
 const r=await db.rpc(name,args);
 if(r.error)return json(503,{ok:false,error:'retail unavailable'});
 const d=r.data;
 if(d?.ok!==true)return json(409,{ok:false,why:d?.why||'refused',error:d?.why||'refused',requestId:body.requestId||null,terminal:true});
 return json(200,d);
}

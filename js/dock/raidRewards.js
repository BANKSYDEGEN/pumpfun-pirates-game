// Server inbox and immutable receipts only. No local reward or inferred eligibility.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const key='pfp_thorn_reward_pending_v1';
const validRow=r=>UUID.test(r?.raid)&&UUID.test(r?.actor)&&r.booty===500&&r.xp===250&&typeof r.paid==='boolean'&&Number.isSafeInteger(r.endedAt);
export const validRaidReward=(r,row)=>r?.ok===true&&r.protocol==='thorn_raid_reward_v1'&&r.raid===row.raid&&r.actor===row.actor&&r.req==='raid1:'+row.raid.replaceAll('-','')+':'+row.actor.replaceAll('-','')&&r.booty===500&&r.xp===250&&typeof r.retry==='boolean'&&r.syncMode==='direct'&&typeof r.owner==='boolean'&&Number.isInteger(r.gold)&&r.gold>=0&&r.gold<=1e7&&Number.isInteger(r.rev)&&r.rev>=0&&['lifetime_xp','cycle_xp','revision','prestige'].every(k=>Number.isSafeInteger(r.xpState?.[k])&&r.xpState[k]>=0);
export function createRaidRewards({call,scope,identity,enabled,eligible,flush,gold,adopt,refreshXP,storage,notify,clock=()=>Date.now(),paint=()=>{}}){
 let rows=[],busy=false,direct=false,msg='',last=0,generation=0,ownerScope=null,proof=null,verified=false;
 const state=()=>{let recoveryPending=false;try{recoveryPending=!!(ownerScope&&marker());}catch{}return {rows:rows.slice(),busy,direct,msg,verified,recoveryPending,supported:enabled()===true};};
 const emit=()=>paint(state());
 const current=()=>proof?.()&&ownerScope;
 function clear(){generation++;rows=[];busy=false;direct=false;msg='';last=0;verified=false;proof=null;ownerScope=null;emit();}
 async function bind(){
  if(current())return true;
  const g=generation,own=identity(),s=await scope();
  if(g!==generation||!own()||!s)return false;proof=own;ownerScope=s;return true;
 }
 function journals(){
  const x=JSON.parse(storage.getItem(key)||'{}');
  if(!x||typeof x!=='object'||Array.isArray(x))throw Error('receipt journal unavailable');
  return x.scope?{[x.scope]:x}:x;
 }
 const marker=()=>journals()[ownerScope]||null;
 function write(x){if(!Object.keys(x).length){storage.removeItem(key);return;}const raw=JSON.stringify(x);storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw Error('receipt journal unavailable');}
 function store(m){const x=journals();x[m.scope]=m;write(x);}
 function remove(m){const x=journals(),r=x[m.scope];if(r?.raid===m.raid&&r?.actor===m.actor){delete x[m.scope];write(x);}}

 async function inbox(force=false){
  if(enabled()!==true||busy||!force&&clock()-last<30000)return false;
  busy=true;const g=generation;last=clock();emit();
  try{
   if(!await bind()||g!==generation)return false;
   const r=await call('raid_reward_inbox_v1',{});
   if(g!==generation||!current()||r?.ok!==true||typeof r.rewardV1!=='boolean'||typeof r.direct!=='boolean'||!Array.isArray(r.rewards)||r.rewards.length>20||r.rewards.some(x=>!validRow(x)))return false;
   verified=true;direct=r.direct;rows=r.rewards;
   if(!r.rewardV1)msg='Reward service paused; confirmed receipts remain recoverable.';
   last=clock();return true;
  }catch{return false;}finally{if(g===generation){busy=false;emit();}}
 }
 async function claim(row){
  if(busy||!validRow(row)||!rows.some(x=>x.raid===row.raid&&x.actor===row.actor)||eligible()!==true||!direct)return false;
  busy=true;const g=generation;emit();
  const alive=()=>g===generation&&!!current();
  try{
   if(!await bind()||!alive())return false;
   let m=marker(),same=m?.scope===ownerScope&&m.raid===row.raid&&m.actor===row.actor;
   if(m?.scope===ownerScope&&!same){msg='Recover the previous payment first.';return false;}
   if(!same){
    const r=await flush();if(!alive()||r?.ok!==true||r.held||r.error||r.frozen){msg='Save sync pending; retry.';return false;}
    const baseline=gold();if(!Number.isFinite(baseline)){msg='Save sync pending; retry.';return false;}
    m={scope:ownerScope,raid:row.raid,actor:row.actor,baseline};store(m);
   }
   const r=await call('raid_reward_v1',{raid:row.raid,actor:row.actor,recover:row.paid===true||!!same});
   if(!alive())return false;
   if(!validRaidReward(r,row)){
    // A confirmed pending/unpaid refusal cannot consume the award. Retain
    // the journal only for ambiguous transport; wallet-cap is explicit.
    if(r?.status===409&&r?.why==='no confirmed payment'){remove(m);msg='No payment yet · claim to collect.';}else if(r?.pending===true){const why=String(r.why||r.error||'');if(/wallet full|payment paused/i.test(why))remove(m);msg=/wallet full/i.test(why)?'Booty wallet full · reward held safely. Spend Booty, then claim.':/payment paused/i.test(why)?'Reward held safely · retry when available.':'Payment not confirmed · check receipt again.';}
    else msg='Payment not confirmed · check receipt again.';
    return false;
   }
   if(!await adopt(r,m.baseline)||!alive()){msg='Reward recorded · wallet synchronization pending.';return false;}
   remove(m);refreshXP();rows=rows.map(x=>x.raid===row.raid&&x.actor===row.actor?{...x,paid:true}:x);msg='Reward paid: 500 Booty + 250 XP.';notify(msg);return true;
  }catch{if(alive())msg='Payment not confirmed · check receipt again.';return false;}finally{if(g===generation){busy=false;emit();}}
 }
 function tick(){if(!enabled()){if(rows.length||verified||proof)clear();return;}if(proof&&!current()){clear();return;}if(!busy&&clock()-last>=30000)void inbox();}
 return {state,tick,inbox,claim,clear};
}

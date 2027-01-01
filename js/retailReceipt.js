import {milestoneSkin} from './milestoneSkins.js';
import {SHIP_SUPPLY_ITEMS} from './shipSupplyItems.js';
// One durable, exact receipt per local profile. No account migration.
// Pure validation before local adoption; never apply a delta on retry.
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const eqLevels=(a,b)=>a&&b&&[...new Set([...Object.keys(a),...Object.keys(b)])].every(k=>(a[k]??0)===(b[k]??0));
export const sameRetailBaseline=(a,b)=>a&&b&&a.gold===b.gold&&a.rev===b.rev&&a.prestige===b.prestige&&eqLevels(a.levels,b.levels);
export function planRetailReceipt(pending,result,current){
 if(!pending||!result?.ok||result.requestId!==pending.requestId||result.op!==pending.op.op||
    !sameRetailBaseline(current,pending.before)||!int(result.gold,0,10000000)||typeof result.owner!=='boolean')return null;
 const o=pending.op,b=pending.before;
 if(!result.owner&&result.rev!==b.rev+1)return null;
 if(o.op==='buy'){
  if(result.item!==o.item||result.qty!==o.qty||result.price!==o.qty*o.unitPrice||result.gold!==b.gold-result.price||!eqLevels(result.levels,b.levels))return null;
 }else if(o.op==='skin'){
  const m=milestoneSkin(o.skin);
  if(!m||o.price!==m.price||result.skin!==o.skin||result.owner||result.price!==m.price||result.gold!==b.gold-m.price||!eqLevels(result.levels,b.levels)||result.currentGold!==result.gold||result.currentRev!==result.rev||!eqLevels(result.currentLevels,result.levels))return null;
  return {...current,gold:result.gold,rev:result.rev,levels:{...current.levels},skins:{...current.skins,owned:[...new Set([...(current.skins?.owned||[]),o.skin])]}};
 }else if(o.op==='install'){
  if(result.track!==o.track||result.level!==o.level+1||result.price!==0||result.gold!==b.gold||
     !eqLevels(result.levels,{...b.levels,[o.track]:o.level+1}))return null;
 }else return null;
 return {...current,gold:result.gold,rev:result.owner?current.rev:result.rev,levels:{...current.levels,...result.levels}};
}

// Exact supplemental chest receipt, not a grant request. Unknown and duplicate
// items or quantities are rejected as a unit, leaving the original loot intact.
export const validChestRef=(kind,ref)=>typeof ref==='string'&&(
 kind==='map'?/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(ref):
 kind==='wreck'?/^dt_[0-9a-f]{32}$/.test(ref):
 kind==='ruin'&&['jungle_ruin_chest','j_moss','j_idol','j_ledge'].includes(ref));
export function chestSupplement(kind,ref,r){
 if(!validChestRef(kind,ref)||r?.ok!==true||r.kind!==kind||r.ref!==ref||!Array.isArray(r.items)||r.items.length>2)return [];
 const keys=new Set();
 for(const x of r.items){
  if(!x||keys.has(x.item)||!int(x.qty,1,6)||!(Object.hasOwn(SHIP_SUPPLY_ITEMS,x.item)||x.item==='val:musket_parts'&&kind!=='map'&&x.qty===1))return [];
  keys.add(x.item);
 }
 return r.items.map(({item,qty})=>({item,qty}));
}
export function appendChestSupplement(r,items){
 return items.length?{...r,items:[...(Array.isArray(r.items)?r.items:[]),...items.filter(x=>!r.items?.some?.(y=>y.item===x.item))]}:r;
}

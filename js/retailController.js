// UI per location; transaction authority is the same retail order adapter.
import {RETAIL_SHOPS,shopStock,retailCheckout} from './retailRegistry.js';
import {supplyBundle} from './shipPartsCatalog.js';
import {pvpBootyUpgradeCost} from './config.js';
export function createRetailController({position,load,order,pending}){
 let state=null;
 const near=category=>{const p=position(),r=RETAIL_SHOPS['ship_parts_'+category]?.location;return !!r&&p?.onFoot===true&&p.inShipStore===true&&Math.hypot(p.x-r.x,p.z-r.z)<=r.r&&Math.abs(p.y-p.floorY)<=r.yReach;};
 const ready=()=>state?.ok===true&&state.enabled===true;
 const refresh=async()=>{try{state=await load()}catch{state=null;}return ready()};
 const rows=category=>shopStock('ship_parts_'+category);
 const serverMatches=(category,it)=>state?.items?.some(i=>i.item===it.id&&i.price===it.price)&&state?.shops?.some(s=>s.id==='ship_parts_'+category&&s.items.includes(it.id));
 const parts=()=>ready()?{retail:true,enabled:true,paidBerthEnabled:true,directBundleEnabled:true,stock:Object.fromEntries(state.items.map(i=>[i.sku,state.stock?.[i.item]??0]))}:null;
 const buy=async(category,sku,qty)=>{
  const it=rows(category).find(i=>i.key===sku);
  if(!near(category)||!ready()||!it||!serverMatches(category,it)||pending())return {status:'move_to_rack'};
  const a=await retailCheckout({shop:'ship_parts_'+category,id:it.id,qty,price:it.price,confirm:true},{inventory:q=>order({op:'buy',shop:q.shop,item:q.id,qty:q.qty,unitPrice:q.unitPrice})});
  await refresh();
  const status=a?.ok===true?'finished':pending()?'receipt_unknown':
   a?.terminal===true&&a.why==='not_enough_gold'?'not_enough_gold':
   a?.error==='save not confirmed'?'save_not_acknowledged':'unavailable';
  return {status};
 };
 const recover=async()=>{const op=pending();if(!op)return {status:'nothing_pending'};const r=await order(op);await refresh();return {status:r?.ok===true?'finished':'receipt_unknown'};};
 const install=async(track,level)=>{if(!ready()||position()?.atOwnBerth!==true||pending())return false;const r=await order({op:'install',track,level});await refresh();return r?.ok===true;};
 return {refresh,parts,view(category){
  const open=near(category),enabled=open&&ready()&&!pending(),products=rows(category).filter(i=>!ready()||serverMatches(category,i)).map(i=>{
   const owned=ready()?state.stock?.[i.id]??0:null,level=state?.levels?.[i.track]??0;
   const row=supplyBundle(i.track,level+1,pvpBootyUpgradeCost(level))?.find(x=>x.sku===i.key);
   return {...i,sku:i.key,owned,nextQty:owned!==null&&row&&row.qty>owned?row.qty-owned:null};
  });
  return {open,enabled,recoverable:open&&!!pending(),products,balance:ready()&&Number.isSafeInteger(state.gold)&&state.gold>=0?state.gold:null};
 },buy,recover,install};
}

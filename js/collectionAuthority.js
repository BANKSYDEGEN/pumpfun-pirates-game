// Internal normalized view of Grok shop catalog v2; not a network action. Only advertised, exact whitelisted new keys
// get shop rows. Client receives price/owned/equipped; never assigns ownership.
import {NEW_COLLECTION} from './newCollectionCatalog.js';
export const COLLECTION_ROWS = Object.freeze(NEW_COLLECTION.map(x=>Object.freeze({...x,slot:x.slot==='scuba'?'scuba':x.slot,id:x.key,canonical:'gear:'+x.slot+':'+x.key,crewSlot:x.slot==='outfit'?'crewoutfit':x.slot==='hat'?'crewhat':x.slot==='trim'?'crewtrim':null})));
export const ROD_ROW=Object.freeze({slot:'rod',id:'fishing_pole',key:'fishing_pole',label:'Fishing Pole',canonical:'gear:rod:fishing_pole',crewSlot:null});
const ALL_ROWS=[...COLLECTION_ROWS,ROD_ROW];
export const COLLECTION_SLOTS=['outfit','hat','trim','scuba','crewoutfit','crewhat','crewtrim','rod'];
const rowsByKey=new Map(ALL_ROWS.map(x=>[x.canonical,x])),rowsById=new Map(ALL_ROWS.map(x=>[x.id,x]));
export const collectionItem=id=>rowsById.get(id)||null;
export const isCollectionSlot=slot=>COLLECTION_SLOTS.includes(slot);
export const defaults={outfit:'shirtless',hat:'none',trim:'none',scuba:'none',crewoutfit:'tank',crewhat:'bandana',crewtrim:'none',rod:'none'};
export const collectionDefault=slot=>defaults[slot];
const keyOf=(slot,id)=>slot+':'+id;
export const collectionOwned=(owned,r,owner=false)=>!!r&&(owner===true||Array.isArray(owned)&&owned.some(x=>x===r.slot+':'+r.id||x===r.canonical));
function allowedItem(slot,id){const r=collectionItem(id);return r&&(r.slot===slot||r.crewSlot===slot)?r:null}
export function parseCollection(raw){
 if(raw?.version!==1||raw.equip!==true||!Array.isArray(raw.items)||raw.items.length>64||!raw.equipped||typeof raw.equipped!=='object')return null;
 const items=[],seen=new Set();
 const portable=validPortableConfig(raw.portableFishing);
 for(const x of raw.items){
  const r=rowsByKey.get(x?.key);
  if(!r||r.slot==='rod'&&(!portable||x.price!==portable.price)||seen.has(x.key)||!Number.isSafeInteger(x.price)||x.price<0||x.price>1e7||x.crew===true&&!r.crewSlot)continue;
  seen.add(x.key);items.push({key:x.key,price:x.price,crew:x.crew===true});
 }
 const equipped={};
 for(const slot of COLLECTION_SLOTS){
  if(slot==='rod'&&!portable)continue;
  const id=raw.equipped[slot];if(typeof id!=='string'||!/^([a-z0-9_]{2,24})$/.test(id))return null;
  const known=collectionItem(id);
  if(known&&!allowedItem(slot,id))return null;
  if(['trim','scuba','crewtrim','rod'].includes(slot)&&id!=='none'&&!known)return null;
  if(known&&!items.some(i=>i.key===known.canonical&&(!slot.startsWith('crew')||i.crew)))return null;
  equipped[slot]=id;
 }
 return {version:1,equip:true,items,equipped,...(portable?{portableFishing:portable}:{})};
}

// Exact production capability returned by shop_state/dev_sync/acct_sync.
export function collectionFromCatalog(catalog,gear,owned,owner=false){
 if(catalog?.version!==2||catalog.tag!=='privateers-scuba-v1'||!catalog.items||typeof catalog.items!=='object'||!catalog.collections||!catalog.slots)return null;
 const items=[];
 const portable=catalog.collections.fishing_pole===true&&validPortableConfig(catalog.portableFishing);
 for(const r of ALL_ROWS){
   const enabled=r.slot==='rod'?!!portable:r.slot==='scuba'?catalog.collections.scuba===true:catalog.collections.privateers===true;
   const entry=catalog.items[r.canonical];
   if(!enabled||!entry||!Number.isSafeInteger(entry.price)||entry.price<0||entry.price>1e7)continue;
   if(['trim','scuba','rod'].includes(r.slot)&&!catalog.slots[r.slot]?.includes(r.id))continue;
   items.push({key:r.canonical,price:entry.price,crew:!!r.crewSlot&&(r.crewSlot!=='crewtrim'||catalog.slots.crewtrim?.includes(r.id))});
 }
 const equipped={};
 for(const slot of COLLECTION_SLOTS){
  const id=typeof gear?.[slot]==='string'?gear[slot]:defaults[slot],r=collectionItem(id);
  equipped[slot]=r&&(!allowedItem(slot,id)||!items.some(x=>x.key===r.canonical&&(!slot.startsWith('crew')||x.crew))||!collectionOwned(owned,r,owner))?defaults[slot]:id;
 }
 return parseCollection({version:1,equip:true,items,equipped,portableFishing:portable||null});
}
export const serverCollectionGear=reply=>reply?.equipped?.gear??reply?.acct?.equipped?.gear??reply?.profile?.gear??null;

export function collectionRows(state,crew=false){
 const c=state?.source==='live'&&parseCollection(state.collection);if(!c)return [];
 const out=c.items.flatMap(x=>{const r=rowsByKey.get(x.key);if(crew&&!x.crew)return [];
  return [{...r,slot:crew?r.crewSlot:r.slot,...(crew?{crew:true,base:r.slot}:{}),price:x.price,collection:true,thumb:r.key}]});
 const slots=crew?['crewtrim']:['trim','scuba','rod'];
 for(const slot of slots)if(out.some(x=>x.slot===slot))out.unshift({slot,id:'none',base:crew?'trim':undefined,crew:crew||undefined,free:true,price:0,label:'NONE',collection:true});
 return out;
}
export function collectionEligible(state,slot,id,{buy=false}={}){
 const c=state?.source==='live'&&parseCollection(state.collection);if(!c)return false;
 const r=allowedItem(slot,id);const eq=c.equipped[slot];
 if(!r)return !buy&&isCollectionSlot(slot)&&(!collectionItem(id))&&(!!collectionItem(eq)||(['trim','scuba','crewtrim','rod'].includes(slot)&&id==='none'&&c.items.some(x=>{const rec=rowsByKey.get(x.key);return rec.slot===slot||x.crew&&rec.crewSlot===slot})));
 const entry=c.items.find(x=>x.key===r.canonical);
 if(!entry||slot.startsWith('crew')&&!entry.crew)return false;
 if(buy)return !slot.startsWith('crew')&&!collectionOwned(state.owned?.gear,r,state.collectionOwner===true);
 return collectionOwned(state.owned?.gear,r,state.collectionOwner===true);
}
// In-memory accepted snapshot only. A browser save is never proof of a new purchase.
let confirmed=null;
function currentCollectionState(){
 if(confirmed?.isCurrent&&!confirmed.isCurrent())confirmed=null;
 return confirmed;
}
export function adoptCollection(raw,owned,owner=false,isCurrent=null){
 const c=parseCollection(raw);
 confirmed=c?{source:'live',collection:c,owned:{gear:Array.isArray(owned)?owned.slice():[]},owner:owner===true,collectionOwner:owner===true,isCurrent}:null;
 return confirmed;
}
export const confirmedCollection=()=>currentCollectionState()?.collection??null;
export const confirmedCollectionOwner=()=>currentCollectionState()?.collectionOwner===true;
export function sanitizeCollectionGear(g,slots=COLLECTION_SLOTS){
 const next={...g},active=currentCollectionState();
 for(const slot of slots){
  const id=next[slot],r=collectionItem(id);
  if(r&&(!active||active.collection.equipped[slot]!==id||!collectionEligible(active,slot,id)))next[slot]=defaults[slot];
 }
 return next;
}
export function confirmedScubaOwned(){const active=currentCollectionState();return !!active&&active.collection.items.some(x=>x.key==='gear:scuba:scuba_kit')&&collectionOwned(active.owned.gear,collectionItem('scuba_kit'),active.collectionOwner)}
export function confirmedScuba(){return confirmedCollection()?.equipped.scuba==='scuba_kit'&&confirmedScubaOwned()}
export const collectionTrimWire=(id)=>['privateer_belt','privateer_chain','privateer_sash'].indexOf(id)+1+'';
export const collectionTrimFromWire=w=>typeof w==='string'&&/^[1-3]$/.test(w)?['privateer_belt','privateer_chain','privateer_sash'][+w-1]:'none';

function validPortableConfig(v){
 const z=['ocean','shoreline','lagoon','lake','river','cove','ship_deck','canoe'],p=['shore','dock','ship_deck','canoe'];
 if(v?.version!==1||v.sku!==ROD_ROW.canonical||v.slot!=='rod'||!Number.isSafeInteger(v.price)||v.price<1||!v.requiresOwnedAndEquipped||typeof v.dockBorrowedRodUnchanged!=='boolean'||!Array.isArray(v.modes)||!v.modes.includes('pole')||!Array.isArray(v.allowedZones)||!z.every(x=>v.allowedZones.includes(x))||!Array.isArray(v.allowedPlatforms)||!p.every(x=>v.allowedPlatforms.includes(x)))return null;
 if(v.maxCastRangeM!==18||v.minCastRangeM!==1.5||v.maxPlatformSpeedMps!==.35||v.maxElevationAboveWaterM!==14||v.minElevationAboveWaterM!==-.35||v.ticketMinMs!==1200||v.ticketTtlMs!==30000)return null;
 return {...v};
}
export function confirmedRod(){return confirmedCollection()?.equipped.rod==='fishing_pole'&&confirmedRodOwned();}

export function confirmedRodOwned(){const active=currentCollectionState();return !!active?.collection.portableFishing&&active.collection.items.some(x=>x.key===ROD_ROW.canonical)&&collectionOwned(active.owned.gear,ROD_ROW,active.collectionOwner);}

// Personal admin visibility only; this cannot create an NFT entitlement.
export const canShowPersonalAura=(vendor,reply,verified=false)=>
 (vendor==='clothes'&&reply?.source==='live'&&reply.owner===true) ||
 (verified&&['clothes','wardrobe'].includes(vendor));
// Local render permission, never the signed-holder proof or an admin grant.
// A fresh same-identity server reply is required to turn on or refresh.
export function createOwnerAuraPreview({verify,capture,hasWallet,allowLinkedPreview=()=>false,now=()=>performance.now(),notify=()=>{}}){
 let current=null, until=0, refreshAt=0, generation=0, pending=false, wanted=false, color='gold';
 const available=()=>!hasWallet()||allowLinkedPreview()===true;
 const visible=()=>until>now()&&available()&&current?.()===true;
 function clear(){const changed=until>0||pending||wanted;generation++;until=refreshAt=0;current=null;pending=false;wanted=false;color='gold';if(changed)notify();}
 function unavailable(){until=0;current=null;refreshAt=now()+60000;}
 async function check(){
  const same=capture(), epoch=++generation;pending=true;notify();
  try{
   const r=await verify();
   if(epoch!==generation)return false;
   if(!same()||!available()){clear();return false;}
   if(r?.ok!==true||r.owner!==true||r.mock===true){unavailable();return false;}
   current=same;const t=now();until=t+75000;refreshAt=t+60000;return true;
  }catch{if(epoch===generation)unavailable();return false;}
  finally{if(epoch===generation){pending=false;notify();}}
 }
 async function toggle(){
  if(!available()||pending)return false;
  if(wanted||visible()){clear();return true;}
  const ok=await check();
  if(ok&&visible())wanted=true;
  return ok;
 }
 async function restore(on){
  if(!on){clear();return true;}
  if(!available())return false;
  wanted=true;
  if(visible()||pending)return true;
  return check();
 }
 function tick(){
  if(!wanted)return;
  if(!available()||(current&&!current())){clear();return;}
  if(!pending&&now()>=refreshAt)void check();
 }
 // Choosing a tint never enables the preview or grants a wallet/NFT entitlement.
 function setColor(key){if(!available()||safeColor(key)!==key)return false;color=key;return true;}
 return {available,visible,pending:()=>pending,toggle,restore,wanted:()=>wanted,tick,clear,setColor,color:()=>color};
}

const SELF_AURA_KEY='pfp-admin-my-aura-v1';
let selfAura=true;
try { selfAura=globalThis.localStorage?.getItem(SELF_AURA_KEY)!=='off'; } catch {}
export function showAdminOwnAura(owner=confirmedCollectionOwner()){return owner!==true||selfAura;}
export function setAdminOwnAura(on,owner=confirmedCollectionOwner()){
 if(owner!==true||typeof on!=='boolean')return false;
 selfAura=on;
 try{globalThis.localStorage?.setItem(SELF_AURA_KEY,on?'on':'off');}catch{}
 return true;
}


// Presets are cosmetic and local to a linked wallet. Neither storage nor the
// UI supplies any ownership proof or remote player color.
export const AURA_COLORS = Object.freeze({
 gold:Object.freeze({label:'Sun Gold',rgb:0xffbd50}),
 tide:Object.freeze({label:'Sea Glass',rgb:0x76f4d0}),
 sapphire:Object.freeze({label:'Sapphire',rgb:0x729ff9}),
 violet:Object.freeze({label:'Amethyst',rgb:0xc381ff}),
 ember:Object.freeze({label:'Ember',rgb:0xff7152}),
 pearl:Object.freeze({label:'Moon Pearl',rgb:0xf2e8d1})
});
const walletKey=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const preferenceKey=w=>'pfp-aura-wallet-v1:'+w;
const preferenceMemo=new Map();
const safeColor=c=>Object.prototype.hasOwnProperty.call(AURA_COLORS,c)?c:'gold';
export function auraPreference(wallet,{owner=false}={}) {
 if(!walletKey.test(wallet||''))return {on:showAdminOwnAura(owner),color:'gold'};
 let p=preferenceMemo.get(wallet);
 if(!p){
   try {
     const v=JSON.parse(globalThis.localStorage?.getItem(preferenceKey(wallet))||'null');
     if(typeof v?.on==='boolean')p={on:v.on,color:safeColor(v.color)};
   }catch{}
   if(p)preferenceMemo.set(wallet,p);
 }
 return p||{on:showAdminOwnAura(owner),color:'gold'};
}
export function setAuraPreference(wallet,p,{owner=false,verified=false}={}) {
 if(!owner&&!verified)return false;
 if(!walletKey.test(wallet||''))return owner&&setAdminOwnAura(p.on,true);
 const cur=auraPreference(wallet,{owner});
 const v={on:typeof p.on==='boolean'?p.on:cur.on,color:verified?safeColor(p.color??cur.color):cur.color};
 preferenceMemo.set(wallet,v);
 try{globalThis.localStorage?.setItem(preferenceKey(wallet),JSON.stringify(v));}catch{}
 return true;
}
let localAuraProof=null;
export function clearAuraProof(){
 if(!localAuraProof)return;
 localAuraProof=null;globalThis.dispatchEvent?.(new Event('pfp-aura-proof'));
}
export function rememberSignedAura(wallet,result,t=performance.now(),verifiedMs=150000){
 if(!walletKey.test(wallet||'')||typeof result?.nftChecked!=='boolean')return;
 const before=auraProof(wallet,t);
 localAuraProof={wallet,status:result.nftChecked?result.nftHolder===true?'held':'none':'unavailable',
   until:t+(result.nftChecked?Math.max(0,Math.min(150000,verifiedMs)):25000)};
 if(before!==localAuraProof.status)globalThis.dispatchEvent?.(new Event('pfp-aura-proof'));
}
export function auraProof(wallet,t=performance.now()) {
 if(!walletKey.test(wallet||''))return 'unlinked';
 return localAuraProof?.wallet===wallet&&localAuraProof.until>t?localAuraProof.status:'checking';
}

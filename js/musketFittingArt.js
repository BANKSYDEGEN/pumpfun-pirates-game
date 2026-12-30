// Local presentation preferences (scope lens also sets the game camera zoom). Never enter combat stats, inventory, or multiplayer.
import { muskLevelOf } from './inventory/catalog.js';

export const FITTING_ART = Object.freeze({
  scope: [['brass','Brass',1],['deck','Deck Glass',3],['lookout','Lookout',9],['horizon','Horizon',16]],
  stock: [['padded','Padded',1],['whaler','Whaler',4],['walnut','Black Walnut',11],['anchor','Anchor',18]],
  horn: [['powder','Powder',1],['runner','Runner',5],['watch','Night Watch',12],['tempest','Tempest',20]],
  bayonet: [['socket','Socket',1],['pike','Boarding Pike',6],['hook','Reef Hook',13],['fang','Kraken Fang',19]],
});
export const fittingSlots = Object.freeze(Object.keys(FITTING_ART));
export const fittingKey = slot => 'val:acc_'+slot;
export const fittingLabel = Object.freeze({scope:'Scope',stock:'Stock',horn:'Powder horn',bayonet:'Bayonet'});
const EMPTY=Object.freeze({});
let active=EMPTY, equipped=null;
const session=new Map();
const own=(gun,slot)=>fittingSlots.includes(slot)&&gun?.acc?.[slot]===fittingKey(slot);
export const styleLevel = gun => gun?.item?.startsWith('wpn:musket:') ? muskLevelOf(gun.item) : 0;
// Forged treasure relics have their own authored attachment geometry.
export const supportsFittingArt = gun => styleLevel(gun)>0 && !gun.item.startsWith('wpn:musket:relic_');
const keyFor=gid=>'pfp:musket:appearance:v1:'+gid;
function preference(gid){
  if(!gid)return EMPTY;
  if(session.has(gid))return session.get(gid);
  try{ return JSON.parse(localStorage.getItem(keyFor(gid))||'{}')||EMPTY; }catch{return EMPTY;}
}
export function fittingArtId(gun,slot) {
  if(!supportsFittingArt(gun)||!own(gun,slot))return null;
  const saved=preference(gun.gid)?.[slot];
  return FITTING_ART[slot].find(([id,,lv])=>id===saved&&lv<=styleLevel(gun))?.[0]||FITTING_ART[slot][0][0];
}
function collect(){
  const ids={};
  for(const slot of fittingSlots){
    const id=fittingArtId(equipped,slot);
    if(id&&FITTING_ART[slot][0][0]!==id)ids[slot]=id;
  }
  active=Object.keys(ids).length ? Object.freeze(ids) : EMPTY;
}
// Called only from an inventory receipt, never the optimistic equip path.
export function confirmFittingArt(gun,enabled=true){
  equipped=enabled&&gun?.gid&&gun.place==='equip'?{gid:gun.gid,item:gun.item,acc:{...gun.acc}}:null;
  collect();
}
export const activeFittingArt = () => active;
export function chooseFittingArt(gun,slot,id) {
  if(!gun?.gid||!own(gun,slot)||!supportsFittingArt(gun)||!FITTING_ART[slot].some(([v,,lv])=>id===v&&lv<=styleLevel(gun)))return false;
  const prefs={...preference(gun.gid),[slot]:id};
  session.set(gun.gid,prefs);
  try{localStorage.setItem(keyFor(gun.gid),JSON.stringify(prefs));}catch{}
  if(equipped?.gid===gun.gid&&equipped.item===gun.item)collect();
  return true;
}

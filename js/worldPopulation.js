// Population flags are durable world policy. Only authenticated owner writes
// alter them; Realtime invalidations never carry a setting value.
export const POPULATION = Object.freeze({
  land: Object.freeze({key:'!pop_land_pilly',label:'Land Pilly patrols'}),
  residents: Object.freeze({key:'!pop_roaming_pirates',label:'Regular pirate NPCs'}),
  ships: Object.freeze({key:'!pop_pilly_ships',label:'Pilly patrol ships'}),
});
export const POP_DENSITY=Object.freeze({
  land:Object.freeze({key:'!pop_density_land',label:'Nearby Pilly patrol density'}),
  residents:Object.freeze({key:'!pop_density_residents',label:'Harbor and roaming NPC density'}),
  marine:Object.freeze({key:'!pop_density_marine',label:'Decorative ocean fish schools'}),
});
export const DENSITY_STEPS=Object.freeze([50,75,100,125,150]);
const cleanDensity=v=>DENSITY_STEPS.includes(v)?v:100;
let value=Object.freeze({land:true,residents:true,ships:true});
let density=Object.freeze({land:100,residents:100,marine:100}),localMarine=100,sharedMarineAuthorized=false;
export const populationEnabled=id=>value[id]===true;
export const populationDensity=id=>density[id]??100;
export const localMarineDensity=()=>localMarine;
// Shared only for decorative open-ocean schools in the Harbor. Solo and older
// servers retain the existing owner-local visual preference; never affects catches.
export const marineDensityForHarbor=harbor=>harbor===true&&sharedMarineAuthorized?density.marine:localMarine;
// Stronghold status comes from the ordinary shared world read, not the bag
// panel or the separate shared raid. Cache only a confirmed Boolean briefly;
// an unavailable/older response never flips a verified Off back on.
const fortState={population:{known:false,enabled:null,version:-Infinity,until:0},gold:{known:false,enabled:null,version:-Infinity,until:0}};
function applyFortFlag(state,enabled,serverNow,now){
  if((typeof enabled!=='boolean'&&enabled!==null)||!Number.isFinite(serverNow)||!Number.isFinite(now)||serverNow<state.version)return false;
  state.known=true;state.version=serverNow;
  // Explicit null means the new projection is temporarily unavailable. It
  // must never enable old inventory fallback or extend a confirmed TTL.
  if(enabled===null)return false;
  state.enabled=enabled;state.until=now+90000;return true;
}
export function applyStrongholdStatus(enabled,serverNow,now=performance.now(),goldEnabled=undefined){
  const populationUpdated=applyFortFlag(fortState.population,enabled,serverNow,now);
  applyFortFlag(fortState.gold,goldEnabled,serverNow,now);
  return populationUpdated;
}
function fortFlagEnabled(state,now,legacy){
  // Mixed-version compatibility until the first explicit world reply; do
  // not fall back to old inventory flags once the new projection is known.
  return !state.known ? legacy===true : state.enabled===true&&now<=state.until;
}
export function strongholdPopulationEnabled(now=performance.now(),legacy=globalThis.window?.PFP_INV_FLAGS){
  return populationEnabled('land')&&fortFlagEnabled(fortState.population,now,legacy?.bell_stronghold);
}
export function strongholdTreasuryEnabled(now=performance.now(),legacy=globalThis.window?.PFP_INV_FLAGS){
  return strongholdPopulationEnabled(now,legacy)&&fortFlagEnabled(fortState.gold,now,legacy?.island_gold);
}

// Local fish appearance only: never a server flag, animal contact or reward.
export function setLocalMarineDensity(v,ownerConfirmed=false){
  if(ownerConfirmed!==true||!DENSITY_STEPS.includes(v))return false;
  localMarine=v;return true;
}
export function applyPopulationWorld(world,densityAuthorized=false,marineAuthorized=false){
  sharedMarineAuthorized=densityAuthorized===true&&marineAuthorized===true;
  value=Object.freeze(Object.fromEntries(Object.entries(POPULATION).map(([id,o])=>[id,world?.[o.key]?.enabled!==false])));
  density=Object.freeze(Object.fromEntries(Object.entries(POP_DENSITY).map(([id,o])=>[id,densityAuthorized&&(id!=='marine'||sharedMarineAuthorized)?cleanDensity(world?.[o.key]?.percent):100])));
}
// Fixed budgets: no expansion of logical patrol slots, no phone actor cap
// increase; desktop may stream at most 8 Pilly / 6 authored resident actors.
export function populationBudget(base,max,percent){return Math.max(1,Math.min(max,Math.round(base*cleanDensity(percent)/100)));}

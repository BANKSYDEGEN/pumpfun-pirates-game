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
});
export const DENSITY_STEPS=Object.freeze([50,75,100,125,150]);
const cleanDensity=v=>DENSITY_STEPS.includes(v)?v:100;
let value=Object.freeze({land:true,residents:true,ships:true});
let density=Object.freeze({land:100,residents:100}),localMarine=100;
export const populationEnabled=id=>value[id]===true;
export const populationDensity=id=>density[id]??100;
export const localMarineDensity=()=>localMarine;
// Local fish appearance only: never a server flag, animal contact or reward.
export function setLocalMarineDensity(v,ownerConfirmed=false){
  if(ownerConfirmed!==true||!DENSITY_STEPS.includes(v))return false;
  localMarine=v;return true;
}
export function applyPopulationWorld(world,densityAuthorized=false){
  value=Object.freeze(Object.fromEntries(Object.entries(POPULATION).map(([id,o])=>[id,world?.[o.key]?.enabled!==false])));
  density=Object.freeze(Object.fromEntries(Object.entries(POP_DENSITY).map(([id,o])=>[id,densityAuthorized?cleanDensity(world?.[o.key]?.percent):100])));
}
// Fixed budgets: no expansion of logical patrol slots, no phone actor cap
// increase; desktop may stream at most 8 Pilly / 6 authored resident actors.
export function populationBudget(base,max,percent){return Math.max(1,Math.min(max,Math.round(base*cleanDensity(percent)/100)));}

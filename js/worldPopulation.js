// Population flags are durable world policy. Only authenticated owner writes
// alter them; Realtime invalidations never carry a setting value.
export const POPULATION = Object.freeze({
  land: Object.freeze({key:'!pop_land_pilly',label:'Land Pilly patrols'}),
  residents: Object.freeze({key:'!pop_roaming_pirates',label:'Regular pirate NPCs'}),
  ships: Object.freeze({key:'!pop_pilly_ships',label:'Pilly patrol ships'}),
});
let value=Object.freeze({land:true,residents:true,ships:true});
export const populationEnabled=id=>value[id]===true;
export function applyPopulationWorld(world){
  value=Object.freeze(Object.fromEntries(Object.entries(POPULATION).map(([id,o])=>[id,world?.[o.key]?.enabled!==false])));
}

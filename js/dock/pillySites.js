// Layout revision 2 — fixed Foot-world centers selected on the authored island.
// Keep this ID order in pvp_patrol_op_v2. Each block of 4 retains its existing receipt identity.
export const PATROL_LAYOUT = 2;
const camps = [
  ['Windcut Bluff',185,-235],
  ['East Trail Break',245,-145],
  ['Longwatch Shelf',385,-235],
  ['West Ridge Clearing',-370,-280],
  ['Lagoon Backcountry',-80,125],
  ['Bridgeback Woods',-50,-270],
  ['Jungle Outer Rise',-125,-465],
  ['South Ridge Clearing',-260,-440],
  ['Red Rook Backcountry',130,-405],
  ['Thornwatch Approach',215,125],
];
const fort=[
  ['Pilly Island West Guard',-496,596],
  ['Pilly Island Treasury',-452,596],
  ['Pilly Island Yard Guard',-408,596],
];
const offsets=[[-8,-8],[8,-8],[8,8],[-8,8]];
const sites=(list,start=0)=>Object.freeze(list.map(([label,x,z],i)=>Object.freeze({
  label,firstId:start+i*4,home:Object.freeze([x,z]),
  // Slot 23's original (-58,-262) anchor lies inside an actual
  // Bridgeback trunk. Move that one stop 1.414m onto dry clear
  // ground. The stable receipt ID and its camp centre do not change.
  stops:Object.freeze(offsets.map(([dx,dz],slot)=>Object.freeze(start+i*4+slot===23?[-59,-261]:[x+dx,z+dz]))),
  leash:start?32:24,wake:52,sleep:66,minSpawn:19,hearing:39,stronghold:start!==0,
})));
export const PATROL_SITES=sites(camps);
export const STRONGHOLD_SITES=sites(fort,40);
export const ALL_PATROL_SITES=Object.freeze([...PATROL_SITES,...STRONGHOLD_SITES]);

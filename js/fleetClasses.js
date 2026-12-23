// Six exterior layouts, keyed by EXISTING persisted hull tier (0..6).
// IV and V share a class: upgrading IV->V keeps its purchased performance
// benefit, but does not add another distinct hull. No save migration required.
// The final class deliberately uses the original build without any overrides.
export const FLEET_CLASSES = Object.freeze([
  {name:'Sloop',rank:0,stretch:1.46,worldScale:1,gunCap:3,bigCap:1.05,masts:[[.68,.62]],yard:.86,cloth:.91,rows:1,heads:1,top:0,radius:1.52,glass:.78,fovs:[44,37,32,28,24,21]},
  {name:'Cutter',rank:1,stretch:1.58,worldScale:1.02,gunCap:4,bigCap:1.12,masts:[[.65,.73]],yard:.92,cloth:.96,rows:2,heads:1,top:0,radius:1.57,glass:.83,fovs:[40,34,28,22,19,17]},
  {name:'Brig',rank:2,stretch:1.80,worldScale:1.04,gunCap:5,bigCap:1.22,masts:[[.60,.82],[.83,.62]],yard:.98,cloth:.98,rows:2,heads:1,top:.10,radius:1.62,glass:.89,fovs:[36,30,25,21,17,14]},
  {name:'Brigantine',rank:3,stretch:2.18,worldScale:1.06,gunCap:6,bigCap:1.21,masts:[[.60,.90],[.80,.70]],yard:1,cloth:1,rows:2,heads:2,top:.16,radius:1.68,glass:.95,fovs:[34,28,22,18,15,12]},
  {name:'Ship of the Line',rank:5,stretch:2.45,worldScale:1.08,gunCap:8,bigCap:1.26,masts:[[.60,.96],[.80,.76],[.32,.68]],yard:1,cloth:1,rows:2,heads:2,top:.20,radius:1.75,glass:1,fovs:[32,27,21,16,13,10]},
  {name:"Man-o'-War",rank:6,stretch:2.530612244897959,worldScale:1.1064,gunCap:9,bigCap:1.35,masts:[[.635,1],[.79,.78],[.32,.72]],yard:1,cloth:1,rows:2,heads:2,top:.22,radius:1.82,glass:1.04,fovs:[32,26,20,16,12,9]},
].map(row=>Object.freeze({...row,fovs:Object.freeze(row.fovs),masts:Object.freeze(row.masts.map(Object.freeze))})));
export const FLEET_HULL_MAP=Object.freeze([0,1,2,3,4,4,5]);
export const fleetClassIndex=rank=>FLEET_HULL_MAP[Math.max(0,Math.min(6,Math.floor(Number(rank)||0)))];
export const fleetClass=rank=>FLEET_CLASSES[fleetClassIndex(rank)];
export function fleetFit(levels){
  const f=fleetClass(levels.hull);
  return f.rank===6&&levels.cannons===8&&levels.sails===6&&levels.range===6?{...f,legacy:true}:f;
}
export function fleetSailTrim(raw,def){
  if(def.legacy)return raw;
  const top=Math.min(raw.top||0,def.top);
  return {...raw,w:raw.w*def.yard,h:raw.h*def.cloth,top,royal:!!(raw.royal&&top>=.15),spanker:!!(raw.spanker&&def.rank>=5),fourthMast:def.rank===6&&!!raw.fourthMast};
}
export function fleetRangeTrim(raw,def){
  if(def.legacy)return raw;
  // The first accessible spyglass is present at stock. Bought range remains
  // unchanged in combat; the visible secondary telescope kit fits hull size.
  const bigger=def.masts.length>=2,watchtower=!!(raw.watchtower&&def.rank>=5);
  return {...raw,lookout:true,crowsNest:!!(raw.crowsNest&&bigger),jibGlass:!!(raw.jibGlass&&bigger),railScopes:!!(raw.railScopes&&def.rank>=3),watchtower,lamps:!!(raw.lamps&&watchtower)};
}

// Run-only cannon fitting: every purchased tier installs one distinct barrel.
export const STORM_GUN_CAP=Object.freeze([3,4,5,7,9,11]);
export const stormGunCap=hull=>STORM_GUN_CAP[fleetClassIndex(hull)];
export const stormCannonAllowed=(hull,tier)=>tier>=1&&tier<=8&&tier+3<=stormGunCap(hull);
export const stormCannonHull=tier=>FLEET_HULL_MAP.findIndex((_,h)=>stormCannonAllowed(h,tier));
export function stormGunPlan(levels={}){
 const f=fleetClass(levels.hull),capacity=stormGunCap(levels.hull),level=Math.max(0,Math.min(8,capacity-3,Math.floor(Number(levels.cannons)||0)));
 const total=3+level,upper=Math.min(total,f.gunCap);
 return {level,total,upper,lower:total-upper,capacity};
}

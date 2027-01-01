// The anvil is in the west bay with clear space to work on its south side.
export const EMBER_FORGE=Object.freeze({benchX:-2.67,benchZ:1.02,w:1.38,d:.94,promptX:-2.67,promptZ:2.34,r:.95});
export function forgePrompt({site,active,toHarbor}){
 if(!active||site?.id!=='cape_ember')return null;
 const [x,z]=toHarbor(site.x+EMBER_FORGE.promptX,site.z+EMBER_FORGE.promptZ);
 return {id:'cape_ember_blacksmith',kind:'forge',x,z,r:EMBER_FORGE.r,scopeFloor:site.y,yReach:.7,label:'BLACKSMITH · CRAFT MATERIALS',mapHidden:true};
}
export function atForge(p,q){
 return !!p&&!!q&&Math.hypot(p.x-q.x,p.z-q.z)<q.r&&Math.abs(p.y-q.scopeFloor)<q.yReach;
}

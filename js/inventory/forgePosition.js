// Existing Cape Ember apron; the old port-side winch becomes the blacksmith
// bench using exactly its XY footprint. Central signal drill stays intact.
export const EMBER_FORGE=Object.freeze({benchX:-4.27,benchZ:1.02,w:2.33,d:1.29,promptX:-4.27,promptZ:2.34,r:.95});
export function forgePrompt({site,active,toHarbor}){
 if(!active||site?.id!=='cape_ember')return null;
 const [x,z]=toHarbor(site.x+EMBER_FORGE.promptX,site.z+EMBER_FORGE.promptZ);
 return {id:'cape_ember_blacksmith',kind:'forge',x,z,r:EMBER_FORGE.r,scopeFloor:site.y,yReach:.7,label:'BLACKSMITH · CRAFT MATERIALS',mapHidden:true};
}
export function atForge(p,q){
 return !!p&&!!q&&Math.hypot(p.x-q.x,p.z-q.z)<q.r&&Math.abs(p.y-q.scopeFloor)<q.yReach;
}

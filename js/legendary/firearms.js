// Dedicated map-only item IDs. Ordinary LV16–20 guns remain ordinary.
// Upgrading an acquired relic retains its collectible identity.
const designs = [
 ['blunder','Cindermaw','Volcanic blunderbuss','#ff8248','The dragon still breathed fire after the last keg of powder ran dry.','Obsidian steel','Fire opal'],
 ['dragoon','Riptide','Leviathan dragoon','#3bede1','A siren led a pearl diver to this gun beneath a bed of coral.','Hammered brass','Sea glass'],
 ['navy','Nightwatch','Astral long gun','#c6a0ff','Its stars mark a way home from a sea erased from every chart.','Midnight silver','Amethyst'],
 ['bone','Soulcatcher','Wraith musket','#adf67c','The sailors named on its stock all vanished at the stroke of twelve.','Carved whalebone','Ghost jade']
];
export const MUSKETS=Object.freeze(designs.map(([base,name,type,color,tale,metal,gem])=>Object.freeze({
 base:'relic_'+base,physical:base,name,type,color,tale,metal,gem,slot:'musket',key:'wpn:musket:relic_'+base+':legendary',
 art:new URL('../../assets/items/arm_'+base+'.webp',import.meta.url).href
})));
export function musketForKey(key){
 if(typeof key!=='string')return null;
 const id=key.replace(/:(?:17|18|19|20)$/,'');
 return MUSKETS.find(m=>m.key===id)||null;
}

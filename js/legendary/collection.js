// These identities already exist in the chest table. No bonus roll, new item
// row, client grant, combat modifier or change to the value of an owned sword.
const pieces = [
 ['rusty', 'Emberwake', 'Volcanic falchion', '#ff8552', 'A smith on Cannon Hill quenched this blade in the mouth of a burning gun.', 'Blackened steel', 'Fire opal'],
 ['cutlass', 'Tidebreaker', 'Reef cutlass', '#47ecdf', 'The last chart of a drowned fleet lies rolled beneath its sea-glass grip.', 'Wave-forged steel', 'Aquamarine'],
 ['rapier', 'Starfall', 'Celestial rapier', '#c7a0ff', 'An astronomer ground the tip from a star that tore through her mainsail.', 'Midnight silver', 'Amethyst'],
 ['bone', 'Dead Man’s Oath', 'Wraith blade', '#a2ec77', 'A mutinous crew carved a vow into the ribs of their captain’s last catch.', 'Carved whalebone', 'Ghost jade']
];
export const LEGENDS=Object.freeze(pieces.map(([base,name,type,color,tale,metal,gem])=>Object.freeze({
 base,name,type,color,tale,metal,gem,key:'wpn:sword:'+base+':legendary',
 art:new URL('../../assets/items/relic_'+base+'.webp',import.meta.url).href
})));
export const relicForKey=key=>LEGENDS.find(l=>l.key===key)||null;

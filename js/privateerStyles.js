// Outfit colour is already one base-36 digit. The original 0–12 keep
// their meaning. Keep these IDs stable even when reordering the shop.
export const PRIVATEERS = Object.freeze([
  { name:'High Admiral', coat:'#192f56', vest:'#b22436', facing:'#ad2036', braid:'#ffca5d', piping:'#ffecaa', hat:'Officer’s bicorne', featured:1 },
  { name:'Jade Corsair', coat:'#05776f', vest:'#fff0ce', facing:'#123736', braid:'#e0a948', piping:'#fff1b8', hat:'Feathered cavalier', featured:1 },
  { name:'Cinder Raider', coat:'#303039', vest:'#501720', facing:'#aa1933', braid:'#d59454', piping:'#ffdb97', hat:'Skull tricorn', featured:3 },
  { name:'Pearl Regent', coat:'#fff1da', vest:'#1f538a', facing:'#215193', braid:'#dba44d', piping:'#fff2be', hat:'Pearl headdress', featured:2 },
]);
export const TRIMS = Object.freeze(['Coat only','Compass belt','Pearl chain','Skull sash','Full set']);
const FIRST = 13, WIDTH = 5;
export const LAST_OUTFIT_COLOR = FIRST + PRIVATEERS.length * WIDTH - 1;
export const privateerIndex = (cut,addon) => FIRST + cut * WIDTH + addon;
export function privateerStyle(index) {
  if (!Number.isInteger(index) || index<FIRST || index>LAST_OUTFIT_COLOR) return null;
  const cut = Math.floor((index-FIRST)/WIDTH), addon = (index-FIRST)%WIDTH;
  return { ...PRIVATEERS[cut], cut, addon };
}
export const privateerCoat = outfit => outfit === 'coat' || outfit === 'suit';

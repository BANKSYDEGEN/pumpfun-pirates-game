// The Shipwright's paintboard is a private device draft, never a catalog skin.
export const DRAFT_KEY = 'pfp_ship_paint_draft_v1';
const swatches = (rows) => Object.freeze(rows.map(([id,label,hex]) => Object.freeze({id,label,hex})));
export const PAINT = Object.freeze({
  hull: swatches([['walnut','Dark Walnut','#6c4536'],['black','Tar Black','#36343b'],['navy','Midnight Navy','#365676'],['verde','Deep Verde','#476254'],['oxblood','Oxblood','#82434a'],['silver','Weathered Gray','#807d79'],['teak','Honey Teak','#99633d'],['cream','Limestone','#baac90'],['plum','Deep Plum','#594153'],['teal','Deep Teal','#2f6066']]),
  trim: swatches([['brass','Burnished Brass','#cf9f55'],['pewter','Pewter','#aeb8ba'],['copper','Old Copper','#be795b'],['ivory','Ivory','#dfd4b3'],['blue','Enamel Blue','#6385a1'],['burgundy','Burgundy','#813943'],['gold','Old Gold','#ad853e'],['graphite','Graphite','#525458'],['rose','Rose Bronze','#a7615e'],['verdigris','Verdigris','#6b9c88']]),
  sails: swatches([['flax','Natural Flax','#d2b98d'],['bone','Bone Canvas','#e6dbc6'],['charcoal','Charcoal','#545763'],['marine','Marine Blue','#48779b'],['cranberry','Cranberry','#9e4a58'],['sage','Sea Sage','#81a18d'],['sand','Warm Sand','#bf9f72'],['storm','Storm Gray','#697083'],['wine','Port Wine','#713b56'],['seafoam','Seafoam','#9bb7a8']]),
  flag: swatches([['black','Pirate Black','#393647'],['red','Signal Red','#a44548'],['blue','Harbor Blue','#446b93'],['green','Sea Green','#41776d'],['purple','Royal Purple','#77558c'],['gold','Ochre','#b28345'],['cream','Signal White','#ddcfad'],['rust','Rust Orange','#a66242'],['teal','Lagoon Teal','#407983'],['wine','Port Wine','#743c60']]),
});
export const PAINT_LABELS = Object.freeze({ hull:'Hull paint', trim:'Metal trim', sails:'Sail cloth', flag:'Flag cloth' });
export const PAINT_THEMES = Object.freeze({
  'Freebooter': {hull:'walnut',trim:'brass',sails:'flax',flag:'black'},
  'Harbor Guard': {hull:'navy',trim:'pewter',sails:'bone',flag:'blue'},
  'The Red Wake': {hull:'oxblood',trim:'copper',sails:'charcoal',flag:'red'},
  'Reef Runner': {hull:'verde',trim:'ivory',sails:'sage',flag:'green'},
});
export const freshPaint = () => ({...PAINT_THEMES.Freebooter});
export const normalizePaint = (value) => Object.fromEntries(Object.keys(PAINT).map(key => [
  key, PAINT[key].some(x => x.id === value?.[key]) ? value[key] : PAINT_THEMES.Freebooter[key],
]));
export const draftKey=(wallet)=>DRAFT_KEY+appliedKey(wallet).slice(appliedKey(wallet).lastIndexOf(':'));
export function loadPaint(storage,wallet,fallback=freshPaint()) {
  try { const v=JSON.parse(storage.getItem(draftKey(wallet))); return v&&typeof v==='object'&&!Array.isArray(v)?normalizePaint(v):fallback; } catch { return fallback; }
}
export function savePaint(storage, draft, wallet) {
  try { storage.setItem(draftKey(wallet), JSON.stringify(normalizePaint(draft))); return true; } catch { return false; }
}
export function paintColors(draft) {
  const f = normalizePaint(draft);
  return Object.fromEntries(Object.keys(PAINT).map(k => [k, PAINT[k].find(x => x.id === f[k]).hex]));
}

// Device-local namespace by signed wallet (guest is kept separate).
export const appliedKey=(wallet)=>'pfp_ship_standard_paint_v1:'+((typeof wallet==='string'&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet))?wallet:'guest');
export function loadAppliedPaint(wallet, storage) {
  try {
    const v=JSON.parse((storage??localStorage).getItem(appliedKey(wallet)));
    return v&&typeof v==='object'&&!Array.isArray(v)?normalizePaint(v):null;
  } catch{return null;}
}
export function writeAppliedPaint(wallet,draft,storage) {
  try { const s=storage??localStorage, key=appliedKey(wallet);
    if(draft===null)s.removeItem(key);else s.setItem(key,JSON.stringify(normalizePaint(draft)));
    return true;
  } catch{return false;}
}

// Cannonball rack and in-flight cosmetic finish share a bounded palette.
// Preserve the existing elite shader look: `rack` is the pre-effect solid
// iron hue; `body` and `glint` capture its final reflected/emissive look.
const shotFinish=(rack,body,glint)=>Object.freeze({rack,body,glint});
const iron=0x22252b;
const SHOT_SWATCHES = Object.freeze({
  parchment: shotFinish(0x826b44,0x826b44,0xe0cc9a),
  navy: shotFinish(0x354b70,0x354b70,0x9eb6ed),
  degen: shotFinish(0x37744b,0x37744b,0x88e8a6),
  kraken: shotFinish(0x604876,0x604876,0xc49ce9),
  commodore: shotFinish(0x306455,0x306455,0xf1c470),
  'pilly-slime': shotFinish(0x387347,0x387347,0x98e8a6),
  opal: shotFinish(0x7790a2,0x7790a2,0xe7edff),
  leviathan: shotFinish(0x20575a,0x20575a,0x79d5c4),
  celestial: shotFinish(0x4e3e9a,0x4e3e9a,0xbba7f6),
  sunking: shotFinish(0xb37c31,0xb37c31,0xffdc91),
  poseidon: shotFinish(0x478aa4,0x478aa4,0xa3ecff),
  diamond: shotFinish(iron,0x637fd2,0xbff0ff),
  ghost: shotFinish(iron,0x294c39,0x8be9aa),
  golden: shotFinish(iron,0x513719,0xf5c66b),
  blood: shotFinish(iron,0x49232a,0xf38168),
  seagreen: shotFinish(iron,0x234439,0x6de0ac),
  midnight: shotFinish(iron,0x25304b,0x9cb4ff),
  coral: shotFinish(iron,0x273c3b,0x83e7d5),
  storm: shotFinish(iron,0x2e3c4d,0xa1d3ff),
  admiral: shotFinish(iron,0x454034,0xe6c88c),
  flaming: shotFinish(iron,0x1a0d0a,0xff672b),
  ...Object.fromEntries(PAINT.hull.map(({id,hex})=>{
    const rgb=parseInt(hex.slice(1),16);return ['paint:'+id,shotFinish(rgb,rgb,rgb)];
  }))
});
export const shipShotPalette=id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(SHOT_SWATCHES,id)?SHOT_SWATCHES[id]:null;
export const shotRackColor=id=>shipShotPalette(id)?.rack??iron;

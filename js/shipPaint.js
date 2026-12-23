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

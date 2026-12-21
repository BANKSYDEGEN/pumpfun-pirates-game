// Preview-only display records. Names are stable art keys, NOT shop/ownership IDs.
// Deliberately outside shopCatalog.js, gear normalization, crew ownership and inventory.
export const NEW_COLLECTION=Object.freeze([
  {key:'privateer_admiral',slot:'outfit',label:'High Admiral coat',detail:'Navy split tails, scarlet waistcoat and gold braid.',cut:0},
  {key:'privateer_jade',slot:'outfit',label:'Jade Corsair coat',detail:'Teal jacket with gathered linen sleeves and neck ruffles.',cut:1},
  {key:'privateer_cinder',slot:'outfit',label:'Cinder Raider coat',detail:'Dark leather, copper trim and layered shoulder guards.',cut:2},
  {key:'privateer_pearl',slot:'outfit',label:'Pearl Regent coat',detail:'Ivory scalloped frock, blue facings and pearl trim.',cut:3},
  {key:'privateer_bicorne',slot:'hat',label:'Officer’s bicorne',detail:'Separate officer headwear with gold trim.',hat:0},
  {key:'privateer_cavalier',slot:'hat',label:'Feathered cavalier',detail:'Feathered hat independent of coat selection.',hat:1},
  {key:'privateer_skull',slot:'hat',label:'Skull tricorn',detail:'Dark tricorn with skull badge.',hat:2},
  {key:'privateer_headdress',slot:'hat',label:'Pearl headdress',detail:'Pearl-trimmed headwear in the regent style.',hat:3},
  {key:'privateer_belt',slot:'trim',label:'Compass belt',detail:'Wide belt with compass buckle.',trim:1},
  {key:'privateer_chain',slot:'trim',label:'Pearl chain',detail:'Separate pendant with pearl and gem detail.',trim:2},
  {key:'privateer_sash',slot:'trim',label:'Skull sash',detail:'Crimson sash with skull hardware.',trim:3},
  {key:'scuba_kit',slot:'scuba',label:'Scuba kit',detail:'Mask, regulator, tanks, fins and suit. Ownership and diving benefit are not enabled.',scuba:true},
].map(Object.freeze));
export const COLLECTION_TABS=Object.freeze([['all','All pieces'],['outfit','Coats'],['hat','Hats'],['trim','Accessories'],['scuba','Diving']]);
export const COLLECTION_KEYS=Object.freeze(NEW_COLLECTION.map(i=>i.key));
export const PREVIEW_PANTS=Object.freeze([['classic_pants','Classic'],['canvas_pants','Canvas'],['sailor_trousers','Sailor'],['leather_breeches','Leather']]);
export const PREVIEW_BOOTS=Object.freeze([['boots_classic','Classic'],['boots_cavalier','Cavalier'],['none','Barefoot']]);
export function newCollectionPick(current,item){
  const next={...current};
  if(item?.slot==='outfit')next.cut=item.cut;
  if(item?.slot==='hat')next.hat=next.hat===item.hat?-1:item.hat;
  if(item?.slot==='trim')next.trim=next.trim===item.trim?0:item.trim;
  return next;
}

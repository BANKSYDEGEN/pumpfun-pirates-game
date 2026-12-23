import {COLLECTION_ROWS,collectionItem,sanitizeCollectionGear,collectionTrimWire,collectionTrimFromWire} from './collectionAuthority.js';
// [Timothy] PUMPFUN PIRATES · CREW OUTFIT SPLIT (BANKSY via Emerly: "crew must NO LONGER copy the player's outfit").
// Your crew (deck crew, gunners, lookout, the crew that follows you ashore) wear THEIR OWN loadout, bought at the CREW SHOP.
// Stored additively in the save's gear object as two extra slots: gear.crewhat / gear.crewoutfit (js/pvpSave.js GEAR_SLOTS,
// server supabase/functions/pvp/lib.ts GEAR_SLOTS). Ownership = pvp_owned 'gear:crewhat:<id>' / 'gear:crewoutfit:<id>' (fits the
// existing item check: no migration). A save without them = the free CREW UNIFORM (no hat + modest underwear on the existing bare bodies).
// Player gear and crew gear never mix: buying 'hat:tricorn' does not dress the crew, 'crewhat:tricorn' does not dress you.
// Other players: 'cr' (js/transport.js STATIC) = 2 base-36 digits (1 + index in CREW_SLOTS, 0 = uniform). Old builds don't send it:
// their crew show the uniform. CREW_SLOTS is APPEND-ONLY (the index goes over the network).
export const CREW_SLOTS = { crewhat: ['bandana', 'tricorn', 'bicorne', 'crown', 'crown_imperial', 'helmet_hq',...COLLECTION_ROWS.filter(x=>x.slot==='hat').map(x=>x.id)], crewoutfit: ['tank', 'tshirt', 'coat', 'shirt', 'suit', 'singlet', 'tanktop',...COLLECTION_ROWS.filter(x=>x.slot==='outfit').map(x=>x.id)],
  crewbeard: ['none', 'beard_moustache', 'beard_forked', 'beard_black'], crewface: ['none', 'facepaint_retardio'], crewcape: ['none', 'cape_tattered', 'cape_captain', 'cape_royal'], crewboots: ['none', 'boots_buckle', 'boots_cavalier', 'boots_gold', 'boots_classic', 'sandals', 'shoes_buckle', 'boots_sea'], crewpants: ['none', 'classic_pants', 'canvas_pants', 'sailor_trousers', 'leather_breeches'], creweyes: ['plain', 'eyepatch', 'sunglasses', 'laser'],crewtrim:['none',...COLLECTION_ROWS.filter(x=>x.slot==='trim').map(x=>x.id)] }; const OLD_CREW_SLOTS=Object.keys(CREW_SLOTS).filter(s=>s!=='crewtrim');   // [v6-store-clothes] + crew eyewear (BANKSY 2:39 PM)   // [v6-store-clothes] appended: the crew's own beard / face paint / cape / shoes / pants (ids[0] = none)
export const CREW_BASE = { crewhat: 'hat', crewoutfit: 'outfit', crewbeard: 'beard', crewface: 'face', crewcape: 'cape', crewboots: 'boots', crewpants: 'pants', creweyes: 'eyes',crewtrim:'trim' };          // the player gear slot each crew slot draws with
// crewoutfit 'tank' stays the free shirtless alias (existing saves). 'tanktop' is the real tank top, appended so crewToWire indices do not shift.
// Ownership + rendering of tanktop use the player item outfit:tank. Server GEAR_SLOTS.crewoutfit must include tanktop or a save is reset.
export const CREW_PLAYER_ID = { tanktop: 'tank' };
// Clothes Shop grants 'outfit:tank' (server pvp_owned 'gear:outfit:tank'). Some shop/loot paths leave the 'gear:' prefix
// on the client list; strip it so Crew Room ownership matches a real purchase. Worn player gear also counts (shop.gear can lag).
export function normalizeGearOwned(owned) {
  const out = [];
  if (!Array.isArray(owned)) return out;
  for (const k of owned) {
    if (typeof k !== 'string') continue;
    let s = k.trim();
    if (s.startsWith('gear:')) s = s.slice(5);
    if (s === '*' || /^[a-z]{2,10}:[a-z0-9_]{2,24}$/.test(s)) { if (!out.includes(s)) out.push(s); }
  }
  return out;
}
export function playerWornOwned(gear) {
  if (!gear || typeof gear !== 'object') return [];
  const keys = [];
  for (const base of Object.values(CREW_BASE)) {
    const id = gear[base];
    if (typeof id === 'string' && id && id !== 'none' && id !== 'plain' && id !== 'shirtless') keys.push(`${base}:${id}`);
  }
  return keys;
}
export function crewDressOwned(state) {
  return normalizeGearOwned([...(state?.owned?.gear || []), ...playerWornOwned(state?.equipped?.gear)]);
}
export function crewWearAllowed(owned, slot, id, owner = false) {
  if (!CREW_BASE[slot]) return false;
  if (owner) return true;
  const list = normalizeGearOwned(owned);
  const pid = CREW_PLAYER_ID[id] || id;
  return list.includes(`${slot}:${id}`) || list.includes(`${CREW_BASE[slot]}:${pid}`) || list.includes('*');
}

export const CREW_DEFAULT = { crewhat: 'bandana', crewoutfit: 'tank', crewbeard: 'none', crewface: 'none', crewcape: 'none', crewboots: 'none', crewpants: 'none', creweyes: 'plain',crewtrim:'none' };      // the free crew uniform (ids[0] of each slot)
export const crewVisualId = (slot, id) => (slot === 'crewoutfit' && id === CREW_DEFAULT.crewoutfit) ? 'shirtless' : (CREW_PLAYER_ID[id] || id);
export const CREW_LOOK = { skinColor: 3, hairColor: 2, body: 0 };            // the crew member shown in the Crew Shop previews
let cur = { ...CREW_DEFAULT };
// [Raul gear colours] crewhatColor: the crew's OWN free hat colour (0 = the hat's own, 1..12 = js/pirateGear.js HAT_SWATCHES), same pick as
// your hat colour (bandana / tricorn / bicorne / HQ helmet). Saved additively in gear.crewhatColor; other players get it as 'cc'.
export const HAT_COLOR_MAX = 12;
const cleanHc = (v) => { const h = Math.floor(+v); return Number.isFinite(h) && h >= 0 && h <= HAT_COLOR_MAX ? h : 0; };
export const CAPE_COLOR_MAX = 7;   // [v6-store-clothes] the crew's free cape colour (js/pirateGear.js CAPE_SWATCHES)
export const crewOutfitTone=(v)=>Number.isInteger(v)&&v>=0&&v<=12?v:0;
export const crewOutfitToneFromWire=(v)=>typeof v==='string'&&/^[0-9a-c]$/.test(v)?parseInt(v,36):0;
export const crewOutfitToneToWire=(l=cur)=>crewOutfitTone(l?.crewoutfitColor).toString(36);
// Account cosmetics do not belong in ordinary autosave. Keep a small
// receipt cache protected against asynchronous loads and identity switches.
export function createCrewUniformPreference({request, onChange=()=>{}, clock=()=>performance.now()}){
  let value=null, reading=null, writing=false, epoch=0, until=0;
  function accept(next){value=next;until=clock()+(next?.enabled?90000:20000);onChange(value?.enabled?value.index:0);}
  function clear(){const had=!!value||!!reading||writing;epoch++;value=null;reading=null;writing=false;until=0;if(had)onChange(0);}
  async function read(){
    if(clock()<until)return value;
    if(reading)return reading;
    if(writing)return value;
    const at=epoch;
    const job=Promise.resolve().then(()=>request()).catch(()=>null).then(r=>{
      if(at!==epoch)return null;accept(r);return r;
    }).finally(()=>{if(reading===job)reading=null;});
    reading=job;return job;
  }
  async function write(index){
    if(writing||value?.enabled!==true||!Number.isInteger(index)||index<0||index>12)return null;
    const scope=value.scope,at=++epoch;
    writing=true;reading=null;
    try {
      const r=await request(index,scope);
      if(at!==epoch)return null;
      if(r?.enabled===false){accept(r);return null;}
      if(r?.enabled!==true||r.index!==index||r.scope!==scope)return null;
      accept(r);return r;
    }catch{return null;}finally{if(at===epoch)writing=false;}
  }
  return {clear,read,write,current:()=>value,hasPending:()=>!!reading||writing};
}
const cleanCape = (v) => { const h = Math.floor(+v); return Number.isFinite(h) && h >= 0 && h <= CAPE_COLOR_MAX ? h : 0; };
export const cleanCrew = (g) => { const o = {}; for (const [s, ids] of Object.entries(CREW_SLOTS)) o[s] = ids.includes(g?.[s]) ? g[s] : ids[0]; o.crewhatColor = cleanHc(g?.crewhatColor);o.crewoutfitColor=crewOutfitTone(g?.crewoutfitColor); o.crewcapeColor = cleanCape(g?.crewcapeColor); o.crewpantsColor = cleanCape(g?.crewpantsColor); o.crewbootsColor = cleanCape(g?.crewbootsColor); return o; };
export const getCrewLoadout = () => sanitizeCollectionGear(cur,['crewhat','crewoutfit','crewtrim']);
// Keep the legacy free crewhat='bandana' save/wire id for compatibility with production.
// It now renders as NO HAT for crew only; the player's bandana and all paid crew hats are untouched.
// what js/crewV4.js crewGearOf / js/pirateGear.js applyGear take (crew clothes follow the ship skin's colours, hat = its own colour)
// The server/wire's free 'tank' ID is retained as a compatibility alias for shirtless.
// The real tank top is the appended crewoutfit id 'tanktop' (player item outfit:tank). That id must also be in server GEAR_SLOTS to persist.
export const crewGear = (l = getCrewLoadout()) => { const c = cleanCrew(l); return { hat: c.crewhat === CREW_DEFAULT.crewhat ? 'none' : c.crewhat, outfit: crewVisualId('crewoutfit', c.crewoutfit), eyes: c.creweyes, hatColor: c.crewhatColor, outfitColor: c.crewoutfitColor, beard: c.crewbeard, face: c.crewface, cape: c.crewcape, capeColor: c.crewcapeColor, pantsColor: c.crewpantsColor, bootsColor: c.crewbootsColor, boots: c.crewboots, pants: c.crewoutfit === 'singlet' ? 'none' : c.crewpants, ...(c.crewtrim!=='none'?{trim:c.crewtrim}:{}) }; };   // [v6-store-clothes] + the crew's own extras (beard tints with the crew's hair)   // [Raul gear colours] + the crew's hat colour
export function setCrewLoadout(g) {
  const n = sanitizeCollectionGear(cleanCrew(g),['crewhat','crewoutfit','crewtrim']); if (Object.keys(CREW_SLOTS).every((k) => n[k] === cur[k]) && n.crewhatColor === (cur.crewhatColor | 0) && ['crewoutfitColor','crewcapeColor', 'crewpantsColor', 'crewbootsColor'].every((k) => n[k] === (cur[k] | 0))) return cur;
  cur = n; try { dispatchEvent(new CustomEvent('pfp-crew', { detail: { ...n } })); } catch {} return cur;
}
export const crewToWire = (l = getCrewLoadout()) => { const c = cleanCrew(l); return [...OLD_CREW_SLOTS.map((s) => CREW_SLOTS[s].indexOf(c[s])), c.crewcapeColor, c.crewpantsColor, c.crewbootsColor].map((n) => n.toString(36)).join('').replace(/0+$/, ''); };   // [v6-store-clothes] + the crew cape colour digit
export const crewNewTrimWire=(l=getCrewLoadout())=>collectionTrimWire(l.crewtrim);
export const crewColorToWire = (l = cur) => { const h = cleanCrew(l).crewhatColor; return h ? h.toString(36) : ''; };   // [Raul gear colours] 'cc'
export const crewColorFromWire = (w) => (typeof w === 'string' && /^[0-9a-c]$/.test(w) ? parseInt(w, 36) : 0);
export function crewFromWire(w) {
  const o = { ...CREW_DEFAULT }; if (typeof w !== 'string' || w.length > OLD_CREW_SLOTS.length + 3 || !/^[0-9a-z]*$/.test(w)) return o;
  OLD_CREW_SLOTS.forEach((s, i) => { const v = i < w.length ? parseInt(w[i], 36) : 0; if (v > 0 && v < CREW_SLOTS[s].length) o[s] = CREW_SLOTS[s][v]; });
  ['crewcapeColor', 'crewpantsColor', 'crewbootsColor'].forEach((k, j) => { const i = OLD_CREW_SLOTS.length + j, v = i < w.length ? parseInt(w[i], 36) : 0; if (v > 0 && v <= CAPE_COLOR_MAX) o[k] = v; });   // [v6-store-clothes] cape / pants / shoes colour digits
  return o;
}
try { if (/^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname)) window.PFP_CREW = { getCrewLoadout, setCrewLoadout, crewGear, crewToWire, crewFromWire, crewColorToWire, crewColorFromWire, CREW_SLOTS, CREW_DEFAULT, CREW_PLAYER_ID, crewWearAllowed, crewVisualId, normalizeGearOwned, playerWornOwned, crewDressOwned }; } catch {}

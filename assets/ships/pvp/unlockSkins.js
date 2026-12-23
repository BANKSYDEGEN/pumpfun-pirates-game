// The Commodore boss and earned cosmetic share this one rig. The game
// chooses the hull, guns and crew for each instance and handles ownership.
import { SCHEMES } from '../../../js/ships.js';
import { commodoreCloth } from '../../../js/commodoreCloth.js';

export const UNLOCK_IDS = ['commodore'];

const B = SCHEMES.commodore, hex = (c) => '#' + c.toString(16).padStart(6, '0');
export const COMMODORE = {
  id: 'commodore', name: 'COMMODORE', price: 0, premium: 'pvp', blurb: 'Sail THE COMMODORE\'s own ship.',
  locked: true, unlock: { type: 'harborBossKills', count: 100 },
  // buildShip() options of THE COMMODORE (js/main.js spawnEnemy, big = true), minus its size / guns (yours are kept)
  shipOpts: () => ({ scheme: 'commodore', boss: true, mainSailMap: commodoreCloth(), flagMap: commodoreCloth(true), flagScale: 1.45 }),
  crewOutfit: 'midnight', // SCHEME_OUTFIT.boss
  parts: { oak: B.wood, plank: B.wood, iron: 0x1e2a24, steel: 0x1b534b, steelEdge: 0x90b5a0, gold: B.trim, glow: B.lantern },
  swatch: { hull: hex(B.wood), band: hex(B.band), stripe: hex(B.stripe), sail: hex(B.sail), trim: hex(B.trim) },
};
export const UNLOCK_SKINS = [COMMODORE];
export default UNLOCK_SKINS;

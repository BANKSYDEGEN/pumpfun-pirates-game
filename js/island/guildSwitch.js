// Shared by the foot scene, the inventory shops and the dock actors.
const opt=typeof location==='undefined' ? '' : location.search;
export const GUILD_ON=!/[?&](guilds=0|plaza=[01]|coast=0)(?:&|$)/.test(opt);
export const GUILD_PET=GUILD_ON&&!/[?&]petold=1(?:&|$)/.test(opt);
export const GUILD_RANGE=GUILD_ON&&!/[?&]coliseum=0(?:&|$)/.test(opt);
// Shared town parcel for art, interaction and the backstop resolver.
export const RANGE_PRACTICE = { lx0: -48, lx1: -20, lz0: -201, lz1: -173, y: 8.8, flat: 5, feather: 10,
  line: -180, targetLz: -196.5, lanes: [-41, -34, -27], railW: 3.7, divider: -31, gate: [-34, -173], gateW: 6 };

// Surveyed footprint shared by the gate and the adjoining shop party wall.
export const MAIN_GATE_PLOT = { lx:14, lz:-114.761, w:9.624, d:29, opening:6.824 };

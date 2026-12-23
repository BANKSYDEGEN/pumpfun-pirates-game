// [Raul] ship upgrades — PUMPFUN PIRATES · Storm Hunt
// One data-driven config for the player's ship stats and the upgrade tiers bought with in-game gold.
// Fully off-chain: gold is looted in-game and upgrades last for one run (they reset on game over).
// BASE_SHIP is the single source of base stats, so a future feature could feed it from elsewhere
// (e.g. NFT traits) by passing a different base into shipStats(). None of that is built here.

// m/s per sail level (1–3). Top speed = sail × SAIL_SPEED × speed mul (BASE_SHIP.speed, or a SAILS upgrade).
// HUD knots = speed × 1.2; 50/9 makes the starting ship at 3 sails read exactly 20.0 kn (16 2/3 m/s).
// Prestige skins use the same formula; SAILS tiers stay relative to this.
import {stormGunPlan} from './fleetClasses.js';
export const SAIL_SPEED = 50 / 9;
export const BASE_SHIP = {
  maxHp: 100,      // hull hit points
  armor: 0,        // fraction of incoming cannon damage blocked (0..0.6)
  speed: 1,        // multiplier on sail speed (sail level × SAIL_SPEED m/s)
  turn: 1,         // multiplier on rudder turn rate
  cannons: 4,      // guns per broadside
  regenWait: 20,   // self-repair: seconds without taking damage before the hull patches itself (main.js [repair])
  regenPct: 0.05,  // self-repair: share of max HP restored every 4 s once it kicks in; both raised by HULL PLANKS
  gunDmg: 1,       // multiplier on each of YOUR cannonballs (BALL_DMG per ball); raised by CANNONS
  reload: 2.2,     // seconds between broadsides (per side)
  range: 90,       // metres the gunners will auto-range a target
};

// Each upgrade: a stat it sets, and tiers with an increasing cost. `value` is the stat AFTER buying that tier.
// An upgrade can also raise more stats: `extra` lists them and each tier carries those values under the same keys.
// [Raul] upgrade buffs: hull / armor / cannons / gun crew / repair are stronger and the early tiers cheaper,
// so a run that spends its wave 1-3 gold survives wave 4. Enemies are unchanged; armor stays capped well below 60%.
// [more levels] 6 levels each (CANNONS 8), smaller steps: level II ≈ the old tier I (and I + II cost about what tier I did),
// the top level ends ~10-15% weaker than the old tier III, and maxing everything costs ~1.7× as much (5,275g vs 3,130g).
export const UPGRADES = [
  { id: 'hull',    name: 'HULL PLANKS',   icon: '🪵', stat: 'maxHp',   unit: ' HP', desc: 'More hull HP + faster self-repair', extra: ['regenWait', 'regenPct'],
    tiers: [{ cost: 20, value: 180, regenWait: 17, regenPct: 0.055 }, { cost: 25, value: 200, regenWait: 16, regenPct: 0.06 }, { cost: 70, value: 215, regenWait: 15, regenPct: 0.065 },
            { cost: 120, value: 235, regenWait: 14, regenPct: 0.07 }, { cost: 180, value: 255, regenWait: 13, regenPct: 0.072 }, { cost: 250, value: 275, regenWait: 12, regenPct: 0.075 }] },
  { id: 'armor',   name: 'IRON PLATING',  icon: '🛡️', stat: 'armor',   unit: '%',   desc: 'Blocks cannon & ram damage', pct: true,
    tiers: [{ cost: 25, value: 0.25 }, { cost: 30, value: 0.30 }, { cost: 80, value: 0.32 }, { cost: 130, value: 0.34 }, { cost: 190, value: 0.355 }, { cost: 260, value: 0.37 }] },
  { id: 'sails',   name: 'SAILS',         icon: '⛵', stat: 'speed',   unit: '%',   desc: 'Faster top speed', pct: true,
    tiers: [{ cost: 25, value: 1.06 }, { cost: 30, value: 1.12 }, { cost: 80, value: 1.17 }, { cost: 120, value: 1.22 }, { cost: 170, value: 1.28 }, { cost: 230, value: 1.33 }] },
  { id: 'rudder',  name: 'RUDDER',        icon: '☸️', stat: 'turn',    unit: '%',   desc: 'Sharper turns', pct: true,
    tiers: [{ cost: 20, value: 1.1 }, { cost: 25, value: 1.18 }, { cost: 65, value: 1.25 }, { cost: 100, value: 1.32 }, { cost: 145, value: 1.4 }, { cost: 200, value: 1.48 }] },
  { id: 'cannons', name: 'CANNONS',       icon: '💣', stat: 'cannons', unit: ' / side', desc: 'More, heavier guns: broadside damage', extra: ['gunDmg'],
    tiers: [{ cost: 30, value: 5, gunDmg: 1.2 }, { cost: 45, value: 5, gunDmg: 1.35 }, { cost: 80, value: 6, gunDmg: 1.2 }, { cost: 120, value: 6, gunDmg: 1.3 },
            { cost: 165, value: 7, gunDmg: 1.2 }, { cost: 220, value: 7, gunDmg: 1.28 }, { cost: 280, value: 8, gunDmg: 1.2 }, { cost: 350, value: 8, gunDmg: 1.27 }] },
  { id: 'reload',  name: 'GUN CREW',      icon: '⏱️', stat: 'reload',  unit: 's',   desc: 'Faster reload', dec: 2,
    tiers: [{ cost: 25, value: 1.8 }, { cost: 30, value: 1.6 }, { cost: 85, value: 1.5 }, { cost: 135, value: 1.4 }, { cost: 195, value: 1.3 }, { cost: 270, value: 1.22 }] },
  { id: 'range',   name: 'SPYGLASS',      icon: '🔭', stat: 'range',   unit: ' m',  desc: 'Longer cannon range',
    tiers: [{ cost: 25, value: 100 }, { cost: 30, value: 110 }, { cost: 80, value: 117 }, { cost: 120, value: 124 }, { cost: 170, value: 133 }, { cost: 230, value: 142 }] },
];
// Roman numerals for shop labels / stamps (up to 8 levels).
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
// Map a 0..n level to the old 0..3 scale (sound tiers etc. were authored for 3 tiers).
export const tier3 = (id, lv) => { const u = UPGRADES.find(x => x.id === id); return u ? Math.round((Math.max(0, Math.min(u.tiers.length, lv || 0)) / u.tiers.length) * 3) : Math.min(3, lv || 0); };

// Damage of one of YOUR cannonballs before CANNONS gunDmg (main.js rolls rnd(min, max) × gunDmg).
export const BALL_DMG = [14, 20];

// Repairs are a consumable, not a tier.
export const REPAIR = { cost: 25, hp: 50 }; // [Raul] upgrade buffs: was 30g for +35 HP

export function newRun() {
  return { levels: Object.fromEntries(UPGRADES.map(u => [u.id, 0])), spent: 0 };
}

export function shipStats(run, base = BASE_SHIP) {
  const s = { ...base };
  for (const u of UPGRADES) { const lv = run.levels[u.id] || 0; if (lv > 0) { const t = u.tiers[lv - 1]; s[u.stat] = t.value; for (const k of u.extra || []) s[k] = t[k]; } }
  s.cannonLv = run.levels.cannons || 0; // [v95] (Battle Royale gun rows)
  return s;
}

// [pvp hp] Battle Royale hull: base + hullMul × (the Waves hull bonus). Waves passes nothing and is unchanged.
// [v93] BANKSY: Battle Royale upgrades are stronger: each stat's gain over the base ship ×PVP_BOOST (Waves unchanged).
// CANNONS boosts the whole broadside (guns × gunDmg) gain; the gun count stays, gunDmg carries it. Armor / reload are
// boosted less and clamped (armor ≤ 50%, reload ≥ 0.8 s) so a maxed ship is strong but still sinkable.
export const PVP_BOOST = { maxHp: 1.5, regen: 1.5, armor: 1.25, speed: 1.5, turn: 1.5, broadside: 1.5, reload: 1.25, range: 1.5 };
export function pvpBoost(s, B = PVP_BOOST, base = BASE_SHIP) {
  const g = (k, m) => base[k] + (s[k] - base[k]) * m, r3 = (v) => Math.round(v * 1000) / 1000;
  s.regenWait = Math.max(6, r3(g('regenWait', B.regen))); s.regenPct = r3(g('regenPct', B.regen));
  s.armor = Math.min(0.5, r3(g('armor', B.armor))); s.speed = r3(g('speed', B.speed)); s.turn = r3(g('turn', B.turn));
  // [v95] BANKSY: Battle Royale ships carry 4 + CANNONS level guns a side (12 at VIII: deck, lower ports, rail rows) and every
  // barrel fires; the broadside damage is unchanged (the boosted guns × gunDmg is just split over more, lighter balls). Waves keeps its own counts.
  const bs = base.cannons * base.gunDmg, f = bs + (s.cannons * s.gunDmg - bs) * B.broadside; s.cannons = base.cannons + (s.cannonLv | 0); s.gunDmg = r3(f / s.cannons);
  s.reload = Math.max(0.8, r3(g('reload', B.reload))); s.range = Math.round(g('range', B.range));
  return s;
}
export function stormStats(run){
  const {level,total}=stormGunPlan(run.levels);
  const s=shipStats({...run,levels:{...run.levels,cannons:level}});
  s.gunDmg=s.cannons*s.gunDmg/total;
  s.cannons=total;
  return s;
}
export function modeStats(run, pvp = null) { const s = shipStats(run); if (pvp) { s.maxHp = Math.round(pvp.base + (s.maxHp - BASE_SHIP.maxHp) * pvp.mul * (pvp.boost ? PVP_BOOST.maxHp : 1)); if (pvp.boost) pvpBoost(s); } return s; }
// every track at its top level (Battle Royale sanity caps for remote ships)
export const maxRun = () => ({ levels: Object.fromEntries(UPGRADES.map(u => [u.id, u.tiers.length])) });
// Copy stats onto the live player object (the fields main.js reads).
export function applyStats(player, stats) {
  const grow = stats.maxHp - (player.maxHp || stats.maxHp);
  player.maxHp = stats.maxHp;
  player.hp = Math.min(player.maxHp, Math.max(0, player.hp + Math.max(0, grow)));
  player.armor = stats.armor;
  player.speedMul = stats.speed;
  player.turnMul = stats.turn;
  player.cannons = stats.cannons;
  player.gunDmg = stats.gunDmg ?? 1;
  player.regenWait = stats.regenWait; // player-only self-repair boost (enemy repair in enemyTypes.js is separate)
  player.regenPct = stats.regenPct;
  player.reload = stats.reload;
  player.range = stats.range;
}

// Card text for one stat value; pass the matching `extra` value (gunDmg) too. CANNONS shows the average damage of
// one full broadside (guns × ball damage × gunDmg) so more AND heavier guns read as one short number on phones.
export function fmtStat(u, v, extra) {
  if (u.id === 'cannons') return `${Math.round(v * (BALL_DMG[0] + BALL_DMG[1]) / 2 * (extra || 1))} dmg`;
  return fmtMain(u, v);
}
function fmtMain(u, v) {
  if (u.pct) return u.stat === 'armor' ? `${Math.round(v * 100)}%` : `+${Math.round((v - 1) * 100)}%`;
  if (u.dec) return `${+v.toFixed(u.dec)}s`;
  return `${v}${u.unit}`;
}

// Cannon list for a broadside: the mesh's muzzles, repeated if the ship has more guns than modelled.
export function gunList(ship, side) {
  const m = ship.mesh.userData.muzzles[side];
  const n = ship.cannons || m.length;
  const lower=ship.mesh.userData.lowerMuzzles?.[side];
  if(ship.mesh.userData.stormFleet)return [...m.filter(g=>!g.userData?.boardingOpening),...(lower||[])];
  if(lower?.length){
    const upper=m.filter(g=>!g.userData?.boardingOpening);
    if(upper.length){
      const take=(row,count)=>Array.from({length:count},(_,i)=>row[count<row.length?(count>1?Math.round(i*(row.length-1)/(count-1)):row.length>>1):i%row.length]);
      const a=take(upper,Math.ceil(n/2)),b=take(lower,Math.floor(n/2));
      return a.flatMap((g,i)=>b[i]?[g,b[i]]:[g]);
    }
  }
  // The opened player deck still fires its existing volley count. Use only
  // actual surviving tips; if fewer than shots, their follow-up ripple
  // launches from those same real barrels, never from the removed slots.
  if(ship.mesh.userData.walkInfo?.lookoutClearance){
    const live=m.filter(g=>!g.userData?.boardingOpening);
    if(!live.length)return [];
    return n<live.length ? Array.from({length:n},(_,i)=>live[n>1?Math.round(i*(live.length-1)/(n-1)):live.length>>1])
      : Array.from({length:n},(_,i)=>live[i%live.length]);
  }
  // [Raul] player rows carry more barrels than guns (BANKSY: the old bow / stern chasers are side barrels now, visual only): the
  // volley keeps its n shots, launched from real barrel tips spread evenly along the deck row (first and last barrel included)
  const D = Math.min(m.length, ship.mesh.userData.deckGuns || 0);
  const original=n>0&&n<D
    ?Array.from({length:n},(_,i)=>m[n>1?Math.round(i*(D-1)/(n-1)):D>>1])
    :n<=m.length||!m.length?m.slice(0,Math.max(1,n)):Array.from({length:n},(_,i)=>m[i%m.length]);
  if(!original.some(g=>g?.userData?.boardingOpening))return original;
  const used=new Set(original.filter(g=>!g.userData?.boardingOpening)),usable=m.filter(g=>g&&!g.userData?.boardingOpening);
  if(!usable.length)return [];
  return original.map((g,i)=>{
    if(!g?.userData?.boardingOpening)return g;
    const next=usable.find(a=>!used.has(a))||usable[i%usable.length];
    used.add(next);
    return next;
  });
}

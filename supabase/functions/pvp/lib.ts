// PUMPFUN PIRATES · `pvp` Edge Function helpers. Read-only wallet sign-in (signMessage of plain text): nothing here
// ever builds, requests or relays a transaction.
import nacl from "npm:tweetnacl@1.0.3";
import bs58 from "npm:bs58@6.0.0";
import { SCUBA_CONFIG } from "./scuba.ts";
export { SCUBA_CONFIG } from "./scuba.ts";
import { PORTABLE_FISHING_CONFIG, FISHING_POLE_SKU, FISHING_POLE_PRICE } from "./fishing.ts";
export { PORTABLE_FISHING_CONFIG, FISHING_POLE_SKU, FISHING_POLE_PRICE } from "./fishing.ts";

// PvP upgrade cost by tier index (must match js/config.js pvpTierCost / HARBOR_*); TIER_COSTS = solo costs, used for tier counts
const HARBOR_GOLD_BASE = 5, HARBOR_SCALE_PER_LV = 0.137, HARBOR_KILLS = { base: 40, amp: 10, growth: 1.55 };

// Player-visible error text. SQL / RPC `why` values stay "not enough gold" (protocol); map only the HTTP `error` field.
export const playerError = (why?: string | null, fallback = "could not") =>
  why === "not enough gold" ? "not enough Booty" : (why || fallback);

export const PVP_TIER1_COST = 75; // level 1 of every track (js/config.js PVP_TIER1_COST)
export const pvpTierCost = (t: number) => t === 0 ? PVP_TIER1_COST : Math.round((HARBOR_KILLS.base + HARBOR_KILLS.amp * Math.pow(HARBOR_KILLS.growth, t)) * HARBOR_GOLD_BASE * (1 + HARBOR_SCALE_PER_LV * Math.min(7 * t, 42)) / 10) * 10;
export const TIER_COSTS: Record<string, number[]> = {
  hull: [20, 25, 70, 120, 180, 250], armor: [25, 30, 80, 130, 190, 260], sails: [25, 30, 80, 120, 170, 230],
  rudder: [20, 25, 65, 100, 145, 200], cannons: [30, 45, 80, 120, 165, 220, 280, 350], reload: [25, 30, 85, 135, 195, 270],
  range: [25, 30, 80, 120, 170, 230],
};
// HOLDER PERK (must match js/config.js HOLDER_*): >= HOLDER_MIN_TOKENS of either mint = holder. Read-only balance lookup.
export const HOLDER_MINTS: Record<string, string> = { sunk: "By1Nd4iQ3dwdfS6SSepg5PmMXifghR8skw3p2p6Bpump", ahoy: "39eBixffUCh2GqF8sEE9fZ1rqoeP2HxNsstN5X5ppump" };
export const HOLDER_MIN_TOKENS = 1, HOLDER_DAILY_GOLD = 100, HOLDER_CACHE_MS = 10 * 60 * 1000;
// sum of a wallet's balance of one mint via getTokenAccountsByOwner (jsonParsed). Throws on any RPC problem (callers fail closed).
export async function tokenBalance(rpc: string, owner: string, mint: string): Promise<number> {
  const r = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(6000),
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTokenAccountsByOwner", params: [owner, { mint }, { encoding: "jsonParsed", commitment: "confirmed" }] }) });
  if (!r.ok) throw new Error(`rpc ${r.status}`);
  const j = await r.json(); if (j.error || !Array.isArray(j.result?.value)) throw new Error("rpc error");
  return j.result.value.reduce((a: number, v: any) => a + (Number(v?.account?.data?.parsed?.info?.tokenAmount?.uiAmount) || 0), 0);
}
// LEGACY kill tiers (pre-shop, v101 and older): ONLY used to seed pvp_owned once for a pirate known before the island shop
// (index.ts devSync `known`) and to accept an equipped id. FROZEN at the old numbers on purpose: lowering them (the [prestige]
// GHOST 100 / FLAMING 200 kill goals below) must not hand out free skins. What makes a skin buyable is SHOP_ITEMS' goal.
// [v98] harbor-unlock skins (must match PVP_UNLOCK_SKINS in js/config.js): COMMODORE = 100 harbor boss kills
export const UNLOCK_SKINS: Record<string, { stat: "harborKills" | "bossKills"; need: number }> = { commodore: { stat: "bossKills", need: 100 } };
export const SKIN_KILLS: Record<string, number> = { classic: 0, blood: 10, seagreen: 25, midnight: 50, coral: 150, storm: 300, kraken: 600, golden: 1000, ghost: 1500, admiral: 2000, flaming: 2500, diamond: 5000 };
// [Emerly] BANKSY 8:37 PM "Just make them prestige 3 on": the five new hulls, GIVEN FREE at that prestige (PRESTIGE_SKINS below, pvp_owned
// grant like P1 GOLDEN / P2 DIAMOND). ONE table: mirror of js/newShipsTable.js (tests/newShips.test.mjs checks they match). NOT in
// SKIN_KILLS (that legacy seed table stays frozen: it would hand them out by kills).
export const NEW_SHIP_PRESTIGE: Record<string, number> = { opal: 3, leviathan: 4, celestial: 5, sunking: 6, poseidon: 7 };
// plausibility caps per save (anti-cheat is modest: the client is trusted for its own ship in v1)
// a rejected save does NOT move updated_at, so a big legit pickup goes through a few seconds later as the allowance grows
// [v92] valuePerMin 2500 -> 10000: harbor pay ×2 and holder gold ×2 (up to ×4 for a holder), same headroom as before
// [v94] valueBase 300 -> 2500: a harbor boss pile (up to 840 g, ×2 for holders = 1,680) lands in one save
// [v98] harbor AI kills share the AI-kill pace; harbor bosses come every 3-5 min (one at a time)
// [security H3] valuePerMin 10000 -> 3000, bossPerMin 1 -> 0.5. Real pace (lib.ts WAVES_GOLD notes + the BR payouts): a mid
// player banks ~155 gold / min, x2 harbor pay x2 holder = ~620 / min; the best sustained pace seen is ~1,900 / min. 3,000 / min
// stays above every real player; a bigger one-off (a 1,680 g holder boss pile) is DELAYED a few syncs, never lost (stepToward
// clamps, saveProblem's 422 is retried as the allowance grows). Harbor bosses come one at a time every 3-5 min = at most 0.33 / min.
// valueBase stays 2500 (one boss pile in a single wallet save).
export const CAPS = { valueBase: 2500, valuePerMin: 3000, killsBase: 2, killsPerMin: 8, deathsBase: 2, deathsPerMin: 15, bossBase: 2, bossPerMin: 0.5, batteryBase: 2, batteryPerMin: 10 };
// [cliff gold] BANKSY: 50 gold per cliff-cannon hit on a ship. Paid hits are counted (stats.batteryHits, never down) at most 1 per
// 5 s gun reload and 10 / min (client gate), checked here at 2 + 10 / min; each counted hit adds exactly BATTERY_GOLD to the gold allowance.
export const BATTERY_GOLD = 50;
export const batteryCap = (m: number) => CAPS.batteryBase + CAPS.batteryPerMin * m;
export const batteryDelta = (cur: Profile, next: Profile) => Math.max(0, (next.stats.batteryHits ?? 0) - (cur.stats.batteryHits ?? 0));

export const WALLET_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isWallet = (w: unknown): w is string => {
  if (typeof w !== "string" || !WALLET_RE.test(w)) return false;
  try { return bs58.decode(w).length === 32; } catch { return false; }
};
// [security H4] the sign-in text is now a Sign-In-With-Solana message bound to the page's domain: security.ts siwsMessage()

export function verifySignature(message: string, signatureB64: string, wallet: string): boolean {
  try {
    const sig = Uint8Array.from(atob(signatureB64), (c) => c.charCodeAt(0));
    const pub = bs58.decode(wallet);
    if (sig.length !== 64 || pub.length !== 32) return false;
    return nacl.sign.detached.verify(new TextEncoder().encode(message), sig, pub);
  } catch { return false; }
}

export type Profile = { gold: number; levels: Record<string, number>; skins: { owned: string[]; equipped: string }; gear?: Record<string, string>; stats: { kills: number; deaths: number; botKills: number; harborKills: number; bossKills: number; batteryHits?: number; prestige?: number }; prestige?: number };
const n = (x: unknown, hi: number) => Math.max(0, Math.min(hi, Math.floor(Number(x) || 0)));
export function cleanProfile(p: any): Profile {
  const o = p && typeof p === "object" ? p : {};
  const levels: Record<string, number> = {};
  for (const [id, c] of Object.entries(TIER_COSTS)) levels[id] = n(o.levels?.[id], c.length);
  const stats = { kills: n(o.stats?.kills, 1e7), deaths: n(o.stats?.deaths, 1e7), botKills: n(o.stats?.botKills, 1e7), harborKills: n(o.stats?.harborKills, 1e7), bossKills: n(o.stats?.bossKills, 1e7), batteryHits: n(o.stats?.batteryHits, 1e7) }; // [v98] unlock tracks; [cliff gold] paid cliff-gun hits
  // [v102] the island shop: owned skins come ONLY from pvp_owned (the handlers fill + check them: fitEquipped); here the
  // equipped id just has to be a known skin
  const eq = typeof o.skins?.equipped === "string" && (o.skins.equipped === "classic" || o.skins.equipped in SKIN_KILLS || o.skins.equipped in UNLOCK_SKINS || o.skins.equipped in NEW_SHIP_PRESTIGE) ? o.skins.equipped : "classic";
  // [prestige] the prestige level the client last saw (the server's pvp_prestige row decides; see stalePrestige)
  return { gold: n(o.gold, 10_000_000), levels, skins: { owned: [], equipped: eq }, stats, gear: cleanGear(o.gear), prestige: n(o.prestige, 100) } as Profile;
}
// total gold value held in a save: carried gold + what its upgrades cost (skins are cosmetic and also unlock in solo, so not counted)
export function value(p: Profile) {
  let v = p.gold;
  for (const [id, c] of Object.entries(TIER_COSTS)) for (let i = 0; i < Math.min(p.levels[id] || 0, c.length); i++) v += pvpTierCost(i);
  return v;
}
// Is going from `cur` to `next` plausible in `mins` minutes? Returns a reason string when not.
// [Emerly boosts] goldFind (0..0.10, the PET gold find from boostsFor) widens the gold pace by the same share (default 0 = unchanged)
export function saveProblem(cur: Profile, next: Profile, mins: number, goldFind = 0): string | null {
  const m = Math.max(0, Math.min(mins, 60)), gf = 1 + Math.max(0, Math.min(BOOST_CAPS.goldFind, Number(goldFind) || 0));
  const dbh = batteryDelta(cur, next); // a save without it (older client) keeps the stored count (keepCounters)
  if (dbh > batteryCap(m)) return "too many cliff cannon hits for the time";
  if (value(next) - value(cur) > CAPS.valueBase + CAPS.valuePerMin * gf * m + BATTERY_GOLD * dbh) return "Booty gained too fast";
  const dk = next.stats.kills - cur.stats.kills, dd = next.stats.deaths - cur.stats.deaths, db = next.stats.botKills - cur.stats.botKills;
  if (dk < 0 || dd < 0 || db < 0) return "K/D can't go down";
  if (dk > CAPS.killsBase + CAPS.killsPerMin * m || db > CAPS.killsBase + CAPS.killsPerMin * m) return "too many kills for the time";
  if (dd > CAPS.deathsBase + CAPS.deathsPerMin * m) return "too many deaths for the time";
  // [v98] unlock tracks (harbor AI / boss kills): never down (an older client that doesn't send them keeps the stored count, see
  // keepCounters), and no faster than the harbor can pay out
  const dh = next.stats.harborKills - cur.stats.harborKills, dbo = next.stats.bossKills - cur.stats.bossKills;
  if (dh > CAPS.killsBase + CAPS.killsPerMin * m) return "too many harbor kills for the time";
  if (dbo > CAPS.bossBase + CAPS.bossPerMin * m) return "too many boss kills for the time";
  return null;
}
// [v98] the unlock counters only ever go up: a save without them (pre-v98 client) or with a lower number keeps the stored one
export function keepCounters(cur: Profile, next: Profile): Profile {
  next.stats.harborKills = Math.max(cur.stats.harborKills, next.stats.harborKills);
  next.stats.bossKills = Math.max(cur.stats.bossKills, next.stats.bossKills);
  next.stats.batteryHits = Math.max(cur.stats.batteryHits ?? 0, next.stats.batteryHits ?? 0);
  return cleanProfile(next);
}

// ---------------- [v102] THE ISLAND SHOP (server copy; js/shopCatalog.js only draws the shop, THIS decides) ----------------
// Skins + pirate gear are bought with Battle Royale gold. Goals make an item BUYABLE (BANKSY): COMMODORE 100 harbor boss kills,
// GHOST 100 kills, FLAMING ("FIRE") 200 kills; [prestige] GOLDEN (P1) / DIAMOND (P2) are the free exceptions (given). Items not listed
// here (all pirate gear until its model shows on the v4 pirate: COMING SOON) can't be bought at all.
export const OWNER_MAIN = "dev:e191a32e15abea4f14355121";
// [owner-rights] BANKSY 11/30 (t2818u): BANKSY + Banksy 2 have the same owner rights (DB mirror: pvp_owner_ids / pvp_is_owner).
// Gold storage, the owner password lock and the group pot stay OWNER_MAIN-only.
export const OWNER_IDS: ReadonlySet<string> = new Set([OWNER_MAIN, "dev:15d779a5d1b426591c71332d", "dev:38e7d25d0ca10edf0231cf6d"]);
export type Goal = { stat: "kills" | "deaths" | "bossKills" | "harborKills" | "kd" | "prestige"; need: number }[];
export const SHOP_ITEMS: Record<string, { price: number; goal?: Goal }> = {
  "skin:blood": { price: 1000 }, "skin:seagreen": { price: 1600 }, "skin:midnight": { price: 2400 }, "skin:coral": { price: 3600 },
  "skin:storm": { price: 5000 }, "skin:kraken": { price: 8000 }, "skin:commodore": { price: 50000, goal: [{ stat: "bossKills", need: 100 }] },
  // [prestige] BANKSY: GOLDEN GALLEON = PRESTIGE 1, DIAMOND = PRESTIGE 2 (replace the 1,000 / 5,000 kill tiers), GHOST SHIP 100 kills,
  // FLAMING ("FIRE") 200 kills only (no K/D). GOLDEN / DIAMOND are GIVEN free on reaching that prestige (price 0; index.ts adds them to
  // pvp_owned on prestige + ownedSet counts them for anyone at that level). Anyone who already owns one keeps it (pvp_owned).
  "skin:golden": { price: 0, goal: [{ stat: "prestige", need: 1 }] }, "skin:ghost": { price: 100000, goal: [{ stat: "kills", need: 100 }] }, "skin:admiral": { price: 3000 },
  "skin:flaming": { price: 150000, goal: [{ stat: "kills", need: 200 }] },
  "skin:diamond": { price: 0, goal: [{ stat: "prestige", need: 2 }] },
  ...Object.fromEntries(Object.entries(NEW_SHIP_PRESTIGE).map(([id, lv]) => [`skin:${id}`, { price: 0, goal: [{ stat: "prestige", need: lv }] }])), // [Emerly] P3..P7 new hulls (given free)
  // [v108] pirate gear (Timothy's js/pirateGear.js + Raul's de13179 items). Goals checked server-side like COMMODORE.
  "gear:hat:bandana": { price: 150 }, "gear:hat:tricorn": { price: 400 }, "gear:hat:bicorne": { price: 1200 }, "gear:hat:crown": { price: 15000 }, "gear:hat:crown_imperial": { price: 25000 }, "gear:hat:helmet_hq": { price: 800 }, "gear:hat:mask_luchador": { price: 1500 },
  "gear:outfit:tank": { price: 150 }, "gear:outfit:tshirt": { price: 300 }, "gear:outfit:coat": { price: 1000 },
  "gear:outfit:shirt": { price: 300 }, "gear:outfit:suit": { price: 3000 }, "gear:outfit:singlet": { price: 600 },
  "gear:eyes:eyepatch": { price: 200 }, "gear:eyes:sunglasses": { price: 500 }, "gear:eyes:laser": { price: 3000 },
  "gear:parrot:parrot_green": { price: 2000 }, "gear:parrot:parrot_red": { price: 5000 },
  "gear:parrot:parrot_blue": { price: 8000 }, "gear:parrot:parrot_cockatoo": { price: 12000 },
  "gear:parrot:parrot_black": { price: 20000, goal: [{ stat: "kills", need: 1000 }] },
  "gear:parrot:parrot_gold": { price: 50000, goal: [{ stat: "bossKills", need: 50 }] },
  "gear:parrot:parrot_diamond": { price: 100000, goal: [{ stat: "kills", need: 5000 }] },
  "gear:hook:hook_iron": { price: 500 }, "gear:hook:hook_gold": { price: 2500 },
  "gear:leg:peg": { price: 1000 }, "gear:face:facepaint_retardio": { price: 350 },
  // [Timothy] CREW SHOP: crew versions of the real hats + clothes. PRICE RULE: = the player version (1:1). The crew uniform
  // (legacy crewhat bandana + crewoutfit tank IDs now render no hat + underwear) is free (GEAR_SLOTS first id). 'gear:crew*:<id>' fits the pvp_owned item check: no migration.
  "gear:crewhat:tricorn": { price: 400 }, "gear:crewhat:bicorne": { price: 1200 }, "gear:crewhat:crown": { price: 15000 }, "gear:crewhat:crown_imperial": { price: 25000 }, "gear:crewhat:helmet_hq": { price: 800 },
  // [v6-store-clothes] crew extras cost exactly the player price (CREW SHOP 1:1 rule)
  "gear:crewbeard:beard_moustache": { price: 400 }, "gear:crewbeard:beard_forked": { price: 900 }, "gear:crewbeard:beard_black": { price: 2500 }, "gear:crewface:facepaint_retardio": { price: 350 }, "gear:crewcape:cape_tattered": { price: 800 }, "gear:crewcape:cape_captain": { price: 2000 }, "gear:crewcape:cape_royal": { price: 8000 }, "gear:crewboots:boots_buckle": { price: 350 }, "gear:crewboots:boots_cavalier": { price: 1000 }, "gear:crewboots:boots_gold": { price: 3000 }, "gear:crewboots:boots_classic": { price: 150 }, "gear:crewboots:sandals": { price: 120 }, "gear:crewboots:shoes_buckle": { price: 250 }, "gear:crewboots:boots_sea": { price: 300 }, "gear:crewpants:classic_pants": { price: 150 }, "gear:crewpants:canvas_pants": { price: 250 }, "gear:crewpants:sailor_trousers": { price: 300 }, "gear:crewpants:leather_breeches": { price: 400 },
  "gear:crewoutfit:tshirt": { price: 300 }, "gear:crewoutfit:coat": { price: 1000 }, "gear:crewoutfit:shirt": { price: 300 }, "gear:crewoutfit:suit": { price: 3000 }, "gear:crewoutfit:singlet": { price: 600 },
  // [Timothy] WEAPON STORE: cosmetic swords (SWORD PIT) + muskets (MUSKET RANGE), BANKSY's prices + goals; the rusty cutlass + rusty
  // flintlock are free (GEAR_SLOTS.sword[0] / .musket[0]). Pit / range KOs never reach pvp_claim_kill, so they can't feed these goals.
  "gear:sword:cutlass": { price: 1500 }, "gear:sword:rapier": { price: 4000 }, "gear:sword:bone": { price: 12000 },
  "gear:sword:sabre_gilded": { price: 25000, goal: [{ stat: "bossKills", need: 25 }] },
  "gear:sword:blade_gold": { price: 75000, goal: [{ stat: "kills", need: 2000 }] },
  // [musket-levels] BANKSY t2084u: the MUSKET SHOP sells only NAVY + BLUNDERBUSS (LV 1); BRASS DRAGOON + BONE MUSKET are chest finds now
  // (invCatalog MUSKET_FIND_MODELS). Owners keep theirs (pvp_owned untouched, GEAR_SLOTS still lets them equip).
  "gear:musket:navy": { price: 2000 }, "gear:musket:blunder": { price: 5000 },
  "gear:musket:blunder_gold": { price: 75000, goal: [{ stat: "kills", need: 2000 }] },
  // [Emerly musket-upgrades] MUSKET UPGRADES (BANKSY 2:52 PM "just add it"): 3 tracks x 3 tiers, = js/musketUpgrades.js MUSK_TRACKS. pvp_owned rows, no migration.
  "gear:muskupg:reload1": { price: 1000 }, "gear:muskupg:reload2": { price: 3000 }, "gear:muskupg:reload3": { price: 8000 },
  "gear:muskupg:range1": { price: 1000 }, "gear:muskupg:range2": { price: 3000 }, "gear:muskupg:range3": { price: 8000 },
  "gear:muskupg:acc1": { price: 1000 }, "gear:muskupg:acc2": { price: 3000 }, "gear:muskupg:acc3": { price: 8000 },
  // [Raul shop items 2] PROPOSED prices (BANKSY OKs them; mirror js/shopCatalog.js). [shop-boosts] they now have BOOSTS entries (below).
  "gear:beard:beard_moustache": { price: 400 }, "gear:beard:beard_forked": { price: 900 }, "gear:beard:beard_black": { price: 2500 }, "gear:ears:earring_hoop": { price: 250 }, "gear:ears:earring_double": { price: 600 }, "gear:ears:earring_skull": { price: 1200 }, "gear:teeth:tooth_gold": { price: 300 }, "gear:teeth:grill_gold": { price: 1500 }, "gear:teeth:grill_diamond": { price: 6000 }, "gear:boots:boots_buckle": { price: 350 }, "gear:boots:boots_cavalier": { price: 1000 }, "gear:boots:boots_gold": { price: 3000 },
  // [V6 store] BANKSY-OK'd prices (Nov 4): Clothing Store pants + shoes (mirror js/shopCatalog.js)
  "gear:boots:sandals": { price: 120 }, "gear:boots:boots_classic": { price: 150 }, "gear:boots:shoes_buckle": { price: 250 }, "gear:boots:boots_sea": { price: 300 },
  "gear:pants:classic_pants": { price: 150 }, "gear:pants:canvas_pants": { price: 250 }, "gear:pants:sailor_trousers": { price: 300 }, "gear:pants:leather_breeches": { price: 400 }, "gear:cape:cape_tattered": { price: 800 }, "gear:cape:cape_captain": { price: 2000 }, "gear:cape:cape_royal": { price: 8000 }, "gear:parrot:pet_cat": { price: 3000 }, "gear:parrot:pet_monkey": { price: 4000 }, "gear:parrot:pet_cat_black": { price: 6000 }, "gear:parrot:pet_chimp": { price: 5000 }, "gear:parrot:pet_gorilla": { price: 8000 }, "gear:parrot:pet_gorilla_white": { price: 15000 }, "gear:parrot:pet_tiger": { price: 12000 } /* [Raul items redo 2] PROPOSED */, "gear:leg:peg_gold": { price: 30000 }, "gear:leg:peg_kraken": { price: 45000 }, "gear:leg:peg_ghost": { price: 60000 } /* [Raul pegs 2] PROPOSED, not OK'd yet */, "gear:flag:flag_cutlass": { price: 1000 }, "gear:flag:flag_red": { price: 2500 }, "gear:flag:flag_gold": { price: 7500 }, "gear:figure:fig_mermaid": { price: 5000 }, "gear:figure:fig_kraken": { price: 9000 }, "gear:figure:fig_lion": { price: 15000 },
  // [privateers-scuba] 11 independent cosmetic Privateers pieces (4 coats, 4 hats, 3 trims; shared with crew for free once owned) + Scuba Kit (120s air, resets on surface)
  "gear:outfit:privateer_admiral": { price: 2500 }, "gear:outfit:privateer_jade": { price: 1500 }, "gear:outfit:privateer_cinder": { price: 1800 }, "gear:outfit:privateer_pearl": { price: 2200 },
  "gear:hat:privateer_bicorne": { price: 1400 }, "gear:hat:privateer_cavalier": { price: 1800 }, "gear:hat:privateer_skull": { price: 2200 }, "gear:hat:privateer_headdress": { price: 2500 },
  "gear:trim:privateer_belt": { price: 600 }, "gear:trim:privateer_chain": { price: 1200 }, "gear:trim:privateer_sash": { price: 800 },
  "gear:scuba:scuba_kit": { price: 3500 },
  // [gilly-portable-fishing] Gilly's Fishing Pole: 1,500 Booty (BANKSY approved), captain-only utility slot `rod` (no crewrod, no stat boosts)
  "gear:rod:fishing_pole": { price: FISHING_POLE_PRICE },
};
export const SHOP_SKINS = Object.keys(SHOP_ITEMS).filter((k) => k.startsWith("skin:")).map((k) => k.slice(5));
// [privateers-scuba] Versioned server shop capability & active SKU contract (read by shop_state / dev_sync / acct_sync).
export const SHOP_CATALOG_VERSION = 2;
export const SHOP_CATALOG_TAG = "privateers-scuba-v1";
export const PRIVATEERS_SKUS = [
  "gear:outfit:privateer_admiral", "gear:outfit:privateer_jade", "gear:outfit:privateer_cinder", "gear:outfit:privateer_pearl",
  "gear:hat:privateer_bicorne", "gear:hat:privateer_cavalier", "gear:hat:privateer_skull", "gear:hat:privateer_headdress",
  "gear:trim:privateer_belt", "gear:trim:privateer_chain", "gear:trim:privateer_sash",
] as const;
export const SCUBA_SKUS = ["gear:scuba:scuba_kit"] as const;
export const FISHING_POLE_SKUS = [FISHING_POLE_SKU] as const;
export function shopCatalogView() {
  const items: Record<string, { price: number; goal?: Goal }> = {};
  for (const [k, v] of Object.entries(SHOP_ITEMS)) {
    if (k.startsWith("gear:parrot:") && k !== "gear:parrot:parrot_green") continue;
    items[k] = v.goal ? { price: v.price, goal: v.goal } : { price: v.price };
  }
  return {
    version: SHOP_CATALOG_VERSION,
    tag: SHOP_CATALOG_TAG,
    collections: { privateers: true, scuba: true, fishing_pole: true },
    items,
    slots: { trim: GEAR_SLOTS.trim, crewtrim: GEAR_SLOTS.crewtrim, scuba: GEAR_SLOTS.scuba, rod: GEAR_SLOTS.rod },
    scuba: SCUBA_CONFIG,
    portableFishing: PORTABLE_FISHING_CONFIG,
    crewOutfitTone:true, // only means the separate optional API exists
  };
}
export const GEAR_SLOTS: Record<string, string[]> = { hat: ["none", "bandana", "tricorn", "bicorne", "crown", "crown_imperial", "helmet_hq", "mask_luchador", "privateer_bicorne", "privateer_cavalier", "privateer_skull", "privateer_headdress"], outfit: ["shirtless", "tank", "tshirt", "coat", "shirt", "suit", "singlet", "privateer_admiral", "privateer_jade", "privateer_cinder", "privateer_pearl"], eyes: ["plain", "eyepatch", "sunglasses", "laser"],
  parrot: ["none", "parrot_green", "parrot_red", "parrot_gold", "parrot_blue", "parrot_cockatoo", "parrot_black", "parrot_diamond", "pet_monkey", "pet_cat", "pet_cat_black", "pet_chimp", "pet_gorilla", "pet_gorilla_white", "pet_tiger"], hook: ["none", "hook_iron", "hook_gold"],
  leg: ["none", "peg", "peg_gold", "peg_kraken", "peg_ghost"], face: ["none", "facepaint_retardio"],
  // [Raul shop items 2] new slots (a row without them = none). APPEND-ONLY. The OWNER owns every id here (ownedLists).
  beard: ["none", "beard_moustache", "beard_forked", "beard_black"], ears: ["none", "earring_hoop", "earring_double", "earring_skull"], teeth: ["none", "tooth_gold", "grill_gold", "grill_diamond"], boots: ["none", "boots_buckle", "boots_cavalier", "boots_gold", "boots_classic", "sandals", "shoes_buckle", "boots_sea"], cape: ["none", "cape_tattered", "cape_captain", "cape_royal"], flag: ["none", "flag_cutlass", "flag_red", "flag_gold"], figure: ["none", "fig_mermaid", "fig_kraken", "fig_lion"],
  // [Timothy] CREW SHOP: the crew's OWN loadout (stored in the same gear jsonb: gear.crewhat / gear.crewoutfit; a row without them =
  // the free uniform, ids[0]). The crew no longer copy the captain's hat + clothes. APPEND-ONLY (js/crewLoadout.js CREW_SLOTS).
  // [V6 store] PANTS (APPEND-ONLY, mirrors js/pvpSave.js). The V6 bodies are barefoot in white underwear by default.
  pants: ["none", "classic_pants", "canvas_pants", "sailor_trousers", "leather_breeches"],
  crewhat: ["bandana", "tricorn", "bicorne", "crown", "crown_imperial", "helmet_hq", "privateer_bicorne", "privateer_cavalier", "privateer_skull", "privateer_headdress"], crewoutfit: ["tank", "tshirt", "coat", "shirt", "suit", "singlet", "tanktop", "privateer_admiral", "privateer_jade", "privateer_cinder", "privateer_pearl"],
  // [privateers-scuba] Independent waist/chest trim (one at a time, shared with crew via CREW_BASE.crewtrim) + independent scuba slot (no crewscuba)
  trim: ["none", "privateer_belt", "privateer_chain", "privateer_sash"], crewtrim: ["none", "privateer_belt", "privateer_chain", "privateer_sash"], scuba: ["none", "scuba_kit"],
  // [gilly-portable-fishing] Independent captain-only fishing rod slot (no crewrod)
  rod: ["none", "fishing_pole"],
  // [v6-store-clothes] the crew's own beard / face paint / cape / shoes / pants (APPEND-ONLY, js/crewLoadout.js CREW_SLOTS)
  crewbeard: ["none", "beard_moustache", "beard_forked", "beard_black"], crewface: ["none", "facepaint_retardio"], crewcape: ["none", "cape_tattered", "cape_captain", "cape_royal"], crewboots: ["none", "boots_buckle", "boots_cavalier", "boots_gold", "boots_classic", "sandals", "shoes_buckle", "boots_sea"], crewpants: ["none", "classic_pants", "canvas_pants", "sailor_trousers", "leather_breeches"], creweyes: ["plain", "eyepatch", "sunglasses", "laser"],
  // [Timothy] WEAPON STORE sword + musket (a row without them = the free rusty cutlass / flintlock). APPEND-ONLY (js/onfoot/swords.js).
  sword: ["rusty", "cutlass", "rapier", "bone", "sabre_gilded", "blade_gold"], musket: ["rusty", "navy", "blunder", "dragoon", "bone", "blunder_gold"] }; // equip validation (owned or free). The OWNER owns every id here automatically (index.ts ownedLists + fitEquipped(owner)).
// [V6 store] LEGACY GRANT: every pirate whose server row existed before V6 went live (row updated_at < V6_SINCE) owned the v5 painted
// pants + boots, so they get CLASSIC PANTS + CLASSIC BOOTS (pvp_owned source 'v6legacy', price 0). ADD-only upsert = idempotent.
// Set the V6_SINCE env var to the V6 release time when deploying (fallback below). The client equips them once (js/pvpSave.js v6Legacy).
export const V6_LEGACY = ["gear:pants:classic_pants", "gear:boots:boots_classic"];
export const v6LegacyDue = (updatedAt: string | null | undefined, since: string) => !!updatedAt && Date.parse(updatedAt) < Date.parse(since);
export const SEED_GOLD_CAP = 5000; // [security H3] was 25000. First server copy of a device save: gold above this is released at the normal earning pace (stepToward)
const statOf = (st: Profile["stats"], k: string) => k === "kd" ? st.kills / Math.max(1, st.deaths) : Math.max(0, Number((st as any)[k]) || 0);
export const goalMet = (goal: Goal | undefined, st: Profile["stats"]) => !goal || goal.every((g) => statOf(st, g.stat) >= g.need);
export const HAT_COLORS = 12; // [v105] free hat colour pick: 0 = the hat's default, 1..12 = Timothy's HAT_SWATCHES
export function cleanGear(g: any): Record<string, any> { const o: Record<string, any> = {};
  for (const [s, ids] of Object.entries(GEAR_SLOTS)) o[s] = typeof g?.[s] === "string" && ids.includes(g[s]) ? g[s] : ids[0];
  const h = Math.floor(Number(g?.hatColor)); o.hatColor = Number.isFinite(h) && h >= 0 && h <= HAT_COLORS ? h : 0;
  const ch = Math.floor(Number(g?.crewhatColor)); if (Number.isFinite(ch) && ch > 0 && ch <= HAT_COLORS) o.crewhatColor = ch; for (const k of ['crewcapeColor', 'crewpantsColor', 'crewbootsColor']) { const cc = Math.floor(Number(g?.[k])); if (Number.isFinite(cc) && cc > 0 && cc <= 7) o[k] = cc; }   /* [v6-store-clothes] the crew's free cape colour (additive) */ if (g?.v6legacy === 1 || g?.v6legacy === 2) o.v6legacy = g.v6legacy; return o; }   // [V6 store] client legacy-grant marker // [Raul gear colours] the crew's free hat colour (additive: only when picked; js/crewLoadout.js)
// owned list -> the equipped skin / gear a save may keep (free defaults always ok)
// [v6-store-clothes] crew slot -> the player item it reuses (CREW ROOM dress-up: owning the item = your crew can wear it, never sold twice)
export const CREW_BASE: Record<string, string> = { crewhat: "hat", crewoutfit: "outfit", crewtrim: "trim", crewbeard: "beard", crewface: "face", crewcape: "cape", crewboots: "boots", crewpants: "pants", creweyes: "eyes" };
// crewoutfit "tank" remains the free shirtless alias. Appended "tanktop" is the real tank top; ownership is the player item outfit:tank.
export const CREW_PLAYER_ID: Record<string, string> = { tanktop: "tank" };
const crewOwnedKey = (s: string, id: string) => `gear:${CREW_BASE[s]}:${CREW_PLAYER_ID[id] || id}`;
// [gilly-portable-fishing] Validate a shop_equip request (slot+id or item key) against GEAR_SLOTS / SHOP_SKINS + ownership.
export type EquipResolution =
  | { ok: true; kind: "skin"; id: string; unequip: boolean }
  | { ok: true; kind: "gear"; slot: string; id: string; unequip: boolean }
  | { ok: false; status: 400 | 403; error: string };

export function resolveEquipRequest(
  b: Record<string, unknown>,
  owned: Set<string>,
  owner: boolean,
): EquipResolution {
  let slot = typeof b.slot === "string" ? b.slot : "";
  let id = typeof b.id === "string" ? b.id : "";
  const rawItem = typeof b.item === "string" ? b.item : "";
  if (rawItem && (!slot || !id)) {
    const sm = /^skin:([a-z0-9_]{2,24})$/.exec(rawItem);
    const gm = /^gear:([a-z]{2,12}):([a-z0-9_]{2,24})$/.exec(rawItem);
    if (sm) { slot = "skin"; id = sm[1]; }
    else if (gm) { slot = gm[1]; id = gm[2]; }
    else return { ok: false, status: 400, error: "unknown item" };
  }
  if (slot === "skin") {
    if (id === "classic") return { ok: true, kind: "skin", id: "classic", unequip: true };
    if (!SHOP_SKINS.includes(id)) return { ok: false, status: 400, error: "unknown item" };
    if (!owner && !owned.has("skin:" + id)) return { ok: false, status: 403, error: "not owned" };
    return { ok: true, kind: "skin", id, unequip: false };
  }
  const ids = GEAR_SLOTS[slot];
  if (!ids || !ids.includes(id)) return { ok: false, status: 400, error: "unknown item" };
  if (id === ids[0]) return { ok: true, kind: "gear", slot, id, unequip: true };
  const key = CREW_BASE[slot] ? crewOwnedKey(slot, id) : `gear:${slot}:${id}`;
  if (!owner && !owned.has(key)) return { ok: false, status: 403, error: "not owned" };
  return { ok: true, kind: "gear", slot, id, unequip: false };
}

export function fitEquipped(p: Profile, owned: Set<string>, owner: boolean) {
  const eq = p.skins.equipped; p.skins.equipped = eq === "classic" || owner || owned.has("skin:" + eq) ? eq : "classic";
  const g = cleanGear((p as any).gear); for (const [s, ids] of Object.entries(GEAR_SLOTS)) if (g[s] !== ids[0] && !owner && !owned.has(`gear:${s}:${g[s]}`) && !(CREW_BASE[s] && owned.has(crewOwnedKey(s, g[s])))) g[s] = ids[0]; // hatColor is free // [v6-store-clothes] CREW ROOM: a crew slot may wear any item you own (or tanktop via outfit:tank)
  (p as any).gear = g; return p;
}

// ---------------- [v103] WAVES PAYS GOLD FROM SCORE (BANKSY) ----------------
// banked gold = round(16 * sqrt(score)), at most 6,000 a run (x2 holder / owner, like every earned gold); 30,000 base gold a day max.
// Tuned on the real Waves board (scores vs run length) to land near the BR pace (~9.3k gold / hour for a mid player = ~155 / min):
// 3 min run ~1,000 pts -> 500 (~150/min) · 7 min ~2,800 -> 840 (~127/min) · 11 min ~13,000 -> 1,825 (~166/min)
// 27 min ~27,000 -> 2,620 (~98/min) · 33 min ~55,000 -> 3,766 (~114/min) · 38 min ~88,000 -> 4,736 (~126/min). sqrt = diminishing returns.
// [v330] BANKSY t1753u: "not gain the gold had at end of waves but give them 100 per wave": Storm Hunt pays a flat 100 gold per wave
// reached (was 16 x sqrt(score)); the run's own gold only buys that run's upgrades. wavesProblem still caps the wave count by the
// SERVER-timed run length (wave <= 2 + elapsed / 15), so minRunS drops 20 -> 5 s and a genuine short wave 1-2 run still pays.
export const WAVES_GOLD = { perWave: 100, cap: 6000, dayCap: 30000, minRunS: 5, maxRunH: 6 };
export const wavesGold = (wave: number) => Math.min(WAVES_GOLD.cap, Math.max(0, Math.floor(Number(wave) || 0)) * WAVES_GOLD.perWave);
// the leaderboard's own limits (schema.sql: score <= 1,000,000, wave <= 500, sunk <= duration / 5) + a score pace no real run
// reaches (best runs: ~50 points / s), against the SERVER-measured run length
export function wavesProblem(score: number, wave: number, sunk: number, elapsed: number): string | null {
  if (!(score >= 0 && score <= 1_000_000 && wave >= 0 && wave <= 500 && sunk >= 0 && sunk <= 5000)) return "bad run";
  if (sunk > Math.max(1, elapsed / 5)) return "too many sinks for the time";
  if (score > 500 + 75 * elapsed) return "score too fast";
  if (wave > 2 + elapsed / 15) return "waves too fast";
  return null;
}

// ---------------- [v105] TREASURE MAPS (BANKSY) ----------------
// dig spots (js/island/foot.js DIGS ids; 'cave' = the Skull Peak treasure cave, legendary maps only). APPEND-ONLY.
// [island-rework] now GENERATED from the shared registry js/island/digSpots.js (tools/gen_digspots.mjs -> ./digSpots.ts); same values as before:
// MAP_SPOTS = dig1..dig6, MAP_SPOTS_ALL = dig1..dig6 + cave. New island spots are registered OFF until each area ships.
export { MAP_SPOTS, MAP_SPOTS_ALL } from "./digSpots.ts";

// ---------------- [Emerly] ITEM SKILL BOOSTS (BANKSY, Nov 3; plan timothy-boosts/PLAN.md). ADDITIVE: no migration. ----------------
// Server copy of js/boosts.js BOOSTS (tests/boosts_test.mjs checks the two tables match). Boosts = equipped gear ∩ pvp_owned
// (the owner owns everything, still CAPPED). The server applies GOLD FIND to the gold it pays (waves_claim) and widens the save
// pace check by it; combat boosts ride the same trust as upgrade levels (the client runs its own ship).
export const BOOST_CAPS: Record<string, number> = { reload: 0.06, hp: 0.05, range: 0.05, dmg: 0.04, turn: 0.04, speed: 0.05, regen: 0.08, goldFind: 0.25, digLuck: 0.15, swordHit: 0.04, musketHit: 0.05, sell: 0.40 };
// [Raul items redo 2] PET SELL BONUS (BANKSY 11:29 AM, PROPOSED): the gold the game pays when it SELLS for you (a chest item you already
// own -> CHEST_DUP_SHARE of its price) x (1 + sell), sell clamped to its cap. Before the holder x2 (the SQL doubles it, like the dig gold).
export const sellGold = (base: number, sell = 0) => Math.round(Math.max(0, Number(base) || 0) * (1 + Math.max(0, Math.min(BOOST_CAPS.sell, Number(sell) || 0))));
const BOOST_COMBAT = ["reload", "hp", "range", "dmg", "turn", "speed", "regen"];
export const BOOST_COMBAT_CAP = 0.30;
export const BOOSTS: Record<string, Record<string, number>> = {
  "hat:bandana": { reload: 0.01 }, "hat:tricorn": { reload: 0.02 }, "hat:helmet_hq": { reload: 0.03 }, "hat:bicorne": { reload: 0.04 },
  "hat:crown": { reload: 0.05 }, "hat:crown_imperial": { reload: 0.06 },
  "outfit:tank": { hp: 0.01 }, "outfit:tshirt": { hp: 0.02 }, "outfit:shirt": { hp: 0.02 }, "outfit:coat": { hp: 0.03 }, "outfit:suit": { hp: 0.05 },
  "eyes:eyepatch": { range: 0.02 }, "eyes:sunglasses": { range: 0.03 }, "eyes:laser": { range: 0.05 },
  "hook:hook_iron": { dmg: 0.02 }, "hook:hook_gold": { dmg: 0.04 },
  "leg:peg": { turn: 0.04 },
  "face:facepaint_retardio": { speed: 0.02 },
  "crewhat:tricorn": { speed: 0.01 }, "crewhat:helmet_hq": { speed: 0.015 }, "crewhat:bicorne": { speed: 0.02 }, "crewhat:crown": { speed: 0.03 }, "crewhat:crown_imperial": { speed: 0.035 },
  "crewoutfit:tshirt": { regen: 0.03 }, "crewoutfit:shirt": { regen: 0.03 }, "crewoutfit:coat": { regen: 0.05 }, "crewoutfit:suit": { regen: 0.08 },
  // parrots: [parrot levels] boost = the equipped bird's LEVEL (parrotBoost), color is cosmetic
  // [shop-boosts] Raul's shop items 2 + special pegs (mirror js/boosts.js)
  "beard:beard_moustache": { regen: 0.01 }, "beard:beard_forked": { regen: 0.02 }, "beard:beard_black": { regen: 0.03 },
  "ears:earring_hoop": { range: 0.01 }, "ears:earring_double": { range: 0.015 }, "ears:earring_skull": { range: 0.02 },
  "teeth:tooth_gold": { goldFind: 0.01 }, "teeth:grill_gold": { goldFind: 0.02 }, "teeth:grill_diamond": { goldFind: 0.03 },
  "boots:boots_buckle": { speed: 0.01 }, "boots:boots_cavalier": { speed: 0.015 }, "boots:boots_gold": { speed: 0.02 },
  // [V6 store] Clothing Store shoes = SPEED, pants = HP (the existing boots / toughness stats), scaled by price, under the cheapest boots
  "boots:sandals": { speed: 0.003 }, "boots:boots_classic": { speed: 0.004 }, "boots:shoes_buckle": { speed: 0.006 }, "boots:boots_sea": { speed: 0.008 },
  "pants:classic_pants": { hp: 0.004 }, "pants:canvas_pants": { hp: 0.006 }, "pants:sailor_trousers": { hp: 0.008 }, "pants:leather_breeches": { hp: 0.01 },
  "cape:cape_tattered": { hp: 0.01 }, "cape:cape_captain": { hp: 0.02 }, "cape:cape_royal": { hp: 0.04 },
  // [Raul items redo 2] PROPOSED (BANKSY 11:29 AM "make pets be good boost on sells"): each ground pet its own SELL BONUS up the price ladder (mirror js/boosts.js); the old three keep their gold find
  "parrot:pet_cat": { sell: 0.10, goldFind: 0.025 }, "parrot:pet_monkey": { sell: 0.15, goldFind: 0.03 }, "parrot:pet_chimp": { sell: 0.20 },
  "parrot:pet_cat_black": { sell: 0.25, goldFind: 0.035 }, "parrot:pet_gorilla": { sell: 0.30 }, "parrot:pet_tiger": { sell: 0.35 }, "parrot:pet_gorilla_white": { sell: 0.40 },
  "flag:flag_cutlass": { reload: 0.01 }, "flag:flag_red": { reload: 0.02 }, "flag:flag_gold": { reload: 0.03 },
  "figure:fig_mermaid": { dmg: 0.02 }, "figure:fig_kraken": { dmg: 0.03 }, "figure:fig_lion": { dmg: 0.04 },
  "leg:peg_gold": { turn: 0.04, speed: 0.01 }, "leg:peg_kraken": { turn: 0.04, speed: 0.015 }, "leg:peg_ghost": { turn: 0.04, speed: 0.02 },
  // swords + muskets: their OWN on-foot hit rate (BANKSY 5:29 PM), never ship stats. They count once GEAR_SLOTS has sword / musket.
  "sword:cutlass": { swordHit: 0.01 }, "sword:rapier": { swordHit: 0.015 }, "sword:bone": { swordHit: 0.02 }, "sword:sabre_gilded": { swordHit: 0.03 }, "sword:blade_gold": { swordHit: 0.04 },
  "musket:navy": { musketHit: 0.01 }, "musket:blunder": { musketHit: 0.02 }, "musket:dragoon": { musketHit: 0.03 }, "musket:bone": { musketHit: 0.04 }, "musket:blunder_gold": { musketHit: 0.05 },
};
const r4 = (v: number) => Math.round(v * 10000) / 10000;
// [parrot levels] mirror js/boosts.js parrotBoost (levels stack: LV10 has every unlock)
export function parrotBoost(lv: unknown): Record<string, number> {
  const l = Math.max(0, Math.min(10, Math.floor(Number(lv) || 0))), b: Record<string, number> = { goldFind: 0.02 + 0.015 * l };
  if (l >= 3) b.digLuck = 0.015 * l;
  if (l >= 6) b.sell = 0.02 + 0.02 * (l - 6);
  if (l >= 10) { b.swordHit = 0.02; b.musketHit = 0.02; }
  for (const k of Object.keys(b)) b[k] = r4(b[k]); return b;
}
// gear (any shape: cleaned here) + the pvp_owned set ('gear:slot:id') -> capped boosts. Never throws.
export function boostsFor(gear: unknown, owned: Set<string>, owner: boolean, parrotLv = 0): Record<string, number> {
  const g = cleanGear(gear), raw: Record<string, number> = Object.fromEntries(Object.keys(BOOST_CAPS).map((k) => [k, 0]));
  for (const [slot, id] of Object.entries(g)) {
    const b = typeof id !== "string" ? undefined : slot === "parrot" && id.startsWith("parrot_") ? parrotBoost(parrotLv) : BOOSTS[`${slot}:${id}`]; if (!b) continue;
    if (!owner && !owned.has(`gear:${slot}:${id}`)) continue;
    for (const [k, v] of Object.entries(b)) raw[k] += v;
  }
  const out: Record<string, number> = {}; for (const [k, cap] of Object.entries(BOOST_CAPS)) out[k] = Math.min(raw[k], cap);
  const combat = BOOST_COMBAT.reduce((a, k) => a + out[k], 0);
  if (combat > BOOST_COMBAT_CAP) { const f = BOOST_COMBAT_CAP / combat; for (const k of BOOST_COMBAT) out[k] *= f; }
  for (const k of Object.keys(out)) out[k] = r4(out[k]);
  out.combat = r4(Math.min(BOOST_COMBAT_CAP, combat)); out.ver = 1;
  return out;
}
// ---------------- [prestige] PRESTIGE (BANKSY: "Add ability to prestige when max out ship") ----------------
// Every upgrade track at its top level -> PRESTIGE: the level goes up by one (pvp_prestige, migration 031) and ONLY the ship upgrades
// go back to base. PRESTIGE_MAX = the top level of each track (= TIER_COSTS lengths = js/upgrades.js tiers).
export const PRESTIGE_MAX: Record<string, number> = Object.fromEntries(Object.entries(TIER_COSTS).map(([k, c]) => [k, c.length]));
export const maxedLevels = (lv: Record<string, number>) => Object.entries(PRESTIGE_MAX).every(([k, m]) => (Number(lv?.[k]) || 0) >= m);
// a save from a device that has not seen the latest prestige (its `prestige` is lower than the server's) may not bring its old
// upgrade levels back: true = ignore that save's levels (keep the server's). Older clients send no prestige (= 0): fine at 0.
// [prestige] BANKSY: the skins a prestige level GIVES (mirror: js/prestige.js PRESTIGE_REWARDS). Only ever ADDED to pvp_owned.
export const PRESTIGE_SKINS: Record<number, string> = { 1: "skin:golden", 2: "skin:diamond", ...Object.fromEntries(Object.entries(NEW_SHIP_PRESTIGE).map(([id, lv]) => [lv, `skin:${id}`])) }; // [Emerly] + P3..P7 the new hulls
export const prestigeSkins = (lv: number) => Object.entries(PRESTIGE_SKINS).filter(([n]) => (Number(lv) || 0) >= Number(n)).map(([, it]) => it);
export const stalePrestige = (sent: number | undefined, server: number) => server > 0 && (Number(sent) || 0) < server;
// ---------------- [inventory] NPC SALES (Fish Stand + Antiques): ONE payout path ----------------
// gold = base price (SQL pvp_inv_prices) x qty x sellMultiplier. The multiplier = 1 + boosts.sell from the SERVER's own gear + ownership
// rows (index.ts boostsOf, the same read map_dig uses), so Raul's pet SELL bonus plugs in by adding `sell` to the boosts; until that lands
// there is no `sell` field and the multiplier is 1.0. SQL clamps it again to [1.0, 1.40]; the payout itself has NO cap (BANKSY 11:40).
// The player Marketplace never calls this (no bonus on trades).
export const SELL_MULT_MIN = 1.0, SELL_MULT_MAX = 1.4;
export function sellMultiplier(boosts: unknown): number {
  const s = Number((boosts as Record<string, unknown> | null | undefined)?.sell);
  if (!Number.isFinite(s) || s <= 0) return 1.0;
  return Math.min(SELL_MULT_MAX, Math.max(SELL_MULT_MIN, 1 + s));
}
type Rpc = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: any; error: any }> };
export async function sellItem(db: Rpc, pid: string, item: string, qty: number, shop: "fish" | "antiques", boosts: () => unknown | Promise<unknown>) {
  let b: unknown = null; try { b = await boosts(); } catch { b = null; }   // no boosts (or an error reading them) = 1.0, never a failed sale
  const mult = sellMultiplier(b);
  const { data, error } = await db.rpc("pvp_inv_sell", { p_player: pid, p_item: item, p_qty: qty, p_shop: shop, p_mult: mult });
  if (error) throw error;
  return { ...(data || {}), mult_sent: mult };
}

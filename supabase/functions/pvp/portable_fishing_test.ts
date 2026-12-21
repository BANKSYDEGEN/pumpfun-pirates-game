// [gilly-portable-fishing] Deno backend tests for Fishing Pole SKU, shop_equip, catalog v2,
// portable fishing water/movement/submersion validation, signed bite ticket security, and legacy dock compatibility.
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  SHOP_ITEMS,
  SHOP_CATALOG_VERSION,
  SHOP_CATALOG_TAG,
  FISHING_POLE_SKU,
  FISHING_POLE_PRICE,
  FISHING_POLE_SKUS,
  GEAR_SLOTS,
  CREW_BASE,
  BOOSTS,
  cleanProfile,
  cleanGear,
  fitEquipped,
  resolveEquipRequest,
  shopCatalogView,
  PORTABLE_FISHING_CONFIG,
} from "./lib.ts";
import {
  parseFishingMode,
  hasFishingPoleEntitlement,
  validatePortableCast,
} from "./fishing.ts";
import {
  inventoryAction,
  signFishTicket,
  readFishTicket,
  FISH_TICKET_TTL_MS,
  FISH_TICKET_MIN_MS,
} from "./inventory.ts";
import { hasScubaEntitlement } from "./scuba.ts";

// --- In-memory DB harness for inventoryAction end-to-end tests ---
function makeMockDb(opts: {
  fishReelFlag?: boolean;
  submergedByPlayer?: Record<string, boolean>;
  rlBlock?: boolean;
} = {}) {
  const once = new Set<string>();
  const catches: { player: string; fish: string }[] = [];
  const state = {
    goldByPlayer: new Map<string, number>([["dev:aaaaaaaaaaaaaaaaaaaaaaaa", 5000]]),
    privateersOwned: new Set<string>(["gear:outfit:privateer_admiral", "gear:scuba:scuba_kit"]),
  };

  const db = {
    from(table: string) {
      if (table === "pvp_flags") {
        return {
          select: () => ({
            eq: (_col: string, _val: string) => ({
              limit: async () => ({ data: [{ on_: opts.fishReelFlag ?? false }], error: null }),
            }),
          }),
        };
      }
      if (table === "pvp_scuba_state") {
        return {
          select: () => ({
            eq: (_col: string, pid: string) => ({
              maybeSingle: async () => ({
                data: pid in (opts.submergedByPlayer || {}) ? { submerged: !!opts.submergedByPlayer![pid] } : null,
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "pvp_inv_once") {
        return {
          insert: async (row: { player_id: string; k: string }) => {
            const key = `${row.player_id}::${row.k}`;
            if (once.has(key)) return { error: { code: "23505", message: "duplicate key" } };
            once.add(key);
            return { error: null };
          },
        };
      }
      throw new Error(`unexpected table: ${table}`);
    },
    async rpc(fn: string, args: Record<string, unknown>) {
      if (fn === "pvp_rl_hit") return { data: !opts.rlBlock, error: null };
      if (fn === "pvp_fish_catch") {
        catches.push({ player: String(args.p_player), fish: String(args.p_fish) });
        return { data: { ok: true, item: args.p_fish }, error: null };
      }
      if (fn === "pvp_gun_drop") return { data: [], error: null };
      return { data: null, error: null };
    },
  };
  return { db, once, catches, state };
}

function makeJson() {
  return (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

Deno.test("Catalog & SKU contract: gear:rod:fishing_pole is 1,500 Booty, captain-only, no boosts, backward-compatible v2", () => {
  assertEquals(FISHING_POLE_SKU, "gear:rod:fishing_pole");
  assertEquals(FISHING_POLE_PRICE, 1500);
  assertEquals(FISHING_POLE_SKUS, ["gear:rod:fishing_pole"]);
  assertEquals(SHOP_ITEMS["gear:rod:fishing_pole"].price, 1500);
  assertEquals(SHOP_ITEMS["gear:rod:fishing_pole"].goal, undefined);
  assertEquals(GEAR_SLOTS.rod, ["none", "fishing_pole"]);
  assertEquals(CREW_BASE["crewrod"], undefined);
  assertEquals(GEAR_SLOTS["crewrod"], undefined);
  assertEquals(BOOSTS["rod:fishing_pole"], undefined);

  const cat = shopCatalogView();
  // Live v885 collectionAuthority.js requires version === 2 and tag === "privateers-scuba-v1"
  assertEquals(cat.version, SHOP_CATALOG_VERSION);
  assertEquals(cat.version, 2);
  assertEquals(cat.tag, SHOP_CATALOG_TAG);
  assertEquals(cat.tag, "privateers-scuba-v1");
  assertEquals(cat.collections, { privateers: true, scuba: true, fishing_pole: true });
  assertEquals(cat.items["gear:rod:fishing_pole"]?.price, 1500);
  assertEquals(cat.slots.rod, ["none", "fishing_pole"]);
  assertEquals(cat.portableFishing, PORTABLE_FISHING_CONFIG);
  // Privateers & Scuba remain intact
  assertEquals(cat.items["gear:scuba:scuba_kit"]?.price, 3500);
  assertEquals(cat.items["gear:outfit:privateer_admiral"]?.price, 2500);
});

Deno.test("Equip / unequip / ownership / identity switch / unknown SKU enforcement", () => {
  // Unknown / unsold SKUs rejected with 400
  assertEquals(resolveEquipRequest({ slot: "rod", id: "golden_pole" }, new Set(), false), { ok: false, status: 400, error: "unknown item" });
  assertEquals(resolveEquipRequest({ item: "gear:rod:mythic_rod" }, new Set(), false), { ok: false, status: 400, error: "unknown item" });
  assertEquals(resolveEquipRequest({ slot: "crewrod", id: "fishing_pole" }, new Set(["gear:rod:fishing_pole"]), false), { ok: false, status: 400, error: "unknown item" });

  // Unowned equip rejected with 403
  assertEquals(resolveEquipRequest({ slot: "rod", id: "fishing_pole" }, new Set(), false), { ok: false, status: 403, error: "not owned" });
  assertEquals(resolveEquipRequest({ item: "gear:rod:fishing_pole" }, new Set(), false), { ok: false, status: 403, error: "not owned" });

  // Unequip to "none" always succeeds even if not owned
  assertEquals(resolveEquipRequest({ slot: "rod", id: "none" }, new Set(), false), { ok: true, kind: "gear", slot: "rod", id: "none", unequip: true });

  // Owned equip succeeds
  const owned = new Set(["gear:rod:fishing_pole"]);
  assertEquals(resolveEquipRequest({ slot: "rod", id: "fishing_pole" }, owned, false), { ok: true, kind: "gear", slot: "rod", id: "fishing_pole", unequip: false });
  assertEquals(resolveEquipRequest({ item: "gear:rod:fishing_pole" }, owned, false), { ok: true, kind: "gear", slot: "rod", id: "fishing_pole", unequip: false });

  // fitEquipped strips unowned rod on identity switch / sync
  const p = cleanProfile({ gear: { rod: "fishing_pole", scuba: "scuba_kit", outfit: "privateer_admiral" } });
  fitEquipped(p, new Set(["gear:scuba:scuba_kit", "gear:outfit:privateer_admiral"]), false);
  assertEquals(p.gear?.rod, "none");
  assertEquals(p.gear?.scuba, "scuba_kit");
  assertEquals(p.gear?.outfit, "privateer_admiral");

  // Entitlement requires BOTH owned and equipped
  assertEquals(hasFishingPoleEntitlement({ rod: "fishing_pole" }, new Set(), false), false);
  assertEquals(hasFishingPoleEntitlement({ rod: "none" }, owned, false), false);
  assertEquals(hasFishingPoleEntitlement({ rod: "fishing_pole" }, owned, false), true);
  assertEquals(hasFishingPoleEntitlement({ rod: "fishing_pole" }, new Set(), true), true);
  assertEquals(hasFishingPoleEntitlement({ rod: "none" }, new Set(), true), false);
});

Deno.test("Portable cast validator accepts shoreline/ocean, lagoon, summit lake, river, stationary ship deck & canoe", () => {
  const validCases = [
    // Ocean shoreline (west of island)
    { zone: "shoreline", platform: "shore", caster: { x: -530, y: 1.4, z: -20 }, target: { x: -538, y: 0, z: -20 }, waterY: 0, speedMps: 0 },
    // Open ocean
    { zone: "ocean", platform: "shore", caster: { x: 600, y: 1.0, z: 0 }, target: { x: 610, y: 0, z: 0 }, waterY: 0, speedMps: 0.1 },
    // Freshwater Lagoon
    { zone: "lagoon", platform: "shore", caster: { x: -205, y: 21.5, z: -72 }, target: { x: -205, y: 20, z: -84 }, waterY: 20, speedMps: 0 },
    // Summit Lake
    { zone: "lake", platform: "shore", caster: { x: -212, y: 68.3, z: -226 }, target: { x: -212, y: 67.2, z: -236 }, waterY: 67.2, speedMps: 0 },
    // River
    { zone: "river", platform: "shore", caster: { x: 20, y: 13.5, z: -68 }, target: { x: 20, y: 11.8, z: -78 }, waterY: 11.8, speedMps: 0 },
    // Stationary ship deck on open ocean
    { zone: "ship_deck", platform: "ship_deck", caster: { x: -750, y: 3.2, z: 120 }, target: { x: -760, y: 0, z: 120 }, waterY: 0, speedMps: 0.12 },
    // Stationary canoe on lagoon
    { zone: "canoe", platform: "canoe", caster: { x: -205, y: 20.4, z: -130 }, target: { x: -213, y: 20, z: -130 }, waterY: 20, speedMps: 0.05 },
  ];
  for (const c of validCases) {
    const r = validatePortableCast(c, { submerged: false });
    assert(r.ok, `Expected valid cast for ${c.zone}/${c.platform}, got: ${JSON.stringify(r)}`);
  }
});

Deno.test("Portable cast validator rejects dry land, underwater/submerged, swimming, moving vessel, out-of-range, and obstructed casts", () => {
  // Dry land (inland island interior)
  const dry = validatePortableCast({
    zone: "ocean", platform: "shore",
    caster: { x: 40, y: 5, z: 140 }, target: { x: 48, y: 0, z: 140 }, waterY: 0, speedMps: 0,
  });
  assert(!dry.ok && dry.code === "dry_land", JSON.stringify(dry));

  // Underwater via server pvp_scuba_state
  const subServer = validatePortableCast({
    zone: "ocean", platform: "shore",
    caster: { x: 600, y: 1, z: 0 }, target: { x: 608, y: 0, z: 0 }, waterY: 0, speedMps: 0,
  }, { submerged: true });
  assert(!subServer.ok && subServer.code === "submerged", JSON.stringify(subServer));

  // Underwater via caster elevation below water
  const subElev = validatePortableCast({
    zone: "ocean", platform: "shore",
    caster: { x: 600, y: -2.0, z: 0 }, target: { x: 608, y: 0, z: 0 }, waterY: 0, speedMps: 0,
  });
  assert(!subElev.ok && subElev.code === "submerged", JSON.stringify(subElev));

  // Swimming
  const swim = validatePortableCast({
    zone: "ocean", platform: "shore", swimming: true,
    caster: { x: 600, y: 0.1, z: 0 }, target: { x: 608, y: 0, z: 0 }, waterY: 0, speedMps: 0,
  });
  assert(!swim.ok && swim.code === "swimming", JSON.stringify(swim));

  // Moving ship deck
  const movingShip = validatePortableCast({
    zone: "ship_deck", platform: "ship_deck",
    caster: { x: -750, y: 3.2, z: 120 }, target: { x: -760, y: 0, z: 120 }, waterY: 0, speedMps: 2.5,
  });
  assert(!movingShip.ok && movingShip.code === "moving_platform", JSON.stringify(movingShip));

  // Moving canoe
  const movingCanoe = validatePortableCast({
    zone: "canoe", platform: "canoe", moving: true,
    caster: { x: -205, y: 20.4, z: -130 }, target: { x: -213, y: 20, z: -130 }, waterY: 20, speedMps: 0,
  });
  assert(!movingCanoe.ok && movingCanoe.code === "moving_platform", JSON.stringify(movingCanoe));

  // Out of range (too far)
  const far = validatePortableCast({
    zone: "ocean", platform: "shore",
    caster: { x: 600, y: 1, z: 0 }, target: { x: 630, y: 0, z: 0 }, waterY: 0, speedMps: 0,
  });
  assert(!far.ok && far.code === "out_of_range", JSON.stringify(far));

  // Out of range (too close)
  const near = validatePortableCast({
    zone: "ocean", platform: "shore",
    caster: { x: 600, y: 1, z: 0 }, target: { x: 600.5, y: 0, z: 0 }, waterY: 0, speedMps: 0,
  });
  assert(!near.ok && near.code === "out_of_range", JSON.stringify(near));

  // Obstructed / through rock
  const rock = validatePortableCast({
    zone: "lagoon", platform: "shore", obstructed: true,
    caster: { x: -205, y: 21.5, z: -72 }, target: { x: -205, y: 20, z: -84 }, waterY: 20, speedMps: 0,
  });
  assert(!rock.ok && rock.code === "obstructed", JSON.stringify(rock));
});

Deno.test("Signed ticket security: TTL, identity swap, mode/zone/platform/session swap", async () => {
  const secret = "unit-test-secret-key-for-pfp-fishing";
  const now = 1_700_000_000_000;
  const nonce = "11111111-2222-4333-8444-555555555555";
  const tok = await signFishTicket(secret, {
    p: "dev:player_a", f: "fish:snapper", cm: 34, n: nonce, at: now,
    m: "pole", z: "lagoon", pf: "shore", s: "sess_01",
  });

  // Too fast
  const fast = await readFishTicket(secret, tok, "dev:player_a", now + FISH_TICKET_MIN_MS - 1, { mode: "pole", zone: "lagoon", platform: "shore", sessionId: "sess_01" });
  assert(!fast.ok && fast.why === "too fast");

  // Expired / stale
  const stale = await readFishTicket(secret, tok, "dev:player_a", now + FISH_TICKET_TTL_MS + 1, { mode: "pole", zone: "lagoon", platform: "shore", sessionId: "sess_01" });
  assert(!stale.ok && stale.why === "it got away");

  // Identity swap
  const swappedId = await readFishTicket(secret, tok, "dev:player_b", now + 3000, { mode: "pole", zone: "lagoon", platform: "shore", sessionId: "sess_01" });
  assert(!swappedId.ok && swappedId.why === "bad ticket");

  // Mode swap (pole ticket used as dock)
  const swappedMode = await readFishTicket(secret, tok, "dev:player_a", now + 3000, { mode: "dock" });
  assert(!swappedMode.ok && swappedMode.why === "ticket context mismatch");

  // Zone swap
  const swappedZone = await readFishTicket(secret, tok, "dev:player_a", now + 3000, { mode: "pole", zone: "river", platform: "shore", sessionId: "sess_01" });
  assert(!swappedZone.ok && swappedZone.why === "ticket context mismatch");

  // Session swap
  const swappedSess = await readFishTicket(secret, tok, "dev:player_a", now + 3000, { mode: "pole", zone: "lagoon", platform: "shore", sessionId: "sess_99" });
  assert(!swappedSess.ok && swappedSess.why === "ticket context mismatch");

  // Valid redemption
  const ok = await readFishTicket(secret, tok, "dev:player_a", now + 3000, { mode: "pole", zone: "lagoon", platform: "shore", sessionId: "sess_01" });
  assert(ok.ok && ok.f === "fish:snapper" && ok.cm === 34 && ok.m === "pole" && ok.z === "lagoon");
});

Deno.test("inventoryAction end-to-end: legacy dock without pole works; portable pole enforces entitlement, cast, replay, and leaves unrelated state intact", async () => {
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-secret-123456");
  const pid = "dev:aaaaaaaaaaaaaaaaaaaaaaaa";
  const who = { raw: "dev_raw", pid, wallet: null, owner: false };
  const owned = new Set<string>(["gear:outfit:privateer_admiral", "gear:scuba:scuba_kit"]);
  let gear: Record<string, unknown> = cleanGear({ outfit: "privateer_admiral", scuba: "scuba_kit", rod: "none" });
  const mock = makeMockDb({ fishReelFlag: true, submergedByPlayer: { [pid]: false } });

  const ctx = {
    db: mock.db,
    whoAmI: async () => who,
    boostsOf: async () => ({}),
    ownedSet: async () => new Set(owned),
    getGear: async () => ({ ...gear }),
    json: makeJson(),
    mapSpots: [],
  };

  // 1. Legacy dock inv_fish without pole works
  const dockRes = await inventoryAction(ctx, "inv_fish", {});
  assertEquals(dockRes.status, 200);
  const dockBody = await dockRes.json();
  assertEquals(dockBody.ok, true);
  assert(String(dockBody.item).startsWith("fish:"));

  // 2. Portable mode cannot bypass bite ticket via inv_fish
  const bypassRes = await inventoryAction(ctx, "inv_fish", { mode: "pole" });
  assertEquals(bypassRes.status, 409);

  // 3. Portable bite without owning pole -> 403
  const validCast = {
    zone: "shoreline", platform: "shore",
    caster: { x: -530, y: 1.4, z: -20 }, target: { x: -538, y: 0, z: -20 }, waterY: 0, speedMps: 0, sessionId: "cast_001",
  };
  const noPoleRes = await inventoryAction(ctx, "inv_fish_bite", { mode: "pole", cast: validCast });
  assertEquals(noPoleRes.status, 403);

  // 4. Own pole but NOT equipped -> 403
  owned.add("gear:rod:fishing_pole");
  const unequippedRes = await inventoryAction(ctx, "inv_fish_bite", { mode: "pole", cast: validCast });
  assertEquals(unequippedRes.status, 403);

  // 5. Equip pole -> dry land cast still rejected 409
  gear = cleanGear({ ...gear, rod: "fishing_pole" });
  const dryRes = await inventoryAction(ctx, "inv_fish_bite", {
    mode: "pole",
    cast: { ...validCast, zone: "ocean", caster: { x: 40, y: 5, z: 140 }, target: { x: 48, y: 0, z: 140 } },
  });
  assertEquals(dryRes.status, 409);
  assertEquals((await dryRes.json()).code, "dry_land");

  // 6. Legitimate portable bite issues signed ticket (ignoring client forged fish/cm)
  const biteRes = await inventoryAction(ctx, "inv_fish_bite", {
    mode: "pole",
    cast: validCast,
    fish: "fish:leviathan",
    cm: 999,
    rarity: "legendary",
  });
  assertEquals(biteRes.status, 200);
  const biteBody = await biteRes.json();
  assertEquals(biteBody.ok, true);
  assertEquals(biteBody.mode, "pole");
  assertEquals(biteBody.zone, "shoreline");
  assert(typeof biteBody.ticket === "string");

  // 7. Land ticket (after min fight window) — forge a valid aged ticket to avoid real sleep
  const agedTok = await signFishTicket("test-service-role-secret-123456", {
    p: pid, f: "fish:perch", cm: 22, n: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    at: Date.now() - 3000, m: "pole", z: "shoreline", pf: "shore", s: "cast_001",
  });
  const landRes = await inventoryAction(ctx, "inv_fish_land", {
    mode: "pole",
    ticket: agedTok,
    cast: validCast,
    fish: "fish:leviathan", // forged client species MUST be ignored
    cm: 999,
  });
  assertEquals(landRes.status, 200);
  const landBody = await landRes.json();
  assertEquals(landBody.ok, true);
  assertEquals(landBody.item, "fish:perch");
  assertEquals(landBody.cm, 22);

  // 8. Replay same ticket -> 409 "used"
  const replayRes = await inventoryAction(ctx, "inv_fish_land", {
    mode: "pole",
    ticket: agedTok,
    cast: validCast,
  });
  assertEquals(replayRes.status, 409);
  assertEquals((await replayRes.json()).error, "used");

  // 9. Unrelated currencies, Privateers, and Scuba remain completely intact
  assertEquals(mock.state.goldByPlayer.get(pid), 5000);
  assert(hasScubaEntitlement(gear, owned, false));
  assertEquals(gear.outfit, "privateer_admiral");
  assertEquals(parseFishingMode(undefined), "dock");
  assertEquals(parseFishingMode("bogus"), null);
});

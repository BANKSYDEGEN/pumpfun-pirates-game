// Runtime Deno tests for Deep Treasure backend authority (deepTreasure.ts & scuba.ts).
import { assertEquals, assert, assertNotEquals } from "jsr:@std/assert@1";
import {
  DEEP_TREASURE_VERSION,
  DEEP_TREASURE_SITES,
  DEEP_TREASURE_SITE_MAP,
  DEEP_TREASURE_COOLDOWN_MS,
  DEEP_TREASURE_ITEM_KEYS,
  DEEP_TREASURE_DAILY_DIVE_CAP,
  isHarborInstance,
  isValidReqId,
  rollDeepTreasureLoot,
  evaluateDeepTreasureClaim,
  deepTreasureAction,
  type DeepTreasureSimStore,
} from "./deepTreasure.ts";
import { scubaAction, stepScubaState, hasScubaEntitlement } from "./scuba.ts";

const makeStore = (): DeepTreasureSimStore => ({
  claims: [],
  goodsByPlayer: new Map(),
  diveUsedTodayByPlayer: new Map(),
  scubaByPlayer: new Map(),
  islandGoldOpen: true,
});

function diveToSite(store: DeepTreasureSimStore, playerId: string, siteId: string, nowMs: number, opts?: {
  entitled?: boolean;
  instance?: string;
  dx?: number;
  dy?: number;
  dz?: number;
  depth?: number;
  mode?: string;
}) {
  const site = DEEP_TREASURE_SITE_MAP.get(siteId)!;
  const entitled = opts?.entitled ?? true;
  const instance = opts?.instance ?? "pfp-harbor-1";
  const mode = opts?.mode ?? "free_swim";
  const x = site.chestX + (opts?.dx ?? 0.5);
  const y = site.chestY + (opts?.dy ?? 0.2);
  const z = site.chestZ + (opts?.dz ?? -0.4);
  const depth = opts?.depth ?? Math.max(0, -y);

  // Two continuous submerged ticks 2s apart (realistic descent)
  const r1 = stepScubaState(null, {
    submerged: true,
    entitled,
    mode,
    x,
    y: y + 2.0,
    z,
    depth: Math.max(0, depth - 2.0),
    instance,
  }, nowMs - 2000);
  const r2 = stepScubaState(r1.state, {
    submerged: true,
    entitled,
    mode,
    x,
    y,
    z,
    depth,
    instance,
  }, nowMs);
  store.scubaByPlayer.set(playerId, r2.state);
  return r2;
}

Deno.test("Immutable 8-wreck allowlist matches exact foot & harbor chest coordinates", () => {
  assertEquals(DEEP_TREASURE_SITES.length, 8);
  assertEquals(DEEP_TREASURE_VERSION, "wrecks-v1");
  const expected: Record<string, [number, number]> = {
    deep_blackwake: [43.22, -331.36],
    deep_northstar: [361.59, -463.12],
    deep_siren: [832.42, -562.36],
    deep_storm: [1367.44, -462.51],
    deep_east: [1531.84, -11.50],
    deep_crimson: [1364.90, 546.50],
    deep_south: [733.43, 709.30],
    deep_golden: [133.87, 626.69],
  };
  for (const [id, [cx, cz]] of Object.entries(expected)) {
    const s = DEEP_TREASURE_SITE_MAP.get(id);
    assert(s, `missing ${id}`);
    assertEquals(s.chestX, cx);
    assertEquals(s.chestZ, cz);
    assertEquals(s.chestY, -16.85);
  }
});

Deno.test("Loot table awards strictly 1-2 existing treasure goods and keeps black pearls rare", () => {
  let blackHits = 0;
  const total = 1000;
  for (let i = 0; i < total; i++) {
    const roll = i / total;
    const loot = rollDeepTreasureLoot(roll);
    const keys = Object.keys(loot);
    assert(keys.length >= 1 && keys.length <= 2);
    let qty = 0;
    for (const k of keys) {
      assert((DEEP_TREASURE_ITEM_KEYS as readonly string[]).includes(k), `unexpected item ${k}`);
      qty += loot[k];
    }
    assert(qty === 1 || qty === 2, `qty must be 1-2, got ${qty}`);
    if (loot["isl:black_pearl"]) blackHits++;
  }
  assertEquals(blackHits, 100); // exact 10% rate (0.90..1.00)
});

Deno.test("Normal claim succeeds, duplicate reqId returns identical receipt without double payout, 4h cooldown enforced", () => {
  const store = makeStore();
  let now = 1_700_000_000_000;
  diveToSite(store, "dev:pirate1", "deep_blackwake", now);

  const first = evaluateDeepTreasureClaim(store, {
    playerId: "dev:pirate1",
    site: "deep_blackwake",
    reqId: "req-alpha-0001",
    entitled: true,
    nowMs: now,
    roll: 0.40, // 2 barnacled doubloons
  });
  assertEquals(first.ok, true);
  assertEquals(first.site, "deep_blackwake");
  assert(first.receipt && first.receipt.startsWith("dt_"));
  assertEquals(first.nextClaimAt, now + DEEP_TREASURE_COOLDOWN_MS);
  assertEquals(first.goods?.["isl:barnacled_doubloons"], 2);

  // Repeat same reqId after surfacing -> exact same receipt, zero second payout
  const surfaced = stepScubaState(store.scubaByPlayer.get("dev:pirate1")!, {
    submerged: false,
    entitled: true,
    mode: "surface",
  }, now + 3000);
  store.scubaByPlayer.set("dev:pirate1", surfaced.state);

  const replay = evaluateDeepTreasureClaim(store, {
    playerId: "dev:pirate1",
    site: "deep_blackwake",
    reqId: "req-alpha-0001",
    entitled: true,
    nowMs: now + 3000,
    roll: 0.95,
  });
  assertEquals(replay.ok, true);
  assertEquals(replay.retry, true);
  assertEquals(replay.receipt, first.receipt);
  assertEquals(replay.nextClaimAt, first.nextClaimAt);
  assertEquals(replay.goods?.["isl:barnacled_doubloons"], 2);

  // Cross-site reuse of same reqId rejected
  diveToSite(store, "dev:pirate1", "deep_northstar", now + 10_000);
  const crossSite = evaluateDeepTreasureClaim(store, {
    playerId: "dev:pirate1",
    site: "deep_northstar",
    reqId: "req-alpha-0001",
    entitled: true,
    nowMs: now + 10_000,
  });
  assertEquals(crossSite.ok, false);
  assertEquals(crossSite.error, "reqId mismatch");

  // New reqId on same wreck within 4 hours -> already claimed + nextClaimAt
  diveToSite(store, "dev:pirate1", "deep_blackwake", now + 60_000);
  const within4h = evaluateDeepTreasureClaim(store, {
    playerId: "dev:pirate1",
    site: "deep_blackwake",
    reqId: "req-alpha-0002",
    entitled: true,
    nowMs: now + 60_000,
  });
  assertEquals(within4h.ok, false);
  assertEquals(within4h.error, "already claimed");
  assertEquals(within4h.nextClaimAt, first.nextClaimAt);

  // After 4 hours -> allowed again with new receipt
  now += DEEP_TREASURE_COOLDOWN_MS + 1000;
  diveToSite(store, "dev:pirate1", "deep_blackwake", now);
  const after4h = evaluateDeepTreasureClaim(store, {
    playerId: "dev:pirate1",
    site: "deep_blackwake",
    reqId: "req-alpha-0003",
    entitled: true,
    nowMs: now,
    roll: 0.70, // 1 sea pearl
  });
  assertEquals(after4h.ok, true);
  assertNotEquals(after4h.receipt, first.receipt);
  assertEquals(after4h.goods?.["isl:barnacled_doubloons"], 2);
  assertEquals(after4h.goods?.["isl:sea_pearl"], 1);
});

Deno.test("Rejects no scuba, expired air, invalid site, remote/shallow/non-swimming/teleport/wrong-instance", () => {
  const store = makeStore();
  const now = 1_700_000_100_000;

  // Invalid site
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_fake_spot", reqId: "req-bad-0001", entitled: true, nowMs: now,
  }).error, "invalid site");

  // Bad reqId
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "short", entitled: true, nowMs: now,
  }).error, "bad reqId");

  // No scuba / unequipped
  diveToSite(store, "dev:p2", "deep_siren", now, { entitled: false });
  assertEquals(hasScubaEntitlement({ scuba: "none" }, new Set(["gear:scuba:scuba_kit"]), false), false);
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "req-bad-0002", entitled: false, nowMs: now,
  }).error, "scuba kit required");

  // Expired air (recomputed live against nowMs)
  diveToSite(store, "dev:p2", "deep_siren", now);
  const lowAir = store.scubaByPlayer.get("dev:p2")!;
  lowAir.airLeft = 2.0;
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "req-bad-0003", entitled: true, nowMs: now + 3000,
  }).error, "out of air");

  // Stale dive session (> 8s old)
  diveToSite(store, "dev:p2", "deep_siren", now);
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "req-bad-0004", entitled: true, nowMs: now + 9000,
  }).error, "stale dive session");

  // Remote position (> 3.6m)
  diveToSite(store, "dev:p2", "deep_siren", now, { dx: 5.0 });
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "req-bad-0005", entitled: true, nowMs: now,
  }).error, "too far");

  // Shallow position (< 14m)
  diveToSite(store, "dev:p2", "deep_siren", now, { dy: 6.0, depth: 10.85 });
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "req-bad-0006", entitled: true, nowMs: now,
  }).error, "too shallow");

  // Non-swimming mode (canoe)
  diveToSite(store, "dev:p2", "deep_siren", now, { mode: "canoe" });
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "req-bad-0007", entitled: true, nowMs: now,
  }).error, "not diving");

  // Wrong instance (arena)
  assertEquals(isHarborInstance("arena"), false);
  assertEquals(isHarborInstance("pfp-harbor-2"), true);
  diveToSite(store, "dev:p2", "deep_siren", now, { instance: "arena" });
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "req-bad-0008", entitled: true, nowMs: now,
  }).error, "dive position not verified");

  // Teleport-speed jump between scuba_tick samples
  const site = DEEP_TREASURE_SITE_MAP.get("deep_siren")!;
  const t1 = stepScubaState(null, {
    submerged: true, entitled: true, mode: "free_swim",
    x: site.chestX - 200, y: -16.85, z: site.chestZ, depth: 16.85, instance: "harbor",
  }, now - 1000);
  const t2 = stepScubaState(t1.state, {
    submerged: true, entitled: true, mode: "free_swim",
    x: site.chestX, y: -16.85, z: site.chestZ, depth: 16.85, instance: "harbor",
  }, now);
  assertEquals(t2.divePosVerified, false);
  assertEquals(t2.state.posRejectReason, "travel_speed");
  store.scubaByPlayer.set("dev:p2", t2.state);
  assertEquals(evaluateDeepTreasureClaim(store, {
    playerId: "dev:p2", site: "deep_siren", reqId: "req-bad-0009", entitled: true, nowMs: now,
  }).error, "dive position not verified");
});

Deno.test("HTTP handlers: scuba_state/scuba_tick advertise wrecks-v1, deepTreasureAction enforces whoAmI & ignores body.player", async () => {
  const json = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  // Unauthenticated deep_treasure_claim -> 401
  const unauth = await deepTreasureAction({
    db: {},
    whoAmI: async () => null,
    ownedSet: async () => new Set(),
    getGear: async () => null,
    json,
  }, "deep_treasure_claim", { site: "deep_blackwake", reqId: "req-unauth-01", player: "dev:spoof" });
  assertEquals(unauth.status, 401);

  // Authenticated scuba_state advertises deepTreasureVersion: "wrecks-v1"
  const scubaRes = await scubaAction({
    db: {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { submerged: false, air_left: 120, max_air: 120, mode: "surface", total_drain: 0, pos_verified: false }, error: null }),
          }),
        }),
      }),
    },
    whoAmI: async () => ({ pid: "dev:real", raw: "dev:real", owner: false, wallet: null }),
    ownedSet: async () => new Set(["gear:scuba:scuba_kit"]),
    getGear: async () => ({ scuba: "scuba_kit" }),
    json,
  }, "scuba_state", {});
  assertEquals(scubaRes.status, 200);
  const scubaBody = await scubaRes.json();
  assertEquals(scubaBody.deepTreasureVersion, "wrecks-v1");

  // Authenticated deep_treasure_claim passes canonical who.pid (ignoring body.player)
  const captured: { params?: Record<string, unknown> } = {};
  const claimRes = await deepTreasureAction({
    db: {
      rpc: async (_fn: string, params: Record<string, unknown>) => {
        captured.params = params;
        return {
          data: {
            ok: true,
            site: "deep_blackwake",
            receipt: "dt_testreceipt123",
            nextClaimAt: 1_700_014_400_000,
            items: { "isl:sea_pearl": 1 },
            goods: { "isl:sea_pearl": 1 },
          },
          error: null,
        };
      },
    },
    whoAmI: async () => ({ pid: "dev:canonical_user", raw: "dev:canonical_user", owner: false, wallet: null }),
    ownedSet: async () => new Set(["gear:scuba:scuba_kit"]),
    getGear: async () => ({ scuba: "scuba_kit" }),
    json,
  }, "deep_treasure_claim", { site: "deep_blackwake", reqId: "req-auth-0001", player: "dev:attacker_spoof" });
  assertEquals(claimRes.status, 200);
  assertEquals(captured.params?.p_player, "dev:canonical_user");
  assertEquals(captured.params?.p_entitled, true);
  assertEquals(isValidReqId("req-auth-0001"), true);
});

Deno.test("Daily dive cap (30/day) enforced without recording a failed claim, and account switching isolates players", () => {
  const store = makeStore();
  const now = 1_700_000_500_000;
  store.diveUsedTodayByPlayer.set("dev:capped", DEEP_TREASURE_DAILY_DIVE_CAP);
  diveToSite(store, "dev:capped", "deep_golden", now);

  const capped = evaluateDeepTreasureClaim(store, {
    playerId: "dev:capped",
    site: "deep_golden",
    reqId: "req-cap-0001",
    entitled: true,
    nowMs: now,
  });
  assertEquals(capped.ok, false);
  assertEquals(capped.error, "daily cap");
  assertEquals(store.claims.length, 0);

  // Account switching: Player A claims deep_east; Player B can still claim deep_east independently
  diveToSite(store, "dev:acctA", "deep_east", now);
  diveToSite(store, "dev:acctB", "deep_east", now);
  const resA = evaluateDeepTreasureClaim(store, {
    playerId: "dev:acctA", site: "deep_east", reqId: "req-switch-01", entitled: true, nowMs: now, roll: 0.1,
  });
  const resB = evaluateDeepTreasureClaim(store, {
    playerId: "dev:acctB", site: "deep_east", reqId: "req-switch-01", entitled: true, nowMs: now, roll: 0.6,
  });
  assertEquals(resA.ok, true);
  assertEquals(resB.ok, true);
  assertNotEquals(resA.receipt, resB.receipt);
  assertEquals(store.goodsByPlayer.get("dev:acctA")?.["isl:barnacled_doubloons"], 1);
  assertEquals(store.goodsByPlayer.get("dev:acctB")?.["isl:sea_pearl"], 1);
});

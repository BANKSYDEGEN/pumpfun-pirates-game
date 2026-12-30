import { earnedActivityXp } from "./xp.ts";
// PUMPFUN PIRATES · Server-authoritative Deep Treasure salvage claims (8 submerged wrecks).
// Mirrors migration 20261221020000_deep_treasure_claims.sql (pvp_deep_treasure_sites / claims / claim RPC).
// Pure TypeScript with zero npm: imports so Node v24 & Deno unit tests can import directly.

import { hasScubaEntitlement, type ScubaRow } from "./scuba.ts";

export const DEEP_TREASURE_VERSION = "wrecks-v1";
export const DEEP_TREASURE_ACTIONS = ["deep_treasure_claim"] as const;
export type DeepTreasureAction = (typeof DEEP_TREASURE_ACTIONS)[number];

export const DEEP_TREASURE_COOLDOWN_MS = 4 * 60 * 60 * 1000; // 4 hours per wreck per player
export const DEEP_TREASURE_FRESHNESS_MS = 8_000;
export const DEEP_TREASURE_MIN_DEPTH = 14.0;
export const DEEP_TREASURE_MAX_Y = -13.0;
export const DEEP_TREASURE_MAX_REACH = 3.6; // 2.3m client reach + 1.3m bounded latency tolerance
export const DEEP_TREASURE_DAILY_DIVE_CAP = 30;
export const DEEP_TREASURE_STOCK_CHEST_Y = -16.85;

export interface DeepTreasureSite {
  readonly id: string;
  readonly name: string;
  readonly footX: number;
  readonly footZ: number;
  readonly chestX: number;
  readonly chestY: number;
  readonly chestZ: number;
}

// Immutable 8-wreck allowlist (Harbor position = foot world + (890, 150))
export const DEEP_TREASURE_SITES: readonly DeepTreasureSite[] = Object.freeze([
  Object.freeze({ id: "deep_blackwake", name: "Blackwake Wreck",    footX: -850, footZ: -480, chestX:   43.22, chestY: -16.85, chestZ: -331.36 }),
  Object.freeze({ id: "deep_northstar", name: "Northstar Wreck",    footX: -530, footZ: -610, chestX:  361.59, chestY: -16.85, chestZ: -463.12 }),
  Object.freeze({ id: "deep_siren",     name: "Siren's Grave",      footX:  -55, footZ: -710, chestX:  832.42, chestY: -16.85, chestZ: -562.36 }),
  Object.freeze({ id: "deep_storm",     name: "Storm Passage",      footX:  475, footZ: -610, chestX: 1367.44, chestY: -16.85, chestZ: -462.51 }),
  Object.freeze({ id: "deep_east",      name: "East Reef Wreck",    footX:  645, footZ: -160, chestX: 1531.84, chestY: -16.85, chestZ:  -11.50 }),
  Object.freeze({ id: "deep_crimson",   name: "Crimson Deep",       footX:  475, footZ:  400, chestX: 1364.90, chestY: -16.85, chestZ:  546.50 }),
  Object.freeze({ id: "deep_south",     name: "Southern Graveyard", footX: -160, footZ:  560, chestX:  733.43, chestY: -16.85, chestZ:  709.30 }),
  Object.freeze({ id: "deep_golden",    name: "Golden Current",     footX: -755, footZ:  480, chestX:  133.87, chestY: -16.85, chestZ:  626.69 }),
]);

export const LAGOON_TREASURE_SITES: readonly DeepTreasureSite[] = Object.freeze([
  Object.freeze({id:"lagoon_a",name:"Lagoon Pearl Bed A",footX:-210,footZ:-135,chestX:680,chestY:7.68,chestZ:15}),
  Object.freeze({id:"lagoon_b",name:"Lagoon Pearl Bed B",footX:-200,footZ:-124,chestX:690,chestY:7.70,chestZ:26}),
]);
export const DEEP_TREASURE_SITE_MAP: ReadonlyMap<string, DeepTreasureSite> = new Map(
  DEEP_TREASURE_SITES.map((s) => [s.id, s]),
);

export const DEEP_TREASURE_ITEM_KEYS = Object.freeze([
  "isl:barnacled_doubloons",
  "isl:sea_pearl",
  "isl:black_pearl",
] as const);

export const REQ_ID_RE = /^[A-Za-z0-9_.:-]{8,80}$/;
export const HARBOR_INSTANCE_RE = /^(harbor|pfp-harbor)([:_-][a-z0-9_-]{1,32})?$/;

export function isHarborInstance(instance: unknown): boolean {
  if (typeof instance !== "string") return false;
  return HARBOR_INSTANCE_RE.test(instance.trim().toLowerCase());
}

export function isValidReqId(reqId: unknown): reqId is string {
  return typeof reqId === "string" && REQ_ID_RE.test(reqId);
}

export function getDeepTreasureSite(site: unknown): DeepTreasureSite | null {
  if (typeof site !== "string") return null;
  return DEEP_TREASURE_SITE_MAP.get(site) ?? LAGOON_TREASURE_SITES.find(s=>s.id===site) ?? null;
}

// 1:1 parity with SQL pvp_deep_treasure_claim loot table:
// Always 1-2 existing server-issued treasure goods; black pearls stay rare (10% total).
export function rollDeepTreasureLoot(roll: number): Record<string, number> {
  const r = Number.isFinite(roll) ? Math.max(0, Math.min(0.999999999, roll)) : 0;
  if (r < 0.35) return { "isl:barnacled_doubloons": 1 };
  if (r < 0.55) return { "isl:barnacled_doubloons": 2 };
  if (r < 0.78) return { "isl:sea_pearl": 1 };
  if (r < 0.90) return { "isl:sea_pearl": 2 };
  if (r < 0.98) return { "isl:black_pearl": 1 };
  return { "isl:barnacled_doubloons": 1, "isl:black_pearl": 1 };
}

export interface DeepTreasureClaimRecord {
  playerId: string;
  site: string;
  reqId: string;
  receipt: string;
  items: Record<string, number>;
  claimedAtMs: number;
  nextClaimAtMs: number;
}

export interface DeepTreasureSimStore {
  claims: DeepTreasureClaimRecord[];
  goodsByPlayer: Map<string, Record<string, number>>;
  diveUsedTodayByPlayer: Map<string, number>;
  scubaByPlayer: Map<string, ScubaRow>;
  islandGoldOpen?: boolean;
}

export interface DeepTreasureClaimOutcome {
  ok: boolean;
  error?: string;
  site?: string;
  receipt?: string;
  nextClaimAt?: number;
  items?: Record<string, number>;
  goods?: Record<string, number>;
  retry?: boolean;
  cap?: number;
}

// Pure deterministic 1:1 mirror of SQL public.pvp_deep_treasure_claim for tests & verification.
export function evaluateDeepTreasureClaim(
  store: DeepTreasureSimStore,
  input: {
    playerId: string;
    site: unknown;
    reqId: unknown;
    entitled: boolean;
    nowMs: number;
    roll?: number;
    receiptId?: string;
  },
): DeepTreasureClaimOutcome {
  const pid = input.playerId;
  if (!pid || pid.length < 3) return { ok: false, error: "no identity" };
  if (!isValidReqId(input.reqId)) return { ok: false, error: "bad reqId" };
  const site = getDeepTreasureSite(input.site);
  if (!site) return { ok: false, error: "invalid site" };

  const goodsOf = () => ({ ...(store.goodsByPlayer.get(pid) ?? {}) });

  // 1) Idempotent retry for (playerId, site, reqId)
  const existing = store.claims.find(
    (c) => c.playerId === pid && c.site === site.id && c.reqId === input.reqId,
  );
  if (existing) {
    return {
      ok: true,
      site: existing.site,
      receipt: existing.receipt,
      nextClaimAt: existing.nextClaimAtMs,
      items: { ...existing.items },
      goods: goodsOf(),
      retry: true,
    };
  }

  // Cross-site reqId reuse rejected
  if (store.claims.some((c) => c.playerId === pid && c.reqId === input.reqId)) {
    return { ok: false, error: "reqId mismatch" };
  }

  if (store.islandGoldOpen === false) return { ok: false, error: "closed" };
  if (!input.entitled) return { ok: false, error: "scuba kit required" };

  const cur = store.scubaByPlayer.get(pid);
  if (!cur || !cur.submerged || cur.mode !== "free_swim") {
    return { ok: false, error: "not diving" };
  }
  if (input.nowMs - cur.lastTickMs > DEEP_TREASURE_FRESHNESS_MS) {
    return { ok: false, error: "stale dive session" };
  }

  const dtSec = Math.max(0, (input.nowMs - cur.lastTickMs) / 1000);
  const liveAir = Math.min(cur.airLeft, 120) - dtSec;
  if (liveAir <= 0) {
    return { ok: false, error: "out of air" };
  }

  if (
    !cur.posVerified ||
    (cur.posSamples ?? 0) < 2 ||
    cur.posUpdatedMs == null ||
    input.nowMs - cur.posUpdatedMs > DEEP_TREASURE_FRESHNESS_MS ||
    cur.posX == null ||
    cur.posY == null ||
    cur.posZ == null ||
    cur.depth == null
  ) {
    return { ok: false, error: "dive position not verified" };
  }

  if (!isHarborInstance(cur.instance)) {
    return { ok: false, error: "wrong instance" };
  }

  const lagoon=LAGOON_TREASURE_SITES.some(s=>s.id===site.id);
  if (cur.depth < (lagoon?10:DEEP_TREASURE_MIN_DEPTH) || cur.posY > (lagoon?10.05:DEEP_TREASURE_MAX_Y)) {
    return { ok: false, error: "too shallow" };
  }

  const dist3d = Math.hypot(
    cur.posX - site.chestX,
    cur.posY - site.chestY,
    cur.posZ - site.chestZ,
  );
  if (dist3d > DEEP_TREASURE_MAX_REACH) {
    return { ok: false, error: "too far" };
  }

  // 4-hour per-wreck cooldown
  const recent = store.claims
    .filter((c) => c.playerId === pid && c.site === site.id && c.nextClaimAtMs > input.nowMs)
    .sort((a, b) => b.claimedAtMs - a.claimedAtMs)[0];
  if (recent) {
    return { ok: false, error: "already claimed", nextClaimAt: recent.nextClaimAtMs };
  }

  const roll=input.roll??0.1;
  const items:Record<string,number> = lagoon?(roll<.25?{"isl:sea_pearl":2}:roll<.8?{"isl:sea_pearl":1}:{"isl:black_pearl":1}):rollDeepTreasureLoot(roll);
  const qtyTotal = Object.values(items).reduce((a, b) => a + b, 0);
  const used = store.diveUsedTodayByPlayer.get(pid) ?? 0;
  if (used + qtyTotal > DEEP_TREASURE_DAILY_DIVE_CAP) {
    return { ok: false, error: "daily cap", cap: DEEP_TREASURE_DAILY_DIVE_CAP };
  }

  // Commit inventory & claim record atomically
  store.diveUsedTodayByPlayer.set(pid, used + qtyTotal);
  const nextGoods = goodsOf();
  for (const [k, v] of Object.entries(items)) {
    nextGoods[k] = (nextGoods[k] ?? 0) + v;
  }
  store.goodsByPlayer.set(pid, nextGoods);

  const nextClaimAtMs = input.nowMs + (lagoon?86400000:DEEP_TREASURE_COOLDOWN_MS);
  const receipt = input.receiptId ?? `dt_${crypto.randomUUID().replace(/-/g, "")}`;
  store.claims.push({
    playerId: pid,
    site: site.id,
    reqId: input.reqId,
    receipt,
    items,
    claimedAtMs: input.nowMs,
    nextClaimAtMs,
  });

  return {
    ok: true,
    site: site.id,
    receipt,
    nextClaimAt: nextClaimAtMs,
    items,
    goods: nextGoods,
  };
}

type DeepTreasureCtx = {
  xpEnabled?: boolean;
  db: any;
  whoAmI: (b: Record<string, unknown>) => Promise<{ pid: string; raw: string; owner: boolean; wallet: string | null } | null>;
  ownedSet: (pid: string) => Promise<Set<string>>;
  getGear: (who: { pid: string; owner: boolean; wallet: string | null }, b: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  json: (status: number, body: Record<string, unknown>) => Response;
};

const missingDeepTreasure = (e: any) =>
  /pvp_deep_treasure_|PGRST202|42883|42P01/.test(`${e?.code || ""} ${e?.message || ""}`);

// The existing AFTER INSERT claim trigger grants three Musket Parts, but
// old claims can predate that trigger or have no grant. Disclose only the
// exact committed inventory ledger receipt, never assume or re-award it.
async function readWreckParts(db: any, pid: string, receipt: unknown): Promise<number | null> {
  if (typeof receipt !== "string" || !/^dt_[a-f0-9]{32}$/.test(receipt)) return null;
  try {
    const { data, error } = await db.from("pvp_inv_log").select("delta")
      .eq("player_id", pid).eq("item", "val:musket_parts").eq("source", "find")
      .eq("why", "parts_wreck").eq("ref", receipt).gt("delta", 0).limit(2);
    return !error && Array.isArray(data) && data.length === 1 && data[0]?.delta === 3 ? 3 : null;
  } catch { return null; } // loot claim remains valid if optional receipt read is unavailable
}

export async function deepTreasureAction(
  ctx: DeepTreasureCtx,
  action: DeepTreasureAction,
  b: Record<string, unknown>,
): Promise<Response> {
  if (action !== "deep_treasure_claim") return ctx.json(400, { error: "bad action" });

  // Always derive canonical player identity strictly from whoAmI(b); never trust body.player
  const who = await ctx.whoAmI(b);
  if (!who) return ctx.json(401, { ok: false, error: "no identity" });

  const site = getDeepTreasureSite(b.site);
  if (!site) return ctx.json(400, { ok: false, error: "invalid site" });

  const reqId = typeof b.reqId === "string" ? b.reqId.trim() : "";
  if (!isValidReqId(reqId)) return ctx.json(400, { ok: false, error: "bad reqId" });

  try {
    const [gear, own] = await Promise.all([
      ctx.getGear(who, b),
      who.owner ? Promise.resolve(new Set<string>()) : ctx.ownedSet(who.pid),
    ]);
    const entitled = hasScubaEntitlement(gear, own, who.owner);

    const { data, error } = await ctx.db.rpc("pvp_deep_treasure_claim", {
      p_player: who.pid,
      p_site: site.id,
      p_req: reqId,
      p_entitled: entitled,
    });
    if (error) throw error;

    if (!data?.ok) {
      const body: Record<string, unknown> = {
        ok: false,
        error: String(data?.error || "claim failed"),
      };
      if (Number.isFinite(Number(data?.nextClaimAt))) body.nextClaimAt = Number(data.nextClaimAt);
      if (Number.isFinite(Number(data?.cap))) body.cap = Number(data.cap);
      return ctx.json(409, body);
    }

    const out: Record<string, unknown> = {
      ok: true,
      site: data.site,
      receipt: data.receipt,
      ...await earnedActivityXp(ctx, who.pid, "deep_salvage", data.receipt, data),
      nextClaimAt: Number(data.nextClaimAt),
      items: data.items ?? {},
      goods: data.goods ?? {},
    };
    // Scope is the canonical authenticated claim owner, not a request field.
    const parts = await readWreckParts(ctx.db, who.pid, data.receipt);
    if (parts !== null) out.musketParts = parts;
    if (data.retry === true) out.retry = true;
    return ctx.json(200, out);
  } catch (e: any) {
    if (missingDeepTreasure(e)) {
      return ctx.json(503, { ok: false, error: "deep treasure pending", pending: true });
    }
    console.error("[deep_treasure]", action, e?.code || "", e?.message || e);
    return ctx.json(500, { ok: false, error: "deep treasure error" });
  }
}

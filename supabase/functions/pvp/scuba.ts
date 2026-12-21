// PUMPFUN PIRATES · Server-authoritative Scuba oxygen & drowning state.
// Mirrors migrations 20261221010000_scuba_oxygen_state.sql & 20261221020000_deep_treasure_claims.sql.
// Pure TypeScript with zero npm: imports so Node v24 & Deno unit tests can import directly.

export const SCUBA_CONFIG = Object.freeze({
  graceNoKitSec: 10,
  kitDurationSec: 120,
  drainPerSec: 10,
  resetsOnSurface: true,
});

export const DEEP_TREASURE_ADVERTISED_VERSION = "wrecks-v1";
export const LAGOON_TREASURE_ADVERTISED_VERSION = "lagoon-v1";

export const SCUBA_SURFACE_CONFIRM_MS = 1000;
export const SCUBA_MAX_TICK_DT_SEC = 30;
export const SCUBA_LETHAL_DRAIN_HP = 100;
export const SCUBA_MIN_POS_DT_SEC = 0.25;
export const SCUBA_MAX_SPEED_3D = 12.0;
export const SCUBA_SPEED_SLACK = 4.0;
export const SCUBA_MAX_SPEED_Y = 8.0;
export const SCUBA_SPEED_Y_SLACK = 3.0;
export const SCUBA_DEPTH_Y_SLACK = 3.5;

export const SCUBA_MODES = ["surface", "free_swim", "salvage", "canoe", "menu"] as const;
export type ScubaMode = (typeof SCUBA_MODES)[number];

export const SCUBA_ACTIONS = ["scuba_state", "scuba_tick"] as const;
export type ScubaAction = (typeof SCUBA_ACTIONS)[number];

const HARBOR_INSTANCE_RE = /^(harbor|pfp-harbor)([:_-][a-z0-9_-]{1,32})?$/;

export interface ScubaRow {
  submerged: boolean;
  airLeft: number;
  maxAir: number;
  submergedSinceMs: number | null;
  surfacedSinceMs: number | null;
  lastTickMs: number;
  mode: ScubaMode;
  totalDrain: number;
  posX?: number | null;
  posY?: number | null;
  posZ?: number | null;
  depth?: number | null;
  instance?: string | null;
  posUpdatedMs?: number | null;
  posVerified?: boolean;
  posSamples?: number;
  posRejectReason?: string | null;
}

export interface ScubaTickInput {
  submerged: boolean;
  entitled: boolean;
  mode?: string;
  respawn?: boolean;
  x?: number | null;
  y?: number | null;
  z?: number | null;
  depth?: number | null;
  instance?: string | null;
}

export interface ScubaTickResult {
  state: ScubaRow;
  drowning: boolean;
  damage: number;
  refilled: boolean;
  entitled: boolean;
  divePosVerified: boolean;
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const finiteNum = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

export const cleanScubaMode = (m: unknown): ScubaMode =>
  typeof m === "string" && (SCUBA_MODES as readonly string[]).includes(m) ? (m as ScubaMode) : "free_swim";

// Authoritative entitlement check: ONLY server-verified gear + pvp_owned (or owner) grants scuba_kit.
// Never trusts client wardrobe flags or client-reported hasKit booleans.
export function hasScubaEntitlement(
  gear: Record<string, unknown> | null | undefined,
  owned: ReadonlySet<string>,
  owner: boolean,
): boolean {
  if (!gear || gear.scuba !== "scuba_kit") return false;
  return owner || owned.has("gear:scuba:scuba_kit");
}

function isHarborInst(inst: string | null): boolean {
  return inst !== null && HARBOR_INSTANCE_RE.test(inst);
}

// Extract optional dive telemetry from scuba_tick body (supports flat x/y/z or nested pos:{x,y,z}; instance or world)
export function parseScubaDiveTelemetry(b: Record<string, unknown>): {
  x: number | null;
  y: number | null;
  z: number | null;
  depth: number | null;
  instance: string | null;
} {
  const pos = b.pos && typeof b.pos === "object" ? (b.pos as Record<string, unknown>) : null;
  const x = finiteNum(b.x ?? pos?.x);
  const y = finiteNum(b.y ?? pos?.y);
  const z = finiteNum(b.z ?? pos?.z);
  const depth = finiteNum(b.depth);
  const rawInst = typeof b.instance === "string" ? b.instance : typeof b.world === "string" ? b.world : null;
  const instance = rawInst ? rawInst.trim().toLowerCase() : null;
  return { x, y, z, depth, instance };
}

// Pure deterministic state transition (1:1 parity with SQL public.pvp_scuba_tick).
export function stepScubaState(
  prev: ScubaRow | null,
  input: ScubaTickInput,
  nowMs: number,
): ScubaTickResult {
  const entitled = !!input.entitled;
  const maxAir = entitled ? SCUBA_CONFIG.kitDurationSec : SCUBA_CONFIG.graceNoKitSec;
  const sub = !!input.submerged;
  const mode: ScubaMode = sub ? cleanScubaMode(input.mode) : "surface";

  const px = finiteNum(input.x);
  const py = finiteNum(input.y);
  const pz = finiteNum(input.z);
  const pdepth = finiteNum(input.depth);
  const hasPos = px !== null && py !== null && pz !== null && pdepth !== null;
  const inst = typeof input.instance === "string" ? input.instance.trim().toLowerCase() : null;

  const validBounds =
    hasPos &&
    Math.abs(px!) <= 5000 &&
    Math.abs(pz!) <= 5000 &&
    py! >= -80 &&
    py! <= 80 &&
    pdepth! >= 0 &&
    pdepth! <= 80 &&
    Math.abs((Math.hypot(px! - 685,pz! - 20) <= 24 ? 20.05 : 0) - py! - pdepth!) <= SCUBA_DEPTH_Y_SLACK;

  if (!prev) {
    let posX: number | null = null;
    let posY: number | null = null;
    let posZ: number | null = null;
    let depth: number | null = null;
    let posInst: string | null = null;
    let posUpdatedMs: number | null = null;
    let posSamples = 0;
    const posVerified = false;

    if (sub && mode === "free_swim" && validBounds && isHarborInst(inst)) {
      posX = px;
      posY = py;
      posZ = pz;
      depth = pdepth;
      posInst = inst;
      posUpdatedMs = nowMs;
      posSamples = 1;
    }

    const state: ScubaRow = {
      submerged: sub,
      airLeft: maxAir,
      maxAir,
      submergedSinceMs: sub ? nowMs : null,
      surfacedSinceMs: sub ? null : nowMs,
      lastTickMs: nowMs,
      mode,
      totalDrain: 0,
      posX,
      posY,
      posZ,
      depth,
      instance: posInst,
      posUpdatedMs,
      posVerified,
      posSamples,
      posRejectReason: null,
    };
    return { state, drowning: false, damage: 0, refilled: false, entitled, divePosVerified: false };
  }

  // Respawn reset is ONLY permitted after lethal drowning drain (>= 100 HP)
  if (input.respawn && prev.totalDrain >= SCUBA_LETHAL_DRAIN_HP) {
    const state: ScubaRow = {
      submerged: false,
      airLeft: maxAir,
      maxAir,
      submergedSinceMs: null,
      surfacedSinceMs: nowMs,
      lastTickMs: nowMs,
      mode: "surface",
      totalDrain: 0,
      posX: null,
      posY: null,
      posZ: null,
      depth: null,
      instance: null,
      posUpdatedMs: null,
      posVerified: false,
      posSamples: 0,
      posRejectReason: null,
    };
    return { state, drowning: false, damage: 0, refilled: true, entitled, divePosVerified: false };
  }

  const dtSec = Math.min(SCUBA_MAX_TICK_DT_SEC, Math.max(0, (nowMs - prev.lastTickMs) / 1000));
  let airLeft = Math.min(prev.airLeft, maxAir); // losing kit clamps down; equipping mid-dive never refills
  let totalDrain = prev.totalDrain;
  let submergedSinceMs = prev.submergedSinceMs;
  let surfacedSinceMs = prev.surfacedSinceMs;
  let damage = 0;
  let refilled = false;

  if (sub) {
    surfacedSinceMs = null;
    if (submergedSinceMs === null) submergedSinceMs = nowMs;
    if (prev.submerged) {
      if (dtSec <= airLeft) {
        airLeft = r2(airLeft - dtSec);
      } else {
        const overSec = dtSec - airLeft;
        airLeft = 0;
        damage = r2(overSec * SCUBA_CONFIG.drainPerSec);
        totalDrain = r2(totalDrain + damage);
      }
    }
  } else {
    if (surfacedSinceMs === null) surfacedSinceMs = nowMs;
    if (nowMs - surfacedSinceMs >= SCUBA_SURFACE_CONFIRM_MS) {
      airLeft = maxAir;
      totalDrain = 0;
      submergedSinceMs = null;
      refilled = true;
    }
  }

  // Dive location evidence evaluation (fail-closed)
  let posX: number | null = null;
  let posY: number | null = null;
  let posZ: number | null = null;
  let depth: number | null = null;
  let posInst: string | null = null;
  let posUpdatedMs: number | null = null;
  let posVerified = false;
  let posSamples = 0;
  let posRejectReason: string | null = null;

  if (!sub || mode !== "free_swim") {
    // Surfaced or non-free-swim mode clears dive location evidence
  } else if (!hasPos) {
    posX = prev.posX ?? null;
    posY = prev.posY ?? null;
    posZ = prev.posZ ?? null;
    depth = prev.depth ?? null;
    posInst = prev.instance ?? null;
    posUpdatedMs = prev.posUpdatedMs ?? null;
    posVerified = false;
    posSamples = 0;
    posRejectReason = "missing_pos";
  } else if (!isHarborInst(inst)) {
    posInst = inst;
    posRejectReason = "wrong_instance";
  } else if (!validBounds) {
    posInst = inst;
    posRejectReason = "bad_bounds";
  } else if (prev.posUpdatedMs != null && (nowMs - prev.posUpdatedMs) / 1000 < SCUBA_MIN_POS_DT_SEC) {
    posX = prev.posX ?? null;
    posY = prev.posY ?? null;
    posZ = prev.posZ ?? null;
    depth = prev.depth ?? null;
    posInst = prev.instance ?? null;
    posUpdatedMs = prev.posUpdatedMs;
    posVerified = !!prev.posVerified;
    posSamples = prev.posSamples ?? 0;
    posRejectReason = "rate_limited";
  } else if (
    prev.submerged &&
    prev.posUpdatedMs != null &&
    prev.posX != null &&
    prev.posY != null &&
    prev.posZ != null &&
    prev.instance === inst &&
    (nowMs - prev.posUpdatedMs) / 1000 <= SCUBA_MAX_TICK_DT_SEC
  ) {
    const posDt = Math.max(SCUBA_MIN_POS_DT_SEC, (nowMs - prev.posUpdatedMs) / 1000);
    const dist3d = Math.hypot(px! - prev.posX, py! - prev.posY, pz! - prev.posZ);
    const dy = Math.abs(py! - prev.posY);
    if (
      dist3d > SCUBA_MAX_SPEED_3D * posDt + SCUBA_SPEED_SLACK ||
      dy > SCUBA_MAX_SPEED_Y * posDt + SCUBA_SPEED_Y_SLACK
    ) {
      posInst = inst;
      posRejectReason = "travel_speed";
    } else {
      posX = px;
      posY = py;
      posZ = pz;
      depth = pdepth;
      posInst = inst;
      posUpdatedMs = nowMs;
      posSamples = Math.min(1000, (prev.posSamples ?? 0) + 1);
      posVerified = posSamples >= 2;
    }
  } else {
    posX = px;
    posY = py;
    posZ = pz;
    depth = pdepth;
    posInst = inst;
    posUpdatedMs = nowMs;
    posSamples = 1;
    posVerified = false;
  }

  const state: ScubaRow = {
    submerged: sub,
    airLeft: r2(Math.max(0, Math.min(maxAir, airLeft))),
    maxAir,
    submergedSinceMs,
    surfacedSinceMs,
    lastTickMs: nowMs,
    mode,
    totalDrain: r2(totalDrain),
    posX,
    posY,
    posZ,
    depth,
    instance: posInst,
    posUpdatedMs,
    posVerified,
    posSamples,
    posRejectReason,
  };

  return {
    state,
    drowning: sub && state.airLeft <= 0,
    damage,
    refilled,
    entitled,
    divePosVerified: posVerified,
  };
}

type ScubaCtx = {
  db: any;
  whoAmI: (b: Record<string, unknown>) => Promise<{ pid: string; raw: string; owner: boolean; wallet: string | null } | null>;
  ownedSet: (pid: string) => Promise<Set<string>>;
  getGear: (who: { pid: string; owner: boolean; wallet: string | null }, b: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  json: (status: number, body: Record<string, unknown>) => Response;
};

const missingScuba = (e: any) => /pvp_scuba_|PGRST202|42883|42P01/.test(`${e?.code || ""} ${e?.message || ""}`);

export async function scubaAction(ctx: ScubaCtx, action: ScubaAction, b: Record<string, unknown>): Promise<Response> {
  const who = await ctx.whoAmI(b);
  if (!who) return ctx.json(401, { error: "no identity" });

  try {
    const [gear, own] = await Promise.all([
      ctx.getGear(who, b),
      who.owner ? Promise.resolve(new Set<string>()) : ctx.ownedSet(who.pid),
    ]);
    const entitled = hasScubaEntitlement(gear, own, who.owner);
    const maxAir = entitled ? SCUBA_CONFIG.kitDurationSec : SCUBA_CONFIG.graceNoKitSec;

    if (action === "scuba_state") {
      const { data: row, error } = await ctx.db
        .from("pvp_scuba_state")
        .select("submerged, air_left, max_air, mode, total_drain, last_tick_at, pos_verified")
        .eq("player_id", who.pid)
        .maybeSingle();
      if (error) throw error;
      const airLeft = row ? Math.min(Number(row.air_left) || 0, maxAir) : maxAir;
      const submerged = !!row?.submerged;
      return ctx.json(200, {
        ok: true,
        submerged,
        airLeft: r2(airLeft),
        maxAir,
        drowning: submerged && airLeft <= 0,
        damage: 0,
        totalDrain: r2(Number(row?.total_drain) || 0),
        entitled,
        mode: row?.mode ?? "surface",
        deepTreasureVersion: DEEP_TREASURE_ADVERTISED_VERSION,
        lagoonTreasureVersion: LAGOON_TREASURE_ADVERTISED_VERSION,
        divePosVerified: !!row?.pos_verified,
        serverTimeMs: Date.now(),
        config: SCUBA_CONFIG,
      });
    }

    if (action === "scuba_tick") {
      if (typeof b.submerged !== "boolean") return ctx.json(400, { error: "bad request" });
      const mode = cleanScubaMode(b.mode);
      const respawn = b.respawn === true;
      const tel = parseScubaDiveTelemetry(b);
      const { data, error } = await ctx.db.rpc("pvp_scuba_tick", {
        p_player: who.pid,
        p_submerged: b.submerged,
        p_entitled: entitled,
        p_mode: mode,
        p_respawn: respawn,
        p_x: tel.x,
        p_y: tel.y,
        p_z: tel.z,
        p_depth: tel.depth,
        p_instance: tel.instance,
      });
      if (error) throw error;
      if (!data?.ok) return ctx.json(409, { error: data?.why || "scuba tick failed" });
      return ctx.json(200, {
        ...data,
        deepTreasureVersion: DEEP_TREASURE_ADVERTISED_VERSION,
        lagoonTreasureVersion: LAGOON_TREASURE_ADVERTISED_VERSION,
      });
    }

    return ctx.json(400, { error: "bad action" });
  } catch (e: any) {
    if (missingScuba(e)) {
      return ctx.json(503, { error: "scuba pending", pending: true, config: SCUBA_CONFIG });
    }
    console.error("[scuba]", action, e?.code || "", e?.message || e);
    return ctx.json(500, { error: "scuba error" });
  }
}

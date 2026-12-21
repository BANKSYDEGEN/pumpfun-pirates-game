// PUMPFUN PIRATES · Server-authoritative Scuba oxygen & drowning state.
// Mirrors migration 20261221010000_scuba_oxygen_state.sql (pvp_scuba_state / pvp_scuba_tick).
// Pure TypeScript with zero npm: imports so Node v24 & Deno unit tests can import directly.

export const SCUBA_CONFIG = Object.freeze({
  graceNoKitSec: 10,
  kitDurationSec: 120,
  drainPerSec: 10,
  resetsOnSurface: true,
});

export const SCUBA_SURFACE_CONFIRM_MS = 1000;
export const SCUBA_MAX_TICK_DT_SEC = 30;
export const SCUBA_LETHAL_DRAIN_HP = 100;
export const SCUBA_MODES = ["surface", "free_swim", "salvage", "canoe", "menu"] as const;
export type ScubaMode = (typeof SCUBA_MODES)[number];

export const SCUBA_ACTIONS = ["scuba_state", "scuba_tick"] as const;
export type ScubaAction = (typeof SCUBA_ACTIONS)[number];

export interface ScubaRow {
  submerged: boolean;
  airLeft: number;
  maxAir: number;
  submergedSinceMs: number | null;
  surfacedSinceMs: number | null;
  lastTickMs: number;
  mode: ScubaMode;
  totalDrain: number;
}

export interface ScubaTickInput {
  submerged: boolean;
  entitled: boolean;
  mode?: string;
  respawn?: boolean;
}

export interface ScubaTickResult {
  state: ScubaRow;
  drowning: boolean;
  damage: number;
  refilled: boolean;
  entitled: boolean;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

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

  if (!prev) {
    const state: ScubaRow = {
      submerged: sub,
      airLeft: maxAir,
      maxAir,
      submergedSinceMs: sub ? nowMs : null,
      surfacedSinceMs: sub ? null : nowMs,
      lastTickMs: nowMs,
      mode,
      totalDrain: 0,
    };
    return { state, drowning: false, damage: 0, refilled: false, entitled };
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
    };
    return { state, drowning: false, damage: 0, refilled: true, entitled };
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

  const state: ScubaRow = {
    submerged: sub,
    airLeft: r2(Math.max(0, Math.min(maxAir, airLeft))),
    maxAir,
    submergedSinceMs,
    surfacedSinceMs,
    lastTickMs: nowMs,
    mode,
    totalDrain: r2(totalDrain),
  };

  return {
    state,
    drowning: sub && state.airLeft <= 0,
    damage,
    refilled,
    entitled,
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
        .select("submerged, air_left, max_air, mode, total_drain, last_tick_at")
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
        serverTimeMs: Date.now(),
        config: SCUBA_CONFIG,
      });
    }

    if (action === "scuba_tick") {
      if (typeof b.submerged !== "boolean") return ctx.json(400, { error: "bad request" });
      const mode = cleanScubaMode(b.mode);
      const respawn = b.respawn === true;
      const { data, error } = await ctx.db.rpc("pvp_scuba_tick", {
        p_player: who.pid,
        p_submerged: b.submerged,
        p_entitled: entitled,
        p_mode: mode,
        p_respawn: respawn,
      });
      if (error) throw error;
      if (!data?.ok) return ctx.json(409, { error: data?.why || "scuba tick failed" });
      return ctx.json(200, data);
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

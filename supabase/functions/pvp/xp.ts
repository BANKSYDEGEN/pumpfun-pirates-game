// PUMPFUN PIRATES · account XP (Level 1-50, 133,875 XP) and player Prestige (migration 20261219235500_player_xp_prestige.sql).
// Rollout flag: PFP_XP_ENABLED === "true" (default OFF).
// Device-only XP (js/deviceXp.js) is NEVER accepted, merged, or imported here.
// Ship Prestige (pvp_prestige / pvp_owned) is untouched and never repurposed.
import { ttlMemo, BOARD_TTL_MS } from "./memo.ts";

export const XP_MAX_LEVEL = 50;
export const SKELETON_ENTITLEMENT = "cosmetic:skeleton";

// Exact XP curve: Level 1 starts at 0 XP; to reach L = 2..50, add nearest multiple of 25 to 100 + 45*(L-2) + 2*(L-2)^2.
// Checkpoints: L1=0, L2=100, L3=250, L4=450, L49=127,000, L50=133,875.
export const XP_LEVEL_THRESHOLDS: readonly number[] = (() => {
  const t: number[] = [0];
  for (let level = 2; level <= XP_MAX_LEVEL; level++) {
    const i = level - 2;
    const step = 25 * Math.round((100 + 45 * i + 2 * i * i) / 25);
    t.push(t[t.length - 1] + step);
  }
  return Object.freeze(t);
})();

export const XP_MAX_CYCLE = XP_LEVEL_THRESHOLDS[XP_LEVEL_THRESHOLDS.length - 1]; // 133875

export const XP_ACTIONS = ["player_progress", "player_prestige"] as const;
export type XpAction = (typeof XP_ACTIONS)[number];

export const PVP_KILL_XP = 75;
export const TREASURE_MAP_XP: Readonly<Record<string, number>> = Object.freeze({
  common: 100,
  rare: 200,
  legendary: 400,
});

// Authoritative server-verified sources currently enabled (all others stay disabled until a durable server-verified source exists)
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const ACTIVITY_XP = Object.freeze({
  fish_landed: { amount: 10, max: 12, event: UUID },
  deep_salvage: { amount: 100, max: 4, event: /^dt_[a-f0-9]{32}$/ },
  ctf_capture: { amount: 50, max: 4, event: /^[A-Za-z0-9_:-]{8,64}$/ },
  patrol_defeat: { amount: 25, max: 12, event: UUID },
  tavern_rum: { amount: 30, max: 4, event: /^[A-Za-z0-9_:-]{8,64}$/ },
} as const);
export type ActivityXpSource = keyof typeof ACTIVITY_XP;
export const TRUSTED_XP_SOURCES = new Set<string>(["pvp_kill", "treasure_map", ...Object.keys(ACTIVITY_XP)]);

export type XpCtx = {
  db: any;
  whoAmI: (b: Record<string, unknown>) => Promise<{ raw: string; pid: string; wallet: string | null; owner: boolean } | null>;
  json: (status: number, body: Record<string, unknown>) => Response;
  xpEnabled?: boolean;
};

let xpBoardMemo = ttlMemo<XpBoardRow[]>(BOARD_TTL_MS);

export function isXpEnabled(override?: boolean): boolean {
  if (typeof override === "boolean") return override;
  try {
    const deno = (globalThis as any).Deno;
    return deno?.env?.get?.("PFP_XP_ENABLED") === "true";
  } catch {
    return false;
  }
}

export function levelProgressFromCycleXp(rawCycleXp: number) {
  const cycleXp = Number.isFinite(rawCycleXp) && rawCycleXp > 0 ? Math.floor(rawCycleXp) : 0;
  let level = 1;
  while (level < XP_MAX_LEVEL && XP_LEVEL_THRESHOLDS[level] <= cycleXp) level++;
  const floor = XP_LEVEL_THRESHOLDS[level - 1];
  const isMaxLevel = level >= XP_MAX_LEVEL;
  const nextLevelXp = isMaxLevel ? null : XP_LEVEL_THRESHOLDS[level];
  const inLevelXp = isMaxLevel ? 0 : cycleXp - floor;
  const toNextLevelXp = isMaxLevel ? 0 : (nextLevelXp as number) - cycleXp;
  return { level, cycleXp, nextLevelXp, inLevelXp, toNextLevelXp, isMaxLevel };
}

export function formatKd(kills: number, deaths: number): number {
  const k = Math.max(0, Math.floor(Number(kills) || 0));
  const d = Math.max(0, Math.floor(Number(deaths) || 0));
  return d === 0 ? k : Math.round((k / d) * 100) / 100;
}

export type XpBoardRow = {
  rank: number;
  name: string;
  lifetimeXp: number;
  level: number;
  prestige: number;
  kills: number;
  deaths: number;
  kd: number;
};

// Public board sanitizer: NEVER exposes player_id, account IDs, device IDs, or wallet addresses.
export function sanitizeBoardRows(rows: unknown): XpBoardRow[] {
  if (!Array.isArray(rows)) return [];
  const out: XpBoardRow[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r: any = rows[i];
    if (!r || typeof r !== "object") continue;
    const kills = Math.max(0, Math.floor(Number(r.kills) || 0));
    const deaths = Math.max(0, Math.floor(Number(r.deaths) || 0));
    const cycleXp = Math.max(0, Math.floor(Number(r.cycle_xp) || 0));
    const lifetimeXp = Math.max(0, Math.floor(Number(r.lifetime_xp) || 0));
    const prestige = Math.max(0, Math.floor(Number(r.prestige) || 0));
    const rank = Math.max(1, Math.floor(Number(r.rank) || i + 1));
    const name = typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 20) : "PIRATE";
    out.push({
      rank,
      name,
      lifetimeXp,
      level: levelProgressFromCycleXp(cycleXp).level,
      prestige,
      kills,
      deaths,
      kd: formatKd(kills, deaths),
    });
  }
  return out;
}

export function dropXpBoardMemo() {
  // Retire in-flight pre-rename reads too; they cannot repopulate the new memo.
  xpBoardMemo = ttlMemo<XpBoardRow[]>(BOARD_TTL_MS);
}

export async function awardTrustedXp(
  ctx: Pick<XpCtx, "db" | "xpEnabled">,
  input: {
    playerId: string;
    source: string;
    eventId: string;
    amount: number;
    metadata?: Record<string, unknown>;
  },
): Promise<{ ok: boolean; skipped?: boolean; duplicate?: boolean; awardedXp?: number; reason?: string; data?: any }> {
  if (!isXpEnabled(ctx.xpEnabled)) return { ok: false, skipped: true, reason: "xp_disabled" };
  if (!TRUSTED_XP_SOURCES.has(input.source)) return { ok: false, skipped: true, reason: "untrusted_source" };
  const amount = Math.floor(Number(input.amount));
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 10000) return { ok: false, skipped: true, reason: "bad_amount" };
  if (typeof input.playerId !== "string" || !input.playerId) return { ok: false, skipped: true, reason: "bad_player" };
  if (typeof input.eventId !== "string" || !input.eventId.trim() || input.eventId.length > 128) return { ok: false, skipped: true, reason: "bad_event_id" };

  const { data, error } = await ctx.db.rpc("pvp_xp_award", {
    p_player: input.playerId,
    p_source: input.source,
    p_event_id: input.eventId,
    p_amount: amount,
    p_metadata: input.metadata ?? {},
  });
  if (error) throw error;
  if (!data?.ok) return { ok: false, reason: String(data?.why || "refused"), data };
  return {
    ok: true,
    duplicate: !!data.duplicate,
    awardedXp: Number(data.awarded_xp) || 0,
    data,
  };
}

// Runs only after a fresh existing game transaction succeeds. XP is incidental:
// a capped/unavailable award never turns a paid gameplay receipt into an error.
export async function earnedActivityXp(
  ctx: Pick<XpCtx, "db" | "xpEnabled">,
  playerId: string,
  source: ActivityXpSource,
  eventId: unknown,
  receipt: { ok?: boolean; retry?: boolean } | null,
): Promise<{ xpEarned?: number }> {
  const rule = ACTIVITY_XP[source];
  if (!rule || !isXpEnabled(ctx.xpEnabled) || receipt?.ok !== true || receipt.retry === true ||
      typeof eventId !== "string" || !rule.event.test(eventId)) return {};
  try {
    // Rate-limit the XP independently of loot. The atomic award ledger still
    // dedupes a receipt if it reaches this helper twice in the same window.
    const { data, error } = await ctx.db.rpc("pvp_rl_hit", {
      p_key: "xp:" + source + ":" + playerId, p_window_s: 3600, p_max: rule.max,
    });
    if (error) throw error;
    if (data !== true) return {};
    const award = await awardTrustedXp(ctx, { playerId, source, eventId, amount: rule.amount });
    if (award.ok && !award.duplicate && award.awardedXp) {
      dropXpBoardMemo();
      return { xpEarned: award.awardedXp };
    }
  } catch (e: any) {
    console.warn("[activity_xp]", source, e?.code || "award unavailable");
  }
  return {};
}

// Trusted hook #1: confirmed new PvP player kill (75 XP, deduped by stored pvp_kills.id).
// Called ONLY after pvp_claim_kill returns "recorded" (both sides confirmed, seated, anti-boost checks passed).
export async function awardPvpKillXp(
  ctx: Pick<XpCtx, "db" | "xpEnabled">,
  claim: { room: string; killerNet: string; victimNet: string; life: number },
) {
  if (!isXpEnabled(ctx.xpEnabled)) return { ok: false, skipped: true, reason: "xp_disabled" };
  const { data: row, error } = await ctx.db
    .from("pvp_kills")
    .select("id, killer_id")
    .eq("room", claim.room)
    .eq("killer_net", claim.killerNet)
    .eq("victim_net", claim.victimNet)
    .eq("life", claim.life)
    .maybeSingle();
  if (error) throw error;
  if (!row || row.id == null || !row.killer_id) return { ok: false, skipped: true, reason: "kill_row_missing" };
  return await awardTrustedXp(ctx, {
    playerId: String(row.killer_id),
    source: "pvp_kill",
    eventId: String(row.id),
    amount: PVP_KILL_XP,
    metadata: { room: claim.room },
  });
}

// Trusted hook #2: server-minted treasure map dig (100/200/400 XP by server-owned pvp_maps.tier, deduped by map UUID).
export async function awardTreasureMapXp(
  ctx: Pick<XpCtx, "db" | "xpEnabled">,
  dig: { playerId: string; mapId: string; tier: string },
) {
  if (!isXpEnabled(ctx.xpEnabled)) return { ok: false, skipped: true, reason: "xp_disabled" };
  const amount = TREASURE_MAP_XP[dig.tier] ?? 0;
  if (amount <= 0) return { ok: false, skipped: true, reason: "unknown_tier" };
  return await awardTrustedXp(ctx, {
    playerId: dig.playerId,
    source: "treasure_map",
    eventId: dig.mapId,
    amount,
    metadata: { tier: dig.tier },
  });
}

const missingMigration = (e: any) =>
  /pvp_xp_|pvp_player_progress|pvp_player_prestige|player_progress|PGRST202|42883|42P01/.test((e?.code || "") + " " + (e?.message || ""));

export async function xpAction(ctx: XpCtx, action: XpAction, b: Record<string, unknown>): Promise<Response> {
  const enabled = isXpEnabled(ctx.xpEnabled);

  if (action === "player_progress") {
    const who = await ctx.whoAmI(b);
    if (!who) return ctx.json(401, { error: "no identity" });
    if (!enabled) {
      return ctx.json(200, {
        ok: true,
        enabled: false,
        level: 1,
        cycleXp: 0,
        lifetimeXp: 0,
        nextLevelXp: XP_LEVEL_THRESHOLDS[1],
        prestige: 0,
        silverAuraEligible: false,
        revision: 0,
        skeletonUnlocked: false,
        rank: null,
        kills: 0,
        deaths: 0,
        kd: 0,
        board: [],
      });
    }
    try {
      const { data: prog, error } = await ctx.db.rpc("pvp_player_progress_get", { p_player: who.pid });
      if (error) throw error;
      if (!prog?.ok) return ctx.json(400, { error: String(prog?.why || "bad_player") });

      const cycleXp = Math.max(0, Math.floor(Number(prog.cycle_xp) || 0));
      const lifetimeXp = Math.max(0, Math.floor(Number(prog.lifetime_xp) || 0));
      const prestige = Math.max(0, Math.floor(Number(prog.prestige) || 0));
      const revision = Math.max(0, Math.floor(Number(prog.revision) || 0));
      const kills = Math.max(0, Math.floor(Number(prog.kills) || 0));
      const deaths = Math.max(0, Math.floor(Number(prog.deaths) || 0));
      const lv = levelProgressFromCycleXp(cycleXp);

      let board: XpBoardRow[] = [];
      if (b.board !== false) {
        const limit = Math.min(100, Math.max(1, Math.floor(Number(b.limit) || 50)));
        board = await xpBoardMemo.get(String(limit), async () => {
          const { data: rows, error: bErr } = await ctx.db.rpc("pvp_xp_board", { p_limit: limit });
          if (bErr) throw bErr;
          return sanitizeBoardRows(rows);
        });
      }

      return ctx.json(200, {
        ok: true,
        enabled: true,
        level: lv.level,
        cycleXp,
        lifetimeXp,
        nextLevelXp: lv.nextLevelXp,
        prestige,
        // One existing authenticated progress RPC supplies both prestige
        // sources. Old database deployment may omit the boolean; keep its
        // existing player-prestige cosmetic behavior until it is upgraded.
        silverAuraEligible: typeof prog.silver_aura_eligible === "boolean"
          ? prog.silver_aura_eligible
          : prog.silver_aura_eligible === undefined && Number.isSafeInteger(prog.prestige) && prog.prestige >= 1 && prog.prestige <= 100,
        revision,
        skeletonUnlocked: !!prog.skeleton_unlocked,
        rank: prog.rank == null ? null : Math.max(1, Math.floor(Number(prog.rank))),
        kills,
        deaths,
        kd: formatKd(kills, deaths),
        board,
      });
    } catch (e) {
      if (missingMigration(e)) return ctx.json(503, { error: "xp_not_ready" });
      throw e;
    }
  }

  if (action === "player_prestige") {
    if (!enabled) return ctx.json(409, { error: "xp_disabled" });
    const who = await ctx.whoAmI(b);
    if (!who) return ctx.json(401, { error: "no identity" });

    // Require explicit expectedRevision (or revision) integer; never trust client level or XP
    const rawRev = b.expectedRevision !== undefined ? b.expectedRevision : b.revision;
    if (typeof rawRev !== "number" || !Number.isSafeInteger(rawRev) || rawRev < 0) {
      return ctx.json(400, { error: "bad_revision" });
    }

    try {
      const { data, error } = await ctx.db.rpc("pvp_player_prestige", {
        p_player: who.pid,
        p_expected_revision: rawRev,
      });
      if (error) throw error;
      if (!data?.ok) {
        const why = String(data?.why || "prestige_refused");
        const status = why === "stale_revision" ? 409 : 400;
        return ctx.json(status, {
          ok: false,
          error: why,
          revision: data?.revision == null ? undefined : Number(data.revision),
          needXp: data?.need_xp == null ? undefined : Number(data.need_xp),
          cycleXp: data?.cycle_xp == null ? undefined : Number(data.cycle_xp),
        });
      }

      dropXpBoardMemo();
      const lifetimeXp = Math.max(0, Math.floor(Number(data.lifetime_xp) || 0));
      const cycleXp = Math.max(0, Math.floor(Number(data.cycle_xp) || 0));
      const lv = levelProgressFromCycleXp(cycleXp);
      return ctx.json(200, {
        ok: true,
        level: lv.level,
        cycleXp,
        lifetimeXp,
        nextLevelXp: lv.nextLevelXp,
        prestige: Math.max(0, Math.floor(Number(data.prestige) || 0)),
        revision: Math.max(0, Math.floor(Number(data.revision) || 0)),
        skeletonUnlocked: !!data.skeleton_unlocked,
        skeletonNewlyGranted: !!data.skeleton_newly_granted,
      });
    } catch (e) {
      if (missingMigration(e)) return ctx.json(503, { error: "xp_not_ready" });
      throw e;
    }
  }

  return ctx.json(400, { error: "unknown action" });
}

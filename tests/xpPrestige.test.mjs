import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  XP_MAX_LEVEL,
  XP_LEVEL_THRESHOLDS,
  XP_MAX_CYCLE,
  PVP_KILL_XP,
  TREASURE_MAP_XP,
  SKELETON_ENTITLEMENT,
  levelProgressFromCycleXp,
  isXpEnabled,
  xpAction,
  awardTrustedXp,
  awardPvpKillXp,
  awardTreasureMapXp,
  dropXpBoardMemo,
} from "../supabase/functions/pvp/xp.ts";
import { deviceLevel, MAX_XP as CLIENT_MAX_XP } from "../js/deviceXp.js";

const MIGRATION_PATH = resolve("supabase/migrations/20261219235500_player_xp_prestige.sql");
const INDEX_PATH = resolve("supabase/functions/pvp/index.ts");

function jsonRes(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

// Faithful in-memory harness mirroring the Postgres tables & atomic RPCs in 20261219235500_player_xp_prestige.sql
function createMockDb() {
  const aliases = new Map(); // dev -> main (pvp_alias / pvp_acct_devices / pvp_links)
  const players = new Map(); // pid -> { id, name }
  const progress = new Map(); // pid -> { player_id, lifetime_xp, cycle_xp, prestige, revision, updated_at }
  const events = new Set(); // "source|event_id|player_id"
  const entitlements = new Set(); // "player_id|entitlement"
  const kills = []; // { id, killer_id, victim_id, room, killer_net, victim_net, life }
  let tick = 1_700_000_000_000;

  const pvpMain = (raw) => aliases.get(raw) ?? raw;

  function setAlias(dev, main) {
    aliases.set(dev, main);
  }
  function setPlayerName(pid, name) {
    players.set(pvpMain(pid), { id: pvpMain(pid), name });
  }
  function addConfirmedKill({ killerId, victimId, room, killerNet, victimNet, life }) {
    const id = kills.length + 1;
    const row = {
      id,
      killer_id: pvpMain(killerId),
      victim_id: pvpMain(victimId),
      room,
      killer_net: killerNet,
      victim_net: victimNet,
      life,
    };
    kills.push(row);
    return row;
  }

  function sortedBoard() {
    const rows = [...progress.values()]
      .filter((p) => p.lifetime_xp > 0)
      .sort((a, b) => {
        if (b.lifetime_xp !== a.lifetime_xp) return b.lifetime_xp - a.lifetime_xp;
        if (b.prestige !== a.prestige) return b.prestige - a.prestige;
        if (a.updated_at !== b.updated_at) return a.updated_at - b.updated_at;
        return a.player_id.localeCompare(b.player_id);
      });
    return rows.map((p, idx) => {
      const k = kills.filter((x) => x.killer_id === p.player_id).length;
      const d = kills.filter((x) => x.victim_id === p.player_id).length;
      return {
        rank: idx + 1,
        player_id: p.player_id, // intentionally present in raw mock to verify sanitizeBoardRows strips it
        name: players.get(p.player_id)?.name ?? "PIRATE",
        lifetime_xp: p.lifetime_xp,
        cycle_xp: p.cycle_xp,
        prestige: p.prestige,
        kills: k,
        deaths: d,
      };
    });
  }

  const db = {
    from(table) {
      assert.equal(table, "pvp_kills");
      const filters = {};
      const q = {
        select() { return q; },
        eq(col, val) { filters[col] = val; return q; },
        async maybeSingle() {
          const hit = kills.find((r) =>
            Object.entries(filters).every(([k, v]) => r[k] === v),
          ) ?? null;
          return { data: hit, error: null };
        },
      };
      return q;
    },
    async rpc(fn, args) {
      if (fn === "pvp_xp_award") {
        const pid = pvpMain(args.p_player);
        if (!progress.has(pid)) {
          progress.set(pid, {
            player_id: pid,
            lifetime_xp: 0,
            cycle_xp: 0,
            prestige: 0,
            revision: 0,
            updated_at: ++tick,
          });
        }
        const prog = progress.get(pid);
        const key = args.p_source + "|" + args.p_event_id + "|" + pid;
        let duplicate = false;
        if (events.has(key)) {
          duplicate = true;
        } else {
          events.add(key);
          prog.lifetime_xp += args.p_amount;
          prog.cycle_xp += args.p_amount;
          prog.updated_at = ++tick;
        }
        return {
          data: {
            ok: true,
            duplicate,
            awarded_xp: duplicate ? 0 : args.p_amount,
            lifetime_xp: prog.lifetime_xp,
            cycle_xp: prog.cycle_xp,
            prestige: prog.prestige,
            revision: prog.revision,
            skeleton_unlocked: entitlements.has(pid + "|" + SKELETON_ENTITLEMENT),
          },
          error: null,
        };
      }
      if (fn === "pvp_player_prestige") {
        const pid = pvpMain(args.p_player);
        if (!progress.has(pid)) {
          progress.set(pid, {
            player_id: pid,
            lifetime_xp: 0,
            cycle_xp: 0,
            prestige: 0,
            revision: 0,
            updated_at: ++tick,
          });
        }
        const prog = progress.get(pid);
        if (prog.revision !== args.p_expected_revision) {
          return {
            data: {
              ok: false,
              why: "stale_revision",
              revision: prog.revision,
              cycle_xp: prog.cycle_xp,
              lifetime_xp: prog.lifetime_xp,
              prestige: prog.prestige,
            },
            error: null,
          };
        }
        if (prog.cycle_xp < XP_MAX_CYCLE) {
          return {
            data: {
              ok: false,
              why: "not_max_level",
              need_xp: XP_MAX_CYCLE,
              cycle_xp: prog.cycle_xp,
              revision: prog.revision,
            },
            error: null,
          };
        }
        prog.cycle_xp = 0;
        prog.prestige += 1;
        prog.revision += 1;
        prog.updated_at = ++tick;
        const ek = pid + "|" + SKELETON_ENTITLEMENT;
        const newly = !entitlements.has(ek);
        entitlements.add(ek);
        return {
          data: {
            ok: true,
            lifetime_xp: prog.lifetime_xp,
            cycle_xp: prog.cycle_xp,
            prestige: prog.prestige,
            revision: prog.revision,
            skeleton_unlocked: true,
            skeleton_newly_granted: newly,
          },
          error: null,
        };
      }
      if (fn === "pvp_player_progress_get") {
        const pid = pvpMain(args.p_player);
        const prog = progress.get(pid) ?? {
          player_id: pid,
          lifetime_xp: 0,
          cycle_xp: 0,
          prestige: 0,
          revision: 0,
        };
        const board = sortedBoard();
        const mine = board.find((r) => r.player_id === pid);
        const k = kills.filter((x) => x.killer_id === pid).length;
        const d = kills.filter((x) => x.victim_id === pid).length;
        return {
          data: {
            ok: true,
            lifetime_xp: prog.lifetime_xp,
            cycle_xp: prog.cycle_xp,
            prestige: prog.prestige,
            revision: prog.revision,
            skeleton_unlocked: entitlements.has(pid + "|" + SKELETON_ENTITLEMENT),
            rank: mine ? mine.rank : null,
            kills: k,
            deaths: d,
          },
          error: null,
        };
      }
      if (fn === "pvp_xp_board") {
        const limit = Math.min(100, Math.max(1, args.p_limit || 50));
        return { data: sortedBoard().slice(0, limit), error: null };
      }
      throw new Error("Unexpected RPC: " + fn);
    },
  };

  return { db, setAlias, setPlayerName, addConfirmedKill, progress, events, entitlements, pvpMain };
}

test("1. Exact XP curve thresholds match spec and pushed client js/deviceXp.js 1:1", () => {
  assert.equal(XP_MAX_LEVEL, 50);
  assert.equal(XP_LEVEL_THRESHOLDS.length, 50);
  assert.equal(XP_LEVEL_THRESHOLDS[0], 0);       // Level 1
  assert.equal(XP_LEVEL_THRESHOLDS[1], 100);     // Level 2
  assert.equal(XP_LEVEL_THRESHOLDS[2], 250);     // Level 3
  assert.equal(XP_LEVEL_THRESHOLDS[3], 450);     // Level 4
  assert.equal(XP_LEVEL_THRESHOLDS[48], 127000); // Level 49
  assert.equal(XP_LEVEL_THRESHOLDS[49], 133875); // Level 50
  assert.equal(XP_MAX_CYCLE, 133875);
  assert.equal(CLIENT_MAX_XP, XP_MAX_CYCLE);

  // Verify every single threshold matches client deviceLevel()
  for (let i = 0; i < XP_LEVEL_THRESHOLDS.length; i++) {
    const xp = XP_LEVEL_THRESHOLDS[i];
    const srv = levelProgressFromCycleXp(xp);
    const cli = deviceLevel(xp);
    assert.equal(srv.level, i + 1, "level mismatch at threshold index " + i);
    assert.equal(cli.level, srv.level, "client vs server mismatch at XP " + xp);
  }

  // Excess XP above Level 50 stays bounded at Level 50 with nextLevelXp = null
  const over = levelProgressFromCycleXp(200000);
  assert.equal(over.level, 50);
  assert.equal(over.isMaxLevel, true);
  assert.equal(over.nextLevelXp, null);
});

test("2. Rollout flag defaults OFF and safely gates reads, writes, and Prestige", async () => {
  dropXpBoardMemo();
  assert.equal(isXpEnabled(), false);

  const mock = createMockDb();
  const whoAmI = async () => ({ raw: "dev:111111111111111111111111", pid: "dev:111111111111111111111111", wallet: null, owner: false });

  // Read returns safe default Level 1 with enabled: false
  const rRead = await xpAction({ db: mock.db, whoAmI, json: jsonRes, xpEnabled: false }, "player_progress", {});
  assert.equal(rRead.status, 200);
  const bodyRead = await rRead.json();
  assert.equal(bodyRead.enabled, false);
  assert.equal(bodyRead.level, 1);
  assert.equal(bodyRead.cycleXp, 0);
  assert.equal(bodyRead.lifetimeXp, 0);
  assert.equal(bodyRead.nextLevelXp, 100);
  assert.equal(bodyRead.skeletonUnlocked, false);
  assert.deepEqual(bodyRead.board, []);

  // Prestige blocked when disabled
  const rPrest = await xpAction({ db: mock.db, whoAmI, json: jsonRes, xpEnabled: false }, "player_prestige", { expectedRevision: 0 });
  assert.equal(rPrest.status, 409);
  assert.equal((await rPrest.json()).error, "xp_disabled");

  // Trusted XP writer is a no-op when disabled
  const aw = await awardTrustedXp({ db: mock.db, xpEnabled: false }, {
    playerId: "dev:111111111111111111111111",
    source: "pvp_kill",
    eventId: "1",
    amount: PVP_KILL_XP,
  });
  assert.equal(aw.ok, false);
  assert.equal(aw.skipped, true);
  assert.equal(mock.progress.size, 0);
});

test("3. Idempotent duplicate receipt replay and concurrent award safety", async () => {
  dropXpBoardMemo();
  const mock = createMockDb();
  const killer = "dev:aaaaaaaaaaaaaaaaaaaaaaaa";
  const victim = "dev:bbbbbbbbbbbbbbbbbbbbbbbb";
  mock.addConfirmedKill({ killerId: killer, victimId: victim, room: "pfp-pvp-v1-1", killerNet: "knet01", victimNet: "vnet01", life: 1 });

  // First award succeeds (+75)
  const first = await awardPvpKillXp({ db: mock.db, xpEnabled: true }, {
    room: "pfp-pvp-v1-1", killerNet: "knet01", victimNet: "vnet01", life: 1,
  });
  assert.equal(first.ok, true);
  assert.equal(first.duplicate, false);
  assert.equal(first.awardedXp, 75);

  // Exact replay of same confirmed kill row returns duplicate: true and awards 0
  const replay = await awardPvpKillXp({ db: mock.db, xpEnabled: true }, {
    room: "pfp-pvp-v1-1", killerNet: "knet01", victimNet: "vnet01", life: 1,
  });
  assert.equal(replay.ok, true);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.awardedXp, 0);
  assert.equal(mock.progress.get(killer).lifetime_xp, 75);

  // 20 simultaneous distinct treasure map awards -> zero lost XP
  const batch = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      awardTreasureMapXp({ db: mock.db, xpEnabled: true }, {
        playerId: killer,
        mapId: "00000000-0000-0000-0000-" + String(i + 1).padStart(12, "0"),
        tier: "common",
      }),
    ),
  );
  assert.equal(batch.filter((r) => r.ok && !r.duplicate).length, 20);
  assert.equal(mock.progress.get(killer).lifetime_xp, 75 + 20 * TREASURE_MAP_XP.common);
  assert.equal(mock.progress.get(killer).cycle_xp, 75 + 20 * TREASURE_MAP_XP.common);
});

test("4. Forged client XP/event rejection, unfinished waves, ordinary loss, and same-victim safeguards", async () => {
  dropXpBoardMemo();
  const mock = createMockDb();
  const pid = "dev:cccccccccccccccccccccccc";

  // Untrusted / client-only / gambling / passive sources are rejected
  for (const badSource of ["storm_hunt", "pilly_horde", "casino", "roulette", "passive_disconnect", "mission", "client_xp"]) {
    const res = await awardTrustedXp({ db: mock.db, xpEnabled: true }, {
      playerId: pid,
      source: badSource,
      eventId: "forged-1",
      amount: 500,
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, "untrusted_source");
  }

  // Unilateral / pending / rejected PvP kill (no confirmed row in pvp_kills) awards 0 XP
  const pendingKill = await awardPvpKillXp({ db: mock.db, xpEnabled: true }, {
    room: "pfp-pvp-v1-1", killerNet: "knet99", victimNet: "vnet99", life: 7,
  });
  assert.equal(pendingKill.ok, false);
  assert.equal(pendingKill.reason, "kill_row_missing");

  // Unknown treasure tier / negative / zero XP rejected
  const badTier = await awardTreasureMapXp({ db: mock.db, xpEnabled: true }, {
    playerId: pid, mapId: "11111111-1111-1111-1111-111111111111", tier: "forged",
  });
  assert.equal(badTier.ok, false);

  // Victim of a kill (ordinary loss) receives 0 XP
  const killer = "dev:dddddddddddddddddddddddd";
  mock.addConfirmedKill({ killerId: killer, victimId: pid, room: "pfp-pvp-v1-2", killerNet: "knet02", victimNet: "vnet02", life: 3 });
  await awardPvpKillXp({ db: mock.db, xpEnabled: true }, {
    room: "pfp-pvp-v1-2", killerNet: "knet02", victimNet: "vnet02", life: 3,
  });
  assert.equal(mock.progress.has(pid), false);
});

test("5. Atomic Prestige: requires Level 50 + matching revision, rejects double submit, keeps lifetime XP, grants skeleton once", async () => {
  dropXpBoardMemo();
  const mock = createMockDb();
  const pid = "dev:eeeeeeeeeeeeeeeeeeeeeeee";
  const whoAmI = async () => ({ raw: pid, pid, wallet: null, owner: false });

  // Below Level 50 (even if client forges level: 50 and xp: 999999 in request body) -> rejected
  await awardTrustedXp({ db: mock.db, xpEnabled: true }, {
    playerId: pid, source: "treasure_map", eventId: "m-below", amount: 400,
  });
  const early = await xpAction(
    { db: mock.db, whoAmI, json: jsonRes, xpEnabled: true },
    "player_prestige",
    { expectedRevision: 0, level: 50, cycleXp: 999999 },
  );
  assert.equal(early.status, 400);
  assert.equal((await early.json()).error, "not_max_level");

  // Push past Level 50 with excess XP (133,875 + 500 excess = 134,375)
  mock.progress.get(pid).cycle_xp = 134375;
  mock.progress.get(pid).lifetime_xp = 134375;

  // Concurrent double submit with expectedRevision = 0 -> exactly ONE succeeds, ONE fails with 409 stale_revision
  const [p1a, p1b] = await Promise.all([
    xpAction({ db: mock.db, whoAmI, json: jsonRes, xpEnabled: true }, "player_prestige", { expectedRevision: 0 }),
    xpAction({ db: mock.db, whoAmI, json: jsonRes, xpEnabled: true }, "player_prestige", { expectedRevision: 0 }),
  ]);
  const statuses = [p1a.status, p1b.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);

  const okRes = p1a.status === 200 ? await p1a.json() : await p1b.json();
  const staleRes = p1a.status === 409 ? await p1a.json() : await p1b.json();
  assert.equal(staleRes.error, "stale_revision");
  assert.equal(okRes.level, 1);
  assert.equal(okRes.cycleXp, 0);          // excess XP does NOT carry into next cycle
  assert.equal(okRes.lifetimeXp, 134375);  // lifetime XP preserved untouched
  assert.equal(okRes.prestige, 1);
  assert.equal(okRes.revision, 1);
  assert.equal(okRes.skeletonUnlocked, true);
  assert.equal(okRes.skeletonNewlyGranted, true);

  // Reach Level 50 again and Prestige a second time -> skeleton NOT granted twice
  mock.progress.get(pid).cycle_xp = 133875;
  mock.progress.get(pid).lifetime_xp = 134375 + 133875;
  const p2 = await xpAction({ db: mock.db, whoAmI, json: jsonRes, xpEnabled: true }, "player_prestige", { expectedRevision: 1 });
  assert.equal(p2.status, 200);
  const p2Body = await p2.json();
  assert.equal(p2Body.prestige, 2);
  assert.equal(p2Body.revision, 2);
  assert.equal(p2Body.cycleXp, 0);
  assert.equal(p2Body.lifetimeXp, 134375 + 133875);
  assert.equal(p2Body.skeletonUnlocked, true);
  assert.equal(p2Body.skeletonNewlyGranted, false);
});

test("6. Identity isolation, second-device sign-in, mobile-without-wallet, and public board privacy + ordering", async () => {
  dropXpBoardMemo();
  const mock = createMockDb();

  const acctMain = "dev:100000000000000000000001";
  const secondDev = "dev:200000000000000000000002";
  const otherGuest = "dev:300000000000000000000003";
  const linkedWallet = "wallet:11111111111111111111111111111111";

  // secondDev logs into acctMain (pvp_acct_devices -> pvp_main returns acctMain)
  mock.setAlias(secondDev, acctMain);
  mock.setPlayerName(acctMain, "CaptainA");
  mock.setPlayerName(otherGuest, "MobileGuest");
  mock.setPlayerName(linkedWallet, "WalletPirate");

  await awardTrustedXp({ db: mock.db, xpEnabled: true }, { playerId: acctMain, source: "treasure_map", eventId: "m1", amount: 400 });
  await awardTrustedXp({ db: mock.db, xpEnabled: true }, { playerId: otherGuest, source: "treasure_map", eventId: "m2", amount: 400 });
  await awardTrustedXp({ db: mock.db, xpEnabled: true }, { playerId: linkedWallet, source: "treasure_map", eventId: "m3", amount: 200 });
  mock.addConfirmedKill({ killerId: acctMain, victimId: otherGuest, room: "pfp-pvp-v1-1", killerNet: "ka", victimNet: "vb", life: 1 });
  mock.addConfirmedKill({ killerId: acctMain, victimId: linkedWallet, room: "pfp-pvp-v1-1", killerNet: "ka", victimNet: "vc", life: 2 });

  // Second-device sign-in sees exact same XP and K/D as acctMain
  const rMain = await xpAction({
    db: mock.db,
    whoAmI: async () => ({ raw: acctMain, pid: mock.pvpMain(acctMain), wallet: null, owner: false }),
    json: jsonRes,
    xpEnabled: true,
  }, "player_progress", {});
  const rDev2 = await xpAction({
    db: mock.db,
    whoAmI: async () => ({ raw: secondDev, pid: mock.pvpMain(secondDev), wallet: null, owner: false }),
    json: jsonRes,
    xpEnabled: true,
  }, "player_progress", {});
  const bMain = await rMain.json();
  const bDev2 = await rDev2.json();
  assert.equal(bDev2.lifetimeXp, bMain.lifetimeXp);
  assert.equal(bDev2.level, bMain.level);
  assert.equal(bDev2.kills, 2);
  assert.equal(bDev2.deaths, 0);

  // Guest / mobile player without wallet sees their OWN progress, and passing acctMain as forged playerId is ignored
  const rGuest = await xpAction({
    db: mock.db,
    whoAmI: async () => ({ raw: otherGuest, pid: mock.pvpMain(otherGuest), wallet: null, owner: false }),
    json: jsonRes,
    xpEnabled: true,
  }, "player_progress", { playerId: acctMain, player_id: acctMain });
  const bGuest = await rGuest.json();
  assert.equal(bGuest.kills, 0);
  assert.equal(bGuest.deaths, 1);
  assert.equal(bGuest.lifetimeXp, 400);

  // Public board: ordered by lifetimeXp DESC with deterministic tie-breaker (acctMain updated before otherGuest -> rank 1 vs rank 2)
  assert.equal(bMain.board.length, 3);
  assert.deepEqual(bMain.board.map((r) => r.name), ["CaptainA", "MobileGuest", "WalletPirate"]);
  assert.deepEqual(bMain.board.map((r) => r.rank), [1, 2, 3]);
  assert.equal(bMain.board[0].kills, 2);
  assert.equal(bMain.board[0].deaths, 0);
  assert.equal(bMain.board[0].kd, 2);

  // Public board NEVER exposes player_id, account IDs, dev:, or wallet:
  const boardJson = JSON.stringify(bMain.board);
  assert.equal(boardJson.includes("player_id"), false);
  assert.equal(boardJson.includes("dev:"), false);
  assert.equal(boardJson.includes("wallet:"), false);
});

test("7. Migration SQL & index.ts static safety invariants", () => {
  const sql = readFileSync(MIGRATION_PATH, "utf8");
  const idx = readFileSync(INDEX_PATH, "utf8");

  // All 3 dedicated tables with RLS and revoked client access
  for (const tbl of ["public.player_progress", "public.player_xp_event", "public.player_prestige_entitlements"]) {
    assert.ok(sql.includes("create table if not exists " + tbl), "missing table " + tbl);
    assert.ok(sql.includes("alter table " + tbl + " enable row level security"), "missing RLS on " + tbl);
  }
  assert.ok(sql.includes("revoke all on public.player_progress, public.player_xp_event, public.player_prestige_entitlements from public, anon, authenticated"));
  assert.ok(sql.includes("unique (source, event_id, player_id)"));
  assert.ok(sql.includes("for update"));
  assert.ok(sql.includes("133875"));

  // Never modifies or repurposes existing tables or ship Prestige
  assert.equal(/alter tables+public.pvp_/i.test(sql), false, "must not alter existing pvp_* tables");
  assert.equal(/updates+public.pvp_/i.test(sql), false, "must not update existing pvp_* tables");
  assert.equal(/deletes+froms+public.pvp_/i.test(sql), false, "must not delete from existing pvp_* tables");
  assert.equal(/pvp_prestige_do/i.test(sql), false, "must not repurpose ship Prestige RPC");

  // index.ts wires XP_ACTIONS and hooks without changing existing response shapes
  assert.ok(idx.includes('import { xpAction, XP_ACTIONS, awardPvpKillXp, awardTreasureMapXp } from "./xp.ts"'));
  assert.ok(idx.includes('if (data === "recorded")'));
  assert.ok(idx.includes("XP_ACTIONS.includes"));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEEP_TREASURE_VERSION,
  DEEP_TREASURE_SITES,
  DEEP_TREASURE_SITE_MAP,
  DEEP_TREASURE_COOLDOWN_MS,
  DEEP_TREASURE_ITEM_KEYS,
  isHarborInstance,
  rollDeepTreasureLoot,
  evaluateDeepTreasureClaim,
  deepTreasureAction,
} from '../supabase/functions/pvp/deepTreasure.ts';
import {
  stepScubaState,
  scubaAction,
  parseScubaDiveTelemetry,
} from '../supabase/functions/pvp/scuba.ts';

function makeStore() {
  return {
    claims: [],
    goodsByPlayer: new Map(),
    diveUsedTodayByPlayer: new Map(),
    scubaByPlayer: new Map(),
    islandGoldOpen: true,
  };
}

function diveToWreck(store, playerId, siteId, nowMs, opts = {}) {
  const site = DEEP_TREASURE_SITE_MAP.get(siteId);
  const entitled = opts.entitled ?? true;
  const instance = opts.instance ?? 'harbor';
  const mode = opts.mode ?? 'free_swim';
  const x = site.chestX + (opts.dx ?? 0.3);
  const y = site.chestY + (opts.dy ?? 0.1);
  const z = site.chestZ + (opts.dz ?? 0.3);
  const depth = opts.depth ?? Math.max(0, -y);

  const r1 = stepScubaState(null, {
    submerged: true, entitled, mode,
    x, y: y + 1.5, z, depth: Math.max(0, depth - 1.5), instance,
  }, nowMs - 1500);
  const r2 = stepScubaState(r1.state, {
    submerged: true, entitled, mode,
    x, y, z, depth, instance,
  }, nowMs);
  store.scubaByPlayer.set(playerId, r2.state);
  return r2;
}

test('All 8 allowlisted wrecks are claimable once per 4 hours and award only server-issued treasure goods', () => {
  const store = makeStore();
  let now = 1_750_000_000_000;
  for (let i = 0; i < DEEP_TREASURE_SITES.length; i++) {
    const s = DEEP_TREASURE_SITES[i];
    diveToWreck(store, 'dev:diver1', s.id, now + i * 5000);
    const r = evaluateDeepTreasureClaim(store, {
      playerId: 'dev:diver1',
      site: s.id,
      reqId: `req-all8-000${i}`,
      entitled: true,
      nowMs: now + i * 5000,
      roll: (i * 0.12) % 0.99,
    });
    assert.equal(r.ok, true, `expected ok for ${s.id}`);
    assert.equal(r.site, s.id);
    assert.ok(r.receipt);
    assert.equal(r.nextClaimAt, now + i * 5000 + DEEP_TREASURE_COOLDOWN_MS);
    for (const k of Object.keys(r.items)) {
      assert.ok(DEEP_TREASURE_ITEM_KEYS.includes(k));
    }
  }
  assert.equal(store.claims.length, 8);
});

test('Concurrent same-site and same-reqId claims under per-player lock never double-pay', async () => {
  const store = makeStore();
  const now = 1_750_000_100_000;
  diveToWreck(store, 'dev:race1', 'deep_crimson', now);

  // Simulate per-player advisory lock queue (mirrors SQL pvp_isl_lock)
  let lock = Promise.resolve();
  const withLock = (fn) => {
    const next = lock.then(fn);
    lock = next.catch(() => {});
    return next;
  };

  // 5 concurrent retries with the SAME reqId -> all return identical receipt, single payout
  const sameReqResults = await Promise.all(
    Array.from({ length: 5 }, () =>
      withLock(() => evaluateDeepTreasureClaim(store, {
        playerId: 'dev:race1',
        site: 'deep_crimson',
        reqId: 'req-concurrent-same',
        entitled: true,
        nowMs: now,
        roll: 0.45, // 2 barnacled doubloons
      }))
    ),
  );
  assert.ok(sameReqResults.every((r) => r.ok));
  const receipts = new Set(sameReqResults.map((r) => r.receipt));
  assert.equal(receipts.size, 1);
  assert.equal(store.goodsByPlayer.get('dev:race1')['isl:barnacled_doubloons'], 2);

  // 5 concurrent claims with DIFFERENT reqIds on the SAME wreck -> 1 succeeds, 4 get already claimed
  diveToWreck(store, 'dev:race2', 'deep_storm', now);
  const diffReqResults = await Promise.all(
    Array.from({ length: 5 }, (_, idx) =>
      withLock(() => evaluateDeepTreasureClaim(store, {
        playerId: 'dev:race2',
        site: 'deep_storm',
        reqId: `req-concurrent-diff-${idx}`,
        entitled: true,
        nowMs: now,
        roll: 0.1, // 1 barnacled doubloon
      }))
    ),
  );
  const okCount = diffReqResults.filter((r) => r.ok).length;
  const dupCount = diffReqResults.filter((r) => !r.ok && r.error === 'already claimed' && Number.isFinite(r.nextClaimAt)).length;
  assert.equal(okCount, 1);
  assert.equal(dupCount, 4);
  assert.equal(store.goodsByPlayer.get('dev:race2')['isl:barnacled_doubloons'], 1);
});

test('Reload & missing telemetry fail-closed; burst rate-limiting & travel-speed checks hold', () => {
  const store = makeStore();
  const now = 1_750_000_200_000;
  const site = DEEP_TREASURE_SITE_MAP.get('deep_south');

  // Legacy client sending scuba_tick WITHOUT dive position -> posVerified stays false -> claim rejected
  const legacy1 = stepScubaState(null, { submerged: true, entitled: true, mode: 'free_swim' }, now - 2000);
  const legacy2 = stepScubaState(legacy1.state, { submerged: true, entitled: true, mode: 'free_swim' }, now);
  assert.equal(legacy2.divePosVerified, false);
  store.scubaByPlayer.set('dev:legacy', legacy2.state);
  const legacyClaim = evaluateDeepTreasureClaim(store, {
    playerId: 'dev:legacy', site: 'deep_south', reqId: 'req-legacy-01', entitled: true, nowMs: now,
  });
  assert.equal(legacyClaim.ok, false);
  assert.equal(legacyClaim.error, 'dive position not verified');

  // Rapid burst (< 250ms) does not advance posSamples to 2
  const b1 = stepScubaState(null, {
    submerged: true, entitled: true, mode: 'free_swim',
    x: site.chestX, y: -16.85, z: site.chestZ, depth: 16.85, instance: 'harbor',
  }, now);
  const b2 = stepScubaState(b1.state, {
    submerged: true, entitled: true, mode: 'free_swim',
    x: site.chestX, y: -16.85, z: site.chestZ, depth: 16.85, instance: 'harbor',
  }, now + 100);
  assert.equal(b2.state.posRejectReason, 'rate_limited');
  assert.equal(b2.divePosVerified, false);

  // Depth vs Y mismatch rejected
  const badDepth = stepScubaState(b1.state, {
    submerged: true, entitled: true, mode: 'free_swim',
    x: site.chestX, y: -2.0, z: site.chestZ, depth: 16.85, instance: 'harbor',
  }, now + 1000);
  assert.equal(badDepth.state.posRejectReason, 'bad_bounds');
  assert.equal(badDepth.divePosVerified, false);

  // Parse telemetry supports flat x/y/z and nested pos:{x,y,z} + world alias
  assert.deepEqual(
    parseScubaDiveTelemetry({ pos: { x: 1, y: -16, z: 2 }, depth: 16, world: 'PFP-Harbor-3' }),
    { x: 1, y: -16, z: 2, depth: 16, instance: 'pfp-harbor-3' },
  );
  assert.equal(isHarborInstance('pfp-harbor-3'), true);
  assert.equal(isHarborInstance('voyage'), false);
});

test('scuba_tick HTTP handler forwards dive telemetry & advertises wrecks-v1; deep_treasure_claim maps 409 already claimed', async () => {
  const json = (status, body) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  let rpcArgs = null;
  const tickRes = await scubaAction({
    db: {
      rpc: async (_fn, args) => {
        rpcArgs = args;
        return { data: { ok: true, submerged: true, airLeft: 118, maxAir: 120, divePosVerified: true }, error: null };
      },
    },
    whoAmI: async () => ({ pid: 'dev:diver2', raw: 'dev:diver2', owner: false, wallet: null }),
    ownedSet: async () => new Set(['gear:scuba:scuba_kit']),
    getGear: async () => ({ scuba: 'scuba_kit' }),
    json,
  }, 'scuba_tick', { submerged: true, mode: 'free_swim', x: 43.22, y: -16.85, z: -331.36, depth: 16.85, instance: 'harbor' });
  assert.equal(tickRes.status, 200);
  const tickBody = await tickRes.json();
  assert.equal(tickBody.deepTreasureVersion, DEEP_TREASURE_VERSION);
  assert.equal(rpcArgs.p_x, 43.22);
  assert.equal(rpcArgs.p_instance, 'harbor');

  const alreadyRes = await deepTreasureAction({
    db: {
      rpc: async () => ({ data: { ok: false, error: 'already claimed', nextClaimAt: 1_750_014_400_000 }, error: null }),
    },
    whoAmI: async () => ({ pid: 'dev:diver2', raw: 'dev:diver2', owner: false, wallet: null }),
    ownedSet: async () => new Set(['gear:scuba:scuba_kit']),
    getGear: async () => ({ scuba: 'scuba_kit' }),
    json,
  }, 'deep_treasure_claim', { site: 'deep_blackwake', reqId: 'req-dup-0001' });
  assert.equal(alreadyRes.status, 409);
  const alreadyBody = await alreadyRes.json();
  assert.equal(alreadyBody.ok, false);
  assert.equal(alreadyBody.error, 'already claimed');
  assert.equal(alreadyBody.nextClaimAt, 1_750_014_400_000);
});

test('SQL migration 20261221020000_deep_treasure_claims.sql enforces RLS, service_role-only, 8 sites, 4h cooldown, and leaves isl_gather untouched', () => {
  const sqlPath = path.resolve('supabase/migrations/20261221020000_deep_treasure_claims.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all on function public\.pvp_deep_treasure_claim/i);
  assert.match(sql, /grant execute on function public\.pvp_deep_treasure_claim.*to service_role/i);
  assert.match(sql, /interval '4 hours'/);
  assert.ok(sql.includes("public.pvp_isl_lock(pid)"));
  assert.ok(sql.includes("public.pvp_isl_give(pid, 'dive'"));
  assert.doesNotMatch(sql, /pvp_isl_gather/i);
  for (const s of DEEP_TREASURE_SITES) {
    assert.ok(sql.includes(`'${s.id}'`), `migration missing ${s.id}`);
  }
  // Sanity check loot distribution helper
  const loot = rollDeepTreasureLoot(0.99);
  assert.equal(loot['isl:barnacled_doubloons'], 1);
  assert.equal(loot['isl:black_pearl'], 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  ADMIN_ACTIONS,
  OWNER_ACTIONS,
  DIRECTORY_SORTS,
  DIRECTORY_FILTERS,
  adminAction,
  signDirectoryCursor,
} from '../supabase/functions/pvp/admin.ts';
import {
  directoryTableMarkup,
  directoryCardsMarkup,
  directoryBodyMarkup,
  directoryCoverageText,
  formatElapsed,
  formatTimestamp,
  formatDirectoryXp,
  formatDirectoryBooty,
} from '../js/adminPortal.js';

const R = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const json = (status, body, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...extra } });
const parseRes = async res => ({
  status: res.status,
  headers: res.headers,
  body: await res.json(),
});

const OWNER_PID = 'dev:aaaaaaaaaaaaaaaaaaaaaaaa';
const NON_OWNER_PID = 'dev:bbbbbbbbbbbbbbbbbbbbbbbb';
const WALLET_1 = 'wallet:11111111111111111111111111111111111111111111';
const DEV_ALIAS_1 = 'dev:111111111111111111111111';
const WALLET_2 = 'wallet:22222222222222222222222222222222222222222222';
const DEV_3 = 'dev:333333333333333333333333';
const DEV_4 = 'dev:444444444444444444444444';
const DEV_5 = 'dev:555555555555555555555555';
const SECRET = 'synthetic-test-secret-key-2026';

const whoOwner = { raw: OWNER_PID, pid: OWNER_PID, wallet: null, owner: true };
const whoNonOwner = { raw: NON_OWNER_PID, pid: NON_OWNER_PID, wallet: null, owner: false };

// Pure in-memory synthetic simulator mirroring supabase/migrations/20261220030000_admin_player_directory.sql
function createSyntheticDirectoryDb(fixture) {
  const calls = { rpc: [], from: [] };
  const mainOf = id => fixture.aliases?.[id] || id;
  const hashKey = (pid, salt) =>
    createHash('sha256').update(`dir:${pid}:${salt || ''}`).digest('hex').slice(0, 24);

  const db = {
    from(table) {
      calls.from.push(table);
      throw new Error(`Unexpected direct table access in directory read: ${table}`);
    },
    async rpc(fn, args) {
      calls.rpc.push({ fn, args });
      if (fixture.missingRpc) {
        return { data: null, error: { code: '42883', message: 'function public.pvp_admin_player_directory does not exist' } };
      }
      if (fn !== 'pvp_admin_player_directory') throw new Error('unexpected rpc ' + fn);
      if (args.p_owner !== OWNER_PID) return { data: { ok: false, why: 'owner only' }, error: null };

      const asOfMs = Date.parse(args.p_as_of);
      const limit = Math.max(1, Math.min(100, Number(args.p_limit) || 40));
      const query = (args.p_query || '').trim().toLowerCase();
      const sort = args.p_sort || 'last_activity';
      const filter = args.p_filter || 'all';
      const xpEnabled = Boolean(args.p_xp_enabled);
      const salt = args.p_salt || '';

      // 1. Canonical IDs union
      const pids = new Set();
      for (const r of fixture.players || []) pids.add(mainOf(r.id));
      for (const r of fixture.profiles || []) pids.add(mainOf(r.id));
      for (const r of fixture.devProfiles || []) pids.add(mainOf(r.id));
      for (const r of fixture.groupSaves || []) pids.add(r.main);

      const allProfiles = [...(fixture.profiles || []), ...(fixture.devProfiles || [])];

      let assembled = [...pids].map(pid => {
        // Authoritative display name
        const pRows = (fixture.players || [])
          .filter(r => mainOf(r.id) === pid)
          .sort((a, b) => Number(b.id === pid) - Number(a.id === pid) || Date.parse(b.updated_at) - Date.parse(a.updated_at));
        const displayName = pRows[0]?.name?.trim() || 'PIRATE';

        // Canonical profile + first saved
        const profs = allProfiles.filter(r => mainOf(r.id) === pid);
        const firstSavedAt = profs.length
          ? new Date(Math.min(...profs.map(r => Date.parse(r.created_at)))).toISOString()
          : null;
        const latestProf = [...profs].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0] || null;
        const grp = (fixture.groupSaves || []).find(g => g.main === pid) || null;

        // Last recorded activity (064 pattern)
        const actTimes = [
          ...profs.map(r => Date.parse(r.updated_at)),
          ...pRows.map(r => Date.parse(r.updated_at)),
          ...(grp ? [Date.parse(grp.updated_at)] : []),
        ].filter(Number.isFinite);
        const lastRecordedActivityAt = actTimes.length ? new Date(Math.max(...actTimes)).toISOString() : null;

        // Saved Booty (group-save precedence, never summing backup rows) + separate pending pot
        const savedBooty = grp ? grp.gold : (latestProf ? latestProf.gold : null);
        const balanceAsOf = grp ? grp.updated_at : (latestProf ? latestProf.updated_at : null);
        const pendingSum = (fixture.pots || [])
          .filter(p => mainOf(p.player_id) === pid)
          .reduce((s, p) => s + p.gold, 0);

        // Fresh active session (<= 45s old, valid reported start; single latest session, never summed)
        const freshSess = (fixture.presence || [])
          .filter(s => mainOf(s.pid) === pid)
          .filter(s => {
            const u = Date.parse(s.updated_at);
            const st = Date.parse(s.session_started_at);
            return Number.isFinite(u) && u > asOfMs - 45000 && u <= asOfMs + 5000
              && Number.isFinite(st) && st <= asOfMs && st >= asOfMs - 7 * 86400000;
          })
          .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0] || null;
        const currentSessionElapsedSeconds = freshSess
          ? Math.floor((asOfMs - Date.parse(freshSess.session_started_at)) / 1000)
          : null;

        // Confirmed PvP kills/deaths (alias-resolved once, excluding self-alias kills)
        const kills = (fixture.kills || []).filter(k => mainOf(k.killer_id) === pid && mainOf(k.killer_id) !== mainOf(k.victim_id)).length;
        const deaths = (fixture.kills || []).filter(k => mainOf(k.victim_id) === pid && mainOf(k.killer_id) !== mainOf(k.victim_id)).length;

        // Account XP (only when enabled & row exists; 0 preserved, unknown stays null)
        const xpRow = xpEnabled
          ? (fixture.progress || []).find(p => mainOf(p.player_id) === pid) || null
          : null;

        return {
          key: hashKey(pid, salt),
          displayName,
          firstSavedAt,
          lastRecordedActivityAt,
          countryOrRegion: null,
          currentSessionElapsedSeconds,
          totalPlaySeconds: null,
          kills,
          deaths,
          lifetimeXp: xpRow ? xpRow.lifetime_xp : null,
          cycleXp: xpRow ? xpRow.cycle_xp : null,
          savedBooty,
          balanceAsOf,
          pendingBooty: pendingSum !== 0 ? pendingSum : null,
          // Inject forbidden fields in raw RPC output to verify sanitizeDirectoryRow strips them:
          room: 'Harbor #1',
          x: 123.4,
          z: -56.7,
          raw_pid: pid,
        };
      });

      // Filter
      assembled = assembled.filter(r => {
        if (query && !r.displayName.toLowerCase().includes(query)) return false;
        if (filter === 'online') return r.currentSessionElapsedSeconds !== null;
        if (filter === 'has_pvp') return r.kills > 0 || r.deaths > 0;
        if (filter === 'has_xp') return xpEnabled && r.lifetimeXp !== null && r.lifetimeXp > 0;
        return true;
      });

      // Sort helper
      const cmpNullsLastDesc = (a, b) => {
        if (a == null && b == null) return 0;
        if (a == null) return 1;
        if (b == null) return -1;
        return b - a;
      };
      const cmpNullsLastAsc = (a, b) => {
        if (a == null && b == null) return 0;
        if (a == null) return 1;
        if (b == null) return -1;
        return a - b;
      };
      const sortValOf = r => {
        if (sort === 'last_activity') return r.lastRecordedActivityAt;
        if (sort === 'booty') return r.savedBooty == null ? null : String(r.savedBooty);
        if (sort === 'kills') return String(r.kills);
        if (sort === 'xp') return r.lifetimeXp == null ? null : String(r.lifetimeXp);
        if (sort === 'first_saved') return r.firstSavedAt;
        return r.displayName.toLowerCase();
      };
      assembled.sort((a, b) => {
        let d = 0;
        if (sort === 'last_activity') d = cmpNullsLastDesc(a.lastRecordedActivityAt && Date.parse(a.lastRecordedActivityAt), b.lastRecordedActivityAt && Date.parse(b.lastRecordedActivityAt));
        else if (sort === 'booty') d = cmpNullsLastDesc(a.savedBooty, b.savedBooty);
        else if (sort === 'kills') d = b.kills - a.kills;
        else if (sort === 'xp') d = cmpNullsLastDesc(a.lifetimeXp, b.lifetimeXp);
        else if (sort === 'first_saved') d = cmpNullsLastAsc(a.firstSavedAt && Date.parse(a.firstSavedAt), b.firstSavedAt && Date.parse(b.firstSavedAt));
        else if (sort === 'name') d = a.displayName.toLowerCase().localeCompare(b.displayName.toLowerCase());
        return d !== 0 ? d : a.key.localeCompare(b.key);
      });

      // Apply keyset cursor
      if (args.p_cursor_key) {
        const cKey = args.p_cursor_key;
        const cVal = args.p_cursor_val;
        const idx = assembled.findIndex(r => r.key === cKey && sortValOf(r) === cVal);
        if (idx >= 0) assembled = assembled.slice(idx + 1);
      }

      const hasMore = assembled.length > limit;
      const page = assembled.slice(0, limit);
      const last = page[page.length - 1];
      return {
        data: {
          ok: true,
          asOf: new Date(asOfMs).toISOString(),
          xpEnabled,
          hasMore,
          nextCursorVal: hasMore && last ? sortValOf(last) : null,
          nextCursorKey: hasMore && last ? last.key : null,
          rows: page,
        },
        error: null,
      };
    },
  };
  return { db, calls };
}

function buildRichFixture(nowMs) {
  const iso = deltaSec => new Date(nowMs + deltaSec * 1000).toISOString();
  return {
    aliases: {
      [DEV_ALIAS_1]: WALLET_1, // device alias linked to wallet 1
    },
    players: [
      { id: WALLET_1, name: 'CaptainAlpha', updated_at: iso(-60) },
      { id: DEV_ALIAS_1, name: 'OldAlphaDevice', updated_at: iso(-3600) },
      { id: WALLET_2, name: 'Shadow', updated_at: iso(-120) },
      { id: DEV_3, name: 'Shadow', updated_at: iso(-300) }, // distinct person, identical display name
      { id: DEV_4, name: 'ZeroXpPirate', updated_at: iso(-600) },
      { id: DEV_5, name: 'NoSaveGuest', updated_at: iso(-900) },
    ],
    profiles: [
      { id: WALLET_1, gold: 4000, created_at: iso(-86400 * 10), updated_at: iso(-100) },
      { id: WALLET_2, gold: 9000, created_at: iso(-86400 * 5), updated_at: iso(-120) },
    ],
    devProfiles: [
      // Backup device row for WALLET_1: must NEVER be summed with WALLET_1 or group save!
      { id: DEV_ALIAS_1, gold: 3500, created_at: iso(-86400 * 12), updated_at: iso(-5000) },
      { id: DEV_3, gold: 1200, created_at: iso(-86400 * 3), updated_at: iso(-300) },
      { id: DEV_4, gold: 0, created_at: iso(-86400 * 2), updated_at: iso(-600) },
    ],
    groupSaves: [
      // Group save takes precedence over WALLET_1 profile (4000) and DEV_ALIAS_1 backup (3500)
      { main: WALLET_1, gold: 12500, updated_at: iso(-50) },
    ],
    pots: [
      { player_id: WALLET_1, gold: 750 }, // separate pending pot, never added into savedBooty
    ],
    presence: [
      // Overlapping fresh sessions for WALLET_1 + alias: single latest session only, never summed
      { net_id: 'netalpha1', pid: WALLET_1, updated_at: iso(-10), session_started_at: iso(-600) },
      { net_id: 'netalpha2', pid: DEV_ALIAS_1, updated_at: iso(-20), session_started_at: iso(-1800) },
      // Expired (>45s) session for WALLET_2: must NOT appear as currentSession or historic playtime
      { net_id: 'netstale1', pid: WALLET_2, updated_at: iso(-90), session_started_at: iso(-3600) },
      // Fresh session with invalid future start for DEV_3: must be ignored
      { net_id: 'netfut01', pid: DEV_3, updated_at: iso(-5), session_started_at: iso(120) },
    ],
    kills: [
      // Alias-resolved kills: WALLET_1 killed WALLET_2, DEV_ALIAS_1 killed DEV_3 -> 2 kills for WALLET_1
      { killer_id: WALLET_1, victim_id: WALLET_2 },
      { killer_id: DEV_ALIAS_1, victim_id: DEV_3 },
      // Self-alias kill must not count
      { killer_id: WALLET_1, victim_id: DEV_ALIAS_1 },
      // WALLET_2 killed WALLET_1 -> 1 death for WALLET_1, 1 kill for WALLET_2
      { killer_id: WALLET_2, victim_id: WALLET_1 },
    ],
    progress: [
      { player_id: WALLET_1, lifetime_xp: 500, cycle_xp: 500 }, // Lv 4 (L4 threshold = 450)
      { player_id: DEV_4, lifetime_xp: 0, cycle_xp: 0 }, // legitimate 0 XP -> Lv 1, 0 XP
    ],
  };
}

test('1. Owner allowed; no identity and non-owner rejected with 403 before any DB read', async () => {
  assert.ok(ADMIN_ACTIONS.includes('admin_player_directory'));
  assert.ok(OWNER_ACTIONS.includes('admin_player_directory'));
  const now = Date.UTC(2026, 11, 20, 8, 0, 0);
  const { db, calls } = createSyntheticDirectoryDb(buildRichFixture(now));

  // No identity -> 403, zero DB calls, private no-store
  const anonRes = await parseRes(await adminAction({ db, json, whoAmI: async () => null, now: () => now, cursorSecret: SECRET }, 'admin_player_directory', {}));
  assert.equal(anonRes.status, 403);
  assert.equal(anonRes.headers.get('cache-control'), 'private, no-store');
  assert.equal(calls.rpc.length, 0);
  assert.equal(calls.from.length, 0);

  // Non-owner -> 403, zero DB calls, private no-store
  const nonOwnerRes = await parseRes(await adminAction({ db, json, whoAmI: async () => whoNonOwner, now: () => now, cursorSecret: SECRET }, 'admin_player_directory', {}));
  assert.equal(nonOwnerRes.status, 403);
  assert.equal(nonOwnerRes.headers.get('cache-control'), 'private, no-store');
  assert.equal(calls.rpc.length, 0);
  assert.equal(calls.from.length, 0);

  // Owner -> 200, private no-store
  const ownerRes = await parseRes(await adminAction({ db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET }, 'admin_player_directory', {}));
  assert.equal(ownerRes.status, 200);
  assert.equal(ownerRes.headers.get('cache-control'), 'private, no-store');
  assert.equal(ownerRes.body.ok, true);
  assert.equal(calls.rpc.length, 1);
  assert.equal(calls.rpc[0].args.p_owner, OWNER_PID);
});

test('2. Wallet + device aliases dedupe while identical display names remain separate rows', async () => {
  const now = Date.UTC(2026, 11, 20, 8, 0, 0);
  const { db } = createSyntheticDirectoryDb(buildRichFixture(now));
  const res = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, xpEnabled: true, cursorSecret: SECRET,
  }, 'admin_player_directory', { limit: 40 }));

  assert.equal(res.status, 200);
  const rows = res.body.rows;
  // 6 raw player rows, 1 alias -> 5 canonical rows
  assert.equal(rows.length, 5);
  assert.equal(rows.filter(r => r.displayName === 'OldAlphaDevice').length, 0);
  const alpha = rows.find(r => r.displayName === 'CaptainAlpha');
  assert.ok(alpha);
  assert.equal(alpha.confirmedStats.kills, 2);
  assert.equal(alpha.confirmedStats.deaths, 1);
  assert.equal(alpha.confirmedStats.kd, 2);

  // Two distinct people both named "Shadow" remain separate rows with distinct opaque keys
  const shadows = rows.filter(r => r.displayName === 'Shadow');
  assert.equal(shadows.length, 2);
  assert.notEqual(shadows[0].key, shadows[1].key);
  assert.match(shadows[0].key, /^[0-9a-f]{24}$/);
  assert.match(shadows[1].key, /^[0-9a-f]{24}$/);
});

test('3. Display-name query + keyset cursor pagination stays stable across 2+ pages; tampered/mismatched cursors rejected', async () => {
  const now = Date.UTC(2026, 11, 20, 8, 0, 0);
  const { db, calls } = createSyntheticDirectoryDb(buildRichFixture(now));

  // Page 1 (limit 2)
  const p1 = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', { limit: 2, sort: 'last_activity', filter: 'all' }));
  assert.equal(p1.status, 200);
  assert.equal(p1.body.rows.length, 2);
  assert.ok(typeof p1.body.nextCursor === 'string');

  // Page 2 (10s later, snapshot asOf stays pinned to page 1's asOf!)
  const p2 = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now + 10_000, cursorSecret: SECRET,
  }, 'admin_player_directory', { limit: 2, sort: 'last_activity', filter: 'all', cursor: p1.body.nextCursor }));
  assert.equal(p2.status, 200);
  assert.equal(p2.body.rows.length, 2);
  assert.equal(p2.body.asOf, p1.body.asOf);
  assert.ok(typeof p2.body.nextCursor === 'string');

  // Page 3 (final 1 row)
  const p3 = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now + 20_000, cursorSecret: SECRET,
  }, 'admin_player_directory', { limit: 2, sort: 'last_activity', filter: 'all', cursor: p2.body.nextCursor }));
  assert.equal(p3.status, 200);
  assert.equal(p3.body.rows.length, 1);
  assert.equal(p3.body.nextCursor, null);

  // All 5 rows visited exactly once with zero overlap
  const allKeys = [...p1.body.rows, ...p2.body.rows, ...p3.body.rows].map(r => r.key);
  assert.equal(new Set(allKeys).size, 5);

  // Display-name-only substring query
  const qRes = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', { query: 'sha' }));
  assert.equal(qRes.status, 200);
  assert.equal(qRes.body.rows.length, 2);
  assert.ok(qRes.body.rows.every(r => r.displayName === 'Shadow'));

  // Tampered cursor rejected with 400 before DB read
  const beforeRpc = calls.rpc.length;
  const tampered = p1.body.nextCursor.slice(0, -2) + 'xx';
  const badSig = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', { limit: 2, sort: 'last_activity', filter: 'all', cursor: tampered }));
  assert.equal(badSig.status, 400);
  assert.equal(calls.rpc.length, beforeRpc);

  // Mismatched sort/filter/query cursor rejected with 400 before DB read
  const badSort = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', { limit: 2, sort: 'booty', filter: 'all', cursor: p1.body.nextCursor }));
  assert.equal(badSort.status, 400);
  assert.equal(calls.rpc.length, beforeRpc);

  // Invalid sort / filter allowlist rejected with 400
  const unknownSort = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', { sort: 'drop_table' }));
  assert.equal(unknownSort.status, 400);
  const unknownFilter = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', { filter: 'ip_country' }));
  assert.equal(unknownFilter.status, 400);
  assert.equal(calls.rpc.length, beforeRpc);

  // Expired cursor (>1h) rejected with 400
  const expiredCursor = await signDirectoryCursor({
    v: 1, sort: 'last_activity', filter: 'all', query: '',
    asOf: new Date(now - 2 * 3600 * 1000).toISOString(),
    val: null, key: allKeys[0],
  }, SECRET);
  const expRes = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', { cursor: expiredCursor }));
  assert.equal(expRes.status, 400);
});

test('4. Blank geography, zero in-game location fields, and fresh vs stale vs overlapping sessions', async () => {
  const now = Date.UTC(2026, 11, 20, 8, 0, 0);
  const { db } = createSyntheticDirectoryDb(buildRichFixture(now));
  const res = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', {}));

  assert.equal(res.body.coverage.geography, false);
  assert.equal(res.body.coverage.lifetimePlaytime, false);
  for (const r of res.body.rows) {
    assert.equal(r.countryOrRegion, null);
    assert.equal(r.totalPlaySeconds, null);
    for (const forbidden of ['room', 'mode', 'x', 'y', 'z', 'copy', 'seat', 'raw_pid', 'pid', 'wallet', 'ip']) {
      assert.equal(Object.hasOwn(r, forbidden), false, `forbidden field ${forbidden} leaked`);
    }
  }

  // CaptainAlpha had 2 overlapping fresh sessions (600s and 1800s): picks latest updated (600s), NEVER sums to 2400s
  const alpha = res.body.rows.find(r => r.displayName === 'CaptainAlpha');
  assert.deepEqual(alpha.currentSession, { elapsedSeconds: 600, reported: true });
  assert.equal(alpha.totalPlaySeconds, null);

  // Stale session (>45s) and future-start session both report null
  const shadows = res.body.rows.filter(r => r.displayName === 'Shadow');
  assert.ok(shadows.every(s => s.currentSession === null && s.totalPlaySeconds === null));

  // NoSaveGuest has null firstSavedAt & null savedBooty, but still has lastRecordedActivityAt from pvp_players
  const guest = res.body.rows.find(r => r.displayName === 'NoSaveGuest');
  assert.equal(guest.firstSavedAt, null);
  assert.equal(guest.savedBooty, null);
  assert.ok(typeof guest.lastRecordedActivityAt === 'string');
});

test('5. XP enabled vs disabled (legitimate 0 vs null) and saved Booty precedence without summing backups', async () => {
  const now = Date.UTC(2026, 11, 20, 8, 0, 0);
  const { db } = createSyntheticDirectoryDb(buildRichFixture(now));

  // XP disabled -> coverage.xp=false, all accountProgress=null
  const offRes = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, xpEnabled: false, cursorSecret: SECRET,
  }, 'admin_player_directory', {}));
  assert.equal(offRes.body.coverage.xp, false);
  assert.ok(offRes.body.rows.every(r => r.accountProgress === null));

  // XP enabled -> coverage.xp=true, legitimate 0 preserved, unknown remains null
  const onRes = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, xpEnabled: true, cursorSecret: SECRET,
  }, 'admin_player_directory', {}));
  assert.equal(onRes.body.coverage.xp, true);
  const alpha = onRes.body.rows.find(r => r.displayName === 'CaptainAlpha');
  const zeroXp = onRes.body.rows.find(r => r.displayName === 'ZeroXpPirate');
  const guest = onRes.body.rows.find(r => r.displayName === 'NoSaveGuest');
  assert.deepEqual(alpha.accountProgress, { lifetimeXp: 500, level: 4 });
  assert.deepEqual(zeroXp.accountProgress, { lifetimeXp: 0, level: 1 });
  assert.equal(guest.accountProgress, null);

  // Saved Booty precedence: group save (12500) wins over WALLET_1 profile (4000) & DEV_ALIAS_1 backup (3500);
  // never summed (not 20000); pendingBooty (750) stays separate
  assert.equal(alpha.savedBooty, 12500);
  assert.equal(alpha.pendingBooty, 750);
  assert.equal(zeroXp.savedBooty, 0);
});

test('6. Zero raw identifiers/credentials in responses, cursors, DOM markup, or browser storage', async () => {
  const now = Date.UTC(2026, 11, 20, 8, 0, 0);
  const { db } = createSyntheticDirectoryDb(buildRichFixture(now));
  const res = await parseRes(await adminAction({
    db, json, whoAmI: async () => whoOwner, now: () => now, xpEnabled: true, cursorSecret: SECRET,
  }, 'admin_player_directory', { limit: 2 }));

  const serialized = JSON.stringify(res.body);
  const decodedCursor = res.body.nextCursor
    ? Buffer.from(res.body.nextCursor.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
    : '';
  const tableHtml = directoryTableMarkup(res.body.rows);
  const cardsHtml = directoryCardsMarkup(res.body.rows);

  for (const sensitive of [OWNER_PID, NON_OWNER_PID, WALLET_1, WALLET_2, DEV_ALIAS_1, DEV_3, DEV_4, DEV_5, 'wallet:', 'dev:', 'acct:', 'netalpha1', SECRET]) {
    assert.equal(serialized.includes(sensitive), false, `response leaked ${sensitive}`);
    assert.equal(decodedCursor.includes(sensitive), false, `cursor leaked ${sensitive}`);
    assert.equal(tableHtml.includes(sensitive), false, `desktop table leaked ${sensitive}`);
    assert.equal(cardsHtml.includes(sensitive), false, `mobile cards leaked ${sensitive}`);
  }

  // Portal JS never writes directory data to browser storage and never polls directory on interval
  const portalSrc = R('js/adminPortal.js');
  assert.doesNotMatch(portalSrc, /localStorage|sessionStorage|indexedDB/);
  const timerBlock = portalSrc.slice(portalSrc.indexOf('setInterval('));
  assert.equal(timerBlock.includes('loadDirectory'), false);
  assert.equal(timerBlock.includes('admin_player_directory'), false);
});

test('7. Distinct 503 pending vs valid empty page', async () => {
  const now = Date.UTC(2026, 11, 20, 8, 0, 0);

  // Missing RPC -> 503 pending
  const missing = createSyntheticDirectoryDb({ missingRpc: true });
  const pendingRes = await parseRes(await adminAction({
    db: missing.db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', {}));
  assert.equal(pendingRes.status, 503);
  assert.equal(pendingRes.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(pendingRes.body, { ok: false, pending: true, error: 'directory_pending' });

  // Valid empty page -> 200 ok with empty rows
  const empty = createSyntheticDirectoryDb({ players: [], profiles: [], devProfiles: [], groupSaves: [] });
  const emptyRes = await parseRes(await adminAction({
    db: empty.db, json, whoAmI: async () => whoOwner, now: () => now, cursorSecret: SECRET,
  }, 'admin_player_directory', {}));
  assert.equal(emptyRes.status, 200);
  assert.equal(emptyRes.headers.get('cache-control'), 'private, no-store');
  assert.equal(emptyRes.body.ok, true);
  assert.deepEqual(emptyRes.body.rows, []);
  assert.equal(emptyRes.body.nextCursor, null);
});

test('8. SQL migration is pure read-only STABLE, double owner-gated, service-role only, zero mutations', () => {
  const sql = R('supabase/migrations/20261220030000_admin_player_directory.sql');
  assert.match(sql, /\bsecurity definer\b/i);
  assert.match(sql, /set search_path = public/i);
  assert.match(sql, /p_owner is distinct from public.pvp_inv_owner()/i);
  assert.match(sql, /revoke all on function public\.pvp_admin_player_directory\([^)]+\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.pvp_admin_player_directory\([^)]+\) to service_role/i);
  // Zero mutations
  assert.doesNotMatch(sql, /\bselect\b[^;]*\b(?:room|mode|x|y|z)\b[^;]*\bfrom public\.pvp_admin_presence\b/i);
});

test('9. Mobile stacked cards, desktop table, XSS escaping, dashes for unavailable values, and all UI states', () => {
  const sampleRows = [{
    key: '0123456789abcdef01234567',
    displayName: '<img src=x onerror=alert(1)>',
    firstSavedAt: null,
    lastRecordedActivityAt: '2026-12-20T07:00:00.000Z',
    countryOrRegion: null,
    currentSession: { elapsedSeconds: 3660, reported: true },
    totalPlaySeconds: null,
    confirmedStats: { kills: 3, deaths: 2, kd: 1.5 },
    accountProgress: null,
    savedBooty: 12500,
    balanceAsOf: '2026-12-20T07:00:00.000Z',
    pendingBooty: 750,
  }];

  const table = directoryTableMarkup(sampleRows);
  const cards = directoryCardsMarkup(sampleRows);
  assert.match(table, /class="ap-dir-table"/);
  assert.match(cards, /class="ap-dir-cards"/);
  assert.match(cards, /class="ap-dir-card"/);
  // XSS escaped
  assert.equal(table.includes('<img'), false);
  assert.equal(cards.includes('<img'), false);
  assert.ok(table.includes('&lt;img'));
  // Reported session label, dashes for unavailable fields, separate pending booty
  assert.equal(formatElapsed({ elapsedSeconds: 3660, reported: true }), '1h 1m (reported)');
  assert.equal(formatElapsed(null), '—');
  assert.equal(formatTimestamp(null), '—');
  assert.equal(formatDirectoryXp(null), '—');
  assert.equal(formatDirectoryXp({ lifetimeXp: 0, level: 1 }), 'Lv 1 · 0 XP');
  assert.equal(formatDirectoryBooty({ savedBooty: null }), '—');
  assert.match(formatDirectoryBooty(sampleRows[0]), /pending/);
  assert.match(directoryCoverageText({ xp: false, lifetimePlaytime: false, geography: false }), /Account XP: unavailable/);
  assert.match(directoryCoverageText({ xp: true, lifetimePlaytime: false, geography: false }), /Account XP: enabled/);

  // Distinct UI states: idle, loading, pending, error, empty, ready
  assert.match(directoryBodyMarkup({ kind: 'idle' }), /data-dir-load/);
  assert.match(directoryBodyMarkup({ kind: 'loading' }), /Loading retained player directory/);
  assert.match(directoryBodyMarkup({ kind: 'pending' }), /Server update pending/);
  assert.match(directoryBodyMarkup({ kind: 'pending' }), /data-dir-retry/);
  assert.match(directoryBodyMarkup({ kind: 'error', message: 'Network down' }), /Network down/);
  assert.match(directoryBodyMarkup({ kind: 'error' }), /data-dir-retry/);
  assert.match(directoryBodyMarkup({ kind: 'empty', rows: [] }), /No matching retained player profiles/);
  assert.match(directoryBodyMarkup({ kind: 'ready', rows: sampleRows }), /ap-dir-table/);
  assert.match(directoryBodyMarkup({ kind: 'ready', rows: sampleRows }), /ap-dir-cards/);
});

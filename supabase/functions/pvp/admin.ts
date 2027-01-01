// [admin-menu] PUMPFUN PIRATES · the OWNER's Admin Menu, server half (migration 045). Wired from index.ts (ADMIN_ACTIONS).
// OWNER ONLY (who.owner = pid === OWNER_MAIN, decided by index.ts whoAmI from the signed session / device key, never the body):
//   admin_status · admin_players · admin_player_directory · admin_freeze · admin_pocket_get · admin_pocket_take · admin_pocket_give · admin_spawn_relic · admin_pocket_gold  -> 403 for anyone else
// ANY PIRATE, about THEMSELVES only:
//   admin_register_net (their own net id -> their pid, for the owner's roster) · admin_my_state (am I frozen? read from pvp_admin_controls)
// A Realtime 'adm' poke from the owner's client only makes the target re-ask admin_my_state / its inventory: nothing a peer
// broadcasts can freeze anyone or move an item.
import { KEY_RE, itemInfo, isMapExclusiveRelic } from "./invCatalog.ts";
import { terrainMemo } from "./memo.ts"; // [cache-queue] a world write drops the cached public terrain
import { mergeWorld, worldOf, isDensityId, populationDensityDefault, MINIMAP_ID, CREW_ASHORE_ID } from "./adminWorld.ts"; // [v346] owner sky / weather + collision edits (pvp_terrain.pieces)
import { isXpEnabled, levelProgressFromCycleXp, formatKd } from "./xp.ts";

export const ADMIN_ACTIONS = ["admin_stats", "admin_status", "admin_players", "admin_player_directory", "admin_freeze", "admin_pocket_get", "admin_pocket_take", "admin_pocket_give", "admin_spawn_relic", "admin_pocket_gold", "admin_register_net", "admin_my_state", "admin_world_get", "admin_world_put", "admin_weapon_upgrade", "admin_parrot_upgrade", "admin_self_booty"] as const;
export const OWNER_ACTIONS = ["admin_stats", "admin_status", "admin_players", "admin_player_directory", "admin_freeze", "admin_pocket_get", "admin_pocket_take", "admin_pocket_give", "admin_spawn_relic", "admin_pocket_gold", "admin_world_put", "admin_weapon_upgrade", "admin_parrot_upgrade", "admin_self_booty"];
export const PRESENCE_FRESH_S = 45, FREEZE_MAX_S = 3600, FREEZE_DEFAULT_S = 600;
export const DIRECTORY_DEFAULT_LIMIT = 40, DIRECTORY_MAX_LIMIT = 100, DIRECTORY_CURSOR_TTL_MS = 60 * 60 * 1000;
export const DIRECTORY_SORTS = ["last_activity", "booty", "kills", "xp", "first_saved", "name"] as const;
export const DIRECTORY_FILTERS = ["all", "online", "has_pvp", "has_xp"] as const;

type Who = { raw: string; pid: string; wallet: string | null; owner: boolean };
type Ctx = {
  populationDensityEnabled?: boolean;
  raidCapability?:()=>Promise<{enabled:boolean,room:string|null,rewardReady:boolean,roleProbeReady:boolean,roleCertified:boolean}>;
  db: any;
  whoAmI: (b: Record<string, unknown>) => Promise<Who | null>;
  json: (status: number, body: Record<string, unknown>, extra?: Record<string, string>) => Response;
  now?: () => number;
  xpEnabled?: boolean;
  cursorSecret?: string;
};

export const NET_ID_RE = /^[a-z0-9]{6,20}$/;
export const PID_RE = /^(dev:[0-9a-f]{24}|wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|acct:[A-Za-z0-9_-]{6,64})$/;
const DIR_KEY_RE = /^[0-9a-f]{24}$/;
const okNet = (v: unknown) => typeof v === "string" && NET_ID_RE.test(v);
const okPid = (v: unknown) => typeof v === "string" && PID_RE.test(v);
const okItem = (k: unknown) => typeof k === "string" && (KEY_RE.test(k) || /^map:[0-9a-f-]{36}$/.test(k));
const qtyOf = (q: unknown, max = 99) => { const n = Math.floor(Number(q)); return Number.isFinite(n) && n >= 1 && n <= max ? n : 0; };
const cleanName = (n: unknown) => String(n ?? "").replace(/[<>&"'\x60\\\u0000-\u001f]/g, "").trim().slice(0, 20);
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 10) / 10 : null; };
const isGiveable = (k: string) => KEY_RE.test(k) && !k.startsWith("par:") && (!!itemInfo(k) || /^isl:[a-z_]{2,24}$/.test(k)); // [admin-spawn 062] island goods have no server itemInfo; the SQL regex is the gate
const isoOrNull = (v: unknown): string | null => {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

function dirSecret(override?: string): string | null {
  if (typeof override === "string" && override.length >= 8) return override;
  try {
    const env = (globalThis as any).Deno?.env;
    const s = env?.get?.("ADMIN_DIR_SECRET") || env?.get?.("SUPABASE_SERVICE_ROLE_KEY") || env?.get?.("PFP_SESSION_SECRET");
    if (typeof s === "string" && s.length >= 8) return s;
  } catch { /* ignore */ }
  return null;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array | null {
  if (typeof str !== "string" || !/^[A-Za-z0-9_-]+$/.test(str)) return null;
  try {
    const pad = "=".repeat((4 - (str.length % 4)) % 4);
    const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function hmacBytes(data: Uint8Array, secret: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, data);
  return new Uint8Array(sig);
}

async function deriveKeySalt(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("pfp-dir-salt:" + secret));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < 16; i++) hex += bytes[i].toString(16).padStart(2, "0");
  return hex;
}

function constTimeEq(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

type DirectoryCursorPayload = {
  v: 1;
  sort: string;
  filter: string;
  query: string;
  asOf: string;
  val: string | null;
  key: string;
};

export async function signDirectoryCursor(payload: DirectoryCursorPayload, secret: string): Promise<string> {
  const body = new TextEncoder().encode(JSON.stringify(payload));
  const sig = await hmacBytes(body, secret);
  return toBase64Url(body) + "." + toBase64Url(sig);
}

export async function verifyDirectoryCursor(
  token: string,
  expected: { sort: string; filter: string; query: string },
  secret: string,
  now: number,
): Promise<{ asOf: string; val: string | null; key: string } | null> {
  if (typeof token !== "string" || token.length < 16 || token.length > 1024) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const bodyBytes = fromBase64Url(parts[0]);
  const sigBytes = fromBase64Url(parts[1]);
  if (!bodyBytes || !sigBytes) return null;
  const expectedSig = await hmacBytes(bodyBytes, secret);
  if (!constTimeEq(sigBytes, expectedSig)) return null;
  let parsed: any;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bodyBytes));
  } catch {
    return null;
  }
  if (!parsed || parsed.v !== 1) return null;
  if (parsed.sort !== expected.sort || parsed.filter !== expected.filter || parsed.query !== expected.query) return null;
  if (typeof parsed.key !== "string" || !DIR_KEY_RE.test(parsed.key)) return null;
  if (parsed.val !== null && typeof parsed.val !== "string") return null;
  const asOf = isoOrNull(parsed.asOf);
  if (!asOf) return null;
  const asOfMs = Date.parse(asOf);
  if (asOfMs > now + 60_000 || now - asOfMs > DIRECTORY_CURSOR_TTL_MS) return null;
  return { asOf, val: parsed.val, key: parsed.key };
}

export function sanitizeDirectoryRow(r: any, xpEnabled: boolean) {
  const key = typeof r?.key === "string" && DIR_KEY_RE.test(r.key) ? r.key : null;
  if (!key) return null;
  const kills = Math.max(0, Math.floor(Number(r?.kills) || 0));
  const deaths = Math.max(0, Math.floor(Number(r?.deaths) || 0));
  const rawElapsed = r?.currentSessionElapsedSeconds ?? r?.current_session_elapsed_seconds;
  const elapsed = rawElapsed != null && Number.isFinite(Number(rawElapsed)) && Number(rawElapsed) >= 0
    ? Math.floor(Number(rawElapsed))
    : null;
  const rawLifetimeXp = r?.lifetimeXp ?? r?.lifetime_xp;
  const rawCycleXp = r?.cycleXp ?? r?.cycle_xp;
  const accountProgress = xpEnabled && rawLifetimeXp != null && Number.isFinite(Number(rawLifetimeXp))
    ? {
        lifetimeXp: Math.max(0, Math.floor(Number(rawLifetimeXp))),
        level: levelProgressFromCycleXp(Math.max(Number(rawLifetimeXp ?? 0), Number(rawCycleXp ?? 0))).level,
      }
    : null;
  const rawBooty = r?.savedBooty ?? r?.saved_booty;
  const savedBooty = rawBooty != null && Number.isFinite(Number(rawBooty))
    ? Math.max(0, Math.floor(Number(rawBooty)))
    : null;
  const rawPending = r?.pendingBooty ?? r?.pending_booty;
  const pendingBooty = rawPending != null && Number.isFinite(Number(rawPending)) && Math.trunc(Number(rawPending)) !== 0
    ? Math.trunc(Number(rawPending))
    : null;
  return {
    key,
    displayName: cleanName(r?.displayName ?? r?.display_name) || "PIRATE",
    firstSavedAt: isoOrNull(r?.firstSavedAt ?? r?.first_saved_at),
    lastRecordedActivityAt: isoOrNull(r?.lastRecordedActivityAt ?? r?.last_recorded_activity_at),
    countryOrRegion: null as string | null,
    currentSession: elapsed !== null ? { elapsedSeconds: elapsed, reported: true as const } : null,
    totalPlaySeconds: null as null,
    confirmedStats: { kills, deaths, kd: formatKd(kills, deaths) },
    accountProgress,
    savedBooty,
    balanceAsOf: isoOrNull(r?.balanceAsOf ?? r?.balance_as_of),
    ...(pendingBooty !== null ? { pendingBooty } : {}),
  };
}

function isRpcMissingError(error: any): boolean {
  const code = String(error?.code || "");
  const msg = String(error?.message || error?.details || "");
  return code === "42883" || code === "PGRST202" || /pvp_admin_player_directory|could not find the function|does not exist/i.test(msg);
}

// one pirate's pockets: stacked items (all sources), undug maps, equipped weapons, gold (save + waiting pot)
export async function pocketOf(db: any, pid: string) {
  const [rowResult,mapResult,equipResult,potResult] = await Promise.all([
    db.from("pvp_inv").select("item, source, qty").eq("player_id", pid),
    db.from("pvp_maps").select("id, tier").eq("player_id", pid).is("dug_at", null).limit(100),
    db.from("pvp_inv_equip").select("slot, item").eq("player_id", pid),
    db.from("pvp_inv_owner_pot").select("gold").eq("player_id", pid).maybeSingle(),
  ]);
  const prof = pid.startsWith("wallet:") ? await db.from("pvp_profiles").select("gold").eq("id", pid).maybeSingle() : await db.from("pvp_dev_profiles").select("gold").eq("id", pid).maybeSingle();
  // Missing rows are legitimate for a new account. A failed query is not.
  // Never return a successful empty/zero snapshot from a transport/DB error.
  if (rowResult.error || mapResult.error || equipResult.error || potResult.error || prof.error ||
      !Array.isArray(rowResult.data) || !Array.isArray(mapResult.data) || !Array.isArray(equipResult.data)) {
    throw new Error("pocket snapshot unavailable");
  }
  const rows=rowResult.data,maps=mapResult.data,eq=equipResult.data,pot=potResult.data;
  const stack = new Map<string, { item: string; qty: number }>();
  for (const r of rows || []) { const s = stack.get(r.item) || { item: r.item, qty: 0 }; s.qty += r.qty | 0; stack.set(r.item, s); }
  const items = [...stack.values()].sort((a, b) => a.item.localeCompare(b.item));
  for (const m of maps || []) items.push({ item: "map:" + m.id, qty: 1 });
  const gold = (prof?.data?.gold | 0), pending = Number(pot?.gold || 0) | 0;
  return { items, equipped: Object.fromEntries((eq || []).map((e: any) => [e.slot, e.item])), gold, pending };
}

// roster: fresh presence rows (net -> pid, where) merged with the lobby heartbeats (harbor copies + arenas) by seat prefix = net id
export function mergeRoster(presence: any[], harbor: any[], arena: any[], now: number, fresh = PRESENCE_FRESH_S) {
  const out = new Map<string, any>();
  for (const r of presence || []) {
    if (!okNet(r?.net_id) || !okPid(r?.pid)) continue; const t = Date.parse(String(r.updated_at ?? "")); if (Number.isFinite(t) && now - t > fresh * 1000) continue;
    out.set(r.net_id, { net: r.net_id, pid: r.pid, name: cleanName(r.name) || "PIRATE", room: String(r.room ?? "").slice(0, 24), mode: String(r.mode ?? "").slice(0, 12), x: num(r.x), y: num(r.y), z: num(r.z), copy: 0, w: "" });
  }
  for (const h of harbor || []) for (const [net, p] of out) if (String(h?.seat ?? "").startsWith(net)) { p.copy = Math.max(0, Math.min(99, Number(h.copy) || 0)); p.w = h.state === "spec" ? "spec" : "harbor"; }
  for (const a of arena || []) for (const [net, p] of out) if (!p.w && String(a?.seat ?? "").startsWith(net)) p.w = a.state === "spec" ? "spec" : a.state === "play" ? "arena" : "queue";
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function adminAction(c: Ctx, action: string, b: Record<string, unknown>): Promise<Response> {
  const res = await adminActionInner(c, action, b);
  if (action !== "admin_player_directory" || res.headers.get("Cache-Control") === "private, no-store") return res;
  const h = new Headers(res.headers);
  h.set("Cache-Control", "private, no-store");
  return new Response(res.body, { status: res.status, headers: h });
}

// New admin mutations independently bind the authenticated raw identity to
// its actual live wallet/password session in SQL. No body target or hash.
async function adminOwnerProof(who:Who,b:Record<string,unknown>):Promise<{ok:boolean;hash:string|null}>{
  const wallet=typeof b.token==="string",device=typeof b.dk==="string";
  if(wallet===device || (wallet&&who.wallet===null) || (device&&who.wallet!==null) ||
     (wallet&&b.acct!==undefined) || (b.acct!==undefined&&(typeof b.acct!=="string"||!/^[A-Za-z0-9_-]{20,100}$/.test(b.acct)))) return {ok:false,hash:null};
  const token=wallet?b.token:b.acct;
  if(typeof token!=="string")return {ok:true,hash:null};
  if(token.length<20||token.length>100)return {ok:false,hash:null};
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token)));
  return {ok:true,hash:Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("")};
}
// Ordinary Pilly Island garrison visibility is independent of account inventory
// and the dormant shared raid. Only read these two public feature booleans;
// never seed the owner's kit, starter weapons, encounters, receipts or gold.
export async function strongholdWorldFlags(db: any): Promise<{strongholdV1:boolean|null,strongholdGoldV1:boolean|null}> {
  try {
    const {data,error}=await db.from("pvp_flags").select("k, on_").in("k", ["bell_stronghold","island_gold"]);
    if(error||!Array.isArray(data))return {strongholdV1:null,strongholdGoldV1:null};
    const enabled=(k:string)=>data.some((r:any)=>r?.k===k&&r.on_===true);
    return {strongholdV1:enabled("bell_stronghold"),strongholdGoldV1:enabled("island_gold")};
  }catch{return {strongholdV1:null,strongholdGoldV1:null};}
}
async function adminActionInner(c: Ctx, action: string, b: Record<string, unknown>): Promise<Response> {
  const { db, json } = c; const densityEnabled=c.populationDensityEnabled??populationDensityDefault(typeof Deno!=="undefined"?Deno.env.get("PFP_POPULATION_DENSITY_ENABLED"):undefined); const now = c.now ? c.now() : Date.now();
  const noStoreJson = (status: number, body: Record<string, unknown>) => json(status, body, { "Cache-Control": "private, no-store" });
  // Public world records have no identity-dependent fields. Preserve the
  // existing uncached read/freshness; resolve credentials only for other routes.
  if (action === "admin_world_get") { // [v346] ANY pirate (no identity needed): the owner's sky / weather + collision edits, read from the SERVER (never from a peer)
    // The projection only excludes non-! keys; worldOf remains the wire allowlist.
    let {data,error}=await db.rpc("pvp_world_projection_v1").maybeSingle();
    // The additive SQL may not yet be installed/visible in PostgREST's schema cache.
    // Never mask authorization, timeout, malformed result, or other DB failures.
    if(error?.code==="PGRST202")({data,error}=await db.from("pvp_terrain").select("pieces, updated_at").eq("id", "island").maybeSingle());
    if (error) return json(503, { ok: false, error: "World settings unavailable." });
    const [raidResult,strongholdFlags]=await Promise.all([c.raidCapability?.(),strongholdWorldFlags(db)]);
    const raid=raidResult??{enabled:false,room:null,rewardReady:false,roleProbeReady:false,roleCertified:false};
    return json(200, { ok: true, populationV1: true, populationDensityV1:densityEnabled, marineDensityV1:densityEnabled, ...strongholdFlags, minimapV1:true, crewAshoreV1:true, holidayV1: true, raidV1:raid.enabled, raidEventRoom:raid.room, raidRewardV1:raid.rewardReady,raidRoleProbeV1:raid.roleProbeReady,raidRoleCertifiedV1:raid.roleCertified, serverNow: c.now ? c.now() : Date.now(), world: worldOf(data?.pieces), at: data?.updated_at ?? null });
  }
  const who = await c.whoAmI(b).catch(() => null);
  if (OWNER_ACTIONS.includes(action) && !who?.owner) return json(403, { error: "Owner only." });
  if (!who) return json(401, { error: "no identity" });
  const rpc = async (fn: string, args: Record<string, unknown>) => { const { data, error } = await db.rpc(fn, args); if (error) throw error; return data; };
  try {
    switch (action) {
      case "admin_weapon_upgrade": {
        if(typeof b.source!=="string"||b.source.length>64||(b.mode!=="next"&&b.mode!=="max")||
          Object.keys(b).some(k=>!["action","dk","token","acct","source","mode"].includes(k)))
          return noStoreJson(400,{ok:false,error:"Choose an owned weapon and upgrade mode."});
        const proof=await adminOwnerProof(who,b);if(!proof.ok)return noStoreJson(403,{ok:false,error:"Owner session required."});
        const {data:d,error}=await db.rpc("pvp_admin_weapon_upgrade",{p_raw:who.raw,p_owner:who.pid,p_login_hash:proof.hash,p_source:b.source,p_mode:b.mode});
        if(error||!d)return noStoreJson(503,{ok:false,pending:true,error:"Weapon upgrade unavailable. Retry the same source."});
        if(!d.ok)return noStoreJson(d.why==="owner only"?403:409,{ok:false,error:d.why||"Weapon upgrade refused."});
        if(typeof d.item!=="string"||!isGiveable(d.item)||isMapExclusiveRelic(d.item)||(d.qty!==0&&d.qty!==1)||d.changed!==(d.qty===1))return noStoreJson(503,{ok:false,error:"Upgrade receipt unavailable."});
        return noStoreJson(200,{ok:true,changed:d.changed,retry:d.retry===true,gave:{item:d.item,qty:d.qty},pid:who.pid,target:await pocketOf(db,who.pid)});
      }
      case "admin_parrot_upgrade": {
        if(typeof b.id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(b.id)||(b.mode!=="next"&&b.mode!=="max")||
           !Number.isSafeInteger(b.expectedXp)||Number(b.expectedXp)<0||Number(b.expectedXp)>10000||
           Object.keys(b).some(k=>!["action","dk","token","acct","id","mode","expectedXp"].includes(k)))
           return noStoreJson(400,{ok:false,error:"Invalid parrot upgrade."});
        const proof=await adminOwnerProof(who,b);if(!proof.ok)return noStoreJson(403,{ok:false,error:"Owner session required."});
        const {data,error}=await db.rpc("pvp_admin_parrot_upgrade",{p_raw:who.raw,p_owner:who.pid,p_login_hash:proof.hash,p_id:b.id,p_mode:b.mode,p_expected_xp:b.expectedXp});
        if(error||!data)return noStoreJson(503,{ok:false,pending:true,error:"Parrot upgrade unavailable."});
        if(!data.ok)return noStoreJson(data.why==="owner only"?403:data.why==="bad request"?400:409,data);
        return noStoreJson(200,data);
      }
      case "admin_self_booty": {
        // A separate immutable receipt for the main shared owner balance.
        // No target field, wallet token or password-login-only equivalence.
        const { delta, req } = b;
        if (!/^dev:[0-9a-f]{24}$/.test(who.pid) || who.wallet !== null ||
            typeof b.dk !== "string" || !/^[A-Za-z0-9_-]{24,64}$/.test(b.dk) ||
            Object.hasOwn(b, "token") || Object.hasOwn(b, "target_pid") ||
            Object.keys(b).some(k => !["action","dk","delta","req"].includes(k)))
          return json(403, { error: "Shared owner device group only." });
        if (typeof delta !== "number" || !Number.isSafeInteger(delta) ||
            delta < 1 || delta > 1000000 || typeof req !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(req))
          return json(400, { error: "Enter a whole number from 1 to 1,000,000 Booty." });
        const { data: d, error } = await db.rpc("pvp_admin_self_booty",
          { p_raw: who.raw, p_owner: who.pid, p_req: req, p_delta: delta });
        if (error) return noStoreJson(503,{ ok:false,error:"Self-credit unavailable. Retry the same request." });
        if (!d?.ok) return noStoreJson(d?.why==="owner_group_only"?403:409,
          {ok:false,why:d?.why||"refused",error:d?.why==="balance_cap"?"That amount would exceed the 10,000,000 Booty limit.":d?.why==="owner_group_save_not_ready"?"Enter Harbor and finish loading your shared owner save first.":"Self-credit refused."});
        if (d.req!==req || d.delta!==delta || !Number.isSafeInteger(d.gold) || d.gold<0 || d.gold>10000000 ||
            !Number.isSafeInteger(d.creditedBalance) || d.creditedBalance<delta || d.creditedBalance>10000000)
          return noStoreJson(503,{ok:false,error:"Receipt unavailable. Retry the same request."});
        return noStoreJson(200,{ok:true,req,delta,gold:d.gold,creditedBalance:d.creditedBalance,retry:d.retry===true});
      }
      case "admin_stats": {
        const { data, error } = await db.rpc("pvp_admin_stats", { p_owner: who.pid });
        if (error) return json(503, { ok: false, pending: true, error: "Server update pending" });
        if (!data?.ok) return json(403, { error: "Owner only." });
        return json(200, data);
      }
      case "admin_player_directory": {
        const rawLimit = b.limit === undefined || b.limit === null ? DIRECTORY_DEFAULT_LIMIT : Math.floor(Number(b.limit));
        const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(DIRECTORY_MAX_LIMIT, rawLimit)) : DIRECTORY_DEFAULT_LIMIT;
        const sort = b.sort === undefined || b.sort === null || b.sort === "" ? "last_activity" : String(b.sort);
        if (!(DIRECTORY_SORTS as readonly string[]).includes(sort)) return noStoreJson(400, { error: "bad sort" });
        const filter = b.filter === undefined || b.filter === null || b.filter === "" ? "all" : String(b.filter);
        if (!(DIRECTORY_FILTERS as readonly string[]).includes(filter)) return noStoreJson(400, { error: "bad filter" });
        const query = typeof b.query === "string" ? b.query.trim().slice(0, 40) : "";
        const secret = dirSecret(c.cursorSecret);
        if (!secret) return noStoreJson(503, { error: "Player directory temporarily unavailable." });
        let asOf = new Date(now).toISOString();
        let cursorVal: string | null = null;
        let cursorKey: string | null = null;
        if (b.cursor !== undefined && b.cursor !== null && b.cursor !== "") {
          if (typeof b.cursor !== "string") return noStoreJson(400, { error: "invalid cursor" });
          const parsed = await verifyDirectoryCursor(b.cursor, { sort, filter, query }, secret, now);
          if (!parsed) return noStoreJson(400, { error: "invalid cursor" });
          asOf = parsed.asOf;
          cursorVal = parsed.val;
          cursorKey = parsed.key;
        }
        const xpEnabled = isXpEnabled(c.xpEnabled);
        const keySalt = await deriveKeySalt(secret);
        const { data, error } = await db.rpc("pvp_admin_player_directory", {
          p_owner: who.pid,
          p_limit: limit,
          p_query: query || null,
          p_sort: sort,
          p_filter: filter,
          p_xp_enabled: xpEnabled,
          p_as_of: asOf,
          p_cursor_val: cursorVal,
          p_cursor_key: cursorKey,
          p_salt: keySalt,
        });
        if (error) {
          if (isRpcMissingError(error)) return noStoreJson(503, { ok: false, pending: true, error: "directory_pending" });
          throw error;
        }
        if (!data?.ok) {
          if (data?.why === "owner only") return noStoreJson(403, { error: "Owner only." });
          return noStoreJson(400, { error: data?.why || "directory error" });
        }
        const effectiveXp = Boolean(xpEnabled && data.xpEnabled !== false);
        const rows = (Array.isArray(data.rows) ? data.rows : [])
          .map((r: any) => sanitizeDirectoryRow(r, effectiveXp))
          .filter((r: any): r is NonNullable<typeof r> => r !== null);
        const effectiveAsOf = isoOrNull(data.asOf) || asOf;
        let nextCursor: string | null = null;
        if (data.hasMore === true && typeof data.nextCursorKey === "string" && DIR_KEY_RE.test(data.nextCursorKey)) {
          nextCursor = await signDirectoryCursor({
            v: 1,
            sort,
            filter,
            query,
            asOf: effectiveAsOf,
            val: data.nextCursorVal == null ? null : String(data.nextCursorVal),
            key: data.nextCursorKey,
          }, secret);
        }
        return noStoreJson(200, {
          ok: true,
          asOf: effectiveAsOf,
          coverage: {
            xp: effectiveXp,
            lifetimePlaytime: false,
            geography: false,
          },
          nextCursor,
          rows,
        });
      }
      case "admin_status": {
        // PostgREST RPC builders are awaitable, not native Promises with .catch().
        let mode: string | null = null;
        try {
          const { data, error } = await db.rpc("pvp_admin_gun_take_mode_v2");
          if (!error && ["legacy", "active", "paused"].includes(data)) mode = data;
        } catch { /* unknown mode stays disabled; the rest of owner status remains available */ }
        return json(200,{ok:true,owner:true,relicSelfSpawn:true,weaponUpgradeV1:true,parrotUpgradeV1:true,selfBootyV1:who.wallet===null&&/^dev:[0-9a-f]{24}$/.test(who.pid),adminGunTakeMode:mode});
      }
      case "admin_register_net": { // any pirate: THEIR OWN net id (pid from whoAmI)
        if (!okNet(b.net_id)) return json(400, { error: "bad net" });
        const d = await rpc("pvp_admin_register", { p_net: b.net_id, p_pid: who.pid, p_name: cleanName(b.name), p_room: String(b.room ?? "").slice(0, 24), p_mode: String(b.mode ?? "").slice(0, 12), p_x: num(b.x), p_y: num(b.y), p_z: num(b.z) });
        if (d?.ok && b.portal_v === 1) {
          // Optional metadata, coarse only. Old migration/client combinations remain compatible.
          const started = Number(b.session_started_at);
          const device = ["phone", "tablet", "desktop"].includes(String(b.device)) ? b.device : null;
          if (Number.isFinite(started) && started <= now && started > now - 7 * 86400000) {
            await db.from("pvp_admin_presence").update({ device, session_started_at: new Date(started).toISOString() }).eq("net_id", b.net_id).eq("pid", who.pid);
          }
        }
        return d?.ok ? json(200, { ok: true }) : json(409, { error: d?.why || "refused" });
      }
      case "admin_my_state": { // any pirate: am I frozen? (keyed on MY pid, the net id only narrows nothing)
        const { data: r } = await db.from("pvp_admin_controls").select("frozen, expires_at").eq("target_pid", who.pid).maybeSingle();
        const live = !!r?.frozen && Date.parse(r.expires_at) > now;
        return json(200, { ok: true, frozen: live, until: live ? r.expires_at : null });
      }
      case "admin_players": {
        const since = new Date(now - PRESENCE_FRESH_S * 1000).toISOString();
        const [p, h, a] = await Promise.all([
          db.from("pvp_admin_presence").select("net_id, pid, name, room, mode, x, y, z, updated_at").gt("updated_at", since).limit(500),
          db.from("pvp_harbor_seats").select("seat, copy, state").gt("seen", since).limit(1000),
          db.from("pvp_seats").select("seat, state").gt("seen", since).limit(1000),
        ]);
        if (p.error || h.error || a.error) throw new Error("presence unavailable");
        const list = mergeRoster(p?.data || [], h?.data || [], a?.data || [], now).filter((x) => b.portal === true || x.pid !== who.pid);
        if (b.portal === true) {
          // SQL does the canonical/group-save join; never expose whole profile rows.
          const { data, error } = await db.rpc("pvp_admin_live", { p_owner: who.pid });
          return json(200, { ok: true, players: list.map(x => ({ ...x, ...(data?.ok ? data.players?.find((v: any) => v.net === x.net) : {}) })), me: who.pid, metadata_pending: !!error });
        }
        const { data: ctl } = list.length ? await db.from("pvp_admin_controls").select("target_pid, frozen, expires_at").in("target_pid", list.map((x) => x.pid)) : { data: [] };
        const fz = new Set((ctl || []).filter((r: any) => r.frozen && Date.parse(r.expires_at) > now).map((r: any) => r.target_pid));
        return json(200, { ok: true, players: list.map((x) => ({ ...x, frozen: fz.has(x.pid) })), me: who.pid });
      }
      case "admin_freeze": {
        const pid = b.target_pid, net = b.target_net == null ? null : b.target_net;
        if (!okPid(pid) || (net !== null && !okNet(net))) return json(400, { error: "bad target" });
        if (pid === who.pid) return json(400, { error: "not yourself" });
        const frozen = b.frozen === true, secs = Math.max(10, Math.min(FREEZE_MAX_S, Math.floor(Number(b.seconds) || FREEZE_DEFAULT_S)));
        const row = { target_pid: pid, target_net: net, frozen, expires_at: new Date(now + (frozen ? secs : 0) * 1000).toISOString(), updated_at: new Date(now).toISOString() };
        const { error } = await db.from("pvp_admin_controls").upsert(row, { onConflict: "target_pid" }); if (error) throw error;
        return json(200, { ok: true, frozen, until: frozen ? row.expires_at : null });
      }
      case "admin_pocket_get": {
        if (!okPid(b.target_pid)) return json(400, { error: "bad target" });
        return json(200, { ok: true, target: b.target_pid, ...(await pocketOf(db, b.target_pid as string)) });
      }
      case "admin_pocket_take": {
        const pid = b.target_pid, item = b.item, all = b.all === true, qty = all ? 0 : qtyOf(b.qty, 100000);
        if (!okPid(pid) || pid === who.pid || !okItem(item) || (!all && !qty)) return json(400, { error: "bad take" });
        if(typeof item==="string"&&item.startsWith("wpn:musket:")){
          const req=typeof b.req==="string"?b.req:"";
          const {data:mode,error:modeError}=await db.rpc("pvp_admin_gun_take_mode_v2");
          if(modeError||!["legacy","active","paused"].includes(mode))return noStoreJson(503,{ok:false,error:"Musket transfer unavailable."});
          if(mode==="legacy"){
            // Pre-cutover old client uses exactly its previous route. A new
            // durable intent must never be sent through an unreceipted writer.
            if(req)return noStoreJson(409,{ok:false,error:"Musket transfer not active yet."});
          }else{
          if(!/^[A-Za-z0-9_-]{16,64}$/.test(req))return noStoreJson(409,{ok:false,error:"Refresh game before taking muskets."});
          const proof=await adminOwnerProof(who,b);if(!proof.ok)return noStoreJson(403,{ok:false,error:"Owner session required."});
          const {data:d,error}=await db.rpc("pvp_admin_pocket_take_gun_v2",{p_raw:who.raw,p_owner:who.pid,p_login_hash:proof.hash,p_target:pid,p_item:item,p_qty:qty,p_req:req});
          if(error||!d)return noStoreJson(503,{ok:false,error:"Musket transfer not confirmed. Retry same request."});
          if(!d.ok)return noStoreJson(d.why==="owner only"?403:409,{ok:false,error:d.why||"refused",why:d.why});
          if(d.protocol!=="admin-gun-take-v2"||d.req!==req||d.target!==pid||d.item!==item||!Number.isSafeInteger(d.qty)||d.qty<1||!Array.isArray(d.gids)||d.gids.length!==d.qty||new Set(d.gids).size!==d.qty)return noStoreJson(503,{ok:false,error:"Musket receipt unavailable. Retry same request."});
          return noStoreJson(200,{ok:true,protocol:d.protocol,req,retry:d.retry===true,took:{item,qty:d.qty,gids:d.gids},target:await pocketOf(db,pid as string),mine:await pocketOf(db,who.pid)});
          }
        }
        const d = await rpc("pvp_admin_pocket_take", { p_owner: who.pid, p_target: pid, p_item: item, p_qty: qty });
        if (!d?.ok) return json(409, { error: d?.why || "refused" });
        return json(200, { ok: true, took: { item, qty: d.qty | 0 }, target: await pocketOf(db, pid as string), mine: await pocketOf(db, who.pid) });
      }
      case "admin_pocket_give": {
        const pid = b.target_pid, item = b.item, qty = qtyOf(b.qty);
        if (!okPid(pid) || typeof item !== "string" || !isGiveable(item) || !qty) return json(400, { error: "bad give" });
        if (isMapExclusiveRelic(item)) return json(403, { error: "Legendary relic weapons can only be found with a legendary treasure map." });
        const d = await rpc("pvp_admin_pocket_give", { p_owner: who.pid, p_target: pid, p_item: item, p_qty: qty });
        if (!d?.ok) return json(409, { error: d?.why || "refused" });
        return json(200, { ok: true, gave: { item, qty }, target: await pocketOf(db, pid as string) });
      }
      case "admin_spawn_relic": {
        // Dedicated owner-only path, never the other-player gift action.
        // who.pid came from the signed session / device identity in whoAmI.
        const { item, qty, target_pid } = b;
        if (target_pid !== undefined && target_pid !== who.pid)
          return json(403, { error: "Relic spawning is for your own inventory only." });
        if (!okPid(who.pid) || typeof item !== "string" ||
            !isMapExclusiveRelic(item) || !isGiveable(item) || qty !== 1)
          return json(400, { error: "Choose one catalog relic to spawn." });
        const d = await rpc("pvp_admin_pocket_give", { p_owner: who.pid, p_target: who.pid, p_item: item, p_qty: 1 });
        if (!d?.ok) return json(409, { error: d?.why || "refused" });
        // Match the normal inventory refresh path; never trust a client PID.
        return json(200, { ok: true, gave: { item, qty: d.qty }, pid: who.pid, target: await pocketOf(db, who.pid) });
      }
      case "admin_pocket_gold": {
        const pid = b.target_pid, delta = Math.trunc(Number(b.delta));
        if (!okPid(pid) || pid === who.pid || !Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 1000000) return json(400, { error: "bad gold" });
        const d = await rpc("pvp_admin_gold", { p_owner: who.pid, p_target: pid, p_delta: delta });
        if (!d?.ok) return json(409, { error: d?.why || "refused" });
        return json(200, { ok: true, delta, target: await pocketOf(db, pid as string) });
      }
      case "admin_world_put": { // [v346] OWNER: merge { id: record | null } ('!env', '!col_*', '!noc_*', '!cmod_*', '!cdel_*') into pvp_terrain.pieces
        const keys=b.set&&typeof b.set==="object"?Object.keys(b.set):[];
        const densityEdit=keys.some(isDensityId);
        const crewEdit=keys.includes(CREW_ASHORE_ID);
        if(densityEdit||keys.includes(MINIMAP_ID)||crewEdit){
          if(densityEdit&&!densityEnabled)return noStoreJson(409,{error:"Population density not enabled."});
          const proof=await adminOwnerProof(who,b);
          if(!proof.ok)return noStoreJson(403,{error:"Owner session required."});
          const {data:authorized,error}=await db.rpc("pvp_admin_owner_auth_v1",{p_raw:who.raw,p_owner:who.pid,p_login_hash:proof.hash});
          if(error)return noStoreJson(503,{error:"Owner session unavailable."});
          if(authorized!==true)return noStoreJson(403,{error:"Owner session required."});
        }
        for (let tries = 0; tries < 4; tries++) { // optimistic: only writes over the row it read (updated_at), else re-reads; the terrain rev is untouched (Build Mode never 409s)
          const { data: cur,error:readError } = await db.from("pvp_terrain").select("pieces, updated_at").eq("id", "island").maybeSingle();if(readError)throw readError;
          if(crewEdit&&b.expectedAt!==(cur?.updated_at??null))return noStoreJson(409,{error:"World changed. Refresh and try again."});
          const m = mergeWorld(cur?.pieces, b.set, now); if (m.error) return json(400, { error: m.error });
          const at = new Date(Math.max(now + tries, (Date.parse(cur?.updated_at || "") || 0) + 1)).toISOString();
          if (!cur) { const { error } = await db.from("pvp_terrain").insert({ id: "island", cells: {}, pieces: m.pieces, paint: {}, rev: 0, log: [], updated_at: at }); if (error) { if (tries < 3) continue; throw error; } }
          else { const { data: up, error } = await db.from("pvp_terrain").update({ pieces: m.pieces, updated_at: at }).eq("id", "island").eq("updated_at", cur.updated_at).select("id"); if (error) throw error; if (!up?.length) continue; }
          terrainMemo.drop(); return json(200, { ok: true, n: m.n, world: worldOf(m.pieces), at });
        }
        return json(409, { error: "busy, try again" });
      }
      default: return json(400, { error: "bad action" });
    }
  } catch (e: any) {
    console.error("[admin]", action, e?.message || e);
    return action === "admin_player_directory"
      ? noStoreJson(500, { error: "admin error" })
      : json(500, { error: "admin error" });
  }
}

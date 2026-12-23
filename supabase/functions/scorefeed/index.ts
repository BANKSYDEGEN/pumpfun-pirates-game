// [scale-scorefeed] BANKSY t2506u "Keep scaling everything else" (capacity review Fix 4 remainder).
// One cacheable GET for the shared Storm Hunt boards (all / month / day / daily) and King of the Hill
// tops. Clients were doing PostgREST GETs (typically no-store) plus a POST to pvp `top` (POST is not
// reused by browsers). Real rows only; same shapes as leaderboard_best / pvp_kills_top.
const SHARED_MS = 15_000;
export const CLIENT_MAX_AGE = 30; // a 30 s board poll is often a browser-cache hit (no invocation)
const TZ = "America/Indiana/Indianapolis";
const LB = 100, KOTH = 50, SCORES_CAP = 2000;

const db = () => Deno.env.get("SUPABASE_URL") + "/rest/v1/";
const headers = () => {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return { "Content-Type": "application/json", apikey: k, Authorization: "Bearer " + k };
};
async function rest(path: string) {
  const r = await fetch(db() + path, { headers: headers(), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("scorefeed db " + r.status);
  return r.json();
}
async function rpc(name: string, body: Record<string, unknown>) {
  const r = await fetch(db() + "rpc/" + name, { method: "POST", headers: headers(), body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("scorefeed rpc " + r.status);
  return r.json();
}
type Wave = { wallet: string; name: string | null; score: number; wave: number; sunk: number };
function waves(rows: Wave[]) {
  return (rows || []).map((x) => ({ wallet: x.wallet, name: x.name, score: x.score, wave: x.wave, sunk: x.sunk }));
}
function bestPerWallet(rows: Array<Wave & { created_at?: string }>, n: number) {
  const seen = new Set<string>(), out: Wave[] = [];
  for (const x of rows || []) {
    if (!x?.wallet || seen.has(x.wallet)) continue;
    seen.add(x.wallet);
    out.push({ wallet: x.wallet, name: x.name, score: x.score, wave: x.wave, sunk: x.sunk });
    if (out.length >= n) break;
  }
  return out;
}

// Keep the old full response as the default. The title and Harbor's
// actual all-time boards now opt into the two rows they need. Daily needs
// one additional independent slice; historical period clients stay intact.
type Scope = "full" | "all" | "daily";
const scopeOf = (req: Request): Scope => {
  const scope = new URL(req.url).searchParams.get("scope");
  return scope === "all" || scope === "daily" ? scope : "full";
};
async function loadAll() {
  const [all, kAll] = await Promise.all([
    rest(`leaderboard_best?select=wallet,name,score,wave,sunk&order=score.desc&limit=${LB}`),
    rpc("pvp_kills_top", { p_period: "all", p_limit: KOTH }),
  ]);
  return { waves: waves(all), koth: kAll ?? [] };
}
async function loadDaily(seed: string) {
  const daily = await rest(`leaderboard_daily?select=wallet,name,score,wave,sunk&seed=eq.${encodeURIComponent(seed)}&order=score.desc,created_at.asc&limit=${LB}`);
  return { seed, rows: waves(daily) };
}
async function loadRanges(now: number) {
  const dayIso = new Date(now - 86_400_000).toISOString();
  const monthIso = new Date(now - 30 * 86_400_000).toISOString();
  const scores = (since: string) =>
    `scores?select=wallet,name,score,wave,sunk,created_at&created_at=gte.${encodeURIComponent(since)}&mode=is.null&order=score.desc,created_at.asc&limit=${SCORES_CAP}`;
  const [monthRows, dayRows, kMonth, kDay] = await Promise.all([
    rest(scores(monthIso)), rest(scores(dayIso)),
    rpc("pvp_kills_top", { p_period: "month", p_limit: KOTH }),
    rpc("pvp_kills_top", { p_period: "day", p_limit: KOTH }),
  ]);
  return { waves: { month: bestPerWallet(monthRows, LB), day: bestPerWallet(dayRows, LB) }, koth: { month: kMonth ?? [], day: kDay ?? [] } };
}
// Independent slices retain the same 15 s age limit, including when a full
// request joins an in-flight scoped request. A full response does not extend
// the underlying slices' freshness. Day keys roll at UTC midnight.
let serial = 0;
function sliceMemo<T>() {
  type Hit = { key: string; at: number; id: number; payload: T };
  let hit: Hit | null = null;
  let work: { key: string; p: Promise<Hit> } | null = null;
  return async (key: string, load: () => Promise<T>): Promise<Hit> => {
    if (hit?.key === key && Date.now() - hit.at < SHARED_MS) return hit;
    if (work?.key === key) return work.p;
    const pending = load().then((payload) => {
      const value = { key, at: Date.now(), id: ++serial, payload };
      if (work?.p === pending) hit = value;
      return value;
    }).finally(() => { if (work?.p === pending) work = null; });
    work = { key, p: pending };
    return pending;
  };
}
const sharedAll = sliceMemo<Awaited<ReturnType<typeof loadAll>>>();
const sharedDaily = sliceMemo<Awaited<ReturnType<typeof loadDaily>>>();
const sharedRanges = sliceMemo<Awaited<ReturnType<typeof loadRanges>>>();
async function shared(scope: Scope) {
  const now = Date.now(), seed = new Date(now).toISOString().slice(0, 10);
  const base = { ok: true, tz: TZ, seed };
  if (scope === "all") {
    const a = await sharedAll("all", loadAll);
    return { key: `${seed}:${a.id}`, payload: { ...base, waves: { all: a.payload.waves }, koth: { all: a.payload.koth } } };
  }
  if (scope === "daily") {
    const d = await sharedDaily(seed, () => loadDaily(seed));
    return { key: `${seed}:${d.id}`, payload: { ...base, daily: d.payload } };
  }
  const [a, d, w] = await Promise.all([
    sharedAll("all", loadAll), sharedDaily(seed, () => loadDaily(seed)), sharedRanges("ranges", () => loadRanges(now)),
  ]);
  return {
    key: `${seed}:${a.id}:${d.id}:${w.id}`,
    payload: { ...base, waves: { all: a.payload.waves, ...w.payload.waves }, daily: d.payload, koth: { all: a.payload.koth, ...w.payload.koth } },
  };
}
type Packed = { body: string; etag: string; gz: ArrayBuffer | null };
const packedOut = new Map<Scope, { key: string; work: Promise<Packed> }>();
async function gzip(s: string) {
  try {
    const cs = new CompressionStream("gzip");
    const w = cs.writable.getWriter();
    w.write(new TextEncoder().encode(s));
    w.close();
    return await new Response(cs.readable).arrayBuffer();
  } catch { return null; }
}
function pack(scope: Scope, key: string, make: () => unknown): Promise<Packed> {
  const old = packedOut.get(scope);
  if (old?.key === key) return old.work;
  const work = (async () => {
    const body = JSON.stringify(make());
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)));
    const etag = '"' + [...d.slice(0, 12)].map((x) => x.toString(16).padStart(2, "0")).join("") + '"';
    return { body, etag, gz: await gzip(body) };
  })();
  packedOut.set(scope, { key, work });
  work.catch(() => { if (packedOut.get(scope)?.work === work) packedOut.delete(scope); });
  return work;
}
function reply(req: Request, p: { body: string; etag: string; gz: ArrayBuffer | null }, h: Record<string, string>) {
  const hh: Record<string, string> = { ...h, "Cache-Control": `public, max-age=${CLIENT_MAX_AGE}`, ETag: p.etag, Vary: "Origin, Accept-Encoding" };
  const inm = req.headers.get("if-none-match");
  if (inm && inm.split(",").map((x) => x.trim().replace(/^W\//, "")).includes(p.etag)) return new Response(null, { status: 304, headers: hh });
  if (p.gz && /\bgzip\b/i.test(req.headers.get("accept-encoding") || "")) return new Response(p.gz, { headers: { ...hh, "Content-Encoding": "gzip" } });
  return new Response(p.body, { headers: hh });
}

Deno.serve(async (req) => {
  const o = req.headers.get("origin"), allowed = o === "https://game.pumpfunpirates.com" || /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(o || "");
  const h: Record<string, string> = { "Content-Type": "application/json", Vary: "Origin", "Access-Control-Allow-Methods": "GET, OPTIONS", "Cache-Control": "no-store" };
  if (allowed) { h["Access-Control-Allow-Origin"] = o!; h["Access-Control-Allow-Headers"] = "If-None-Match"; h["Access-Control-Expose-Headers"] = "ETag"; }
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "GET") return new Response("{}", { status: 405, headers: h });
  const down = { ...h, "Retry-After": "15" };
  try {
    const scope = scopeOf(req), { key, payload } = await shared(scope);
    return reply(req, await pack(scope, key, () => payload), h);
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Boards offline" }), { status: 503, headers: down });
  }
});

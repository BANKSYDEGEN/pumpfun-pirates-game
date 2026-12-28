// [Emerly] LIVE ROULETTE: one shared European wheel for everyone at the casino's live table (BANKSY t2911u/t2912u "like Rob Run").
// Booty only (the same gold + the same atomic RPCs as casino_play: pvp_casino_debit / pvp_casino_settle, migrations 048 / 20261110020000).
// NO new tables: a placed batch of chips is a pvp_casino_results row (game 'roulette_bet', key 'rb<round>x<hex>') next to its debit
// (pvp_purchases req = the same key); its payout is settled once under 'rs<round>x<hex>'.
// Rounds come from the clock (43 s: bets 20 s, rolling 15, dolly 5, reward 3). Each round's number = HMAC-SHA256(secret, round) % 37,
// revealed only once betting has closed, so nobody can know it while chips can still go down. Settling happens on any state call
// after the dolly (anyone's call settles everyone's chips, so a player who walked off is still paid).
export const ROULETTE_ACTIONS = ["casino_table_state", "casino_table_bet"] as const;
const ROUND_MS = 43000, BETS_MS = 20000, SETTLE_AT = 35000, CLOSE_MARGIN = 250;
// [nolimit] BANKSY "don't have table limits": the only limit is the player's Booty. Spot / round caps are gone; one request may carry any amount up to the Booty balance (10M cap)
// (the DB pvp_casino_debit clip is raised to 10M in the same release).
const MIN_CHIP = 10, MAX_BATCH = 10000000, MAX_COMMITS = 400;
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
type Ctx = { db: any; whoAmI: (b: Record<string, unknown>) => Promise<any>; json: (s: number, b: Record<string, unknown>) => Response; acctBump?: (db: any, raw: string, d: number) => Promise<void> };

const num = (c: number, r: number) => 3 * c + 3 - r;
function buildSpots() {
  const S = new Map<string, number[]>(), add = (k: string, ns: number[]) => S.set(k + ns.join("-"), ns.slice());
  for (let n = 0; n <= 36; n++) add("n", [n]);
  for (let c = 0; c < 12; c++) for (let r = 0; r < 3; r++) { if (c < 11) add("sp", [num(c, r), num(c + 1, r)].sort((a, b) => a - b)); if (r < 2) add("sp", [num(c, r + 1), num(c, r)]); }
  add("sp", [0, 1]); add("sp", [0, 2]); add("sp", [0, 3]);
  for (let c = 0; c < 12; c++) add("st", [3 * c + 1, 3 * c + 2, 3 * c + 3]);
  add("bk", [0, 1, 2]); add("bk", [0, 2, 3]);
  for (let c = 0; c < 11; c++) for (let r = 0; r < 2; r++) add("co", [num(c, r + 1), num(c, r), num(c + 1, r + 1), num(c + 1, r)].sort((a, b) => a - b));
  add("ff", [0, 1, 2, 3]);
  for (let c = 0; c < 11; c++) add("sl", [1, 2, 3, 4, 5, 6].map((k) => 3 * c + k));
  const R = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  for (let d = 1; d <= 3; d++) S.set("d" + d, R(12 * d - 11, 12 * d));
  for (let k = 1; k <= 3; k++) S.set("c" + k, R(0, 11).map((i) => 3 * i + k));
  S.set("red", [...RED].sort((a, b) => a - b)); S.set("black", R(1, 36).filter((n) => !RED.has(n)));
  S.set("odd", R(1, 36).filter((n) => n % 2 === 1)); S.set("even", R(1, 36).filter((n) => n % 2 === 0));
  S.set("low", R(1, 18)); S.set("high", R(19, 36));
  return S;
}
export const SPOTS = buildSpots();   // 157
export const payOf = (id: string, amt: number, n: number) => { const c = SPOTS.get(id); return c && c.includes(n) ? Math.floor(amt * 36 / c.length) : 0; };
export function cleanLayout(list: unknown): [string, number][] | null {
  if (!Array.isArray(list) || !list.length || list.length > 160) return null;
  const m = new Map<string, number>();
  for (const it of list) { if (!Array.isArray(it)) return null; const s = it[0], n = Math.floor(Number(it[1]));
    if (typeof s !== "string" || !SPOTS.has(s) || !Number.isFinite(n) || n < MIN_CHIP || n > 10000000) return null; m.set(s, (m.get(s) || 0) + n); }
  const out = [...m]; return out.length ? out : null;
}
const total = (l: [string, number][]) => l.reduce((a, [, n]) => a + n, 0);

let _key: CryptoKey | null = null;
async function hkey() {
  if (_key) return _key;
  const sec = Deno.env.get("ROULETTE_SECRET") || ("pfp-roulette:" + (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""));
  _key = await crypto.subtle.importKey("raw", new TextEncoder().encode(sec), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return _key;
}
export async function numberOf(round: number) {
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hkey(), new TextEncoder().encode("round:" + round)));
  const v = ((sig[0] << 24) >>> 0) + (sig[1] << 16) + (sig[2] << 8) + sig[3]; return v % 37;
}
const colorOf = (n: number) => (n === 0 ? "green" : RED.has(n) ? "red" : "black");
const hex = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, "0")).join(""); };
const cleanName = (s: unknown) => String(s ?? "").replace(/[\u0000-\u001f<>&"\x60\\]/g, "").trim().slice(0, 16) || "PIRATE";
const meta = (x: any) => ({ rev: x?.rev ?? null, owner: !!x?.owner });

async function commitsOf(db: any, round: number): Promise<any[]> {
  const { data, error } = await db.from("pvp_casino_results").select("req, player_id, bet, body, created_at").like("req", "rb" + round + "x%").limit(400);
  if (error) throw error; return (data ?? []) as any[];
}
// settle every unsettled chip batch in these rows (rounds already past SETTLE_AT); returns the settle replies by key
async function settleRows(c: Ctx, rows: any[], nowRound: number, t: number) {
  const due = rows.filter((r) => { const rd = Number(r.body?.r); return Number.isFinite(rd) && (rd < nowRound || (rd === nowRound && t >= SETTLE_AT)); });
  if (!due.length) return new Map<string, any>();
  const keys = due.map((r) => "rs" + String(r.req).slice(2));
  const { data: done } = await c.db.from("pvp_casino_results").select("req").in("req", keys);
  const have = new Set((done ?? []).map((d: any) => d.req)), out = new Map<string, any>();
  for (const r of due) {
    const key = "rs" + String(r.req).slice(2); if (have.has(key)) continue;
    const rd = Number(r.body.r), n = await numberOf(rd), bets: [string, number][] = Array.isArray(r.body.bets) ? r.body.bets : [];
    const lines = bets.map(([s, a]) => ({ s, a, pay: payOf(s, a, n) })), payout = lines.reduce((a, l) => a + l.pay, 0), bet = Number(r.bet) || total(bets);
    const body = { ok: true, game: "roulette", live: true, round: rd, number: n, color: colorOf(n), bet, payout, delta: payout - bet, bets: lines };
    try {
      const { data: st, error } = await c.db.rpc("pvp_casino_settle", { p_player: r.player_id, p_key: key, p_game: "roulette", p_bet: bet, p_payout: payout, p_note: "live n=" + n, p_body: body });
      if (error) throw error;
      const delivered=st?.creditProtocol==="casino-actual-credit-v1"?(Number.isSafeInteger(st.credited)?st.credited:0):payout;
      if (st?.ok && delivered>0 && r.body?.bump) await c.acctBump?.(c.db,r.body.bump,delivered);
      out.set(key, { ...body, st });
    } catch (e: any) { console.error("[roulette] settle", key, e?.message || e); }
  }
  return out;
}

export async function rouletteAction(c: Ctx, action: string, b: Record<string, unknown>): Promise<Response> {
  const now = Date.now(), round = Math.floor(now / ROUND_MS), t = now - round * ROUND_MS;
  try {
    if (action === "casino_table_state") {
      const who = await c.whoAmI(b).catch(() => null);
      const rows = await commitsOf(c.db, round), prev = t < SETTLE_AT + 4000 ? await commitsOf(c.db, round - 1) : [];
      const settled = await settleRows(c, [...prev, ...rows], round, t);
      // this player's own batches from earlier rounds that nobody settled yet (7 days)
      let mine: any[] = [];
      if (who) {
        const { data } = await c.db.from("pvp_casino_results").select("req, player_id, bet, body, created_at").eq("player_id", who.pid).eq("game", "roulette_bet")
          .gte("created_at", new Date(now - 7 * 864e5).toISOString()).order("created_at", { ascending: false }).limit(40);
        mine = data ?? []; const more = await settleRows(c, mine.filter((r) => Number(r.body?.r) < round - 1), round, t); for (const [k, v] of more) settled.set(k, v);
      }
      const reveal = t >= BETS_MS, hist: number[] = [];
      for (let k = reveal ? 0 : 1; hist.length < 12; k++) hist.push(await numberOf(round - k));
      const players = new Map<string, number>(); let i = 0;
      const bets = rows.map((r) => { const id = String(r.player_id); if (!players.has(id)) players.set(id, i++);
        return { n: cleanName(r.body?.n), k: players.get(id), me: !!who && id === who.pid, bets: r.body?.bets ?? [] }; });
      const out: Record<string, unknown> = { ok: true, now, round, t, number: reveal ? hist[0] : null, history: hist, bets };
      if (who) {
        const myKeys = [...rows, ...prev].filter((r) => r.player_id === who.pid).map((r) => "rs" + String(r.req).slice(2));
        if (myKeys.length && t >= SETTLE_AT) {
          const { data: res } = await c.db.from("pvp_casino_results").select("req, body").in("req", myKeys);
          out.results = (res ?? []).map((r: any) => ({ round: r.body?.round, number: r.body?.number, bet: r.body?.bet, payout:r.body?.payout,nominalPayout:r.body?.nominalPayout,...(Number.isSafeInteger(r.body?.credited)&&r.body.credited>=0?{credited:r.body.credited,capLimited:r.body.capLimited===true}: {}) }));
          const { data: cur } = await c.db.rpc("pvp_casino_credit", { p_player: who.pid, p_payout: 0, p_game: "roulette", p_note: "read" });
          if (cur?.ok !== false && typeof cur?.gold === "number") Object.assign(out, { gold: cur.gold }, meta(cur));
        }
      }
      return c.json(200, out);
    }
    if (action === "casino_table_bet") {
      const who = await c.whoAmI(b); if (!who) return c.json(401, { error: "no identity" });
      if (Number(b.round) !== round || t >= BETS_MS - CLOSE_MARGIN) return c.json(409, { error: "No more bets", closed: true, now });
      const lay = cleanLayout(b.bets); if (!lay) return c.json(400, { error: "bad bet" });
      const sum = total(lay); if (sum < MIN_CHIP || sum > MAX_BATCH) return c.json(400, { error: "bad bet" });   // [nolimit] up to the 10M balance cap
      const mineNow = (await commitsOf(c.db, round)).filter((r: any) => r.player_id === who.pid);
      if (mineNow.length >= MAX_COMMITS) return c.json(409, { error: "Bet limit reached" });
      const per = new Map<string, number>(); let all = 0;
      for (const r of mineNow) for (const [s, a] of (r.body?.bets ?? [])) { per.set(s, (per.get(s) || 0) + a); all += a; }
      void per; void all;   // [nolimit] no spot / round caps
      const req = "rb" + round + "x" + hex();
      const { data: deb, error: de } = await c.db.rpc("pvp_casino_debit", { p_player: who.pid, p_bet: sum, p_req: req, p_game: "roulette" });
      if (de) throw de;
      if (!deb?.ok) return c.json(deb?.why === "not enough gold" ? 402 : 409, { error: deb?.why === "not enough gold" ? "Not enough Booty" : String(deb?.why || "could not"), gold: deb?.gold });
      const bump = !who.wallet && !who.owner && !deb.owner ? who.raw : null;
      if (bump) await c.acctBump?.(c.db, bump, -Math.floor(Number(deb.debited)||0));
      const body = { t: "rlbet", r: round, n: cleanName(b.name), bets: lay, ...(bump ? { bump } : {}) };
      const { error: ie } = await c.db.from("pvp_casino_results").insert({ req, player_id: who.pid, game: "roulette_bet", bet: sum, payout: 0, body });
      if (ie) {   // never keep a stake without its chips: pay it straight back
        console.error("[roulette] commit insert", ie.message);
        const { data: back } = await c.db.rpc("pvp_casino_credit", { p_player: who.pid, p_payout: sum, p_game: "roulette", p_note: "refund " + req });
        const returned=back?.creditProtocol==="casino-actual-credit-v1"?(back?.ok&&Number.isSafeInteger(back.credited)?back.credited:0):sum;
        if (bump&&returned>0) await c.acctBump?.(c.db,bump,returned);
        return c.json(500,{error:returned===sum?"The dealer could not take that bet. Your Booty is back.":"The dealer could not take that bet. Refund limited or pending.",...(back?.creditProtocol==="casino-actual-credit-v1"?{credited:returned,capLimited:returned<sum}:{}),gold:back?.gold,...meta(back)});
      }
      return c.json(200, { ok: true, round, key: req, bet: sum, gold: deb.gold, ...meta(deb), now });
    }
    return c.json(400, { error: "bad action" });
  } catch (e: any) {
    console.error("[roulette]", action, e?.code || "", e?.message || e);
    if (/pvp_casino_|PGRST202|42883/.test(String(e?.code || "") + " " + String(e?.message || ""))) return c.json(409, { error: "closed" });
    return c.json(500, { error: "roulette error" });
  }
}

// [casino token fix] signed-in classic casino regression, NO-WRITE fixture: whoAmI is stubbed and every db call is a stub that
// refuses BEFORE any debit / credit / settle, so nothing is ever written. Counts the db calls each request makes.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { casinoAction } from "./casino.ts";

const TOKEN = "pfs_9f2c7a1e4b8d6c0a3e5f7b9d1c3a5e7f";          // opaque signed wallet session (fixture, not a real credential)
const TOKEN_WORDY = "ab-sol-cd_usdc-ef.token-gh";                // opaque credential whose text happens to contain guarded words
const DK = "devkey_ABCDEFGHIJKLMNOPQRSTUVWX";

function noWrite() {
  const calls: string[] = [];
  const db = {
    rpc: async (fn: string) => { calls.push("rpc:" + fn); return { data: { ok: false, why: "fixture stopped before debit" } }; },
    from: (t: string) => { calls.push("from:" + t); const q: any = { select: () => q, eq: () => q, update: () => q, upsert: async () => ({ error: null }), maybeSingle: async () => ({ data: null }), then: (r: any) => r({ data: [] }) }; return q; },
  };
  return { calls, db };
}
// mirrors index.ts whoAmI: a valid signed token -> wallet identity; else a well-formed dk -> device identity; else none
const VALID = new Set([TOKEN, TOKEN_WORDY]);
function ctx(db: any) {
  return {
    db,
    whoAmI: async (b: Record<string, unknown>) => {
      if (typeof b.token === "string" && VALID.has(b.token)) return { pid: "wallet:Fixture", raw: "wallet:Fixture", wallet: "Fixture", owner: false };
      if (typeof b.dk === "string" && /^[A-Za-z0-9_-]{24,64}$/.test(b.dk)) return { pid: "dev:fixture", raw: "dev:fixture", wallet: null, owner: false };
      return null;
    },
    json: (s: number, o: unknown) => new Response(JSON.stringify(o), { status: s }),
    acctBump: async () => { throw new Error("acctBump must not run in the no-write fixture"); },
  };
}
async function run(b: Record<string, unknown>) {
  const { calls, db } = noWrite();
  const r = await casinoAction(ctx(db), "casino_play", b);
  return { status: r.status, body: await r.json(), calls };
}
const R = (n: number) => "cas_" + String(n).padStart(24, "0");
// exactly what js/casino/engine.js + js/pvp.js inv.call + js/pvpSave.js invApi send
const signed = (game: string, extra: Record<string, unknown> = {}) => ({
  action: "casino_play", token: TOKEN, ...(game === "blackjack" ? { subAction: "deal" } : {}), game,
  bet: 100, choice: game === "dice" ? "under7" : game === "roulette" ? { kind: "color", value: "red" } : null,
  stateId: null, reqId: R(11), mirror: true, table: "casino_" + (game === "roulette" ? "dice" : game) + "_1", name: "BANKSY", ...extra,
});
const device = (game: string, extra: Record<string, unknown> = {}) => { const { token: _t, ...rest } = signed(game, extra); return { ...rest, dk: DK }; };
const GAMES = ["blackjack", "dice", "slots", "roulette"];
const debitCalls = (game: string) => [...(game === "blackjack" ? ["from:pvp_casino_hands"] : []), "rpc:pvp_casino_debit"];

Deno.test("signed-in token: every classic game passes the Booty guard and reaches the debit stub (no write)", async () => {
  for (const game of GAMES) {
    const r = await run(signed(game));
    assertEquals(r.status, 409, game + " " + JSON.stringify(r.body));
    assertEquals(r.body.error, "fixture stopped before debit");
    assertEquals(r.calls, debitCalls(game), game);
  }
});

Deno.test("signed-in token: an opaque credential containing guarded words is still not scanned", async () => {
  for (const game of GAMES) {
    const r = await run(signed(game, { token: TOKEN_WORDY }));
    assertEquals(r.status, 409, game);
    assertEquals(r.calls, debitCalls(game));
  }
});

Deno.test("signed-in token: wager validation still runs (bad bet / bad dice choice rejected before any db call)", async () => {
  for (const game of GAMES) {
    const r = await run(signed(game, { bet: 1 }));
    assertEquals(r.status, 400); assertEquals(r.body.error, "bad bet"); assertEquals(r.calls, []);
  }
  const d = await run(signed("dice", { choice: "sideways" }));
  assertEquals(d.status, 400); assertEquals(d.body.error, "bad choice"); assertEquals(d.calls, []);
});

Deno.test("invalid / missing auth still rejects 401 before any mutation", async () => {
  for (const game of GAMES) {
    for (const id of [{ token: "forged-or-expired" }, { token: "" }, {}, { dk: "short" }]) {
      const { token: _t, ...rest } = signed(game);
      const r = await run({ ...rest, ...id });
      assertEquals(r.status, 401, game + " " + JSON.stringify(id)); assertEquals(r.body.error, "no identity"); assertEquals(r.calls, []);
    }
  }
});

Deno.test("device-key (dk) fixture unchanged: reaches the debit stub exactly as before", async () => {
  for (const game of GAMES) {
    const r = await run(device(game));
    assertEquals(r.status, 409, game); assertEquals(r.body.error, "fixture stopped before debit");
    assertEquals(r.calls, debitCalls(game));
  }
  const bad = await run(device("slots", { bet: 1 }));
  assertEquals(bad.status, 400); assertEquals(bad.body.error, "bad bet");
});

Deno.test("crypto / payment / currency inputs stay rejected 400 Booty only before any debit (token and dk)", async () => {
  const extras: Record<string, unknown>[] = [
    { currency: "SOL" }, { currency: "USDC" }, { mint: "So11111111111111111111111111111111111111112" }, { txSig: "5abc" },
    { usdc: 1 }, { payment: { method: "phantom" } }, { walletTransfer: true }, { signature: "x" }, { sol: 0.1 },
    { pay: "booty" }, { extra: { currency: "SOL" } },
    { choice: { kind: "color", value: "red", currency: "SOL" } }, { choice: { kind: "color", value: "red", mint: "x" } },
    { choice: { kind: "color", value: "SOL" } }, { choice: "pay with sol" }, { choice: [{ type: "color", val: "red" }, { txSig: "x" }] },
    { name: "SOL whale" }, { name: "phantom" }, { reqId: "cas_usdc_0000000000000000" }, { reqId: "cas_token_000000000000000" },
    { bet: { amount: 100, currency: "SOL" } }, { table: { id: "casino_dice_1" } }, { mirror: { payment: 1 } },
  ];
  for (const game of GAMES) for (const id of [signed, device]) for (const extra of extras) {
    const r = await run(id(game, extra));
    assertEquals(r.status, 400, game + " " + JSON.stringify(extra)); assertEquals(r.body.error, "Booty only", JSON.stringify(extra));
    assertEquals(r.calls, [], JSON.stringify(extra));
  }
});

Deno.test("guard never echoes or logs credentials", async () => {
  const logged: string[] = [];
  const orig = console.error; console.error = (...a: unknown[]) => { logged.push(a.map(String).join(" ")); };
  try {
    const r = await run(signed("slots", { currency: "SOL" }));
    assert(!JSON.stringify(r.body).includes(TOKEN));
    assert(!logged.some((l) => l.includes(TOKEN)));
  } finally { console.error = orig; }
});

Deno.test("a non-string token / dk object cannot carry currency/payment data beside a valid credential", async () => {
  for (const game of GAMES) for (const extra of [{ token: { currency: "SOL" }, dk: DK }, { token: TOKEN, dk: { payment: 1 } }, { token: ["SOL"], dk: DK }]) {
    const { token: _t, ...rest } = signed(game);
    const r = await run({ ...rest, ...extra });
    assertEquals(r.status, 400, game); assertEquals(r.body.error, "Booty only"); assertEquals(r.calls, []);
  }
});

Deno.test("interactive Blackjack over the persisted hand limit is rejected before any debit", async () => {
  for (const id of [signed, device]) {
    const invalid = await run(id("blackjack", { bet: 176395 }));
    assertEquals(invalid.status, 400); assertEquals(invalid.body.maxBet, 25000); assertEquals(invalid.calls, []);
    const limit = await run(id("blackjack", { bet: 25000 }));
    assertEquals(limit.calls, debitCalls("blackjack"));
  }
});

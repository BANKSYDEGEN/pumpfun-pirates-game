// [Emerly casino3d] THE CASINO FEED: bystanders see the per-player tables (blackjack, dice, slots) play live in 3D.
// casino_play now tags its stored result with the table id + the player's display name (casino.ts tagOf). casino_feed hands back the
// tagged results of the last ~20 s (newest first, at most 30): table, name, game, the outcome and the cards / dice / reels. Read only:
// no identity needed, no Booty moves. A 1.5 s per-isolate cache keeps many watchers from hitting the DB on every poll.
type Ctx = { db: any; json: (s: number, b: unknown) => Response };
export const FEED_ACTIONS = ["casino_feed"] as const;
let cache: { at: number; body: any } | null = null;
export async function feedAction(c: Ctx, action: string, _b: Record<string, unknown>): Promise<Response> {
  if (action !== "casino_feed") return c.json(400, { error: "bad action" });
  const now = Date.now();
  if (cache && now - cache.at < 1500) return c.json(200, cache.body);
  const since = new Date(now - 20000).toISOString();
  const { data, error } = await c.db.from("pvp_casino_results").select("body, created_at")
    .in("game", ["blackjack", "dice", "slots"]).gte("created_at", since).not("body->>table", "is", null)
    .order("created_at", { ascending: false }).limit(30);
  if (error) { console.error("[casino_feed]", error.message); return c.json(200, { ok: true, now, plays: [] }); }
  const plays = (data ?? []).map((r: any) => ({ table: r.body?.table, n: r.body?.n, game: r.body?.game, outcome: r.body?.outcome, detail: r.body?.detail ?? null, state: r.body?.state ?? null, at: Date.parse(r.created_at) || now }));
  cache = { at: now, body: { ok: true, now, plays } };
  return c.json(200, cache.body);
}

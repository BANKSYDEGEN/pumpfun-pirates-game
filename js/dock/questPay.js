// [quest-pay] the REAL 1,000 Booty per finished mission / quest (BANKSY Nov 29 "Write the real 1,000 Booty quest payout" + "Let it be farmed",
// Dec 7 "make sure the quests actually pay out"). Contract = the live pvp edge (v99) island action:
//   pvp().inv.call('isl_quest', { quest: /^[a-z0-9_]{2,40}$/, reqId: /^[A-Za-z0-9_:-]{8,64}$/ })
//   -> 200 { ok: true, gold (the NEW balance; the owner = his pot), delta: 1000, rev, owner, retry?, quest, paid }
//   -> 401 { error: 'no identity' } · 400 { error: 'bad quest' | 'bad request' } · 409 { error: 'closed' | 'no save yet' | 'request id reused' | 'already paid' ... }
// The SQL (pvp_isl_quest -> pvp_isl_move) credits the server balance directly: no daily cap for quests, not the save path's per-minute gold cap.
// GUESTS PAY TOO (BANKSY Dec 7 11:22 AM "Don't make them sign in"): invApi sends { dk } when there is no session and the edge's whoAmI maps it to the
// device-keyed save (pvp_dev_profiles), same as sea gold / sinks. No limit of any kind per day ("let them grind all 32"): only the reqId idempotency + the kill switch.
// One reqId per completion: retries reuse it (the server answers the first reply, retry: true) so nothing ever pays twice. A pending payout is
// kept in localStorage and retried with the SAME reqId on the next load if the reply never came.
export const QUEST_BOOTY = 1000;   // = the edge's QUEST_BOOTY (the server decides; this is only what the card shows)
export const PENDING_KEY = 'pfp_quest_pay_v1';
export const newReqId = () => `qst_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
const TRANSIENT = /offline|failed to fetch|network|timeout|no save yet|5\d\d|unavailable/i;
// The advertised quest amount is not a receipt. Zero, missing or malformed
// credit must never turn into a 1,000 Booty payment in a completion card.
export function questCredit(r) {
  if (r?.ok !== true) return null;
  const raw=r.delta;
  const value=typeof raw==='number'?raw:typeof raw==='string'&&/^\d+$/.test(raw)?Number(raw):NaN;
  if(!Number.isSafeInteger(value)||value<0)return null;
  // The legacy quest RPC stores nominal delta even when gold is clamped
  // at its balance limit. Do not infer the actual credited amount there.
  // A future explicit actual-credit receipt may remove this ambiguity.
  if(value>0&&r.creditVerified!==true){
    const balance=typeof r.gold==='number'?r.gold:typeof r.gold==='string'&&/^\d+$/.test(r.gold)?Number(r.gold):NaN;
    if(!Number.isSafeInteger(balance)||balance<0||balance>=10000000)return null;
  }
  return value;
}
export function payMessage(r) {
  // Keep payout language short and distinguish new credit from a replay.
  if (r?.ok === true) {
    const credit=questCredit(r);
    if(credit===null)return {paid:false,text:Number(r.gold)===10000000?'Booty balance at limit':'Payment amount unconfirmed'};
    if(credit===0)return {paid:false,text:r.retry?'No new Booty credited':'No Booty credited'};
    return { paid: true, text: r.retry ? 'Already paid' : `${fmt(credit)} Booty PAID` };
  }
  const e = String(r?.error || r?.why || '');
  if (/request id reused/i.test(e)) return { paid: false, retry: false, text: "Couldn't pay out, try again" };
  if (/already paid/i.test(e)) return { paid: false, retry: false, text: 'Already claimed' };
  if (TRANSIENT.test(e) || !e || r?.pending===true) return { paid: false, retry: true, text: 'Payment pending' };
  return { paid: false, retry: false, text: "Couldn't pay out, try again" };
}
export const fmt = (n) => Math.round(+n || 0).toLocaleString('en-US');
// Both the mission and board quest cards share the same authoritative amount.
export function questBootyStat(r) {
  const credit=questCredit(r);
  if(r?.ok===true&&credit===null)return Number(r.gold)===10000000?'💰 Booty <b>BALANCE LIMIT</b>':'💰 Booty <b>UNCONFIRMED</b>';
  if(credit===0)return '💰 0 Booty <b>NOT CREDITED</b>';
  if(credit>0)return r.retry?`💰 ${fmt(credit)} Booty <b>ALREADY PAID</b>`:`💰 +${fmt(credit)} Booty <b>PAID</b>`;
  if(/already paid/i.test(String(r?.error||r?.why||'')))return '💰 Booty <b>ALREADY CLAIMED</b>';
  if(payMessage(r).retry)return '💰 Booty <b>PENDING</b>';
  return `💰 ${fmt(QUEST_BOOTY)} Booty <b>NOT PAID</b>`;
}
// The completion card has a visual timeout, not a payment cancellation.
// Keep observing the same idempotent request, so a late receipt can still
// update the player rather than leaving a successful payment labelled failed.
export function questPaymentDeadline(paid,{timeoutMs=12000,setTimer=setTimeout,clearTimer=clearTimeout,onLate=()=>{}}={}) {
  let expired=false,timer;
  const result=Promise.resolve(paid).catch(()=>({ok:false,error:'offline'}));
  const visible=new Promise(resolve=>{timer=setTimer(()=>{expired=true;resolve({ok:false,error:'offline',pending:true});},timeoutMs);});
  result.then(r=>{clearTimer(timer);if(expired){try{onLate(r)}catch{}}});
  return Promise.race([result,visible]);
}
function loadPending(ls) { try { return JSON.parse(ls?.getItem(PENDING_KEY) || '[]') || []; } catch { return []; } }
function savePending(ls, list) { try { ls?.setItem(PENDING_KEY, JSON.stringify(list.slice(-20))); } catch {} }
// pvp: () => the pvp client (inv.call, serverGold, flushNow / save) · flush: async () => push this save first (gold earned elsewhere reaches the
// server before the re-base, the 052 / casino rule) · ls: localStorage
export function createQuestPay({ pvp = () => null, flush = async () => {}, ls = (typeof localStorage !== 'undefined' ? localStorage : null), sleep = (ms) => new Promise(r => setTimeout(r, ms)), onPaid = () => {} } = {}) {
  const inflight = new Map();
  const pv = () => { try { return pvp?.() || null; } catch { return null; } };
  async function callOnce(quest, reqId) { const p = pv(); if (!p?.inv?.call) return { ok: false, error: 'offline' };
    try { return (await p.inv.call('isl_quest', { quest, reqId })) || { ok: false, error: 'offline' }; } catch (e) { return { ok: false, error: 'offline' }; } }
  async function run(quest, reqId) {
    try { await flush(); } catch {}
    let r = null;
    for (let i = 0; i < 3; i++) {   // up to 3 tries, the SAME reqId every time
      r = await callOnce(quest, reqId);
      if (r?.ok || !TRANSIENT.test(String(r?.error || 'offline'))) break;
      if (/no save yet/i.test(String(r.error))) { try { await flush(); } catch {} }
      await sleep(800 * (i + 1));
    }
    const list = loadPending(ls).filter(x => x.reqId !== reqId);
    if (r?.ok) { const p = pv(); if (r.gold != null && Number.isFinite(+r.gold)) { try { p?.serverGold?.(+r.gold, { rev: r.rev ?? null, owner: !!r.owner }); } catch {} } savePending(ls, list); try { onPaid(r, quest); } catch {} }
    else if (payMessage(r).retry) savePending(ls, [...list, { quest, reqId, t: Date.now() }]);
    else savePending(ls, list);
    return r;
  }
  // pay one completion (returns the server's reply). The same reqId while it is in flight = the same promise.
  function pay(quest, reqId = newReqId()) {
    if (!/^[a-z0-9_]{2,40}$/.test(String(quest))) return Promise.resolve({ ok: false, error: 'bad quest' });
    if (inflight.has(reqId)) return inflight.get(reqId);
    savePending(ls, [...loadPending(ls).filter(x => x.reqId !== reqId), { quest, reqId, t: Date.now() }]);
    const pr = run(quest, reqId).finally(() => inflight.delete(reqId)); inflight.set(reqId, pr); return pr;
  }
  // payouts whose reply never came (refresh / tab closed / offline): retried with their own reqId (the server pays each one at most once)
  async function resume() { const out = []; for (const x of loadPending(ls)) { if (Date.now() - (x.t || 0) > 7 * 864e5 || inflight.has(x.reqId)) continue; out.push(await pay(x.quest, x.reqId)); } return out; }
  return { pay, resume, pending: () => loadPending(ls) };
}

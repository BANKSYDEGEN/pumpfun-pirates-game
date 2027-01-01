import {planRetailReceipt,sameRetailBaseline,validChestRef,chestSupplement,appendChestSupplement} from './retailReceipt.js';
import {BUILD_VERSION} from './buildVersion.js';
import { localProgressCopy, createAccountPageGuard, accountRecoveryCopy } from './localProgressExport.js';
import {itemInfo as receiptItemInfo,KEY_RE as receiptKeyRe} from './inventory/catalog.js';
import {COLLECTION_ROWS,collectionItem,collectionEligible,parseCollection,collectionFromCatalog,serverCollectionGear,adoptCollection,confirmedCollection,confirmedCollectionOwner,sanitizeCollectionGear,rememberSignedAura,clearAuraProof,auraProof,createOwnerAuraPreview} from './collectionAuthority.js';
// PUMPFUN PIRATES · PvP progress saving.
//   ALWAYS on this device (localStorage, automatic, no prompt; a new device starts at zero).
//   OPTIONAL "Connect wallet to save": READ-ONLY wallet sign-in (signMessage of a plain-text message, NEVER a
//   transaction / approval / funds). The `pvp` Edge Function verifies the ed25519 signature, then the save is kept in
//   the pvp_profiles table too, so the same wallet restores it on any device. Once linked, saves go to BOTH.
//   Linking: the wallet's save wins when it has progress; a brand-new wallet save is seeded from this device once.
// A save holds gold (whatever you're carrying), upgrade levels, skins (selected + unlocked by kills) and lifetime K/D.
// Storage is keyed by a PROFILE KEY ('device' / 'wallet:<pubkey>' today) so a later version can key upgrades by a
// ship NFT mint ('mint:<mint>'); the server table already has a nullable `mint` column for that.
import { PVP_FN_URL, SCOREFEED_URL, PIRATE_FN_URL, SUPABASE_ANON_KEY, PVP_SKIN_TIERS, PVP_UNLOCK_SKINS, UNLOCK_STAT, HOLDER_DAILY_GOLD } from './config.js';
import { UPGRADES } from './upgrades.js';
import { V6_LEGACY, v6Legacy as v6Legacy0, addLegacyOwned } from './v6Legacy.js';   // [V6 store] legacy pants + boots grant
import { CREW_BASE, crewWearAllowed, normalizeGearOwned } from './crewLoadout.js';
import { findProvider, sigBytes } from './pirateAccount.js';
import { netGate, gateCall, retryAfterOf } from './netGate.js'; // [cache-queue] join gate / backoff

const DEVICE_KEY = 'pfp_pvp_save_v1', SESSION_KEY = 'pfp_pvp_session_v1';
import {gunsmithIntent,gunsmithView,recoverGunsmithIntent} from './gunsmithContract.js';
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };

// [v85] OWNER-ONLY one-off (BANKSY, game owner): his two no-wallet devices (one merged BATTLE ROYALE account, BANKSYDEGEN)
// get every PvP skin. Matched on the SHA-256 device id of this device's private key, so no one else can claim it; not a feature.
const OWNER_DEVS = ['dev:e191a32e15abea4f14355121', 'dev:c53da939472a7ae23f6dd873', 'dev:15d779a5d1b426591c71332d', 'dev:38e7d25d0ca10edf0231cf6d']; // [owner-rights] + BANKSY, Banksy 2 (BANKSY 11/30)
let ownerAll = false;
export const ownerAllSkins = () => ownerAll;
export const ownerReady = (async () => { try { const k = ls.get('pfp_pvp_dk_v1'); if (!k || !crypto?.subtle) return false;
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pfp-dev:' + k)))].map(x => x.toString(16).padStart(2, '0')).join('');
  return (ownerAll = OWNER_DEVS.includes('dev:' + h.slice(0, 24)) || !!acct()?.owner); } catch { return false; } })(); // [v106] + the owner's account logged in on another device (the server decides; this only shows it)
// [v102] pirate gear slots (js/shopCatalog.js ids): the first id of each slot is the free default (shirtless start)
export const GEAR_SLOTS = { hat: ['none', 'bandana', 'tricorn', 'bicorne', 'crown', 'crown_imperial', 'helmet_hq', 'mask_luchador'], outfit: ['shirtless', 'tank', 'tshirt', 'coat', 'shirt', 'suit', 'singlet'], eyes: ['plain', 'eyepatch', 'sunglasses', 'laser'], parrot: ['none', 'parrot_green', 'parrot_red', 'parrot_gold', 'parrot_blue', 'parrot_cockatoo', 'parrot_black', 'parrot_diamond', 'pet_monkey', 'pet_cat', 'pet_cat_black', 'pet_chimp', 'pet_gorilla', 'pet_gorilla_white', 'pet_tiger'], hook: ['none', 'hook_iron', 'hook_gold'], leg: ['none', 'peg', 'peg_gold', 'peg_kraken', 'peg_ghost'], face: ['none', 'facepaint_retardio'], beard: ['none', 'beard_moustache', 'beard_forked', 'beard_black'], ears: ['none', 'earring_hoop', 'earring_double', 'earring_skull'], teeth: ['none', 'tooth_gold', 'grill_gold', 'grill_diamond'], boots: ['none', 'boots_buckle', 'boots_cavalier', 'boots_gold', 'boots_classic', 'sandals', 'shoes_buckle', 'boots_sea'], cape: ['none', 'cape_tattered', 'cape_captain', 'cape_royal'], flag: ['none', 'flag_cutlass', 'flag_red', 'flag_gold'], figure: ['none', 'fig_mermaid', 'fig_kraken', 'fig_lion'],  // [Raul shop items 2] (lib.ts mirror)
  pants: ['none', 'classic_pants', 'canvas_pants', 'sailor_trousers', 'leather_breeches'], // [V6 store] PANTS (APPEND-ONLY; server lib.ts GEAR_SLOTS)
  crewhat: ['bandana', 'tricorn', 'bicorne', 'crown', 'crown_imperial', 'helmet_hq'], crewoutfit: ['tank', 'tshirt', 'coat', 'shirt', 'suit', 'singlet', 'tanktop'], crewbeard: ['none', 'beard_moustache', 'beard_forked', 'beard_black'], crewface: ['none', 'facepaint_retardio'], crewcape: ['none', 'cape_tattered', 'cape_captain', 'cape_royal'], crewboots: ['none', 'boots_buckle', 'boots_cavalier', 'boots_gold', 'boots_classic', 'sandals', 'shoes_buckle', 'boots_sea'], crewpants: ['none', 'classic_pants', 'canvas_pants', 'sailor_trousers', 'leather_breeches'], creweyes: ['plain', 'eyepatch', 'sunglasses', 'laser'], sword: ['rusty', 'cutlass', 'rapier', 'bone', 'sabre_gilded', 'blade_gold'], musket: ['rusty', 'navy', 'blunder', 'dragoon', 'bone', 'blunder_gold'] }; // [Timothy] WEAPON STORE sword + musket (js// [Timothy] CREW SHOP: the crew's own loadout (js/crewLoadout.js CREW_SLOTS, first = the free crew uniform) // [Timothy] + crown, shirt, suit, 4 parrots, leg slot (server lib.ts GEAR_SLOTS must match)
GEAR_SLOTS.rod=['none','fishing_pole'];
for(const r of COLLECTION_ROWS){if(!GEAR_SLOTS[r.slot])GEAR_SLOTS[r.slot]=['none'];GEAR_SLOTS[r.slot].push(r.id);if(r.crewSlot){if(!GEAR_SLOTS[r.crewSlot])GEAR_SLOTS[r.crewSlot]=['none'];GEAR_SLOTS[r.crewSlot].push(r.id);}}
export function cleanGear(g) { const o = {}; for (const [sl, ids] of Object.entries(GEAR_SLOTS)) o[sl] = ids.includes(g?.[sl]) ? g[sl] : ids[0];
  const h = Math.floor(+g?.hatColor); o.hatColor = Number.isFinite(h) && h >= 0 && h <= 12 ? h : 0;
  const ch = Math.floor(+g?.crewhatColor); if (Number.isFinite(ch) && ch > 0 && ch <= 12) o.crewhatColor = ch; for (const k of ['crewcapeColor', 'crewpantsColor', 'crewbootsColor']) { const cc = Math.floor(+g?.[k]); if (Number.isFinite(cc) && cc > 0 && cc <= 7) o[k] = cc; }   /* [v6-store-clothes] crew cape colour */ if (g?.v6legacy === 1 || g?.v6legacy === 2) o.v6legacy = g.v6legacy; return o; }   // [V6 store] 1 = checked, 2 = legacy pants + boots granted // [Raul gear colours] the crew's free hat colour (additive: only when picked) // [v105] free hat colour (HAT_SWATCHES index)
// shop state from the server: { rev, skins: [...], gear: [...] } (null until it answers); the ONE copy of shop_rev on this device
const shop = { rev: null, skins: null, gear: null };
let seenPrestige = 0; // [prestige] the highest prestige level the server has told this page (see notePrestige)
export const blankProfile = () => ({ v: 1, gold: 0, levels: Object.fromEntries(UPGRADES.map(u => [u.id, 0])), skins: { owned: [], equipped: 'classic' }, gear: cleanGear(null), gearOwned: [], rev: 0, prestige: 0, stats: { kills: 0, deaths: 0, botKills: 0, harborKills: 0, bossKills: 0 } }); // [v98] + harbor AI / boss kills (unlock tracks)
export function cleanProfile(p) {
  const b = blankProfile(); if (!p || typeof p !== 'object') return b;
  const n = (x, hi) => Math.max(0, Math.min(hi, Math.floor(Number(x) || 0)));
  b.gold = n(p.gold, 1e7);
  for (const u of UPGRADES) b.levels[u.id] = n(p.levels?.[u.id], u.tiers.length);
  const st = p.stats || {}; b.stats = { kills: n(st.kills, 1e7), deaths: n(st.deaths, 1e7), botKills: n(st.botKills, 1e7), harborKills: n(st.harborKills, 1e7), bossKills: n(st.bossKills, 1e7), batteryHits: n(st.batteryHits, 1e7) }; // [cliff gold]
  // [v102] THE ISLAND SHOP: skins are BOUGHT with gold. The owned list is the server's (pvp_owned, cached here by dev_sync / load):
  // shop.skins once the server answered, else whatever this save already had (an older save's kill-tier list = what it could use)
  const known = new Set([...PVP_SKIN_TIERS.map(t => t.id), ...PVP_UNLOCK_SKINS.map(u => u.id)]);
  b.skins.owned = ownerAll ? [...known].filter(id => id !== 'classic') : (shop.skins || (Array.isArray(p.skins?.owned) ? p.skins.owned : [])).filter(id => known.has(id) && id !== 'classic');
  const eq = p.skins?.equipped; b.skins.equipped = eq === 'classic' || b.skins.owned.includes(eq) ? eq : 'classic';
  b.gear = cleanGear(p.gear); b.gearOwned = ownerAll ? ['*'] : normalizeGearOwned(shop.gear || (Array.isArray(p.gearOwned) ? p.gearOwned : []));
  addLegacyOwned(b.gear, b.gearOwned);   // [V6 store] (also granted by the server)
  for (const [sl, ids] of Object.entries(GEAR_SLOTS)) if (b.gear[sl] !== ids[0] && !collectionItem(b.gear[sl]) && !ownerAll && !b.gearOwned.includes(`${sl}:${b.gear[sl]}`) && !crewWearAllowed(b.gearOwned, sl, b.gear[sl])) b.gear[sl] = ids[0]; // CREW ROOM: owning pants:id (or outfit:tank for tanktop) keeps the crew slot
  b.prestige = Math.max(n(p.prestige, 100), seenPrestige); // [prestige] never below what the server last said (a stale copy can't lower it)
  b.rev = Number.isFinite(p.rev) ? Math.max(0, p.rev | 0) : (shop.rev ?? 0); // the rev travels WITH the gold it was taken at (bumped only by a buy)
  return b;
}
// HOLDER PERK: server-checked (the client can't fake the balance or claim twice). Fails closed: any error = no perk.
// [v85] OWNER-ONLY (BANKSYDEGEN's two devices, no wallet): the holder perk (2× earned gold, daily gold) without a wallet. Gold is
// kept on the device when no wallet is signed, so the daily claim is tracked on the device too (once per Indianapolis day).
const OWNER_DAY_KEY = 'pfp_owner_daily_v1', indyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Indiana/Indianapolis' }).format(new Date());
export async function holderStatus({rescan=false}={}) { const s = session(); await ownerReady;
  if (!s && ownerAll) return { holder: true, claimed: ls.get(OWNER_DAY_KEY) === indyDay(), daily: HOLDER_DAILY_GOLD, owner: true };
  if(!s)return {holder:false};
  try{
    const r=await api('holder', { token: s.token, ...(rescan?{rescan:true}:{}) });
    if(session()?.token===s.token)rememberSignedAura(s.wallet,r);
    return r;
  }catch(e){
    if(rescan)throw e;
    if(session()?.token===s.token)rememberSignedAura(s.wallet,{nftChecked:false});
    return {holder:false};
  }
}
export async function holderClaim() { const s = session();
  if (!s && ownerAll) { const d = indyDay(); if (ls.get(OWNER_DAY_KEY) === d) { const e = new Error('already claimed today'); e.status = 409; throw e; }
    ls.set(OWNER_DAY_KEY, d); return { ok: true, gold: HOLDER_DAILY_GOLD, day: d, owner: true }; } if (!s) throw new Error('connect a wallet first'); return api('holder_claim', { token: s.token }); }
// optional airdrop wallet (PvP entry pop-up): sent once per change, private server-side (never broadcast)
// [security H4] the first wallet is saved as typed; CHANGING it needs a free signature from the NEW wallet (server answers 428):
// confirmAirdrop() asks the wallet app to sign a Sign-In-With-Solana message (signMessage only, never a transaction).
export async function saveAirdrop(wallet, name) {
  const key = 'pfp_pvp_airdrop_sent', tag = `${wallet}|${name}`; if (ls.get(key) === tag) return { ok: true, cached: true };
  const s = session(), id = s ? { token: s.token } : { dk: deviceKey() };
  try { const r = await api('airdrop', { ...id, wallet, name }); ls.set(key, tag); return r; }
  catch (e) { if (e.status === 428) return { ok: false, need: 'signature' }; throw e; }
}
export async function confirmAirdrop(wallet, name) {
  const found = findProvider(); if (!found) return { ok: false, error: 'no wallet app' };
  const { p } = found; const r = await p.connect(); const pk = (r?.publicKey || p.publicKey)?.toString?.();
  if (pk !== wallet) return { ok: false, error: 'switch your wallet app to the new address first' };
  const s = session(), id = s ? { token: s.token } : { dk: deviceKey() };
  const n = await api('airdrop_nonce', { ...id, wallet });
  const sig = sigBytes(await p.signMessage(new TextEncoder().encode(n.message), 'utf8'));
  const j = await api('airdrop', { ...id, wallet, name, nonce: n.nonce, signature: b64(sig) });
  ls.set('pfp_pvp_airdrop_sent', `${wallet}|${name}`); return j;
}
export const kd = (k, d) => d ? (k / d).toFixed(2) : String(k);

function session() { try { const s = JSON.parse(ls.get(SESSION_KEY) || 'null'); return s && s.token && Date.parse(s.expires_at) > Date.now() ? s : null; } catch { return null; } }
export const walletSession = () => session();
export function signOut() { clearCollectionAccount(); const s = session(); ls.set(SESSION_KEY, null); claimAuth = null; signalProgressIdentityChange(); if (s) api('logout', { token: s.token }).catch(() => {}); }

// [cache-queue] JOIN GATE (js/netGate.js): a 429 / 5xx / no answer backs the pvp function off (6 s -> 60 s, jittered). Background
// POLLS asked during that wait fail at once without a request (their callers already treat a failed poll as "try later");
// saves, buys and every other action still go out, and any good answer clears the wait.
export const POLL_ACTIONS = new Set(['squad_invites', 'fr_list', 'admin_register_net', 'admin_my_state', 'pilly_walk', 'pet_walk', 'parrot_walk', 'top', 'me', 'isl_board', 'isl_state', 'pulse', 'join_gate', 'player_progress']);
// These successful replies can adopt the authenticated utility catalog.
const COLLECTION_RECEIPTS=new Set(['dev_sync','acct_sync','shop_state','shop_equip','shop_buy','load','save']);
async function api(action, body = {}, opts = {}) {
  if(['dev_sync','save','group_sync','acct_sync'].includes(action)&&body?.profile&&retailPending())throw Object.assign(Error('Recover pending shop receipt first.'),{status:409});
  const collectionRequest=COLLECTION_RECEIPTS.has(action)?equipIdentity():null;
  const r = await gateCall(netGate, 'api', POLL_ACTIONS.has(action)&&!opts.skipPoll, () => fetch(PVP_FN_URL, { method: 'POST', keepalive: !!opts.keepalive, headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY }, signal:opts.signal, body: JSON.stringify({ action, ...body }) }), { keepalive: !!opts.keepalive, signal:opts.signal });
  let j = null; try { j = await r.json(); } catch {}
  if(opts.signal?.aborted)throw new DOMException('Request stopped','AbortError');
  if (opts.beforeApply) await opts.beforeApply();
  if(opts.signal?.aborted)throw new DOMException('Request stopped','AbortError');
  if (collectionRequest!==null&&collectionRequest!==equipIdentity())
    throw Object.assign(new Error('identity_changed'),{status:409,staleCollection:true});
  if (opts.receiptCurrent&&!opts.receiptCurrent())throw new Error('identity_changed');
  // Account Prestige is a separate cycle. It must never trigger a legacy ship-upgrade reset.
  if (r.ok && j && Number.isFinite(j.prestige) && !['prestige', 'campaign_prestige', 'player_progress', 'player_prestige','gunsmith_state_v2','gunsmith_order_v2','gunsmith_receipt_v2'].includes(action)) notePrestige(j.prestige);
  if (!r.ok) { const e = new Error(j?.error || `pvp ${action} ${r.status}`); e.status = r.status; e.retryAfter=retryAfterOf(r); e.body = j; throw e; }
  return j;
}
// [join-queue] title-screen world cap (extends the v577 SEAS ARE CROWDED card). op: poll | beat | leave.
export async function joinGate(op = 'poll', signal) {
  if (!PVP_FN_URL) return { ok: true, state: 'enter', offline: true };
  await ownerReady;
  const s = session(),same=captureInventoryOwner();
  if(signal?.aborted)throw new DOMException('Join stopped','AbortError');
  const r=await api('join_gate', { ...(s ? { token: s.token } : { dk: deviceKey() }), op: String(op || 'poll') }, {signal,skipPoll:op==='leave'});
  return r?.banned===true&&!same()?{ok:false,state:'error'}:r;
}
// ---------- [prestige] PRESTIGE (BANKSY: "Add ability to prestige when max out ship") ----------
// The level lives on the server (pvp_prestige, migration 031). A HIGHER level than this device knew (prestiged on another device /
// account / the wallet) = this device's upgrades were reset there: they go back to base here too, once ('pfp-prestige' tells pvp.js).
export const prestigeLevel = () => seenPrestige;
// The story controller lazily loads after landing. Persist the confirmed reset
// here too so a captain who Prestiges at sea doesn't keep an old mission save.
export function resetVoyageForPrestige(level, { accepted = false, storage = ls } = {}) {
  const read = key => { try { return JSON.parse(storage.get(key) || 'null'); } catch { return null; } };
  const voyageKey = 'pfp_story_voyage_v1', voyage = read(voyageKey);
  const state = voyage?.v === 1 && voyage.ch?.voyage === 1 ? voyage : read('pfp_story_v1');
  if (state?.v !== 1 || !Number.isSafeInteger(level) || level < 1) return false;
  const prior = state.ch?.prestige;
  if ((!accepted && !Number.isSafeInteger(prior)) || (Number.isSafeInteger(prior) && prior >= level)) return false;
  storage.set(voyageKey, JSON.stringify({
    ...state, retries: 0, kos: 0, fight: false,
    ch: { voyage: 1, done: [], cur: null, s: 0, flags: {}, got: [], prestige: level },
    lq: { cur: null, i: 0, day: state.lq?.day || '', paid: 0, n: 0 },
  }));
  return true;
}

function notePrestige(level) { const lv = Math.max(0, Math.min(100, level | 0)); if (lv <= seenPrestige) return;
  const d = readDevice(), reset = lv > (d.prestige | 0); seenPrestige = lv;
  if (reset) { writeDevice(cleanProfile({ ...d, prestige: lv, levels: Object.fromEntries(UPGRADES.map(u => [u.id, 0])) })); resetVoyageForPrestige(lv); }
  try { dispatchEvent(new CustomEvent('pfp-prestige', { detail: { level: lv, reset } })); } catch {} }
// Only the new Level 50 action can reset a ship. An old tab's destructive
// route is closed, and no local balance is set from a reset response.
export async function prestigeNow(profile, expectedRevision) {
  if (!PVP_FN_URL) return { ok: false, error: 'offline' };
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) return { ok: false, error: 'stale_revision' };
  await ownerReady;
  const id = progressIdentity(), p = cleanProfile(profile), accountToken = acct()?.token;
  const same = () => {
    const current = progressIdentity();
    return !acctFrozen && !!id && current?.token === id.token && current?.dk === id.dk && acct()?.token === accountToken;
  };
  if (!same()) return { ok: false, error: 'no identity' };
  try {
    const flushed = await saveProfile(p, { now: true });
    if (flushed?.ok === false || flushed?.frozen || flushed?.held || !same()) return { ok: false, error: 'save_not_ready' };
    const j = await api('campaign_prestige', { ...id, confirm: true, expectedRevision });
    if (!same()) return { ok: false, error: 'identity_changed' };
    if (j?.ok !== true || !Number.isSafeInteger(j.shipPrestige) || !Number.isSafeInteger(j.prestige)) return { ok: false, error: 'prestige_not_ready' };
    const lv = j.shipPrestige;
    seenPrestige = Math.max(seenPrestige, lv);
    writeDevice(cleanProfile({ ...readDevice(), prestige: lv, levels: Object.fromEntries(UPGRADES.map(u => [u.id, 0])) }));
    resetVoyageForPrestige(lv, { accepted: true });
    try { dispatchEvent(new CustomEvent('pfp-prestige-accepted', { detail: { level: lv } })); } catch {}
    signalProgressRefresh();
    return j;
  } catch (e) {
    if (e.message === 'stale_revision' || e.message === 'not_max_level') signalProgressRefresh();
    return { ok: false, status: e.status, error: e.message || 'offline' };
  }
}
const b64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };

// Connect + sign the plain-text message the server issued. Returns { wallet, profile }.
export async function walletSignIn(msg = () => {}) {
  const found = findProvider();
  if (!found) throw new Error('No Solana wallet found. Install Phantom, Solflare or Backpack (or open the game in your wallet app).');
  const { p, name } = found;
  const r = await p.connect();
  const wallet = (r?.publicKey || p.publicKey)?.toString?.();
  if (!wallet || wallet === '[object Object]') throw new Error('wallet gave no public key');
  msg(`Sign the message in ${name}. Free and read-only: not a transaction.`);
  const n = await api('nonce', { wallet });
  const sig = sigBytes(await p.signMessage(new TextEncoder().encode(n.message), 'utf8'));   // signMessage ONLY
  const v = await api('verify', { wallet, nonce: n.nonce, signature: b64(sig), dk: deviceKey() }); // [v72] dk: this device's BR kills follow the wallet
  ls.set(SESSION_KEY, JSON.stringify({ token: v.token, wallet, expires_at: v.expires_at })); claimAuth = null; takeShop(v); signalProgressIdentityChange(); // kills now count for the wallet
  return { wallet, profile: cleanProfile(v.profile), link: v.link || null };
}

export const isBlank = (p) => !p.gold && !p.stats.kills && !p.stats.deaths && !p.stats.botKills && !Object.values(p.levels).some(Boolean);
// ---------- [v102] THE ISLAND SHOP: server copy of this device's save + purchases ----------
// dev_sync sends the device save (~every 15 s while saving, right away before a purchase); the server keeps its own copy (same pace
// caps as wallet saves) and answers with what this pirate OWNS + the shop revision. Gold the shop spends is the SERVER's copy.
const DEV_SYNC_MS = 15000; let devPending = null, devPendingIdleScope=null, devTimer = 0, devChain = Promise.resolve(null);
let serverCatalog=null, serverGear=null, serverOwner=false, serverCollectionScope=null;
function clearCollectionAccount(){serverCollectionScope=serverCatalog=serverGear=null;serverOwner=false;adoptCollection(null);}
function takeShop(j,ownerGear=null) { if (!j) return;
  const scope=equipIdentity();
  if(serverCollectionScope!==scope){clearCollectionAccount();serverCollectionScope=scope;}
  const sk = j.owned?.skins || j.profile?.skins?.owned, gr = j.owned?.gear || j.profile?.gearOwned;
  if (Array.isArray(sk)) shop.skins = sk.filter(x => x !== 'classic'); if (Array.isArray(gr)) shop.gear = normalizeGearOwned(gr);
  if ('catalog' in j){serverCatalog=j.catalog;serverOwner=j.owner===true;}
  const echo=serverCollectionGear(j);
  if(echo)serverGear=cleanGear(echo);
  // Authenticated owner cosmetics use the existing group-local save; owner entitlement comes from shop_state.
  else if(serverOwner&&ownerGear)serverGear=cleanGear(ownerGear);
  if(Array.isArray(gr)){
    const expires=Date.parse((session()||acct())?.expires_at);
    adoptCollection(collectionFromCatalog(serverCatalog,serverGear,shop.gear,serverOwner),shop.gear,serverOwner,
      ()=>scope===serverCollectionScope&&(!Number.isFinite(expires)||Date.now()<expires));
  }
  if (j.stats) shopStats = j.stats; if (Number.isFinite(j.gold)) shopGold = j.gold | 0; shopOwner = !!j.owner;
  try { dispatchEvent(new CustomEvent('pfp-shop-sync', { detail: { owned: { skins: ['classic', ...(shop.skins || [])], gear: shop.gear || [] }, rev: shop.rev, gold: shopGold, stats: shopStats, owner: shopOwner, collection:confirmedCollection(),collectionOwner:confirmedCollectionOwner(), crewOutfitTone:serverCatalog?.crewOutfitTone===true,goals: j.goals || null, modes: j.modes || null, boosts: j.boosts || null } })); } catch {} } // [Emerly] + the server's boosts (supabase lib.ts boostsFor) // [v105] + Timothy's goals.ts progress
let shopStats = null, shopGold = null, shopOwner = false;
// Free-tier idle savings: only autosave ticks may skip. The server must have
// explicitly acknowledged every persisted field of this exact snapshot, and
// the full local copy and authentication scope must still be identical.
// Keep the original retry cadence for deferred/clamped/failed/unknown
// replies, owners, groups and password accounts. No ack survives reload.
const IDLE_SAVE_REFRESH_MS = 30000;
let idleSaveAck = null, idleSaveAttempt = 0;
function idleSaveCanonical(v) {
  if (Array.isArray(v)) return v.map(idleSaveCanonical);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k=>[k,idleSaveCanonical(v[k])]));
  return v;
}
const idleSaveKey = p => JSON.stringify(idleSaveCanonical(p));
function idleSaveScope() {
  if (!PVP_FN_URL || ownerAll || group || acctFrozen || acct() || ls.get(ACCT_KEY)) return null;
  const s=session(), dk=ls.get(DK_KEY);
  if (!s && ls.get(SESSION_KEY)) return null; // expired/changed wallet session: ordinary auth path
  if (s) return { lane:'wallet',key:JSON.stringify(['wallet',s.token,s.wallet,s.expires_at,dk]) };
  return typeof dk==='string' && /^[A-Za-z0-9_-]{24,64}$/.test(dk) ? {lane:'device',key:JSON.stringify(['device',dk])} : null;
}
function storedIdleProfileKey() {
  try {
    const p=JSON.parse(ls.get(DEVICE_KEY)||'null')?.profiles?.device;
    if (!p || typeof p!=='object') return null;
    const {updated,...rest}=p; return idleSaveKey(rest);
  } catch { return null; }
}
function beginIdleSave(body, lane, expectedScope) {
  const scope=idleSaveScope(); idleSaveAck=null;
  return {attempt:++idleSaveAttempt,scope:scope?.lane===lane&&scope.key===expectedScope?scope:null,key:idleSaveKey(body)};
}
function acknowledgeIdleSave(ticket, body, reply) {
  const s=idleSaveScope();
  // Deployed v137 wallet save already echoes the full persisted profile.
  // There is no equivalent device echo: never derive a device ack from
  // shop stats/behind or infer unknown levels.
  const w=reply?.profile;
  const legacyWallet=ticket.scope?.lane==='wallet' && reply && !('syncAck' in reply) && reply.owner!==true &&
    !reply.seeded && reply.merged===undefined && w && typeof w==='object';
  const a=legacyWallet ? {version:1,owner:false,gold:w.gold,levels:w.levels,stats:w.stats,skin:w.skins?.equipped,gear:w.gear,rev:reply.rev,prestige:reply.prestige} : reply?.syncAck;
  if (!ticket.scope || !s || s.key!==ticket.scope.key || ticket.attempt!==idleSaveAttempt ||
      !a || a.version!==1 || a.owner!==false || reply?.owner===true || reply?.seeded || reply?.nosave ||
      (ticket.scope.lane==='device' && (reply?.ok!==true || reply?.behind!==0)) ||
      !Number.isSafeInteger(a.gold) || !Number.isSafeInteger(a.rev) || !Number.isSafeInteger(a.prestige)) return;
  const persisted={gold:body.gold,levels:body.levels,stats:body.stats,skin:body.skins.equipped,gear:body.gear,rev:body.rev,prestige:body.prestige};
  const confirmed={gold:a.gold,levels:a.levels,stats:a.stats,skin:a.skin,gear:a.gear,rev:a.rev,prestige:a.prestige};
  if (idleSaveKey(persisted)!==idleSaveKey(confirmed) || storedIdleProfileKey()!==ticket.key) return;
  idleSaveAck={scope:s.key,key:ticket.key,at:Date.now()};
}
function canSkipIdleSave(p,now,keepalive,background) {
  if (!background || now || keepalive || !idleSaveAck || devPending || devTimer || pending || timer) return false;
  const scope=idleSaveScope(), key=idleSaveKey(p), elapsed=Date.now()-idleSaveAck.at;
  // Queue at the original 15s/3s transport delay. An unchanged periodic
  // refresh becomes due at 30s, never at an unbounded interval.
  const delay=scope?.lane==='device'?DEV_SYNC_MS:3000;
  return !!scope && scope.key===idleSaveAck.scope && key===idleSaveAck.key &&
    storedIdleProfileKey()===key && elapsed>=0 && elapsed<IDLE_SAVE_REFRESH_MS-delay;
}

async function syncDeviceBody(body, keepalive, beforeApply, expectedScope=null) {
  const ticket=beginIdleSave(body,'device',expectedScope);
  try {
    const j = await api('dev_sync', { dk: deviceKey(), profile: body, rev: body.rev ?? 0, ...(ticket.scope?{syncAck:1}:{}) }, { keepalive, beforeApply });
    takeShop(j);
    adoptServerCredit(j, body);
    acknowledgeIdleSave(ticket,body,j);
    return { ok: true, device: true, shop: j };
  } catch (e) { return { ok: true, device: true, error: e.message }; }
}
function devFlush(keepalive = false) {
  clearTimeout(devTimer); devTimer = 0;
  return (devChain = devChain.then(() => {
    if(!accountWriteGuard.samePage()||(!session()&&!acct()&&ls.get(ACCT_KEY)))return accountStale(preserveAccountRecovery(devPending));
    const body = devPending, expectedScope=devPendingIdleScope;
    devPending = null; devPendingIdleScope=null;
    if (!body || !PVP_FN_URL || session() || group || acct()) return { ok: true, device: true };
    return syncDeviceBody(body, keepalive, undefined, expectedScope);
  }));
}
async function deviceShopResult(pending, ms) {
  let timer;
  try {
    const out = ms ? await Promise.race([pending, new Promise(res => { timer = setTimeout(() => res(null), ms); })]) : await pending;
    return out?.shop || null;
  } finally { if (timer) clearTimeout(timer); }
}
function devSyncNow(p, ms = 0) {
  if(!accountWriteGuard.samePage()||(!session()&&!acct()&&ls.get(ACCT_KEY))){preserveAccountRecovery(p);return Promise.resolve(null);}
  devPending = p || readDevice(); devPendingIdleScope=idleSaveScope()?.key??null;
  return deviceShopResult(devFlush(), ms);
}
export const shopCache = () => ({ crewOutfitTone:serverCatalog?.crewOutfitTone===true,owned: { skins: ['classic', ...(shop.skins || [])], gear: shop.gear || [] }, rev: shop.rev, gold: shopGold, stats: shopStats, owner: shopOwner || ownerAll, collection:confirmedCollection(),collectionOwner:confirmedCollectionOwner() });
// fresh shop state from the server (device: syncs this save first so the gold is current). null = offline.
function requireEntryCurrent(entry){
  if(entry?.signal?.aborted||entry?.current?.()===false)throw new DOMException('Arrival cancelled','AbortError');
}
function entryRequest(entry){
  return entry?{signal:entry.signal,beforeApply:()=>requireEntryCurrent(entry)}:{};
}
export async function shopState(profile,entry) {
  await ownerReady; const s = session();
  try { if (!s && !group && !ownerAll && acct()) { const r = await acctSyncNow(profile,entry?4000:0); requireEntryCurrent(entry); if (r?.catalog) return shopCache(); } // [v106] logged in: the account's save
    else if (!s && !group && !ownerAll) { const r = await devSyncNow(profile,entry?4000:0); requireEntryCurrent(entry); if (r?.catalog) return shopCache(); }
    const j = await api('shop_state', { ...(s ? { token: s.token } : { dk: deviceKey() }), ...(ownerAll&&profile?{profile}:{}) },entryRequest(entry)); requireEntryCurrent(entry); if(!j?.catalog)clearCollectionAccount();takeShop(j,profile?.gear); return shopCache(); }
  catch (e) { requireEntryCurrent(entry); console.warn('[shop] state', e.message); return null; }
}
// An already-open pocket view can cross identity in another tab. Fetch only
// the current shop receipt; never send the old in-memory profile as a save.
let utilityRead=null;
export function refreshCollectionState(){
  const auth=progressIdentity();
  if(!auth||!PVP_FN_URL)return Promise.resolve(null);
  const scope=equipIdentity();
  if(utilityRead?.scope===scope)return utilityRead.job;
  const job=api('shop_state',auth).then(j=>{
    if(scope!==equipIdentity())return null;
    if(!j?.catalog)clearCollectionAccount();takeShop(j);return shopCache();
  }).catch(()=>null).finally(()=>{if(utilityRead?.job===job)utilityRead=null;});
  utilityRead={scope,job};return job;
}
const reqId = () => { const a = new Uint8Array(18); crypto.getRandomValues(a); return b64(a).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
// v112 provides a real authenticated shop_equip action. Flush queued saves
// before the write, then adopt only the server's owned/equipped echo.
let equipChain=Promise.resolve();
const equipIdentity=()=>[session()?.token||'',acct()?.token||'',ls.get(DK_KEY)||''].join('|');
export async function crewUniformTone(index,scope) {
  if(acctFrozen||(index!==undefined&&(!Number.isInteger(index)||index<0||index>12||typeof scope!=='string')))return null;
  const s=session(),a=acct();if(!s)deviceKey();
  const id=equipIdentity(),ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),index===undefined?1800:4500);
  try {
    const r=await api('crew_outfit_tone',{...(s?{token:s.token}:{dk:deviceKey(),...(a?{acct:a.token}:{})}),...(index===undefined?{}:{index,scope})},{signal:ctrl.signal});
    if(acctFrozen||id!==equipIdentity()||r?.ok!==true)return null;
    if(r.enabled===false)return {enabled:false,index:0};
    if(r.enabled!==true||r.protocol!=='crew_outfit_tone_v1'||typeof r.scope!=='string'||!Number.isInteger(r.index)||r.index<0||r.index>12||(index!==undefined&&(index!==r.index||r.scope!==scope)))return null;
    return {enabled:true,index:r.index,scope:r.scope};
  }catch{return null;}finally{clearTimeout(timer);}
}
// Return a live boolean check, never expose credentials in the caller or receipt.
// Keep the same device identity if an inventory action is its first caller.
export function captureInventoryOwner(){
 if(PVP_FN_URL&&!acctFrozen&&!session())deviceKey();
 const identity=equipIdentity();
 return ()=>!acctFrozen&&equipIdentity()===identity;
}
// Local preference scope: stable across token renewal, isolated by wallet or
// hashed device/account. Never put a session token or device secret in this key.
export async function adminPreferenceScope(){
 const same=captureInventoryOwner(), signed=session(), a=acct(), dk=ls.get(DK_KEY);
 const seed=signed?.wallet?'wallet:'+signed.wallet:dk?'device:'+dk+'|'+String(a?.name||'').toLowerCase():null;
 if(!seed||!same())return null;
 try {
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pfp-admin-pref-v1:'+seed)));
  return same()?[...bytes].map(x=>x.toString(16).padStart(2,'0')).join(''):null;
 }catch{return null;}
}
export function collectionEquip(key,profile){
 const requestedIdentity=equipIdentity();
 const run=async()=>{
  if(equipIdentity()!==requestedIdentity)return {ok:false,error:'Account changed'};
  const [slot,id,...extra]=String(key).split(':');
  const before={source:'live',...shopCache()};
  if(extra.length||!profile||!collectionEligible(before,slot,id)||!GEAR_SLOTS[slot]?.includes(id))return {ok:false,error:'Collection item unavailable'};
  const auth=session(),a=acct(),owner=before.collectionOwner===true;
  // An auto-scuba equip and a manual pole equip can be queued simultaneously.
  // Carry forward the last confirmed utility selection into the later save,
  // without overriding any other part of the player's live snapshot.
  profile={...profile,gear:{...profile.gear,...Object.fromEntries(['scuba','rod'].filter(k=>before.collection?.equipped?.[k]!=null).map(k=>[k,before.collection.equipped[k]]))}};
  try{
   // Old pending snapshots must not overwrite the newly selected utility slot.
   if(!owner){
    if(auth){if(inflight)await inflight; if(pending)await saveProfile(profile,{now:true});}
    else if(a)await acctSyncNow(profile);
    else await devSyncNow(profile);
   }
   if(equipIdentity()!==requestedIdentity)return {ok:false,error:'Account changed'};
   if(!collectionEligible({source:'live',...shopCache()},slot,id))return {ok:false,error:'Collection item unavailable'};
   const reply=await api('shop_equip',{...(auth?{token:auth.token}:{dk:deviceKey()}),slot,id,...(owner?{profile}: {})});
   if(equipIdentity()!==requestedIdentity)return {ok:false,error:'Account changed'};
   const echo=serverCollectionGear(reply);
   if(reply?.ok!==true||!echo||echo[slot]!==id||!reply.catalog||!Array.isArray(reply.owned?.gear))return {ok:false,error:'The server did not confirm this equip'};
   const receipt=collectionFromCatalog(reply.catalog,cleanGear(echo),reply.owned.gear,reply.owner===true);
   if(receipt?.equipped?.[slot]!==id)return {ok:false,error:'No confirmed equip receipt'};
   // The authenticated receipt also preserves any other server-fitted slots.
   takeShop(reply);
   const next={...readDevice(),gear:cleanGear(echo)};
   writeDevice(next);
   // Retarget pending snapshots without altering balances or other gear.
   for(const q of [pending,devPending,acctPending,gPending])if(q?.gear)q.gear={...q.gear,[slot]:id};
   if(owner)await saveProfile({...profile,gear:cleanGear(echo)},{now:true});
   return {ok:true,collection:confirmedCollection()};
  }catch(e){return {ok:false,error:e.message||'Collection equip unavailable'};}
 };
 const result=equipChain.then(run,run);equipChain=result.then(()=>null,()=>null);return result;
}
// buy one catalog item ('skin:blood'). The SERVER checks the price, the goal, the gold and ownership. Returns { ok, price, gold, rev } or { ok:false, error }.
// [v122] TREASURE MAPS (migration 026, server-side drops): maps_state scans for new maps (boss kills from the stored save, confirmed BR
// kills) + lists your undug ones; map_dig claims one at its spot. Like a shop buy the server credits the server copy, the CALLER adds the
// same gold to its save in the same tick (pvp.js), and a logged-in device sends mirror: true so the account save counts it once.
// Pending item receipts are isolated by the precise session/device scope,
// with one key per chart (two tabs cannot overwrite one another). Only the
// SHA-256 scope is persisted, never tokens, gold, inventory, or an award.
const mapReceiptInFlight=new Map(),mapReceiptReads=new Set(),mapReceiptBackoff=new Map();
function delayMapReceipt(key){
 // Only failed background reads are delayed. New/foreground receipts remain
 // immediate. The clock is per exact hashed scope+UUID, bounded in memory.
 const n=Math.min(4,(mapReceiptBackoff.get(key)?.n||0)+1);
 mapReceiptBackoff.delete(key);
 mapReceiptBackoff.set(key,{n,until:Date.now()+Math.min(600000,120000*2**(n-1))});
 if(mapReceiptBackoff.size>128)mapReceiptBackoff.delete(mapReceiptBackoff.keys().next().value);
}
const MAP_RECEIPT_JOURNAL='pfp_map_receipt_v1:',MAP_RECEIPT_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const mapReceiptPending=(x)=>x?.phase==='sent'&&typeof x.map==='string'&&MAP_RECEIPT_UUID.test(x.map)&&typeof x.spot==='string'&&/^(dig[1-9][0-9]?|cave)$/.test(x.spot);
async function mapReceiptScope(same){
 try{
  const identity=equipIdentity();if(!same()||!identity.replace(/\|/g,''))return null;
  const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(MAP_RECEIPT_JOURNAL+identity));
  if(!same())return null;
  return MAP_RECEIPT_JOURNAL+[...new Uint8Array(buf)].map(x=>x.toString(16).padStart(2,'0')).join('')+':';
 }catch{return null;}
}
function rememberMapReceipt(scope,map,spot){
 const entry={map,spot,phase:'sent'};
 if(!scope||!mapReceiptPending(entry))return;
 try{const key=scope+map,raw=JSON.stringify(entry),prior=localStorage.getItem(key);if(prior!=null&&prior!==raw)return false;localStorage.setItem(key,raw);return localStorage.getItem(key)===raw;}catch{return false;}
}
function clearMapReceipt(scope,map,spot){
 if(!scope)return;
 try{const key=scope+map,entry=JSON.parse(localStorage.getItem(key)||'null');if(mapReceiptPending(entry)&&entry.map===map&&entry.spot===spot){localStorage.removeItem(key);mapReceiptBackoff.delete(key);}}catch{}
}
function pendingMapReceipts(scope,undug){
 if(!scope||!undug)return [];
 try{
  const rows=[];
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);if(typeof key!=='string'||!key.startsWith(scope))continue;
   let x;try{x=JSON.parse(localStorage.getItem(key)||'null')}catch{continue;}
   if(!mapReceiptPending(x)||key!==scope+x.map)continue;
   // An authoritative undug chart cannot have a committed receipt yet.
   // Retain the journal without a lookup; a later absent chart starts fresh.
   if(undug.has(x.map)){mapReceiptBackoff.delete(key);continue;}
   if(!mapReceiptInFlight.has(key)&&!mapReceiptReads.has(key)&&(mapReceiptBackoff.get(key)?.until||0)<=Date.now())rows.push(x);
  }
  return rows.slice(0,8);
 }catch{return [];}
}
async function readMapReceipt(auth,map,spot,same){
 try{
  const r=await api('map_receipt_v1',{...auth,map,spot},{receiptCurrent:same,signal:AbortSignal.timeout(4000)});
  return same()&&validMapDigRecovery(r,map,spot)?r:null;
 }catch{return null;}
}
async function recoverPendingMaps(scope,auth,same,maps){
 // Never repeat map_dig. An absent UUID is only a candidate, not proof:
 // the list can be truncated or a chart transferred. Verify exact receipt.
 if(!Array.isArray(maps)||maps.some(m=>typeof m?.id!=='string'||!MAP_RECEIPT_UUID.test(m.id)))return [];
 const rows=pendingMapReceipts(scope,new Set(maps.map(m=>m.id)));
 const receipts=await Promise.all(rows.map(async x=>{
  const key=scope+x.map;if(!same()||mapReceiptInFlight.has(key)||mapReceiptReads.has(key))return null;
  mapReceiptReads.add(key);
  try{
   const r=await readMapReceipt(auth,x.map,x.spot,same);
   if(!same()||mapReceiptInFlight.has(key))return null;
   if(!r){delayMapReceipt(key);return null;}
   mapReceiptBackoff.delete(key);clearMapReceipt(scope,x.map,x.spot);
   return r;
  }finally{mapReceiptReads.delete(key);}
 }));
 return same()?receipts.filter(Boolean):[];
}
export async function mapsState(profile) {
  if (!PVP_FN_URL) return null;
  const same=captureInventoryOwner();await ownerReady;if(!same())return null;
  const s=session(),auth=s?{token:s.token}:{dk:deviceKey()};
  try{
    const j=await api('maps_state',{...auth,mapPoolRevision:2,...(!s&&ownerAll&&profile?{profile:cleanProfile(profile)}:{})},{receiptCurrent:same});
    if(!same())return null;if(!j?.ok)return j;
    const scope=await mapReceiptScope(same);if(!same())return null;
    const recovered=await recoverPendingMaps(scope,auth,same,j.maps);if(!same())return null;
    // A chart may have committed just after the map-list snapshot. A receipt
    // is authoritative; never leave a consumed UUID available to dig again.
    if(recovered.length){const done=new Set(recovered.map(r=>r.map));return {...j,maps:(j.maps||[]).filter(m=>!done.has(m.id)),recovered};}
    return j;
  }catch(e){console.warn('[maps] state',e.message);return null;}
}
// A lost response may follow a committed item-only dig. Read only its exact
// receipt; do not call map_dig again, adopt old gold, or trust unrelated finds.
export function validMapDigRecovery(r,map,spot){
 return r?.ok===true&&r.protocol==='map_receipt_v1'&&r.recovered===true&&r.map===map&&r.spot===spot&&
   ['common','rare','legendary'].includes(r.tier)&&r.gold===0&&r.dig_gold===0&&typeof r.holder==='boolean'&&typeof r.owner==='boolean'&&
   r.extrasPending===true&&r.loot===undefined&&Array.isArray(r.items)&&r.items.length>0&&r.items.length<=32&&
   r.items.every(x=>typeof x?.item==='string'&&/^(val|wpn|dup):/.test(x.item)&&receiptKeyRe.test(x.item)&&!!receiptItemInfo(x.item)&&Number.isSafeInteger(x.qty)&&x.qty>0&&x.qty<=10)&&
   r.items.some(x=>receiptItemInfo(x.item)?.kind==='valuable')&&
   new Set(r.items.map(x=>x.item)).size===r.items.length&&
   (r.historicalLoot===null||(typeof r.historicalLoot?.item==='string'&&/^[a-z]{2,10}:[a-z0-9_]{2,24}$/.test(r.historicalLoot.item)&&
    typeof r.historicalLoot.crew==='boolean'&&typeof r.historicalLoot.dup==='boolean'));
}
export async function mapDig(map, spot, profile) {
  if (!PVP_FN_URL) return { ok: false, error: 'offline' };
  const same=captureInventoryOwner(),stale={ok:false,error:'identity_changed'};
  await ownerReady;if(!same())return stale;
  const s = session(), ac = !s && !group && !ownerAll && acct();
  if (ac) await acctSyncNow(profile, 4000); else if (!s && !group && !ownerAll) await devSyncNow(profile, 4000);
  if(!same())return stale;
  const auth=s?{token:s.token}:{dk:deviceKey()},id=String(map),site=String(spot);
  const scope=await mapReceiptScope(same);if(!same())return stale;
  const inFlight=scope?scope+id:null;
  if(inFlight)mapReceiptInFlight.set(inFlight,(mapReceiptInFlight.get(inFlight)||0)+1);
  rememberMapReceipt(scope,id,site);
  try{
  if (ac) acctHold();
  let j,failed;
  try {j=await api('map_dig', {...auth,map:id,spot:site,mirror:true,relicMuskets:true},{receiptCurrent:same});}
  catch(e){failed={ok:false,error:e.message,status:e.status};}
  if(!same())return stale;
  if(ac){if(j?.ok&&(j.gold|0)>0)acctBoughtFor(-(j.gold|0));else acctUnhold();}
  const incomplete=!!(j?.ok===true&&!(Number.isFinite(j.gold)&&j.gold>0)&&!(j.loot?.item&&!j.loot.dup)&&!(Array.isArray(j.items)&&j.items.some(x=>typeof x?.item==='string'&&Number.isSafeInteger(x.qty)&&x.qty>0)));
  const alreadyDug=j?.ok===false&&j.error==='already dug'&&(j.status===undefined||j.status===409);
  if(failed||!j||incomplete||alreadyDug){
    // Only ambiguous transport/server failures or an already-consumed chart
    // can recover an existing receipt. Explicit refusals remain refusals.
    if(alreadyDug||!failed||failed.status==null||failed.status>=500||failed.status===409&&failed.error==='already dug'){
      const r=await readMapReceipt(auth,id,site,same);
      if(!same())return stale;
      if(r){const extra=await retailChestReceipt('map',id);if(!same())return stale;clearMapReceipt(scope,id,site);signalProgressRefresh();return appendChestSupplement(r,extra);}
    }
    if(!same())return stale;
    return failed||j||{ok:false,error:'treasure receipt unavailable'};
  }
  if(j?.ok)clearMapReceipt(scope,id,site);
  if (j?.ok && j.loot?.item && !j.loot.dup && shop.gear) shop.gear = normalizeGearOwned([...shop.gear, String(j.loot.item)]);
  if(j?.ok&&!j.error){const extra=await retailChestReceipt('map',id);if(!same())return stale;signalProgressRefresh();return appendChestSupplement(j,extra);}
  return j;
  }finally{if(inFlight){const n=(mapReceiptInFlight.get(inFlight)||1)-1;if(n>0)mapReceiptInFlight.set(inFlight,n);else mapReceiptInFlight.delete(inFlight);}}
}
// Welcome allowance: the server decides and remembers the chosen shirt. The
// regular shop path is never called to buy it, even after a timeout or an old reply.
// Validate only the exact authenticated, bounded starter reward contract.
export function validStarterReward(r){
 const w=r?.reward;
 return r?.ok===true&&r.enabled===true&&r.receipt==='first_voyage_redcoat_v1'&&
  ['gear:outfit:shirt','gear:outfit:tshirt','gear:outfit:tank'].includes(r.item)&&
  Number.isInteger(r.gold)&&r.gold>=0&&r.gold<=1e7&&Number.isInteger(r.rev)&&r.rev>=0&&typeof r.owner==='boolean'&&
  w?.protocol==='voyage_starter_reward_v1'&&typeof w.alreadyPaid==='boolean'&&w.paidXp===200&&
  Number.isInteger(w.paidBooty)&&w.paidBooty>=0&&w.paidBooty<=10&&w.bootyEarned===(w.alreadyPaid?0:w.paidBooty)&&w.xpEarned===(w.alreadyPaid?0:200);
}
export async function voyageStarterShirt(profile,item,op='') {
  if(!PVP_FN_URL||acctFrozen)return null;
  const rewardOp=op==='return'||op==='redeem';
  const authSession=session(); if(!authSession)deviceKey();
  const identity=equipIdentity();
  await ownerReady;
  if(equipIdentity()!==identity)return null;
  const s=session();
  try {
    if(rewardOp){const flushed=await saveProfile(profile,{now:true});if(!flushed?.ok||flushed.error||flushed.held||flushed.frozen)return null;}
    else if((item||op==='accept')&&!ownerAll){
      if(s){if(inflight)await inflight;if(pending)await saveProfile(profile,{now:true});}
      else if(!group&&acct())await acctSyncNow(profile,4000);
      else if(!group)await devSyncNow(profile,4000);
    }
    if(acctFrozen||equipIdentity()!==identity)return null;
    const a=acct(),auth=s?{token:s.token}:{dk:deviceKey(),...(rewardOp&&a?{acct:a.token}:{})};
    const rewardRequest=op==='redeem'?{rewardVersion:1,redeem:true}:{rewardVersion:1,turnIn:true};
    const reply=await api('voyage_starter_shirt',{...auth,...(rewardOp?rewardRequest:item?{item}:op==='accept'?{accept:true}:{})},{receiptCurrent:()=>!acctFrozen&&equipIdentity()===identity});
    if(acctFrozen||equipIdentity()!==identity)return null;
    if(rewardOp){
      if(validStarterReward(reply)){signalProgressRefresh();return reply;}
      // Old/off server: keep the original starter journal route accessible,
      // never report an unconfirmed payment or use legacy fallback on error.
      if(op==='redeem'||reply?.enabled===true||reply?.reward!==undefined)return null;
      return reply;
    }
    if(!item)return reply;
    if(!reply?.ok||!['gear:outfit:shirt','gear:outfit:tshirt','gear:outfit:tank'].includes(reply.item)||reply.price!==0||reply.receipt!=='first_voyage_shirt_v1'||reply.owned!==true)return null;
    const [slot,id]=reply.item.slice(5).split(':');
    // After an ambiguous claim recover the exact server choice, never grant the
    // second requested item. Equip is separately confirmed by the normal shop.
    shop.gear=normalizeGearOwned([...(shop.gear||[]),slot+':'+id]);
    const equipped=await api('shop_equip',{...auth,slot,id,...(ownerAll?{profile}:{})});
    if(equipIdentity()!==identity)return null;
    const gear=equipped?.equipped?.gear;
    if(equipped?.ok!==true||gear?.outfit!==id)return null;
    // Prevent a locally queued unrelated snapshot reverting the worn top.
    for(const q of [pending,devPending,acctPending,gPending])if(q?.gear)q.gear={...q.gear,[slot]:id};
    takeShop(equipped);
    return {...reply,outfit:id};
  }catch(e){
    // The server temporarily holds ordinary logged-in account payouts until
    // safe save/receipt reconciliation is available. Never adopt error data.
    if(rewardOp&&!s&&acct()&&!acct()?.owner&&!acctFrozen&&equipIdentity()===identity
      &&e?.status===409&&e?.body?.error==='account reward awaiting sync')
      return {ok:false,reason:'account_reward_waiting_sync'};
  }
  return null;
}
export async function shopBuy(item, profile) {
  const parts=String(item).split(':');
  if(collectionItem(parts[2])&&!collectionEligible({source:'live',...shopCache()},parts[1],parts[2],{buy:true}))return {ok:false,error:'Collection item unavailable'};
  await ownerReady; const s = session(); const req = reqId(), ac = !s && !group && !ownerAll && acct();
  if (ac) await acctSyncNow(profile); else if (!s && !group && !ownerAll) await devSyncNow(profile);
  if (ac) acctHold(); // [v106] no sync until the caller has taken the price off this save (the server took it off this device's last sync)
  for (let i = 0; i < 2; i++) try {
    const j = await api('shop_buy', { ...(s ? { token: s.token } : { dk: deviceKey() }), item, req });
    if(collectionItem(parts[2])&&(j?.ok!==true||j.item!==item)){acctUnhold();return {ok:false,error:j?.error||'Purchase not confirmed'};}
    if (j.owner) { acctUnhold(); return { ok: true, owner: true, price: 0 }; }
    if (ac && !j.retry) acctBoughtFor(j.price); else if (ac) acctUnhold();
    if (Number.isFinite(j.rev)) shop.rev = j.rev | 0; // the gold change is applied by the caller in the SAME tick (pvp.js), then saved
    const [kind, ...rest] = item.split(':'), id = rest.join(':');
    if (kind === 'skin') shop.skins = [...new Set([...(shop.skins || []), id])]; else if(!collectionItem(parts[2]))shop.gear = normalizeGearOwned([...(shop.gear || []), id]);else if(j.owned?.gear&&j.catalog)takeShop(j);
    shopGold = j.gold | 0; return { ok: true, price: j.price | 0, gold: j.gold | 0, rev: j.rev };
  } catch (e) { if (!e.status && i === 0) continue; acctUnhold(); return { ok: false, error: e.message || 'shop offline', status: e.status }; } // network blip: same req id = never charged twice
  acctUnhold(); return { ok: false, error: 'shop offline' };
}
// [wish] the roundabout fountain: 100 gold off the server save (pvp wish_toss, same req / rev handling as shopBuy). Just a wish.
export async function wishToss(profile) {
  if (!PVP_FN_URL) return { ok: false, error: 'offline' }; await ownerReady; const s = session(); const req = reqId(), ac = !s && !group && !ownerAll && acct();
  if (ac) await acctSyncNow(profile); else if (!s && !group && !ownerAll) await devSyncNow(profile);
  if (ac) acctHold();
  for (let i = 0; i < 2; i++) try {
    const j = await api('wish_toss', { ...(s ? { token: s.token } : { dk: deviceKey() }), req });
    if (j.owner) { acctUnhold(); return { ok: true, owner: true, price: 0 }; }
    if (ac && !j.retry) acctBoughtFor(j.price); else if (ac) acctUnhold();
    if (Number.isFinite(j.rev)) shop.rev = j.rev | 0;
    shopGold = j.gold | 0; return { ok: true, price: j.retry ? 0 : (j.price | 0), gold: j.gold | 0, rev: j.rev };
  } catch (e) { if (!e.status && i === 0) continue; acctUnhold(); return { ok: false, error: e.message || 'offline', status: e.status }; }
  acctUnhold(); return { ok: false, error: 'offline' };
}
// ---------- [v103] WAVES PAYS GOLD FROM SCORE ----------
// The server notes when a Waves run starts and, at the end, banks gold from the run's SCORE into your Battle Royale save
// (the shop's gold): round(2 * sqrt(score)), max 800 a run, x2 holder / owner, one payout per run, checked server-side.
const wavesRuns = new Set();
export function wavesStart(run) {
  if (!PVP_FN_URL || typeof run !== 'string') return; const s = session();
  api('waves_start', { ...(s ? { token: s.token } : { dk: deviceKey() }), run }).then(() => wavesRuns.add(run)).catch(e => console.warn('[waves gold] start', e.message));
}
export async function wavesClaim({ run, score, wave, sunk }) {
  if (!PVP_FN_URL || !wavesRuns.has(run)) return null; wavesRuns.delete(run); await ownerReady; const s = session();
  const ac = !s && !ownerAll && acct(); if (ac) { await acctSyncNow(null, 4000); acctHold(); } // [v106] logged in: nothing in flight while the payout lands
  try {
    const j = await api('waves_claim', { ...(s ? { token: s.token } : { dk: deviceKey() }), run, score: score | 0, wave: wave | 0, sunk: sunk | 0 });
    const g = j.gold | 0; if (g <= 0) return j;
    const d = readDevice();
    if (!s && ownerAll) { await api('group_sync', { dk: deviceKey(), profile: d, delta: g }).then(r => writeDevice(cleanProfile({ ...d, gold: r.gold | 0 }))).catch(() => {}); } // owner: the shared pot
    else { d.gold = Math.min(1e7, d.gold + g); writeDevice(d); if (ac) acctPending = d; } // device / wallet save (the server copy was credited by the claim)
    return j;
  } catch (e) { return { ok: false, error: e.message, status: e.status }; }
  finally { if (ac) { acctUnhold(); acctFlush(); } }
}
// [security H1] the Waves leaderboard row goes through the pvp function (checked against the server-timed run, one row per run).
// Throws like api(); e.status 400 / 404 = old function or a run the server never noted (the caller may fall back).
export async function wavesScore(e) {
  if (!PVP_FN_URL || typeof e?.run !== 'string') { const x = new Error('no run'); x.status = 404; throw x; }
  const s = session();
  return api('waves_score', { ...(s ? { token: s.token } : { dk: deviceKey() }), run: e.run, wallet: e.wallet, name: e.name || null, score: e.score | 0, wave: e.wave | 0, sunk: e.sunk | 0, duration_s: e.duration_s | 0, ...(e.mode === 'daily' ? { mode: 'daily', seed: e.seed } : {}) });
}
export function readDevice() { const current=accountWriteGuard.request();if(!current())return lastAccountSave?cleanProfile(lastAccountSave):blankProfile();const raw=ls.get(DEVICE_KEY);let all;try{all=JSON.parse(raw||'{}');}catch{all={};}if(!current()||ls.get(DEVICE_KEY)!==raw)return lastAccountSave?cleanProfile(lastAccountSave):blankProfile();return cleanProfile(all.profiles?.device); }
function writeDevice(p) { if(acctFrozen)return false;const current=accountWriteGuard.request();if(!current()){preserveAccountRecovery(p);return false;}const raw=ls.get(DEVICE_KEY);let all;try{all=JSON.parse(raw||'{}');}catch{all={};}all.profiles=all.profiles||{};all.profiles.device={...p,updated:Date.now()};if(!current()||ls.get(DEVICE_KEY)!==raw){preserveAccountRecovery(p);return false;}const value=JSON.stringify(all);ls.set(DEVICE_KEY,value);if(!current()||ls.get(DEVICE_KEY)!==value){preserveAccountRecovery(p);return false;}lastAccountSave=JSON.parse(JSON.stringify(all.profiles.device));return true;}
// [t1716u] Harbor skin the player chose (Battle Royale / island SHIP SKINS). Waves wears this — never the old Waves-only unlock list.
export function harborEquippedSkinId() {
  try {
    const eq = readDevice()?.skins?.equipped;
    return (typeof eq === 'string' && eq) ? eq : 'classic';
  } catch { return 'classic'; }
}

// [V6 store] LEGACY GRANT (js/v6Legacy.js): once, on load, a pre-V6 save gets + wears classic pants + classic boots
export { V6_LEGACY };
export const v6Legacy = (p) => v6Legacy0(p, isBlank(p), Object.fromEntries(Object.entries(GEAR_SLOTS).map(([k, v]) => [k, v[0]])));
// The caller has passed admission. Start the ordinary device sync while
// pvp.js loads. Only the controller can consume this one-use ticket. A wallet,
// shared save or pending local write still takes the normal serialized path.
const entrySyncs = new WeakMap();
export async function loadEntryProfile(ready) {
  await ownerReady;
  if(retailPending())return null;
  if (!PVP_FN_URL || session() || acct() || ownerAll || group || devPending || acctFrozen || ls.get(ACCT_KEY) || !accountWriteGuard.samePage()) return null;
  const dk = deviceKey();
  if (ls.get(DK_KEY) !== dk) return null; // storage disabled
  const body = readDevice(), ticket = {};
  let snapshot = ls.get(DEVICE_KEY), released = false;
  const current = () => !session() && !acct() && !group && !ownerAll && !acctFrozen &&
    ls.get(DK_KEY) === dk && (released || (!devPending && ls.get(DEVICE_KEY) === snapshot));
  const beforeApply = async () => {
    // Prestige, shop and credit events need the real controller listeners.
    await ready;
    if (!current()) throw new Error('Entry profile changed');
  };
  const pending = devChain = devChain.then(async () => {
    if (!current()) return null;
    const out = await syncDeviceBody(body, false, beforeApply);
    if (out.shop) snapshot = ls.get(DEVICE_KEY); // includes any credit just adopted
    return out;
  });
  entrySyncs.set(ticket, async () => {
    const shop = await deviceShopResult(pending, 4000);
    if (!current()) return null;
    // A slow response can still reconcile a live player's later earnings.
    released = true;
    return { profile: readDevice(), source: 'device', shop };
  });
  return ticket;
}

// Load: the device save, or (when a wallet is linked) the wallet's save if it has progress. Never throws.
export async function loadProfile(ticket,entry) {
  if(!accountWriteGuard.samePage())throw Error('Account changed; reload after downloading your local copy.');
  requireEntryCurrent(entry);
  const started = entrySyncs.get(ticket);
  entrySyncs.delete(ticket);
  const r = (started && await started()) || await loadProfile0(entry);
  requireEntryCurrent(entry);
  if (r?.profile && !confirmedCollection() && Object.values(r.profile.gear || {}).some(collectionItem)) await shopState(r.profile,entry);
  requireEntryCurrent(entry);
  if (r?.profile && v6Legacy(r.profile) && r.source !== 'wallet') writeDevice(r.profile);
  return r;
}
async function loadProfile0(entry) {
  await ownerReady; requireEntryCurrent(entry);
  if(legacyLogoutPresent()){const r=await recoverLegacyLogout();if(r.ok||r.reload){location.reload();throw Error("Account state changed. Reloading.");}if(legacyLogoutPresent())throw Error("Logout not confirmed. Retry before entering Harbor; saved progress is preserved.");requireEntryCurrent(entry);}
  if(retailPending()&&!await recoverRetailEntry())throw Error('Shop receipt pending. Progress is preserved; retry entering Harbor.');
  const dev = readDevice(), s = session(); group = null;
  if(!accountWriteGuard.samePage())throw Error('Account changed; reload after downloading your local copy.');if(!s&&ls.get(ACCT_KEY)&&!acct()){preserveAccountRecovery(dev);throw Error('Account session expired. Log in again; unsynced local copy kept.');}
  if (!s && ownerAll) { // [v92] owner-only shared save: first sync adds this device's gold once (max of each upgrade)
    try { const j = await api('group_sync', { dk: deviceKey(), profile: dev, delta: 0 },entryRequest(entry)); requireEntryCurrent(entry); const g = cleanProfile({ ...dev, gold: j.gold, levels: j.levels });
      group = { base: g.gold }; writeDevice(g); return { profile: g, source: 'group', seeded: !!j.seeded }; }
    catch (e) {
      requireEntryCurrent(entry);
      // The owner entitlement covers devices outside the historical merged
      // group. The Edge explicitly rejects those with this exact reason.
      // Only that affirmative absence permits the existing owner-local save:
      // never downgrade on transport failures, expired credentials or 422s.
      if(e.status===404 && e.body?.error==='not a group'){
        const dk=deviceKey(), a=acct(), identity=equipIdentity();
        const stillCurrent=()=>{requireEntryCurrent(entry);if(identity!==equipIdentity())throw new Error('identity_changed');};
        if(a){
          const check=await api('acct_sync',{dk,acct:a.token},entryRequest(entry));
          stillCurrent();
          if(check?.ok!==true||check?.owner!==true)throw new Error('Owner session not confirmed');
        }
        // This read confirms the existing owner-local lane. Owner shop
        // receipts return placeholder gold=0: do NOT adopt it as a balance.
        const receipt=await api('shop_state',{dk,profile:dev},entryRequest(entry));
        stillCurrent();
        if(receipt?.ok!==true||receipt?.owner!==true)throw new Error('Owner device not confirmed');
        takeShop(receipt,dev.gear);
        return {profile:readDevice(),source:'device',shop:shopCache()};
      }
      if(entry)throw e;
      return { profile: dev, source: 'device', error: e.message };
    } }
  if (!s && acct()) { const r = await acctSyncNow(dev, 4000); requireEntryCurrent(entry); return { profile: readDevice(), source: 'account', name: acct()?.name || '', shop: r }; } // [v106] logged in
  if (!s) { const r = await devSyncNow(dev, 4000); requireEntryCurrent(entry); return { profile: r ? readDevice() : dev, source: 'device', shop: r }; } // [v102] server copy (shop gold, owned)
  try { const j = await api('load', { token: s.token },entryRequest(entry)); requireEntryCurrent(entry); takeShop(j); const w = cleanProfile({ ...j.profile, rev: j.rev | 0 });
    if (isBlank(w) && !isBlank(dev)) { await api('save', { token: s.token, profile: dev, seed: true },entryRequest(entry)).catch(() => {}); requireEntryCurrent(entry); return { profile: dev, source: 'device', wallet: s.wallet }; }
    writeDevice(w); return { profile: w, source: 'wallet', wallet: s.wallet }; }
  catch (e) { requireEntryCurrent(entry); if(entry)throw e; if (e.status === 401) ls.set(SESSION_KEY, null); return { profile: dev, source: 'device', error: e.message }; }
}
// After walletSignIn(): wallet save wins when it has progress, else seed it from this device. Returns the profile to use.
export async function linkWallet(serverProfile, deviceProfile, link = null) {
  const s = session(); if (!s) return deviceProfile;
  // [unify v676] the wallet is saved ON the profile: this device keeps playing its own profile and save (the server keeps the
  // wallet on it). Only a device that joined the profile that already had this wallet takes that profile's save.
  if (link && link.unified !== false && link.profile && !link.joined) return deviceProfile;
  if (isBlank(deviceProfile)) { writeDevice(serverProfile); return serverProfile; }
  if (!isBlank(serverProfile)) { // [v72] both have progress: merge this device in once (max upgrades / gold / K/D), never lose either side
    try { const j = await api('save', { token: s.token, profile: deviceProfile, merge: true, dk: deviceKey() }); const m = cleanProfile(j.profile); writeDevice(m); return m; }
    catch (e) { const w = e.body?.profile ? cleanProfile(e.body.profile) : serverProfile; writeDevice(w); return w; } }
  try { const j = await api('save', { token: s.token, profile: deviceProfile, seed: true, dk: deviceKey() }); return cleanProfile(j.profile); } catch { return deviceProfile; }
}

// [syncfix] BANKSY t3079s11130: a server gold credit (sale, quest, dig, Storm Hunt, holder claim, restore) bumps shop_rev. When the
// server answers a sync with a NEWER rev than the save it was sent, and the server gold is higher, this device's save missed that
// credit (a refresh right after selling, a stale tab): take the server's gold + rev instead of keeping the stale local gold.
function adoptServerCredit(j, sent) {
  try {
    if (!j || !Number.isFinite(+j.rev) || !Number.isFinite(+j.gold) || j.owner) return;
    const d = readDevice(), srev = Math.max(0, +j.rev | 0), lrev = Math.max(0, d.rev | 0);
    if (srev <= Math.max(lrev, Math.max(0, (sent && sent.rev) | 0))) return;
    if ((j.gold | 0) > (d.gold | 0)) {
      const drift = (j.gold | 0) - (d.gold | 0);
      writeDevice(cleanProfile({ ...d, gold: j.gold | 0, rev: srev }));
      try { dispatchEvent(new CustomEvent('pfp-group-sync', { detail: { drift, rev: srev } })); } catch {}
    } else { writeDevice(cleanProfile({ ...d, rev: srev })); try { dispatchEvent(new CustomEvent('pfp-group-sync', { detail: { drift: 0, rev: srev } })); } catch {} }
  } catch {}
}
// [v92] OWNER-ONLY shared save (BANKSYDEGEN's two devices, no wallet): each sync sends this device's gold CHANGE since the last
// one (delta) + its upgrade levels; the server adds the delta to the shared pot and keeps the max of each upgrade. Gold or
// upgrades from the other device come back as 'pfp-group-sync' { drift, levels } (pvp.js applies them live). Serialized.
let group = null, gPending = null, gTimer = 0, gChain = Promise.resolve();
let gEpoch = 0; // [v342] bumped when the SERVER set the gold itself (casino_play): an in-flight group_sync reply must not undo it
// [v342] BANKSY t1810u/t1811u: the casino already moved the gold on the server (owner pot / device / wallet row). Re-base every
// sync path on that balance so the next save sends delta 0 (owner group_sync) and the matching shop rev (dev_sync / wallet save):
// never a second debit, a second credit or a 422 / 409.
export function noteServerGold(gold, { rev = null, owner = false } = {}) {
  const g = Math.max(0, Math.min(1e7, Math.floor(Number(gold) || 0)));
  if (group) { gEpoch++; group.base = g; if (gPending) gPending.gold = g; }
  if (rev != null && Number.isFinite(+rev) && !owner) shop.rev = Math.max(0, rev | 0);
  shopGold = g;
  try { const d = readDevice(); writeDevice(cleanProfile({ ...d, gold: g, ...(rev != null && !owner ? { rev: Math.max(0, rev | 0) } : {}) })); } catch {}
  return g;
}
export const groupActive = () => !!group; // [v342] tests / casino
function groupFlush(keepalive = false) {
  gTimer = 0;
  return (gChain = gChain.then(async () => {
    const body = gPending; gPending = null; if (!body || !group) return { ok: true };
    const delta = body.gold - group.base; group.base += delta; const ep = gEpoch;
    try { const j = await api('group_sync', { dk: deviceKey(), profile: body, delta }, { keepalive }); if (!group) return { ok: true };
      if (ep !== gEpoch) return { ok: true, group: true, gold: group.base }; // [v342] the casino re-based the pot meanwhile: its balance wins
      const drift = (j.gold | 0) - group.base; group.base = j.gold | 0; if (gPending) gPending.gold = Math.max(0, gPending.gold + drift);
      const up = Object.keys(body.levels).some(k => (j.levels?.[k] | 0) > (body.levels[k] | 0));
      if (drift || up) { const d = readDevice(); writeDevice(cleanProfile({ ...d, gold: Math.max(0, d.gold + drift), levels: up ? { ...d.levels, ...Object.fromEntries(Object.keys(d.levels).map(k => [k, Math.max(d.levels[k] | 0, j.levels?.[k] | 0)])) } : d.levels }));
        try { dispatchEvent(new CustomEvent('pfp-group-sync', { detail: { drift, levels: up ? j.levels : null } })); } catch {} }
      return { ok: true, group: true, gold: j.gold };
    } catch (e) { if (e.status === 404) { group = null; return { ok: false, error: e.message }; }
      if (ep === gEpoch) { group.base -= delta; if (!gPending) gPending = body; } /* [v342] a casino re-base meanwhile: the stale body is dropped */ if (!gTimer) gTimer = setTimeout(groupFlush, 5000); /* retried (422: the allowance grows) */ return { ok: false, error: e.message, status: e.status === 401 ? 0 : e.status }; }
  }));
}
// Save: device immediately; wallet (if linked) throttled ~3 s, or right away with now / keepalive (page closing).
let pending = null, pendingIdleScope=null, pendingWalletIdentity=null, pendingWalletToken=null, pendingWalletEpoch=0, timer = 0, inflight = null;
let observedWalletIdentity=null,walletSaveEpoch=0;
function walletSaveIdentity() {
  const s=session();
  return s&&!acctFrozen ? JSON.stringify([s.token,s.wallet,ls.get(DK_KEY),acct()?.token??null]) : null;
}
// Identity transitions (including another tab's storage event) cancel only
// that wallet's unsent timer. The body was already saved locally; do not
// route it under a replacement token, and never clear/adopt into a newer
// session from an old in-flight response.
function observeWalletSaveIdentity() {
  const key=walletSaveIdentity();
  if(key!==observedWalletIdentity){
    observedWalletIdentity=key;walletSaveEpoch++;
    idleSaveAck=null;idleSaveAttempt++;
    if(pending && pendingWalletIdentity!==key){
      clearTimeout(timer);timer=0;pending=null;pendingIdleScope=null;pendingWalletIdentity=null;pendingWalletToken=null;
    }
    inflight=null; // a stale request cannot hold the next identity's shop queue
  }
  return key;
}
function flushWalletSave(keepalive=false) {
  clearTimeout(timer); timer=0;
  const current=observeWalletSaveIdentity(),body=pending,expectedScope=pendingIdleScope,
    identity=pendingWalletIdentity,token=pendingWalletToken,epoch=pendingWalletEpoch;
  pending=null;pendingIdleScope=null;pendingWalletIdentity=null;pendingWalletToken=null;
  if(!body)return inflight||Promise.resolve({ok:true});
  if(!current||identity!==current||epoch!==walletSaveEpoch||session()?.token!==token)return Promise.resolve({ok:false,status:409,error:'identity_changed'});
  const same=()=>observeWalletSaveIdentity()===identity&&walletSaveEpoch===epoch&&session()?.token===token;
  const stale={ok:false,status:409,error:'identity_changed'};
  const ticket=beginIdleSave(body,'wallet',expectedScope);
  inflight=api('save',{token,profile:body,rev:body.rev,...(ticket.scope?{syncAck:1}:{})},{keepalive,receiptCurrent:same})
    .then(j=>{if(!same())return stale;takeShop(j);acknowledgeIdleSave(ticket,body,j);return {ok:true,profile:cleanProfile(j.profile)};})
    .catch(e=>{
      if(!same())return stale;
      if(e.status===401){ls.set(SESSION_KEY,null);signalProgressIdentityChange();}
      return {ok:false,error:e.message,status:e.status};
    });
  return inflight;
}
export function saveProfile(profile, { now = false, keepalive = false, background = false } = {}) {
  if(!acctFrozen&&!accountWriteGuard.samePage()){const kept=preserveAccountRecovery(profile);return Promise.resolve(accountStale(kept));}
  const walletIdentity=observeWalletSaveIdentity();
  if (legacyLogoutPresent()) return Promise.resolve({ok:false,error:"Logout pending; retry before playing."});
  if (acctFrozen) return Promise.resolve({ ok: true, frozen: true }); // [v106] this device just switched pirates: nothing more is saved until the reload
  const p = cleanProfile(profile);
  if(retailPending()){preserveAccountRecovery(p);return Promise.resolve({ok:false,status:409,error:'Recover pending shop receipt first.'});}
  if (canSkipIdleSave(p,now,keepalive,background)) return Promise.resolve({ok:true,idle:true});
  // Any non-skipped write cancels old acknowledgement, even if same body.
  // Later confirmations must come from a new actual network request.
  idleSaveAck=null; idleSaveAttempt++;
  if(!writeDevice(p))return Promise.resolve(accountStale(preserveAccountRecovery(p)));
  const s = session();
  if(!s&&!acct()&&ls.get(ACCT_KEY)){const kept=preserveAccountRecovery(p);return Promise.resolve({ok:false,status:401,error:kept?'Account session expired. Local copy kept.':'Keep this tab open and download local progress.'});}
  if (!s && group) { gPending = p; if (now || keepalive) { clearTimeout(gTimer); return groupFlush(keepalive); } if (!gTimer) gTimer = setTimeout(groupFlush, 3000); return Promise.resolve({ ok: true, queued: true }); }
  if (!s && acct()) { acctPending = p; if (acctBought) { acctBought = false; acctUnhold(); } if (now || keepalive) return acctFlush(keepalive); if (!acctTimer) acctTimer = setTimeout(acctFlush, ACCT_SYNC_MS); return Promise.resolve({ ok: true, account: true }); } // [v106]
  if (!s) { devPending = p; devPendingIdleScope=idleSaveScope()?.key??null; if (now || keepalive) return devFlush(keepalive); if (!devTimer) devTimer = setTimeout(devFlush, DEV_SYNC_MS); return Promise.resolve({ ok: true, device: true }); }
  pending=p;pendingIdleScope=idleSaveScope()?.key??null;pendingWalletIdentity=walletIdentity;pendingWalletToken=s.token;pendingWalletEpoch=walletSaveEpoch;
  if(now||keepalive)return flushWalletSave(keepalive);
  if(!timer)timer=setTimeout(flushWalletSave,3000);
  return Promise.resolve({ok:true,queued:true});
}

// ---------- PvP KILLS leaderboard ----------
// Identity for the board: the linked wallet, else a random secret kept on this device (only its hash is stored server-side).
// Fixed for the page's lifetime so a session's network id always maps to one player.
const DK_KEY = 'pfp_pvp_dk_v1';
function deviceKey() {
  let k = ls.get(DK_KEY);
  if (!k || !/^[A-Za-z0-9_-]{24,64}$/.test(k)) { const a = new Uint8Array(24); crypto.getRandomValues(a); k = b64(a).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); ls.set(DK_KEY, k); signalProgressIdentityChange(); }
  return k;
}
let claimAuth = null;
// side 'k' = I sank v, side 'v' = k sank me. Recorded only when both sides report (server checks + anti-farming rules).
export function claimKill({ side, room, k, v, life, name, keepalive = false }) {
  if (!PVP_FN_URL) return Promise.resolve(null);
  if (!claimAuth) { const s = session(); claimAuth = s ? { token: s.token } : { dk: deviceKey() }; }
  return api('kill', { ...claimAuth, side, room, k, v, l: life | 0, name }, { keepalive }).then(j => { if (j.result === 'recorded') signalProgressRefresh(); return j.result; }).catch(e => { console.warn('[pvp] kill claim', e.message); return null; });
}
// [security M1 + H2] Realtime ticket for one channel (arena / harbor copy / party): proves the lobby seat; the server notes it for the
// kill board and returns { jwt } for a private channel when that is switched on. Any failure = null (the caller joins publicly).
export async function pvpTicket({ topic, net, seat, name, relay = false }) {
  if (!PVP_FN_URL) return null; const s = session(),same=captureInventoryOwner();
  try { const r=await api('ticket', { ...(s ? { token: s.token } : { dk: deviceKey() }), topic, net, seat, name, ...(relay ? { relay: true } : {}) },{receiptCurrent:same});if(!same())return null;if(r?.banned===true&&r.state==='banned')globalThis.dispatchEvent?.(new Event('pfp-account-online-ban'));return r; } catch(e) { return same()&&e?.body?.moderationUnavailable===true?{moderationUnavailable:true}:null; }
}
// Only explicit QA builds request the separate authenticated fleet cohort.
export async function fleetQaApi(action,body,opts={}){
 if(!PVP_FN_URL||!['fleet_admit_v4','fleet_ticket_v4','fleet_lookup_v4','fleet_status_v4'].includes(action))return null;
 const s=session(),signal=AbortSignal.timeout(opts.timeout||5000),same=captureInventoryOwner();
 try{const r=await api(action,{...body,...(s?{token:s.token}:{dk:deviceKey()})},{signal,keepalive:!!opts.keepalive,receiptCurrent:same});if(!same())return null;if(r?.banned===true&&r.state==='banned')globalThis.dispatchEvent?.(new Event('pfp-account-online-ban'));return r;}catch(e){
  // The heartbeat needs to distinguish a real network/HTTP failure from
  // a rejected or malformed admission. Other calls keep their null contract.
  return action==='fleet_admit_v4'?{state:'error',status:Number.isInteger(e?.status)?e.status:0,retryAfter:e?.retryAfter||0}:null;
 }
}
// HUD: my all-time PvP kills rank (same order as the ALL TIME board) + confirmed kills / deaths, same identity as claimKill.
export function fetchMe() {
  if (!PVP_FN_URL) return Promise.resolve(null);
  const s = session(); return api('me', s ? { token: s.token } : { dk: deviceKey() }).catch(e => { console.warn('[pvp] me', e.message); return null; });
}
const topCache = new Map();
// [scale-scorefeed] one GET for every Storm Hunt + KOTH board; fail open to the old pvp POST / PostgREST path.
const scorefeedMemo = new Map(), scorefeedWork = new Map();
let scorefeedGeneration = 0;
export async function fetchScorefeed(scope = 'full') {
  if (!SCOREFEED_URL) return null;
  scope = scope === 'all' || scope === 'daily' ? scope : 'full';
  const fresh = m => m?.data && Date.now() - m.at < 30000;
  const own = scorefeedMemo.get(scope);
  if (fresh(own)) return own.data;
  if (scorefeedWork.has(scope)) return scorefeedWork.get(scope);
  // A fresh full read contains either narrower view, but never let a
  // limited response pretend to contain unrequested historical boards.
  if (scope !== 'full') {
    const full = scorefeedMemo.get('full');
    if (fresh(full)) return full.data;
    const broad = scorefeedWork.get('full'), generation = scorefeedGeneration;
    if (broad) {
      const data = await broad.catch(() => null);
      if (data?.ok && generation === scorefeedGeneration) return data;
      if (scorefeedWork.has(scope)) return scorefeedWork.get(scope);
      const newer = scorefeedMemo.get(scope);
      if (fresh(newer)) return newer.data;
    }
  }
  const generation = scorefeedGeneration, prior = scorefeedMemo.get(scope);
  const url = scope === 'full' ? SCOREFEED_URL : SCOREFEED_URL + (SCOREFEED_URL.includes('?') ? '&' : '?') + 'scope=' + scope;
  const work = (async () => {
    const h = {}; if (prior?.etag) h['If-None-Match'] = prior.etag;
    const r = await fetch(url, { headers: h, cache: 'default' });
    if (r.status === 404 || r.status === 400) return null;
    if (r.status === 304 && prior?.data) {
      if (generation === scorefeedGeneration) scorefeedMemo.set(scope, { ...prior, at: Date.now() });
      return prior.data;
    }
    if (!r.ok) return null;
    const data = await r.json(); if (!data?.ok) return null;
    if (generation === scorefeedGeneration) scorefeedMemo.set(scope, { at: Date.now(), etag: r.headers.get('ETag'), data });
    return data;
  })();
  scorefeedWork.set(scope, work);
  try { return await work; } finally { if (scorefeedWork.get(scope) === work) scorefeedWork.delete(scope); }
}
export const clearScorefeedCache = () => { scorefeedMemo.clear(); scorefeedWork.clear(); scorefeedGeneration++; };
export async function fetchKillsTop(period = 'all') {
  const c = topCache.get(period); if (c && Date.now() - c.at < 45000) return c.rows; // [cache-queue] 20 s -> 45 s (the server caches it ~30 s too)
  const generation = scorefeedGeneration;
  const remember = rows => { if (generation === scorefeedGeneration) topCache.set(period, { at: Date.now(), rows }); return rows; };
  try { const f = await fetchScorefeed(period === 'all' ? 'all' : 'full'); const rows = f?.koth?.[period]; if (Array.isArray(rows)) return remember(rows); } catch {}
  if (!PVP_FN_URL) return [];
  const j = await api('top', { period }); const rows = Array.isArray(j.rows) ? j.rows : [];
  return remember(rows);
}
export const clearKillsTopCache = () => { topCache.clear(); clearScorefeedCache(); };
// [v72] rename: push a new name to MY OWN leaderboard rows. BATTLE ROYALE board: wallet session, else this device's key.
// Waves board: only when a wallet is signed in (Waves rows are keyed by wallet). Name taken on the BR board -> toast, no merge.
let renameT = 0;
export function nameToast(msg) {
  let t = document.getElementById('copy-toast');
  if (!t) { t = document.createElement('div'); t.id = 'copy-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
}
let pendingGuestName=null,registeredGuestName=null;
const namePending = r => r?.status===503&&r.error==='profile not ready; name not registered';
function retryGuestName(reason){
  const p=pendingGuestName;
  if(!p||p.running||p.tried.has(reason)||!p.current()||ls.get('pfp_name')!==p.name)return;
  p.tried.add(reason);p.running=true;
  void renameEverywhere(p.name,{registrationOnly:true}).finally(()=>{p.running=false;});
}
addEventListener('pfp-shop-sync',()=>retryGuestName('profile'));
addEventListener('pfp-xp-refresh',()=>retryGuestName('xp'));
addEventListener('pfp-xp-identity',()=>{pendingGuestName=null;registeredGuestName=null;});
export async function renameEverywhere(name,{registrationOnly=false}={}) {
  const out = {};
  if (PVP_FN_URL) { const same=captureInventoryOwner(),s = session();
    out.br = await api('rename', { ...(s ? { token: s.token } : { dk: deviceKey() }), name, ...(registrationOnly?{registrationOnly:true}:{}) },{receiptCurrent:same}).catch(e => ({ ok: false, status: e.status, error: e.message }));
    if(same()&&out.br?.ok){
      if(pendingGuestName?.name===name)pendingGuestName=null;
      if(registrationOnly){
        registeredGuestName={name:out.br.name,current:same};
        if(ls.get('pfp_name')===name&&out.br.name&&out.br.name!==name){
          try{dispatchEvent(new CustomEvent('pfp-registered-name',{detail:{requested:name,name:out.br.name}}));}catch{}
        }
      }
      clearKillsTopCache();signalProgressRefresh();
    }else if(same()&&registrationOnly&&namePending(out.br)){
      if(!pendingGuestName||pendingGuestName.name!==name||!pendingGuestName.current())pendingGuestName={name,current:same,tried:new Set(),running:false};
    }
    if (out.br?.status === 409) nameToast(`"${name}" is taken on the Battle Royale board`); }
  if(registrationOnly)return out; // only the KOTH account, no automatic Storm Hunt rename
  try { const ws = JSON.parse(ls.get('pfp_session_v1') || 'null');
    if (ws?.token && Date.parse(ws.expires_at) > Date.now() && PIRATE_FN_URL) {
      const r = await fetch(PIRATE_FN_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY }, body: JSON.stringify({ action: 'rename', token: ws.token, name }) });
      out.waves = await r.json().catch(() => null); } } catch {}
  return out;
}
let renamedTo = '',renamedOwner=null;
addEventListener('pfp-name', (e) => { const n=e.detail?.name,registrationOnly=e.detail?.registrationOnly===true;
  if(!n||(registrationOnly&&registeredGuestName?.name===n&&registeredGuestName.current())||(e.detail?.force&&n===renamedTo&&renamedOwner?.()))return;
  if(pendingGuestName?.name!==n)pendingGuestName=null;
  clearTimeout(renameT);
  const current=captureInventoryOwner();
  renameT=setTimeout(async()=>{if(!current()||ls.get('pfp_name')!==n)return;const r=await renameEverywhere(n,{registrationOnly});if(current()&&(r.br?.ok||r.waves?.ok)){renamedTo=registrationOnly&&r.br?.name?r.br.name:n;renamedOwner=current;try{dispatchEvent(new CustomEvent('pfp-renamed',{detail:{name:renamedTo}}));}catch{}}},800);
});
// [v76] one name = one pirate (BR + Waves). true = free / mine, false = taken by someone else, null = couldn't check
// (offline: the server still blocks a taken name when it lands).
// [uniqname] the server compares names by this key (lower case, look-alike letters folded, spaces / punctuation dropped), so
// "Banksy", "BANKSY " and "B.a.n.k.s.y" are one name; the BANKSY family is reserved for the owner's own pirates (server decides).
const FOLD = { 'á': 'a', 'à': 'a', 'â': 'a', 'ä': 'a', 'ã': 'a', 'å': 'a', 'ā': 'a', 'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e', 'ē': 'e', 'í': 'i', 'ì': 'i', 'î': 'i', 'ï': 'i', 'ī': 'i',
  'ó': 'o', 'ò': 'o', 'ô': 'o', 'ö': 'o', 'õ': 'o', 'ø': 'o', 'ō': 'o', 'ú': 'u', 'ù': 'u', 'û': 'u', 'ü': 'u', 'ū': 'u', 'ý': 'y', 'ÿ': 'y', 'ñ': 'n', 'ç': 'c', 'ß': 's',
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'к': 'k', 'м': 'm', 'т': 't', 'н': 'h', 'в': 'b', 'і': 'i', 'ј': 'j', 'ѕ': 's',
  '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '|': 'i', '!': 'i', '$': 's', 'l': 'i' };
export const nameKey = (n) => Array.from(String(n ?? '').trim().toLowerCase(), (c) => FOLD[c] ?? c).join('').replace(/[^a-z0-9]/g, '');
export const reservedName = (n) => /(banksy|bankzy|banksie)/.test(nameKey(n));
export async function checkName(name, { mode = 'br', wallet = '' } = {}) {
  const n = String(name || '').trim().slice(0, 20); if (!n || !PVP_FN_URL) return n && reservedName(n) ? false : null;
  const s = session();
  try { const j = await api('name_check', { ...(s ? { token: s.token } : { dk: deviceKey() }), name: n, mode, ...(mode === 'waves' && wallet ? { wallet } : {}) }); nameAccount = j.free !== true && !!j.account ? n : ''; return j.free === true; }
  catch { return reservedName(n) ? false : null; } // offline: a reserved name never passes (the server blocks the rest when it lands)
}
// [v106] the last name checkName found taken BY A PIRATE WITH A PASSWORD ('' = none): the name pop-ups offer LOG IN for it
let nameAccount = '';
export const takenByAccount = (n) => !!n && nameAccount.toLowerCase() === String(n).trim().slice(0, 20).toLowerCase();

// ---------- [v106] PLAYER ACCOUNTS (name + password, no email) ----------
// Progress stays on this device by default. SET PASSWORD (profile) makes this pirate's name an account; LOG IN (home / profile)
// on another device makes that device play as the same pirate: the server maps its device key to the account (pvp_main), so the
// board, shop, goals and treasure maps are the same pirate. Saves: acct_sync sends this device's save; the server adds only what
// changed since this device's last sync (another device's gold / kills come back as 'pfp-group-sync' { drift, levels, stats }).
// Only the session token is kept here (pfp_acct_v1); the password goes to the pvp Edge Function over HTTPS and nowhere else.
// Logging in keeps this device's own save aside (pfp_acct_guest_v1); LOG OUT brings it back (or starts fresh on the device that
// set the password, whose old key was retired).
const ACCT_KEY = 'pfp_acct_v1', GUEST_KEY = 'pfp_acct_guest_v1', ACCT_NOTE_KEY = 'pfp_acct_note', ACCT_SYNC_MS = 10000;
const accountWriteGuard=createAccountPageGuard(localStorage);
let lastAccountSave=null,acctFlightBody=null,accountRecoveryRecord=null,accountRecoverySig=null,accountRecoveryCount=0;
const RECOVERY_PREFIX='pfp_account_recovery_v1:';
// Capture the original scope before any later save or account switch.
try{const current=accountWriteGuard.request(),raw=localStorage.getItem(DEVICE_KEY);if(current()&&localStorage.getItem(DEVICE_KEY)===raw){const first=JSON.parse(raw||'null')?.profiles?.device;if(first&&typeof first==='object')lastAccountSave=first;}}catch{}
const accountStale=(kept=true)=>({ok:false,status:409,error:kept?'Account changed in another tab. Unsynced copy kept; download it before reloading.':'Account changed. Keep this tab open and download its unsynced copy.'});
const copySchema=()=>({levels:UPGRADES.map(u=>u.id),skins:['classic',...PVP_SKIN_TIERS.map(t=>t.id),...PVP_UNLOCK_SKINS.map(t=>t.id)],gearSlots:GEAR_SLOTS,build:BUILD_VERSION});
function preserveAccountRecovery(extra=null){
 const candidates=[acctFlightBody,acctPending,extra??lastAccountSave];
 const record=accountRecoveryCopy(candidates,copySchema());if(!record)return !candidates.some(Boolean);
 const sig=JSON.stringify(record.snapshots.map(c=>c.profile));accountRecoveryRecord=record;
 if(sig===accountRecoverySig)return true;
 // Never replace an existing record. A full browser keeps the current copy in memory.
 if(accountRecoveryCount>=4)return false;
 try{const key=RECOVERY_PREFIX+reqId(),raw=JSON.stringify(record);if(localStorage.getItem(key)!==null)throw Error('archive collision');localStorage.setItem(key,raw);if(localStorage.getItem(key)!==raw)throw Error('archive write');accountRecoveryCount++;accountRecoverySig=sig;try{dispatchEvent(new Event('pfp-account-recovery'));}catch{}return true;}catch{return false;}
}
function recoveryReference(){
 const record=accountRecoveryRecord; // never expose a previous account's archived progress after navigation/reload
 return record?.format==='pfp-unconfirmed-account-copy-v1'&&Array.isArray(record.snapshots)?accountRecoveryCopy(record.snapshots.slice(0,3).map(s=>s?.profile),copySchema()):null;
}

function acct() { try { const a = JSON.parse(ls.get(ACCT_KEY) || 'null'); return a && a.token && Date.parse(a.expires_at) > Date.now() ? a : null; } catch { return null; } }
export function directObjectiveEligible(){
 if(acctFrozen)return null;
 if(session())return true;
 const a=acct();if(a&&!a.owner||!a&&ls.get(ACCT_KEY))return false;
 if(ownerAll||a?.owner||group)return !!group;
 return true;
}
// An explicit authenticated server OFF enables the preexisting legacy route
// only before starting an activity. Unknown/expired status never downgrades it.
let directState=null,directStateRequest=null;
export function directObjectiveMode(){
 const eligible=directObjectiveEligible();
 if(eligible!==true)return eligible;
 if(directState?.identity===equipIdentity()&&directState.until>Date.now())return directState.enabled;
 void refreshDirectObjectiveState();return null;
}
export async function refreshDirectObjectiveState(){
 if(directObjectiveEligible()!==true)return directObjectiveEligible();
 const same=captureInventoryOwner(),identity=equipIdentity();
 if(directState?.identity===identity&&directState.until>Date.now())return directState.enabled;
 if(directStateRequest?.identity===identity)return directStateRequest.promise;
 const request={identity,promise:null};
 request.promise=(async()=>{
  const s=session();
  try{
   const r=await api('isl_objective_direct_state',s?{token:s.token}:{dk:deviceKey()},{receiptCurrent:same});
   if(!same()||directObjectiveEligible()!==true||r?.ok!==true||r.protocol!=='island_objective_direct_v1'||typeof r.enabled!=='boolean')return null;
   directState={identity,enabled:r.enabled,until:Date.now()+60000};return r.enabled;
  }catch{return null;}
  finally{if(directStateRequest===request)directStateRequest=null;}
 })();
 directStateRequest=request;return request.promise;
}
export const accountInfo = () => { const pendingLogout=legacyLogoutPresent(),a=acct()||(pendingLogout?legacyRawAccount():null); return a||pendingLogout ? { name:a?.name||'Saved pirate',owner:!!a?.owner,expires_at:a?.expires_at,...(pendingLogout?{logoutPending:true}:{}) } : null; };
let acctPending = null, acctTimer = 0, acctHeld = 0, acctBought = false;
// [v106] set when this device switches pirates (log in / log out / logged out elsewhere): the old pirate's in-memory save
// (e.g. the page-close save) must never land on the new one, so every save / device write stops until the page reloads
let acctFrozen = false;
function acctFreeze() { acctFrozen = true; observeWalletSaveIdentity(); clearTimeout(acctTimer); clearTimeout(devTimer); clearTimeout(gTimer); acctPending = null; devPending = null; gPending = null; group = null; }
function acctHold() { acctHeld = Date.now(); acctBought = false; }
function acctUnhold() { acctHeld = 0; acctBought = false; }
// a buy went through: a save snapshot taken meanwhile gets the price off too; the hold ends with the caller's next save
function acctBoughtFor(price) { if (acctPending) acctPending.gold = Math.max(0, acctPending.gold - (price | 0)); acctBought = true; }
const newDk = () => { const a = new Uint8Array(24); crypto.getRandomValues(a); return b64(a).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
function acctFlush(keepalive = false) {
  const current=accountWriteGuard.request(),same=()=>!acctFrozen&&current();
  if(!same())return Promise.resolve(accountStale(acctFrozen||preserveAccountRecovery()));
  clearTimeout(acctTimer); acctTimer = 0;
  return (devChain = devChain.then(async () => {
    if(!same())return accountStale(acctFrozen||preserveAccountRecovery());
    if(legacyLogoutPresent())return {ok:false,error:'Logout pending; retry before playing.'};
    const a = acct(); if(!a&&ls.get(ACCT_KEY)){const kept=preserveAccountRecovery();return {ok:false,status:401,error:kept?'Account session expired. Unsynced copy kept.':'Keep this tab open and download the unsynced copy.'};} if (!a || a.owner || !PVP_FN_URL || acctFrozen) { acctPending = null; return { ok: true }; }
    if (acctHeld && Date.now() - acctHeld < 4000) { if (!acctTimer) acctTimer = setTimeout(acctFlush, 1000); return { ok: true, held: true }; }
    const body = acctPending || readDevice(); acctPending = null; acctFlightBody=body;
    try { const j = await api('acct_sync', { dk: deviceKey(), acct: a.token, profile: body }, { keepalive, receiptCurrent:same }); if(!same())return accountStale(preserveAccountRecovery(body)); takeShop(j);
      if (j.expires_at) ls.set(ACCT_KEY, JSON.stringify({ ...a, expires_at: j.expires_at, name: j.name || a.name }));
      const x = j.acct; if (!x) { acctFlightBody=null; return { ok: true, account: true, shop: j }; }
      const drift = (x.gold | 0) + (x.pend | 0) - body.gold, sd = {}; let sAny = false;
      for (const k of Object.keys(body.stats)) { sd[k] = (x.stats?.[k] | 0) - (body.stats[k] | 0); if (sd[k]) sAny = true; }
      const up = Object.keys(body.levels).some(k => (x.levels?.[k] | 0) > (body.levels[k] | 0));
      // The authenticated account receipt carries the canonical shop
      // revision even when there was no balance/stat drift. A fresh login
      // otherwise remained at rev 0 forever after a previous purchase.
      const d = readDevice(), rev = Number.isSafeInteger(j.rev) && j.rev >= 0 && j.rev <= 2147483647 ? j.rev : null;
      const revMoved = rev !== null && rev > (d.rev | 0);
      if (acctPending) { acctPending.gold = Math.max(0, acctPending.gold + drift); for (const k of Object.keys(sd)) acctPending.stats[k] = Math.max(0, acctPending.stats[k] + sd[k]); if (rev !== null) acctPending.rev = Math.max(acctPending.rev | 0, rev); }
      if (drift || up || sAny || revMoved) {
        if (!writeDevice(cleanProfile({ ...d, gold: Math.max(0, d.gold + drift), stats: Object.fromEntries(Object.keys(d.stats).map(k => [k, Math.max(0, (d.stats[k] | 0) + (sd[k] | 0))])),
          levels: up ? Object.fromEntries(Object.keys(d.levels).map(k => [k, Math.max(d.levels[k] | 0, x.levels?.[k] | 0)])) : d.levels,
          ...(revMoved ? {rev} : {}) }))) { acctFlightBody=null; return accountStale(preserveAccountRecovery(body)); }
        try { dispatchEvent(new CustomEvent('pfp-group-sync', { detail: { drift, levels: up ? x.levels : null, stats: sAny ? sd : null, ...(revMoved ? {rev} : {}) } })); } catch {} }
      acctFlightBody=null; return { ok: true, account: true, shop: j };
    } catch (e) {
      if(!same())return accountStale(preserveAccountRecovery(body));
      if(e.staleCollection){if(!acctPending)acctPending=body;acctFlightBody=null;return {ok:false,status:409};}
      if (e.status===401&&legacyLogoutSyncing) { if(!acctPending)acctPending=body;acctFlightBody=null;return {ok:false,status:401,error:'Account save not acknowledged.'}; }
      if (e.status === 401) { if(!acctPending)acctPending=body;const dropped=acctDrop('You were logged out (the password was changed or the session ended). This device is back to its own save.');if(dropped)acctFlightBody=null;return {ok:false,status:401,...(!dropped?{error:'Keep this tab open and download the unsynced copy before logging in.'}:{})}; }
      if (!acctPending) acctPending = body; acctFlightBody=null; if (!acctTimer) acctTimer = setTimeout(acctFlush, 5000); return { ok: false, error: e.message, status: e.status };
    } }));
}
async function acctSyncNow(p, ms = 0) { if(!accountWriteGuard.samePage()){preserveAccountRecovery();return null;} if (p) acctPending = p; const r = acctFlush(); const o = ms ? await Promise.race([r, new Promise(res => setTimeout(() => res(null), ms))]) : await r; return o?.shop || null; }
// this device leaves the account: its own save (kept aside at login) comes back, or a fresh start on a retired key
function acctRestore() {
  clearCollectionAccount();acctFreeze(); let g = null; try { g = JSON.parse(ls.get(GUEST_KEY) || 'null'); } catch {}
  ls.set(ACCT_KEY, null); ls.set(GUEST_KEY, null); ls.set('pfp_pvp_airdrop_sent', null); claimAuth = null;
  if (g && typeof g.dk === 'string') { ls.set(DK_KEY, g.dk); ls.set(DEVICE_KEY, g.save ?? null); ls.set('pfp_name', g.name ?? null); if (g.session) ls.set(SESSION_KEY, g.session); }
  else { ls.set(DK_KEY, newDk()); ls.set(DEVICE_KEY, null); ls.set('pfp_name', null); }
}
function acctDrop(why) { if(!accountWriteGuard.samePage()||!preserveAccountRecovery(lastAccountSave||readDevice()))return false; adoptCollection(null); acctRestore(); if (why) ls.set(ACCT_NOTE_KEY, why); try { dispatchEvent(new CustomEvent('pfp-acct', { detail: { out: true, why } })); } catch {} return true; }
export const acctNote = () => { const n = ls.get(ACCT_NOTE_KEY); if (n) ls.set(ACCT_NOTE_KEY, null); return n || ''; };
// SET PASSWORD for this pirate's name (the device that owns the name). Returns { ok, name } or { ok: false, error, taken }.
export async function acctSetPassword(pw, name = ls.get('pfp_name') || '') {
  if(!accountWriteGuard.samePage())return accountStale(preserveAccountRecovery());
  if(legacyLogoutPresent())return {ok:false,error:"Recover pending logout first."};
  if (!PVP_FN_URL) return { ok: false, error: 'offline' }; if (acct()) return { ok: false, error: 'already logged in' };
  await ownerReady; const s = session(), nd = ownerAll ? null : newDk();
  if (!s && !ownerAll) await devSyncNow(readDevice(), 4000).catch(() => {}); // the server copy is current first
  const dk=deviceKey(),current=accountWriteGuard.request();if(!current())return accountStale(preserveAccountRecovery());
  try { const j = await api('acct_set', { dk, ...(nd ? { newdk: nd } : {}), name: String(name).trim().slice(0, 20), pw, profile: readDevice(), ...(s ? { token: s.token } : {}) },{receiptCurrent:current});if(!current())return accountStale(preserveAccountRecovery());
    if (j.rotated && nd) ls.set(DK_KEY, nd); claimAuth = null; // this device now uses its new key (the old one is retired)
    ls.set(GUEST_KEY, null); ls.set(ACCT_KEY, JSON.stringify({ token: j.token, name: j.name, owner: !!j.owner, expires_at: j.expires_at }));
    if(legacyRawAccount()?.token!==j.token||(j.rotated&&ls.get(DK_KEY)!==nd)||(!j.rotated&&ls.get(DK_KEY)!==dk))return {ok:false,error:'Account setup not fully stored. Keep this browser data.'};
    accountWriteGuard.adopt();lastAccountSave=readDevice();
    if (j.name && j.name !== ls.get('pfp_name')) ls.set('pfp_name', j.name); takeShop(j);
    try { dispatchEvent(new CustomEvent('pfp-acct', { detail: { set: true, name: j.name } })); } catch {}
    return { ok: true, name: j.name };
  } catch (e) { return { ok: false, error: e.message, taken: !!e.body?.taken, status: e.status }; }
}
// LOG IN on this device: keeps this device's own save aside, takes the account's save. The caller reloads the page.
export async function acctLogin(name, pw) {
  if(!accountWriteGuard.samePage())return accountStale(preserveAccountRecovery());
  if(legacyLogoutPresent())return {ok:false,error:"Recover pending logout first."};
  if (!PVP_FN_URL) return { ok: false, error: 'offline' };
  if (acct()) return { ok: false, error: 'Log out first.' };
  if(ls.get(ACCT_KEY)&&!preserveAccountRecovery(lastAccountSave||readDevice()))return {ok:false,error:'Keep this browser open and download its unsynced copy before logging in.'};
  const dk=deviceKey(),current=accountWriteGuard.request();if(!current())return accountStale(preserveAccountRecovery());
  try { const j = await api('acct_login', { dk, name: String(name || '').trim().slice(0, 20), pw },{receiptCurrent:current});if(!current())return accountStale(preserveAccountRecovery());
    acctFreeze(); // the guest's in-memory save never lands on the account (page-close save etc.): frozen until the reload
    if (!ls.get(GUEST_KEY)) ls.set(GUEST_KEY, JSON.stringify({ dk: deviceKey(), save: ls.get(DEVICE_KEY), name: ls.get('pfp_name'), session: ls.get(SESSION_KEY) }));
    ls.set(SESSION_KEY, null); // the account's save is used here (LINK WALLET again any time for the wallet's save + boost)
    takeShop(j); const p = cleanProfile({ ...j.profile, gold: j.owner ? 0 : j.profile?.gold });
    { let all; try { all = JSON.parse(ls.get(DEVICE_KEY) || '{}'); } catch { all = {}; } all.profiles = { ...(all.profiles || {}), device: { ...p, updated: Date.now() } }; ls.set(DEVICE_KEY, JSON.stringify(all)); }
    ls.set('pfp_name', j.name); ls.set(ACCT_KEY, JSON.stringify({ token: j.token, name: j.name, owner: !!j.owner, expires_at: j.expires_at }));
    signalProgressIdentityChange();
    return { ok: true, name: j.name, owner: !!j.owner };
  } catch (e) { return { ok: false, error: e.message, status: e.status }; }
}
// Explicit logout is a two-phase local operation: acknowledge latest save,
// persist the exact session commitment, and retry only that logout on ambiguity.
const LEGACY_LOGOUT_KEY='pfp_legacy_logout_v1';
let legacyLogoutFlight=null,legacyLogoutSyncing=false;
const legacyGet=key=>localStorage.getItem(key);
const legacyLogoutPresent=()=>{try{return legacyGet(LEGACY_LOGOUT_KEY)!==null}catch{return true}};
function legacyRawAccount(){try{return JSON.parse(legacyGet(ACCT_KEY)||"null")}catch{return null}}
async function legacyDigest(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function legacyLogoutScope(a,dk=legacyGet(DK_KEY)){if(typeof dk!=='string'||!a?.token)throw Error('Account identity unavailable');return legacyDigest([dk,a.token])}
const LEGACY_RESTORE_FIELDS=()=>[DEVICE_KEY,'pfp_name',SESSION_KEY,DK_KEY,ACCT_KEY,GUEST_KEY,'pfp_pvp_airdrop_sent'];
const legacyReadFields=()=>Object.fromEntries(LEGACY_RESTORE_FIELDS().map(k=>[k,legacyGet(k)]));
const legacySameFields=values=>LEGACY_RESTORE_FIELDS().every(k=>legacyGet(k)===values[k]);
async function legacyFieldHashes(values){const result={};for(const k of LEGACY_RESTORE_FIELDS())result[k]=await legacyDigest([values[k]]);return result;}
function legacyVerifiedSet(key,value){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);if(legacyGet(key)!==value)throw Error("Could not persist logout restoration. Retry.");}
function legacyGuestTarget(guestRaw,source,newKey){
 if(guestRaw!==null){
  const g=JSON.parse(guestRaw);
  if(!g||typeof g.dk!=="string"||!/^[A-Za-z0-9_-]{24,64}$/.test(g.dk)||(g.save!=null&&typeof g.save!=="string")||(g.name!=null&&typeof g.name!=="string")||(g.session!=null&&typeof g.session!=="string"))throw Error("Guest backup is unreadable; account save kept.");
  return {[DEVICE_KEY]:g.save??null,'pfp_name':g.name??null,[SESSION_KEY]:g.session||source[SESSION_KEY],[DK_KEY]:g.dk,[ACCT_KEY]:null,[GUEST_KEY]:null,'pfp_pvp_airdrop_sent':null};
 }
 if(typeof newKey!=="string"||!/^[A-Za-z0-9_-]{24,64}$/.test(newKey))throw Error("Fresh device target unavailable.");
 return {[DEVICE_KEY]:null,'pfp_name':null,[SESSION_KEY]:source[SESSION_KEY],[DK_KEY]:newKey,[ACCT_KEY]:null,[GUEST_KEY]:null,'pfp_pvp_airdrop_sent':null};
}
async function prepareLegacyRestore(mark){
 const source=legacyReadFields(),guestRaw=source[GUEST_KEY],freshDK=guestRaw===null?newDk():null;
 const target=legacyGuestTarget(guestRaw,source,freshDK),sourceHashes=await legacyFieldHashes(source),targetHashes=await legacyFieldHashes(target);
 if(!legacySameFields(source)||legacyGet(LEGACY_LOGOUT_KEY)!==JSON.stringify(mark))throw Error("Account changed during logout restoration. Saved progress kept.");
 const restore={version:2,phase:"restore",scope:mark.scope,sourceHashes,targetHashes,freshDK};
 const raw=JSON.stringify(restore);legacyVerifiedSet(LEGACY_LOGOUT_KEY,raw);
 return restore;
}
async function finishLegacyRestore(mark){
 const raw=JSON.stringify(mark),source=legacyReadFields(),current=await legacyFieldHashes(source),fields=LEGACY_RESTORE_FIELDS();
 if(mark.version!==2||mark.phase!=="restore"||!mark.sourceHashes||!mark.targetHashes||!fields.every(k=>typeof mark.sourceHashes[k]==="string"&&typeof mark.targetHashes[k]==="string"))throw Error("Logout restoration record unreadable.");
 if(!legacySameFields(source)||legacyGet(LEGACY_LOGOUT_KEY)!==raw)throw Error("Logout restoration changed. Retry.");
 if(fields.some(k=>current[k]!==mark.sourceHashes[k]&&current[k]!==mark.targetHashes[k]))throw Error("Different account state detected. Restore backup left untouched.");
 const verified=fields.every(k=>current[k]===mark.targetHashes[k]);
 if(!verified){
  // Once the guest backup has gone, only a fully verified target may finalize.
  if(source[GUEST_KEY]===null&&current[GUEST_KEY]!==mark.sourceHashes[GUEST_KEY])throw Error("Guest restoration needs recovery. Backup state kept.");
  const target=legacyGuestTarget(source[GUEST_KEY],source,mark.freshDK);
  const th=await legacyFieldHashes(target);
  // A target using the original wallet session cannot be re-derived from a
  // replaced session value. Never accept an inconsistent partial target.
  if(fields.some(k=>th[k]!==mark.targetHashes[k])||!legacySameFields(source)||legacyGet(LEGACY_LOGOUT_KEY)!==raw)throw Error("Logout target changed. Guest backup kept.");
  acctFreeze();
  // Persist and read back target profile/name/wallet/device before clearing
  // account identity. The backup stays until all target writes are verified.
  const targetFirst=[DEVICE_KEY,'pfp_name',SESSION_KEY,DK_KEY,ACCT_KEY,'pfp_pvp_airdrop_sent'];
  for(const k of targetFirst){if(legacyGet(LEGACY_LOGOUT_KEY)!==raw)throw Error('Logout restoration changed. Retry.');legacyVerifiedSet(k,target[k]);}
  if(targetFirst.some(k=>legacyGet(k)!==target[k])||legacyGet(LEGACY_LOGOUT_KEY)!==raw)throw Error('Guest restore not fully verified. Backup kept.');
  legacyVerifiedSet(GUEST_KEY,null);
 }
 const final=legacyReadFields(),fh=await legacyFieldHashes(final);
 if(!legacySameFields(final)||fields.some(k=>fh[k]!==mark.targetHashes[k])||legacyGet(LEGACY_LOGOUT_KEY)!==raw)throw Error("Logout restoration not yet verified. Retry.");
 clearCollectionAccount();acctFreeze();claimAuth=null;
 legacyVerifiedSet(LEGACY_LOGOUT_KEY,null);
 return {ok:true};
}
const logoutWait=(promise,ms)=>Promise.race([promise,new Promise(resolve=>setTimeout(()=>resolve(null),ms))]);
function recoverLegacyLogout(){
 if(legacyLogoutFlight)return legacyLogoutFlight;
 const work=async()=>{try{
   const mark=JSON.parse(legacyGet(LEGACY_LOGOUT_KEY)||"null");
   if(mark?.phase==="restore")return await finishLegacyRestore(mark);
   const a=legacyRawAccount(),dk=legacyGet(DK_KEY);
   if(!mark||mark.version!==2||mark.phase!=="logout"||!a?.token||typeof dk!=="string")return {ok:false,recovery:true,error:"Logout identity unavailable. Saved progress kept."};
   if(mark.scope!==await legacyLogoutScope(a,dk)){
    // A different confirmed local session superseded this exact logout
    // intent. Never apply old logout to the new identity. Retire only the
    // old marker, not the current account/profile.
    if(legacyRawAccount()?.token!==a.token||legacyGet(DK_KEY)!==dk)return {ok:false,recovery:true,error:"Account changed. Saved progress kept."};
    legacyVerifiedSet(LEGACY_LOGOUT_KEY,null);
    if(legacyLogoutPresent())return {ok:false,recovery:true,error:"Could not clear stale logout marker. Retry."};
    return {ok:false,recovery:false,reload:true,error:"Previous logout belonged to another session; current account kept."};
   }
   if(legacyRawAccount()?.token!==a.token||legacyGet(DK_KEY)!==dk)return {ok:false,recovery:true,error:"Account changed. Saved progress kept."};
   const r=await logoutWait(api('acct_logout',{dk,acct:a.token}),5000);
   if(r?.ok!==true||r.loggedOut!==true)return {ok:false,recovery:true,error:"Logout not confirmed. Retry before playing; progress saved."};
   if(legacyRawAccount()?.token!==a.token||legacyGet(DK_KEY)!==dk)return {ok:false,recovery:true,error:"Account changed. Saved progress kept."};
   const restore=await prepareLegacyRestore(mark);return await finishLegacyRestore(restore);
 }catch(e){return {ok:false,recovery:true,error:"Logout not confirmed. Retry before playing; progress saved."}}};
 legacyLogoutFlight=work().finally(()=>{legacyLogoutFlight=null});return legacyLogoutFlight;
}
export async function acctLogout(){
 if(legacyLogoutPresent())return recoverLegacyLogout();
 if(!accountWriteGuard.samePage())return accountStale(preserveAccountRecovery());
 const a=acct();if(!a)return {ok:true};
 if(legacyLogoutSyncing)return {ok:false,error:"Still syncing progress. Retry shortly."};
 legacyLogoutSyncing=true;let syncChain=null;
 try{dispatchEvent(new CustomEvent('pfp-save-now'));}catch{}
 if(!a.owner){
  syncChain=acctFlush();const save=syncChain.finally(()=>{legacyLogoutSyncing=false});
  let r;try{r=await logoutWait(save,4000)}catch{}
  if(r?.ok!==true||!Number.isSafeInteger(r.shop?.acct?.gold)||r.shop.acct.pend!==0||acctPending||devChain!==syncChain)return {ok:false,error:"Progress not fully synced. Wait a moment and retry logout."};
 }else legacyLogoutSyncing=false;
 try{
  const current=acct();if(!current||current.token!==a.token)return {ok:false,error:"Account changed; saved progress kept."};
  const dk=legacyGet(DK_KEY),scope=await legacyLogoutScope(a,dk);if(!a.owner&&(acctPending||devChain!==syncChain))return {ok:false,error:"Progress changed; retry logout."};
  if(acct()?.token!==a.token||legacyGet(DK_KEY)!==dk||legacyLogoutPresent())return {ok:false,error:"Account changed; retry logout."};
  const raw=JSON.stringify({scope,version:2,phase:"logout"});legacyVerifiedSet(LEGACY_LOGOUT_KEY,raw);if(legacyGet(LEGACY_LOGOUT_KEY)!==raw)return {ok:false,error:"Could not preserve logout state. Retry."};
  acctFreeze();return recoverLegacyLogout();
 }catch(e){return {ok:false,error:"Could not preserve logout state. Retry."}}
}
export async function acctChangePassword(old, pw) {
  if(legacyLogoutPresent())return {ok:false,error:"Recover pending logout first."};
  const a = acct(); if (!a) return { ok: false, error: 'Logged out. Log in again.' };
  const dk=deviceKey(),current=accountWriteGuard.request();if(!current())return accountStale(preserveAccountRecovery());
  try { const j = await api('acct_change', { dk, acct: a.token, old, pw },{receiptCurrent:current});if(!current())return accountStale(preserveAccountRecovery()); return { ok: true, loggedOut: j.logged_out | 0 }; }
  catch (e) { if(!current())return accountStale(preserveAccountRecovery()); if (e.status === 401 && /log in/i.test(e.message)) acctDrop(''); return { ok: false, error: e.message, status: e.status }; }
}
// the session is still alive (owner devices and page start): 401 = logged out elsewhere (password changed)
export async function acctCheck() { if(legacyLogoutPresent()){const r=await recoverLegacyLogout();if(r.ok||r.reload){location.reload();return r;}return r;} const a = acct(); if (!a || !PVP_FN_URL) return null;
  if(!accountWriteGuard.samePage()){preserveAccountRecovery();return null;} if (!a.owner) return acctSyncNow(null, 5000);
  const dk=deviceKey(),current=accountWriteGuard.request();if(!current())return null;
  try { const j = await api('acct_sync', { dk, acct: a.token },{receiptCurrent:current});if(!current())return null; if (j.expires_at) ls.set(ACCT_KEY, JSON.stringify({ ...a, expires_at: j.expires_at })); return j; }
  catch (e) { if(!current()){preserveAccountRecovery();return null;} if (e.status === 401) acctDrop('You were logged out (the password was changed or the session ended). This device is back to its own save.'); return null; } }
// Local-only file download. No API call, storage write, or restore path.
export function exportLocalProgress(){
 try{
  if(acctFrozen)throw Error('Account switch pending. Keep this browser open and retry after it is confirmed.');
  if(!accountWriteGuard.samePage())throw Error('Account changed. Use DOWNLOAD UNCONFIRMED COPY for this tab’s previous progress.');
  const copy=localProgressCopy(localStorage,{levels:UPGRADES.map(u=>u.id),skins:['classic',...PVP_SKIN_TIERS.map(t=>t.id),...PVP_UNLOCK_SKINS.map(t=>t.id)],gearSlots:GEAR_SLOTS,build:BUILD_VERSION});
  const file=new Blob([JSON.stringify(copy,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download='pumpfun-pirates-local-progress-copy.json';
  try{document.body.append(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  return {ok:true,omittedFields:copy.omittedFields};
 }catch(e){return {ok:false,error:e.message||'Local copy unavailable. Keep this browser data.'};}
}
function exportAccountRecovery(){try{const copy=recoveryReference();if(!copy)throw Error('No unsynced local copy is available in this tab.');const file=new Blob([JSON.stringify(copy,null,2)],{type:'application/json'}),url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download='pumpfun-pirates-unconfirmed-copy.json';try{document.body.append(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}return {ok:true};}catch(e){return {ok:false,error:e.message};}}
window.PFP_ACCT = { exportLocalProgress, exportAccountRecovery, hasAccountRecovery:()=>!!recoveryReference(), info: accountInfo, setPassword: acctSetPassword, login: acctLogin, logout: acctLogout, changePassword: acctChangePassword, check: acctCheck, note: acctNote, takenByAccount };
window.PFP_PVP_SAVE = { prestigeLevel, checkName, renameEverywhere, loadProfile, saveProfile, linkWallet, walletSession, signOut, kd, readDevice, harborEquippedSkinId, claimKill, fetchKillsTop, clearKillsTopCache, fetchMe };

// [terrain-edit] the island's height deltas (pvp function): load = anyone (+ whether YOU are the owner, decided by the server); put = owner only
const ident = () => { const s = session(); return s ? { token: s.token } : { dk: deviceKey() }; };
// [cache-queue] `have` = the etag of the copy this device already holds: an unchanged island answers { same: true } (~100 B instead of ~100 KB)
export async function terrainLoad(have = null) { if (!PVP_FN_URL) return null; await ownerReady;const same=captureInventoryOwner();if(!same())return null;
  try { return await api('terrain_get', { ...ident(), ...(typeof have === 'string' && /^(?:[a-f0-9]{16,64}|o[a-f0-9]{15,63})$/.test(have) ? { have } : {}) },{receiptCurrent:same}); } catch { return null; } }
export async function terrainSave(cells, rev, pieces = {}, paint = undefined) { if (!PVP_FN_URL) return { ok: false, error: 'offline' };const same=captureInventoryOwner();await ownerReady;if(!same())return {ok:false,error:'identity_changed'};
  try { return await api('terrain_put', { ...ident(), cells, pieces, rev, ...(paint ? { paint } : {}) },{receiptCurrent:same}); } catch (e) { return { ok: false, status: e.status, error: e.message, body: e.body }; } }
// [sims-build] owner "describe a room": the pvp action parses the words into kit pieces (roomGen.ts); null = not deployed / offline
export async function roomGenApi(text, at, y, door) { if (!PVP_FN_URL) return null; try { return await api('admin_room_gen', { ...ident(), text: String(text || '').slice(0, 200), at, y, door }); } catch (e) { return { ok: false, status: e.status, error: e.message }; } }
// Read-only account XP. Never create a guest identity or import browser receipts here.
const progressReads = new Map();
let progressOwner = null, progressGeneration = 0;
function invalidateProgress() {
  progressOwner = null;
  progressGeneration++;
  progressReads.clear();
}
function signalProgressIdentityChange() {
  observeWalletSaveIdentity();
  if(serverCollectionScope!==null&&serverCollectionScope!==equipIdentity())clearCollectionAccount();
  invalidateProgress();
  clearAuraProof();
  try { dispatchEvent(new Event('pfp-xp-identity')); } catch {}
}
function signalProgressRefresh() {
  invalidateProgress();
  try { dispatchEvent(new Event('pfp-xp-refresh')); } catch {}
}
addEventListener('pfp-acct', signalProgressIdentityChange);
addEventListener('storage', e => {
  if ((!e.key||e.key===DK_KEY||e.key===ACCT_KEY)&&!acctFrozen&&!accountWriteGuard.samePage())preserveAccountRecovery();
  if (!e.key || e.key === SESSION_KEY || e.key === DK_KEY || e.key === 'pfp_acct_v1') signalProgressIdentityChange();
});
function progressIdentity() {
  const signed = session(), existing = ls.get(DK_KEY);
  return signed ? { token: signed.token } : existing ? { dk: existing } : null;
}
export async function readPlayerProgress({ board = false } = {}) {
  if (!PVP_FN_URL) return null;
  const id = progressIdentity(), key = id?.token ? 'token:' + id.token : id?.dk ? 'dk:' + id.dk : null;
  if (progressOwner !== key) {
    invalidateProgress();
    progressOwner = key;
  }
  if (!key) return null;
  const cacheKey = board ? 'board' : 'level';
  const now = performance.now(), cached = progressReads.get(cacheKey);
  if (cached && (cached.pending || now - cached.at < 60000)) return cached.result;
  const generation = progressGeneration;
  const entry = { at: now, name: ls.get('pfp_name'), pending: true, result: null };
  progressReads.set(cacheKey, entry);
  const currentOwner = () => {
    const current = progressIdentity();
    const currentKey = current?.token ? 'token:' + current.token : current?.dk ? 'dk:' + current.dk : null;
    return generation === progressGeneration && progressOwner === key && currentKey === key;
  };
  const request = () => api('player_progress', { ...id, board, ...(board ? { limit: 50 } : {}) }).catch(() => null);
  // The board response already contains exactly the same signed self XP
  // fields. Only share from a fresh board in this identity/generation, never
  // turn a board failure into a level failure or extend the board's TTL.
  const rich = !board && progressReads.get('board');
  const reuse = rich && rich.name === entry.name && (rich.pending || now - rich.at < 60000);
  entry.result = (reuse ? rich.result.then(r => {
    if (!currentOwner()) return null;
    if (r?.ok === true && rich.name === ls.get('pfp_name')) { entry.at = rich.at; return { ...r, board: [] }; }
    entry.at = performance.now();
    return request();
  }) : request()).then(r => currentOwner() ? r : null).finally(() => { entry.pending = false; });
  return entry.result;
}
// [inventory] migration 036: one call for every inventory / shop / gift / Marketplace action. The SERVER decides everything (what you
// hold, prices, the sell multiplier, recipients); this only carries the request. inv_pot = the owner's sales landing on his save.
export const localOwnerAura=createOwnerAuraPreview({
 verify:()=>invApi('admin_status'),capture:captureInventoryOwner,hasWallet:()=>!!walletSession(),
 // Admin-only, private tint fallback for a linked owner without held NFT proof.
 // The same owner status and identity-capture gate still applies.
 allowLinkedPreview:()=>{const wallet=walletSession()?.wallet;return !!wallet&&auraProof(wallet)!=='held';},
 notify:()=>globalThis.dispatchEvent?.(new Event('pfp-owner-aura-preview')),
});
addEventListener('pfp-xp-identity',localOwnerAura.clear);
// Contract state is never inferred from a stale inventory receipt or old API.
async function gunsmithLocalKey(same,scope){
 const s=session(),dk=ls.get(DK_KEY);
 if(!same()||(!s?.wallet&&!dk)||!scope)return null;
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pfp-gunsmith2:'+(s?.wallet?'wallet:'+s.wallet:'device:'+dk)+':'+scope)));
 return same()?'pfp_gunsmith_order_v2:'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(''):null;
}
export async function gunsmithState(){
 const same=captureInventoryOwner();
 let st=gunsmithView(await invApi('gunsmith_state_v2',{contract:2}));
 if(!same())return gunsmithView(null);
 try{
  const key=await gunsmithLocalKey(same,st.scope);
  if(await recoverGunsmithIntent({storage:localStorage,key,scope:st.scope,current:same,read:b=>invApi('gunsmith_receipt_v2',b)}))st=gunsmithView(await invApi('gunsmith_state_v2',{contract:2}));
 }catch{}
 return same()?st:gunsmithView(null);
}
export async function gunsmithOrder(intent){
 const same=captureInventoryOwner();
 try{
  const key=await gunsmithLocalKey(same,intent.scope);
  return await gunsmithIntent({storage:localStorage,key,intent,current:same,send:b=>invApi('gunsmith_order_v2',b)});
 }catch{return {ok:false,error:'could not save order'};}
}

// Generic retail joins existing profile/full inventory. A pending receipt is
// stored in the same local envelope as progress before issuing any debit.
// While pending, ordinary outgoing saves cannot replay the pre-purchase gold.
function retailEnvelope(){try{return JSON.parse(ls.get(DEVICE_KEY)||'{}');}catch{return null;}}
function retailPending(){return retailEnvelope()?.retailPending||null;}
async function retailScope(){
 const same=captureInventoryOwner(),signed=session(),a=acct(),dk=ls.get(DK_KEY);
 const seed=signed?.wallet?'wallet:'+signed.wallet:dk?'device:'+dk+'|'+String(a?.name||'').toLowerCase():null;
 if(!seed||!same())return null;
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pfp-retail-v1:'+seed)));
 return same()?Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join(''):null;
}
async function retailApi(action,body={},timeout=6500){
 const same=captureInventoryOwner();await ownerReady;if(!same()||!PVP_FN_URL)return null;
 const signed=session(),a=acct(),url=PVP_FN_URL.replace(/\/pvp$/,'/retail');
 if(url===PVP_FN_URL)return null;
 try{
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);let r;try{r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_ANON_KEY},signal:ctrl.signal,body:JSON.stringify({action,...body,...(signed?{token:signed.token}:{dk:deviceKey(),...(a?{acct:a.token}:{})})})});}finally{clearTimeout(timer);}
 const j=await r.json();return same()?j:null;
 }catch{return null;}
}
export const retailState=()=>retailApi('state');
export const foodEat=body=>retailApi('eat',body);
export const forgeScope=()=>retailScope();
export const forgeState=async()=>{const r=await retailApi('forge_state_v2');return r?.ok===true?r:retailApi('forge_state');};
export const treasureAccessoryPreference=body=>retailApi('treasure_accessory',body);
export const forgeCraft=body=>retailApi('forge_craft',body);
async function retailChestReceipt(kind,ref){
 if(!validChestRef(kind,ref))return [];
 return chestSupplement(kind,ref,await retailApi('chest',{kind,ref},1800));
}
function updateRetailEnvelope(guard,edit){
 const raw=ls.get(DEVICE_KEY),all=retailEnvelope();if(!all||!guard()||ls.get(DEVICE_KEY)!==raw)return false;
 if(!edit(all))return false;
 const next=JSON.stringify(all);ls.set(DEVICE_KEY,next);return guard()&&ls.get(DEVICE_KEY)===next;
}
function finalizeRetailPending(pending,receipt,current){
 const same=captureInventoryOwner(),next=planRetailReceipt(pending,receipt,current);
 if(!next)return null;const guard=()=>same()&&accountWriteGuard.samePage();
 const ok=updateRetailEnvelope(guard,all=>{
  if(all.retailPending?.requestId!==pending.requestId||!sameRetailBaseline(cleanProfile(all.profiles?.device),current))return false;
  all.profiles=all.profiles||{};all.profiles.device={...cleanProfile(next),updated:Date.now()};delete all.retailPending;return true;
 });
 if(!ok)return null;
 // Already committed on the server. Rebase old save lanes without a second
 // credit/debit; group and account profiles have their original balances.
 if(group){gEpoch++;group.base=next.gold;if(gPending)gPending.gold=next.gold;}
 if(!receipt.owner)shop.rev=next.rev;
 shopGold=next.gold;lastAccountSave=JSON.parse(JSON.stringify({...next,updated:Date.now()}));
 return next;
}
async function recoverRetailEntry(){
 const pending=retailPending(),scope=await retailScope();if(!pending)return true;
 if(!scope||scope!==pending.scope)return false;
 let r=await retailApi('receipt',{requestId:pending.requestId});
 if(r?.ok!==true&&r?.terminal===true&&r.why==='receipt_missing')
   r=await retailApi('order',{requestId:pending.requestId,op:pending.op,gold:pending.before.gold,rev:pending.before.rev});
 if(r?.ok===true)return !!finalizeRetailPending(pending,r,readDevice());
 if(r?.terminal===true&&['stale_save','not_enough_gold','missing_supplies','stale_tier','not_for_sale','shop_closed','inventory_full','account_save_pending'].includes(r.why)){
  const same=captureInventoryOwner();return updateRetailEnvelope(same,all=>{if(all.retailPending?.requestId!==pending.requestId)return false;delete all.retailPending;return true;});
 }
 return false;
}
let retailBusy=false;
export async function retailOrder(op,current,flush){
 if(retailBusy)return {ok:false,error:'busy'};
 retailBusy=true;const same=captureInventoryOwner();try{
  let pending=retailPending(),scope=await retailScope();if(!scope||!same())return {ok:false,error:'identity_changed'};
  if(pending){
   if(scope!==pending.scope||JSON.stringify(op)!==JSON.stringify(pending.op))return {ok:false,error:'recover original order first'};
  }else{
   const saved=await flush();if(!same()||saved?.ok!==true)return {ok:false,error:'save not confirmed'};
   const base=current();const state=await retailState();
   if(!same()||state?.enabled!==true||state.gold!==base.gold||(!state.owner&&state.rev!==base.rev)||!sameRetailBaseline(base,readDevice()))return {ok:false,error:'save not confirmed'};
   // After the save drain, atomically retain the immutable operation and
   // exact profile baseline. No network call on failed storage.
   pending={scope,requestId:crypto.randomUUID(),op,before:{gold:base.gold,rev:base.rev,prestige:base.prestige,levels:base.levels}};
   const stored=updateRetailEnvelope(same,all=>{if(all.retailPending||!sameRetailBaseline(cleanProfile(all.profiles?.device),base))return false;all.retailPending=pending;return true;});
   if(!stored)return {ok:false,error:'could not preserve purchase request'};
  }
  const r=await retailApi('order',{requestId:pending.requestId,op:pending.op,gold:pending.before.gold,rev:pending.before.rev});
  if(!same())return {ok:false,error:'identity_changed'};
  if(r?.ok===true){const next=finalizeRetailPending(pending,r,current());return next?{...r,next}:{ok:false,error:'receipt pending recovery'};}
  if(r?.terminal===true&&['stale_save','not_enough_gold','missing_supplies','stale_tier','not_for_sale','shop_closed','inventory_full','account_save_pending'].includes(r.why))updateRetailEnvelope(same,all=>{if(all.retailPending?.requestId!==pending.requestId)return false;delete all.retailPending;return true;});
  return r||{ok:false,error:'receipt pending; recover original purchase'};
 }finally{retailBusy=false;}
}
export function retailPendingOp(){return retailPending()?.op||null;}

export async function invApi(action, body = {}) {
  if (!PVP_FN_URL) return { ok: false, error: 'offline' };
  const same=captureInventoryOwner(), stale={ok:false,error:'identity_changed'};
  await ownerReady;
  if(!same())return stale;
  const s = session(), { action: subAct, ...rest } = body || {};
  const needsAdminAccount = ['raid_join_v1','raid_leave_v1','admin_raid_start_v1','admin_raid_stop_v1','raid_reward_v1','raid_reward_inbox_v1','raid_result_v1','admin_raid_role_probe_v1'].includes(action)||action==='admin_account_online_moderation_v1'||action==='gunsmith_order_v2'||action==='gunsmith_state_v2'||action==='gunsmith_receipt_v2'||action==='admin_weapon_upgrade'||action==='admin_parrot_upgrade'||(action==='admin_pocket_take'&&typeof rest.item==='string'&&rest.item.startsWith('wpn:musket:'))||(action==='admin_world_put'&&Object.keys(rest.set||{}).some(k=>['!pop_density_land','!pop_density_residents','!pop_density_marine','!hud_minimap','!crew_ashore'].includes(k)));
  const directObjective=(action==='isl_crate'||action==='isl_horde')&&rest.paymentVersion==='direct-v1';
  if(directObjective&&directObjectiveEligible()!==true)return {ok:false,status:409,error:'direct objective unavailable'};
  const adminAccount = (needsAdminAccount||directObjective&&acct()?.owner)&&!s ? acct()?.token : null;
  try {
    const r=await api(action, { ...(s ? { token: s.token } : { dk: deviceKey() }), ...(subAct != null && rest.subAction == null ? { subAction: subAct } : {}), ...rest, ...(action==='inv_state'?{mapPoolRevision:2}:{}), ...(adminAccount?{acct:adminAccount}:{}) },
      {receiptCurrent:same});
    if(!same())return stale;
    // The pulse bus publishes only ok:true replies. A verified moderation
    // refusal must eject through the actual transport before that filtering.
    if(action==='raid_reward_v1'&&r?.ok===true&&r.protocol==='thorn_raid_reward_v1')signalProgressRefresh();
    if(action==='pulse'&&r?.banned===true&&r.state==='banned')globalThis.dispatchEvent?.(new Event('pfp-account-online-ban'));
    if(r?.ok===true){
      const kind=action==='deep_treasure_claim'&&r.site===rest.site?'wreck':action==='inv_ruin_chest'?'ruin':null;
      if(kind){const items=await retailChestReceipt(kind,kind==='wreck'?r.receipt:rest.spot);if(!same())return stale;if(items.length)return {...r,retailItems:items};}
    }
    return r;
  }catch(e){return same()?{...((action==='admin_raid_role_probe_v1'||action==='raid_reward_v1'||action==='deep_treasure_claim'||action==='gunsmith_state_v2'||action==='gunsmith_order_v2'||action==='gunsmith_receipt_v2')&&e.body?e.body:{}),ok:false,error:e.message,status:e.status}:stale;}
}

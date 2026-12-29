import { restorePadFocus } from './gamepad.js';
import {createRaidProbe} from './dock/raidProbe.js';
import { formatGoldAmount } from './goldFormat.js';
import { itemIconHtml } from './inventory/itemIcon.js';
// PUMPFUN PIRATES · [admin-menu] BANKSY's owner-only ADMIN MENU (t1700u / t1701u / t1702u). Kill switch: &admin=0.
//   ⚙ SETTINGS > 👑 ADMIN MENU (owner only; nothing on the HUD, nothing in the DOM for anyone else) or F8 opens #pfp-admin:
//   🕊️ NOCLIP (fly through everything on foot, glide through rocks at sea; menu toggle) · ⚡ GOD MODE · 👻 INVISIBLE (ghost cloak) · 👁️ 3D ESP +
//   LIVE PLAYERS (TP · ❄️ FREEZE · 🎒 POCKETS: take / slip in items + gold).
// SECURITY: the panel mounts only when the SERVER says owner (admin_status -> owner: true; every owner action is re-checked server-side
// and returns 403 otherwise). URL params never unlock it on the live hosts; ?banksy=1 works on 127.0.0.1 / localhost only (tests).
// FREEZE / POCKETS live on the server (migration 045 + supabase/functions/pvp/admin.ts). The Realtime 'adm' poke only makes the target
// re-ask the server (admin_my_state / its inventory): a peer broadcast can never freeze anyone or move an item.
// Every player loads the small client half (presence heartbeat, the poke, the frozen lock + banner, icy tint on frozen pirates).
import { IS_PROD_HOST, DEV } from './env.js';
import { escHtml, isNetId } from './safe.js';
import { ADM, MOVEMENT_SPEEDS, cleanPersonalAdmin, readPersonalAdmin, writePersonalAdmin } from './adminState.js';
import { AURA_COLORS, auraPreference, auraProof, setAuraPreference } from './collectionAuthority.js';
import { ownerFootSkin,setOwnerFootSkin } from './onfoot/skinChoice.js';
import { invApi, ownerReady, ownerAllSkins, accountInfo, walletSession, shopCache, localOwnerAura, captureInventoryOwner, adminPreferenceScope } from './pvpSave.js';
import { FISH, VALUABLES, GUN_ITEMS, WEAPON_BASES, WEAPON_TIERS, itemInfo, RARITY_COLOR } from './inventory/catalog.js';
import { giveCatalog, spawnCatalog, maxKeyOf, nextKeyOf, mapExclusive, relicSelfSpawnAllowed, spawnQuantity, filterSpawnCatalog } from './adminSpawn.js'; // [admin-spawn t2149u]
import { placeBody } from './onfoot/physics.js';
import { createWorldAdmin, WORLD_CSS } from './adminWorld.js'; // [v346] ☀️ TIME & WEATHER + 🧱 COLLISIONS (t1819u / t1820u)
import { ADMIN_BEAT_MS, tabHidden } from './pollScale.js'; // [scale] Fix 2: presence 30 s, hidden tab quiet
import { getPulse } from './pulse.js'; // [scale-free] presence beat rides the shared pulse

// ---------------- pure helpers (tests/adminMenu.test.mjs) ----------------
export const ADMIN_ON = typeof location === 'undefined' || !/[?&]admin=0(&|$)/.test(location.search);
// the ONLY ways in: the server said owner, or a local dev server with ?banksy=1 (never on the live hosts)
export function adminUnlocked({ serverOwner = false, prodHost = IS_PROD_HOST, search = (typeof location !== 'undefined' ? location.search : '') } = {}) {
  return serverOwner === true || (!prodHost && /[?&]banksy=1(&|$)/.test(search));
}
export const NOCLIP = { speed: 9, boost: 2, up: 7 };
export const SPEEDS = [1, 2.5, 5];
// One noclip frame follows the on-foot camera's actual yaw and pitch.
// Explicit altitude controls override pitch-driven gain/loss but leave travel active.
export function noclipStep(w, keys, dt, mul = 1, joy = null, pad = null) {
  const K = keys || {}; let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), s = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0);
  const stick=pad&&Math.hypot(pad.x,pad.y)>.001?pad:
    joy?.on&&Math.hypot(joy.x,joy.y)>.12?joy:null;
  if(stick){f=-stick.y;s=stick.x;}
  const throttle=Math.min(1,Math.hypot(f,s));
  const up = Math.max(-1,Math.min(1,(K.Space ? 1 : 0) - (K.KeyC ? 1 : 0)+(pad?.up||0)));
  const boost = K.ShiftLeft || K.ShiftRight || pad?.boost ? NOCLIP.boost : 1, v = NOCLIP.speed * mul * boost * throttle;
  const p = Number.isFinite(w.pitch)?w.pitch:0, cp = Math.cos(p), sy = Math.sin(w.camYaw), cy = Math.cos(w.camYaw);
  const fwd = [sy * cp, -Math.sin(p), cy * cp], right = [-cy, 0, sy];
  let dx = fwd[0] * f + right[0] * s, dy = fwd[1] * f, dz = fwd[2] * f + right[2] * s; const n = Math.hypot(dx, dy, dz);
  if (n > 1e-6) { dx /= n; dy /= n; dz /= n; w.x += dx * v * dt; if(!up)w.y += dy * v * dt; w.z += dz * v * dt; w.yaw = Math.atan2(dx, dz); w.speed = Math.min(9.6, v); } else w.speed = 0;
  w.y += up * NOCLIP.up * mul * boost * dt;
  w.y = Math.max(-40, Math.min(400, w.y));
  return w;
}
export const landY = (y, groundY) => Math.max(y, groundY);
// where a TP puts you next to a target (on foot: 1.8 m off, facing them; at sea: alongside their ship)
export function tpSpot(t, foot = true) {
  if (foot) { const x = t.x + 1.8, z = t.z + 1.8; return { x, z, yaw: Math.atan2(t.x - x, t.z - z), foot: true }; }
  return { x: t.x + 18, z: t.z + 18, yaw: Math.atan2(t.x - (t.x + 18), t.z - (t.z + 18)), foot: false };
}
export const dist2d = (a, b) => Math.hypot((a?.x || 0) - (b?.x || 0), (a?.z || 0) - (b?.z || 0));
// ESP tag text (HTML-escaped)
export function espLabel(p, me) {
  const d = Math.round(dist2d(p, me)), hp = Number.isFinite(p.hp) ? ` · ${Math.round(p.hp)} HP` : '';
  return `${escHtml(p.name || 'PIRATE')} · ${escHtml(p.mode || '')}${hp} · ${d} m${p.frozen ? ' · ❄️ FROZEN' : ''}`;
}
// project a world point to screen pixels with a three.js camera (null = behind the camera)
export function toScreen(camera, x, y, z, W, H, V) {
  const v = V || new camera.position.constructor(); v.set(x, y, z).project(camera);
  if (v.z > 1 || v.z < -1) return null; return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
}
export { giveCatalog } from './adminSpawn.js';
export const itemLabel = (key) => { const i = itemInfo(key); return i ? `${i.icon || ''} ${i.name}` : String(key); };
// the target client: what the server said about ME
export function applyMyState(st, now = Date.now()) {
  const until = st?.until ? Date.parse(st.until) : 0;
  ADM.frozen = !!st?.frozen && (!until || until > now); ADM.frozenUntil = ADM.frozen ? (until || now + 600000) : 0; return ADM.frozen;
}
// frozen: every input that moves the pirate / ship is zeroed (the walker hook + main.js shipLocked do the rest)
export function frozenLock(w, ship) {
  if (w) { w.speed = 0; w.jumpQ = false; w.vy = 0; if (w.joy) { w.joy.x = 0; w.joy.y = 0; } }
  if (ship) { ship.speed = 0; ship.turn = 0; ship.sail = 0; }
}

// ---------------- runtime ----------------
const CSS = `
#pfp-admin{position:fixed;right:14px;top:calc(var(--safe-t,0px) + 64px);z-index:90;width:360px;max-height:calc(100vh - 90px);display:none;flex-direction:column;
  background:linear-gradient(160deg,#141210,#07070a 70%);border:2px solid #d9a93c;border-radius:16px;box-shadow:0 10px 40px #000c,0 0 0 1px #000 inset,0 0 24px #d9a93c33;color:#f3e3b5;font:13px/1.3 system-ui,sans-serif;overflow:hidden}
#pfp-admin.on{display:flex}
#pfp-admin .hd{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:move;background:linear-gradient(90deg,#2a1f0c,#120d05);border-bottom:1px solid #d9a93c66;user-select:none}
#pfp-admin .hd b{font:22px 'Just Another Hand',cursive;letter-spacing:.08em;color:#ffd36b;flex:1}
#pfp-admin .hd button{background:none;border:1px solid #d9a93c88;color:#ffd36b;border-radius:8px;width:26px;height:24px;cursor:pointer}
#pfp-admin .bd{overflow:auto;padding:8px 10px 10px}
#pfp-admin.min .bd{display:none}
#pfp-admin .pw{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#pfp-admin .pw button,#pfp-admin .act{font:600 12px system-ui,sans-serif;letter-spacing:.03em;padding:8px 6px;border-radius:10px;border:1px solid #d9a93c77;background:#1b1712;color:#f3e3b5;cursor:pointer}
#pfp-admin .pw button.on{background:linear-gradient(#ffd36b,#c78d1c);color:#161007;border-color:#fff1c4;box-shadow:0 0 12px #ffd36b88}
#pfp-admin .spd{display:flex;gap:4px;align-items:center;margin:6px 0 2px;font-size:12px;color:#cdb98a}
#pfp-admin .spd button{flex:1;font:600 12px system-ui,sans-serif;padding:4px;border-radius:8px;border:1px solid #d9a93c55;background:#15120e;color:#f3e3b5;cursor:pointer}
#pfp-admin .spd button.on{background:#d9a93c;color:#161007}
#pfp-admin .spd-label{min-width:78px;white-space:nowrap}
#pfp-admin .spd[data-movement] button{min-height:32px}
@media(max-width:600px),(pointer:coarse){#pfp-admin .spd[data-movement] button{min-height:44px}}
#pfp-admin .pills{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0 2px;min-height:18px}
#pfp-admin .pill{font-size:11px;padding:2px 8px;border-radius:999px;background:#0e2a2e;border:1px solid #63e6f0;color:#a8f6ff}
#pfp-admin h4{margin:10px 0 4px;font:600 11px system-ui;letter-spacing:.14em;color:#d9a93c;display:flex;justify-content:space-between;align-items:center}
#pfp-admin h4 button{font-size:11px;padding:2px 8px;border-radius:8px;border:1px solid #d9a93c66;background:#15120e;color:#f3e3b5;cursor:pointer}
#pfp-admin .pl{display:grid;grid-template-columns:1fr auto;gap:4px;padding:6px;border-radius:10px;background:#ffffff08;margin-bottom:4px;border:1px solid #ffffff10}
#pfp-admin .pl .n{font-weight:700;color:#fff3d0}
#pfp-admin .pl .m{font-size:11px;color:#bba77a}
#pfp-admin .pl .bt{display:flex;gap:4px;align-items:center}
#pfp-admin .pl .bt button{font:600 11px system-ui;padding:4px 7px;border-radius:8px;border:1px solid #d9a93c66;background:#1b1712;color:#f3e3b5;cursor:pointer}
#pfp-admin .pl .bt button.fz{border-color:#63e6f0;color:#a8f6ff}
#pfp-admin .pl .bt button[disabled]{opacity:.4;cursor:default}
#pfp-admin .pl.frozen{border-color:#63e6f0;background:#0e2a2e55}
#pfp-admin .empty{font-size:12px;color:#9c8b66;padding:6px}
#pfp-admin .pk{margin-top:8px;border:1px solid #d9a93c66;border-radius:12px;padding:8px;background:#0c0b09}
#pfp-admin .pk .ph{display:flex;justify-content:space-between;align-items:center;font-weight:700;color:#ffd36b;margin-bottom:6px}
#pfp-admin .pk .ph button{font-size:11px;border-radius:8px;border:1px solid #d9a93c66;background:#15120e;color:#f3e3b5;padding:2px 8px;cursor:pointer}
#pfp-admin .it{display:flex;align-items:center;gap:6px;padding:4px 2px;border-bottom:1px solid #ffffff0d}
#pfp-admin .it .q{min-width:28px;text-align:right;color:#fff;font-weight:700}
#pfp-admin .it .nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pfp-admin .it .rb{font-size:10px;padding:1px 5px;border-radius:6px;border:1px solid currentColor}
#pfp-admin .it button{font:600 10px system-ui;padding:3px 6px;border-radius:7px;border:1px solid #d9a93c66;background:#1b1712;color:#f3e3b5;cursor:pointer}
#pfp-admin .give{display:grid;grid-template-columns:1fr 54px;gap:4px;margin-top:6px}
#pfp-admin .give input,#pfp-admin .give select{background:#15120e;color:#f3e3b5;border:1px solid #d9a93c55;border-radius:8px;padding:5px;font:12px system-ui;min-width:0}
#pfp-admin .give .full{grid-column:1 / -1}
#pfp-admin .give .row{grid-column:1 / -1;display:flex;gap:4px}
#pfp-admin .give .row button{flex:1}
#pfp-admin{box-sizing:border-box;width:min(434px,calc(100vw - 28px));max-height:calc(100vh - 82px - var(--safe-t,0px) - var(--safe-b,0px));max-height:calc(100dvh - 82px - var(--safe-t,0px) - var(--safe-b,0px))}
#pfp-admin .hd{flex:none;padding:10px 12px;background:linear-gradient(110deg,#30240e,#171410)}
#pfp-admin .hd b{font:700 17px Georgia,serif}
#pfp-admin .hd button{width:36px;height:34px}
#pfp-admin .bd{min-height:0;padding:10px 12px 14px;overscroll-behavior:contain;touch-action:pan-y}
#pfp-admin .adm-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;flex:none;background:#12110f;padding:6px 9px;border-bottom:1px solid #d9a93c40}
#pfp-admin.min .adm-tabs,#pfp-admin [hidden]{display:none!important}
#pfp-admin .adm-tabs button{border:1px solid transparent;border-radius:8px;padding:7px 1px;background:none;color:#deceaa;font:600 12px system-ui;cursor:pointer;min-height:36px}
#pfp-admin .adm-tabs button[aria-selected="true"]{background:#31270f;border-color:#d9a93c88;color:#ffe498}
#pfp-admin .ros:focus-visible,#pfp-admin button:focus-visible,#pfp-admin input:focus-visible,#pfp-admin select:focus-visible{outline:2px solid var(--action-focus);outline-offset:2px}
#pfp-admin .adm-shoplinks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:6px 0 12px}
#pfp-admin .adm-shoplinks button{white-space:normal;overflow-wrap:anywhere;min-height:40px}
#pfp-admin .adm-note{margin:8px 0 3px;padding:8px 10px;border-left:2px solid #d9a93c77;background:#2a231a;color:#e1d0ac;font:12px/1.4 system-ui}
#pfp-admin .tw .season{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0 8px}
#pfp-admin .tw .weather-scope{color:#addce2;font-size:12px;line-height:1.4;margin:0 0 6px}
#pfp-admin .tw .badge,#pfp-admin .tw .sl input{min-width:0}
#pfp-admin .pl .n,#pfp-admin .pl .m{overflow-wrap:anywhere}
@media(max-width:600px),(pointer:coarse){
  #pfp-admin{left:max(8px,var(--safe-l,0px))!important;right:max(8px,var(--safe-r,0px))!important;top:calc(var(--safe-t,0px) + 8px)!important;width:auto;max-height:calc(100vh - 16px - var(--safe-t,0px) - var(--safe-b,0px));max-height:calc(100dvh - 16px - var(--safe-t,0px) - var(--safe-b,0px))}
  #pfp-admin .hd{cursor:default}
  #pfp-admin button,#pfp-admin .hd button,#pfp-admin h4 button{min-height:44px}
  #pfp-admin .hd button{width:44px}
  #pfp-admin .bd .tw button{white-space:normal;overflow-wrap:anywhere;font-size:12px}
  #pfp-admin .tw .sl input{min-height:36px}
  #pfp-admin .pl{grid-template-columns:1fr}
  #pfp-admin .pl .bt button{flex:1}
  #pfp-admin .give input,#pfp-admin .give select{font-size:16px;min-height:44px}
}
#pfp-esp{position:fixed;inset:0;pointer-events:none;z-index:85;display:none}
#pfp-esp.on{display:block}
#pfp-esp .t{position:absolute;transform:translate(-50%,-100%);white-space:nowrap;font:600 12px system-ui,sans-serif;color:#fff;background:rgba(10,10,14,.72);border:1px solid #ffd36b;border-radius:8px;padding:2px 7px;text-shadow:0 1px 2px #000}
#pfp-esp .t.fz{border-color:#63e6f0;color:#c9fbff}
#pfp-esp .t:after{content:'';position:absolute;left:50%;bottom:-7px;width:2px;height:6px;background:#ffd36b;transform:translateX(-50%)}
#pfp-frozen{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:88;display:none;pointer-events:none;font:34px 'Just Another Hand',cursive;letter-spacing:.08em;color:#e8fdff;
  background:linear-gradient(180deg,rgba(40,120,150,.85),rgba(10,40,60,.9));border:3px solid #9ff3ff;border-radius:18px;padding:8px 26px 4px;text-shadow:0 2px 6px #024;box-shadow:0 0 40px #63e6f0aa}
#pfp-frozen small{display:block;font:13px system-ui,sans-serif;letter-spacing:.06em;color:#bdf4ff;text-align:center;padding-bottom:4px}
html.pfp-frozen #pfp-frozen{display:block}
html.pfp-frozen #dk-acts,html.pfp-frozen #bt-atk,html.pfp-frozen #dk-jump{display:none!important}
html.pfp-frozen body:after{content:'';position:fixed;inset:0;pointer-events:none;z-index:87;box-shadow:inset 0 0 120px 30px rgba(120,220,255,.45)}
#pfp-admin-toast{position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:95;font:600 15px system-ui,sans-serif;color:#fff3d0;background:rgba(14,12,8,.92);border:1px solid #d9a93c;border-radius:12px;padding:8px 14px;opacity:0;transition:opacity .25s;pointer-events:none}
#btn-set-admin{border-color:#d9a93c!important;color:#ffd36b!important}
` + WORLD_CSS + `
/* Captain's console: a compact utility panel rather than a modal shop. */
#pfp-admin{width:min(500px,calc(100vw - 28px));background:var(--chrome-panel);border:1px solid var(--chrome-line);box-shadow:0 18px 54px #000c,0 0 0 1px #171b1d inset;color:#eee6d6;border-radius:17px}
#pfp-admin .hd{background:var(--chrome-raised);padding:12px 14px;border-color:var(--chrome-divider)}
#pfp-admin .adm-title{flex:1;min-width:0;display:grid;gap:3px}
#pfp-admin .adm-title small{color:#d8ba7a;font:700 9px system-ui;letter-spacing:.13em}
#pfp-admin .adm-title b{font:700 21px Georgia,serif;letter-spacing:.065em}
#pfp-admin .hd button{background:#ffffff07}
#pfp-admin .adm-tabs{background:var(--chrome-inset);padding:7px;gap:6px}
#pfp-admin .adm-tabs button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px;color:#b7c3c5;min-height:52px;font-size:12px}
#pfp-admin .adm-tabs button span{color:#e1bf7b;font-size:16px;line-height:1}
#pfp-admin .adm-tabs button[aria-selected=true]{background:var(--action-primary);color:var(--action-primary-ink);border-color:var(--action-primary-line)}
#pfp-admin .adm-tabs button[aria-selected=true] span{color:inherit}
#pfp-admin .bd{padding:12px 14px 16px;scrollbar-color:#957748 #10181b}
#pfp-admin .adm-intro{margin:0 0 12px}
#pfp-admin .adm-intro>b{font:700 21px Georgia,serif;color:#f1d59b}
#pfp-admin .adm-intro p,#pfp-admin .spawn-upgrade p{font:12px/1.45 system-ui;color:#b9c2c0;margin:4px 0}
#pfp-admin h4{color:#e0bc7d;margin:11px 0 6px;letter-spacing:.105em}
#pfp-admin .act,#pfp-admin .pw button,#pfp-admin .tw button,#pfp-admin .pl .bt button,#pfp-admin .spd button{background:var(--action-fill);border-color:var(--action-line);color:var(--action-ink)}
#pfp-admin .act:disabled,#pfp-admin .spawn-quantity button:disabled,#pfp-admin .spawn-quantity input:disabled{opacity:.48;cursor:default}
#pfp-admin .pw button{position:relative;min-height:83px;display:grid;text-align:left;padding:12px;gap:5px;align-content:center;border-radius:12px}
#pfp-admin .pw button strong{font:700 13px system-ui}
#pfp-admin .pw button small{font:11px system-ui;color:#b0bdbb}
#pfp-admin .pw button span{color:#aaa;font-size:10px;letter-spacing:.07em}
#pfp-admin .pw button.on{background:linear-gradient(160deg,#54411c,#2b291b);color:#ffdda0;box-shadow:none}
#pfp-admin .pw button.on span,#pfp-admin .pw button.on small{color:#e9ce99}
#pfp-admin .spd{background:var(--chrome-inset);border:1px solid #ffffff12;border-radius:10px;padding:8px;margin-top:8px}
#pfp-admin .spd-label{font-size:10px;min-width:76px;letter-spacing:.02em}
#pfp-admin .spd button{min-height:34px}
#pfp-admin .spd button.on,#pfp-admin .tw button.on{background:#e3b96a;color:#181b1a}
#pfp-admin .adm-shoplinks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:6px 0 12px}
#pfp-admin .adm-shoplinks button{white-space:normal;overflow-wrap:anywhere;min-height:40px}
#pfp-admin .adm-note{background:#c5a27113;border-color:#c5a27188;margin-top:10px}
#pfp-admin .tw,#pfp-admin .pk,#pfp-admin .spawn-browser,#pfp-admin .spawn-detail,#pfp-admin .spawn-upgrade{background:#11191d;border:1px solid #b7985d40;border-radius:12px;padding:11px;margin-top:9px}
#pfp-admin .tw button{padding:9px 4px;min-height:36px}
#pfp-admin .pl{padding:9px;background:#1d282c;border-color:#ffffff15}
#pfp-admin .give input,#pfp-admin .give select,#pfp-admin .spawn-search input,#pfp-admin .spawn-filters select,#pfp-admin .spawn-quantity input,#pfp-admin .adm-player-search input{background:#0b1216;border:1px solid #a78f5b66;color:#f3e8d0;border-radius:8px;box-sizing:border-box;min-width:0}
#pfp-admin .spawn-search,#pfp-admin .spawn-filters label,#pfp-admin .spawn-quantity label,#pfp-admin .adm-player-search{display:grid;gap:5px;color:#ceb98d;font:700 11px system-ui}
#pfp-admin .spawn-search input,#pfp-admin .spawn-filters select,#pfp-admin .adm-player-search input{width:100%;padding:10px;font:13px system-ui;min-height:40px}
#pfp-admin .adm-player-search{margin:8px 0}
#pfp-admin .spawn-filters{display:grid;grid-template-columns:1.4fr 1fr;gap:7px;margin-top:9px}
#pfp-admin .spawn-meta{display:flex;justify-content:space-between;align-items:center;color:#aab9bb;font-size:11px;margin:8px 0}
#pfp-admin .spawn-meta .act{padding:5px 7px;font-size:11px}
#pfp-admin .spawn-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;max-height:258px;overflow-y:auto;overscroll-behavior:contain;padding-right:3px;scrollbar-color:#a98b57 #121a1e}
#pfp-admin .spawn-card{display:flex;align-items:center;min-height:66px;gap:7px;padding:7px 6px;text-align:left;min-width:0;border:1px solid #ffffff15;border-radius:9px;background:#202c30;color:#f0e8d8;cursor:pointer}
#pfp-admin .spawn-card[aria-pressed=true]{border-color:#e3b96a;background:#4f4125;box-shadow:inset 0 0 0 1px #e3b96a}
#pfp-admin .spawn-art{display:grid;place-items:center;flex:0 0 35px;width:35px;height:42px;border-radius:7px;background:#10191d;color:#f4cb8b;font-size:25px}
#pfp-admin .spawn-art img{max-width:100%;max-height:100%}
#pfp-admin .spawn-label{display:grid;gap:4px;min-width:0;flex:1}
#pfp-admin .spawn-label b{font:600 12px/1.2 system-ui;overflow-wrap:anywhere}
#pfp-admin .spawn-label small{font:700 10px/1.15 system-ui;text-transform:uppercase}
#pfp-admin .spawn-lock{font-size:10px}
#pfp-admin .spawn-results .empty{grid-column:1/-1}
#pfp-admin .spawn-preview{display:flex;gap:10px;align-items:center;min-height:67px;margin-bottom:10px}
#pfp-admin .spawn-preview .spawn-art{width:64px;height:64px;flex-basis:64px;font-size:34px;border:1px solid #e3b96a44}
#pfp-admin .spawn-preview .spawn-art img{width:52px!important;height:52px!important}
#pfp-admin .spawn-preview div{display:grid;gap:4px;min-width:0}
#pfp-admin .spawn-preview b{font:700 16px Georgia,serif;color:#f2d69c;overflow-wrap:anywhere}
#pfp-admin .spawn-preview small{font:11px/1.3 system-ui;color:#b9c2c0}
#pfp-admin .spawn-quantity{display:grid;grid-template-columns:minmax(115px,1fr) minmax(0,1.5fr);align-items:end;gap:9px}
#pfp-admin .spawn-stepper{display:grid;grid-template-columns:32px minmax(36px,1fr) 32px;gap:3px}
#pfp-admin .spawn-quantity button{background:#263236;color:#ecdcb5;border:1px solid #a8915f55;min-height:35px;border-radius:8px;cursor:pointer;min-width:0;font:700 12px system-ui}
#pfp-admin .spawn-quantity button.chosen{border-color:#e2b86e;background:#4b3b22}
#pfp-admin .spawn-quantity input{width:100%;text-align:center;font:700 14px system-ui;appearance:textfield;-moz-appearance:textfield}
#pfp-admin .spawn-quantity input::-webkit-inner-spin-button,#pfp-admin .spawn-quantity input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
#pfp-admin .spawn-presets{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
#pfp-admin .spawn-go{width:100%;margin-top:10px;min-height:43px;background:linear-gradient(110deg,#e0ba70,#b58e43)!important;color:#152027!important;border:none;font:800 14px system-ui}
#pfp-admin .spawn-go:disabled{background:#263236!important;color:#b1ada1!important}
#pfp-admin .spawn-message{font:12px system-ui;color:#a4e6b9;padding-top:5px;min-height:15px;overflow-wrap:anywhere}
#pfp-admin .spawn-message.error{color:#ffaf9e}
#pfp-admin .spawn-mode{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:7px 12px;flex:none;background:#11181c;border-bottom:1px solid #d9a93c40}
#pfp-admin.min .spawn-mode{display:none}
#pfp-admin .spawn-mode button[aria-pressed=true]{background:#4b3b22;border-color:#e3b96a;color:#f5daaa}
#pfp-admin .spawn-upgrade h4{margin-top:0}
#pfp-admin .spawn-upgrade button[data-a=maxall]{width:100%;margin-top:8px}
@media(max-width:600px),(pointer:coarse){
 #pfp-admin{width:auto}
 #pfp-admin .bd{padding:10px 10px 14px}
 #pfp-admin .spawn-search input,#pfp-admin .spawn-filters select,#pfp-admin .adm-player-search input{font-size:16px;min-height:44px}
 #pfp-admin .spawn-results{max-height:210px}
 #pfp-admin .spawn-stepper{grid-template-columns:42px minmax(34px,1fr) 42px}
 #pfp-admin .spawn-quantity{grid-template-columns:1fr}
 #pfp-admin .spawn-quantity input{min-height:44px;font-size:16px}
 #pfp-admin .spawn-presets button{min-height:44px}
 #pfp-admin .spawn-card{min-height:66px}
}
/* Owner console sections: consistent brass/navy controls, not a new modal. */
#pfp-admin .adm-tabs button{white-space:normal;overflow-wrap:normal;text-align:center;line-height:1.15}
#pfp-admin .adm-server-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;margin-bottom:10px}
#pfp-admin .adm-server-head .adm-intro{margin:0}
#pfp-admin .adm-portal-link{display:grid;gap:2px;min-height:48px;padding:9px 12px;text-align:left;border-color:#c7a566;background:linear-gradient(120deg,#40331c,#1c292c);color:#f5d49a}
#pfp-admin .adm-portal-link small{font:10px system-ui;color:#d8c7a4}
#pfp-admin .adm-card{margin-top:9px;padding:10px 12px;border:1px solid #b7985d40;border-radius:12px;background:#11191d}
#pfp-admin .adm-card h4{margin:0 0 7px}
#pfp-admin .adm-card p{font:12px/1.4 system-ui;color:#b9c2c0;margin:5px 0}
#pfp-admin .adm-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #ffffff12}
#pfp-admin .adm-row:last-child{border:0}
#pfp-admin .adm-row strong{display:block;font:700 13px system-ui;color:#f3dfb2}
#pfp-admin .adm-row small{display:block;font:11px/1.35 system-ui;color:#b4c2c3;margin-top:3px}
#pfp-admin .adm-state{font:700 11px system-ui;background:#20352c;color:#bce9c8;border:1px solid #6e9b7b;border-radius:8px;padding:9px 10px}
#pfp-admin .adm-unavailable{border-color:#8b7857;background:#332b21;color:#e0c79b;opacity:.85}
#pfp-admin .adm-details{margin:10px 0 0;background:#11191d;border-radius:10px;border:1px solid #b7985d40}
#pfp-admin .adm-details summary{padding:12px;cursor:pointer;font-weight:700;color:#e7ca92}
#pfp-admin .adm-details .adm-details-body{padding:0 10px 10px}
#pfp-admin .pw button{min-height:66px;padding:9px 10px}
#pfp-admin .spd-label{min-width:90px}
#pfp-admin .self-tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#pfp-admin .self-tools button{min-height:52px;padding:8px 5px;font-weight:700;white-space:normal}
#pfp-admin .aura-colors button{display:grid;justify-items:center;align-content:center;gap:5px;min-height:54px}
#pfp-admin .aura-colors .aura-swatch{width:20px;height:20px;border-radius:50%;background:var(--aura);border:1px solid #fff8;box-shadow:0 0 9px var(--aura)}
#pfp-admin .aura-colors button[aria-pressed=true]{border-color:#f4d194;background:#463820;color:#fff1c5}
#pfp-admin .aura-colors button:disabled .aura-swatch{box-shadow:none}
#pfp-admin .adm-item-tabs{grid-template-columns:repeat(4,minmax(0,1fr))}
#pfp-admin .adm-item-tabs button{min-width:0;white-space:normal}
#pfp-admin #adm-items .spawn-parrots:not([hidden]){display:flex;flex:1;flex-direction:column;align-items:flex-start;gap:10px;justify-content:flex-start}
#pfp-admin #adm-items .spawn-parrots .act{min-height:44px;width:100%}
#pfp-admin #adm-items :is(.spawn-parrots,.spawn-booty):not([hidden]){display:flex;flex:1;min-height:0;flex-direction:column;align-items:stretch;gap:8px;overflow:auto;margin:0}
#pfp-admin .bird-list{display:grid;gap:6px;overflow:auto;min-height:0;flex:1}
#pfp-admin .bird-card{padding:9px;border:1px solid #a78f5b66;border-radius:9px;background:#1b2a31}
#pfp-admin .bird-card b{color:#f3d79e}
#pfp-admin .bird-card small{display:block;color:#a8bfc3;margin:4px 0}
#pfp-admin .bird-actions,#pfp-admin .weapon-actions{display:flex;gap:5px;flex:none}
#pfp-admin .bird-actions button{flex:1;min-height:36px!important;width:auto!important}
#pfp-admin .weapon-actions button{min-height:32px;padding:5px 8px}
#pfp-admin .booty-credit{display:grid;gap:8px;color:#e6ce9a}
#pfp-admin .booty-credit input{box-sizing:border-box;width:100%;min-height:44px;border-radius:8px;background:#0b1419;border:1px solid #9c865b;color:#fff0ce;padding:8px;font:600 16px system-ui}
#pfp-admin .adm-msg{color:#bce7c9;font:12px/1.35 system-ui;overflow-wrap:anywhere;min-height:16px}
#pfp-admin .adm-msg.error{color:#ffb5a6}
#pfp-admin .adm-moderation-locked button:disabled{white-space:normal;opacity:.68}

@media(max-width:600px),(pointer:coarse){#pfp-admin .adm-server-head{grid-template-columns:1fr}#pfp-admin .adm-portal-link{width:100%}#pfp-admin .adm-row{gap:6px}#pfp-admin .adm-tabs button{min-width:0;font-size:11px}#pfp-admin .self-tools button{font-size:11px}#pfp-admin .spd-label{min-width:78px}}

/* Item spawner: paginate cards; the desktop/portrait panels do not scroll. */
#pfp-admin.items-page:not(.min){height:calc(100dvh - var(--safe-t,0px) - 90px)}
#pfp-admin.items-page .hd,#pfp-admin.items-page .adm-tabs{flex:none}
#pfp-admin.items-page .hd{padding:4px 10px}
#pfp-admin.items-page .adm-title{gap:0}
#pfp-admin.items-page .adm-title b{font-size:17px}
#pfp-admin.items-page .adm-tabs{padding:3px 6px}
#pfp-admin.items-page .adm-tabs button{min-height:32px;padding:3px 2px;flex-direction:row;justify-content:center}
#pfp-admin.items-page .adm-item-tabs{padding:3px 6px}
#pfp-admin.items-page .adm-item-tabs button{min-height:34px;padding:5px 3px}
#pfp-admin.items-page:not(.min) .bd{display:flex;min-height:0;flex:1;overflow:hidden;padding:8px 10px 10px}
#pfp-admin #adm-items:not([hidden]),#pfp-admin #adm-items .sp{display:flex;flex:1;flex-direction:column;min-width:0;min-height:0;gap:7px}
#pfp-admin #adm-items .adm-intro{display:none}
#pfp-admin #adm-items .spawn-browser:not([hidden]),#pfp-admin #adm-items .spawn-upgrade:not([hidden]){display:flex;flex:1;min-height:0;flex-direction:column;margin:0;padding:8px}
#pfp-admin #adm-items .spawn-detail{flex:none;margin:0;padding:8px}
#pfp-admin #adm-items .spawn-results,#pfp-admin #adm-items .spawn-upgrade .items{flex:1;min-height:0;max-height:none;overflow:hidden}
#pfp-admin #adm-items .spawn-results{align-content:start;grid-auto-rows:54px;padding:3px}
#pfp-admin #adm-items .spawn-card{min-height:0}
#pfp-admin .spawn-pages{display:flex;align-items:center;justify-content:space-between;gap:5px;margin:4px 0 0}
#pfp-admin .spawn-pages .act{min-height:34px;min-width:72px;padding:4px 6px}
#pfp-admin .spawn-pages output{font-size:11px;color:#d6c299}
#pfp-admin #adm-items :is(.spawn-results,.spawn-upgrade .items):focus-visible{outline:2px solid #9de1e7;outline-offset:-2px}
#pfp-admin #adm-items .spawn-search{gap:0}
#pfp-admin #adm-items .spawn-search>span{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
#pfp-admin #adm-items .spawn-search-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px}
#pfp-admin #adm-items .spawn-search-row>.act{white-space:nowrap}
#pfp-admin #adm-items .spawn-meta{display:none}
#pfp-admin #adm-items .spawn-filters{gap:5px;margin-top:5px}
#pfp-admin #adm-items .spawn-filters label{gap:2px}
#pfp-admin #adm-items .spawn-filters{margin-bottom:4px}
#pfp-admin #adm-items .spawn-pages{flex:none}
#pfp-admin #adm-items .spawn-pages output{text-align:center;line-height:1.1}
#pfp-admin #adm-items .spawn-preview{min-height:45px;margin-bottom:5px;gap:8px}
#pfp-admin #adm-items .spawn-preview .spawn-art{width:44px;height:44px;flex-basis:44px;font-size:24px}
#pfp-admin #adm-items .spawn-preview .spawn-art img{width:38px!important;height:38px!important}
#pfp-admin #adm-items .spawn-quantity{grid-template-columns:minmax(114px,1fr) minmax(0,1.55fr);gap:5px}
#pfp-admin #adm-items .spawn-go{margin-top:6px}
#pfp-admin #adm-items .spawn-message:empty{display:none}
#pfp-admin #adm-items .spawn-upgrade h4,#pfp-admin #adm-items .spawn-upgrade button[data-a=maxall]{flex:none}
@media(max-width:600px),(pointer:coarse){
 #pfp-admin.items-page:not(.min){height:calc(100dvh - 16px - var(--safe-t,0px) - var(--safe-b,0px))}
 #pfp-admin #adm-items .spawn-search input,#pfp-admin #adm-items .spawn-filters select{padding:6px}
 #pfp-admin #adm-items .spawn-stepper{grid-template-columns:32px minmax(33px,1fr) 32px}
}
@media(max-width:380px){
 #pfp-admin #adm-items .spawn-quantity{grid-template-columns:minmax(92px,1fr) minmax(0,1.45fr)}
 #pfp-admin #adm-items .spawn-stepper{grid-template-columns:25px minmax(28px,1fr) 25px}
 #pfp-admin #adm-items .spawn-presets{gap:2px}
 #pfp-admin #adm-items .spawn-presets button{padding-inline:1px}
}
@media(max-height:610px) and (max-width:599px){
 #pfp-admin.items-page .adm-title small{display:none}
 #pfp-admin.items-page .hd button{min-height:35px;width:35px}
 #pfp-admin.items-page .adm-tabs button,#pfp-admin.items-page .adm-item-tabs button{min-height:30px}
 #pfp-admin #adm-items .spawn-search-row>.act,#pfp-admin #adm-items .spawn-search input,#pfp-admin #adm-items .spawn-filters select{min-height:36px}
 #pfp-admin #adm-items .spawn-quantity button,#pfp-admin #adm-items .spawn-quantity input{min-height:36px}
 #pfp-admin #adm-items .spawn-pages button,#pfp-admin #adm-items .spawn-go{min-height:36px}
}
@media(max-height:520px) and (min-width:600px){
 #pfp-admin.items-page:not(.min){top:calc(var(--safe-t,0px) + 8px);max-height:calc(100dvh - 16px - var(--safe-t,0px) - var(--safe-b,0px));height:calc(100dvh - 16px - var(--safe-t,0px) - var(--safe-b,0px));width:min(720px,calc(100vw - 28px))}
 #pfp-admin #adm-items .sp{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}
 #pfp-admin #adm-items .spawn-detail{align-self:start}
 #pfp-admin #adm-items .spawn-upgrade{grid-column:1/-1}
}
@media(max-height:430px) and (max-width:599px),(max-height:315px){
 /* A raised keyboard or extremely short window can still reach all actions. */
 #pfp-admin.items-page:not(.min) .bd{display:block;overflow:auto}
 #pfp-admin #adm-items .spawn-results,#pfp-admin #adm-items .spawn-upgrade .items{flex:none;height:68px}
}

`;

const ADMIN_SHOPS = Object.freeze({
  wardrobe: Object.freeze({ vendor: 'wardrobe', tab: 'wardrobe' }),
  clothes: Object.freeze({ vendor: 'clothes', tab: 'gear' }),
  accessories: Object.freeze({ vendor: 'accessories', tab: 'gear' }),
  crew: Object.freeze({ vendor: 'crew', tab: 'wardrobe' }),
  ships: Object.freeze({ vendor: 'ships', tab: 'skins' }),
});

export function initAdminMenu(ctx) {
  if (!ADMIN_ON || typeof document === 'undefined') return null;
  const dock = () => ctx.dock?.(), pvp = () => ctx.pvp?.(), player = () => ctx.player?.();
  const localUnlock = adminUnlocked({ serverOwner: false });
  const mockOn = !IS_PROD_HOST && localUnlock;
  const myNet = () => { const v = pvp()?.myId; const id = typeof v === 'function' ? v() : v; return isNetId(id) ? id : null; };
  const send = (ev, m) => { try { pvp()?.room?.send(ev, m, { now: true }); return true; } catch { return false; } };
  let personalProof=null,personalScope=null,personalPrefs=cleanPersonalAdmin(null),personalRetry=false,restorePending=false;
  const personalAllowed=()=>st.owner&&(mockOn||personalProof?.()===true);
  const raidProbe=createRaidProbe({allowed:()=>personalAllowed()&&!mockOn&&st.how==='server'&&ctx.game?.raidRoleProbeV1===true&&ctx.game?.raidRoleCertifiedV1!==true&&dock()?.sharedRaidStatus?.().supported!==true,identity:captureInventoryOwner,call:invApi,onChange:()=>paintSharedRaid()});
  function savePersonal(k,v){if(mockOn||!personalAllowed())return;personalPrefs=cleanPersonalAdmin({...personalPrefs,[k]:v});writePersonalAdmin(personalScope,personalPrefs);}
  const st = { owner: false, open: false, tab: 'world', esp: false, roster: [], server: [], pocket: null, pocketFor: null, pendingTp: null, lastCheck: -Infinity, lastBeat: 0, lastMine: 0, filter: '', sel: '' };

  // ---- server calls (owner actions are 403 server-side for everyone else). Local ?banksy=1 tests fall back to an in-memory mock. ----
  const mock = { pockets: new Map(), frozen: new Map(), mine: [], world: {} };
  const mockPid = (net) => 'dev:' + [...String(net)].reduce((a, c) => ((a * 31 + c.charCodeAt(0)) >>> 0), 7).toString(16).padStart(8, '0').repeat(3).slice(0, 24);
  const mockPocket = (pid) => { if (!mock.pockets.has(pid)) mock.pockets.set(pid, { items: [{ item: 'val:gold_bar', qty: 3 }, { item: 'val:ruby', qty: 1 }, { item: 'fish:koi', qty: 2 }, { item: 'wpn:sword:cutlass:epic', qty: 1 }, { item: 'wpn:musket:dragoon:legendary', qty: 1 }, { item: 'val:musket_parts', qty: 6 }], gold: 4250, pending: 0, equipped: { sword: 'wpn:sword:cutlass:epic' } }); return mock.pockets.get(pid); };
  function mockApi(action, b) {
    const P = b.target_pid && mockPocket(b.target_pid);
    switch (action) {
      case 'admin_status': return { ok: true, owner: true, relicSelfSpawn: true, mock: true };
      case 'admin_players': return { ok: true, me: myNet() ? mockPid(myNet()) : null, players: liveRoster().map(p => ({ ...p, pid: mockPid(p.net), frozen: !!mock.frozen.get(mockPid(p.net)) })) };
      case 'admin_freeze': mock.frozen.set(b.target_pid, !!b.frozen); return { ok: true, frozen: !!b.frozen, until: b.frozen ? new Date(Date.now() + 600000).toISOString() : null };
      case 'admin_pocket_get': return { ok: true, ...P };
      case 'admin_pocket_take': { const r = P.items.find(i => i.item === b.item); if (!r) return { ok: false, error: 'not there' }; const q = b.all ? r.qty : Math.min(r.qty, b.qty | 0 || 1); r.qty -= q; if (!r.qty) P.items.splice(P.items.indexOf(r), 1); mock.mine.push({ item: b.item, qty: q }); return { ok: true, took: { item: b.item, qty: q }, target: P }; }
      case 'admin_spawn_relic': {
        const pid = mockPid(myNet() || 'local'), p = mockPocket(pid);
        if (!mapExclusive(b.item) || b.qty !== 1) return { ok: false, error: 'Choose one catalog relic.' };
        const r = p.items.find(i => i.item === b.item);
        if (r) r.qty++; else p.items.push({ item: b.item, qty: 1 });
        return { ok: true, gave: { item: b.item, qty: 1 }, pid, target: p };
      }
      case 'admin_pocket_give': { const r = P.items.find(i => i.item === b.item); if (r) r.qty += b.qty | 0; else P.items.push({ item: b.item, qty: b.qty | 0 }); return { ok: true, gave: { item: b.item, qty: b.qty }, target: P }; }
      case 'admin_world_get': return { ok: true, world: { ...mock.world }, mock: true };   // [v346] local ?banksy=1 only: in-memory world
      case 'admin_world_put': { for (const [k, v] of Object.entries(b.set || {})) { if (v === null) delete mock.world[k]; else mock.world[k] = v; } return { ok: true, world: { ...mock.world }, mock: true }; }
      case 'admin_pocket_gold': P.gold = Math.max(0, P.gold + (b.delta | 0)); return { ok: true, delta: b.delta, target: P };
      default: return { ok: false, error: 'offline' };
    }
  }
  async function call(action, body = {}) {
    const r = await invApi(action, body).catch(() => null);
    if (r && (r.ok || r.status === 403 || r.status === 400 || r.status === 409)) return r;
    return mockOn ? mockApi(action, body) : (r || { ok: false, error: 'offline' });
  }

  // ---- every player: presence heartbeat, the poke, MY freeze state ----
  function whereNow() {
    const P = pvp(), d = dock(), s = player(); if (!P?.active) return null;
    const room = P.where === 'harbor' ? `Harbor #${P.hb?.copy || 1}` : P.where === 'arena' ? 'Arena' : P.where || '';
    const foot = !!d?.onFoot, w = d?.walker?.w;
    const mode = d?.inHull ? 'hull' : d?.houses?.inHouse ? 'cottage' : foot ? 'foot' : d?.canoeing ? 'canoe' : 'sea';
    const pos = foot && w ? { x: w.x, y: w.y, z: w.z } : { x: s?.x || 0, y: 0, z: s?.z || 0 };
    return { room, mode, ...pos };
  }
  const portalSessionStart = Date.now();
  function hookPulse() {
    const pulse = getPulse(); if (!pulse || hookPulse.on) return pulse;
    hookPulse.on = true;
    pulse.setPart('admin', () => {
      const net = myNet(), w = whereNow(); if (!net || !w || ADM.invisible) return null;
      return { net_id: net, name: pvp()?.name || 'PIRATE', ...w, portal_v: 1, session_started_at: portalSessionStart, device: /iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' : /Mobi|Android/i.test(navigator.userAgent) ? 'phone' : 'desktop' };
    });
    pulse.on((r) => { if (r?.admin) { st.lastBeat = (typeof performance !== 'undefined' ? performance.now() : Date.now()); if (!st.lastMine) checkMine(true); } });
    return pulse;
  }
  async function beat(now) {
    const net = myNet(), w = whereNow(); if (!net || !w || ADM.invisible) return;
    st.lastBeat = now; await call('admin_register_net', { net_id: net, name: pvp()?.name || 'PIRATE', ...w, portal_v: 1, session_started_at: portalSessionStart, device: /iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' : /Mobi|Android/i.test(navigator.userAgent) ? 'phone' : 'desktop' }).catch(() => {});
    if (!st.lastMine) checkMine(true);
  }
  async function checkMine(force = false) {
    const now = performance.now(); if (!force && now - st.lastMine < 1500) return; st.lastMine = now;
    const r = await invApi('admin_my_state', { net_id: myNet() || undefined }).catch(() => null);
    if (r && r.ok) setFrozen(r);
  }
  const html = document.documentElement;
  let banner = null;
  function setFrozen(r) {
    const was = ADM.frozen; applyMyState(r);
    if (ADM.frozen) { ensureCss(); banner ||= mk('div', 'pfp-frozen', '❄️ FROZEN BY CAPTAIN BANKSY<small>you can\'t move until the captain thaws you</small>'); frozenLock(dock()?.walker?.w, player()); }
    html.classList.toggle('pfp-frozen', ADM.frozen);
    if (was && !ADM.frozen) toast('🔥 THAWED · YOU CAN MOVE AGAIN');
    return ADM.frozen;
  }
  async function refreshMyPockets() { try { await pvp()?.inv?.call('inv_pot'); } catch {} try { await dock()?.inventory?.refresh?.(); } catch {} }
  // [v346] the owner's sky / weather / collision edits: every pirate reads them from the SERVER (admin_world_get); a poke only says "re-read"
  const WA = createWorldAdmin({ dock, game: ctx.game || {}, camera: ctx.camera, canvas: ctx.canvas, player, call, invRead: (a) => call(a), send, toast: (t) => toast(t), isOwner: () => st.owner, room: () => pvp()?.room });
  setTimeout(() => WA.fetchWorld().catch(() => {}), 1500);
  try { Object.defineProperty(window, 'PFP_WORLD_ADMIN', { value: () => (st.owner ? WA : null), configurable: false }); } catch {}   // [v365 t1942u] the 🛠️ BUILD menu's 🧱 COLLISIONS panel (owner only)
  ADM.onPoke = (m, from) => {
    if (m && typeof m === 'object' && !m.t && (from == null || isNetId(from)) && WA.poke(m)) return; // { k: 'env' | 'col' } for everyone: re-read the server, never the poke
    if (!m || typeof m !== 'object' || m.t !== myNet()) return; // only pokes naming ME; the server decides everything
    if (from && !isNetId(from)) return;
    if (m.k === 'chk') checkMine(); else if (m.k === 'inv') refreshMyPockets();
  };

  // ---- the walker hook: server FREEZE + NOCLIP own the on-foot frame ----
  let hooked = null, flyWas = false;
  function hookWalker() {
    const d = dock(), wk = d?.walker; if (!wk || hooked === wk) return; hooked = wk;
    wk.w.adminHook = (dt, I) => {
      const w = wk.w, B = w.body;
      const follow = () => { I.camPos(I.cam); I.camera.position.lerp(I.cam, Math.min(1, dt * 10)); I.tgt.set(w.x, w.y + 1.5, w.z); I.camera.lookAt(I.tgt); };
      if (ADM.frozen) { frozenLock(w, null); I.place(); I.pirate.update(dt, 0, w.pose); follow(); return true; }
      if (ADM.noclip) { flyWas = true; const pad=w.flyPad;
        noclipStep(w, w.keys, dt, ADM.noclipMul, w.joy,pad?.ready?pad:null); if(pad)pad.ready=false; w.jumpQ = false;
        Object.assign(B, { y: w.y, vy: 0, air: false, swim: false, hop: false, climb: 0, wade: 0, last: w.y }); w.air = false; w.swim = false; w.vy = 0;
        I.place(); I.pirate.update(dt, w.speed, w.pose);
        // Terrain-clamped orbit no longer tilts or pins the camera while
        // the authorized free-flight controls are actively steering it.
        I.camPos(I.cam,true);I.camera.position.lerp(I.cam,Math.min(1,dt*10));
        const p=w.pitch,y=w.camYaw,cp=Math.cos(p),c=I.camera.position;
        I.tgt.set(c.x+Math.sin(y)*cp,c.y-Math.sin(p),c.z+Math.cos(y)*cp);I.camera.lookAt(I.tgt);
        return true; }
      if (flyWas) { flyWas = false; landHere(); }
      return false;
    };
  }
  function landHere() { const d = dock(), w = d?.walker?.w, world = d?.walker?.world || d?.world; if (!w || !world) return;
    const g = world.ground ? world.ground(w.x, w.z) : w.y; placeBody(w.body, world, w.x, w.z, w.y); w.y = landY(Math.min(w.y, Math.max(w.body.y, g)), w.body.y); w.body.y = w.y; }

  // ---- ghost cloak (own screen only) + icy tint on frozen pirates: per-mesh material clones, restored exactly ----
  function swapLook(root, tag, on, make) {
    if (!root) return; root.traverse?.((o) => { if (!o.isMesh && !o.isSkinnedMesh && !o.isSprite) return; const ud = o.userData; const key = '_adm_' + tag;
      if (on) { if (ud[key]) return; ud[key] = o.material; o.material = Array.isArray(o.material) ? o.material.map(m => make(m)) : make(o.material); }
      else if (ud[key]) { const nm = o.material; o.material = ud[key]; delete ud[key]; (Array.isArray(nm) ? nm : [nm]).forEach(m => m?.dispose?.()); } });
  }
  const ghostMat = (m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.42; c.depthWrite = false; if (c.emissive) c.emissive.setRGB(0.1, 0.45, 0.5); return c; };
  const iceMat = (m) => { const c = m.clone(); if (c.color) c.color.lerp(new c.color.constructor(0x9ff3ff), 0.6); if (c.emissive) c.emissive.setRGB(0.15, 0.45, 0.6); return c; };
  function myBodies() { const d = dock(), out = []; if (d?.pirate?.object) out.push(d.pirate.object); for (const c of d?.followers?.list || []) if (c?.p?.object) out.push(c.p.object);
    if (d?.pet?.mesh) out.push(d.pet.mesh); if (player()?.mesh) out.push(player().mesh); if (d?.canoe?.mesh) out.push(d.canoe.mesh); return out; }
  function ghostAll(on) { for (const o of myBodies()) swapLook(o, 'ghost', on, ghostMat); }
  const iced = new Set();
  function tintFrozenPeers() {
    const P = pvp(), d = dock(), want = new Set();
    for (const [id, p] of P?.peers || []) if (p.fz || ADM.frozenPeers.has(id)) { const fp = d?.fnet?.peers?.get(id); if (fp?.pirate?.object) want.add(fp.pirate.object); if (p.ship?.mesh) want.add(p.ship.mesh); }
    for (const o of want) { swapLook(o, 'ice', true, iceMat); iced.add(o); }
    for (const o of [...iced]) if (!want.has(o)) { swapLook(o, 'ice', false); iced.delete(o); }
  }

  // ---- live roster (this server) + the server's cross-server list ----
  function liveRoster() {
    const P = pvp(), d = dock(), out = [];
    for (const [id, p] of P?.peers || []) { if (!isNetId(id)) continue; const fp = d?.fnet?.peers?.get(id), sh = p.ship;
      const foot = !!fp, x = foot ? fp.x : (sh?.x ?? p.st?.x ?? 0), z = foot ? fp.z : (sh?.z ?? p.st?.z ?? 0), y = foot ? (fp.body?.y ?? 0) : (sh?.y ?? 0);
      out.push({ net: id, name: String(p.name || fp?.name || 'PIRATE').slice(0, 20), mode: foot ? 'On Foot' : 'At Sea', foot, x, y, z, hp: p.st?.h, here: true, frozen: !!p.fz || ADM.frozenPeers.has(id), copy: P.hb?.copy || 0, room: P.where === 'harbor' ? `Harbor #${P.hb?.copy || 1}` : 'Arena' }); }
    for (const [id, fp] of d?.fnet?.peers || []) if (isNetId(id) && !out.some(o => o.net === id)) out.push({ net: id, name: fp.name || 'PIRATE', mode: 'On Foot', foot: true, x: fp.x, y: fp.body?.y ?? 0, z: fp.z, here: true, frozen: ADM.frozenPeers.has(id), copy: P?.hb?.copy || 0, room: `Harbor #${P?.hb?.copy || 1}` });
    return out;
  }
  function roster() {
    const live = liveRoster(), byNet = new Map(st.server.map(s => [s.net, s]));
    const out = live.map(p => { const s = byNet.get(p.net); return { ...p, pid: s?.pid || null, frozen: p.frozen || !!s?.frozen, mode: s?.mode === 'cottage' ? 'In Cottage' : p.mode }; });
    for (const s of st.server) if (!out.some(o => o.net === s.net)) out.push({ net: s.net, pid: s.pid, name: s.name, mode: s.mode === 'foot' ? 'On Foot' : s.mode === 'cottage' ? 'In Cottage' : s.mode === 'sea' ? 'At Sea' : s.w || '', foot: s.mode === 'foot', x: s.x || 0, y: s.y || 0, z: s.z || 0, here: false, frozen: !!s.frozen, copy: s.copy | 0, room: s.room || (s.w === 'arena' ? 'Arena' : s.copy ? `Harbor #${s.copy}` : '') });
    return out;
  }
  const meNow = () => { const d = dock(); if (d?.onFoot) return d.walker.w; const s = player(); return s ? { x: s.x, z: s.z } : { x: 0, z: 0 }; };

  let relicEpoch=0, relicChecked=mockOn, relicReady=mockOn, ownerProofPending=0;
  let pocketEpoch=0, rosterEpoch=0, pocketMutation=null;const freezeFlights=new Map();
  let upgradeEpoch=0, ownTools={weapons:false,weaponNative:false,parrots:false,booty:false};
  addEventListener('pfp-xp-identity', () => {
    relicEpoch++; relicChecked=mockOn; relicReady=mockOn;
    pocketEpoch++;rosterEpoch++;pocketMutation=null;freezeFlights.clear();st.server=[];st.roster=[];st.pendingGunTake=null;st.pocketNet=null;st.pocketError='';
    upgradeEpoch++;ownTools={weapons:false,weaponNative:false,parrots:false,booty:false};st.mine=null;st.mePid=null;st.pocket=null;st.pocketFor=null;st.birds=null;st.birdMessage='';st.bootyMessage='';
    paintSpawn();paintPocket();paintRoster();const bans=panel?.querySelector("[data-ban-list]");if(bans)bans.textContent="Load the verified blocked-account list.";
    if(st.owner&&st.open&&st.tab==='items') refreshRelicCapability();
    else if(!st.owner&&ownerProofPending) queueMicrotask(()=>checkOwner(true).catch(()=>{}));
  });
  function updateRelicCapability(status) {
    relicChecked=!!status && (status.ok === true || status.status === 403);
    relicReady=relicSelfSpawnAllowed(status);
    const verified=status?.ok===true&&status.owner===true;ownTools={weapons:verified,weaponNative:verified&&status.weaponUpgradeV1===true,parrots:verified&&status.parrotUpgradeV1===true,booty:verified&&status.selfBootyV1===true};paintSpawn();
  }
  async function refreshRelicCapability() {
    if(relicChecked||!st.owner||mockOn)return;
    const epoch=++relicEpoch, status=await invApi('admin_status').catch(()=>null);
    if(epoch===relicEpoch)updateRelicCapability(status);
  }

  // ---- owner UI ----
  let panel = null, esp = null, toastEl = null, setBtn = null, ownerUiReady=false;
  function mk(tag, id, inner = '') { const e = document.createElement(tag); e.id = id; e.innerHTML = inner; document.body.appendChild(e); return e; }
  function toast(t, ms = 2200) { toastEl ||= mk('div', 'pfp-admin-toast'); toastEl.textContent = t; toastEl.style.opacity = 1; clearTimeout(toast._t); toast._t = setTimeout(() => { toastEl.style.opacity = 0; }, ms); }
  const ensureCss = () => { if (!document.getElementById('pfp-admin-css')) { const s = document.createElement('style'); s.id = 'pfp-admin-css'; s.textContent = CSS; document.head.appendChild(s); } }; // only once something is shown (owner / frozen)

  function unlock(how) {
    if (st.owner) return; st.owner = true; st.how=how; ensureCss();
    if(ownerUiReady){if(setBtn)setBtn.hidden=false;return;}ownerUiReady=true;
    // ⚙ SETTINGS > 👑 ADMIN MENU (t1702u: nothing on the HUD)
    const pz = document.querySelector('#pause .panel'), res = document.getElementById('btn-resume');
    if (pz && !document.getElementById('btn-set-admin')) { setBtn = document.createElement('button'); setBtn.id = 'btn-set-admin'; setBtn.type = 'button'; setBtn.className = 'ghost'; setBtn.textContent = '👑 ADMIN MENU';
      setBtn.title = "captain's console (F8)"; setBtn.setAttribute('aria-controls','pfp-admin'); setBtn.setAttribute('aria-expanded','false'); pz.insertBefore(setBtn, res || null);
      setBtn.addEventListener('click', () => { const pause = document.getElementById('pause'); if (pause && !pause.classList.contains('hidden')) { res?.click(); pause.classList.add('hidden'); } setOpen(true); }); }
    addEventListener('keydown', (e) => { if(!st.owner)return; if (st.open && e.key==='Escape' && panel?.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); setOpen(false); return; }
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'SELECT') return;
      if (e.code === 'F8') { e.preventDefault(); setOpen(!st.open); return; } }, true);
    st.how = how;
  }
  const mobilePanel = () => matchMedia('(max-width:600px),(pointer:coarse)').matches;
  const tabScroll = new Map();
  function switchTab(id, focus=false) {
    const selected=panel?.querySelector('[role="tab"][data-tab="'+id+'"]');
    if(!selected)return;
    const pane=panel.querySelector('.bd');
    tabScroll.set(st.tab,pane.scrollTop);st.tab=id;
    panel.classList.toggle('items-page', id==='items');
    panel.querySelectorAll('[data-page]').forEach(e=>{e.hidden=e.dataset.page!==id;});
    panel.querySelectorAll('[role="tab"]').forEach(b=>{
      const on=b===selected;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;
    });
    if(focus)selected.focus({preventScroll:true});
    panel.querySelector('.adm-item-tabs').hidden=id!=='items';
    pane.scrollTop=tabScroll.get(id)||0;
    if(id==='items'){paintSpawn();refreshRelicCapability();}
  }
  function build() {
    if (panel) return;
    panel = mk('div', 'pfp-admin', `<div class="hd"><div class="adm-title"><small>CAPTAIN’S CONSOLE · OWNER ONLY</small><b>♛ BANKSY ADMIN</b></div><button data-a="min" aria-label="Collapse menu" aria-expanded="true">–</button><button data-a="x" aria-label="Close admin menu" title="F8">✕</button></div>
      <div class="adm-tabs" role="tablist" aria-label="Admin tools">
        <button type="button" id="adm-tab-world" data-a="tab" data-tab="world" role="tab" aria-controls="adm-world"><span>☀</span>Server Actions</button>
        <button type="button" id="adm-tab-powers" data-a="tab" data-tab="powers" role="tab" aria-controls="adm-powers"><span>⚡</span>My Captain</button>
        <button type="button" id="adm-tab-items" data-a="tab" data-tab="items" role="tab" aria-controls="adm-items"><span>◆</span>Items &amp; Upgrades</button>
      </div>
      <div class="spawn-mode adm-item-tabs" hidden role="group" aria-label="Item tools"><button class="act" data-a="smode" data-mode="browse" aria-pressed="true">Catalog &amp; spawn</button><button class="act" data-a="smode" data-mode="upgrades" aria-pressed="false">Weapons</button><button class="act" data-a="smode" data-mode="parrots" aria-pressed="false">Parrots</button><button class="act" data-a="smode" data-mode="booty" aria-pressed="false">Booty</button></div>
      <div class="bd">
        <section id="adm-world" data-page="world" role="tabpanel" aria-labelledby="adm-tab-world">
          <div class="adm-server-head"><div class="adm-intro"><b>Server Actions</b><p>World-wide controls · all Harbor servers</p></div><button class="act adm-portal-link" type="button" data-a="portal">⚓ Admin Portal<small>Live map &amp; stats</small></button></div>
          <div class="adm-card" aria-label="Server protection and events"><h4>PROTECTION &amp; LIVE EVENTS</h4>
            <div class="adm-row"><div><strong>Safe zones</strong><small>Server-wide switching awaits combat authority. Existing protection unchanged.</small></div><button type="button" class="adm-state" disabled aria-pressed="true" title="Global disabling is not available">ON (DEFAULT) · LOCKED</button></div>
            <div class="adm-row"><div><strong>Thornwatch Pilly siege</strong><small data-live-raid-status>Checking shared battle availability…</small></div><button type="button" class="act" data-a="shared-raid-start" disabled>START EVENT</button></div>
            <div class="adm-row"><small>Server-run waves · up to 8 in this public Harbor</small><div><button type="button" class="act" data-a="shared-raid-refresh" disabled>REFRESH</button> <button type="button" class="act" data-a="shared-raid-stop" disabled>STOP EVENT</button></div></div>
            <div class="adm-row" data-raid-probe hidden><small data-raid-probe-status role="status">One-time hosted server connection verification. Does not start a raid.</small><button type="button" class="act" data-a="shared-raid-verify">VERIFY RAID SERVER</button></div>
          </div>
          <div class="adm-card" data-thorn-practice-card aria-label="Local siege practice"><h4>LOCAL PRACTICE · THIS DEVICE ONLY</h4><div class="adm-row"><div><strong>Thornwatch Pilly raid</strong><small>Play three attacking waves. Private powder-door HP. No XP, Booty, loot or shared damage.</small></div><button type="button" class="act" data-a="thorn-practice-start">START PRACTICE RAID</button></div><div class="adm-row"><small data-thorn-status role="status">Travel to Thornwatch after starting.</small><button type="button" class="act" data-a="thorn-practice-stop">STOP</button></div></div>
          <div class="wa"></div>
          <details class="adm-details" id="adm-players"><summary>Live players &amp; moderation</summary><div class="adm-details-body"><h4><span class="roster-count">LIVE PLAYERS</span> <button data-a="ref">↻ REFRESH</button></h4><label class="adm-player-search">Find a pirate<input data-i="pf" placeholder="Search player or harbor…" type="search"></label><div class="ros" role="region" aria-label="Live player roster" tabindex="0"></div><div class="pk" hidden></div><div class="adm-card adm-moderation-locked"><h4>ADDITIONAL MODERATION</h4><p>Use ACCOUNT BAN beside a verified live pirate to suspend its registered account from online admission. This is not a device/IP ban. Health, god mode and global voice restriction remain unavailable.</p><div class="self-tools"><button type="button" class="act" disabled>Revoke voice</button><button type="button" class="act" disabled>Give health</button><button type="button" class="act" disabled>Grant god mode</button></div></div></div></details><details class="adm-details"><summary>Banned accounts &amp; unban</summary><div class="adm-details-body"><button class="act" data-a="ban-list">↻ REFRESH ACCOUNT BANS</button><div data-ban-list role="status" class="adm-note">Load the verified blocked-account list.</div></div></details>
          <p class="adm-note"><b>Collision tools:</b> Settings → Build Mode → Collisions.</p>
        </section>
        <section id="adm-powers" data-page="powers" role="tabpanel" aria-labelledby="adm-tab-powers" hidden>
          <div class="adm-intro"><b>My Captain</b><p>Personal controls only · restores your saved settings after owner verification.</p></div>
          <h4>POWERS</h4><div class="pw">
            <button data-p="noclip">🕊️ NOCLIP</button><button data-p="god">⚡ GOD MODE</button>
            <button data-p="invisible">👻 INVISIBLE</button><button data-p="esp">👁️ 3D ESP</button></div>
          <button type="button" class="act" style="width:100%;margin-top:7px" data-a="self-aura" aria-pressed="false">MY LOCAL AURA: OFF</button>
          <h4>AURA COLOR</h4><div class="self-tools aura-colors" role="group" aria-label="Personal aura color">${Object.entries(AURA_COLORS).map(([key,preset])=>`<button type="button" class="act" data-a="self-aura-color" data-color="${key}" aria-pressed="false"><span aria-hidden="true" class="aura-swatch" style="--aura:#${preset.rgb.toString(16).padStart(6,"0")}"></span>${preset.label}</button>`).join("")}</div><p class="adm-note" data-aura-color-note>Color is local to this device.</p>
          <h4>MOVEMENT</h4>
          ${['run','jump','swim','fly'].map(kind => `<div class="spd" data-movement="${kind}" role="group" aria-label="${kind} ${kind==='jump'?'height':'speed'}"><span class="spd-label">${kind.toUpperCase()} ${kind==='jump'?'HEIGHT':'SPEED'}</span>${(kind==='fly'?SPEEDS:MOVEMENT_SPEEDS).map(v => `<button type="button" data-ms="${kind}" data-mv="${v}" aria-label="${kind} ${kind==='jump'?'height':'speed'} ${v} times" aria-pressed="false">${v}×</button>`).join('')}</div>`).join('')}
          <p class="adm-note">Run is sprint speed. Jump boosts regular land jumps, not swimming or ship boarding. Fly uses Noclip. Aura is your local owner preview. Personal settings stay saved on this device.</p>
          <h4>MY CHARACTER SKIN</h4><div class="self-tools" role="group" aria-label="Owner character skin"><button type="button" class="act" data-a="self-skin" data-skin="pirate" aria-pressed="false">Pirate</button><button type="button" class="act" data-a="self-skin" data-skin="pilly" aria-pressed="false">Pilly</button><button type="button" class="act" data-a="self-skin" data-skin="skeleton" aria-pressed="false">Skeleton</button><button type="button" class="act" data-a="self-skin" data-skin="profile" aria-pressed="false">Use profile skin</button></div><p class="adm-note">Your captain appearance only; does not grant a costume or change combat stats.</p>
          <h4>MY CLOSETS &amp; WORKSHOP</h4>
          <div class="self-tools" role="group" aria-label="Personal customization">
            <button type="button" class="act" data-a="shop" data-shop="wardrobe">Player Closet</button>
            <button type="button" class="act" data-a="shop" data-shop="crew">Crew Closet</button>
            <button type="button" class="act" data-a="self-tool" data-tool="workshop">Ship Workshop</button>
          </div>
          <div class="pills" aria-live="polite"></div>
        </section>
        <section id="adm-items" data-page="items" role="tabpanel" aria-labelledby="adm-tab-items" hidden>
          <div class="adm-intro"><b>Items &amp; Upgrades</b><p>Spawn catalog items and upgrade your own weapons and parrots.</p></div><div class="sp"></div>
        </section>
      </div>`);
    panel.setAttribute('role','region'); panel.setAttribute('aria-label','In-game admin menu');
    switchTab(st.tab);
    panel.querySelector('.adm-tabs').addEventListener('keydown', e=>{
      const tabs=[...e.currentTarget.querySelectorAll('[role="tab"]')], i=tabs.indexOf(e.target);
      if(i<0)return;
      const next=e.key==='ArrowRight'?(i+1)%tabs.length:e.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:null;
      if(next!==null){e.preventDefault();e.stopPropagation();switchTab(tabs[next].dataset.tab,true);}
    });
    WA.mount(panel.querySelector('.wa'));
    panel.addEventListener('click', onClick); panel.addEventListener('input', onInput); panel.addEventListener('change', onInput);
    // drag by the header
    const hd = panel.querySelector('.hd'); let drag = null;
    hd.addEventListener('pointerdown', (e) => { if (mobilePanel() || e.target.closest('button') || e.button!==0) return; const r = panel.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; hd.setPointerCapture(e.pointerId); });
    hd.addEventListener('pointermove', (e) => { if (!drag) return; panel.style.left = Math.max(0, Math.min(innerWidth - panel.offsetWidth, e.clientX - drag.dx)) + 'px'; panel.style.top = Math.max(0, Math.min(innerHeight - panel.offsetHeight, e.clientY - drag.dy)) + 'px'; panel.style.right = 'auto'; });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])hd.addEventListener(type,()=>{drag=null;});
    addEventListener('resize',()=>{panel.style.left=panel.style.top=panel.style.right='';drag=null;});
    ['keydown', 'keyup'].forEach(t => panel.addEventListener(t, (e) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') e.stopPropagation(); }));
    paint();
  }
  let returnFocus=null;
  function setOpen(v) {
    if(!st.owner)return;
    build();
    if(v&&!st.open)returnFocus=document.activeElement;
    st.open=v;panel.classList.toggle('on',v);setBtn?.setAttribute('aria-expanded',String(v));
    if(v){
      refreshServer();paint();if(st.tab==='items')refreshRelicCapability();
      const tab=panel.classList.contains('min')?panel.querySelector('[data-a="min"]'):panel.querySelector('[role="tab"][aria-selected="true"]');
      tab?.focus({preventScroll:true});
    }else if(panel.contains(document.activeElement)){
      if(returnFocus?.isConnected && returnFocus.getClientRects().length)returnFocus.focus({preventScroll:true});
      else document.activeElement?.blur?.();
    }
  }
  function setPower(k, v) {
    if (!personalAllowed()||!['esp','invisible','noclip','god'].includes(k)) return;
    const say=toast;
    if (k === 'esp') { st.esp = !!v; if(!v)dropEsp(); savePersonal('esp',!!v); paint(); return; }
    if (k === 'invisible') {
      if (v && !ADM.invisible) { const id = myNet(); if (id) send('bye', { i: id }); ADM.invisible = true; ghostAll(true); say('👻 GHOST CLOAK ON · nobody can see you'); }
      else if (!v && ADM.invisible) { ADM.invisible = false; ghostAll(false); const id = myNet(); if (id) send('hello', { i: id }); say('👻 CLOAK OFF · you are visible again'); }
    } else if (k === 'noclip') { ADM.noclip = !!v; if (!v) { const w=dock()?.walker?.w;if(w)w.flyPad=null;landHere(); const s = player(); if (s && !dock()?.onFoot) s.speed = Math.min(s.speed, 12); } say(v ? '🕊️ NOCLIP ON · Look and move to fly · Space/C altitude · Shift boost<br>Controller: RT/R2 up · LT/L2 down · RB/R1 boost' : '🕊️ NOCLIP OFF · landed'); }
    else if (k === 'god') { ADM.god = !!v; const s = player(); if (v && s) s.hp = s.maxHp; say(v ? '⚡ GOD MODE ON · nothing can sink you' : '⚡ GOD MODE OFF'); }
    savePersonal(k,!!v);paint();
  }
  // Recheck the existing owner endpoint
  // on activation; a lost identity or newer click invalidates pending replies.
  const speedReq = { run: 0, jump: 0, swim: 0, fly:0 };let skinReq=0;
  const speedKey = kind => kind==='fly'?'noclipMul':kind+'Mul';
  function resetMovementPowers() { for(const kind of Object.keys(speedReq)) speedReq[kind]++; ADM.runMul = ADM.jumpMul = ADM.swimMul = ADM.noclipMul = 1; paint(); }
  function suspendPersonal(){
    // Clear live effects, never overwrite the saved choice on an identity/proof failure.
    if(ADM.invisible){ADM.invisible=false;ghostAll(false);}
    if(ADM.noclip){ADM.noclip=false;const w=dock()?.walker?.w;if(w)w.flyPad=null;landHere();}
    ADM.god=false;st.esp=false;dropEsp();
    personalProof=null;personalScope=null;personalPrefs=cleanPersonalAdmin(null);restorePending=false;raidProbe.clear();
    skinReq++;setOwnerFootSkin(null);localOwnerAura.clear?.();resetMovementPowers();
  }
  function hidePersonal(){
    if(st.open)setOpen(false);
    st.owner=false;st.how=null;if(setBtn)setBtn.hidden=true;
    suspendPersonal();
    globalThis.dispatchEvent?.(new Event('pfp-admin-proof-lost'));
  }
  const verifiedPersonalStatus=r=>r?.ok===true&&r.owner===true&&r.mock!==true;
  const deniedPersonalStatus=r=>r?.status===401||r?.status===403||r?.owner===false||r?.mock===true;
  function lostPersonalProof(reply){
    hidePersonal();
    // A transport failure may recover, but an explicit denial must not
    // keep an owner console mounted or automatically retry privileges.
    personalRetry=!deniedPersonalStatus(reply);
  }
  function invalidatePersonal(){
    const was=st.owner||!!personalProof;
    if(mockOn)return resetMovementPowers();
    hidePersonal();personalRetry=was;
    if(was||ownerAllSkins()||accountInfo()?.owner||walletSession()||shopCache()?.owner)queueMicrotask(()=>checkOwner(true).catch(()=>{}));
  }
  addEventListener('pfp-xp-identity', invalidatePersonal);
  function restorePersonal(scope,same){
    personalScope=scope;personalProof=same;personalPrefs=readPersonalAdmin(scope);restorePending=true;
    applyRestore();
  }
  function applyRestore(){
    if(!restorePending||!personalAllowed()||ctx.game?.state&&ctx.game.state!=='playing')return;
    restorePending=false;
    // Apply actual state once; no UI click replay, no off/landing side effect.
    ADM.noclip=personalPrefs.noclip;ADM.god=personalPrefs.god;st.esp=personalPrefs.esp;
    if(personalPrefs.invisible&&!ADM.invisible){const id=myNet();if(id)send('bye',{i:id});ADM.invisible=true;ghostAll(true);}
    if(ADM.god){const s=player();if(s)s.hp=s.maxHp;}
    for(const k of Object.keys(speedReq))ADM[speedKey(k)]=personalPrefs[k];
    if(localOwnerAura.available()){
      localOwnerAura.setColor?.(personalPrefs.auraColor||'gold');
      if(personalPrefs.aura)void localOwnerAura.restore?.(true);
    }
    setOwnerFootSkin(personalPrefs.skin||'profile',personalAllowed);
    paint();
  }
  async function setMovementPower(kind, value) {
    if (!personalAllowed() || !Object.hasOwn(speedReq,kind) || !(kind==='fly'?SPEEDS:MOVEMENT_SPEEDS).includes(value)) return false;
    const req = ++speedReq[kind], key = speedKey(kind);
    if (value > 1 && !(mockOn && DEV)) {
      const r = await invApi('admin_status').catch(() => null);
      if (req !== speedReq[kind]) return false;
      if (!personalAllowed()) { invalidatePersonal(); return false; }
      if (!verifiedPersonalStatus(r)) { lostPersonalProof(r); toast('Movement boost unavailable: owner verification required.'); return false; }
    }
    if (req !== speedReq[kind]) return false;
    ADM[key] = value; savePersonal(kind,value);paint(); toast(`${kind.toUpperCase()} ${kind==='jump'?'HEIGHT':'SPEED'} · ${value}×`); return true;
  }
  function paintOwnerSkin(){
    const chosen=ownerFootSkin()||'profile';
    panel?.querySelectorAll('[data-a="self-skin"]').forEach(b=>{const on=b.dataset.skin===chosen;b.disabled=!personalAllowed();b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  }
  async function selectOwnerSkin(id){
    if(!['pirate','pilly','skeleton','profile'].includes(id)||!personalAllowed())return false;
    const req=++skinReq,same=captureInventoryOwner();
    if(!mockOn){const reply=await invApi('admin_status').catch(()=>null);if(req!==skinReq||!same()||!personalAllowed())return false;if(!verifiedPersonalStatus(reply)){lostPersonalProof(reply);toast('Skin preview requires owner verification.');return false;}}
    if(req!==skinReq||!same()||!personalAllowed())return false;
    if(!setOwnerFootSkin(id,personalAllowed))return false;
    savePersonal('skin',id);paintOwnerSkin();toast(id==='profile'?'Using profile skin':id[0].toUpperCase()+id.slice(1)+' skin active');return true;
  }
  function paintAuraColor(){
    const wallet=walletSession()?.wallet||'',verified=!!wallet&&auraProof(wallet)==='held',privatePreview=localOwnerAura.available();
    const canChoose=personalAllowed()&&!mockOn&&st.how==='server'&&(verified||privatePreview);
    const selected=verified?auraPreference(wallet,{owner:true}).color:personalPrefs.auraColor||'gold';
    panel?.querySelectorAll('[data-a="self-aura-color"]').forEach(b=>{
      const on=b.dataset.color===selected;b.disabled=!canChoose;
      b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
    });
    const note=panel?.querySelector('[data-aura-color-note]');
    if(note)note.textContent=verified?'Personal NFT aura tint; other players see the default aura.':
      'Personal preview tint. Turn My Local Aura on to see it; other players cannot see this preview.';
  }
  function selectOwnerAuraColor(key){
    if(!personalAllowed()||mockOn||st.how!=='server'||!Object.hasOwn(AURA_COLORS,key))return false;
    const wallet=walletSession()?.wallet||'';
    if(wallet&&auraProof(wallet)==='held'){
      if(!setAuraPreference(wallet,{color:key},{owner:true,verified:true}))return false;
    }else{
      if(!localOwnerAura.available()||!localOwnerAura.setColor?.(key))return false;
      savePersonal('auraColor',key);
    }
    paintAuraColor();return true;
  }
  function paintLocalAura() {
    const b=panel?.querySelector('[data-a="self-aura"]');if(!b)return;
    const on=localOwnerAura.visible(), pending=localOwnerAura.pending(), wanted=personalPrefs.aura;
    b.disabled=mockOn||pending||!personalAllowed()||!localOwnerAura.available();
    b.textContent=!localOwnerAura.available()?'MY AURA: USE CLOTHING':pending&&!on?'MY LOCAL AURA: CHECKING…':wanted&&!on?'MY LOCAL AURA: ON · VERIFYING':`MY LOCAL AURA: ${on?'ON':'OFF'}`;
    b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(wanted||on));paintAuraColor();
  }
  addEventListener('pfp-owner-aura-preview',paintLocalAura);
  addEventListener('pfp-aura-proof',()=>{
    // A linked owner's private tint survives a held-proof transition without
    // ever projecting the private preview as a signed wallet aura.
    if(personalAllowed()&&!mockOn&&st.how==='server'&&(!ctx.game?.state||ctx.game.state==='playing')&&localOwnerAura.available()&&personalPrefs.aura&&!localOwnerAura.wanted?.()&&!localOwnerAura.pending()){
      localOwnerAura.setColor?.(personalPrefs.auraColor||'gold');void localOwnerAura.restore?.(true);
    }
    paintLocalAura();
  });
  addEventListener('pfp-xp-identity',paintLocalAura);
  async function toggleLocalAura() {
    if(!personalAllowed()||mockOn||st.how!=='server'||!localOwnerAura.available()||localOwnerAura.pending())return;
    if(personalPrefs.aura||localOwnerAura.visible()){localOwnerAura.clear?.();savePersonal('aura',false);paintLocalAura();return;}
    const same=personalProof;localOwnerAura.setColor?.(personalPrefs.auraColor||'gold');
    if(await localOwnerAura.toggle()&&same===personalProof&&personalAllowed()){savePersonal('aura',true);paintLocalAura();}
    else toast('Local aura requires a verified owner device.');
  }
  function pills() { const a = []; if (ADM.noclip) a.push('🕊️ NOCLIP'); if (ADM.god) a.push('⚡ GOD'); if (ADM.invisible) a.push('👻 CLOAKED'); if (st.esp) a.push('👁️ ESP'); if (ADM.runMul > 1) a.push(`RUN ${ADM.runMul}×`); if (ADM.swimMul > 1) a.push(`SWIM ${ADM.swimMul}×`); if(ADM.jumpMul>1)a.push(`JUMP ${ADM.jumpMul}×`); if(ADM.noclipMul>1)a.push(`FLY ${ADM.noclipMul}×`);return a; }
  function paintSharedRaid(){
    if(!panel)return;
    const status=dock()?.sharedRaidStatus?.(),snapshot=status?.snapshot,enabled=status?.supported===true&&personalAllowed()&&!mockOn;
    const active=snapshot?.phase==='waiting'||snapshot?.phase==='live',blocked=!!status?.busy;
    const q=k=>panel.querySelector('[data-a="'+k+'"]');
    if(q('shared-raid-start'))q('shared-raid-start').disabled=!enabled||active||blocked;
    if(q('shared-raid-stop'))q('shared-raid-stop').disabled=!enabled||!active||blocked;
    if(q('shared-raid-refresh'))q('shared-raid-refresh').disabled=!enabled||blocked;
    const line=panel.querySelector('[data-live-raid-status]');
    if(line){const text=!enabled?'Live shared battle not enabled':active?(snapshot.phase==='waiting'?'Assembling defenders in '+snapshot.room:'Wave '+snapshot.wave+'/3 · Door '+snapshot.doorHp+'/300 HP'):'Ready to schedule in your public Harbor';if(line.textContent!==text)line.textContent=text;}
    const setup=panel.querySelector('[data-raid-probe]'),probe=raidProbe.state(),certified=ctx.game?.raidRoleCertifiedV1===true,canVerify=personalAllowed()&&!mockOn&&st.how==='server'&&!enabled&&(ctx.game?.raidRoleProbeV1===true||certified);
    if(setup){setup.hidden=!canVerify;const button=q('shared-raid-verify');if(button)button.disabled=!canVerify||probe.busy||certified||ctx.game?.raidRoleProbeV1!==true;
     const line=setup.querySelector('[data-raid-probe-status]'),msg=probe.busy?'Verifying hosted role and no-lease denial…':certified?'Hosted raid connection verified · release checks still required · no battle started':probe.verified?'Probe passed · waiting for server certificate status':probe.result===false?'Verification failed · raid remains disabled · retry after a minute':'One-time hosted server connection verification. Does not start a raid.';
     if(line.textContent!==msg)line.textContent=msg;}
    const practice=panel.querySelector('[data-thorn-practice-card]');if(practice)practice.hidden=enabled;
  }
  function paint() {
    paintSharedRaid();
    const raid=panel?.querySelector('[data-thorn-status]'),rs=dock()?.thornPracticeStatus?.();
    if(raid&&rs)raid.textContent=rs.state==='idle'?'Travel to Thornwatch after starting.':rs.state==='waiting'?'Waiting near Thornwatch · '+rs.distance+' m':rs.state==='fighting'?'Wave '+rs.wave+'/3 · Door '+rs.hp+'/300 HP':rs.state.toUpperCase()+' · no rewards';
    if (!panel) return;
    panel.querySelectorAll('.pw button').forEach(b => { const k = b.dataset.p, on = k === 'esp' ? st.esp : !!ADM[k]; b.classList.toggle('on', on);
      b.setAttribute('aria-pressed',String(on));
      const [title,desc] = { noclip: ['🕊️ NOCLIP','Fly through terrain'],god:['⚡ GOD MODE','Protect your health'],invisible:['👻 INVISIBLE','Hide from other pirates'],esp:['👁️ 3D ESP','Track nearby pirates'] }[k];
      b.innerHTML = `<strong>${title}</strong><small>${desc}</small><span>${on?'ACTIVE':'OFF'}</span>`; });
    panel.querySelectorAll('.spd button[data-s]').forEach(b => b.classList.toggle('on', +b.dataset.s === ADM.noclipMul));
    panel.querySelectorAll('[data-ms]').forEach(b => { const on = +b.dataset.mv === ADM[speedKey(b.dataset.ms)]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    panel.querySelector('.pills').innerHTML = pills().map(p => `<span class="pill">${escHtml(p)}</span>`).join(' · ');
    paintRoster(); paintPocket(); paintSpawn(); paintLocalAura();paintOwnerSkin();
  }
  function paintRoster() {
    const box = panel?.querySelector('.ros'); if (!box) return;
    const active = document.activeElement;
    const action = box.contains(active) ? active.closest('button[data-a]') : null;
    const net = action?.closest('[data-net]')?.dataset.net;
    const previous = net && st.roster.find(p=>p.net===net);
    const me = meNow(), all = roster(); st.roster = all; const f=(st.pf||'').toLowerCase();const list=all.filter(p=>!f||[p.name,p.room,p.mode].join(' ').toLowerCase().includes(f));panel.querySelector('.roster-count').textContent=`${list.length} / ${all.length} LIVE PLAYERS`;
    box.innerHTML = list.length ? list.map(p => `<div class="pl${p.frozen ? ' frozen' : ''}" data-net="${escHtml(p.net)}"><div><div class="n">${p.frozen ? '❄️ ' : ''}${escHtml(p.name)}</div>
      <div class="m">${escHtml(p.room || '')} · ${escHtml(p.frozen ? '❄️ Frozen' : p.mode || '')}${p.here ? ` · ${Math.round(dist2d(p, me))} m` : ''}</div></div>
      <div class="bt"><button data-a="tp">TP</button><button class="fz" data-a="fz"${p.pid&&!freezeFlights.has(p.pid) ? '' : ' disabled title="Waiting for verified player or pending freeze"'}>${p.frozen ? '🔥 UNFREEZE' : '❄️ FREEZE'}</button><button data-a="pk"${p.pid ? '' : ' disabled'}>🎒 POCKETS</button><button data-a="ban-inspect"${/^dev:[0-9a-f]{24}$/.test(p.pid||"") ? '' : ' disabled'}>ACCOUNT BAN</button></div></div>`).join('')
      : f?'<div class="empty">No pirates match your search.</div>':'<div class="empty">No other pirates right now.</div>';
    if (!action) return;
    const next = list.find(p=>p.net===net);
    // Never move focus to another captain or to an action whose meaning changed.
    const same = previous && next && previous.pid===next.pid
      && (action.dataset.a!=='fz' || previous.frozen===next.frozen);
    const exact = same && [...box.querySelectorAll('button[data-a]:not(:disabled)')]
      .find(b=>b.dataset.a===action.dataset.a && b.closest('[data-net]')?.dataset.net===net);
    const target = exact || box;
    if (!restorePadFocus(action,target)) target?.focus({preventScroll:true});
  }
  function paintPocket() {
    const box = panel?.querySelector('.pk'); if (!box) return; const P = st.pocket, who = st.roster.find(r => r.pid === st.pocketFor) || { name: st.pocketName || 'PIRATE' };
    box.hidden = !st.pocketFor; if (!st.pocketFor) return;
    const cat = spawnCatalog().filter(c=>!c.locked&&!mapExclusive(c.key)), f = st.filter.toLowerCase(), opts = cat.filter(c => !f || (c.name + ' ' + c.key + ' ' + c.group).toLowerCase().includes(f));
    const groups = [...new Set(opts.map(o => o.group))];
    const locked=!P||!!pocketMutation||!personalAllowed(),disabled=locked?' disabled':'';
    const selected=opts.find(o=>o.key===st.sel)||opts[0];
    st.sel=selected?.key||'';
    const single=st.sel.startsWith('wpn:');
    const giveDisabled=locked||!selected?' disabled':'';
    const gunPending=st.pendingGunTake?.pid===st.pocketFor?st.pendingGunTake:null;
    const rows = P ? (P.items || []).map(it => { const i = itemInfo(it.item) || { name: it.item, icon: '❔', rarity: 'common' }, rc = RARITY_COLOR[i.rarity] || '#ccc';
      return `<div class="it" data-item="${escHtml(it.item)}"><span class="q">${it.qty | 0}×</span><span class="nm">${itemIconHtml(i, '', it.item)} ${escHtml(i.name)}</span><span class="rb" style="color:${escHtml(rc)}">${escHtml(i.rarity || '')}</span><button data-a="t1"${disabled}>TAKE 1</button><button data-a="ta"${disabled}>TAKE ALL</button></div>`; }).join('') || '<div class="empty">empty pockets</div>' : `<div class="empty" role="status">${escHtml(st.pocketError||'Opening pockets…')}</div>`;
    box.innerHTML = `<div class="ph"><span>🎒 ${escHtml(who.name)}'s Pockets · 💰 ${P?formatGoldAmount(P.gold|0)+' Booty':'— Booty'}${P?.pending ? ` <small>(${(P.pending | 0) > 0 ? '+' : ''}${formatGoldAmount(P.pending | 0)} waiting)</small>` : ''}</span><span><button data-a="pref">↻ Refresh</button> <button data-a="pclose">✕</button></span></div>
      ${gunPending?`<div class="empty" role="status">Pending musket transfer: ${escHtml(itemLabel(gunPending.item))} · ${gunPending.all?'ALL':gunPending.qty}. <button data-a="gun-retry"${disabled}>RETRY EXACT TRANSFER</button></div>`:''}
      <div class="items">${rows}</div>
      <h4>SPAWN / GIVE ITEMS &amp; BOOTY</h4>
      <div class="give"><input class="full" data-i="filter" placeholder="search items (ruby, koi, legendary…)" value="${escHtml(st.filter)}">
        <select data-i="sel">${groups.map(g => `<optgroup label="${escHtml(g)}">${opts.filter(o => o.group === g).map(o => `<option value="${escHtml(o.key)}"${o.key === st.sel ? ' selected' : ''}>${escHtml(o.icon + ' ' + o.name + ' · ' + o.rarity)}</option>`).join('')}</optgroup>`).join('')}</select>
        <input data-i="qty" type="number" min="1" max="${single?1:99}" value="1" aria-label="Item quantity"${single||locked||!selected?' disabled':''}>
        <small class="full" data-pocket-quantity-note aria-live="polite">${!selected?'No matching items.':single?'One weapon per grant.':'1–99 items per grant.'}</small>
        <div class="row"><button class="act" data-a="give"${giveDisabled}>+ ADD ITEM</button></div>
        <input data-i="gold" type="number" min="1" max="1000000" value="1000" placeholder="Booty">
        <span></span>
        <div class="row"><button class="act" data-a="g+"${disabled}>+ BOOTY</button><button class="act" data-a="g-"${disabled}>- BOOTY</button></div></div>`;
  }
  // ---- [admin-spawn] ITEM SPAWNER + MAX UPGRADE (own pockets; the server re-checks owner on every call) ----
  const myPid = () => { const n = myNet(); return st.server.find(p => p.net === n)?.pid || st.mine?.pid || st.mePid || null; }; // [roster fix] owner's own pid comes back as r.me
  let spawnRowsKey='', upgradeKey='';
  const spawnItems=spawnCatalog(), spawnGroups=[...new Set(spawnItems.map(c=>c.group))];
  const selectedSpawn=()=>spawnItems.find(c=>c.key===st.ssel);
  function paintSpawn() {
    const box = panel?.querySelector('.sp'); if (!box || st.tab!=='items') return;
    if(!box._mounted){
      box._mounted=true;
      box.innerHTML=`<div class="spawn-browser">
        <div class="spawn-search-row"><label class="spawn-search"><span>Search inventory catalog</span><input type="search" data-i="sf" placeholder="Search ${spawnItems.length} items, e.g. navy lv 20" autocomplete="off"></label><button type="button" data-a="sclear" class="act">Clear filters</button></div>
        <div class="spawn-filters"><label>Category<select data-i="sg"><option value="">All categories</option>${spawnGroups.map(g=>`<option value="${escHtml(g)}">${escHtml(g)}</option>`).join('')}</select></label><label>Rarity<select data-i="sr"><option value="">All rarities</option>${Object.keys(RARITY_COLOR).map(g=>`<option value="${escHtml(g)}">${escHtml(g)}</option>`).join('')}</select></label></div>
        <div class="spawn-results" role="region" tabindex="0" aria-label="Catalog results"></div>
        <nav class="spawn-pages" aria-label="Catalog pages"><button type="button" class="act" data-a="spage" data-delta="-1">‹ Previous</button><output aria-live="polite"></output><button type="button" class="act" data-a="spage" data-delta="1">Next ›</button></nav>
      </div>
      <div class="spawn-detail">
        <div class="spawn-preview"></div>
        <div class="spawn-quantity"><label>Quantity<div class="spawn-stepper"><button data-a="sqstep" data-delta="-1" aria-label="Decrease quantity">−</button><input data-i="sq" type="number" min="1" max="99" value="1" aria-label="Spawn quantity"><button data-a="sqstep" data-delta="1" aria-label="Increase quantity">+</button></div></label>
        <div class="spawn-presets">${[1,5,10,25,99].map(q=>`<button data-a="sqpreset" data-qty="${q}">${q}</button>`).join('')}</div></div>
        <button class="act spawn-go" data-a="spawn" disabled>Choose an item</button><div class="spawn-message" role="status" aria-live="polite"></div>
      </div>
      <div class="spawn-upgrade"><h4><span>WEAPON UPGRADES</span><button data-a="mref">↻ LOAD MINE</button></h4><p>+1 or Max creates an upgraded copy and keeps your original. Map-only weapons remain excluded.</p><div class="items" role="region" tabindex="0" aria-label="Eligible weapons"></div><nav class="spawn-pages" aria-label="Upgrade pages"><button type="button" class="act" data-a="upage" data-delta="-1">‹ Previous</button><output aria-live="polite"></output><button type="button" class="act" data-a="upage" data-delta="1">Next ›</button></nav><button class="act" data-a="maxall" disabled>MAX ALL ELIGIBLE</button></div><section class="adm-card spawn-parrots" hidden><h4>PARROT UPGRADES <button type="button" data-a="bird-ref">↻ REFRESH</button></h4><p>Level up your own existing parrots. Max is level 10; name, color and equipment stay unchanged.</p><div class="bird-list" aria-label="Your parrots"></div><div class="adm-msg" data-status="birds" role="status"></div><button type="button" class="act" data-a="self-tool" data-tool="parrots">Open Parrot Cage</button></section>
      <section class="adm-card spawn-booty" hidden><h4>GIVE MYSELF BOOTY</h4><p>Credit your own verified owner save, not another player. A single grant is capped at 1,000,000 Booty.</p><label class="booty-credit">Amount<input type="number" min="1" max="1000000" step="1" value="1000" data-i="self-booty-amount"></label><button type="button" class="act spawn-go" data-a="self-booty" disabled>Give myself Booty</button><div class="adm-msg" data-status="booty" role="status"></div></section>`;
      const observer=typeof ResizeObserver==='function' ? new ResizeObserver(()=>{if(st.open&&st.tab==='items')paintSpawn();}) : null;
      for(const list of box.querySelectorAll('.spawn-results,.spawn-upgrade .items')) observer?.observe(list);
    }
    const upgrades=st.sm==='upgrades',parrots=st.sm==='parrots',booty=st.sm==='booty';
    box.querySelector('.spawn-browser').hidden=upgrades||parrots||booty;
    box.querySelector('.spawn-detail').hidden=upgrades||parrots||booty;
    box.querySelector('.spawn-upgrade').hidden=!upgrades;
    box.querySelector('.spawn-parrots').hidden=!parrots;
    box.querySelector('.spawn-booty').hidden=!booty;
    panel.querySelectorAll('[data-a="smode"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===(st.sm||'browse'))));
    if(parrots){paintBirds(box);return;}
    if(booty){paintBooty(box);return;}
    const opts=filterSpawnCatalog(spawnItems,{group:st.sg,rarity:st.sr,query:st.sf});
    if(!opts.some(c=>c.key===st.ssel))st.ssel='';
    const filterKey=[st.sg,st.sr,st.sf].join('|');
    if(st.spawnFilterKey!==filterKey){st.spawnFilterKey=filterKey;st.spawnPage=0;}
    const list=box.querySelector('.spawn-results');
    const grid=getComputedStyle(list);
    const row=parseFloat(grid.gridAutoRows)||54, gap=parseFloat(grid.rowGap)||6;
    const perPage=Math.max(1,Math.floor((list.clientHeight-6+gap)/(row+gap)))*2;
    const page=paginateSpawn(box.querySelector('.spawn-browser .spawn-pages'),opts.length,perPage,'spawnPage',`${opts.length} of ${spawnItems.length} items`);
    const visible=opts.slice(page*perPage,(page+1)*perPage);
    const key=String(relicReady)+'|'+visible.map(c=>c.key).join('|');
    if(key!==spawnRowsKey || !list._loaded){
      spawnRowsKey=key;list._loaded=true;
      list.innerHTML=visible.map(o=>`<button class="spawn-card" type="button" data-a="pick" data-key="${escHtml(o.key)}" aria-pressed="false"><span class="spawn-art">${itemIconHtml(itemInfo(o.key)||o,'❔',o.key)}</span><span class="spawn-label"><b>${escHtml(o.name)}</b><small style="color:${escHtml(RARITY_COLOR[o.rarity]||'#ccc')}">${escHtml(o.rarity)}${o.locked?(relicReady?' · OWNER SPAWN':' · MAP ONLY'):''}</small></span>${o.locked&&!relicReady?'<span class="spawn-lock" aria-label="Locked">🔒</span>':''}</button>`).join('')||'<div class="empty">No matching items. Try fewer filters.</div>';
    }
    list.querySelectorAll('[data-a="pick"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.key===st.ssel)));
    const o=selectedSpawn(), locked=!!o?.locked&&!relicReady, weapon=o?.key.startsWith('wpn:');
    const preview=box.querySelector('.spawn-preview'),previewKey=(o?.key||'')+'|'+relicReady;
    if(preview._key!==previewKey){
      preview._key=previewKey;
      preview.innerHTML=o?`<span class="spawn-art">${itemIconHtml(itemInfo(o.key)||o,'❔',o.key)}</span><div><small>${escHtml(o.group)} · <span style="color:${escHtml(RARITY_COLOR[o.rarity]||'#ccc')}">${escHtml(o.rarity)}</span></small><b>${escHtml(o.name)}</b><small>${locked?'Earn through legendary treasure maps.':o.locked?'Owner only. Adds one relic to your inventory.':weapon?'One weapon per grant.':'Add directly to your inventory.'}</small></div>`:'<span class="spawn-art">◆</span><div><b>No item selected</b><small>Pick an item above to view details.</small></div>';
    }
    const q=spawnQuantity(o?.key,st.sq), input=box.querySelector('[data-i="sq"]');
    input.disabled=!o||locked||weapon||!!st.spawnBusy;
    if(document.activeElement!==input||input.disabled)input.value=q;
    box.querySelectorAll('[data-a="sqstep"],[data-a="sqpreset"]').forEach(b=>{b.disabled=input.disabled;b.classList.toggle('chosen',+b.dataset.qty===q);});
    const go=box.querySelector('[data-a="spawn"]');
    go.disabled=!o||locked||!!st.spawnBusy;
    go.textContent=st.spawnBusy?'Working…':!o?'Choose an item':locked?'Map reward only':`+ Spawn ${q}× to me`;
    const mine=(st.mine?.items||[]).filter(it=>maxKeyOf(it.item));
    const upgradeList=box.querySelector('.spawn-upgrade .items');
    const upSize=Math.max(1,Math.floor(upgradeList.clientHeight/46));
    const upPage=paginateSpawn(box.querySelector('.spawn-upgrade .spawn-pages'),mine.length,upSize,'upgradePage');
    const upVisible=mine.slice(upPage*upSize,(upPage+1)*upSize);
    const mk=JSON.stringify(upVisible.map(it=>[it.item,it.qty]))+String(!!st.mine);
    if(mk!==upgradeKey){
      upgradeKey=mk;
      upgradeList.innerHTML=st.mine?(upVisible.map(it=>`<div class="it" data-item="${escHtml(it.item)}"><span class="nm">${itemIconHtml(itemInfo(it.item)||{},'❔',it.item)} ${escHtml(itemLabel(it.item))}</span><span class="weapon-actions"><button data-a="next" aria-label="Upgrade one level of ${escHtml(itemLabel(it.item))}">+1</button><button data-a="max" aria-label="Max copy of ${escHtml(itemLabel(it.item))}">MAX</button></span></div>`).join('')||'<div class="empty">No eligible weapons to upgrade.</div>'):'<div class="empty">Load your inventory to see eligible weapons.</div>';
    }
    box.querySelector('[data-a="maxall"]').disabled=!ownTools.weapons||!mine.length||!!st.spawnBusy;
    box.querySelectorAll('[data-a="max"],[data-a="next"]').forEach(b=>b.disabled=!ownTools.weapons||!!st.spawnBusy);box.querySelectorAll('[data-a="mref"]').forEach(b=>b.disabled=!!st.spawnBusy);
  }
  function paginateSpawn(nav,count,size,field,summary){
    const pages=Math.max(1,Math.ceil(count/size));
    const page=st[field]=Math.max(0,Math.min(pages-1,st[field]||0));
    const [prev,next]=nav.querySelectorAll('button');
    prev.disabled=page===0;
    next.disabled=page===pages-1;
    const text=`Page ${page+1} of ${pages}${summary?' · '+summary:''}`;
    const out=nav.querySelector('output');
    if(out.textContent!==text)out.textContent=text;
    return page;
  }
  function spawnMessage(t,error=false){
    const el=panel?.querySelector('.spawn-message');if(el){el.textContent=t;el.classList.toggle('error',error);}
  }
  async function loadMine() { const pid = myPid(); if (!pid) { await refreshServer(); } const id = myPid(); if (!id) return toast('your id is not on the roster yet: sail / walk a moment, then ↻');
    const r = await call('admin_pocket_get', { target_pid: id }); st.mine = r?.ok ? { ...r, pid: id } : null; if (!r?.ok) toast(`my pockets: ${r?.error || 'offline'}`); paintSpawn(); }
  async function spawnMe(item, qty) {
    if(!st.owner||!spawnItems.some(c=>c.key===item))return false;
    const relic=mapExclusive(item), epoch=relicEpoch;
    if(relic&&!relicReady)return false;
    qty=spawnQuantity(item,qty);
    if (!relic&&!myPid()) await refreshServer(); let pid = relic ? null : myPid();
    if (!relic&&!pid) {const msg='Your ID is not on the roster yet.';toast(msg);spawnMessage(msg,true);return false;}
    const r = relic
      ? (mockOn ? mockApi('admin_spawn_relic',{item,qty:1}) : await call('admin_spawn_relic',{item,qty:1}))
      : await call('admin_pocket_give', { target_pid: pid, item, qty });
    if(relic&&epoch!==relicEpoch)return false;
    if(relic&&!r?.ok&&r?.status===403)updateRelicCapability(r);
    if(relic)pid=r?.pid;
    if (!r?.ok) {const msg=`Could not spawn ${itemLabel(item)}: ${r?.error || 'refused'}`;if(!st.open||st.tab!=='items')toast(msg);spawnMessage(msg,true);return false;}
    if (r.target) st.mine = { ...r.target, pid }; refreshMyPockets(); const msg=`Spawned ${relic?r.gave?.qty:qty}× ${itemLabel(item)}.`;if(!st.open||st.tab!=='items')toast(msg);spawnMessage(msg);paintSpawn(); return true;
  }
  async function spawnTask(fn){
    if(st.spawnBusy||!st.owner)return;
    st.spawnBusy=true;paintSpawn();
    try{return await fn();}finally{st.spawnBusy=false;paintSpawn();}
  }
  async function upgradeWeapons(items,mode) {
    if(!ownTools.weapons)return toast('Owner verification required.');
    const epoch=upgradeEpoch,same=captureInventoryOwner();
    // When the new dedicated endpoint is not deployed, preserve the current
    // owner-only grant capability via the existing API, using a fresh server
    // resolved self PID and actual inventory. Never reuse a cached peer PID.
    const status=await call('admin_status');
    if(epoch!==upgradeEpoch||!same()||!status?.ok||status.owner!==true)return;
    updateRelicCapability(status);
    let ownerPid=null;
    if(!ownTools.weaponNative){
      const roster=await call('admin_players');
      if(epoch!==upgradeEpoch||!same()||!roster?.ok||typeof roster.me!=='string')return toast('Could not verify your own account.');
      ownerPid=roster.me;
      const pocket=await call('admin_pocket_get',{target_pid:ownerPid});
      if(epoch!==upgradeEpoch||!same()||!pocket?.ok)return toast('Your inventory is unavailable.');
      st.mine={...pocket,pid:ownerPid};
    }
    let n=0;
    for(const source of items){
      if(epoch!==upgradeEpoch||!same())break;
      const k=mode==='next'?nextKeyOf(source):maxKeyOf(source);
      if(!k||(!ownTools.weaponNative&&!st.mine?.items?.some(p=>p.item===source&&p.qty>0)))continue;
      const r=ownTools.weaponNative?await call('admin_weapon_upgrade',{source,mode}):await call('admin_pocket_give',{target_pid:ownerPid,item:k,qty:1});
      if(epoch!==upgradeEpoch||!same())return;
      if(r?.ok&&r.gave?.item===k){if(!ownTools.weaponNative||r.changed===true)n++;if(r.target)st.mine={...r.target,pid:ownTools.weaponNative?r.pid:ownerPid};}
      else{toast(r?.error||'Upgrade unavailable. Refresh inventory before retrying.');break;}
    }
    if(n)refreshMyPockets();
    toast(n?`${n} upgraded weapon cop${n===1?'y':'ies'} added.`:'No weapons upgraded.');
    paintSpawn();
  }
  function paintBirds(box){
    const list=box.querySelector('.bird-list'); if(!list)return;
    const key=JSON.stringify([ownTools.parrots,!!st.birdBusy,st.birds]);
    if(list._key!==key){list._key=key;
      list.innerHTML=st.birds?(st.birds.map(p=>{
        const lv=Math.min(10,Math.floor(Math.sqrt((p.xp||0)/100))),disabled=lv>=10||!ownTools.parrots||st.birdBusy;
        return `<div class="bird-card" data-bird-id="${escHtml(p.id)}"><b>${escHtml(p.name||'Macaw')}</b><small>Level ${lv}/10 · ${escHtml(p.color||'')}</small><div class="bird-actions"><button class="act" data-a="bird-next" ${disabled?'disabled':''}>+1 level</button><button class="act" data-a="bird-max" ${disabled?'disabled':''}>Max</button></div></div>`;
      }).join('')||'<div class="empty">No parrots in your inventory.</div>'):'<div class="empty">Refresh to load your parrots.</div>';
    }
    box.querySelector('[data-a="bird-ref"]').disabled=!!st.birdBusy;
    box.querySelector('[data-status="birds"]').textContent=st.birdMessage||(!ownTools.parrots?'Admin parrot upgrades await server support. The normal cage remains available.':'');
  }
  async function loadAdminBirds(){
    if(st.birdBusy||!st.owner)return;
    const ep=upgradeEpoch,same=captureInventoryOwner();st.birdBusy=true;st.birdMessage='Loading parrots…';paintSpawn();
    try{
      const [status,r]=await Promise.all([call('admin_status'),call('parrot_list')]);
      if(ep!==upgradeEpoch||!same())return;
      updateRelicCapability(status);
      if(r?.ok&&Array.isArray(r.parrots)){
        st.birds=r.parrots.filter(p=>typeof p?.id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(p.id)&&Number.isInteger(p.xp)&&p.xp>=0&&p.xp<=10000);
        dispatchEvent(new CustomEvent('pfp-parrot-state',{detail:{parrots:st.birds,equipped:r.equipped||null}}));st.birdMessage='';
      }else st.birdMessage='Could not load parrots. Try Refresh.';
    }finally{st.birdBusy=false;paintSpawn();}
  }
  async function upgradeBird(id,mode){
    const p=st.birds?.find(b=>b.id===id);
    if(!p||st.birdBusy||!ownTools.parrots||!['next','max'].includes(mode)||p.xp>=10000)return;
    const ep=upgradeEpoch,same=captureInventoryOwner();st.birdBusy=true;st.birdMessage='Saving upgrade…';paintSpawn();
    let r;
    try{r=await call('admin_parrot_upgrade',{id,mode,expectedXp:p.xp});if(ep!==upgradeEpoch||!same())return;
      if(r?.ok&&r.id===id&&Number.isInteger(r.xp)){p.xp=r.xp;st.birdMessage=`Parrot level ${r.lv}/10 saved.`;}
      else st.birdMessage=r?.status===409?'Parrot changed. Refresh before trying again.':r?.error||'Upgrade unavailable. Refresh before retrying.';
    }finally{st.birdBusy=false;paintSpawn();}
    if(r?.ok||r?.status===409){const message=st.birdMessage;await loadAdminBirds();if(ep===upgradeEpoch&&same()){st.birdMessage=message;paintSpawn();}}
  }
  const pendingBootyKey='pfp_admin_self_booty_pending_v1';
  function readPendingBooty(){try{const p=JSON.parse(localStorage.getItem(pendingBootyKey));return p&&typeof p.req==='string'&&Number.isInteger(p.delta)&&p.delta>0&&p.delta<=1000000?p:null;}catch{return null;}}
  function setPendingBooty(p){try{if(p){localStorage.setItem(pendingBootyKey,JSON.stringify(p));return readPendingBooty()?.req===p.req;}localStorage.removeItem(pendingBootyKey);return true;}catch{return false;}}
  function paintBooty(box){
    const input=box.querySelector('[data-i="self-booty-amount"]'),btn=box.querySelector('[data-a="self-booty"]');
    if(!input||!btn)return;
    const pending=st.bootyPending||readPendingBooty();if(pending&&document.activeElement!==input)input.value=pending.delta;
    input.disabled=!!st.bootyBusy||!!pending||!ownTools.booty;
    btn.disabled=!!st.bootyBusy||!ownTools.booty;
    btn.textContent=st.bootyBusy?'Saving…':pending?'Retry same credit':'Give myself Booty';
    box.querySelector('[data-status="booty"]').textContent=st.bootyMessage||(!ownTools.booty?'Owner Booty credit awaits server support.':pending?'A credit is pending. Retry uses the same receipt ID.':'');
  }
  async function giveSelfBooty(){
    if(!ownTools.booty||!st.owner||st.bootyBusy)return;
    const existing=st.bootyPending||readPendingBooty(),amount=Number(panel.querySelector('[data-i="self-booty-amount"]')?.value);
    if(!existing&&(!Number.isInteger(amount)||amount<1||amount>1000000)){st.bootyMessage='Enter 1 to 1,000,000 Booty.';paintSpawn();return;}
    const pending=existing||{delta:amount,req:crypto.randomUUID()};if(!setPendingBooty(pending)){st.bootyMessage='Unable to save the retry receipt on this device. No credit sent.';paintSpawn();return;}st.bootyPending=pending;
    const ep=upgradeEpoch,same=captureInventoryOwner();st.bootyBusy=true;st.bootyMessage='Saving server credit…';paintSpawn();
    try{
      await pvp()?.flushNow?.();if(ep!==upgradeEpoch||!same())return;
      const r=await call('admin_self_booty',pending);
      if(ep!==upgradeEpoch||!same())return;
      if(r?.ok&&r.req===pending.req&&r.delta===pending.delta){
        st.bootyPending=null;setPendingBooty(null);
        st.bootyMessage=`${formatGoldAmount(r.delta)} Booty credited to your owner save.`;
        // Let existing group sync adopt server drift; never add delta locally.
        await pvp()?.flushNow?.();
      }else if([400,403,409].includes(r?.status)){
        st.bootyPending=null;setPendingBooty(null);st.bootyMessage=r?.error||'Credit refused.';
      }else st.bootyMessage='Credit not confirmed. Retry the same request; no second credit is created.';
    }finally{st.bootyBusy=false;paintSpawn();}
  }
  function onInput(e) {
    const si = e.target.dataset.i;
    if(si==='sf'){st.sf=e.target.value.slice(0,80);paintSpawn();return;}
    if(si==='sg'){st.sg=e.target.value;paintSpawn();return;}
    if(si==='sr'){st.sr=e.target.value;paintSpawn();return;}
    if(si==='sq'){st.sq=spawnQuantity(selectedSpawn()?.key,e.target.value);if(e.type==='change')e.target.value=st.sq;paintSpawn();return;}
    if(si==='pf'){st.pf=e.target.value.slice(0,80);paintRoster();return;}
    return onInput0(e); }
  function onInput0(e) { if (e.target.dataset.wi || e.target.dataset.wf) return WA.input(e.target, e.type === 'change'); const i = e.target.dataset.i; if (i === 'filter') { st.filter = e.target.value.slice(0, 40); const pos = e.target.selectionStart; paintPocket(); const n = panel.querySelector('[data-i="filter"]'); n?.focus(); n?.setSelectionRange(pos, pos); } else if (i === 'sel') {
    st.sel = e.target.value;
    const qty=panel.querySelector('[data-i="qty"]'), note=panel.querySelector('[data-pocket-quantity-note]');
    const single=st.sel.startsWith('wpn:'), locked=!st.pocket||!!pocketMutation||!personalAllowed();
    if(qty){qty.max=single?'1':'99';qty.value=String(spawnQuantity(st.sel,qty.value));qty.disabled=single||locked||!st.sel;}
    if(note)note.textContent=!st.sel?'No matching items.':single?'One weapon per grant.':'1–99 items per grant.';
  } else if(i==='qty'&&e.type==='change')e.target.value=String(spawnQuantity(st.sel,e.target.value)); }
  let shopOpening = false, shopIdentity = 0;
  addEventListener('pfp-xp-identity', () => { shopIdentity++; });
  async function openAdminShop(key) {
    const spec = Object.hasOwn(ADMIN_SHOPS, key) && ADMIN_SHOPS[key];
    if (!st.owner || !spec || shopOpening) return false;
    const inHarbor = () => pvp()?.where === 'harbor' && !pvp()?.spectating && !!dock()?.on;
    if (!inHarbor()) { toast('Shop shortcuts are available in Harbor.'); return false; }
    shopOpening = true; const identity = shopIdentity;
    try {
      const owner = mockOn ? { ok: true, owner: true } : await call('admin_status');
      if (!st.owner || identity !== shopIdentity || !inHarbor()) return false;
      if (!owner?.ok || owner.owner !== true) { toast('Shop shortcuts require the owner account.'); return false; }
      if (!(await window.openShop?.({ ...spec, from: 'island' }))) { toast('The shop is offline. Try again.'); return false; }
      if (identity !== shopIdentity || !inHarbor()) { window.closeShop?.(); return false; }
      setOpen(false);
      return true;
    } catch { toast('The shop is offline. Try again.'); return false; }
    finally { shopOpening = false; }
  }
  async function openAdminSelfTool(key) {
    if(!st.owner||!['workshop','parrots'].includes(key)||shopOpening)return false;
    const d=dock(), identity=shopIdentity;
    if(pvp()?.where!=='harbor'||pvp()?.spectating||!d?.on)return toast('Personal shortcuts are available in Harbor.');
    shopOpening=true;
    try{
      const result=await d.adminPersonalTool?.(key);
      if(identity!==shopIdentity||!st.owner)return false;
      if(!result?.ok){toast(result?.error||'This tool is unavailable. Try again.');return false;}
      setOpen(false);return true;
    }catch{toast('This tool could not open. Try again.');return false;}
    finally{shopOpening=false;}
  }
  async function onClick(e) {
    if (e.target.closest('[data-a="portal"]') && personalAllowed()) {
      const proof=personalProof,same=captureInventoryOwner(),identity=shopIdentity;
      const current=()=>personalAllowed()&&same()&&proof===personalProof&&identity===shopIdentity;
      setOpen(false);
      const onDenied=r=>{if(current()&&deniedPersonalStatus(r))lostPersonalProof(r);};
      const back = async () => {
        if(!current())return;
        if(!mockOn){
          const r=await call('admin_status');
          if(!current())return;
          if(!verifiedPersonalStatus(r)){onDenied(r);return;}
        }
        setOpen(true);panel?.querySelector('[data-a="portal"]')?.focus({preventScroll:true});
      };
      import('./adminPortal.js').then(m => {
        if(!current())return;
        return m.openAdminPortal({
          current,onDenied,call:(a,b)=>invApi(a,b),chart:()=>dock()?.islandMap,
          self:()=>{const w=whereNow();return w?{net:myNet(),name:pvp()?.name||'BANKSY',...w}:null;},
          onClose:back,
        });
      }).catch(() => {if(current()){back();toast('Portal could not load; try refreshing.');}});
      return;
    }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.w) return WA.click(b);
    if (b.dataset.p) return setPower(b.dataset.p, b.dataset.p === 'esp' ? !st.esp : !ADM[b.dataset.p]);
    if (b.dataset.ms) return setMovementPower(b.dataset.ms, +b.dataset.mv);
    if (b.dataset.s) return setMovementPower('fly',+b.dataset.s);
    const a = b.dataset.a, row = b.closest('.pl'), net = row?.dataset.net, p = net ? st.roster.find(r => r.net === net) : null;
    if(a==='shared-raid-verify'){if(b.disabled||!personalAllowed()||mockOn||st.how!=='server')return;const ok=await raidProbe.run();if(ok){await WA.fetchWorld();if(ctx.game?.raidRoleCertifiedV1!==true)raidProbe.clear();}if(personalAllowed())toast(ok&&ctx.game?.raidRoleCertifiedV1===true?'Hosted raid server verified. Raid remains disabled pending release checks.':'Server verification not confirmed. Raid remains disabled.');return;}
    if(['shared-raid-start','shared-raid-stop','shared-raid-refresh'].includes(a)){
      if(!personalAllowed()||mockOn||st.how!=='server'||b.disabled)return toast('Verified owner account required.');
      b.disabled=true;
      try{
        const d=dock(),r=a==='shared-raid-start'?await d?.startSharedRaid?.():a==='shared-raid-stop'?await d?.stopSharedRaid?.():{ok:await d?.refreshSharedRaid?.()};
        toast(r?.ok?(a==='shared-raid-start'?'Shared siege scheduled. Travel to Thornwatch.':a==='shared-raid-stop'?'Shared siege stopped.':'Shared siege refreshed.'):r?.why||'Shared battle unavailable.');
        if(r?.ok&&(a==='shared-raid-start'||a==='shared-raid-stop'))send('adm',{k:'raid'}); // peers re-read server projection, never the poke
        if(r?.ok&&a==='shared-raid-start')setOpen(false);
      }finally{paintSharedRaid();}
      return;
    }
    if(a==='thorn-practice-start'||a==='thorn-practice-stop'){
      if(!st.owner||mockOn||st.how!=='server')return toast('Verified owner account required.');
      if(a==='thorn-practice-stop'){dock()?.stopThornPractice?.();return toast('Local practice stopped.');}
      if(b.disabled)return;b.disabled=true;
      try{const result=await dock()?.startThornPractice?.();
        toast(result?.ok?'Local practice scheduled. Travel to Thornwatch.':result?.why||'Enter Harbor first.');
        if(result?.ok)setOpen(false);
      }finally{b.disabled=false;}
      return;
    }
    if (a === 'self-aura') return toggleLocalAura();
    if(a==='self-aura-color')return selectOwnerAuraColor(b.dataset.color);
    if(a==='self-skin')return selectOwnerSkin(b.dataset.skin);
    if (a === 'shop') return openAdminShop(b.dataset.shop);
    if (a === 'self-tool') return openAdminSelfTool(b.dataset.tool);
    if (a === 'x') return setOpen(false);
    if (a === 'tab') return switchTab(b.dataset.tab);
    if (a === 'min') {
      const min=panel.classList.toggle('min');
      b.setAttribute('aria-expanded',String(!min));b.setAttribute('aria-label',min?'Expand menu':'Collapse menu');
      b.textContent=min?'+':'–';return;
    }
    if (a === 'ref') return refreshServer();
    if(a==='ban-list')return refreshAccountBans();
    if(a==='ban-inspect'&&p)return changeAccountBan(p.pid,true);
    if(a==='ban-remove')return changeAccountBan(b.dataset.account,false);
    if (a === 'tp' && p) return jumpTo(p);
    if (a === 'fz' && p) return freeze(p, !p.frozen);
    if (a === 'pk' && p) return openPocket(p);
    if (a === 'pref') return openPocket(st.roster.find(r => r.pid === st.pocketFor && r.net===st.pocketNet) || { pid: st.pocketFor, net:st.pocketNet, name: st.pocketName });
    if(a==='gun-retry'){const p=st.pendingGunTake;if(p?.pid===st.pocketFor)return take(p.item,p.all);return;}
    if (a === 'pclose') { pocketEpoch++;st.pendingGunTake=null;st.pocketFor = null; st.pocket = null;st.pocketNet=null;st.pocketError=''; return paintPocket(); }
    if(a==='smode'){st.sm=['browse','upgrades','parrots','booty'].includes(b.dataset.mode)?b.dataset.mode:'browse';paintSpawn();panel.querySelector('.bd').scrollTop=0;if(st.sm==='parrots'&&!st.birds)loadAdminBirds();return;}
    if(a==='spage'||a==='upage'){
      const f=a==='spage'?'spawnPage':'upgradePage';
      st[f]=(st[f]||0)+Number(b.dataset.delta);
      paintSpawn();
      if(b.disabled)b.closest('nav')?.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
      return;
    }
    if(a==='pick'){st.ssel=b.dataset.key;st.sq=spawnQuantity(st.ssel,st.sq);spawnMessage('');paintSpawn();return;}
    if(a==='sclear'){st.sf=st.sg=st.sr='';for(const i of ['sf','sg','sr'])panel.querySelector('[data-i="'+i+'"]').value='';return paintSpawn();}
    if(a==='sqstep'||a==='sqpreset'){st.sq=spawnQuantity(st.ssel,a==='sqstep'?(st.sq||1)+(+b.dataset.delta):+b.dataset.qty);return paintSpawn();}
    if (a === 'spawn') return spawnTask(()=>spawnMe(st.ssel, st.sq||1));
    if (a === 'mref') return spawnTask(loadMine);
    if(a==='bird-ref')return loadAdminBirds();
    if(a==='bird-next'||a==='bird-max')return upgradeBird(b.closest('[data-bird-id]')?.dataset.birdId,a==='bird-next'?'next':'max');
    if(a==='self-booty')return giveSelfBooty();
    if (a === 'max'||a==='next') { const k = b.closest('.it')?.dataset.item; if (k) return spawnTask(()=>upgradeWeapons([k],a)); }
    if (a === 'maxall') return spawnTask(async()=>{if(!st.mine)await loadMine();return upgradeWeapons((st.mine?.items||[]).map(i=>i.item),'max');});
    const it = b.closest('.it')?.dataset.item;
    if ((a === 't1' || a === 'ta') && it) return take(it, a === 'ta');
    if (a === 'give') { const sel = panel.querySelector('[data-i="sel"]')?.value, q = Math.max(1, Math.min(99, panel.querySelector('[data-i="qty"]')?.value | 0)); if (sel) return give(sel, q); }
    if (a === 'g+' || a === 'g-') { const g = Math.max(1, Math.min(1000000, panel.querySelector('[data-i="gold"]')?.value | 0)); return gold(a === 'g+' ? g : -g); }
  }
  let moderationBusy=false,moderationSerial=0;
  async function refreshAccountBans(){
    if(!personalAllowed()||mockOn)return toast("Verified owner required.");
    const same=captureInventoryOwner(),serial=++moderationSerial,box=panel?.querySelector("[data-ban-list]");
    if(!box)return;box.textContent="Checking account bans…";
    const r=await call("admin_account_online_moderation_v1",{op:"list"});
    if(!same()||!personalAllowed()||serial!==moderationSerial)return;
    if(!r?.ok||!Array.isArray(r.bans)){box.textContent="Account moderation unavailable. No changes made.";return;}
    const rows=r.bans.filter(v=>/^dev:[0-9a-f]{24}$/.test(v?.target||"")&&typeof v.name==="string"&&Number.isSafeInteger(v.revision));
    box.innerHTML=rows.length?rows.slice(0,100).map(v=>`<div class="adm-row"><span>${escHtml(v.name)} <small>Online access suspended</small></span><button class="act" data-a="ban-remove" data-account="${escHtml(v.target)}">UNBAN ACCOUNT</button></div>`).join("")+(rows.length>100?"Showing first 100. Refresh after removing an entry.":""):"No registered accounts are suspended.";
  }
  async function changeAccountBan(pid,active){
    if(!personalAllowed()||mockOn||!/^dev:[0-9a-f]{24}$/.test(pid||""))return toast("Verified registered account required.");
    if(moderationBusy)return;
    moderationBusy=true;
    const same=captureInventoryOwner();
    try{
      const r=await call("admin_account_online_moderation_v1",{op:active?"inspect_roster":"inspect",target:pid});
      if(!same()||!personalAllowed())return;
      if(!r?.ok||r.selected!==pid||!/^dev:[0-9a-f]{24}$/.test(r.target||"")||typeof r.name!=="string"||!Number.isSafeInteger(r.revision)||typeof r.accountEpoch!=="string"||typeof r.active!=="boolean")return toast(r?.error||"A registered account is required.");
      if(r.active===active){toast(active?"Account already suspended.":"Account is not suspended.");return;}
      if(!globalThis.confirm?.((active?"Suspend online access for ":"Restore online access for ")+r.name+"? This does not alter saved progress, devices or IP addresses."))return;
      if(!same()||!personalAllowed())return;
      const result=await call("admin_account_online_moderation_v1",{op:"set",target:r.target,expected:r.revision,accountEpoch:r.accountEpoch,active});
      if(!same()||!personalAllowed())return;
      if(!result?.ok||result.target!==r.target||result.active!==active){toast(result?.error||"Could not confirm moderation change.");return;}
      toast(active?"Account online access suspended.":"Account online access restored.");
    }finally{moderationBusy=false;if(same()&&personalAllowed())refreshAccountBans();}
  }
  async function refreshServer() {
    if(!st.owner)return;
    const serial=++rosterEpoch,same=captureInventoryOwner(),r=await call('admin_players');
    if(serial!==rosterEpoch||!same()||!st.owner)return;
    if(r?.ok&&typeof r.me==='string'&&Array.isArray(r.players)){
      st.mePid=r.me;st.server=r.players.filter(p=>isNetId(p.net));
    }else{st.server=[];st.mePid=null;}
    paint();
  }
  async function freeze(p, on) {
    if (!p.pid||!personalAllowed()) return toast('Verified player and owner required.');
    if(freezeFlights.has(p.pid))return;
    const same=captureInventoryOwner(),flight={};freezeFlights.set(p.pid,flight);paintRoster();
    try{const r = await call('admin_freeze', { target_net: isNetId(p.net) ? p.net : null, target_pid: p.pid, frozen: on, seconds: 600 });
    if(!same()||!personalAllowed())return;
    if (!r?.ok||r.frozen!==on) return toast(`Couldn't ${on ? 'freeze' : 'thaw'}: ${r?.error || 'refused'}`);
    const s=st.server.find(x=>x.net===p.net&&x.pid===p.pid);
    if(s){
      s.frozen=on;
      if(isNetId(p.net)){send('adm',{t:p.net,k:'chk'});on?ADM.frozenPeers.add(p.net):ADM.frozenPeers.delete(p.net);}
    }
    toast(on ? `❄️ Freeze confirmed for ${p.name}` : `🔥 Thaw confirmed for ${p.name}`);
    }finally{if(freezeFlights.get(p.pid)===flight){freezeFlights.delete(p.pid);paint();}}
  }
  function validPocket(r){return !!r&&Array.isArray(r.items)&&Number.isFinite(r.gold);}
  const pendingGunTakeKey="pfp_admin_gun_take_pending_v2";
  function pendingGunTake(){try{return JSON.parse(localStorage.getItem(pendingGunTakeKey)||"null")}catch{return {unreadable:true}}}
  function setPendingGunTake(value){try{if(value){const raw=JSON.stringify(value);localStorage.setItem(pendingGunTakeKey,raw);return localStorage.getItem(pendingGunTakeKey)===raw;}localStorage.removeItem(pendingGunTakeKey);return localStorage.getItem(pendingGunTakeKey)===null;}catch{return false}}
  async function gunTakeRequest(pid,body,same){
    const scope=await adminPreferenceScope();if(!scope||!same())return null;
    let old=pendingGunTake(),args={pid,item:body.item,all:body.all===true,qty:body.all===true?0:body.qty};
    if(old&&(old.scope!==scope||old.pid!==args.pid||old.item!==args.item||old.all!==args.all||old.qty!==args.qty)){toast("Recover the previous pending musket transfer first.");return null;}
    const status=await call('admin_status');
    if(!same()||!personalAllowed()||status?.ok!==true||status.owner!==true)return null;
    // Never send a durable request to an old Edge that would ignore req.
    if(status.adminGunTakeMode!=="active"&&!(old&&status.adminGunTakeMode==="paused")){toast("Musket transfer upgrade not active yet. No item taken.");return null;}
    if(!old){old={...args,scope,req:crypto.randomUUID()};if(!setPendingGunTake(old)){toast("Could not save retry receipt. No item taken.");return null;}}
    st.pendingGunTake=old;return old;
  }
  async function openPocket(p) {
    if (!p?.pid||!personalAllowed()) return;
    const selected=++pocketEpoch,same=captureInventoryOwner();
    st.pocketFor=p.pid;st.pocketName=p.name;st.pocketNet=p.net;st.pocket=null;st.pocketError='';paintPocket();
    const r=await call('admin_pocket_get',{target_pid:p.pid});
    if(selected!==pocketEpoch||!same()||!personalAllowed())return;
    if(r?.ok&&validPocket(r)&&(mockOn||r.target===p.pid))st.pocket=r;
    else st.pocketError='Pockets unavailable. Refresh to try again.';
    paintPocket();
    const pending=pendingGunTake();st.pendingGunTake=null;if(!mockOn&&st.pocket&&pending?.pid===p.pid&&pending.item?.startsWith("wpn:musket:")){const scope=await adminPreferenceScope();if(scope===pending.scope&&same()&&selected===pocketEpoch){st.pendingGunTake=pending;paintPocket();}}
  }
  async function pocketAction(action,body,success,refreshMine=false) {
    if(!personalAllowed()||!st.pocketFor||!st.pocket||pocketMutation)return;
    const selected=pocketEpoch,same=captureInventoryOwner(),pid=st.pocketFor,net=st.pocketNet,name=st.pocketName;
    const flight={};pocketMutation=flight;paintPocket();
    try{
      const gunTake=!mockOn&&action==="admin_pocket_take"&&body.item?.startsWith("wpn:musket:");
      let pending=null;if(gunTake){pending=await gunTakeRequest(pid,body,same);if(!pending||!same()||!personalAllowed())return;}
      const r=await call(action,{target_pid:pid,...body,...(pending?{req:pending.req}:{})});
      if(!same()||!personalAllowed()||pocketMutation!==flight)return;
      const current=selected===pocketEpoch&&st.pocketFor===pid;
      const receipt=action==='admin_pocket_take'?r?.took?.item===body.item&&Number.isSafeInteger(r.took.qty)&&r.took.qty>0&&(!pending||(r.protocol==='admin-gun-take-v2'&&r.req===pending.req&&Array.isArray(r.took.gids)&&r.took.gids.length===r.took.qty&&new Set(r.took.gids).size===r.took.qty))
        :action==='admin_pocket_give'?r?.gave?.item===body.item&&r.gave.qty===body.qty
        :action==='admin_pocket_gold'?r?.delta===body.delta:false;
      if(!r?.ok||!receipt||!validPocket(r.target)){
        if(pending&&r?.status===409&&["Musket transfer not active yet.","not there","bad request","refresh both inventories; musket custody changed","take fewer copies at once","musket custody changed","musket fitting state changed","inventory capacity or custody changed"].includes(r.error)&&setPendingGunTake(null))st.pendingGunTake=null;
        if(st.pocketFor===pid){pocketEpoch++;st.pocket=null;st.pocketError='Result not confirmed. Refresh pockets before trying again.';}
        toast(r?.error||'Result not confirmed. Refresh before retrying.');
        return;
      }
      if(pending){if(!setPendingGunTake(null)){toast('Musket transfer saved. Retry receipt recovery before another transfer.');return;}st.pendingGunTake=null;}
      if(current)st.pocket={...st.pocket,...r.target};
      else if(st.pocketFor===pid){
        // A fresh read may have finished before this write. Do not let a stale
        // snapshot authorize another inventory action on the re-opened target.
        pocketEpoch++;st.pocket=null;st.pocketError='Pockets changed. Refresh to continue.';
      }
      if(isNetId(net)&&st.server.some(p=>p.net===net&&p.pid===pid))send('adm',{t:net,k:'inv'});
      if(refreshMine)void refreshMyPockets();
      toast(success(r,name));
    }finally{if(pocketMutation===flight){pocketMutation=null;paintPocket();}}
  }
  async function take(item,all){
    return pocketAction('admin_pocket_take',{item,all,qty:all?undefined:1},(r,name)=>`🕵️ Took ${r.took?.qty || 0}× ${itemLabel(item)} from ${name}'s pockets`,true);
  }
  async function give(item,qty){
    if(mapExclusive(item))return toast('This item cannot be granted.');
    qty=spawnQuantity(item,qty);
    return pocketAction('admin_pocket_give',{item,qty},(r,name)=>`🎁 Slipped ${r.gave?.qty || qty}× ${itemLabel(item)} into ${name}'s pockets`);
  }
  async function gold(delta){
    return pocketAction('admin_pocket_gold',{delta},(r,name)=>`💰 ${delta>0?'Queued credit':'Queued confiscation'}: ${formatGoldAmount(Math.abs(delta))} Booty · ${name}`,delta<0);
  }
  // ---- TP ----
  function jumpTo(p) {
    const P = pvp(), d = dock(); if (!d) return;
    if (!p.here) { if (p.copy && P?.joinWorld) { st.pendingTp = { net: p.net, until: performance.now() + 30000 }; P.joinWorld({ name: p.name, w: 'harbor', copy: p.copy }).then(r => toast(r?.ok ? `⛵ SAILING TO ${p.room || 'THEIR HARBOR'} · TP when you land` : (r?.why || 'could not switch'))); } else toast('they are not in a harbor copy'); return; }
    const live = liveRoster().find(r => r.net === p.net) || p;
    if (live.foot) { const s = tpSpot(live, true);
      if (d.onFoot) { d.walker.enter(s.x, s.z, s.yaw); if (ADM.noclip) { d.walker.w.y = live.y + 0.2; } } else d.goAshoreAt(s.x, s.z, s.yaw);
      toast(`⚡ JUMPED TO ${live.name}`); return; }
    if (d.onFoot && ADM.noclip) { const w = d.walker.w; w.x = live.x; w.z = live.z; w.y = (live.y || 0) + 6; toast(`🕊️ HOVERING OVER ${live.name}'s DECK`); return; }
    if (d.onFoot) d.goAboard(true); if (d.docking?.mode && d.docking.mode !== 'sea') d.docking.release();
    const sh = player(); if (sh) { const s = tpSpot(live, false); sh.x = s.x; sh.z = s.z; sh.yaw = s.yaw; sh.speed = 0; sh.anchor = false; }
    toast(`⚡ ALONGSIDE ${live.name}'s SHIP`);
  }
  // ---- ESP (DOM tags projected each frame: through walls / terrain) ----
  const tags = new Map(); let V = null;
  function dropEsp() {
    if(esp){esp.remove();esp=null;tags.clear();V=null;}
  }
  function drawEsp() {
    const cam = ctx.camera;
    if(!st.esp||!cam||!personalAllowed()){dropEsp();return;}
    // ESP is a real gameplay overlay, independent of the unopened console.
    // Only create it on verified activation/restore and drop on loss of proof.
    if(!esp){esp=mk('div','pfp-esp');esp.classList.add('on');}
    V ||= new cam.position.constructor(); const me = meNow(), seen = new Set(), W = innerWidth, H = innerHeight;
    for (const p of liveRoster()) { const s = toScreen(cam, p.x, (p.y || 0) + (p.foot ? 2.6 : 9), p.z, W, H, V); seen.add(p.net);
      let t = tags.get(p.net); if (!t) { t = document.createElement('div'); t.className = 't'; esp.appendChild(t); tags.set(p.net, t); }
      if (!s) { t.style.display = 'none'; continue; } t.style.display = ''; t.style.left = s.x.toFixed(0) + 'px'; t.style.top = s.y.toFixed(0) + 'px';
      t.classList.toggle('fz', !!p.frozen); const lab = espLabel(p, me); if (t._l !== lab) { t._l = lab; t.innerHTML = lab; } }
    for (const [k, t] of tags) if (!seen.has(k)) { t.remove(); tags.delete(k); }
  }

  // ---- owner check: only the SERVER unlocks it ----
  async function checkOwner(force = false) {
    if(mockOn||personalProof?.()===true||ownerProofPending)return;
    const now=performance.now();if(!force&&now-st.lastCheck<60000)return;st.lastCheck=now;
    await ownerReady;
    const hint=ownerAllSkins()||!!accountInfo()?.owner||!!walletSession()||!!shopCache()?.owner||force||personalRetry;
    if(!hint||personalProof?.()===true||ownerProofPending)return;
    const same=captureInventoryOwner(), epoch=relicEpoch;ownerProofPending++;
    try{
      const scope=await adminPreferenceScope();
      if(epoch!==relicEpoch||!same())return;
      const r=await invApi('admin_status').catch(()=>null);
      if(epoch!==relicEpoch||!same())return;
      if(verifiedPersonalStatus(r)){personalRetry=false;updateRelicCapability(r);unlock('server');restorePersonal(scope,same);}
      else personalRetry=!deniedPersonalStatus(r)&&(personalRetry||Object.entries(readPersonalAdmin(scope)).some(([k,v])=>typeof v==='boolean'?v:v!==1));
    }finally{
      ownerProofPending--;
      if(epoch!==relicEpoch&&!personalProof)queueMicrotask(()=>checkOwner(true).catch(()=>{}));
    }
  }
  if (localUnlock) unlock('local'); else { checkOwner().catch(() => {}); addEventListener('pfp-shop-sync', (e) => { if (e?.detail?.owner) checkOwner(true).catch(() => {}); }); }

  // ---- per frame ----
  let paintT = 0, look = 0, personalCheckAt=0;
  function frame() {
    requestAnimationFrame(frame);
    try {
      const now = performance.now(); hookWalker();applyRestore();
      if(!mockOn&&now-personalCheckAt>500){personalCheckAt=now;if(personalProof&&!personalProof())invalidatePersonal();else if(personalRetry&&!personalProof&&!tabHidden())void checkOwner().catch(()=>{});}
      if (ADM.frozen) { if (ADM.frozenUntil && Date.now() > ADM.frozenUntil) setFrozen({ frozen: false }); else { frozenLock(null, dock()?.onFoot ? null : player()); if (now - st.lastMine > 30000) checkMine(true); } }
      const pulse = hookPulse();
      if (pulse) pulse.tick(now);
      else if (!tabHidden() && now - st.lastBeat > ADMIN_BEAT_MS) beat(now);
      if (st.owner) {
        if (ADM.god) { const s = player(); if (s && s.alive) s.hp = s.maxHp; }
        if (ADM.invisible && now - look > 500) { look = now; ghostAll(true); }
        if (st.pendingTp) { const t = liveRoster().find(r => r.net === st.pendingTp.net); if (t) { const p = st.pendingTp; st.pendingTp = null; jumpTo({ ...t, here: true }); } else if (now > st.pendingTp.until) st.pendingTp = null; }
        if(st.open&&st.tab==='world'&&now-(frame._raidPaint||0)>500){frame._raidPaint=now;paintSharedRaid();}drawEsp(); if (st.open && st.tab==='world' && panel?.querySelector('#adm-players')?.open && now - paintT > 1000) { paintT = now; const ae = document.activeElement; if (!panel.contains(ae) || ae.tagName === 'BUTTON') paintRoster(); }
      }
      if (now - (frame._ice || 0) > 400) { frame._ice = now; tintFrozenPeers(); }
      WA.frame(now);
    } catch (e) { if (!frame._w) { frame._w = 1; console.warn('[admin-menu]', e); } }
  }
  requestAnimationFrame(frame);

  const api = { get owner() { return st.owner; }, get open() { return st.open; }, world: WA, setOpen, setPower, setMovementPower, refreshServer, jumpTo, freeze, openPocket, take, give, gold, roster, liveRoster, ADM };
  if (!IS_PROD_HOST) { // local dev / headless tests only (never on the live hosts)
    api._testApplyMyState = (s) => setFrozen(s); api._mockPid = mockPid; api._state = st;
    try { if (window.PFP && !Object.isFrozen(window.PFP)) window.PFP.admin = api; } catch {}
    window.PFP_ADMIN = api;
  }
  return api;
}

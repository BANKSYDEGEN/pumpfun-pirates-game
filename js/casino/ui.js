import { slotFace } from '../island/casinoClub.js';
import { icon as slotIcon, names as slotNames, finishFor, neighbor } from './slotMarks.js';
import { createParlor, sharedStation } from './parlorUi.js';
import { lastCasinoStation } from '../island/casinoData.js';   // [Emerly casino3d]
import { formatGoldAmount, setGoldText } from '../goldFormat.js';
// THE GOLDEN DOUBLOON CASINO: mahogany + brass game dialogs. Every station opens only its own game:
// PIRATE BLACKJACK, BUCCANEER ROULETTE, DEAD MAN'S DICE, TREASURE SLOTS. Opened from the E points inside the hall (js/island/casino.js):
// js/dock/index.js (the game) and js/island/main.js (island.html). Wagers are Booty only (100 Booty); the server decides every result
// (pvp.inv.call('casino_play', ...), js/casino/engine.js createCasinoClient); ?casinoqa=1 or no server casino = the practice table (own purse).
// Styles are injected once (#cas-css). Esc / x closes; pending results retain their DOM until settled.
import { CASINO_THEME } from './theme.js';
import { CHIPS, TABLE_CHIP_COLORS, MIN_BET, MAX_BET, BLACKJACK_LIVE_MAX_BET, SLOT_SYMBOLS, SLOT_PAYS, SLOT_PAIR, slotsMult, DICE_BETS, WHEEL, REDS, pocketColor, fmtGold, fmtG, readCard, handTotal, SUIT_GLYPH,
  parseRouletteChoice, rouletteLabel, ROULETTE_PAYS, createCasinoClient } from './engine.js';

// Parsing only; staking still goes through the unchanged casino client.
export function parseStakeAmount(value, balance) {
  const raw = String(value).trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)) return null;
  const amount = Number(raw.replace(/,/g, ''));
  return Number.isSafeInteger(amount) && amount >= MIN_BET && amount <= Math.min(MAX_BET, Math.floor(balance)) ? amount : null;
}
export const CASINO_QA = typeof location !== 'undefined' && new URLSearchParams(location.search || '').get('casinoqa') === '1';
const BLACKJACK_TIMER_MS = 25_000;
const TITLES = { blackjack: 'PIRATE BLACKJACK', roulette: 'BUCCANEER ROULETTE', dice: "DEAD MAN'S DICE", slots: 'TREASURE SLOTS' };
const RULES = { blackjack: 'Blackjack pays 3 to 2 · dealer stands on 17 · double on your first two cards',
  roulette: 'Red / Black · Odd / Even · 1-18 / 19-36 pay 2× · a dozen pays 3× · a single number pays 36×',
  dice: 'Under / over 7: 2× on 6 / 8, 2.2× on 2–5 / 9–12 · seven 4× · doubles 5×',
  slots: 'The centre row is the only payline · see the paytable for winning combinations' };

// ---- pirate symbols (inline SVG, no currency marks) ----
const SVG = (inner, vb = '0 0 64 64') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
export const SYM = {
  doubloon: SVG('<circle cx="32" cy="32" r="27" fill="#e0a526" stroke="#8a5a12" stroke-width="3"/><circle cx="32" cy="32" r="21" fill="none" stroke="#ffe08a" stroke-width="2" stroke-dasharray="3 3"/><path d="M19 39h26l3-14-8 6-8-11-8 11-8-6z" fill="#ffd34d" stroke="#8a5a12" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="34" r="2.6" fill="#c0262d"/>'),
  anchor: SVG('<circle cx="32" cy="11" r="5" fill="none" stroke="#1f4e8a" stroke-width="4"/><path d="M32 16v38M20 24h24M12 38c2 10 11 16 20 16s18-6 20-16" fill="none" stroke="#1f4e8a" stroke-width="5" stroke-linecap="round"/><path d="M7 42l5-8 6 6zM57 42l-5-8-6 6z" fill="#1f4e8a"/>'),
  skull: SVG('<path d="M32 7c-13 0-21 9-21 21 0 7 3 11 7 14v9h28v-9c4-3 7-7 7-14 0-12-8-21-21-21z" fill="#f2efe6" stroke="#5a4a3a" stroke-width="2"/><circle cx="24" cy="29" r="6" fill="#1c1410"/><circle cx="40" cy="29" r="6" fill="#1c1410"/><path d="M32 35l-3 6h6z" fill="#1c1410"/><path d="M24 51v-5M29 51v-5M35 51v-5M40 51v-5" stroke="#5a4a3a" stroke-width="2"/>'),
  crown: SVG('<path d="M9 46l-3-28 14 12 12-18 12 18 14-12-3 28z" fill="#ffc93c" stroke="#8a5a12" stroke-width="2.5" stroke-linejoin="round"/><rect x="9" y="46" width="46" height="8" rx="2" fill="#e0a526" stroke="#8a5a12" stroke-width="2"/><circle cx="32" cy="38" r="4" fill="#d0103a"/><circle cx="19" cy="40" r="3" fill="#1fa060"/><circle cx="45" cy="40" r="3" fill="#2a5bd0"/>'),
  ruby: SVG('<path d="M32 58L6 24l10-14h32l10 14z" fill="#d0103a" stroke="#6a0820" stroke-width="2.5" stroke-linejoin="round"/><path d="M6 24h52M16 10l8 14 8-14 8 14 8-14M24 24l8 34 8-34" fill="none" stroke="#ff8aa6" stroke-width="1.6" stroke-linejoin="round"/>'),
  chest: SVG('<path d="M8 30c0-12 10-19 24-19s24 7 24 19z" fill="#8a5225" stroke="#3a2414" stroke-width="2.5"/><rect x="8" y="30" width="48" height="24" rx="2" fill="#7a4a26" stroke="#3a2414" stroke-width="2.5"/><path d="M18 13v41M46 13v41" stroke="#2b2f36" stroke-width="4"/><rect x="27" y="27" width="10" height="11" rx="2" fill="#ffc93c" stroke="#8a5a12" stroke-width="1.5"/><circle cx="32" cy="34" r="1.6" fill="#3a2414"/>'),
  seven: SVG('<text x="32" y="54" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="58" fill="#c0262d" stroke="#ffc93c" stroke-width="2.5" paint-order="stroke">7</text>'),
};
const COIN = SYM.doubloon;
const GAME_ICON = { blackjack: '<span class="cas-mini-card">A<i>♠</i></span>', roulette: SVG('<circle cx="32" cy="32" r="26" fill="#3e170f" stroke="#ffc93c" stroke-width="3"/><circle cx="32" cy="32" r="18" fill="none" stroke="#c0262d" stroke-width="7" stroke-dasharray="7 7"/><circle cx="32" cy="32" r="6" fill="#ffc93c"/>'), dice: SVG('<rect x="8" y="14" width="34" height="34" rx="7" fill="#f2efe6" stroke="#5a4a3a" stroke-width="2"/><circle cx="17" cy="23" r="3.4" fill="#1c1c22"/><circle cx="25" cy="31" r="3.4" fill="#1c1c22"/><circle cx="33" cy="39" r="3.4" fill="#1c1c22"/><rect x="30" y="24" width="26" height="26" rx="6" fill="#e9e2d0" stroke="#5a4a3a" stroke-width="2" transform="rotate(14 43 37)"/>'), slots: slotIcon('seven') };

const CSS = `
.cas-ov{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:radial-gradient(ellipse at center,rgba(20,8,4,.55),rgba(6,2,1,.86));backdrop-filter:blur(3px);font-family:Georgia,'Times New Roman',serif;color:#f6e7c1;-webkit-user-select:none;user-select:none}
.cas-ov.on{display:flex;animation:casFade .18s ease-out}
@keyframes casFade{from{opacity:0}to{opacity:1}}
.cas-box{position:relative;width:min(1000px,96vw);max-height:95vh;overflow:auto;border-radius:20px;padding:16px 20px 14px;box-sizing:border-box;
 background:repeating-linear-gradient(92deg,rgba(255,255,255,.025) 0 3px,rgba(0,0,0,.035) 3px 9px),linear-gradient(160deg,#5c2414 0%,#3e170c 48%,#2a0e07 100%);
 border:3px solid #c8961e;box-shadow:0 0 0 2px #3a1a08,0 0 0 6px #8a5a12,0 24px 70px rgba(0,0,0,.75),inset 0 0 0 1px rgba(255,214,120,.35),inset 0 0 60px rgba(0,0,0,.55)}
.cas-box:before,.cas-box:after{content:'';position:absolute;width:14px;height:14px;border-radius:50%;top:10px;background:radial-gradient(circle at 35% 35%,#fff3c4,#d4a537 45%,#6a4510);box-shadow:0 1px 2px #000}
.cas-box:before{left:10px}.cas-box:after{right:10px}
.cas-head{display:flex;align-items:center;gap:14px;padding:2px 30px 10px;border-bottom:2px solid rgba(200,150,30,.55);position:relative}
.cas-brand{display:flex;flex-direction:column;line-height:1}
.cas-brand small{font-size:12px;letter-spacing:.32em;color:#e8c46a;opacity:.9}
.cas-brand b{font-size:30px;letter-spacing:.06em;background:linear-gradient(180deg,#fff2b8,#ffc93c 45%,#b9801a);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 2px 0 rgba(0,0,0,.25);font-weight:900}
.cas-mode{font:700 11px/1 Georgia,serif;letter-spacing:.14em;padding:5px 9px;border-radius:999px;border:1px solid #c8961e;color:#ffe9a8;background:rgba(0,0,0,.35)}
.cas-mode.prac{border-color:#8a1c1c;color:#ffb3a8;background:rgba(110,20,32,.45)}
.cas-sp{flex:1}
.cas-pill{display:flex;align-items:center;gap:8px;padding:6px 16px 6px 7px;border-radius:999px;background:linear-gradient(180deg,#2a1206,#170903);border:2px solid #ffc93c;box-shadow:0 0 14px rgba(255,201,60,.35),inset 0 1px 0 rgba(255,255,255,.15);font:900 20px/1 Georgia,serif;color:#ffe08a;letter-spacing:.04em;transition:transform .2s}
.cas-pill svg{width:28px;height:28px}
.cas-pill{position:relative}.cas-pop{position:absolute;right:6px;top:100%;font:900 15px/1.2 Georgia,serif;white-space:nowrap;opacity:0;pointer-events:none;text-shadow:0 1px 2px #000;z-index:3}.cas-pop.up{color:#7dff9a}.cas-pop.dn{color:#ff9a8a}.cas-pop.go{animation:caspop 1.8s ease-out forwards}@keyframes caspop{0%{opacity:0;transform:translateY(4px)}12%{opacity:1}75%{opacity:1;transform:translateY(-14px)}100%{opacity:0;transform:translateY(-22px)}}.cas-pill.up{animation:casUp .7s}.cas-pill.dn{animation:casDn .7s}
@keyframes casUp{30%{transform:scale(1.12);box-shadow:0 0 26px #ffd34d}}@keyframes casDn{30%{transform:scale(.94);border-color:#c0262d}}
.cas-x{width:38px;height:38px;border-radius:50%;border:2px solid #c8961e;background:radial-gradient(circle at 35% 30%,#7a3322,#3e170f);color:#ffe08a;font:900 22px/1 Georgia,serif;cursor:pointer}
.cas-x:hover{filter:brightness(1.25)}
.cas-tabs{display:flex;gap:8px;margin:10px 0 8px;flex-wrap:wrap}
.cas-tab{flex:1;min-width:150px;display:flex;align-items:center;gap:8px;justify-content:center;padding:8px 10px;border-radius:12px;border:1px solid rgba(200,150,30,.6);background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.45));color:#e8d3a0;font:700 13px/1 Georgia,serif;letter-spacing:.08em;cursor:pointer}
.cas-tab svg{width:22px;height:22px}.cas-tab.on{background:linear-gradient(180deg,#8a1c1c,#5a1010);border-color:#ffc93c;color:#fff2c4;box-shadow:0 0 12px rgba(255,201,60,.3)}
.cas-mini-card{display:inline-flex;align-items:center;justify-content:center;width:17px;height:22px;border-radius:3px;background:#fff;color:#1c1c22;font:900 11px/1 Georgia,serif}.cas-mini-card i{font-style:normal;font-size:10px}
.cas-felt{position:relative;border-radius:22px;padding:16px;min-height:300px;background:radial-gradient(ellipse at 50% 35%,#2a8a4c 0%,#1f6b3a 45%,#134a28 100%);border:10px solid transparent;
 box-shadow:inset 0 0 0 3px #ffc93c,inset 0 0 40px rgba(0,0,0,.45),0 0 0 3px #3e170f,0 0 0 6px #c8961e;outline:0}
.cas-felt:after{content:'';position:absolute;inset:8px;border:1px dashed rgba(255,214,120,.35);border-radius:14px;pointer-events:none}
.cas-gname{text-align:center;font-weight:900;font-size:22px;letter-spacing:.16em;color:#ffe08a;text-shadow:0 2px 0 #0b2a16;margin:-4px 0 8px}
.cas-row{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap}
.cas-bets{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;margin:12px 0 4px}
.cas-chip{width:54px;height:54px;border-radius:50%;cursor:pointer;border:0;font:900 13px/1 Georgia,serif;color:#fff;position:relative;
 background:radial-gradient(circle,var(--c) 0 52%,#fff 53% 57%,var(--c) 58% 100%);box-shadow:0 3px 0 rgba(0,0,0,.45),inset 0 0 0 3px rgba(255,255,255,.25);text-shadow:0 1px 1px #000}
.cas-chip:before{content:'';position:absolute;inset:2px;border-radius:50%;border:5px dashed rgba(255,255,255,.85);opacity:.75}
.cas-chip.on{transform:translateY(-5px);box-shadow:0 8px 0 rgba(0,0,0,.4),0 0 14px #ffd34d}
.cas-chip:disabled,.cas-adj:disabled,.cas-btn:disabled,.cas-pick:disabled{opacity:.42;cursor:not-allowed;filter:grayscale(.4)}
.cas-adj{padding:9px 13px;border-radius:999px;border:2px solid #c8961e;background:rgba(0,0,0,.4);color:#ffe08a;font:900 14px/1 Georgia,serif;cursor:pointer}
.cas-betv{min-width:120px;text-align:center;padding:8px 14px;border-radius:10px;background:#120703;border:1px solid #8a5a12;font:900 18px/1 Georgia,serif;color:#fff2c4}
.cas-betv small{display:block;font-size:10px;letter-spacing:.2em;color:#c8a560;margin-bottom:3px}
.cas-acts{display:flex;gap:10px;justify-content:center;margin-top:10px;flex-wrap:wrap}
.cas-btn{min-width:130px;padding:12px 20px;border-radius:12px;cursor:pointer;font:900 17px/1 Georgia,serif;letter-spacing:.12em;color:#2a1206;border:2px solid #6a4510;
 background:linear-gradient(180deg,#fff0b0 0%,#ffcf4a 40%,#c8961e 100%);box-shadow:0 4px 0 #6a4510,0 8px 18px rgba(0,0,0,.45),inset 0 1px 0 #fff}
.cas-btn:active:not(:disabled){transform:translateY(3px);box-shadow:0 1px 0 #6a4510}
.cas-btn.red{background:linear-gradient(180deg,#ff8a7a,#c0262d 55%,#7a1018);color:#fff;border-color:#4a0a10;box-shadow:0 4px 0 #4a0a10,0 8px 18px rgba(0,0,0,.45)}
.cas-res{min-height:36px;text-align:center;font:900 26px/1.3 Georgia,serif;letter-spacing:.06em;margin-top:8px}
.cas-res.win{color:#ffe08a;text-shadow:0 0 18px rgba(255,211,77,.8);animation:casPop .5s}.cas-res.lose{color:#ff9a8a}.cas-res.push{color:#e8d3a0}
@keyframes casPop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.15)}100%{transform:scale(1);opacity:1}}
.cas-hist{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:6px;min-height:20px}
.cas-hist span{font:700 11px/1 Georgia,serif;padding:4px 7px;border-radius:999px;background:rgba(0,0,0,.35);border:1px solid rgba(200,150,30,.4)}
.cas-hist .w{color:#ffe08a}.cas-hist .l{color:#ff9a8a}
.cas-foot{margin-top:10px;text-align:center;font-size:12px;letter-spacing:.06em;color:#d9c08a;opacity:.9}
.cas-err{color:#ffb3a8;font-size:14px;text-align:center;min-height:18px;margin-top:4px}
/* blackjack */
.cas-bj-timer{flex:0 0 100%;display:flex;justify-content:center;align-items:center;gap:8px;margin:2px 0;color:#fff2d2;font:600 13px/1.35 system-ui,sans-serif;text-align:left}
.cas-bj-timer[hidden]{display:none}
.cas-bj-clock{display:inline-block;min-width:3ch;font-variant-numeric:tabular-nums;color:#ffde9a}
.cas-bj-restart{flex:none;min-height:44px;padding:4px 10px;background:#291a13;color:#fff2d2;border:1px solid #d6a759;border-radius:9px;font:600 12px system-ui,sans-serif;cursor:pointer}
.cas-bj-restart:focus-visible{outline:2px solid #ffde9a;outline-offset:2px}
.cas-ov.t3d .cas-bj-timer{width:fit-content;max-width:100%;margin:2px auto;padding:0 6px 0 10px;background:#25170eea;border-radius:10px;flex-basis:auto}

.cas-hand{display:flex;flex-direction:column;align-items:center;gap:6px;margin:4px 0}
.cas-hand h4{margin:0;font:700 12px/1 Georgia,serif;letter-spacing:.24em;color:#d6f0d0;opacity:.85}
.cas-tot{display:inline-block;min-width:34px;padding:3px 9px;border-radius:999px;background:#0e3a1e;border:1px solid #ffc93c;color:#ffe08a;font:900 14px/1 Georgia,serif;margin-left:6px}
.cas-cards{display:flex;min-height:112px;align-items:center}
.cas-card{width:74px;height:104px;margin:0 -9px;border-radius:9px;background:linear-gradient(160deg,#fffdf6,#efe6d0);border:1px solid #b9a77a;box-shadow:0 6px 14px rgba(0,0,0,.45);position:relative;color:#1c1c22;animation:casDeal .38s cubic-bezier(.2,.8,.3,1.2) both}
.cas-card.red{color:#b3141f}
.cas-card b{position:absolute;top:6px;left:8px;font:900 20px/1 Georgia,serif}.cas-card b i{display:block;font-style:normal;font-size:16px}
.cas-card em{position:absolute;inset:0;display:grid;place-items:center;font:400 40px/1 Georgia,serif;font-style:normal}
.cas-card.back{background:repeating-linear-gradient(45deg,#7a1018 0 6px,#8a1c1c 6px 12px);border:3px solid #ffc93c}
.cas-card.back em{color:#ffc93c;font-size:34px}
@keyframes casDeal{from{transform:translate(160px,-90px) rotate(25deg) scale(.6);opacity:0}to{transform:none;opacity:1}}
/* roulette */
.cas-rl{display:flex;gap:16px;align-items:center;justify-content:center;flex-wrap:wrap}
.cas-wheel{position:relative;width:250px;height:250px;flex:none}
.cas-wheel svg{width:100%;height:100%;filter:drop-shadow(0 8px 14px rgba(0,0,0,.55))}
.cas-wheel .wg{transition:transform 4.2s cubic-bezier(.12,.62,.1,1)}
.cas-wheel .bg{transition:transform 4.2s cubic-bezier(.2,.55,.15,1)}
.cas-ptr{position:absolute;left:50%;top:-6px;width:0;height:0;transform:translateX(-50%);border-left:10px solid transparent;border-right:10px solid transparent;border-top:18px solid #ffc93c;filter:drop-shadow(0 2px 2px #000);z-index:2}
.cas-board{display:grid;grid-template-columns:repeat(13,32px);grid-auto-rows:34px;gap:3px}
.cas-pick{border:1px solid rgba(255,214,120,.55);border-radius:5px;color:#fff;font:900 13px/1 Georgia,serif;cursor:pointer;background:#1c1c22;padding:0}
.cas-pick.r{background:#b3141f}.cas-pick.g{background:#1f9a4a}.cas-pick.o{background:rgba(0,0,0,.3);font-size:11px;letter-spacing:.04em}
.cas-pick.on{outline:3px solid #ffd34d;outline-offset:-1px;box-shadow:0 0 12px #ffd34d;transform:scale(1.06)}
.cas-pick.hit{animation:casHit 1s 3}
@keyframes casHit{50%{box-shadow:0 0 22px #fff,0 0 8px #ffd34d;filter:brightness(1.6)}}
.cas-pocket{font:900 34px/1 Georgia,serif}
/* dice */
.cas-dice{display:flex;gap:26px;justify-content:center;margin:14px 0 6px;perspective:600px}
.cas-die{width:84px;height:84px;border-radius:16px;background:linear-gradient(145deg,#fffdf4,#e3d9c2);box-shadow:0 10px 18px rgba(0,0,0,.5),inset 0 -4px 0 rgba(0,0,0,.12);display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:10px;box-sizing:border-box}
.cas-die i{width:15px;height:15px;border-radius:50%;margin:auto;background:radial-gradient(circle at 35% 35%,#555,#0c0c10);visibility:hidden}
.cas-die.roll{animation:casRoll .9s cubic-bezier(.3,.7,.4,1)}
@keyframes casRoll{0%{transform:translate(-120px,-40px) rotateX(0) rotateZ(0)}40%{transform:translate(30px,10px) rotateX(540deg) rotateZ(200deg)}70%{transform:translate(-8px,-6px) rotateX(700deg) rotateZ(330deg)}100%{transform:none}}
.cas-dbets{display:grid;grid-template-columns:repeat(4,minmax(120px,1fr));gap:8px;margin-top:10px}
.cas-dbets .cas-pick{height:54px;font-size:15px;letter-spacing:.06em;background:rgba(0,0,0,.35)}
.cas-dbets .cas-pick small{display:block;font-size:11px;color:#ffe08a;margin-top:3px}
/* slots */
.cas-reel img{height:72%;width:auto;max-width:92%;object-fit:contain}
.cas-payguide img,[data-k=emblem] img{width:28px;height:28px;object-fit:contain}
.cas-slot{display:flex;align-items:center;justify-content:center;gap:16px}
.cas-cab{position:relative;padding:18px 18px 16px;border-radius:26px 26px 14px 14px;background:linear-gradient(180deg,#7a3322,#3e170f);border:4px solid #ffc93c;box-shadow:0 0 0 3px #3e170f,0 12px 30px rgba(0,0,0,.6),inset 0 0 22px rgba(0,0,0,.5)}
.cas-cab:before{content:'';position:absolute;left:50%;top:-30px;width:140px;height:44px;transform:translateX(-50%);border-radius:70px 70px 0 0;background:radial-gradient(ellipse at 50% 100%,#ffe9a0,#ffb347 55%,#c8961e);border:4px solid #ffc93c;border-bottom:0;box-shadow:0 0 22px rgba(255,180,70,.7)}
.cas-reels{display:flex;gap:10px;padding:10px;border-radius:12px;background:#120703;box-shadow:inset 0 0 18px #000}
.cas-reel{width:96px;height:288px;overflow:hidden;border-radius:8px;background:linear-gradient(180deg,#bfb39a 0%,#fffdf4 20% 80%,#bfb39a 100%);position:relative}
.cas-reel:after{content:'';position:absolute;left:0;right:0;top:50%;height:2px;background:rgba(192,38,45,.75);transform:translateY(-1px)}
.cas-strip{display:flex;flex-direction:column}
.cas-strip div{height:96px;display:grid;place-items:center}.cas-strip svg{width:70px;height:70px}
.cas-reel.win{box-shadow:0 0 0 3px #ffd34d,0 0 20px #ffd34d}
.cas-lever{width:30px;height:200px;position:relative;cursor:pointer}
.cas-lever:before{content:'';position:absolute;left:12px;top:30px;width:7px;height:150px;border-radius:4px;background:linear-gradient(90deg,#8a6a20,#ffe08a,#8a6a20);transform-origin:50% 100%;transition:transform .25s}
.cas-lever:after{content:'';position:absolute;left:2px;top:6px;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff9a8a,#c0262d 60%,#5a0a10);transition:transform .25s}
.cas-lever.pull:before{transform:scaleY(-.35)}.cas-lever.pull:after{transform:translateY(150px)}
.cas-pay{display:grid;grid-template-columns:auto auto;gap:3px 10px;font:700 13px/1.1 Georgia,serif;align-items:center;color:#f6e7c1}
.cas-pay svg{width:22px;height:22px;vertical-align:middle}.cas-pay b{color:#ffe08a}
@media (max-width:720px){.cas-box{padding:10px}.cas-brand b{font-size:21px}.cas-pill{font-size:15px}.cas-board{grid-template-columns:repeat(13,minmax(0,1fr));grid-auto-rows:28px;width:100%;max-width:100%}.cas-pick{font-size:10px;min-width:0}.cas-wheel{width:190px;height:190px}.cas-reel{width:70px;height:210px}.cas-strip div{height:70px}.cas-strip svg{width:52px;height:52px}.cas-card{width:56px;height:80px}.cas-dbets{grid-template-columns:repeat(2,1fr)}.cas-tab{min-width:0;flex:1;font-size:11px;padding:6px 4px}.cas-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;flex-wrap:nowrap}.cas-pay{display:none}.cas-head{flex-wrap:wrap;gap:6px;padding:2px 8px 8px}.cas-brand b{font-size:18px}.cas-x{width:32px;height:32px}}
/* [v339] BANKSY t1793u "optimize ... casino on mobile": touch-native table. No full-screen backdrop blur on phones (the WebGL frame stays
   un-blurred behind it), no double-tap zoom / rubber-band, a merged one-row top bar + side bet rail on landscape phones, a 4-up tab strip and a
   fluid 13-column roulette felt on portrait phones (scrollWidth <= clientWidth at 360 px). */
.cas-ov,.cas-ov button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.cas-ov,.cas-box{overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.cas-tab .cas-ts{display:none}
.cas-rl>div:last-child{min-width:0}
@media (pointer:coarse),(max-width:720px),(max-height:540px){.cas-ov{backdrop-filter:none;-webkit-backdrop-filter:none;background:radial-gradient(ellipse at center,rgba(24,9,4,.86),rgba(6,2,1,.96))}
 .cas-box{box-shadow:0 0 0 2px #3a1a08,0 0 0 5px #8a5a12,0 12px 30px rgba(0,0,0,.7)}}
@media (max-width:600px){
 .cas-ov{align-items:stretch}
 .cas-box{width:100vw;height:100vh;height:100dvh;max-height:100dvh;border-radius:0;border-width:2px;padding:calc(6px + env(safe-area-inset-top)) calc(8px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(8px + env(safe-area-inset-left));overflow-x:hidden;overflow-y:auto}
 .cas-box:before,.cas-box:after{display:none}
 .cas-head{gap:8px;padding:2px 0 6px}
 .cas-brand{min-width:0;flex:1}.cas-brand small{font-size:9px;letter-spacing:.2em}
 .cas-brand b{font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .cas-mode,.cas-sp{display:none}
 .cas-pill{font-size:14px;padding:4px 10px 4px 4px;white-space:nowrap;flex:none}.cas-pill svg{width:20px;height:20px}
 .cas-x{width:40px;height:40px;flex:none}
 .cas-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:6px 0}
 .cas-tab{min-width:0;flex-direction:column;gap:3px;padding:6px 2px;font-size:10px;letter-spacing:.04em}
 .cas-tab .cas-tl{display:none}.cas-tab .cas-ts{display:inline}
 .cas-felt{padding:10px 8px;border-width:6px;min-height:0;border-radius:16px}
 .cas-gname{font-size:15px;margin:-2px 0 6px;letter-spacing:.1em}
 .cas-rl{flex-direction:column;gap:8px;flex-wrap:nowrap}.cas-rl>div:last-child{width:100%}
 .cas-wheel{width:156px;height:156px}
 .cas-board{grid-template-columns:repeat(13,minmax(0,1fr));grid-auto-rows:34px;gap:2px;width:100%}
 .cas-pick{font-size:11px}.cas-pick.o{font-size:9px;letter-spacing:0;line-height:1.05}
 .cas-reel{width:min(25vw,96px);height:180px}.cas-strip div{height:60px}.cas-strip svg{width:46px;height:46px}
 .cas-cab{padding:12px 10px 10px}.cas-cab:before{display:none}
 .cas-lever,.cas-pay{display:none}
 .cas-card{width:54px;height:78px;margin:0 -6px}.cas-card b{font-size:15px}.cas-card b i{font-size:12px}.cas-card em{font-size:28px}.cas-cards{min-height:84px}
 .cas-die{width:64px;height:64px;padding:7px}.cas-die i{width:11px;height:11px}
 .cas-dbets{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.cas-dbets .cas-pick{height:46px;font-size:13px}
 .cas-bets{gap:5px;margin:8px 0 2px}.cas-chip{width:42px;height:42px;font-size:11px}
 .cas-adj{padding:9px 10px;font-size:12px}.cas-betv{min-width:86px;padding:6px 8px;font-size:15px}
 .cas-acts{gap:6px;flex-wrap:nowrap}.cas-btn{min-width:0;flex:1;padding:13px 6px;font-size:14px;letter-spacing:.05em}
 .cas-res{font-size:18px;min-height:24px;margin-top:4px}.cas-foot{font-size:10px}
}
@media (max-height:540px) and (min-width:560px){
 .cas-ov{align-items:stretch}
 .cas-box{width:100vw;height:100vh;height:100dvh;max-height:100dvh;border-radius:0;border-width:2px;overflow:hidden;
  padding:calc(4px + env(safe-area-inset-top)) calc(8px + env(safe-area-inset-right)) calc(4px + env(safe-area-inset-bottom)) calc(8px + env(safe-area-inset-left));
  display:grid;grid-template-columns:minmax(0,1fr) 214px;grid-template-rows:40px auto auto minmax(0,1fr) auto;grid-template-areas:"tabs head" "felt bets" "felt err" "felt hist" "felt foot";column-gap:8px}
 .cas-box:before,.cas-box:after{display:none}
 .cas-head{grid-area:head;padding:0;border:0;gap:6px;min-width:0}
 .cas-brand,.cas-mode,.cas-sp{display:none}
 .cas-pill{flex:1;justify-content:center;font-size:14px;padding:3px 8px 3px 3px;white-space:nowrap;min-width:0}.cas-pill svg{width:20px;height:20px}
 .cas-x{width:36px;height:36px;flex:none;font-size:20px}
 .cas-tabs{grid-area:tabs;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:0;align-self:stretch}
 .cas-tab{min-width:0;padding:3px 4px;font-size:11px;gap:5px;border-radius:9px}.cas-tab svg{width:18px;height:18px}
 .cas-tab .cas-tl{display:none}.cas-tab .cas-ts{display:inline}
 .cas-felt{grid-area:felt;min-height:0;margin-top:4px;padding:6px 8px;border-width:5px;border-radius:14px;overflow:hidden;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;column-gap:6px}
 .cas-felt>*{width:100%}.cas-felt>.cas-hand{width:calc(50% - 6px);margin:0}
 .cas-gname{font-size:13px;margin:0 0 2px;letter-spacing:.12em}
 .cas-bets{grid-area:bets;margin:4px 0 0;gap:4px;align-content:flex-start}
 .cas-chip{width:38px;height:38px;font-size:10px}.cas-chip:before{border-width:4px}
 .cas-adj{padding:7px 9px;font-size:11px}.cas-betv{min-width:0;width:100%;padding:5px 6px;font-size:14px}.cas-betv small{font-size:9px}
 .cas-err{grid-area:err;font-size:11px;min-height:0}.cas-hist{grid-area:hist;align-content:flex-start;overflow:hidden;margin:2px 0 0}.cas-foot{grid-area:foot;font-size:9px;margin:2px 0 0;line-height:1.2}
 .cas-acts{margin-top:4px;gap:6px;flex-wrap:nowrap}.cas-btn{min-width:0;flex:1;max-width:170px;padding:10px 6px;font-size:13px;letter-spacing:.05em}
 .cas-res{font-size:16px;min-height:20px;margin-top:2px}
 .cas-card{width:52px;height:74px;margin:0 -6px}.cas-card b{font-size:14px}.cas-card b i{font-size:11px}.cas-card em{font-size:26px}.cas-cards{min-height:78px}.cas-hand h4{font-size:10px}
 .cas-rl{flex-wrap:nowrap;gap:10px;align-items:center}.cas-wheel{width:140px;height:140px}.cas-rl>div:last-child{flex:1}
 .cas-board{grid-template-columns:repeat(13,minmax(0,1fr));grid-auto-rows:26px;gap:2px;width:100%}.cas-pick{font-size:11px}.cas-pick.o{font-size:9px;letter-spacing:0}
 .cas-rl .cas-row{margin-top:4px!important;font-size:12px}.cas-pocket{font-size:18px}
 .cas-dice{margin:4px 0 2px;gap:18px}.cas-die{width:58px;height:58px;padding:6px;border-radius:12px}.cas-die i{width:10px;height:10px}
 .cas-dbets{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:4px}.cas-dbets .cas-pick{height:42px;font-size:12px}
 .cas-slot{gap:10px}.cas-cab{padding:8px 8px 7px;border-radius:16px 16px 10px 10px}.cas-cab:before{display:none}
 .cas-reels{gap:6px;padding:6px}.cas-reel{width:76px;height:150px}.cas-strip div{height:50px}.cas-strip svg{width:40px;height:40px}
 .cas-lever{width:24px;height:120px}.cas-lever:before{top:24px;height:90px}.cas-lever:after{width:22px;height:22px}.cas-lever.pull:after{transform:translateY(90px)}
 .cas-pay{display:none}
}

/* DOM-only table polish: no WebGL lights, canvases or animation loops. */
.cas-ticket{text-align:center;margin:10px 0 2px;color:#ffe4a0;font:700 13px/1.4 Georgia,serif;min-height:20px}
.cas-btn.primary{min-height:48px}.cas-adj{min-width:44px;min-height:44px}.cas-chip{min-width:44px;min-height:44px}
.cas-ov button:focus-visible{outline:3px solid #fff3b9;outline-offset:3px}
.cas-mode.prac{display:inline-block}.cas-foot{line-height:1.55}.cas-acts{padding-bottom:4px}
.cas-cards{max-width:100%;flex-wrap:wrap;justify-content:center;row-gap:4px}.cas-card{flex-shrink:0}
.cas-rl>div:last-child{max-width:100%;overflow-x:auto;padding:4px;box-sizing:border-box}
@media(max-width:600px){.cas-mode.prac{order:4;width:100%;text-align:center;box-sizing:border-box;font-size:10px}
 .cas-board{min-width:510px;grid-template-columns:repeat(13,minmax(36px,1fr));grid-auto-rows:44px}
 .cas-rl>div:last-child{overflow:visible}.cas-board-wrap{overflow-x:auto;padding:4px 3px 7px;overscroll-behavior-x:contain}
 .cas-ticket{font-size:12px}.cas-reels{gap:6px;padding:6px}.cas-reel{width:min(22vw,80px)}
 .cas-res{overflow-wrap:anywhere}.cas-chip{font-size:11px}.cas-btn{min-height:48px}.cas-cards{padding:0 5px}
}
@media(max-height:540px) and (min-width:560px){
 .cas-box{display:block;height:100dvh;overflow-y:auto}.cas-head{justify-content:flex-end}.cas-brand{display:flex}.cas-mode.prac{display:inline-block}
 .cas-felt{display:block;overflow:visible;min-height:0}.cas-felt>.cas-hand{width:100%}.cas-bets{margin-top:10px}
 .cas-rl{flex-wrap:wrap}.cas-rl>div:last-child{flex:0 1 540px}.cas-board{grid-auto-rows:38px}
 .cas-btn{min-height:44px}.cas-hist{overflow:visible}.cas-foot{font-size:11px}
}
@media(prefers-reduced-motion:reduce){.cas-ov *{animation:none!important;transition:none!important}}
`;
const T3D_CSS = '.cas-ov.t3d{background:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;pointer-events:none;align-items:flex-end!important;justify-content:center}.cas-ov.t3d .cas-box{pointer-events:auto;height:auto!important;max-height:50dvh!important;width:min(560px,100vw)!important;border-radius:16px 16px 0 0!important}.cas-ov.t3d .cas-table-label,.cas-ov.t3d .cas-receipt-label,.cas-ov.t3d .cas-receipt,.cas-ov.t3d .cas-hist,.cas-ov.t3d .cas-foot,.cas-ov.t3d [data-k=dice],.cas-ov.t3d .cas-cards,.cas-ov.t3d [data-k=reels]{display:none!important}@media (min-aspect-ratio:1/1){.cas-ov.t3d{justify-content:flex-end;align-items:center!important}.cas-ov.t3d .cas-box{width:min(440px,42vw)!important;max-height:94vh!important;border-radius:16px!important;margin-right:12px}}';   // [Emerly casino3d] the panel docks under / beside the real table
// [v668] BANKSY "no 2d casino": while the 3D table is being set up only a small label shows (never the flat game); in 3D the panel keeps only the controls, totals and result
// [v669] BANKSY pt2960u/pt2962u: NO panel while playing a 3D table: only small see-through buttons + chips + the result line; the top-left HUD is the only Booty
const NOPANEL_CSS = ".cas-ov.wait3d .cas-felt button,.cas-ov.wait3d .cas-chip{pointer-events:none!important;opacity:.35!important}" + ".cas-ov.t3d{align-items:flex-end!important;justify-content:center!important}.cas-ov.t3d .cas-box{background:none!important;border:0!important;box-shadow:none!important;outline:0!important;width:min(520px,100vw)!important;max-height:none!important;margin:0!important;padding:0 8px 12px!important;overflow:visible!important;border-radius:0!important}.cas-ov.t3d .cas-box::before,.cas-ov.t3d .cas-box::after{display:none!important}.cas-ov.t3d .cas-brand,.cas-ov.t3d .cas-mode,.cas-ov.t3d .cas-pill,.cas-ov.t3d .cas-ticket,.cas-ov.t3d .cas-dbets small{display:none!important}.cas-ov.t3d .cas-head{position:fixed;top:10px;right:10px;background:none!important;border:0!important;padding:0!important;margin:0!important;pointer-events:auto}.cas-ov.t3d .cas-hand h4,.cas-ov.t3d .cas-res,.cas-ov.t3d .cas-err,.cas-ov.t3d [data-k=sum]{color:#fff!important;text-shadow:0 1px 3px #000,0 0 6px #000!important;background:none!important}.cas-ov.t3d .cas-btn,.cas-ov.t3d .cas-pick{background:var(--action-fill,#112431)!important;border:1px solid var(--action-line,#ac8651)!important;color:var(--action-ink,#ffe7bb)!important;box-shadow:none!important;padding:8px 12px!important;min-height:0!important;font-size:13px!important}.cas-ov.t3d .cas-btn.primary{background:var(--action-primary,linear-gradient(#ffe7ac,#c9984e))!important;color:var(--action-primary-ink,#211709)!important;border-color:var(--action-primary-line,#f7d68b)!important}.cas-ov.t3d .cas-btn.red{background:var(--action-danger,#532b30)!important;color:var(--action-danger-ink,#ffe1d5)!important;border-color:var(--action-danger-line,#c78173)!important}.cas-ov.t3d .cas-bets{background:none!important;border:0!important;justify-content:center;gap:6px!important;padding:4px 0!important}.cas-ov.t3d .cas-chip{transform:scale(.8);margin:-4px!important}.cas-pop.hudpop{position:fixed!important;left:92px!important;top:46px!important;right:auto!important;z-index:2147483000!important;pointer-events:none}";
const WAIT3D_CSS = ".cas-ov.wait3d{background:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;pointer-events:none}.cas-ov.wait3d .cas-box{display:none!important}.cas-ov.wait3d::after{content:'SETTING UP THE TABLE…';position:fixed;left:50%;bottom:18%;transform:translateX(-50%);padding:10px 18px;border-radius:12px;background:rgba(20,8,4,.88);border:1px solid #c9a14a;color:#ffd27a;font:700 14px Georgia,serif;letter-spacing:.08em;pointer-events:none;white-space:nowrap}.cas-ov.t3d .cas-gname,.cas-ov.t3d .cas-slot{display:none!important}.cas-ov.t3d .cas-felt{background:none!important;border:0!important;box-shadow:none!important;min-height:0!important;padding:4px 0!important}.cas-ov.t3d .cas-felt::before,.cas-ov.t3d .cas-felt::after{display:none!important}.cas-ov.t3d .cas-hand{min-height:0!important;margin:2px 0!important}";
const EYE_CSS = `
.cas-eye-banner{display:none}
.cas-ov.world-eye.t3d .cas-box{padding-bottom:max(12px,env(safe-area-inset-bottom))!important;max-height:min(46dvh,380px)!important;overflow-y:auto!important;background:linear-gradient(180deg,#1b120cf2,#100b08fb)!important;border:1px solid #ad8646a6!important;box-shadow:0 6px 24px #0008!important;border-radius:15px 15px 0 0!important}
.cas-ov.world-eye.t3d .cas-eye-banner{display:flex;gap:8px;align-items:baseline;justify-content:space-between;padding:6px 5px 4px;border-bottom:1px solid #b992553d;color:#f7dfa5;font-size:13px;position:sticky;top:0;background:#1b130e;z-index:1}
.cas-eye-banner span{font:11px system-ui,sans-serif;color:#d9bd87}
.cas-ov.world-eye.t3d .cas-ticket{display:block!important;padding:3px 6px;margin:1px 0;text-align:center;background:none;border:0;color:#ebd8b5;font-size:12px}
.cas-ov.world-eye.t3d .cas-head{top:max(8px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right))}
.cas-ov.world-eye.t3d .cas-btn,.cas-ov.world-eye.t3d .cas-pick,.cas-ov.world-eye.t3d .cas-adj{min-height:34px!important}
@media(pointer:coarse){.cas-ov.world-eye.t3d .cas-btn,.cas-ov.world-eye.t3d .cas-pick,.cas-ov.world-eye.t3d .cas-adj{min-height:44px!important}}
@media(max-height:470px) and (min-aspect-ratio:1/1){.cas-ov.world-eye.t3d{justify-content:flex-end!important;padding-right:max(12px,env(safe-area-inset-right))}.cas-ov.world-eye.t3d .cas-box{width:min(335px,47vw)!important;max-height:70dvh!important}}
/* 3D table companion, not a second table. Scores and active controls stay readable
   while the real cards and felt remain in view. The locked stake stays in ticket. */
.cas-ov.world-eye.t3d .cas-box{
 width:min(510px,calc(100vw - 24px))!important;padding:6px 12px max(9px,env(safe-area-inset-bottom))!important;
 background:linear-gradient(150deg,#162a36f5,#0c171ff7)!important;border:1px solid #b29159!important;
 border-radius:13px 13px 0 0!important;box-shadow:0 4px 24px #0008!important;
 max-height:min(48dvh,390px)!important;overscroll-behavior:contain;
}
.cas-ov.world-eye.t3d .cas-eye-banner{
 background:#14242f;border-bottom:1px solid #b291595e;padding:4px 2px 6px;
 color:var(--chrome-title,#fff0cb);font:750 12px/1.3 system-ui,sans-serif;letter-spacing:.045em
}
.cas-ov.world-eye.t3d .cas-eye-banner span{font:500 10px/1.25 system-ui;color:#bcbab2;text-align:right}
.cas-ov.world-eye.t3d .cas-felt{padding:5px 0 0!important}
.cas-ov.world-eye.t3d .cas-felt:has(.cas-hand){
 display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:5px;
}
.cas-ov.world-eye.t3d .cas-felt:has(.cas-hand)>.cas-hand{
 width:auto!important;min-width:0;display:flex;margin:0!important;background:#0d1b248c;
 border:1px solid #74654c70;border-radius:7px;padding:5px 3px;box-sizing:border-box
}
.cas-ov.world-eye.t3d .cas-felt:has(.cas-hand)>.cas-hand h4{
 margin:0;display:flex;justify-content:space-between;align-items:center;gap:5px;width:100%;
 padding:0 5px;box-sizing:border-box;letter-spacing:.08em;font:650 10px/1.2 system-ui;
}
.cas-ov.world-eye.t3d .cas-tot{margin:0;background:#102934;color:#ffdf93;padding:4px 7px;min-width:23px;text-align:center;font-variant-numeric:tabular-nums}
.cas-ov.world-eye.t3d .cas-felt:has(.cas-hand)>:not(.cas-hand){grid-column:1/-1}
.cas-ov.world-eye.t3d .cas-acts{margin:3px 0 0;gap:6px;padding-bottom:0}
.cas-ov.world-eye.t3d .cas-btn{min-width:0;flex:1;max-width:none;font-size:12px!important;letter-spacing:.045em}
.cas-ov.world-eye.t3d .cas-res:empty,.cas-ov.world-eye.t3d .cas-err:empty{display:none!important}
.cas-ov.world-eye.t3d .cas-res:not(:empty){min-height:0;margin:1px 0;font:700 15px/1.3 system-ui,sans-serif}
.cas-ov.world-eye.t3d .cas-bets{margin:0;gap:4px!important;padding:3px 0!important}
.cas-ov.world-eye.t3d .cas-chip{transform:none!important;margin:0!important}
.cas-ov.world-eye.t3d .cas-chips,.cas-ov.world-eye.t3d .cas-adjust{gap:5px}
.cas-ov.world-eye.t3d .cas-betv{background:#0c1b24;border-color:#ae8a50}
.cas-ov.world-eye.t3d .cas-stake-range{font-size:10px}
.cas-ov.world-eye.t3d .cas-ticket{
 color:#e7d8bc;font-size:11px;line-height:1.35;margin:2px 0;padding:5px 4px 1px;
 border-top:1px solid #88724f60;
}
/* Active blackjack alone: stake editing is disabled by the existing game.
   Suppress that redundant disabled row, not the current stake or outcome. */
.cas-ov.world-eye.t3d:has(.cas-btn[data-a=hit]:not([hidden])) .cas-bets{display:none!important}
.cas-ov.world-eye.t3d .cas-bj-timer:not([hidden]){background:#10232d;border:1px solid #826a45;border-radius:7px;width:auto;margin:0;padding:4px 7px;font-size:11px}
@media(max-height:470px) and (min-aspect-ratio:1/1){
 .cas-ov.world-eye.t3d .cas-box{width:min(350px,48vw)!important;max-height:70dvh!important;border-radius:12px!important}
}
@media(pointer:coarse){
 .cas-ov.world-eye.t3d .cas-box{padding-inline:8px!important}
 .cas-ov.world-eye.t3d .cas-btn,.cas-ov.world-eye.t3d .cas-adj,.cas-ov.world-eye.t3d .cas-chip{min-height:44px!important}
}
`;
// Only the existing companion controls, restacked below the cabinet glass.
const SLOT_HUD_CSS = `
.cas-ov[data-game=slots] .cas-table-no,.cas-ov[data-game=slots] .cas-gname{color:var(--slot-light)}
.cas-ov[data-game=slots] .cas-cab{background:linear-gradient(135deg,var(--slot-case),var(--slot-ink) 60%,var(--slot-case))}
.cas-ov[data-game=slots] .cas-lever{border:none;background:transparent}
.cas-ov[data-game=slots] .cas-lever:after{background:radial-gradient(circle at 35% 30%,white,var(--slot-gem) 42%,var(--slot-ink))}
.cas-ov[data-game=slots] .cas-cab:before{display:none}
.cas-ov[data-game=slots] .cas-reels{background:var(--slot-ink)}
.cas-ov[data-game=slots] .cas-payguide summary{color:var(--slot-light)}
.cas-ov .cas-slot-label{display:none}
.cas-ov.t3d[data-game=slots] .cas-acts{display:flex;flex-wrap:nowrap;align-items:stretch}
.cas-ov.t3d[data-game=slots] [data-a=spin]{width:auto!important;flex:1;min-width:0}
.cas-ov.t3d[data-game=slots] .cas-slot-label{display:inline-flex;align-items:center;padding:0 13px;min-height:32px;font:bold 14px Georgia,serif;letter-spacing:.1em;border-radius:5px;color:#fff6d7;border:1px solid #dfbd7b;background:linear-gradient(115deg,var(--slot-ink),#0a1521 90%);box-shadow:inset 4px 0 var(--slot-light)}

.cas-ov.t3d[data-game=slots] .cas-box{position:relative;box-sizing:border-box;max-height:48dvh!important;overflow-y:auto!important;padding:9px 10px max(9px,env(safe-area-inset-bottom))!important;border:1px solid #c59c59ad!important;background:linear-gradient(145deg,var(--slot-ink),#0a1b20ed 53%)!important;border-radius:13px!important}
.cas-ov.t3d[data-game=slots] .cas-res{font-size:17px;min-height:23px;margin:1px 0}
.cas-ov.t3d[data-game=slots] .cas-payline{text-align:center;margin:3px auto}
.cas-ov.t3d[data-game=slots] .cas-payguide summary{padding:6px;box-sizing:border-box}
.cas-ov[data-game=slots] .cas-payguide li img{width:21px;height:21px}
.cas-ov.t3d[data-game=slots] .cas-stake-edit{width:100%;min-width:0;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px}
.cas-ov.t3d[data-game=slots] .cas-betv small{letter-spacing:.04em;font-size:9px}
.cas-ov.t3d[data-game=slots] .cas-bets{grid-template-columns:minmax(0,1fr)}
.cas-ov.t3d[data-game=slots] .cas-adj{min-width:36px}
.cas-ov.t3d[data-game=slots] .cas-payguide[open] summary{position:sticky;top:-2px;background:#102823;z-index:1}
.cas-ov.t3d[data-game=slots] .cas-betv{min-width:0;width:auto;padding:4px 3px}
.cas-ov.t3d[data-game=slots] .cas-betv input{width:100%;box-sizing:border-box;min-width:0;font-size:16px}
.cas-ov.t3d[data-game=slots] .cas-adjust{gap:4px}
.cas-ov.t3d[data-game=slots] .cas-acts{gap:5px}
.cas-ov.t3d[data-game=slots] .cas-chips{gap:4px}
.cas-ov.t3d[data-game=slots] .cas-chip{min-width:0;min-height:0;width:clamp(43px,6vw,50px);height:clamp(43px,6vw,50px);font-size:11px}
.cas-ov.t3d[data-game=slots] .cas-bets{margin:0}
.cas-ov.t3d[data-game=slots] .cas-x{position:fixed;top:max(8px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right))}
.cas-ov.t3d[data-game=slots] .cas-eye-banner,.cas-ov.t3d[data-game=slots] .cas-ticket{display:none!important}
.cas-ov.t3d[data-game=slots] .cas-felt{padding:2px 0!important}
.cas-ov.t3d[data-game=slots] .cas-acts{margin:2px 0 0}
.cas-ov.t3d[data-game=slots] .cas-payline{font-size:11px;line-height:1.3;margin:4px auto}
.cas-ov.t3d[data-game=slots] .cas-payguide{padding:2px 8px;margin:2px auto;max-width:min(100%,350px)}
.cas-ov.t3d[data-game=slots] .cas-payguide[open]{max-height:clamp(102px,17dvh,180px);overflow:auto;overscroll-behavior:contain}
@media (orientation:landscape){
 .cas-ov.t3d[data-game=slots]{justify-content:flex-end!important;padding-right:max(8px,env(safe-area-inset-right))!important;padding-bottom:max(8px,env(safe-area-inset-bottom))!important}
 .cas-ov.t3d[data-game=slots] .cas-box{width:clamp(302px,37vw,360px)!important;max-height:calc(100dvh - 65px - env(safe-area-inset-bottom) - env(safe-area-inset-top))!important}
 .cas-ov.t3d[data-game=slots] .cas-adj{min-width:33px}
 .cas-ov.t3d[data-game=slots] .cas-chip{width:clamp(44px,5vw,50px);height:clamp(44px,5vw,50px)}
 .cas-ov.t3d[data-game=slots] .cas-payguide[open]{max-height:min(31dvh,230px)}
}
@media(max-height:365px),(max-width:355px){
 .cas-ov.t3d[data-game=slots] .cas-box{padding:4px 6px!important}
 .cas-ov.t3d[data-game=slots] .cas-payguide summary{min-height:28px;padding:4px}
 .cas-ov.t3d[data-game=slots] .cas-felt{padding:0!important}
 .cas-ov.t3d[data-game=slots] .cas-bets{gap:2px!important;padding:0!important}
 .cas-ov.t3d[data-game=slots] .cas-res{min-height:19px;font-size:14px}
 .cas-ov.t3d[data-game=slots] .cas-acts{margin-top:0}
 .cas-ov.t3d[data-game=slots] .cas-payline{margin:1px auto}
}
@media(pointer:coarse){
 .cas-ov.t3d[data-game=slots] .cas-btn[data-a=spin]{min-height:44px!important}
}
`;
// Blackjack's actual felt is on the other side of the lens, not behind
// the results, timer, or touch controls. Only this game gets the layout.
const BLACKJACK_HUD_CSS=`
.cas-ov.t3d[data-game=blackjack]{padding:0 8px max(8px,env(safe-area-inset-bottom))!important;box-sizing:border-box}
.cas-ov.t3d[data-game=blackjack] .cas-box{
 width:min(100%,450px)!important;max-height:47dvh!important;overflow:auto!important;
 margin:0!important;padding:8px 10px 10px!important;background:linear-gradient(145deg,#172b38f7,#0c1822fb)!important;
 border:1px solid #bd9659!important;border-radius:12px!important;outline:none!important;box-shadow:0 6px 25px #0009!important;
 overscroll-behavior:contain;scrollbar-width:thin;
}
.cas-ov.t3d[data-game=blackjack] .cas-eye-banner{display:flex!important;background:none!important;position:static;justify-content:space-between}
.cas-ov.t3d[data-game=blackjack] .cas-eye-banner strong{color:#fff1ca;font:750 13px/1.3 system-ui}
.cas-ov.t3d[data-game=blackjack] .cas-eye-banner span{color:#ddc9a3}
.cas-ov.t3d[data-game=blackjack]:not(.world-eye) .cas-eye-banner span{display:none}
.cas-ov.t3d[data-game=blackjack] .cas-head{position:fixed;top:8px;right:8px}
.cas-ov.t3d[data-game=blackjack] .cas-felt{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;align-items:start;overflow:visible}
.cas-ov.t3d[data-game=blackjack] .cas-felt>.cas-hand{
 width:auto!important;min-width:0;display:flex;align-items:center;padding:3px 6px;min-height:32px!important;margin:0!important;
 background:#0c1e2a;border:1px solid #96774e;border-radius:7px;box-sizing:border-box;
}
.cas-ov.t3d[data-game=blackjack] .cas-felt>.cas-hand>h4{
 margin:0!important;display:flex;width:100%;align-items:center;justify-content:space-between;gap:2px;
 color:#f5e4ba!important;font:650 11px/1.2 system-ui;text-shadow:none!important;letter-spacing:.03em
}
.cas-ov.t3d[data-game=blackjack] .cas-tot{margin:0;padding:4px 7px;background:#26394a;color:#ffde9c;min-width:24px;text-align:center;font-variant-numeric:tabular-nums}
.cas-ov.t3d[data-game=blackjack] .cas-felt>:not(.cas-hand){grid-column:1/-1}
.cas-ov.t3d[data-game=blackjack] .cas-acts{margin:0;gap:4px}
.cas-ov.t3d[data-game=blackjack] .cas-btn{min-width:0;min-height:36px!important;max-width:none;flex:1;padding:5px 8px!important;letter-spacing:.04em}
.cas-ov.t3d[data-game=blackjack] .cas-bets{gap:5px!important;margin:0;padding:4px 0!important}
.cas-ov.t3d[data-game=blackjack] .cas-bets .cas-chip{width:44px;height:44px;margin:0!important;transform:none!important;font-size:11px}
.cas-ov.t3d[data-game=blackjack] .cas-bj-timer:not([hidden]){
 width:100%;box-sizing:border-box;background:#122430;border:1px solid #876943;color:#f5e4ba;
 border-radius:7px;margin:0;justify-content:space-between;padding:3px 5px 3px 8px;font:600 11px/1.3 system-ui;
}
.cas-ov.t3d[data-game=blackjack] .cas-bj-restart{min-height:30px;background:#192f3b;white-space:nowrap;border-color:#a0804a}
.cas-ov.t3d[data-game=blackjack] .cas-res:empty,.cas-ov.t3d[data-game=blackjack] .cas-err:empty{display:none!important}
.cas-ov.t3d[data-game=blackjack] .cas-res{min-height:0;margin:0;color:#ffeec2!important;font:700 14px/1.3 system-ui!important;text-shadow:none!important}
.cas-ov.t3d[data-game=blackjack]:has(.cas-btn[data-a=hit]:not([hidden])) .cas-bets{display:none!important}
.cas-ov.t3d[data-game=blackjack]:has(.cas-btn[data-a=hit]:not([hidden])) .cas-ticket{display:block!important}
@media(min-aspect-ratio:1/1){
 .cas-ov.t3d[data-game=blackjack]{justify-content:flex-end!important;align-items:center!important;padding:48px max(12px,env(safe-area-inset-right)) 8px 8px!important}
 .cas-ov.t3d[data-game=blackjack] .cas-box{width:min(342px,42vw)!important;max-height:calc(100dvh - 58px)!important}
}
@media(pointer:coarse){
 .cas-ov.t3d[data-game=blackjack] .cas-btn,.cas-ov.t3d[data-game=blackjack] .cas-adj,.cas-ov.t3d[data-game=blackjack] .cas-bj-restart{min-height:44px!important}
}
`;
function injectCss() { if (typeof document === 'undefined' || document.getElementById('cas-css')) return; const st = document.createElement('style'); st.id = 'cas-css'; st.textContent = T3D_CSS + CSS + CASINO_THEME + WAIT3D_CSS + NOPANEL_CSS + EYE_CSS + SLOT_HUD_CSS + BLACKJACK_HUD_CSS + '@media(pointer:coarse) and (min-aspect-ratio:1/1){.cas-ov.t3d[data-game=dice]{justify-content:flex-end!important;align-items:center!important;padding-right:10px}.cas-ov.t3d[data-game=dice] .cas-box{width:min(42vw,320px)!important;max-height:88dvh!important;overflow:auto!important}}@media(pointer:coarse){.cas-ov.t3d[data-game=dice] [data-k=sum]{font:800 20px/1.3 system-ui!important}.cas-ov.t3d[data-game=dice] .cas-pick,.cas-ov.t3d[data-game=dice] .cas-btn{min-height:44px!important}}'; document.head.appendChild(st); }

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

export function createCasinoUi({ pvp = () => null, getGold = () => 0, setGold = () => {}, qa = CASINO_QA, sfx = null, onClose = null, ownKeys = false, tableView = null, bjScope = null, bjCurrent = undefined } = {}) {
  injectCss();
  // [casino2] the bet leaves your Booty the moment the chips go down; the server's balance (win or loss) is held back until the 3D table
  // is at rest (cards dealt, dice still, reels stopped), so nothing gives the result away early. A refused bet puts the Booty back.
  const H = { on: false, shown: null, pending: null };
  const holdSet = (g, meta) => { if (H.on) H.pending = [g, meta]; setGold(g, meta); };   // [v671] BANKSY pt2975u: the real balance follows the server at once (a save / sync while the hand plays used to carry the PRE-bet gold and refund the stake); the HUD still shows the held figure until release
  let recoveryStorage=null;try{recoveryStorage=globalThis.sessionStorage;}catch{}
  const client = createCasinoClient({ pvp, getGold, setGold: holdSet, qa, bjScope, bjCurrent, bjStorage:bjScope?recoveryStorage:null });
  const S = { game: 'blackjack', open: false, busy: false, bet: { blackjack: 50, roulette: 50, dice: 50, slots: 25 }, rl: { kind: 'color', value: 'red' }, dice: 'under7', bj: null, bjRecovery:null, bjLoading:false, hist: [], wheelDeg: 0, ballDeg: 0, lastGold: null };
  const ov = document.createElement('div'); ov.className = 'cas-ov'; ov.id = 'casino-ui';
  ov.innerHTML = `<div class="cas-box" role="dialog" aria-modal="true" aria-labelledby="cas-title" aria-describedby="cas-rules" tabindex="-1">
    <div class="cas-head"><div class="cas-brand"><small>THE GOLDEN DOUBLOON</small><b id="cas-title" data-k="title">PIRATE BLACKJACK</b></div>
      <span class="cas-mode" data-k="mode"></span><span class="cas-sp"></span>
      <div class="cas-pill" data-k="pill">${COIN}<div><small>BALANCE</small><span data-k="gold">0 Booty</span></div></div>
      <button class="cas-x" data-k="x" aria-label="Close casino" title="Close (Esc)">×</button></div>

    <div class="cas-table-label"><span data-k="emblem" aria-hidden="true"></span><span>EST. IN THE GOLDEN AGE · GOLD TABLES</span><span class="cas-table-no" data-k="table-no"></span></div>
    <div class="cas-eye-banner"><strong data-k="eye-title"></strong><span>Drag the scene to look</span></div>
    <div class="cas-felt" data-k="felt"></div>
    <div class="cas-bets" data-k="bets"></div>
    <div class="cas-ticket" data-k="ticket" aria-live="polite"></div>
    <div class="cas-receipt-label" data-k="round-label">ROUND RECEIPT · NO WAGER YET</div>
    <div class="cas-receipt" data-k="receipt"><div><small>LAST STAKE</small><b data-k="stake">—</b></div><div><small>LAST PAYOUT <span>(incl. stake)</span></small><b data-k="payout">—</b></div><div><small>LAST NET RESULT</small><b data-k="net">—</b></div></div>
    <div class="cas-err" role="alert" data-k="err"></div>
    <div class="cas-hist" data-k="hist"></div>
    <div class="cas-foot" id="cas-rules" data-k="foot"></div></div>`;
  (document.body || document.documentElement).appendChild(ov);
  const q = (k, root = ov) => root.querySelector(`[data-k="${k}"]`);
  ov.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === ov) close(); });
  ov.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  q('x').onclick = () => close();

  const play = (name) => { try { sfx?.(name); } catch { /* sound is optional */ } };
  ov.addEventListener('click', e => { if (e.target.closest('.cas-btn:not(:disabled),.cas-x')) play('click'); }, true);

  // Presentation only. Never animate or write the authoritative GOLD balance.
  let netFrame = 0, fxTimer = 0;
  const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function clearEffects() {
    cancelAnimationFrame(netFrame); netFrame = 0;
    clearTimeout(fxTimer); q('felt').querySelector('.cas-coins')?.remove();
    const net = q('net'); if (net.dataset.final) net.textContent = net.dataset.final;
  }
  function receipt(delta, stake) {
    clearEffects();
    q('round-label').textContent = 'LAST ROUND · ' + TITLES[S.game];
    q('stake').textContent = fmtGold(stake);
    q('payout').textContent = fmtGold(Math.max(0, stake + delta));
    const el = q('net'), label = (delta > 0 ? '+' : delta < 0 ? '−' : '') + fmtGold(Math.abs(delta));
    el.dataset.final = label; el.textContent = label;
    q('receipt').dataset.outcome = delta > 0 ? 'win' : delta < 0 ? 'lose' : 'push';
    // The exact settled amount remains accessible while an aria-hidden copy counts up.
    if (S.open && delta > 0 && !reducedMotion()) {
      el.innerHTML = `<span class="cas-sr">${label}</span><span aria-hidden="true"></span>`;
      const value = el.lastElementChild, start = performance.now();
      const tick = now => { const t = Math.min(1, (now - start) / 650); value.textContent = '+' + fmtGold(Math.round(delta * (1 - (1 - t) ** 3)));
        if (t < 1 && S.open) netFrame = requestAnimationFrame(tick); else { el.textContent = label; netFrame = 0; } };
      netFrame = requestAnimationFrame(tick);
      const coins = document.createElement('div'); coins.className = 'cas-coins'; coins.setAttribute('aria-hidden', 'true');
      coins.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="--dx:${(i - 6.5) * 24}px;--dy:${-90 - (i % 4) * 28}px;--rot:${i * 71}deg;animation-delay:${(i % 5) * 35}ms">${COIN}</i>`).join('');
      q('felt').appendChild(coins); fxTimer = setTimeout(() => coins.remove(), 1400);
    }
  }

  function gold() { return client.gold(); }
  const shownGold = () => (H.on && H.shown != null ? H.shown : gold());
  let popEl = null;
  function pop(txt, good) { if (!popEl) { popEl = document.createElement('div'); popEl.className = 'cas-pop'; popEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(popEl); }   // [v669] next to the top-left HUD Booty
    popEl.textContent = txt; popEl.className = 'cas-pop hudpop ' + (good ? 'up' : 'dn'); void popEl.offsetWidth; popEl.classList.add('go'); clearTimeout(popEl._t); popEl._t = setTimeout(() => popEl.classList.remove('go'), 1900); }
  // [v669] the top-left HUD shows the held balance too (the bet leaves it at once, comes back on a refusal, the result lands after the table is at rest)
  const hudPaint = () => { try { globalThis.__pfpGoldHold = H.on && H.shown != null ? Math.max(0, gold() - H.shown) : 0; setGoldText(document.getElementById('gold'), H.on && H.shown != null ? H.shown : gold()); } catch {} };
  function hold(stake) { if (!H.on) { H.on = true; H.shown = gold(); } H.shown = Math.max(0, Math.min(H.shown, gold()) - stake); paintGold(); hudPaint(); if (stake > 0) pop('-' + fmtGold(stake), false); }
  function release(flash = 0) { const p = H.pending; H.on = false; H.shown = null; H.pending = null; globalThis.__pfpGoldHold = 0; if (p) { try { setGold(p[0], p[1]); } catch {} } paintGold(flash); hudPaint(); }
  const t3dId = () => S.t3d?.table?.id || null;
  async function settled() { const id = t3dId(); if (id && S.t3dMod?.whenSettled)try{await Promise.race([S.t3dMod.whenSettled(id), sleep(9000)]);}catch{} }
  function chipsBack(T) { try { const st = T?.chips?.stacks?.at(-1); if (st) T.chips.sweep(st, [0, 1.6]); } catch {} }
  function paintGold(flash = 0) { const g = shownGold(); q('gold').textContent = fmtGold(g); const p = q('pill'); p.classList.remove('up', 'dn'); if (flash) { void p.offsetWidth; p.classList.add(flash > 0 ? 'up' : 'dn'); } S.lastGold = g;
    const m = q('mode'); const live = client.mode === 'live'; m.textContent = live ? 'LIVE TABLE' : qa ? 'PRACTICE TABLE · QA PURSE' : 'PRACTICE TABLE · NO BOOTY MOVES'; m.classList.toggle('prac', !live); }
  function err(t) { q('err').textContent = t || ''; paintBlackjackTimer(); }
  function result(text, kind) { const r = q('res', q('felt')); if (!r) return; r.className = 'cas-res ' + (kind || ''); r.textContent = text; }
  function hist(delta, stake) { receipt(delta, stake); S.hist.unshift(delta); S.hist.length = Math.min(S.hist.length, 10);
    q('hist').innerHTML = S.hist.map(d => `<span class="${d > 0 ? 'w' : d < 0 ? 'l' : ''}">${d > 0 ? '+' : ''}${fmtG(d)}</span>`).join(''); }
  function settleText(res, bet) { const d = res.delta || 0;
    if(res.capLimited===true&&Number.isSafeInteger(res.credited))return ['BALANCE CAP · '+fmtGold(res.credited)+' PAID',d>0?'win':d<0?'lose':'push'];
    if (res.outcome === 'blackjack') return ['BLACKJACK! +' + fmtGold(d), 'win'];
    if (d > 0) return ['YOU WIN +' + fmtGold(d), 'win']; if (d < 0) return [(res.outcome === 'bust' ? 'BUST · ' : 'YOU LOSE −') + fmtGold(-d), 'lose']; return ['PUSH · NO BOOTY LOST', 'push']; }

  // ---- bet controls ----
  const stakeLimit = () => S.game==='blackjack'&&client.mode==='live'?BLACKJACK_LIVE_MAX_BET:MAX_BET;
  const funds = () => Math.min(stakeLimit(), Math.max(0, Math.floor(gold())));
  const adjust = (v, action, cap) => action === 'minus' ? v - 10 : action === 'plus' ? v + 10 : action === 'half' ? Math.floor(v / 2) : action === 'dbl' ? v * 2 : cap;
  function bets(disabled = false) {
    const b = S.bet[S.game], el = q('bets'), cap = funds();
    if (!el.firstElementChild) {
      el.innerHTML = '<div class="cas-chips" role="group" aria-label="Chip amounts">' +
        CHIPS.map(c => `<button type="button" class="cas-chip" data-c="${c}" style="--c:${TABLE_CHIP_COLORS[c]}">${formatGoldAmount(c)}</button>`).join('') + '</div>' +
        '<div class="cas-stake-edit"><label class="cas-betv"><small>BET · BOOTY</small><input data-k="bet-value" type="text" inputmode="numeric" maxlength="12" autocomplete="off" spellcheck="false" aria-describedby="cas-stake-range"></label>' +
        '<div class="cas-adjust" role="group" aria-label="Adjust bet"><button type="button" class="cas-adj" data-a="minus" aria-label="Decrease by 10">−</button><button type="button" class="cas-adj" data-a="plus" aria-label="Increase by 10">+</button><button type="button" class="cas-adj" data-a="half" aria-label="Halve bet">½</button><button type="button" class="cas-adj" data-a="dbl" aria-label="Double bet">2×</button><button type="button" class="cas-adj" data-a="max" aria-label="Maximum affordable bet">MAX</button></div></div>' +
        '<small class="cas-stake-range" data-k="stake-range" id="cas-stake-range"></small>';
      const input = q('bet-value', el);
      input.addEventListener('change', () => {
        if (input.disabled) return;
        const n = parseStakeAmount(input.value, funds());
        if (n === null) {
          input.setAttribute('aria-invalid', 'true');
          err(`Enter a whole number from ${fmtG(MIN_BET)} to ${fmtGold(funds())}.`);
          if(S.game==='blackjack'){const deal=q('felt').querySelector('[data-a=deal]');if(deal)deal.disabled=true;}
          return;
        }
        input.removeAttribute('aria-invalid');
        S.bet[S.game] = n;
        err('');
        bets(); input.value = formatGoldAmount(n);
      });
      el.querySelectorAll('button').forEach(x => { x.onclick = () => {
        if (x.disabled || S.busy || (S.game === 'blackjack' && S.bj)) return;
        const c = Number(x.dataset.c), v = S.bet[S.game];
        // Preserve the existing repeat-chip behavior; this still selects a stake, never places a wager.
        S.bet[S.game] = Math.max(MIN_BET, Math.min(funds(), c ? (v === c ? v + c : c) : adjust(v, x.dataset.a, funds())));
        input.removeAttribute('aria-invalid'); err(''); play('click'); bets();
      }; });
    }
    const locked = disabled || cap < MIN_BET, input = q('bet-value', el);
    input.disabled = locked;
    if ((document.activeElement !== input || locked) && !input.hasAttribute('aria-invalid')) input.value = formatGoldAmount(b);
    el.querySelectorAll('button').forEach(x => {
      const c = Number(x.dataset.c);
      x.disabled = locked || (c > cap);
      if (c) {
        const selected = c === b;
        x.classList.toggle('on', selected);
        x.setAttribute('aria-pressed', String(selected));
        x.setAttribute('aria-label', selected && b + c <= cap ? `Add ${formatGoldAmount(c)} Booty to the selected bet` : `Select ${formatGoldAmount(c)} Booty`);
      }
    });
    q('stake-range', el).textContent = cap < MIN_BET ? `Minimum bet: ${fmtGold(MIN_BET)}` : `${fmtG(MIN_BET)}–${fmtGold(cap)} available${S.game==='blackjack'&&client.mode==='live'?' · Live table max 25,000 Booty':''}`;
    if(S.game==='blackjack'&&!S.bj&&!S.bjRecovery&&!S.bjLoading){const deal=q('felt').querySelector('[data-a=deal]');if(deal)deal.disabled=disabled||cap<MIN_BET||b>cap||input.hasAttribute('aria-invalid');}
    ticket();
  }
  function ticket() {
    const hand = S.game === 'blackjack' && S.bj, b = hand?.bet || S.bet[S.game]; let label = '', mult = 0;
    if (S.game === 'roulette') { label = rouletteLabel(S.rl); mult = ROULETTE_PAYS[S.rl?.kind] || 0; }
    if (S.game === 'dice') { label = { under7: 'UNDER 7', seven: 'LUCKY 7', over7: 'OVER 7', doubles: 'DOUBLES' }[S.dice]; mult = DICE_BETS[S.dice]; }
    q('ticket').textContent = S.busy ? 'DEALER AT WORK · PLEASE WAIT…' : hand ? `HAND IN PLAY · ${fmtGold(b)} staked · Hit, Stand or Double` : gold() < MIN_BET ? 'Not enough Booty · minimum bet 10 Booty' :
      `${label ? label + ' · ' : ''}Bet ${fmtG(b)} · ${mult ? 'Return ' + fmtG(Math.floor(b * mult)) + (S.game === 'dice' && /under|over/.test(S.dice) ? '–' + fmtG(Math.floor(b * 2.2)) : '') + ' on a win' : S.game === 'slots' ? 'Match the centre payline to win' : 'Beat the dealer without going over 21'}`;
    ov.querySelector('.cas-box').setAttribute('aria-busy', String(S.busy));
  }
  const betOk = () => {
    const input = q('bet-value');
    if (input && !input.disabled && input.value !== formatGoldAmount(S.bet[S.game])) {
      input.dispatchEvent(new Event('change')); // Covers keyboard/controller activation while an edit still has focus.
    }
    if (input?.hasAttribute('aria-invalid')) { input.focus(); return false; } const b = S.bet[S.game]; if(b>stakeLimit()){err('Live blackjack maximum is 25,000 Booty per initial bet.');return false;} if (b > gold()) { err('Not enough Booty for that bet: enter a lower amount or pick a smaller chip.'); return false; } err(''); return true; };
  async function call(game, body) { let res; const tid = S.t3d?.table?.id || null; if (tid) { body = { ...body, table: tid, name: (() => { try { return pvp()?.name || ''; } catch { return ''; } })() }; try{S.t3dMod?.markMine(tid);}catch{} }
    try { res = await client.play(game, body); } catch { res = { ok: false, recovery:game==='blackjack'?'hold':null, error: 'The dealer could not confirm the wager. Check your balance before playing again.' }; }
    // A presentation failure is never a failed wager; the dealer receipt is
    // still valid. Preserve it even if the lazy 3D table cannot draw it.
    if(res?.ok && tid)try{S.t3dMod?.playOn(tid,game,res);}catch(e){console.warn('[casino] table presentation',e);}
    paintGold(0); if (!res.ok) err(res.error ? res.error.toUpperCase() : 'THE TABLE IS CLOSED' + (res.mode ? ' (' + String(res.mode).toUpperCase() + ')' : '')); return res; }

  // ---- PIRATE BLACKJACK ----
  function cardHtml(c0, i) { const c = readCard(c0); if (!c) return `<div class="cas-card back" role="img" aria-label="Face-down card" style="animation-delay:${i * 0.12}s"><em>☠</em></div>`;
    const red = c.s === 'H' || c.s === 'D'; return `<div class="cas-card${red ? ' red' : ''}" role="img" aria-label="${c.r} ${ {S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs'}[c.s]}" style="animation-delay:${i * 0.12}s"><b>${c.r}<i>${SUIT_GLYPH[c.s]}</i></b><em>${SUIT_GLYPH[c.s]}</em><b class="cas-card-bottom" aria-hidden="true">${c.r}<i>${SUIT_GLYPH[c.s]}</i></b></div>`; }
  // A local, optional reminder, not a dealer deadline. No action or stake can
  // be changed here, including on expiry or restart.
  let bjDeadline = null, bjWake = 0;
  function stopBlackjackTimer() {
    clearTimeout(bjWake);
    bjWake = 0;
    bjDeadline = null;
  }
  function paintBlackjackTimer() {
    clearTimeout(bjWake);
    bjWake = 0;
    const row = q('bj-timer');
    if (!row) return;
    const usable = S.open && S.game === 'blackjack' && !S.busy && !S.bj && !S.bjRecovery && !S.bjLoading && !ov.classList.contains('wait3d');
    if (!usable) stopBlackjackTimer();
    row.hidden = !usable || gold() < MIN_BET || !!q('err').textContent;
    if (row.hidden) return;
    const now = performance.now();
    bjDeadline ??= now + BLACKJACK_TIMER_MS;
    const remaining = Math.max(0, bjDeadline - now);
    const seconds = Math.ceil(remaining / 1000);
    const expired = seconds === 0;
    q('bj-time', row).textContent = '0:' + String(seconds).padStart(2, '0');
    q('bj-running', row).hidden = expired;
    const status = q('bj-time-status', row);
    const message = expired ? 'Time’s up. No bet placed. You can still deal.' : '';
    if (status.textContent !== message) status.textContent = message;
    if (!expired) bjWake = setTimeout(paintBlackjackTimer, remaining - (seconds - 1) * 1000 + 20);
  }

  function bjView(st) {
    const f = q('felt'), P = st ? st.player : [], D = st ? st.dealer : [], live = !!(st && !st.finished);
    f.innerHTML = `<div class="cas-gname">PIRATE BLACKJACK</div>
      <div class="cas-hand"><h4>THE DEALER ${D.length ? `<span class="cas-tot">${live ? handTotal(D.filter(Boolean)) + '+' : handTotal(D)}</span>` : ''}</h4><div class="cas-cards">${D.map(cardHtml).join('') || '<div class="cas-card back" style="opacity:.25"><em>☠</em></div>'}</div></div>
      <div class="cas-hand"><div class="cas-cards">${P.map(cardHtml).join('') || '<div class="cas-card back" style="opacity:.25"><em>⚓</em></div>'}</div><h4>YOUR HAND ${P.length ? `<span class="cas-tot">${handTotal(P)}</span>` : ''}</h4></div>
      <div class="cas-acts"><button class="cas-btn primary" data-a="deal">DEAL</button><button class="cas-btn" data-a="hit">HIT</button><button class="cas-btn" data-a="stand">STAND</button><button class="cas-btn red" data-a="double">DOUBLE</button></div>
      <div class="cas-bj-timer" data-k="bj-timer" hidden>
        <span data-k="bj-running">Local bet timer <span class="cas-bj-clock" data-k="bj-time" role="timer" aria-label="Time remaining"></span></span>
        <span data-k="bj-time-status" role="status"></span>
        <button type="button" class="cas-bj-restart" data-k="bj-restart">Restart timer</button>
      </div>
      <div class="cas-res" role="status" aria-live="polite" data-k="res"></div>`;
    const btn = (a) => f.querySelector(`[data-a="${a}"]`);
    const locked=!!S.bjRecovery||S.bjLoading;
    const recovering=['deal','hand'].includes(S.bjRecovery);
    btn('deal').hidden = live && !recovering; btn('deal').textContent=S.bjRecovery==='deal'?'RECOVER DEAL':S.bjRecovery==='hand'?'RECOVER HAND':S.bjLoading?'CHECKING HAND…':S.bjRecovery?'HAND UNCONFIRMED':'DEAL';
    btn('deal').disabled = S.busy||S.bjLoading||S.bjRecovery==='hold'||(!recovering&&(live||gold()<MIN_BET));
    btn('hit').disabled = btn('stand').disabled = !live || S.busy || locked;
    btn('double').disabled = !live || S.busy || locked || !st.canDouble || (st.bet || S.bet.blackjack) > gold();
    for (const a of ['hit', 'stand', 'double']) btn(a).hidden = !live;
    for (const a of ['deal', 'hit', 'stand', 'double']) btn(a).onclick = () => bjAct(a);
    q('bj-restart', f).onclick = () => { stopBlackjackTimer(); paintBlackjackTimer(); };
    bets(live || S.busy || locked);
    paintBlackjackTimer();
  }
  function focusBlackjack(a){if(!S.open||S.game!=='blackjack')return;const f=q('felt');(f.querySelector('[data-a='+a+']:not(:disabled):not([hidden])')||f.querySelector('.cas-btn:not(:disabled):not([hidden])'))?.focus({preventScroll:true});}
  async function bjAct(a) {
    const recover=a==='deal'&&['deal','hand'].includes(S.bjRecovery); if(S.busy||S.bjLoading||(S.bjRecovery&&!recover)||(a!=='deal'&&!S.bj)||(a==='deal'&&S.bj&&!recover))return; if(a==='deal'&&!recover&&!betOk())return; const returnFocus=q('felt').contains(document.activeElement); S.busy = true; err(''); bjView(S.bj); result(recover?'CHECKING EXISTING HAND…':a === 'deal' ? 'DEALING…' : a === 'stand' ? 'DEALER REVEAL…' : 'DRAWING…');
    const bet = S.bj?.bet || S.bet.blackjack, stake = recover ? 0 : a === 'deal' ? bet : a === 'double' ? bet : 0, total = a === 'double' ? bet * 2 : bet, T = S.t3d?.table;
    hold(stake); if (stake) { try { T?.bet?.(stake, a === 'double'); } catch {} }
    const res = await call('blackjack', a === 'deal' ? { bet, action: 'deal',recover } : { action: a, stateId: S.bj?.stateId, bet: S.bj?.bet || bet });
    if (!res.ok) { if (stake) chipsBack(T); release(); S.busy = false; S.bjRecovery=res.recovery||null;if(res.hand)S.bj=res.hand; bjView(S.bj); if(returnFocus)focusBlackjack(a); return; }
    // Adopt the dealer's hand before waiting for any cosmetic animation.
    S.bjRecovery=null;S.bj = res.finished ? null : { ...res, bet: res.bet || total };
    play('card'); await settled();
    if (res.finished) { const d = res.delta || 0, paid = Math.max(0, (res.bet||total) + d); try { T?.settle?.(res.outcome, Math.max(0, d)); } catch {} await settled();
      release(Math.sign(d)); if (!res.recovered && paid > 0 && d >= 0) pop('+' + fmtGold(paid), true); }
    else release();
    S.busy = false; bjView(res);if(returnFocus)focusBlackjack(a);
    if (res.finished) { const [t, k] = settleText(res, res.bet || total); result(res.recovered?'RECOVERED · '+t:t, k); hist(res.delta || 0, res.bet || total); play(k === 'win' ? 'win' : 'lose'); }
  }

  // ---- BUCCANEER ROULETTE ----
  const STEP = 360 / 37;
  function wheelSvg() {
    const seg = WHEEL.map((n, i) => { const a0 = (i - 0.5) * STEP, a1 = (i + 0.5) * STEP, p = (r, a) => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)].map(v => v.toFixed(2)).join(' ');
      const col = n === 0 ? '#1f9a4a' : REDS.has(n) ? '#b3141f' : '#1c1c22';
      return `<path d="M${p(80, a0)} L${p(114, a0)} A114 114 0 0 1 ${p(114, a1)} L${p(80, a1)} A80 80 0 0 0 ${p(80, a0)}Z" fill="${col}" stroke="#c8961e" stroke-width=".8"/>` +
        `<text x="0" y="-100" transform="rotate(${(i * STEP).toFixed(2)})" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="10" fill="#fff">${n}</text>`; }).join('');
    return `<svg viewBox="-130 -130 260 260"><circle r="128" fill="#3e170f" stroke="#c8961e" stroke-width="4"/><circle r="120" fill="#5a2418"/>
      <g class="wg" data-k="wg" style="transform:rotate(${S.wheelDeg}deg)">${seg}<circle r="80" fill="#7a3322" stroke="#c8961e" stroke-width="2"/><circle r="56" fill="url(#casg)"/>
      ${[0, 1, 2, 3].map(k => `<rect x="-4" y="-52" width="8" height="104" rx="4" fill="#ffd34d" transform="rotate(${k * 45})"/>`).join('')}<circle r="12" fill="#ffe9a0" stroke="#8a5a12" stroke-width="2"/></g>
      <g class="bg" data-k="bg" style="transform:rotate(${S.ballDeg}deg)"><circle cx="0" cy="-90" r="6.5" fill="#fffdf6" stroke="#9a8f7a" stroke-width="1"/></g>
      <defs><radialGradient id="casg"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#8a5a12"/></radialGradient></defs></svg>`;
  }
  function rlView() {
    const f = q('felt'), sel = S.rl, on = (c) => { const p = parseRouletteChoice(c); return p && sel && p.kind === sel.kind && String(p.value) === String(sel.value) ? ' on' : ''; };
    let board = `<button class="cas-pick g${on({ kind: 'straight', value: 0 })}" data-c="n:0" style="grid-row:span 3">0</button>`;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) { const n = 3 * c + (3 - r); board += `<button class="cas-pick ${REDS.has(n) ? 'r' : ''}${on(n)}" data-c="n:${n}" style="grid-row:${r + 1};grid-column:${c + 2}">${n}</button>`; }
    board += ['1st12', '2nd12', '3rd12'].map((d, i) => `<button class="cas-pick o${on(d)}" data-c="${d}" style="grid-row:4;grid-column:${2 + i * 4} / span 4">${['1ST', '2ND', '3RD'][i]} 12 · 3×</button>`).join('');
    board += [['low', '1-18'], ['even', 'EVEN'], ['red', 'RED'], ['black', 'BLACK'], ['odd', 'ODD'], ['high', '19-36']].map(([c, t], i) => `<button class="cas-pick o${c === 'red' ? ' r' : ''}${on(c)}" data-c="${c}" style="grid-row:5;grid-column:${2 + i * 2} / span 2">${t}</button>`).join('');
    f.innerHTML = `<div class="cas-gname">BUCCANEER ROULETTE</div><div class="cas-rl"><div class="cas-wheel"><div class="cas-ptr"></div>${wheelSvg()}</div>
      <div><div class="cas-board-hint"><span>Swipe board ↔ to see all numbers</span><span>Right stick ↔ scrolls the board</span></div><div class="cas-board-wrap"><div class="cas-board" data-k="board">${board}</div></div><div class="cas-row" style="margin-top:10px;gap:14px"><span>BET ON: <b data-k="pickl" style="color:#ffe08a">${esc(rouletteLabel(sel))}</b></span><span class="cas-pocket" data-k="pocket"></span></div>
      <div class="cas-acts"><button class="cas-btn primary" data-a="spin">SPIN THE WHEEL</button></div></div></div><div class="cas-res" role="status" aria-live="polite" data-k="res"></div>`;
    f.querySelectorAll('[data-c]').forEach(b => { b.disabled = S.busy; b.setAttribute('aria-pressed', String(b.classList.contains('on'))); b.onclick = () => { S.rl = parseRouletteChoice(b.dataset.c); play('click'); rlView(); }; });
    f.querySelector('[data-a="spin"]').disabled = S.busy || gold() < MIN_BET; f.querySelector('[data-a="spin"]').onclick = rlSpin;
    bets(S.busy);
  }
  async function rlSpin() {
    if (S.busy || !betOk()) return; if (!S.rl) { err('Pick a bet on the table first.'); return; }
    S.busy = true; rlView(); result('WHEEL IN MOTION…'); const bet = S.bet.roulette, res = await call('roulette', { bet, choice: S.rl });
    if (!res.ok || res.number === undefined) { S.busy = false; rlView(); return; }
    play('spin'); const i = WHEEL.indexOf(res.number), f = q('felt');
    S.wheelDeg = S.wheelDeg - (S.wheelDeg % 360) + 360 * 5 - i * STEP; S.ballDeg = S.ballDeg - (S.ballDeg % 360) - 360 * 7;   // the pocket ends under the pointer, the ball lands on it
    const wg = q('wg', f), bg = q('bg', f); requestAnimationFrame(() => { wg.style.transform = `rotate(${S.wheelDeg}deg)`; bg.style.transform = `rotate(${S.ballDeg}deg)`; });
    await sleep(4300);
    S.busy = false; rlView(); const col = pocketColor(res.number), pk = q('pocket', q('felt'));
    pk.innerHTML = `<span style="color:${col === 'red' ? '#ff6a5a' : col === 'green' ? '#5fe08a' : '#f6e7c1'}">${res.number} ${col.toUpperCase()}</span>`;
    q('felt').querySelectorAll(`[data-c="n:${res.number}"]`).forEach(b => b.classList.add('hit'));
    const [t, k] = settleText(res, bet); result(t, k); hist(res.delta || 0, bet); play(k === 'win' ? 'win' : 'lose');
  }

  // ---- DEAD MAN'S DICE ----
  const dieHtml = (n) => `<div class="cas-die" role="img" aria-label="Die showing ${n}" data-face="${n}">${Array.from({ length: 9 }, (_, k) => `<i style="visibility:${PIPS[n].includes(k) ? 'visible' : 'hidden'}"></i>`).join('')}</div>`;
  function face(el, n) { el.dataset.face = n; el.setAttribute('aria-label', 'Die showing ' + n); el.querySelectorAll('i').forEach((p, k) => { p.style.visibility = PIPS[n].includes(k) ? 'visible' : 'hidden'; }); }
  function dcView(dice = S.lastDice || [6, 1]) {
    const f = q('felt'), opt = [['under7', 'UNDER 7'], ['seven', 'LUCKY 7'], ['over7', 'OVER 7'], ['doubles', 'DOUBLES']];
    f.innerHTML = `<div class="cas-gname">DEAD MAN'S DICE</div><div class="cas-dice" data-k="dice">${dieHtml(dice[0])}${dieHtml(dice[1])}</div>
      <div class="cas-row"><span class="cas-pocket" data-k="sum"></span></div>
      <div class="cas-dbets">${opt.map(([c, t]) => `<button class="cas-pick${S.dice === c ? ' on' : ''}" data-c="${c}">${t}<small>RETURN ${DICE_BETS[c]}${c === 'under7' || c === 'over7' ? '–2.2' : ''}×</small></button>`).join('')}</div>
      <div class="cas-acts"><button class="cas-btn primary" data-a="roll">ROLL THE BONES</button></div><div class="cas-res" role="status" aria-live="polite" data-k="res"></div>`;
    f.querySelectorAll('[data-c]').forEach(b => { b.disabled = S.busy; b.setAttribute('aria-pressed', String(b.classList.contains('on'))); b.onclick = () => { S.dice = b.dataset.c; play('click'); dcView(); }; });
    const rb = f.querySelector('[data-a="roll"]'); rb.disabled = S.busy || gold() < MIN_BET; rb.onclick = dcRoll; bets(S.busy);
  }
  async function dcRoll() {
    if (S.busy || !betOk()) return; S.busy = true; dcView(); result('ROLLING THE BONES…'); const bet = S.bet.dice, T = S.t3d?.table;
    hold(bet); try { T?.bet?.(bet, S.dice); } catch {}
    const res = await call('dice', { bet, choice: S.dice });
    if (!res.ok || !res.dice) { chipsBack(T); release(); S.busy = false; dcView(); return; }
    play('dice'); const ds = [...q('dice', q('felt')).children]; ds.forEach(d => d.classList.add('roll'));
    const tick = setInterval(() => ds.forEach(d => face(d, 1 + Math.floor(Math.random() * 6))), 70);   // tumbling faces (visual only)
    await sleep(900); await settled(); clearInterval(tick); ds.forEach((d, k) => { d.classList.remove('roll'); face(d, res.dice[k]); });   // [casino2] the 3D dice are at rest first
    const dl = res.delta || 0; try { T?.settle?.(res.outcome, Math.max(0, dl)); } catch {} await settled();
    release(Math.sign(dl)); if (dl > 0) pop('+' + fmtGold(bet + dl), true);
    S.lastDice = res.dice; S.busy = false; dcView(res.dice);
    q('sum', q('felt')).textContent = res.dice[0] + ' + ' + res.dice[1] + ' = ' + res.sum + (res.dice[0] === res.dice[1] ? ' · DOUBLES' : res.sum === 7 ? ' · LUCKY 7' : '');
    const [t, k] = settleText(res, bet); result(t, k); hist(res.delta || 0, bet); play(k === 'win' ? 'win' : 'lose');
  }

  // ---- TREASURE SLOTS ----
  const randSym = () => SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];   // filler symbols on the moving strip (visual only)
  function slView(reels = S.lastReels || finishFor(S.lastCabinet).idle) {
    const f = q('felt'), guideOpen = f.querySelector('.cas-payguide')?.open, label = s => slotNames[s] || 'Unknown';
    const names = reels.map(label), mult = S.lastReels ? slotsMult(reels) : 0;
    const match = mult > 0 ? reels.find(s => reels.filter(r => r === s).length >= 2) : null;
    const pays = Object.entries(SLOT_PAYS).map(([s, m]) => `<li>${slotIcon(s)}<span>3 × ${label(s)}</span><b>${m}×</b></li>`).join('') +
      `<li>${slotIcon('crown')}<span>2 × Crown</span><b>${SLOT_PAIR}×</b></li><li>${slotIcon('doubloon')}<span>2 × Doubloon</span><b>1.5×</b></li>`;
    f.innerHTML = `<div class="cas-gname">${slotFace(S.lastCabinet)}</div><div class="cas-slot"><div class="cas-cab"><div class="cas-reels" data-k="reels" role="group" aria-label="Centre payline">${reels.map((s,i) => `<div class="cas-reel${match === s ? ' win' : ''}" role="img" aria-label="${names[i]}"><div class="cas-strip"><div>${slotIcon(neighbor(s,-1))}</div><div>${slotIcon(s)}</div><div>${slotIcon(neighbor(s,1))}</div></div></div>`).join('')}</div></div>
      <button class="cas-lever" type="button" data-k="lever" aria-label="Spin ${slotFace(S.lastCabinet)} slots"></button></div>
      <div class="cas-acts"><span class="cas-slot-label">${slotFace(S.lastCabinet)}</span><button class="cas-btn primary" data-a="spin">SPIN</button></div>
      <p class="cas-payline" data-k="payline">${S.lastReels ? `Centre line: ${names.join(' · ')}${match ? ' · ' + mult + '× return' : ' · no payout'}` : 'The centre row is the only payline.'}</p>
      <div class="cas-res" role="status" aria-live="polite" data-k="res"></div>
      <details class="cas-payguide"${guideOpen ? ' open' : ''}><summary>Paytable</summary><p>Return includes your stake. Reels are weighted.</p><ul>${pays}</ul></details>`;
    const sb = f.querySelector('[data-a="spin"]'), lv = q('lever', f);
    sb.disabled = lv.disabled = S.busy || funds() < MIN_BET;
    sb.onclick = lv.onclick = slSpin;
    bets(S.busy);
  }
  async function slSpin() {
    if (S.busy || ov.classList.contains('wait3d') || !betOk()) return; const returnFocus = document.activeElement?.matches('.cas-lever, [data-a=spin]'); S.busy = true; try { S.t3d?.table?.pullLever?.(); } catch {} const lever = q('lever', q('felt')); lever.classList.add('pull'); setTimeout(() => lever.classList.remove('pull'), 380);
    q('felt').querySelectorAll('button').forEach(b => { b.disabled = true; }); bets(true);
    result('REELS SPINNING…'); const bet = S.bet.slots; hold(bet); const res = await call('slots', { bet, choice: null });
    if (!res.ok || !res.reels) { release(); S.busy = false; slView(); if (returnFocus && S.open) q('felt').querySelector('[data-a=spin]')?.focus({ preventScroll: true }); return; }
    play('spin'); const reels = [...q('reels', q('felt')).children], cell = reels[0].clientHeight / 3 || 96, N = 22;
    const prev = S.lastReels || finishFor(S.lastCabinet).idle;
    if (!S.t3d && !reducedMotion()) reels.forEach((r, k) => { const strip = r.firstElementChild, syms = [neighbor(prev[k],-1), prev[k], neighbor(prev[k],1), ...Array.from({ length: N-2 }, randSym), neighbor(res.reels[k],-1), res.reels[k], neighbor(res.reels[k],1)], fi = syms.length - 2;   // starts on what is showing, stops with the result on the pay line
      strip.innerHTML = syms.map(s => `<div>${slotIcon(s)}</div>`).join(''); strip.style.transition = 'none'; strip.style.transform = 'translateY(0)';
      void strip.offsetWidth; strip.style.transition = `transform ${900 + k * 450}ms cubic-bezier(.25,.1,.25,1.08)`; strip.style.transform = `translateY(${-(fi - 1) * cell}px)`; });
    if (!S.t3d && !reducedMotion()) await sleep(900 + 2 * 450 + 120); await settled();   // [casino2] the 3D reels have stopped (and settled back onto the line)
    { const dl = res.delta || 0; release(Math.sign(dl)); if (dl > 0) pop('+' + fmtGold(bet + dl), true); }
    S.lastReels = res.reels; S.busy = false; slView(res.reels);
    if (returnFocus && S.open) q('felt').querySelector('[data-a=spin]')?.focus({ preventScroll: true });
    const [t, k] = settleText(res, bet); result(t, k); hist(res.delta || 0, bet); play(k === 'win' ? 'win' : 'lose');
  }

  // ---- open / close / keys ----
  const VIEWS = { blackjack: () => bjView(S.bj), roulette: rlView, dice: () => dcView(), slots: () => slView() };
  const parlor=createParlor({tableView,pvp,sfx});
  let previousFocus = null;
  function show(game) {
    if (S.busy) return;
    if (!VIEWS[game]) game = 'blackjack'; clearEffects(); if (S.game !== game) stopBlackjackTimer(); S.game = game;
    q('bet-value')?.removeAttribute('aria-invalid');
    ov.dataset.game = game; q('emblem').innerHTML = GAME_ICON[game]; q('table-no').textContent = 'BOOTY ONLY';
    q('eye-title').textContent = q('title').textContent = TITLES[game];
    if(game==='slots'){
      const station=lastCasinoStation();
      q('table-no').textContent=slotFace(station);
      const face=finishFor(station);
      ov.style.setProperty('--slot-light',face.light);
      ov.style.setProperty('--slot-case',face.case);
      ov.style.setProperty('--slot-ink',face.shade);
      ov.style.setProperty('--slot-gem',face.gem);
      // A closed 3D cabinet can retain a physical spin, including a
      // spectator's newer result. Its current centre symbols are not this
      // captain's receipt. Clear the old personal caption on each 3D entry;
      // flat panels retain their own prior result and fresh spins still settle
      // through slSpin's exact receipt. Do not reset the cabinet itself.
      if(S.lastCabinet!==station||ov.classList.contains('wait3d')){S.lastReels=null;S.lastCabinet=station;}
    }
    q('foot').textContent = RULES[game] + ' · Multipliers include your stake; fractional Booty rounded down. In-game Booty only.';
    err(''); VIEWS[game](); paintGold();
  }
  // [v667] resolves when the lazy 3D tables exist (or after 8 s / on a failure: the flat panel is the fallback)
  const tablesReady = () => Promise.race([Promise.resolve().then(() => globalThis.__ensureCasinoTablesAsync?.()).catch(() => false), new Promise(r => setTimeout(r, 8000))]);
  let session = 0;
  function open(game = 'blackjack') {
    if (S.open || S.busy) return;
    const id = lastCasinoStation(), openTicket = ++session;
    const w = tableView?.walker?.w;
    const liveEye = game === 'liveroulette' && !/[?&]livepopup=1(&|$)/.test(location.search);
    const shared = sharedStation(id) && ['draw','bar','blackjack','dice'].includes(game);
    S.worldEye = !!(w?.eyeView && !w.eyeRay?.immersive && id && (shared || liveEye || /^casino_(blackjack|dice|slots)/.test(id)));
    const stillOpen = () => S.open && session === openTicket && S.game === game;
    if (shared) {
      previousFocus = document.activeElement;
      S.open = true; S.game = game;
      try { document.exitPointerLock?.(); } catch {}
      // Never fall back to a Booty play when this free shared station is still loading.
      tablesReady().then(() => { if (stillOpen()) parlor.open(id, close, S.worldEye); });
      return;
    }
    if (game === 'liveroulette') {   // [Emerly] LIVE ROULETTE: the 3D table at the hall (tableView) or the pop-up; Esc / the HUD X close it
      if (S.live) return; stopBlackjackTimer(); S.open = true; S.game = 'liveroulette'; previousFocus = document.activeElement; try { document.exitPointerLock?.(); } catch {}
      const tv = tableView ? { ...tableView, tableId: id, worldEye: S.worldEye } : null;   // [Emerly casino3d] the roulette table E was pressed at (all share the round)
      tablesReady().then(() => import('./liveTable.js')).then(m => { if (!stillOpen()) return; S.live = m.openLiveTable({ pvp: typeof pvp() === 'object' && pvp() ? pvp : null, getGold: () => client.gold(), setGold, sfx: (k) => { try { sfx?.(k); } catch {} }, name: () => { try { return pvp()?.name || ''; } catch { return ''; } },
        tableView: tv, onClose: () => { S.live = null; if (S.open && S.game === 'liveroulette') close(); }, openClassic: () => { S.live = null; S.open = false; open('roulette'); } }); })
        .catch(e => { if (!stillOpen()) return; console.warn('[casino] live roulette', e); close(); });   // [v668] no 2D fallback
      return; }
    if (!S.open) previousFocus = document.activeElement;
    S.open = true; ov.classList.add('on'); ov.classList.toggle('world-eye', S.worldEye); try { document.exitPointerLock?.(); } catch {}
    const id3 = lastCasinoStation(); if (tableView && id3 && !S.t3d && /^casino_(blackjack|dice|slots)/.test(id3)) ov.classList.add('wait3d');   // [v668] never the flat game: wait for the 3D table
    if(game==='blackjack'&&client.mode==='live'){
      S.bjLoading=true;
      client.blackjackStatus().then(v=>{if(!stillOpen())return;S.bj=v.hand;S.bjRecovery=v.recovery;S.bjLoading=false;if(v.bet)S.bet.blackjack=v.bet;bjView(S.bj);
        if(v.recovery)err(v.recovery==='deal'?'Recover your original deal. Do not bet again.':v.recovery==='hand'?'Recover the existing hand without another bet.':'Previous hand unconfirmed. Request hand verification.');
        else if(S.bj&&S.t3d?.table?.id)try{S.t3dMod?.playOn(S.t3d.table.id,'blackjack',S.bj);}catch{}
      }).catch(()=>{if(stillOpen()){S.bjLoading=false;S.bjRecovery='hold';bjView(S.bj);err('Hand recovery unavailable. Do not place another bet.');}});
    }
    show(game); (S.worldEye ? ov.querySelector('.cas-box') : q('felt').querySelector('.cas-btn:not(:disabled):not([hidden])') || q('x')).focus({ preventScroll: true });
    enter3d(game, id, stillOpen);
  }
  // [Emerly casino3d] E at a blackjack / dice / slots table: the camera goes over the REAL table, the panel docks below it and every
  // result plays on the 3D table (js/island/table3d.js). Only explicit HUD controls submit an action; background taps do not wager.
  function enter3d(game, id, stillOpen) {
    if (!tableView || !id || S.t3d || !/^casino_(blackjack|dice|slots)/.test(id)) return;
    // [v667] wait for the (lazy) 3D tables: pressing E right after walking in used to find none and stay on the flat panel
    // [v668] no 2D fallback: keep retrying ("SETTING UP THE TABLE…") for up to 30 s, then close
    const t0 = performance.now();
    const attempt = () => { if (!stillOpen()) return; tablesReady().then(() => import('../island/table3d.js')).then(m => { if (!stillOpen() || S.t3d) return; S.t3dMod = m; const T = m.getTable3d(id);
      if (T && T.game === game) S.t3d = m.enterTable3dView({ id, tableView: { ...tableView, worldEye: S.worldEye, panel: game==='blackjack'||game==='dice'||game==='slots'?ov.querySelector('.cas-box'):null }, insetBottom: 0.5 });
      if (S.t3d) { ov.classList.remove('wait3d'); ov.classList.add('t3d'); if(game==='blackjack'&&S.bj)try{S.t3dMod?.playOn(id,'blackjack',S.bj);}catch{} paintBlackjackTimer(); return; }
      console.warn('[casino] 3D table not ready yet, retrying:', id, T ? 'wrong game ' + T.game : 'not built');
      if (performance.now() - t0 < 30000) setTimeout(attempt, 1200); else close(); }).catch(e => { if (!stillOpen()) return; console.warn('[casino] 3d table', e); if (performance.now() - t0 < 30000) setTimeout(attempt, 1200); else close(); }); };
    attempt();
  }
  function close() { if (!S.open) return; S.open = false; parlor.close(); S.worldEye = false; ++session; stopBlackjackTimer(); paintBlackjackTimer(); if (H.on) release(); try { S.t3d?.exit(); } catch {} S.t3d = null; ov.classList.remove('t3d', 'wait3d', 'world-eye'); const lv = S.live; S.live = null; try { lv?.close(); } catch {} clearEffects(); ov.classList.remove('on'); previousFocus?.focus?.({ preventScroll: true }); onClose?.(); }
  function onKey(e) { if (!S.open) return false; if (parlor.active) return parlor.onKey(e); if (sharedStation(lastCasinoStation()) && !ov.classList.contains('on') && S.game !== 'liveroulette') { if (e.type === 'keydown' && e.code === 'Escape') close(); return true; } const k = e.code || e.key;
    if (S.game === 'liveroulette') {
      if (e.type === 'keydown' && k === 'Escape') { close(); return true; }
      // The roulette buttons retain native activation and tab navigation.
      return !e.target?.closest?.('#live-roulette-ui') || !['Tab','Enter','NumpadEnter','Space'].includes(k);
    }
    if (e.type === 'keydown') {
      if (e.target === q('bet-value') && k !== 'Tab' && k !== 'Escape') {
        if (k === 'Enter' || k === 'NumpadEnter') { e.target.blur(); return true; } // Commit amount only, never spin/deal.
        return false; // Let native input/IME/paste work, while the caller still blocks game keys.
      }
      if (e.target?.matches?.('.cas-payguide summary') && (k === 'Enter' || k === 'Space')) {
        e.target.parentElement.open = !e.target.parentElement.open;
        return true;
      }
      if (e.repeat) return true;
      if (k === 'Tab') {
        const items = [...ov.querySelectorAll('button:not(:disabled), input:not(:disabled), summary')].filter(b => b.getClientRects().length);
        const i = items.indexOf(document.activeElement); items[i < 0 ? (e.shiftKey ? items.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus(); e.preventDefault?.(); return true;
      }
      if (k === 'Escape') { close(); return true; }
      if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') { const focused = document.activeElement; const b = ov.contains(focused) && focused.matches('button:not(:disabled)') ? focused : !S.worldEye ? q('felt').querySelector('.cas-btn:not(:disabled):not([hidden])') : null; b?.click(); return true; }
      if (S.game === 'blackjack') { const m = { KeyH: 'hit', KeyS: 'stand', KeyD: 'double' }[k]; if (m) { q('felt').querySelector(`[data-a="${m}"]:not(:disabled)`)?.click(); return true; } }
    }
    return e.target !== q('bet-value'); }   // the casino has the keyboard while it is open (no walking, no E)
  if (ownKeys) { const h = (e) => { if (!S.open) return; const used = onKey(e); e.stopImmediatePropagation(); if (used !== false) e.preventDefault(); }; addEventListener('keydown', h, true); addEventListener('keyup', h, true); }
  return { open, close, show, onKey, get isOpen() { return S.open; }, get game() { return S.game; }, get worldEye() { return S.open && S.worldEye; }, client, el: ov, state: S };
}

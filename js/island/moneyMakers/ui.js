import { formatGoldAmount } from '../../goldFormat.js';
// [v349 money-makers] the pirate-styled panels (parchment modal, tabs, rows) + the HUD bits (crate banner, O2 bar, horde wave pill).
// One modal (#mm-modal) reused by every money-maker; phone-friendly (full-width under 600 px, 44 px tap targets, safe areas).
const CSS = `
#mm-modal{position:fixed;inset:0;z-index:64;display:none;align-items:center;justify-content:center;background:rgba(10,8,4,.55);font-family:'Just Another Hand',cursive}
#mm-modal.on{display:flex}
#mm-card{position:relative;width:min(560px,94vw);max-height:min(86vh,760px);overflow:auto;background:#f1e2bd;background-image:radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.35),transparent 60%),radial-gradient(ellipse at 50% 120%,rgba(90,50,25,.28),transparent 60%);
  border:4px solid #5a3219;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.6),inset 0 0 0 3px #c9a66b;color:#3a1c08;padding:14px 16px 16px;-webkit-overflow-scrolling:touch}
#mm-card h2{margin:0 36px 2px 0;font:400 40px/1 'Just Another Hand',cursive;color:#7b1515;letter-spacing:.5px;text-shadow:0 1px 0 #fff6}
#mm-card .mm-sub{font-size:21px;color:#6b4a24;margin-bottom:8px}
#mm-x{position:absolute;right:10px;top:8px;width:44px;height:44px;border-radius:50%;border:3px solid #5a3219;background:#ffcd77;color:#3a1c08;font:26px/1 'Just Another Hand',cursive;cursor:pointer}
.mm-tabs{display:flex;gap:6px;margin:4px 0 10px;flex-wrap:wrap}
.mm-tabs button{flex:1 1 auto;min-height:44px;font:23px 'Just Another Hand',cursive;border:3px solid #5a3219;border-radius:10px;background:#e8d3a3;color:#3a1c08;cursor:pointer;padding:4px 10px 0}
.mm-tabs button.on{background:#7b1515;color:#ffcd77}
.mm-row{display:flex;align-items:center;gap:10px;padding:8px 10px;margin:6px 0;border:2px solid #b8935a;border-radius:10px;background:rgba(255,250,235,.55);font-size:22px}
.mm-row .ic{font-size:30px;width:38px;text-align:center;flex:none}
.mm-row .tx{flex:1 1 auto;min-width:0;line-height:1.05}
.mm-row .tx small{display:block;font-size:18px;color:#6b4a24}
.mm-row .g{color:#8a5a00;font-size:26px;white-space:nowrap}
.mm-bar{height:10px;border-radius:6px;background:#d8c39a;overflow:hidden;margin-top:3px;border:1px solid #9a7a4a}.mm-bar i{display:block;height:100%;background:linear-gradient(90deg,#3f8a2a,#8acb4a)}
.mm-btn{min-height:44px;min-width:92px;font:23px 'Just Another Hand',cursive;border:3px solid #161616;border-radius:10px;background:#ffcd77;color:#161616;cursor:pointer;padding:4px 12px 0;flex:none}
.mm-btn.red{background:#b3121a;color:#ffe9b0;border-color:#3a0808}.mm-btn.grn{background:#3f8a2a;color:#f6ffe8;border-color:#1a3a10}
.mm-btn:disabled{opacity:.45;cursor:default}
.mm-inline{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.mm-inline input,.mm-inline select{min-height:44px;font:22px 'Just Another Hand',cursive;border:3px solid #5a3219;border-radius:10px;background:#fffaf0;color:#3a1c08;padding:2px 10px;flex:1 1 120px;min-width:0}
.mm-chip{display:inline-block;padding:2px 10px;border-radius:999px;border:2px solid #5a3219;background:#e8d3a3;font-size:19px;margin:2px}
.mm-note{font-size:19px;color:#6b4a24;margin:6px 2px}
.mm-prac{background:#25302a;color:#cdeac0;border-radius:10px;padding:6px 10px;font-size:19px;margin:4px 0 8px}
/* The rum workflow stacks actions below inventory facts on narrow screens. */
.mm-rum-path{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));list-style:none;margin:8px 0;padding:0;gap:4px;font:600 12px/1.3 system-ui,sans-serif;color:#674322}
.mm-rum-path li{background:#e4cb99;border-radius:6px;text-align:center;padding:6px 2px}
.mm-rum-path [aria-current=step]{color:#fef2cd;background:#6c271b}
.mm-rum-feedback{padding:6px 9px;background:#e9d1a4;color:#493318;border-radius:7px;font:600 14px/1.25 system-ui,sans-serif}
.mm-rum-stock{flex-wrap:wrap}.mm-rum-stock .tx{flex-basis:calc(100% - 52px)}
.mm-rum-actions{width:100%;display:flex;flex-wrap:wrap;gap:6px}
.mm-rum-actions .mm-btn{flex:1 1 auto;max-width:100%;white-space:normal}
@media(max-width:480px){.mm-rum .mm-row{flex-wrap:wrap}.mm-rum .mm-row .tx{flex-basis:calc(100% - 50px)}.mm-rum .mm-row>.mm-btn{width:100%}}
.mm-vs{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:24px}.mm-vs .r{color:#b3121a}.mm-vs .b{color:#1d4f9a}
#mm-hud{position:fixed;left:50%;top:calc(var(--safe-t,0px) + 64px);transform:translateX(-50%);z-index:9;display:none;max-width:min(92vw,560px);text-align:center;pointer-events:none;
  font:24px/1.05 'Just Another Hand',cursive;color:#ffcd77;background:rgba(22,22,22,.82);border:2px solid #ffcd77;border-radius:12px;padding:6px 14px 3px;text-shadow:0 1px 2px #000}
#mm-hud.on{display:block}
#mm-hud small{display:block;font-size:19px;color:#f1e2bd}
#mm-o2{position:fixed;left:50%;bottom:calc(var(--safe-b,0px) + 150px);transform:translateX(-50%);z-index:12;display:none;width:min(420px,86vw);font:22px 'Just Another Hand',cursive;color:#fff;text-align:center;text-shadow:0 1px 2px #000}
#mm-o2.on{display:block}
#mm-o2 .bar{height:18px;border-radius:9px;border:2px solid #dff7ff;background:rgba(10,30,50,.6);overflow:hidden;margin:3px 0 6px}#mm-o2 .bar i{display:block;height:100%;background:linear-gradient(90deg,#2a8dff,#7fe0ff);transition:width .08s linear}
#mm-o2 .pry i{background:linear-gradient(90deg,#c98a2a,#ffd27a)}
#mm-o2{padding:9px 15px;border:1px solid #98c2ce;border-radius:14px;background:linear-gradient(165deg,#173749f2,#081c2af5);box-sizing:border-box;pointer-events:none}
#mm-o2 .site{font:600 12px/1.25 system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:#a7d8e1}
#mm-o2 .hint{font:500 13px/1.3 system-ui,sans-serif;margin:4px 0;color:#c6e5eb}
#mm-o2 .timing{position:relative;height:16px;border-radius:10px;border:1px solid #a7c9d2;margin:7px 0;background:#14252e}
#mm-o2 .timing .band{position:absolute;inset:1px auto 1px;border:1px solid #a7ffb9;border-radius:8px;background:#227c55}
#mm-o2 .timing .needle{position:absolute;top:-3px;bottom:-3px;width:4px;border-radius:4px;background:#fff3c6;box-shadow:0 0 8px #ffdb94}
#mm-o2 .timing[hidden]{display:none}
#mm-dive-water{display:none;position:fixed;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,#5cb6c40d 12%,#14445b52 60%,#092b4acc 100%)}
#mm-dive-water.on{display:block}
@media (max-width:600px){#mm-card{width:100vw;max-height:calc(100vh - var(--safe-t,0px) - 10px);border-radius:14px 14px 0 0;align-self:flex-end;padding:12px 12px calc(var(--safe-b,0px) + 14px)}#mm-card h2{font-size:34px}.mm-row{font-size:20px}.mm-row .g{font-size:22px}}
/* The trade and job panels share the other harbor counters' brass/navy finish.
   HUD, dive timing and all runtime interaction logic are unaffected. */
#mm-modal{background:#0b121aba}
#mm-card{box-sizing:border-box;width:min(650px,95vw);max-height:calc(100dvh - 18px - env(safe-area-inset-top) - env(safe-area-inset-bottom));background:linear-gradient(145deg,#293536,#121d24);color:#e9e1d0;border:2px solid #b38749;border-radius:14px;box-shadow:inset 0 0 0 3px #10191d,0 18px 45px #0009;padding:16px}
#mm-card h2{font:700 clamp(25px,5vw,34px)/1.1 Georgia,serif;color:#f6d195;text-shadow:none;margin-right:46px}
#mm-card h3{font:700 16px Georgia,serif;color:#f6d195;margin:8px 0}
#mm-card .mm-sub{font:500 13px/1.45 system-ui,sans-serif;color:#c2d0cd;margin:6px 45px 11px 0}
#mm-x{border-radius:9px;border:1px solid #b38749;background:#10191f;color:#f6d195;font:600 22px system-ui,sans-serif}
#mm-card .mm-tabs{gap:6px;flex-wrap:wrap}
#mm-card .mm-tabs button,#mm-card .mm-btn{font:750 13px/1.25 system-ui,sans-serif;min-height:44px;white-space:normal;color:#172221;background:linear-gradient(#f0ce96,#c89b59);border:1px solid #f6dca8;border-radius:8px;padding:8px 11px}
#mm-card .mm-tabs button{background:#14212a;color:#efdbb7;border-color:#98734c80}
#mm-card .mm-tabs button.on{background:#e4c190;color:#16211c;border-color:#f6d195}
#mm-card .mm-btn.grn{background:#366148;color:#e3f9df;border-color:#69a57d}
#mm-card .mm-btn.red{background:#643a36;color:#ffe2cf;border-color:#b57665}
#mm-card .mm-btn:disabled{opacity:1;color:#9fb0ab;background:#26363b;border-color:#546762;cursor:default}
#mm-card .mm-row{background:linear-gradient(145deg,#293b43,#16232b);border:1px solid #6c7e7b8c;border-radius:10px;font:600 14px/1.3 system-ui,sans-serif;gap:10px;padding:10px;color:#f3e9d3}
#mm-card .mm-row .tx small{font:500 12px/1.4 system-ui,sans-serif;color:#bccfc9}
#mm-card .mm-row .ic{width:54px;height:54px;display:grid;place-items:center;background:radial-gradient(ellipse,#3e565a,#15262d);border-radius:8px;overflow:hidden}
#mm-card .mm-row .ic img,#mm-card .mm-ingredient .ic img{width:100%;height:100%;object-fit:contain}
#mm-card .mm-row .g{font:700 15px/1.2 system-ui,sans-serif;color:#f6d195}
#mm-card .mm-note{font:500 13px/1.45 system-ui,sans-serif;color:#c5d1cc}
#mm-card .mm-inline input,#mm-card .mm-inline select{font:600 14px/1.3 system-ui,sans-serif;background:#132129;border:1px solid #ac925d;color:#f6d195}
#mm-card .mm-chip{font:650 12px/1.3 system-ui,sans-serif;background:#1d343b;border:1px solid #748781;color:#e7d4ae}
#mm-card .mm-prac,#mm-card .mm-rum-feedback{font:600 12px/1.4 system-ui,sans-serif;color:#d7e8d9;background:#263c36;border:1px solid #728d7570;padding:8px 10px}
#mm-card .mm-rum-path{gap:5px}
#mm-card .mm-rum-path li{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:44px;color:#c9d4cf;background:#16282f;border:1px solid #667d7980;font:600 11px/1.25 system-ui,sans-serif;padding:5px}
#mm-card .mm-rum-path li b{font:700 13px/1 system-ui,sans-serif;color:#d8b579}
#mm-card .mm-rum-path li.done{background:#22392f;border-color:#5a8f73;color:#c6edcf}
#mm-card .mm-rum-path li[aria-current=step]{background:#e6c38c;color:#1c2b29;border-color:#f4dca7}
#mm-card .mm-rum-path li[aria-current=step] b{color:#473821}
#mm-card .mm-ingredients{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#mm-card .mm-ingredient{display:flex;align-items:center;gap:8px;padding:9px;background:#182a31;border:1px solid #6c7e7b;border-radius:9px;font:650 13px system-ui,sans-serif}
#mm-card .mm-ingredient .ic{flex:none;width:45px;height:45px;display:grid;place-items:center}
#mm-card .mm-ingredient small,#mm-card .mm-ing-status{display:block;font:600 11px/1.3 system-ui,sans-serif;margin-top:4px;color:#c2d0cd}
#mm-card .mm-ing-status{color:#a1d9ac}
#mm-card .mm-ingredient.missing{border-color:#b17c52}
#mm-card .mm-ingredient.missing .mm-ing-status{color:#f3b98f}
#mm-card .mm-yield{display:block;color:#f6d195;font:650 12px/1.3 system-ui,sans-serif;margin:5px 0 2px}
#mm-card .mm-countdown{display:block;color:#f6d195;font:700 23px/1.3 system-ui,sans-serif;margin-top:5px}
#mm-card .mm-bar{height:12px;border:1px solid #6d877c;background:#10191f;margin:8px 0 3px}
#mm-card .mm-bar i{background:linear-gradient(90deg,#519968,#badd95)}
/* Keep Close above a scrollable job/crafting body. Rum Counter already owns
   its scrolling layout and keeps its own existing treatment. */
#mm-modal:not([data-rum-counter]) #mm-card{display:flex;flex-direction:column;overflow:hidden}
#mm-modal:not([data-rum-counter]) #mm-body{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
#mm-modal:not([data-rum-counter]) #mm-x{z-index:1}
#mm-card button:focus-visible,#mm-card input:focus-visible,#mm-card select:focus-visible{outline:2px solid #f6d195;outline-offset:2px}
@media(max-width:600px){#mm-card{align-self:center;width:95vw;padding:12px;border-radius:13px}#mm-card .mm-row{padding:8px;gap:7px}#mm-card .mm-ingredient{padding:7px;gap:6px}#mm-card .mm-ingredient .ic{width:33px;height:33px}}

`;
export function createMMUi({ onClose } = {}) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const modal = document.createElement('div'); modal.id = 'mm-modal'; modal.innerHTML = '<div id="mm-card" role="dialog" aria-modal="true"><button id="mm-x" aria-label="close">✕</button><div id="mm-body"></div></div>'; document.body.appendChild(modal);
  const hud = document.createElement('div'); hud.id = 'mm-hud'; document.body.appendChild(hud);
  const water = document.createElement('div'); water.id='mm-dive-water'; document.body.appendChild(water);
  const o2 = document.createElement('div'); o2.id = 'mm-o2'; o2.innerHTML = '<div class="site"></div><div class="t">O₂</div><div class="bar"><i></i></div><div class="t2" aria-live="polite"></div><div class="bar pry"><i></i></div><div class="timing" hidden><b class="band"></b><b class="needle"></b></div><div class="hint"></div>'; document.body.appendChild(o2);
  const body = modal.querySelector('#mm-body'), air = o2.querySelector('.bar i'), progress = o2.querySelector('.pry i'),
    oxygen = o2.querySelector('.t'), phase = o2.querySelector('.t2'), site = o2.querySelector('.site'), hint = o2.querySelector('.hint'),
    timing = o2.querySelector('.timing'), band = o2.querySelector('.band'), needle = o2.querySelector('.needle');
  const content = (el,v) => { if (el.textContent !== v) el.textContent = v; };
  const css = (el,k,v) => { if (el.style[k] !== v) el.style[k] = v; };
  const closeButton = modal.querySelector('#mm-x');
  let cur = null, opener = null;
  const close = () => {
    if (!modal.classList.contains('on')) return;
    const c = cur, returnTo = opener;
    modal.classList.remove('on'); cur = null; opener = null;
    try { c?.onClose?.(); onClose?.(); } catch {}
    if (!modal.classList.contains('on') && returnTo?.isConnected && returnTo.getClientRects().length) {
      returnTo.focus({preventScroll:true});
    }
  };
  closeButton.onclick = (e) => { e.stopPropagation(); close(); };
  modal.addEventListener('pointerdown', (e) => { if (e.target === modal) close(); e.stopPropagation(); });
  modal.addEventListener('keydown', (e) => {
    e.stopPropagation();
    // Inner reviews may use Escape to return to the order instead of closing the counter.
    if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(); }
  });
  function open(view) {
    const firstOpen = !modal.classList.contains('on');
    if (firstOpen) opener = document.activeElement;
    cur = view; modal.toggleAttribute('data-rum-counter',view?.rumExport===true);modal.classList.add('on');
    if (firstOpen) closeButton.focus({preventScroll:true});
    draw();
  }
  function draw() { if (!cur) return; body.innerHTML = cur.html(); body.querySelectorAll('[data-a]').forEach(b => { b.onclick = (e) => { e.stopPropagation(); cur?.act?.(b.dataset.a, b, body); }; }); cur.after?.(body); }
  let hudSig = '';
  function setHud(html) { if (html === hudSig) return; hudSig = html; hud.innerHTML = html || ''; hud.classList.toggle('on', !!html); }
  return {
    open, close, draw, setHud, get isOpen() { return modal.classList.contains('on'); }, get view() { return cur; }, modal, body,
    o2: { el: o2, show(on) { o2.classList.toggle('on', !!on); if (!on) water.classList.remove('on'); },
      set(o, p, name, d) {
        if (water.classList.contains('on') !== d.underwater) water.classList.toggle('on',d.underwater);
        css(air,'width', Math.round(o??0)+'%'); css(progress,'width', Math.round(p*100)+'%');
        content(oxygen,d.airLabel||('O₂ '+Math.ceil(o)+'%')); content(phase,name); content(site,d.name); content(hint,d.hint);
        if (timing.hidden === d.timing) timing.hidden = !d.timing;
        if (d.timing) {
          css(band,'left', Math.round((d.center-d.width/2)*1000)/10+'%');
          css(band,'width', Math.round(d.width*1000)/10+'%');
          css(needle,'left', Math.round(d.cursor*1000)/10+'%');
        }
      } },
  };
}
export const esc = (s) => String(s ?? '').replace(/[<>&"'`\\]/g, '').slice(0, 24);
export const gfmt = (n) => `${formatGoldAmount((n | 0))} Booty`;

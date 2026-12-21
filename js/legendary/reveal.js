// Loaded only on a verified legendary dig. The receipt never changes gear,
// takes focus, opens a menu automatically, or listens on the game canvas.
const CSS = `
#chart-relic {
  --gold:#f4ce80; --silk:#fff3d9; --diam:122px;
  position:fixed; z-index:52; top:max(18px,env(safe-area-inset-top)); left:50%;
  transform:translateX(-50%); box-sizing:border-box; width:min(436px,95vw);
  color:var(--silk); background:linear-gradient(120deg,#182631 0%,#13202b 35%,#0b131c 88%);
  display:grid; grid-template-columns:var(--diam) minmax(0,1fr); align-items:center;
  padding:9px 14px 9px 11px; gap:13px; border:1px solid #d5ad62;
  box-shadow:0 0 0 3px #11171e,0 9px 32px #0009,inset 0 0 28px #04080fbd;
  pointer-events:none; text-align:left; touch-action:manipulation;
  font:14px/1.26 Georgia,serif; isolation:isolate; animation:prizeLand .41s ease-out both
}
#chart-relic * {box-sizing:border-box}
#chart-relic::before {content:''; position:absolute; inset:4px; border:1px solid #e1b56e40}
#chart-relic .pr-emblem {position:relative; width:var(--diam); aspect-ratio:1; display:grid; place-items:center}
#chart-relic .pr-halo {position:absolute;inset:-15%;border-radius:50%;background:radial-gradient(circle,var(--jewel),transparent 68%);opacity:.29}
#chart-relic svg {position:absolute;width:100%;height:100%;fill:none;stroke:var(--gold)}
#chart-relic .pr-art {width:112%;height:112%;object-fit:contain;display:block;position:absolute;filter:drop-shadow(1px 4px 3px #000b);animation:prizeDraw .64s ease-out both}
#chart-relic .pr-line {display:flex;gap:8px;align-items:center;font:bold 10px/1.3 Arial,sans-serif;letter-spacing:.17em;color:var(--gold)}
#chart-relic .pr-line::before {content:'';background:var(--jewel);width:6px;height:6px;transform:rotate(45deg);box-shadow:0 0 10px var(--jewel)}
#chart-relic .pr-name {display:block;font:bold 28px/1.08 Georgia,serif;margin:5px 0;text-shadow:0 2px 2px #02080c}
#chart-relic .pr-tale {display:block;color:#d1d9db;font:italic 14px/1.24 Georgia,serif}
#chart-relic button {position:relative; text-align:left; margin:4px 0 -2px; padding:5px 10px 5px 0;
  background:none; border:0; border-radius:0; font:bold 11px/1.3 Arial,sans-serif; letter-spacing:.1em;
  color:var(--gold); pointer-events:auto;cursor:pointer;min-height:31px}
#chart-relic button:hover,#chart-relic button:focus-visible {color:white;text-decoration:underline;text-underline-offset:4px}
#chart-relic .pr-track {position:absolute;bottom:0;left:0;width:100%;height:2px;background:var(--jewel);transform-origin:left;animation:prizeTime 7.8s linear forwards}
@keyframes prizeLand {from{opacity:0;transform:translate(-50%,-9px)}}
@keyframes prizeTime {to{transform:scaleX(0)}}
@keyframes prizeDraw {from{opacity:0;transform:rotate(-14deg) scale(.7)}}
@media(max-width:780px),(max-height:510px) {
  #chart-relic {--diam:88px;width:min(345px,93vw);gap:10px;top:max(9px,env(safe-area-inset-top));padding:9px 12px}
  #chart-relic .pr-name {font-size:22px}
  #chart-relic .pr-line {font-size:9px}
  #chart-relic .pr-tale {display:none}
  #chart-relic button {min-height:42px;margin:0 0 -3px}
}
@media(max-width:520px) and (min-height:511px) {
  #chart-relic {top:max(22vh,calc(118px + env(safe-area-inset-top)))}
}
@media(max-width:355px) {
  #chart-relic {--diam:78px;gap:8px}
  #chart-relic .pr-line {letter-spacing:.07em;gap:5px}
}
@media(prefers-reduced-motion:reduce) {
  #chart-relic,#chart-relic .pr-art,#chart-relic .pr-track {animation:none}
}
`;
let face;
function compass() {
  let ticks = '';
  for (let i=0; i<48; i++) ticks += '<path transform="rotate('+i*7.5+')" d="M0 -46v'+(i%3?2:5)+'"/>';
  return `<svg viewBox="-52 -52 104 104" aria-hidden="true">
    <g opacity=".64" stroke-width=".65"><circle r="49"/><circle r="38"/>${ticks}</g>
    <g fill="var(--gold)" stroke-width=".5" opacity=".4"><path d="M0 -43 6 -6 43 0 6 6 0 43 -6 6 -43 0 -6 -6Z"/>
    <path d="M-24 -24 0 -7 24 -24 7 0 24 24 0 7 -24 24 -7 0Z" opacity=".68"/></g>
  </svg>`;
}
export function showLegendary({relic, inventory, clear, allowed, sfx}) {
  if (!face) face=compass();
  const el=document.createElement('aside'), style=document.createElement('style');
  style.textContent=CSS;
  el.id='chart-relic';
  el.style.setProperty('--jewel',relic.color);
  el.innerHTML=`<div class="pr-emblem" aria-hidden="true"><div class="pr-halo"></div>${face}<img class="pr-art" alt=""></div>
    <div><div role="status"><div class="pr-line"></div><b class="pr-name"></b><span class="pr-tale"></span></div></div>
    <span class="pr-track" aria-hidden="true"></span>`;
  const img=el.querySelector('img');
  img.onerror=()=>img.remove(); img.src=relic.art;
  el.querySelector('.pr-line').textContent=relic.slot==='musket'?'LEGENDARY MUSKET · LV 16':'LEGENDARY SWORD';
  el.querySelector('.pr-name').textContent=relic.name;
  const tale=el.querySelector('.pr-tale');
  tale.textContent=relic.tale;
  if (inventory()?.open) {
    const button=document.createElement('button');
    button.type='button'; button.textContent='VIEW INVENTORY  →';
    for (const event of ['pointerdown','mousedown','touchstart','touchend','pointerup']) {
      button.addEventListener(event,e=>e.stopPropagation(),{passive:true});
    }
    button.addEventListener('click',e=>{
      e.preventDefault(); e.stopPropagation();
      const bag=inventory(), canOpen=el.isConnected && allowed() && !bag?.isOpen;
      clear();
      if (canOpen) bag?.open?.('bag');
    });
    tale.parentElement.after(button);
  }
  el.appendChild(style);
  document.body.appendChild(el);
  try { sfx?.treasureMap?.(); } catch { /* sound is optional */ }
  const timer=setTimeout(clear,7800);
  return ()=>{clearTimeout(timer); el.remove()};
}

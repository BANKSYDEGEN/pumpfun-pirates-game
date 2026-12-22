import { SAIL, SAIL_ALL } from './canoe.js';
// [v145] PUMPFUN PIRATES · THE TREASURE MAP (BANKSY: "make it more of a moment when they get a treasure map, also when they open it
// a treasure map needs to pop up with island map on it with the treasure hunt").
//   - sheet(): ONE hand-drawn parchment chart of the REAL island + harbor, baked once from the on-foot terrain (js/island/foot.js
//     H(), the same heightmap you walk on): ink coastline + offshore ripple lines (marching squares on the heights), hill contours,
//     the lagoon + river, forests from the actual tree spots, peaks, the town roofs, the piers / boardwalk (js/dock/layout.js decks),
//     trails A + B, the rope bridge, labelled landmarks, a compass rose, a scale bar, aged / burnt torn edges and fold creases.
//   - the MAPS screen (open / close): full screen, the sheet fitted to any phone or desktop (portrait + landscape, safe areas),
//     a dotted trail from YOU to a red X on the exact dig spot, your other maps as small marks, chips to pick a map.
//     Tap anywhere (but a chip) / ✕ / Esc closes it.
//   - reveal(): the drop moment: a scroll unrolls with this chart on it, gold light rays, sparkles, fanfare (audio.js
//     sfx.treasureMap). It never takes input from the game (pointer-events: none except the scroll / VIEW MAP).
// Everything is in the FOOT frame (north = -z up, like js/islandMap.js); the spots + you come in harbor coords (toF converts).
import { mapLandmarks, mapDocks } from '../mapLandmarks.js'; // [minimap-themes] the chart's new landmarks (fort, battery, battle areas, shops, D2 ruins, docks)
import { SHOP_ICONS, drawShopIcon } from '../mapIcons.js';
import { GEO_LABELS, ISLAND_STREETS, streetLabelPose } from '../islandGeography.js'; // [map-streets]
const B = { x0: -940, x1: 700, z0: -820, z1: 780 }; // the on-foot grid (same box as js/islandMap.js)
const INK = '#3b2410', INK_S = 'rgba(59,36,16,', RED = '#b5150d';
const LABELS = { skullpeak: 'SKULL PEAK', falls: 'WATERFALL', gallows: 'GALLOWS VALLEY', bridge: "HANGMAN'S BRIDGE", lighthouse: 'LIGHTHOUSE', sandbar_lh: 'SANDBAR LIGHT', southstar_lh: 'SOUTHSTAR LIGHT', crimson_lh: 'CRIMSON LIGHT', cove: "SMUGGLERS' COVE", gate: 'TOWN GATE' };
const FONT = "'Just Another Hand', cursive";
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
// North is -Z; these are straight-line bearings, not terrain/pathfinding.
export function chartBearing(from,to){
  if(!from||!to)return null;
  const dx=to.x-from.x,dz=to.z-from.z,distance=Math.hypot(dx,dz);
  const deg=(Math.atan2(dx,-dz)*180/Math.PI+360)%360;
  return {distance,deg,dir:['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8]};
}
export function chartZoomAt(view,oldScale,newScale,x,z){
  return {x:view.x+x/oldScale-x/newScale,z:view.z+z/oldScale-z/newScale};
}
export function chartFit(width,height,sheet){
  return Math.min(Math.max(1,width-16)/sheet.w,Math.max(1,height-16)/sheet.h)*sheet.k;
}
const CSS = `
#tm-map{position:fixed;inset:0;z-index:61;display:none;background:radial-gradient(ellipse at 50% 40%,#3a2614 0%,#1a0f07 70%,#0c0703 100%);color:#f6e4bd;user-select:none;-webkit-user-select:none;font:500 14px/1.4 system-ui,sans-serif;box-sizing:border-box;padding:calc(var(--safe-t,0px) + 8px) calc(var(--safe-r,0px) + 10px) calc(var(--safe-b,0px) + 8px) calc(var(--safe-l,0px) + 10px);gap:8px}
#tm-map.on{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,320px);grid-template-rows:auto minmax(0,1fr);grid-template-areas:"mast mast" "chart log"}
#tm-map *{box-sizing:border-box}#tm-map [hidden]{display:none!important}
#tm-map .tm-mast{grid-area:mast;display:flex;align-items:center;gap:12px;min-height:42px;padding:0 2px 4px;border-bottom:1px solid #bd8d4a55}
#tm-map .tm-mast h2{font:clamp(24px,4vw,38px)/1 ${FONT};letter-spacing:.04em;margin:0;color:#ffe3a6}
#tm-map .tm-mast small{font:700 10px/1.2 system-ui;letter-spacing:.12em;text-transform:uppercase;color:#c0a275}
#tm-map .tm-x{margin-left:auto;min-width:44px;height:44px;border-radius:10px;font:25px/1 system-ui;background:#261b10}
#tm-map button{border:1px solid #bb8a4c;background:linear-gradient(#53351c,#2b1c10);color:#ffe4b0;border-radius:9px;cursor:pointer;font:700 12px/1.2 system-ui;min-height:42px;padding:8px 11px;touch-action:manipulation}
#tm-map button:hover,#tm-map button.sel,#tm-map button[aria-pressed=true]{background:#8a521f;border-color:#ffd586;color:#fff7df}
#tm-map button:disabled{opacity:.45;cursor:default}
#tm-map button:focus-visible,#tm-map canvas:focus-visible{outline:3px solid #ffeac2;outline-offset:1px}
#tm-map .tm-chart{grid-area:chart;min-width:0;min-height:0;position:relative;overflow:hidden;border-radius:13px;background:#120c07;box-shadow:inset 0 0 28px #0009,0 0 0 1px #674429}
#tm-map canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#tm-map canvas.tm-drag{cursor:grabbing}
#tm-map .tm-tools{position:absolute;left:6px;top:6px;right:6px;display:flex;flex-wrap:wrap;gap:5px;pointer-events:none}
#tm-map .tm-tools button{pointer-events:auto;background:#24170ce8;min-height:40px;padding:8px 10px}
#tm-map .tm-tools button[aria-pressed=true]{background:#805120ec}
#tm-map .tm-tools .tm-zoom{min-width:40px;font-size:19px;padding:5px 9px}
#tm-map .tm-scale{margin-left:auto;align-self:center;background:#21150dd9;border:1px solid #ab7e4b;padding:6px 8px;border-radius:6px;font:700 10px system-ui;pointer-events:none}
#tm-map .tm-key{position:absolute;bottom:7px;left:8px;right:8px;display:flex;gap:12px;flex-wrap:wrap;justify-content:center;align-items:center;pointer-events:none;color:#eedcc0;text-shadow:0 1px 3px #000;font:600 10px system-ui}
#tm-map .tm-key span{padding:4px 6px;border-radius:6px;background:#27180cda}
#tm-map .tm-key b{color:#ffd36b}
#tm-map .tm-log{grid-area:log;display:flex;flex-direction:column;min-width:0;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:13px;border:1px solid #ab7e4b;border-radius:12px;background:linear-gradient(135deg,#3a2516,#21160e);scrollbar-width:thin}
#tm-map .tm-log > *{flex-shrink:0}
#tm-map .tm-rarity{font:700 10px/1.25 system-ui;letter-spacing:.16em;color:#ffd998}
#tm-map .tm-name{font:30px/1 ${FONT};letter-spacing:.025em;color:#fff0cb;margin:5px 0 4px}
#tm-map .tm-source{font-size:11px;color:#b89c70}
#tm-map .tm-clue{font:italic 16px/1.42 Georgia,serif;color:#f3e1be;background:#130b0455;border-left:3px solid #ba8a46;padding:10px 10px;margin:11px 0}
#tm-map .tm-bearing{display:flex;gap:10px;align-items:center;background:#21170f;border:1px solid #845a32;border-radius:9px;padding:8px 10px}
#tm-map .tm-compass{flex:none;position:relative;border-radius:50%;border:1px solid #c7a86e;width:47px;height:47px;background:#110b07;display:grid;place-items:center}
#tm-map .tm-compass i{width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:18px solid #ffcf73;transform-origin:50% 70%;filter:drop-shadow(0 0 2px #ffb35a88)}
#tm-map .tm-compass:before{content:"N";position:absolute;top:1px;font:8px system-ui;color:#b59e77}
#tm-map .tm-dist{font:800 20px/1.1 system-ui;color:#ffe4ac}
#tm-map .tm-direction{font-size:11px;color:#d6bb8a}
#tm-map .tm-stage{font-size:12px;font-weight:700;color:#f0c684;margin-top:10px}
#tm-map .tm-stage[data-step="2"]{color:#b7eac1}
#tm-map .tm-steps{display:flex;gap:4px;margin:6px 0 9px}
#tm-map .tm-steps b{height:4px;border-radius:3px;flex:1;background:#5e3f25}
#tm-map .tm-steps b.done{background:#f4c770}
#tm-map .tm-hint{font:500 12px/1.4 system-ui;color:#dec5a0;letter-spacing:.01em;margin:8px 0}
#tm-map .tm-hint b{color:#ffe2a8}
#tm-map .tm-chips-label{font:700 10px system-ui;letter-spacing:.10em;color:#c9a876;margin:9px 0 5px}
#tm-map .tm-chips{display:flex;flex-direction:column;gap:5px;overflow:auto;min-height:0;max-height:210px;scrollbar-width:thin;padding:2px 0}
#tm-map .tm-chip{flex:0 0 auto;font:700 12px/1.2 system-ui;text-align:left;padding:8px 10px;min-height:44px}
#tm-map .tm-chip small{display:block;font:500 11px/1.25 system-ui;color:#cdb68c;margin-top:4px}
#tm-map .tm-guide{display:flex;width:100%;justify-content:center;align-items:center;gap:6px;margin-top:8px}
#tm-map .tm-guide[aria-pressed=true]{background:#75532f}
#tm-map .tm-empty{color:#d9bb87;font:15px/1.5 system-ui;margin:14px 0}
@media (max-width:760px) and (orientation:portrait){#tm-map.on{grid-template-columns:1fr;grid-template-rows:auto minmax(150px,1fr) minmax(0,auto);grid-template-areas:"mast" "chart" "log"}#tm-map{padding:calc(var(--safe-t,0px) + 5px) calc(var(--safe-r,0px) + 6px) calc(var(--safe-b,0px) + 6px) calc(var(--safe-l,0px) + 6px);gap:5px}#tm-map .tm-mast{min-height:40px}#tm-map .tm-log{max-height:44vh;padding:9px}#tm-map .tm-name{font-size:26px}#tm-map .tm-clue{font-size:14px;margin:6px 0;padding:7px}#tm-map .tm-bearing{padding:5px 8px}#tm-map .tm-compass{width:36px;height:36px}#tm-map .tm-tools{gap:3px}#tm-map .tm-tools button{min-height:42px;padding:6px}#tm-map .tm-tools .tm-zoom{min-width:36px;padding:4px}#tm-map .tm-key{gap:2px;bottom:3px;left:2px;right:2px}#tm-map .tm-key span{font-size:9px}#tm-map .tm-chips{flex-direction:row;max-height:54px;overflow-x:auto}#tm-map .tm-chip{min-width:150px}}
@media(max-height:500px) and (orientation:landscape){#tm-map.on{grid-template-columns:minmax(0,1fr) minmax(190px,33vw);grid-template-rows:auto minmax(0,1fr)}#tm-map .tm-mast h2{font-size:24px}#tm-map .tm-log{padding:7px}#tm-map .tm-clue{font-size:13px;padding:5px;margin:5px 0}#tm-map .tm-name{font-size:23px}#tm-map .tm-tools button{min-height:38px;padding:6px}#tm-map .tm-hint{font-size:11px}#tm-map .tm-stage{margin-top:5px}}
@media(prefers-reduced-motion:reduce){#tm-reveal .tm-rays,#tm-reveal .tm-head,#tm-reveal .tm-scroll,#tm-reveal .tm-sheet,#tm-reveal .tm-roll,#tm-reveal .tm-sub,#tm-reveal .tm-view{animation-duration:.001s!important;animation-iteration-count:1!important}}
#tm-reveal{position:fixed;inset:0;z-index:40;pointer-events:none;display:none;align-items:center;justify-content:center;flex-direction:column}
#tm-reveal.on{display:flex}
#tm-reveal canvas.tm-fx{position:absolute;inset:0;width:100%;height:100%}
#tm-reveal .tm-rays{position:absolute;left:50%;top:46%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:repeating-conic-gradient(from 0deg,rgba(255,214,110,.16) 0deg 7deg,rgba(255,214,110,0) 7deg 20deg);-webkit-mask:radial-gradient(circle,#000 0,rgba(0,0,0,.6) 18%,transparent 46%);mask:radial-gradient(circle,#000 0,rgba(0,0,0,.6) 18%,transparent 46%);animation:tmSpin 14s linear infinite,tmFade .6s ease-out both}
#tm-reveal .tm-head{position:relative;font:clamp(40px,9vw,74px)/1 ${FONT};color:#ffd76a;letter-spacing:.05em;text-shadow:0 3px 0 #5a2d00,0 0 18px rgba(255,190,60,.8),0 4px 12px #000;animation:tmPop .55s cubic-bezier(.2,1.6,.4,1) both;margin-bottom:6px;text-align:center}
#tm-reveal .tm-scroll{position:relative;width:min(84vw,480px);pointer-events:auto;cursor:pointer;animation:tmPop .5s cubic-bezier(.2,1.5,.4,1) .05s both}
#tm-reveal .tm-sheet{position:relative;width:92%;margin:0 auto;aspect-ratio:1.5;background:#e9d4a2;box-shadow:inset 0 0 26px rgba(90,50,15,.55),0 8px 24px rgba(0,0,0,.6);overflow:hidden;animation:tmUnroll .95s cubic-bezier(.25,.9,.3,1) .35s both}
#tm-reveal .tm-sheet canvas{position:absolute;inset:0;width:100%;height:100%}
#tm-reveal .tm-roll{position:absolute;left:0;right:0;height:22px;margin-top:-11px;border-radius:11px;background:linear-gradient(#5a3214,#c98d4f 35%,#8a5527 60%,#3a1f0a);box-shadow:0 3px 8px rgba(0,0,0,.6);z-index:2}
#tm-reveal .tm-roll:before,#tm-reveal .tm-roll:after{content:'';position:absolute;top:-4px;width:18px;height:30px;border-radius:7px;background:linear-gradient(#3a1f0a,#a06a35 45%,#2a1606)}
#tm-reveal .tm-roll:before{left:-8px} #tm-reveal .tm-roll:after{right:-8px}
#tm-reveal .tm-roll.a{animation:tmRollA .95s cubic-bezier(.25,.9,.3,1) .35s both} #tm-reveal .tm-roll.b{animation:tmRollB .95s cubic-bezier(.25,.9,.3,1) .35s both}
#tm-reveal .tm-sub{position:relative;margin-top:10px;text-align:center;font:clamp(24px,5.6vw,34px)/1.02 ${FONT};color:#fff;text-shadow:0 2px 4px #000;animation:tmFade .5s ease-out 1.1s both}
#tm-reveal .tm-sub small{display:block;font-size:.72em;color:#f1dfb5}
#tm-reveal .tm-view{position:relative;margin-top:10px;pointer-events:auto;font:24px ${FONT};letter-spacing:.05em;padding:7px 20px 4px;border-radius:13px;border:3px solid #ffcd77;background:#fa0d0d;color:#fff;cursor:pointer;animation:tmFade .5s ease-out 1.3s both}
#tm-reveal.out{animation:tmOut .45s ease-in both}
@keyframes tmSpin{to{transform:rotate(360deg)}}
@keyframes tmFade{from{opacity:0}to{opacity:1}}
@keyframes tmOut{to{opacity:0;transform:scale(.94)}}
@keyframes tmPop{from{opacity:0;transform:scale(.3) rotate(-7deg)}to{opacity:1;transform:none}}
@keyframes tmUnroll{from{clip-path:inset(50% 0 50% 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes tmRollA{from{top:50%}to{top:0}} @keyframes tmRollB{from{top:50%}to{top:100%}}
@media (max-height:480px){#tm-reveal .tm-scroll{width:min(58vh*1.5,60vw)} #tm-reveal .tm-head{font-size:40px;margin-bottom:2px} #tm-reveal .tm-sub{margin-top:4px;font-size:22px} #tm-reveal .tm-view{margin-top:4px;padding:4px 14px 2px;font-size:20px}}
`;

export function createTreasureMap({ FM, toF, decks = [], spots = null, low = false, sfx = null, layout = null }) { // layout: docks (berths) for the chart
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  // ---------------- the chart (baked once) ----------------
  let SH = null; // { cv, x0, z0, k, w, h }
  let SHI = null; // expanded Island Map only; the HUD radar keeps its original sheet/range
  let SHB = null; // [minimap-fix] the BARE chart (no ink labels / shop badges): the TREASURE MAP radar draws its own icons, the names cluttered the small disc
  function sheet(bare = false) {
    { const C = bare === 'island' ? SHI : bare ? SHB : SH; if (C && C.rev === (FM.TERRAIN?.rev || 0)) return C; } // [minimap-themes] build-mode edits re-ink the chart (next time it's shown)
    const t0 = performance.now(), S = 5, nx = Math.floor((B.x1 - B.x0) / S) + 1, nz = Math.floor((B.z1 - B.z0) / S) + 1, G = new Float32Array(nx * nz);
    let lx0 = 1e9, lx1 = -1e9, lz0 = 1e9, lz1 = -1e9;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = B.x0 + i * S, z = B.z0 + j * S, h = FM.H(x, z); G[j * nx + i] = h;
      if (h > 0.3) { if (x < lx0) lx0 = x; if (x > lx1) lx1 = x; if (z < lz0) lz0 = z; if (z > lz1) lz1 = z; } }
    for (const d of decks) { const [fx, fz] = toF(d.x, d.z); lx0 = Math.min(lx0, fx - 30); lx1 = Math.max(lx1, fx + 30); lz0 = Math.min(lz0, fz - 30); lz1 = Math.max(lz1, fz + 30); }
    const pad = 70; let x0 = Math.max(B.x0, lx0 - pad), x1 = Math.min(B.x1, lx1 + pad), z0 = Math.max(B.z0, lz0 - pad - 40), z1 = Math.min(B.z1, lz1 + pad);
    if (bare === 'island' && SAIL_ALL) {
      const [sx,sz] = toF(SAIL.cx,SAIL.cz), r = SAIL.r + 60;
      x0 = Math.min(x0,sx-r); x1 = Math.max(x1,sx+r); z0 = Math.min(z0,sz-r); z1 = Math.max(z1,sz+r);
    }
    const LONG = low ? 1150 : 1700, k = LONG / Math.max(x1 - x0, z1 - z0), w = Math.round((x1 - x0) * k), h = Math.round((z1 - z0) * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    const P = (x, z) => [(x - x0) * k, (z - z0) * k], u = k / 1.0; // px per metre
    const lw = (px) => px * LONG / 1700; // line widths scale with the sheet
    const wob = (x, z, a) => [(hash2(x * 0.05, z * 0.05) - 0.5) * a, (hash2(z * 0.05 + 7, x * 0.05) - 0.5) * a]; // hand wobble, continuous in world space
    // parchment
    g.fillStyle = '#ead6a4'; g.fillRect(0, 0, w, h);
    { const r = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.hypot(w, h) * 0.55); r.addColorStop(0, 'rgba(255,246,214,0.35)'); r.addColorStop(1, 'rgba(255,246,214,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }
    g.fillStyle = 'rgba(64,118,122,0.16)'; g.fillRect(0, 0, w, h); // sea wash
    // land: one pixel per grid cell, coloured by height, scaled up smooth (the ink coastline covers the soft edge)
    { const lm = document.createElement('canvas'); lm.width = nx; lm.height = nz; const lg = lm.getContext('2d'), im = lg.createImageData(nx, nz), d = im.data;
      for (let q = 0; q < nx * nz; q++) {
        const hh=G[q], o=q*4, j=Math.floor(q/nx);
        const wet=FM.mapFreshWaterAt?.(B.x0+(q-j*nx)*S,B.z0+j*S);
        if(wet){ d[o]=wet===1?106:119; d[o+1]=154; d[o+2]=153; d[o+3]=255; continue; }
        if(hh<=0.3)continue; const f=Math.min(1,hh/110);
        d[o] = 236 - 40 * f; d[o + 1] = 214 - 48 * f; d[o + 2] = 160 - 50 * f; d[o + 3] = 255; }
      lg.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(lm, (B.x0 - x0) * k - S * k / 2, (B.z0 - z0) * k - S * k / 2, nx * S * k, nz * S * k); }
    // marching squares -> segments (world), drawn with a hand wobble
    function contour(L, width, color, dash, wobA = 2.2) {
      g.beginPath();
      const pt = (fi, fj) => { const x = B.x0 + fi * S, z = B.z0 + fj * S, [ax, az] = wob(x, z, wobA); return P(x + ax, z + az); };
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = G[j * nx + i], b = G[j * nx + i + 1], c = G[(j + 1) * nx + i + 1], d = G[(j + 1) * nx + i];
        const code = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0); if (code === 0 || code === 15) continue;
        const T = () => pt(i + (L - a) / (b - a), j), R = () => pt(i + 1, j + (L - b) / (c - b)), Bo = () => pt(i + (L - d) / (c - d), j + 1), Le = () => pt(i, j + (L - a) / (d - a));
        const seg = (p, q) => { const A = p(), Bq = q(); g.moveTo(A[0], A[1]); g.lineTo(Bq[0], Bq[1]); };
        switch (code) { case 1: case 14: seg(Le, Bo); break; case 2: case 13: seg(Bo, R); break; case 3: case 12: seg(Le, R); break; case 4: case 11: seg(T, R); break;
          case 6: case 9: seg(T, Bo); break; case 7: case 8: seg(Le, T); break; case 5: seg(Le, T); seg(Bo, R); break; case 10: seg(T, R); seg(Le, Bo); break; }
      }
      g.setLineDash(dash || []); g.lineWidth = width; g.strokeStyle = color; g.lineCap = 'round'; g.stroke(); g.setLineDash([]);
    }
    // offshore ripple lines (classic chart hachure), faint hill contours
    [[-1.6, 1.5, 0.55], [-4.5, 1.2, 0.4], [-9, 1.0, 0.28], [-15, 0.9, 0.18]].forEach(([L, wd, a], n) => contour(L, lw(wd), `rgba(40,70,74,${a})`, n > 1 ? [lw(9), lw(6)] : null, 3));
    for (const L of [14, 32, 55, 82, 115]) contour(L, lw(0.9), INK_S + '0.28)', null, 1.6);
    // lagoon + river
    const MP = FM.MAP_PATHS ? FM.MAP_PATHS() : null;
    const poly = (pts, width, color, dash) => { if (!pts || pts.length < 2) return; g.setLineDash(dash || []); g.lineWidth = width; g.strokeStyle = color; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
      pts.forEach((p, i) => { const [a, b] = P(p[0], p[1]); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.setLineDash([]); };
    if (!FM.mapFreshWaterAt && MP?.river) { poly(MP.river, lw(5), 'rgba(70,128,138,0.6)'); poly(MP.river, lw(1.2), INK_S + '0.7)'); }
    // coastline: a heavy ink line + a thin second pass (hand inked)
    contour(0.3, lw(3.2), INK, null, 2.4); contour(0.3, lw(1), INK_S + '0.5)', null, 5);
    // forests (the real tree spots, one glyph per 15 m cell) + palms
    const sp = spots; const cell = new Set(), glyphs = [];
    for (const [list, kind, C] of [[sp?.trees, 0, 15], [sp?.palms, 1, 20]]) for (const t of list || []) { const key = kind + ':' + Math.floor(t[0] / C) + ':' + Math.floor(t[2] / C); if (cell.has(key)) continue; cell.add(key); glyphs.push([t[0], t[2], kind]); }
    glyphs.sort((a, b) => a[1] - b[1]);
    const tr = Math.max(2.2, 4.2 * k);
    for (const [x, z, kind] of glyphs) { const [a, b] = P(x, z);
      if (kind === 0) { g.fillStyle = 'rgba(92,110,52,0.75)'; g.strokeStyle = INK_S + '0.8)'; g.lineWidth = lw(0.9); g.beginPath(); g.arc(a, b - tr * 0.4, tr, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(a, b + tr * 0.55); g.lineTo(a, b + tr * 1.15); g.stroke(); }
      else { g.strokeStyle = INK_S + '0.75)'; g.lineWidth = lw(1); g.beginPath(); g.moveTo(a, b + tr); g.quadraticCurveTo(a + tr * 0.2, b, a, b - tr * 0.6); for (const s of [-1, 1]) { g.moveTo(a, b - tr * 0.6); g.quadraticCurveTo(a + s * tr * 0.6, b - tr * 1.1, a + s * tr, b - tr * 0.3); } g.stroke(); } }
    // peaks: local highs above 45 m on a 30 m grid, drawn as inked mountains
    { const pk = []; for (let z = z0; z < z1; z += 30) for (let x = x0; x < x1; x += 30) { const hh = FM.H(x, z); if (hh < 45) continue; let top = true;
        for (const [dx, dz] of [[30, 0], [-30, 0], [0, 30], [0, -30], [21, 21], [-21, -21], [21, -21], [-21, 21]]) if (FM.H(x + dx, z + dz) > hh) { top = false; break; } if (top || hh > 80) pk.push([x, z, hh]); }
      pk.sort((a, b) => a[1] - b[1]);
      for (const [x, z, hh] of pk) { const [a, b] = P(x, z), s = Math.max(7, (10 + hh * 0.12) * k * 1.4);
        g.fillStyle = 'rgba(214,186,128,0.95)'; g.strokeStyle = INK; g.lineWidth = lw(1.4); g.beginPath(); g.moveTo(a - s, b + s * 0.45); g.lineTo(a - s * 0.1, b - s * 0.75); g.lineTo(a + s, b + s * 0.45); g.fill(); g.stroke();
        g.lineWidth = lw(0.8); g.beginPath(); for (let i = 1; i <= 3; i++) { const f = i / 4; g.moveTo(a - s * 0.1 + f * s * 0.55, b - s * 0.75 + f * s * 1.2); g.lineTo(a - s * 0.1 + f * s * 0.55 - s * 0.18, b - s * 0.75 + f * s * 1.2); } g.stroke(); } }
    // town: roofs, street, piers + boardwalk
    if (MP?.street) { poly(MP.street, lw(5), INK_S + '0.55)'); poly(MP.street, lw(3), 'rgba(236,220,180,0.9)'); }
    for (const o of !bare && FM.MAP_BOXES ? FM.MAP_BOXES() : []) { if (o.hx * o.hz < 3) continue; const [a, b] = P(o.x, o.z); g.save(); g.translate(a, b); g.rotate(-Math.atan2(o.s, o.c));
      g.fillStyle = 'rgba(150,72,40,0.85)'; g.strokeStyle = INK; g.lineWidth = lw(0.8); const W2 = Math.max(1.2, o.hx * k), H2 = Math.max(1.2, o.hz * k); g.fillRect(-W2, -H2, 2 * W2, 2 * H2); g.strokeRect(-W2, -H2, 2 * W2, 2 * H2); g.restore(); }
    for (const dk of decks) { const [fx, fz] = toF(dk.x, dk.z), [a, b] = P(fx, fz); g.save(); g.translate(a, b); g.rotate(-(dk.yaw || 0));
      g.fillStyle = '#b07a46'; g.strokeStyle = INK; g.lineWidth = lw(1.1); g.fillRect(-dk.hw * k, -dk.hl * k, 2 * dk.hw * k, 2 * dk.hl * k); g.strokeRect(-dk.hw * k, -dk.hl * k, 2 * dk.hw * k, 2 * dk.hl * k); g.restore(); }
    // trails + bridge
    // [minimap-themes] the red / yellow loop is a paved road now (cobbles + kerbs): inked double line, the trail colour between
    if (MP) { for (const [pts, col] of [...(MP.ASegments || [MP.A]).map(p=>[p,'rgba(160,32,18,0.85)']), [MP.B, 'rgba(176,120,18,0.9)']]) { poly(pts, lw(5.2), INK_S + '0.8)'); poly(pts, lw(3.4), 'rgba(226,206,160,0.95)'); poly(pts, lw(1.4), col, [lw(7), lw(4)]); }
      for (const r of MP.ramps || []) poly(r, lw(3), INK_S + '0.6)');
      for (const a of MP.areas || []) { poly(a.pts, lw(a.pave ? 4.4 : 2.6), INK_S + (a.pave ? '0.8)' : '0.6)')); if (a.pave) poly(a.pts, lw(2.6), 'rgba(226,206,160,0.95)'); else poly(a.pts, lw(1.2), 'rgba(236,220,180,0.9)', [lw(4), lw(3)]); } }
    const BR = FM.BRIDGE; if (BR && BR.L) { poly([[BR.ax, BR.az], [BR.bx, BR.bz]], lw(4), INK); poly([[BR.ax, BR.az], [BR.bx, BR.bz]], lw(1.6), '#c48a50'); }
    // labels
    const label = (txt, x, z, size, color = INK, align = 'center', rot = 0) => { if (bare) return; const [a, b] = P(x, z); g.save(); g.translate(a, b); g.rotate(rot); g.font = `${Math.round(lw(size))}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
      g.lineWidth = lw(size) * 0.16; g.strokeStyle = 'rgba(240,224,182,0.85)'; g.strokeText(txt, 0, 0); g.fillStyle = color; g.fillText(txt, 0, 0); g.restore(); };
    // [map-streets] clean cartographic labels only (no landmark icons). Shop/dock badges stay compact.
    if (!bare) {
      for (const p of FM.FOOT_POIS || []) {
        if (!/lighthouse|_lh$/.test(p.id)) continue; // lights keep a tiny tower mark; peaks/bridges/coves = typography only
        const t = LABELS[p.id]; if (!t) continue; const [a, b] = P(p.x, p.z);
        g.fillStyle = '#f3e3b5'; g.strokeStyle = INK; g.lineWidth = lw(1.3); g.beginPath(); g.moveTo(a - lw(4), b + lw(6)); g.lineTo(a - lw(2.4), b - lw(7)); g.lineTo(a + lw(2.4), b - lw(7)); g.lineTo(a + lw(4), b + lw(6)); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,190,60,.9)'; g.beginPath(); g.arc(a, b - lw(9), lw(2.6), 0, 7); g.fill(); label(t, p.x + 14 / k * lw(1), p.z, 34, INK, 'left');
      }
      for (const gl of GEO_LABELS) label(gl.name, gl.x, gl.z, Math.round((gl.size || 12) * 2.6), gl.id === 'harbor_quay' || gl.id === 'merchant_plaza' ? '#5a1a0c' : INK);
      for (const st of ISLAND_STREETS.filter(q => q.primary && (q.id === 'crimson_trail' || q.id === 'doubloon_trail' || q.id === 'market_row' || q.id === 'boardwalk' || q.id === 'lantern_lane' || q.id === 'gunpowder_row'))) {
        const pose = streetLabelPose(st); label(st.name, pose.x, pose.z, 28, st.color || INK, 'center', pose.ang - Math.PI / 2);
      }
      { const L = [...mapLandmarks(FM).filter(l => !l.geo), ...(layout ? mapDocks(layout) : [])];
        const sq = (FM.INTERACT || []).find(q => q.id === 'squadhall'); if (sq) L.push({ id: 'squadhall', icon: 'squadhall', label: 'SQUAD HALL', x: sq.x, z: sq.z });
        for (const l of L) { const ic = SHOP_ICONS[l.icon]; if (!ic) continue; const [a, b] = P(l.x, l.z), r = lw(13);
          drawShopIcon(g, ic, a, b, r, 'paper'); } }
      { const near = decks.filter(d=>!d.remote).map(d => toF(d.x, d.z)); if (near.length) { const cx = near.reduce((s, p) => s + p[0], 0) / near.length, cz = near.reduce((s, p) => s + p[1], 0) / near.length;
          label('HARBOR QUAY', cx - 40, cz + 120, 40, 'rgba(30,62,66,.9)', 'center', -Math.PI / 2); } }
    }
    // compass rose (top-left corner of the sea) + title cartouche + scale bar
    { const R = Math.min(w, h) * 0.08, cx = R * 1.7, cy = h - R * 2.0; g.save(); g.translate(cx, cy);
      g.strokeStyle = INK; g.lineWidth = lw(1); g.beginPath(); g.arc(0, 0, R * 1.08, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, R * 0.98, 0, 7); g.stroke();
      for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(i * Math.PI / 8) * R * 1.08, -Math.cos(i * Math.PI / 8) * R * 1.08); g.strokeStyle = INK_S + '0.35)'; g.stroke(); }
      const star = (n, r0, r1, rot, fa, fb) => { for (let i = 0; i < n; i++) { const a = rot + i * Math.PI * 2 / n, a1 = a - Math.PI / n, a2 = a + Math.PI / n;
        for (const [side, col] of [[a1, fa], [a2, fb]]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * r0, -Math.cos(a) * r0); g.lineTo(Math.sin(side) * r1, -Math.cos(side) * r1); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = lw(0.8); g.stroke(); } } };
      star(4, R * 0.62, R * 0.16, Math.PI / 4, '#d9bf86', INK); star(4, R * 0.95, R * 0.2, 0, '#f0dfb0', '#8e2a14');
      g.fillStyle = '#8e2a14'; g.beginPath(); g.arc(0, 0, R * 0.07, 0, 7); g.fill();
      g.font = `${Math.round(R * 0.55)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8e2a14'; g.fillText('N', 0, -R * 1.34);
      g.fillStyle = INK; g.font = `${Math.round(R * 0.36)}px ${FONT}`; g.fillText('S', 0, R * 1.3); g.fillText('E', R * 1.3, 0); g.fillText('W', -R * 1.3, 0); g.restore(); }
    if (!bare) { const tw = Math.min(w * 0.7, lw(760)), th = lw(112), tx = w / 2, ty = lw(54) + th / 2; g.save(); g.translate(tx, ty);
      g.fillStyle = 'rgba(236,216,168,0.96)'; g.strokeStyle = INK; g.lineWidth = lw(2); g.beginPath(); g.moveTo(-tw / 2, -th / 2); g.lineTo(tw / 2, -th / 2); g.lineTo(tw / 2 + th * 0.35, 0); g.lineTo(tw / 2, th / 2); g.lineTo(-tw / 2, th / 2); g.lineTo(-tw / 2 - th * 0.35, 0); g.closePath(); g.fill(); g.stroke();
      g.lineWidth = lw(0.8); g.strokeRect(-tw / 2 + lw(6), -th / 2 + lw(6), tw - lw(12), th - lw(12));
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8e2a14'; g.font = `${Math.round(th * 0.62)}px ${FONT}`; g.fillText('PUMPFUN PIRATES', 0, -th * 0.08);
      g.fillStyle = INK; g.font = `${Math.round(th * 0.3)}px ${FONT}`; g.fillText('~ chart of the isle & harbor · X marks the spot ~', 0, th * 0.32); g.restore(); }
    { const L = 100 * k, bx = w - L - lw(60), by = h - lw(56); g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = lw(1.2);
      for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f0dfb0' : INK; g.fillRect(bx + i * L / 4, by, L / 4, lw(6)); } g.strokeRect(bx, by, L, lw(6));
      g.fillStyle = INK; g.font = `${Math.round(lw(30))}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText('100 m', bx + L / 2, by - lw(3)); }
    // age: speckle, stains, folds, burnt torn edge
    { const n = Math.round(w * h / 900); for (let i = 0; i < n; i++) { const x = hash2(i, 1.3) * w, y = hash2(i, 7.9) * h; g.fillStyle = `rgba(90,58,24,${0.05 + hash2(i, 3.1) * 0.12})`; g.fillRect(x, y, 1 + hash2(i, 5) * 1.6, 1 + hash2(i, 6) * 1.6); }
      for (let i = 0; i < 7; i++) { const x = hash2(i, 11) * w, y = hash2(i, 13) * h, r = (0.06 + hash2(i, 17) * 0.12) * Math.max(w, h), gr = g.createRadialGradient(x, y, r * 0.2, x, y, r);
        gr.addColorStop(0, 'rgba(140,92,36,0.10)'); gr.addColorStop(0.8, 'rgba(140,92,36,0.05)'); gr.addColorStop(1, 'rgba(140,92,36,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      for (const f of [1 / 3, 2 / 3]) { g.fillStyle = 'rgba(90,55,20,0.10)'; g.fillRect(w * f - 1, 0, 2, h); g.fillStyle = 'rgba(255,250,230,0.18)'; g.fillRect(w * f + 1, 0, 2, h); }
      g.fillStyle = 'rgba(90,55,20,0.10)'; g.fillRect(0, h / 2 - 1, w, 2); g.fillStyle = 'rgba(255,250,230,0.18)'; g.fillRect(0, h / 2 + 1, w, 2);
      const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.hypot(w, h) * 0.56); vg.addColorStop(0, 'rgba(110,66,22,0)'); vg.addColorStop(1, 'rgba(110,66,22,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
      // torn edge: keep the inside of a jagged outline, then burn it
      const edge = []; const step = lw(14), m = lw(10), jag = (i, s) => m + (hash2(i, s) * 0.8 + hash2(i * 0.37, s + 2) * 0.6) * lw(9);
      for (let x = 0; x <= w; x += step) edge.push([x, jag(x, 1)]); for (let y = 0; y <= h; y += step) edge.push([w - jag(y, 2), y]);
      for (let x = w; x >= 0; x -= step) edge.push([x, h - jag(x, 3)]); for (let y = h; y >= 0; y -= step) edge.push([jag(y, 4), y]);
      const path = () => { g.beginPath(); edge.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); };
      g.save(); g.globalCompositeOperation = 'destination-in'; path(); g.fillStyle = '#000'; g.fill(); g.restore();
      g.save(); path(); g.clip(); g.shadowColor = 'rgba(70,32,6,0.9)'; g.shadowBlur = lw(18); g.lineWidth = lw(7); g.strokeStyle = 'rgba(70,32,6,0.85)'; path(); g.stroke(); g.restore();
      g.lineWidth = lw(1.4); g.strokeStyle = 'rgba(50,22,4,0.9)'; path(); g.stroke(); }
    const out = { cv, x0, z0, k, w, h, ms: Math.round(performance.now() - t0), rev: FM.TERRAIN?.rev || 0 }; if (bare === 'island') SHI = out; else if (bare) SHB = out; else SH = out;
    return out;
  }

  // ---------------- dynamic layer: dotted trail, red X, you ----------------
  // T(fx, fz) -> screen px; kk = screen px per metre; dpr for line widths
  function bez(p0, p1, p2, p3, t) { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; }
  function drawX(c, a, b, s, dpr, main = true, pulse = 0) {
    c.save(); c.lineCap = 'round';
    if (main) { c.strokeStyle = 'rgba(181,21,13,0.5)'; c.lineWidth = 2 * dpr; c.setLineDash([5 * dpr, 4 * dpr]); c.beginPath(); c.arc(a, b, s * (1.7 + pulse * 0.5), 0, 7); c.stroke(); c.setLineDash([]); }
    for (const [o, w, col] of [[0, (main ? 7.5 : 4) * dpr, 'rgba(60,10,4,0.55)'], [0, (main ? 5.5 : 3) * dpr, main ? RED : 'rgba(150,40,20,0.75)'], [1.2 * dpr, 1.4 * dpr, 'rgba(255,160,140,0.5)']]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a - s + o, b - s * 0.92); c.quadraticCurveTo(a + o * 0.5, b + s * 0.05, a + s * 1.02, b + s); c.moveTo(a + s * 0.95 - o, b - s); c.quadraticCurveTo(a - o * 0.5, b - s * 0.04, a - s, b + s * 0.95); c.stroke(); }
    c.restore();
  }
  function drawLayer(c, T, kk, dpr, o) { // o: { me: {x, z, yaw} foot frame | null, target: {x, z, id} foot | null, others: [{x, z}], t }
    const now = (o.t ?? performance.now()) / 1000;
    for (const p of o.others || []) { const [a, b] = T(p.x, p.z); drawX(c, a, b, 7 * dpr, dpr, false); }
    if (o.target && o.me) {
      const A=T(o.me.x,o.me.z),Z=T(o.target.x,o.target.z),dx=Z[0]-A[0],dy=Z[1]-A[1],L=Math.hypot(dx,dy);
      if (L>24*dpr) {
        c.save();c.strokeStyle='rgba(249,228,176,.86)';c.lineWidth=4*dpr;c.setLineDash([6*dpr,7*dpr]);c.beginPath();c.moveTo(...A);c.lineTo(...Z);c.stroke();
        c.strokeStyle='rgba(145,38,20,.84)';c.lineWidth=2*dpr;c.lineDashOffset=-now*12*dpr;c.stroke();c.restore();
      }
    }
    if(o.landmark&&o.target){
      const A=T(o.landmark.x,o.landmark.z),Z=T(o.target.x,o.target.z);
      c.save();c.strokeStyle='rgba(67,98,80,.8)';c.lineWidth=1.5*dpr;c.setLineDash([3*dpr,4*dpr]);c.beginPath();c.moveTo(...A);c.lineTo(...Z);c.stroke();c.setLineDash([]);
      c.strokeStyle=INK;c.fillStyle='#d4ad65';c.beginPath();c.arc(...A,5*dpr,0,7);c.fill();c.stroke();c.restore();
    }
    if (o.target) { const [a, b] = T(o.target.x, o.target.z), pulse = (Math.sin(now * 3.2) + 1) / 2; drawX(c, a, b, 13 * dpr, dpr, true, pulse);
      if (o.label) { c.font = `${Math.round(22 * dpr)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.lineWidth = 4 * dpr; c.strokeStyle = 'rgba(240,224,182,0.95)'; c.strokeText(o.label, a, b + 20 * dpr); c.fillStyle = RED; c.fillText(o.label, a, b + 20 * dpr); } }
    if (o.me) { const [a, b] = T(o.me.x, o.me.z), s = (o.me.foot ? 11 : 13) * dpr; c.save(); c.translate(a, b);
      c.fillStyle = 'rgba(255,235,170,0.35)'; c.beginPath(); c.arc(0, 0, s * (1.6 + 0.25 * Math.sin(now * 4)), 0, 7); c.fill();
      c.rotate(Math.PI - (o.me.yaw || 0)); c.fillStyle = '#fff8e6'; c.strokeStyle = INK; c.lineWidth = 2 * dpr; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.72, s * 0.78); c.lineTo(0, s * 0.36); c.lineTo(-s * 0.72, s * 0.78); c.closePath(); c.fill(); c.stroke(); c.restore();
      c.font = `${Math.round(21 * dpr)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.lineWidth = 4 * dpr; c.strokeStyle = 'rgba(240,224,182,0.95)'; c.strokeText('YOU', a, b - s - 4 * dpr); c.fillStyle = INK; c.fillText('YOU', a, b - s - 4 * dpr); }
  }

  // ---------------- chart + live captain's log ----------------
  let el=null,cv=null,chips=null,hint=null,chart=null,isOpen=false,raf=0,getState=null,onPick=null,onClose=null,onGuide=null;
  let view={x:0,z:0}, zoom=1, mode='overview', shownId=null, lastFrame=0, lastInfo=0, oldFocus=null;
  const pointers=new Map();
  const state=()=>getState?.()||{};
  function build(){
    el=document.createElement('section');el.id='tm-map';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label',"Captain's treasure chart");
    el.innerHTML='<header class="tm-mast"><div><small>Captain’s journal · treasure expedition</small><h2>Treasure chart</h2></div><button class="tm-x" type="button" aria-label="Close chart">×</button></header><div class="tm-chart"><canvas tabindex="0" aria-label="Chart: drag to pan, plus and minus to zoom; press Home to reset"></canvas><div class="tm-tools"><button data-tool="overview" type="button">Whole isle</button><button data-tool="target" type="button">X detail</button><button data-tool="me" type="button">My position</button><button data-tool="out" class="tm-zoom" type="button" aria-label="Zoom out">−</button><button data-tool="in" class="tm-zoom" type="button" aria-label="Zoom in">+</button><span class="tm-scale"></span></div><div class="tm-key"><span><b>✕</b> Dig site</span><span><b>▲</b> You</span><span>— — Bearing · not a path</span></div></div><aside class="tm-log"><div class="tm-rarity"></div><div class="tm-name"></div><div class="tm-source"></div><blockquote class="tm-clue"></blockquote><div class="tm-bearing"><div class="tm-compass" aria-hidden="true"><i></i></div><div><div class="tm-dist"></div><div class="tm-direction"></div></div></div><div class="tm-stage"></div><div class="tm-steps"><b></b><b></b><b></b></div><button class="tm-guide" type="button" aria-pressed="false">✦ Enable compass guide</button><div class="tm-hint"></div><div class="tm-chips-label">MAP SATCHEL</div><div class="tm-chips"></div></aside>';
    document.body.appendChild(el);chart=el.querySelector('.tm-chart');cv=chart.querySelector('canvas');chips=el.querySelector('.tm-chips');hint=el.querySelector('.tm-hint');
    const stop=e=>e.stopPropagation();
    for(const ev of ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','mousedown','mouseup','wheel','contextmenu'])el.addEventListener(ev,stop,{passive:true});
    el.querySelector('.tm-x').addEventListener('click',close);
    el.querySelector('.tm-guide').addEventListener('click',()=>onGuide?.());
    el.querySelector('.tm-tools').addEventListener('click',e=>{const t=e.target.closest('[data-tool]')?.dataset.tool;if(!t)return;if(t==='in'||t==='out')zoomAt(zoom*(t==='in'?1.4:1/1.4));else focusView(t);});
    chips.addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)onPick?.(b.dataset.id);});
    cv.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();cv.focus({preventScroll:true});pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{cv.setPointerCapture(e.pointerId)}catch{}cv.classList.add('tm-drag');});
    cv.addEventListener('pointermove',e=>{
      const old=pointers.get(e.pointerId);if(!old)return;
      const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const k=scale();
      if(other){
        const before=Math.hypot(old.x-other.x,old.y-other.y),after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
        if(before>8&&after>8){const r=cv.getBoundingClientRect(),mx=(old.x+other.x)/2-r.left-r.width/2,my=(old.y+other.y)/2-r.top-r.height/2;
          zoomAt(zoom*after/before,mx,my);view.x-=(e.clientX-old.x)*.5/scale();view.z-=(e.clientY-old.y)*.5/scale();}
      }else{view.x-=(e.clientX-old.x)/k;view.z-=(e.clientY-old.y)/k;}
      mode='custom';clampView();
    });
    const release=e=>{pointers.delete(e.pointerId);if(!pointers.size)cv.classList.remove('tm-drag');};for(const ev of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(ev,release);
    cv.addEventListener('wheel',e=>{e.preventDefault();const r=cv.getBoundingClientRect();zoomAt(zoom*Math.exp(-e.deltaY*.0015),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);},{passive:false});
    addEventListener('keydown',e=>{
      if(!isOpen)return;
      // Native buttons serve keyboard and the game's existing controller focus ring.
      if(e.code==='Escape'||e.code==='KeyM'){e.stopImmediatePropagation();e.preventDefault();close();return;}
      if(e.key==='Tab'){
        const buttons=[...el.querySelectorAll('button,canvas')].filter(q=>!q.disabled&&q.offsetParent);
        if(!buttons.length)return;const i=buttons.indexOf(document.activeElement);if(e.shiftKey&&i<=0||!e.shiftKey&&i===buttons.length-1){e.preventDefault();(e.shiftKey?buttons.at(-1):buttons[0]).focus();}return;
      }
      const k=scale(),move=48/k;
      if(e.key==='+'||e.key==='=')zoomAt(zoom*1.4);else if(e.key==='-')zoomAt(zoom/1.4);else if(e.key==='Home')focusView('overview');
      else if(e.target===cv&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){view.x+=move*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));view.z+=move*((e.key==='ArrowDown')-(e.key==='ArrowUp'));mode='custom';clampView();}
      else return;e.stopImmediatePropagation();e.preventDefault();
    },true);
  }
  function scale(s=sheet()){return Math.max(.0001,chartFit(chart.clientWidth,chart.clientHeight,s)*zoom);}
  function clampView(){
    const s=sheet(),p=state().me,pad=40,minX=Math.min(s.x0,p?.x??s.x0)-pad,maxX=Math.max(s.x0+s.w/s.k,p?.x??s.x0)+pad,minZ=Math.min(s.z0,p?.z??s.z0)-pad,maxZ=Math.max(s.z0+s.h/s.k,p?.z??s.z0)+pad;
    view.x=Math.max(minX,Math.min(maxX,view.x));view.z=Math.max(minZ,Math.min(maxZ,view.z));
  }
  function zoomAt(f,x=0,z=0){
    const next=Math.max(1,Math.min(7,f)),old=scale();view=chartZoomAt(view,old,old*next/zoom,x,z);zoom=next;mode='custom';clampView();
  }
  function focusView(m){
    const s=sheet(),o=state(),mid={x:s.x0+s.w/s.k/2,z:s.z0+s.h/s.k/2};
    mode=m;
    if(m==='target'&&o.target){view={x:o.target.x,z:o.target.z};zoom=Math.max(2.2,Math.min(6,Math.min(chart.clientWidth,chart.clientHeight)/(220*chartFit(chart.clientWidth,chart.clientHeight,s))));}
    else if(m==='me'&&o.me){view={x:o.me.x,z:o.me.z};zoom=3;clampView();}
    else{view=mid;zoom=1;mode='overview';}
  }
  const txt=(sel,v)=>{const n=el.querySelector(sel);if(n.textContent!==String(v??''))n.textContent=v??'';};
  function syncInfo(o){
    const d=o.details,live=o.nav;
    for(const sel of ['.tm-rarity','.tm-name','.tm-source','.tm-clue','.tm-bearing','.tm-stage','.tm-steps','.tm-guide'])el.querySelector(sel).hidden=!d;
    if(d){
      txt('.tm-rarity',d.tier+' · '+d.code);el.querySelector('.tm-rarity').style.color=d.color;
      txt('.tm-name',d.title);txt('.tm-source',d.source);txt('.tm-clue','“'+d.clue+'”');
      txt('.tm-dist',live?Math.round(live.distance)+' m':'Position unavailable');txt('.tm-direction',live?live.dir+' · '+String(Math.round(live.deg)%360).padStart(3,'0')+'° TRUE':'Use the chart to plan your hunt');
      el.querySelector('.tm-compass i').style.transform='rotate('+(live?.deg||0)+'deg)';
      txt('.tm-stage',o.stage?.text||'Unroll the chart');el.querySelector('.tm-stage').dataset.step=o.stage?.step??0;
      [...el.querySelectorAll('.tm-steps b')].forEach((q,i)=>q.classList.toggle('done',i<=(o.stage?.step??0)));
      const guide=el.querySelector('.tm-guide');guide.setAttribute('aria-pressed',String(!!o.guided));guide.textContent=o.guided?'✓ Compass guide on':'✦ Enable compass guide';
    }
    for(const q of el.querySelectorAll('[data-tool]')){if(['overview','target','me'].includes(q.dataset.tool))q.setAttribute('aria-pressed',String(mode===q.dataset.tool));q.disabled=q.dataset.tool==='target'&&!o.target||q.dataset.tool==='me'&&!o.me||q.dataset.tool==='in'&&zoom>=7||q.dataset.tool==='out'&&zoom<=1;}
    txt('.tm-scale',zoom.toFixed(1)+'×');
  }
  function frame(now=performance.now()){
    if(!isOpen)return;raf=requestAnimationFrame(frame);
    if(now-lastFrame<(low?40:24))return;lastFrame=now;
    const dpr=Math.min(low?1.5:2,devicePixelRatio||1),W=Math.max(1,Math.floor(cv.clientWidth*dpr)),H=Math.max(1,Math.floor(cv.clientHeight*dpr));
    if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
    const c=cv.getContext('2d'),s=sheet(),S=state();
    if(S.target?.id!==shownId){shownId=S.target?.id;if(mode==='target')focusView('target');}
    if(now-lastInfo>180){lastInfo=now;syncInfo(S);}
    c.clearRect(0,0,W,H);const kk=scale(s)*dpr,dw=s.w/s.k*kk,dh=s.h/s.k*kk,ox=W/2+(s.x0-view.x)*kk,oy=H/2+(s.z0-view.z)*kk;
    if(S.me&&(S.me.x<s.x0||S.me.z<s.z0||S.me.x>s.x0+s.w/s.k||S.me.z>s.z0+s.h/s.k)&&mode!=='overview'){
      c.fillStyle='#a6aaa0';c.fillRect(0,0,W,H);c.font=`${18*dpr}px ${FONT}`;c.fillStyle='#374c46';c.textAlign='center';c.fillText('OPEN SEA · BEYOND ISLAND CHART',W/2,H-40*dpr);
    }
    c.save();c.shadowColor='rgba(0,0,0,0.7)';c.shadowBlur=15*dpr;c.drawImage(s.cv,ox,oy,dw,dh);c.restore();
    const T=(fx,fz)=>[W/2+(fx-view.x)*kk,H/2+(fz-view.z)*kk];
    c.save();if(mode==='overview'){c.beginPath();c.rect(ox,oy,dw,dh);c.clip();}drawLayer(c,T,kk,dpr,S);c.restore();
  }
  function open(fn,pick,closed,guide){
    if(!el)build();getState=fn||getState;onPick=pick||onPick;onClose=closed||onClose;onGuide=guide||onGuide;
    if(!isOpen)oldFocus=document.activeElement;isOpen=true;el.classList.add('on');document.documentElement.classList.add('tm-map-open');
    focusView('overview');lastFrame=0;lastInfo=-Infinity;syncInfo(state());cancelAnimationFrame(raf);frame();el.querySelector('.tm-x').focus({preventScroll:true});
  }
  function close(){if(!isOpen)return;isOpen=false;pointers.clear();cv.classList.remove('tm-drag');cancelAnimationFrame(raf);el.classList.remove('on');document.documentElement.classList.remove('tm-map-open');if(oldFocus?.isConnected)oldFocus.focus?.({preventScroll:true});oldFocus=null;onClose?.();}
  function setUi(chipHtml,hintHtml){
    if(!el)build();if(chips.innerHTML!==chipHtml){const id=document.activeElement?.dataset?.id;chips.innerHTML=chipHtml;if(id)[...chips.querySelectorAll('[data-id]')].find(q=>q.dataset.id===id)?.focus({preventScroll:true});}chips.style.display=chipHtml?'flex':'none';el.querySelector('.tm-chips-label').hidden=!chipHtml;hint.innerHTML=hintHtml;
    if(isOpen)syncInfo(state());
  }

  // ---------------- the drop reveal ----------------
  let rv = null, rvT = 0, fxRaf = 0;
  function reveal({ title = 'TREASURE MAP!', tier = 'COMMON MAP', color = '#e8cf95', sub = '', target = null, others = [], onView = null, ms = 5600 } = {}) {
    if (!rv) { rv = document.createElement('div'); rv.id = 'tm-reveal'; document.body.appendChild(rv); }
    clearTimeout(rvT); cancelAnimationFrame(fxRaf);
    rv.className = ''; void rv.offsetWidth;
    rv.innerHTML = `<div class="tm-rays"></div><canvas class="tm-fx"></canvas><div class="tm-head">${title}</div><div class="tm-scroll"><div class="tm-roll a"></div><div class="tm-sheet"><canvas></canvas></div><div class="tm-roll b"></div></div>` +
      `<div class="tm-sub"><span style="color:${color}">${tier}</span><small>${sub}</small></div><button class="tm-view" type="button">VIEW MAP</button>`;
    rv.classList.add('on');
    const go = (e) => { e.preventDefault(); e.stopPropagation(); dismiss(true); onView?.(); };
    for (const q of rv.querySelectorAll('.tm-scroll,.tm-view')) { q.addEventListener(q.matches('.tm-view') ? 'click' : 'pointerdown', go); for (const ev of ['touchstart', 'mousedown']) q.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }); }
    // the scroll shows the chart around the X
    requestAnimationFrame(() => { const pc = rv.querySelector('.tm-sheet canvas'); if (!pc) return; const dpr = Math.min(2, devicePixelRatio || 1), r = pc.getBoundingClientRect();
      pc.width = Math.max(2, Math.round(r.width * dpr)); pc.height = Math.max(2, Math.round(r.height * dpr)); const c = pc.getContext('2d'), s = sheet();
      const cx = target ? target.x : s.x0 + s.w / s.k / 2, cz = target ? target.z : s.z0 + s.h / s.k / 2, spanM = 640, kk = pc.width / spanM;
      const T = (fx, fz) => [pc.width / 2 + (fx - cx) * kk, pc.height / 2 + (fz - cz) * kk];
      c.fillStyle = '#e9d4a2'; c.fillRect(0, 0, pc.width, pc.height); const [sx, sy] = T(s.x0, s.z0); c.drawImage(s.cv, sx, sy, s.w / s.k * kk, s.h / s.k * kk);
      drawLayer(c, T, kk, dpr, { target, others, t: 0 });
      const vg = c.createRadialGradient(pc.width / 2, pc.height / 2, pc.height * 0.3, pc.width / 2, pc.height / 2, pc.width * 0.65); vg.addColorStop(0, 'rgba(110,66,22,0)'); vg.addColorStop(1, 'rgba(110,66,22,0.5)'); c.fillStyle = vg; c.fillRect(0, 0, pc.width, pc.height); });
    sparkle(rv.querySelector('canvas.tm-fx'));
    try { sfx?.treasureMap?.(); } catch { /* audio off */ }
    rvT = setTimeout(() => dismiss(), ms);
  }
  function dismiss(now = false) { if (!rv || !rv.classList.contains('on')) return; clearTimeout(rvT);
    const fin = () => { rv.classList.remove('on', 'out'); rv.innerHTML = ''; cancelAnimationFrame(fxRaf); };
    if (now) fin(); else { rv.classList.add('out'); rvT = setTimeout(fin, 460); } }
  function sparkle(fc) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = fc.width = Math.round(innerWidth * dpr), H = fc.height = Math.round(innerHeight * dpr), c = fc.getContext('2d');
    const sc = rv.querySelector('.tm-scroll').getBoundingClientRect(), cx = (sc.left + sc.width / 2) * dpr, cy = (sc.top + sc.height / 2) * dpr, ps = [], N = low ? 70 : 130, t0 = performance.now();
    const COL = ['#fff3b0', '#ffd76a', '#ffcd3c', '#ffffff', '#ffb347'];
    const spawn = (burst) => { const a = Math.random() * Math.PI * 2, v = (burst ? 260 + Math.random() * 520 : 30 + Math.random() * 60) * dpr;
      ps.push({ x: cx + (burst ? 0 : (Math.random() - 0.5) * sc.width * dpr * 1.1), y: cy + (burst ? 0 : (Math.random() - 0.5) * sc.height * dpr * 1.3), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (burst ? 120 * dpr : 20 * dpr), life: 0, max: burst ? 1.1 + Math.random() * 0.9 : 0.8 + Math.random() * 0.8, s: (burst ? 2 + Math.random() * 3.5 : 1.5 + Math.random() * 3) * dpr, col: COL[(Math.random() * COL.length) | 0], star: !burst || Math.random() < 0.35 }); };
    let last = t0, burstDone = false;
    const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000), el2 = (now - t0) / 1000; last = now; c.clearRect(0, 0, W, H);
      if (!burstDone && el2 > 0.45) { burstDone = true; for (let i = 0; i < N; i++) spawn(true); }
      if (el2 < 4.2 && Math.random() < (low ? 0.35 : 0.7)) spawn(false);
      for (let i = ps.length - 1; i >= 0; i--) { const p = ps[i]; p.life += dt; if (p.life > p.max) { ps.splice(i, 1); continue; }
        p.vx *= 0.985; p.vy = p.vy * 0.985 + 260 * dpr * dt * 0.6; p.x += p.vx * dt; p.y += p.vy * dt; const f = 1 - p.life / p.max, tw = 0.6 + 0.4 * Math.sin(p.life * 22 + i);
        c.globalAlpha = Math.max(0, f * tw); c.fillStyle = p.col;
        if (p.star) { const s = p.s * 2.2; c.beginPath(); c.moveTo(p.x, p.y - s); c.lineTo(p.x + s * 0.22, p.y - s * 0.22); c.lineTo(p.x + s, p.y); c.lineTo(p.x + s * 0.22, p.y + s * 0.22); c.lineTo(p.x, p.y + s); c.lineTo(p.x - s * 0.22, p.y + s * 0.22); c.lineTo(p.x - s, p.y); c.lineTo(p.x - s * 0.22, p.y - s * 0.22); c.closePath(); c.fill(); }
        else { c.beginPath(); c.arc(p.x, p.y, p.s, 0, 7); c.fill(); } }
      c.globalAlpha = 1; if (el2 < 6 && rv.classList.contains('on')) fxRaf = requestAnimationFrame(step); else c.clearRect(0, 0, W, H); };
    fxRaf = requestAnimationFrame(step);
  }
  return { sheet, open, close, setUi, reveal, dismiss, get isOpen() { return isOpen; }, get revealing() { return !!rv && rv.classList.contains('on'); } };
}

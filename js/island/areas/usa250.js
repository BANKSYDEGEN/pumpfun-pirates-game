// [usa250] BANKSY t2761u-t2763u: the $USA250 / USA250 DIGITAL IMPACT NETWORK hall on village lot #23 (across Powder Lane from the
// Outfit Store, the plaza on its south side). villageBuild.js builds the shell (9.5 m hall, 5 x 7 m doorways on Powder Lane AND the
// plaza, stair, colliders, floor decks, camera room); this area adds the branding + the walkthrough, lazily (nothing on the load path):
//   register(h)  colliders for the desk, the two interact points (walkthrough desk, $USA250 chart board)
//   build()      a small toon kit (desk, banner poles, flag rug frame) + the two door sign boards and banners (one shared 1024 px canvas)
//   tick()       within 45 m: the back-wall WALKTHROUGH board + the $USA250 CHART board (canvas textures made once, the chart redrawn
//                on new feed data / once a minute); the chart feed only reads while you are inside or at the door (js/usa250/feed.js)
// Copy + links: js/usa250/data.js (only the projects' own words, shortened). Village off (VILLAGE_ON false) = nothing at all.
import * as THREE from 'three';
import { Kit, M, W, box, cyl } from './common.js';
import { VILLAGE_ON, VILLAGE_LOTS, VILLAGE_HALL, USA_HALL, USA_PORTICO, lotFrame, floorOf } from '../village.js';
import { USA250, BRAND, BRAND_HEX, DIN_LOGO, STEPS, KEY_HOOK } from '../../usa250/data.js';
// registered at module load so it runs before the dock's capture-phase walker keys (the open walkthrough owns the keyboard)
if (typeof addEventListener === 'function') { addEventListener('keydown', (e) => KEY_HOOK.down?.(e), true); addEventListener('keyup', (e) => KEY_HOOK.up?.(e), true); KEY_HOOK.installed = true; }
export const USA_LOT = VILLAGE_ON ? VILLAGE_LOTS.find(o => o.usa) || null : null;
const F = USA_LOT ? lotFrame(USA_LOT) : null, Y = USA_LOT ? floorOf(USA_LOT) : 0;
const Wd = F ? F.w - .1 : 0, Dd = F ? F.d - .1 : 0, T_ = VILLAGE_HALL.wall;   // villageBuild's w / d / wall
export const USA_BOARD = Object.freeze({ slot: 'usa250', key: 'prices', icon: 'ours', title: USA250.title, ours: [USA250.sym], token: USA250, noTrades: true });
// local frame = villageBuild's at(f.cx, f.cz, f.yaw): x along the Powder Lane front (+x = north), z out of the front door (+z = east), y up from the lot floor
export const rot = (u, v) => [F.cx + u * Math.cos(F.yaw) + v * Math.sin(F.yaw), F.cz - u * Math.sin(F.yaw) + v * Math.cos(F.yaw)];
const friezeFace = (Q) => Math.max(Q.out - .1, Q.at + .46) - .08;   // villageBuild usaHall: frieze depth = architrave depth - .08
export const SPOTS = F ? Object.freeze({
  desk: { u: 0, v: -Dd / 2 + T_ + 2.6, w: 5.6, d: 1.1 },                 // walkthrough desk in front of the back-wall board
  deskTalk: { u: 0, v: -Dd / 2 + T_ + 4.4 },                            // where you stand to read it (interact)
  board: { u: 0, v: -Dd / 2 + T_ + .06, w: 12.6, h: 4.2, y: 4.0 },      // back-wall walkthrough board (faces +z, into the hall)
  chart: { u: Wd / 2 - T_ - .06, v: -.5, w: 4.7, h: 3.76, y: 3.3 },     // north-wall $USA250 chart (faces -x)
  chartTalk: { u: Wd / 2 - T_ - 2.2, v: -.5 },
  // [usa250 whitehouse] the door signs rest on each portico's frieze (USA_PORTICO), just proud of its face
  signFront: { u: 0, v: Dd / 2 + friezeFace(USA_PORTICO.front) + .03, w: USA_PORTICO.sign.w, h: USA_PORTICO.sign.h, y: USA_PORTICO.sign.y },
  signSide: { u: -Wd / 2 - friezeFace(USA_PORTICO.side) - .03, v: USA_HALL.side.v, w: USA_PORTICO.sign.w, h: USA_PORTICO.sign.h, y: USA_PORTICO.sign.y },
}) : null;
const S = { t2w: null, rect: [0, 0, 0, 0], yaw: 0, at: null };
// foot-world helpers (set in register: the island hands us townToWorld)
function frame(t2w) { const p = (u, v) => t2w(...rot(u, v)), o = p(0, 0), ux = p(1, 0), vz = p(0, 1), U = [ux[0] - o[0], ux[1] - o[1]], V = [vz[0] - o[0], vz[1] - o[1]];
  return { p, o, U, V, yaw: Math.atan2(-U[1], U[0]) }; }
export function usaFrame(t2w) { return F ? frame(t2w) : null; }
export function interactSpots(t2w) { if (!F) return []; const fr = frame(t2w), d = fr.p(SPOTS.deskTalk.u, SPOTS.deskTalk.v), c = fr.p(SPOTS.chartTalk.u, SPOTS.chartTalk.v);
  return [{ id: 'usa250_din', kind: 'usa250', area: 'usa250', x: d[0], z: d[1], r: 3.0, label: 'E · USA250 DIN · WHAT IT IS + HOW TO SIGN UP' },
    { id: 'usa250_chart', kind: 'usa250', area: 'usa250', x: c[0], z: c[1], r: 2.6, label: 'E · $USA250 · CHART + CA' }]; }
// ---- canvases (only ever made in a browser) ----
let IMG = null; const img = () => { if (IMG || typeof Image === 'undefined') return IMG; IMG = new Image(); IMG.src = new URL('../../../' + DIN_LOGO, import.meta.url).href; return IMG; };
const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const plane = (t, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
function star(g, cx, cy, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); }
function fit(g, s, max, px, weight = 'bold', fam = 'Georgia, serif') { let n = px; do { g.font = `${weight} ${n}px ${fam}`; if (g.measureText(s).width <= max) break; n -= 2; } while (n > 10); return n; }
function wrap(g, s, max) { const out = []; let line = ''; for (const w of s.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; }
// the door sign (1024 x 232 strip of a 1024 x 512 atlas) + the banner (256 x 512 strip at the right): ONE texture for every sign + banner
export function drawAtlas(cv) { const g = cv.getContext('2d'), L = img(); g.clearRect(0, 0, cv.width, cv.height);
  // sign: navy field, gold frame, red / white stripe, the DIN logo, name
  g.fillStyle = BRAND.navyD; g.fillRect(0, 0, 768, 174); g.strokeStyle = BRAND.gold; g.lineWidth = 8; g.strokeRect(6, 6, 756, 162);
  g.fillStyle = BRAND.red; g.fillRect(14, 136, 740, 10); g.fillStyle = BRAND.white; g.fillRect(14, 148, 740, 6); g.fillStyle = BRAND.red; g.fillRect(14, 156, 740, 6);
  if (L && L.complete && L.naturalWidth) g.drawImage(L, 18, 14, 120, 120); else { g.fillStyle = BRAND.red; g.fillRect(18, 14, 120, 120); }
  g.fillStyle = BRAND.gold; g.textAlign = 'left'; g.textBaseline = 'middle'; fit(g, 'USA250 DIGITAL IMPACT NETWORK', 600, 50); g.fillText('USA250 DIGITAL IMPACT NETWORK', 152, 52);
  g.fillStyle = BRAND.white; fit(g, 'WALK IN \u00b7 LEARN \u00b7 SIGN UP AT USA250DIN.COM', 600, 30, 'bold', 'Arial, sans-serif'); g.fillText('WALK IN \u00b7 LEARN \u00b7 SIGN UP AT USA250DIN.COM', 152, 106);
  // banner (x 768..1024): navy canton with gold stars over red / white stripes, gold fringe
  const bx = 776, bw = 240; g.fillStyle = BRAND.white; g.fillRect(bx, 0, bw, 512);
  for (let i = 0; i < 7; i++) { g.fillStyle = BRAND.red; g.fillRect(bx, 180 + i * 46, bw, 23); }
  g.fillStyle = BRAND.navy; g.fillRect(bx, 0, bw, 180); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) star(g, bx + 32 + c * 58, 34 + r * 54, 16, BRAND.gold);
  g.fillStyle = BRAND.gold; g.fillRect(bx, 496, bw, 16);
  return cv; }
export function drawWalkthrough(cv){
  const L=img(),g=cv.getContext('2d');
  g.save();g.scale(cv.width/1536,cv.height/512);
  const bg=g.createLinearGradient(0,0,0,512);
  bg.addColorStop(0,'#112746');bg.addColorStop(1,'#081629');
  g.fillStyle=bg;g.fillRect(0,0,1536,512);
  g.strokeStyle='#c79a52';g.lineWidth=3;g.strokeRect(7,7,1522,498);
  if(L?.complete&&L.naturalWidth)g.drawImage(L,24,19,71,71);
  g.fillStyle='#ffe1a2';g.textAlign='left';g.textBaseline='middle';
  const title='USA250 DIGITAL IMPACT NETWORK';
  fit(g,title,977,48);g.fillText(title,119,57);
  g.fillStyle='#ede3ce';g.textAlign='right';g.font='bold 24px Arial, sans-serif';
  g.fillText('AT THE DESK    E   /   X   /   TAP',1501,57);
  for(const [i,step] of STEPS.entries()){
    const x=24+i*501;
    g.fillStyle='#8b2031';g.fillRect(x,106,486,60);
    g.fillStyle='#ffe5a5';g.font='bold 33px Georgia, serif';g.textAlign='left';
    g.fillText('0'+step.n,x+14,137);g.fillStyle='#fff3dc';fit(g,step.title,392,33);g.fillText(step.title,x+79,137);
    g.fillStyle='#d4a757';g.fillRect(x,164,486,3);
    let size=22,lines;
    do{
      g.font='bold '+size+'px Arial, sans-serif';
      lines=step.lines.map(line=>wrap(g,line,448));
      if(lines.flat().length*(size+3)+7*(lines.length-1)<=304)break;
      size--;
    }while(size>=16);
    let y=193;
    for(const list of lines){
      star(g,x+11,y,7.8,'#f0c375');g.fillStyle='#fff9ea';
      for(const line of list){g.fillText(line,x+28,y);y+=size+3;}
      y+=7;
    }
  }
  g.restore();return cv;
}
// Avoid a blank chart while the rendering module or the feed is loading.
function chartStatus(board,text){
  const {cv,t}=board,g=cv.getContext('2d');
  g.save();g.setTransform(cv.width/640,0,0,cv.height/512,0,0);
  g.fillStyle=BRAND.navyD;g.fillRect(0,0,640,512);
  g.strokeStyle=BRAND.gold;g.lineWidth=3;g.strokeRect(12,12,616,488);
  star(g,320,148,41,BRAND.gold);
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffdc95';
  g.font='bold 61px Georgia, serif';g.fillText(USA250.title,320,247);
  g.fillStyle=BRAND.white;g.font='bold 26px Arial, sans-serif';g.fillText(text,320,323);
  g.restore();t.needsUpdate=true;
}
let wallMod = null;
export default {
  id: 'usa250', name: '$USA250 / USA250 DIN hall (village #23)', rect: S.rect,
  terrain: { pads: [], paths: [] },
  register(h) { if (!F || !h.townToWorld) return; S.t2w = h.townToWorld; const fr = frame(S.t2w); S.yaw = fr.yaw; S.at = fr.p(0, 0);
    const cs = [[-Wd / 2 - 8, -Dd / 2 - 8], [Wd / 2 + 8, Dd / 2 + 8], [-Wd / 2 - 8, Dd / 2 + 8], [Wd / 2 + 8, -Dd / 2 - 8]].map(([u, v]) => fr.p(u, v));
    S.rect[0] = Math.min(...cs.map(c => c[0])); S.rect[1] = Math.max(...cs.map(c => c[0])); S.rect[2] = Math.min(...cs.map(c => c[1])); S.rect[3] = Math.max(...cs.map(c => c[1]));
    const D = SPOTS.desk, dc = fr.p(D.u, D.v); h.addBox(dc[0], dc[1], D.w, D.d, fr.yaw);   // desk collider = the desk art (5.6 x 1.1)
    for (const q of interactSpots(S.t2w)) h.INTERACT.push(q); },
  build({ MATS, OUT, low }) {
    const near = new THREE.Group(); near.name = 'area_usa250'; if (!F || !S.t2w) return { near };
    const root = new THREE.Group(); root.name = 'usa250_hall'; root.position.set(S.at[0], Y, S.at[1]); root.rotation.y = S.yaw; near.add(root);
    const k = new Kit(), H = USA_HALL.h, NV = BRAND_HEX.navy, RD = BRAND_HEX.red, WT = BRAND_HEX.white, GD = BRAND_HEX.gold, WOOD = 0x5a3820;
    const D = SPOTS.desk;   // desk: walnut body, navy front with a red / white band, gold top edge
    W(k, box(D.w, 1.05, D.d), WOOD, M(D.u, .12 + .525, D.v)); W(k, box(D.w + .2, .1, D.d + .2), 0xb07a45, M(D.u, 1.22, D.v), false);
    W(k, box(D.w - .3, .62, .04), NV, M(D.u, .7, D.v + D.d / 2 + .02), false); W(k, box(D.w - .3, .08, .045), RD, M(D.u, .36, D.v + D.d / 2 + .02), false); W(k, box(D.w - .3, .05, .046), WT, M(D.u, .3, D.v + D.d / 2 + .02), false);
    for (const s of [-1, 1]) W(k, box(.12, .12, .04), GD, M(D.u + s * (D.w / 2 - .4), .7, D.v + D.d / 2 + .04), false);
    // back-wall board frame (the board canvas sits in it) + side banner rods
    const B = SPOTS.board; W(k, box(B.w + .5, B.h + .5, .14), 0x3a2414, M(B.u, B.y, B.v - .02));
    const Cc = SPOTS.chart; W(k, box(.14, Cc.h + .4, Cc.w + .4), 0x3a2414, M(Cc.u + .02, Cc.y, Cc.v));
    if (!low) for (const v of [-Dd / 2 + 3.2, Dd / 2 - 3.2]) for (const s of [-1, 1]) { if (s < 0 && Math.abs(v - USA_HALL.side.v) < USA_HALL.side.w / 2 + 1) continue;
      W(k, cyl(.04, .04, 1.5, 5), GD, M(s * (Wd / 2 - T_ - .12), H - 4.95 + 2.15, v, 0, Math.PI / 2, 0), false); }
    // flag rug down the middle (stripes + canton): 9 flat boxes, no texture
    for (let i = 0; i < 7; i++) W(k, box(3.2, .02, .5), i % 2 ? WT : RD, M(0, .135, -.5 + i * .5), false);
    W(k, box(1.6, .022, 1.75), NV, M(-.8, .137, .125), false);
    const g = k.build(MATS, OUT); g.name = 'usa250_kit'; root.add(g);
    // signs + banners: one shared atlas texture
    if (typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; drawAtlas(cv); const t = tex(cv); if(!low)t.anisotropy=8;
      const im = img(); if (im && !im.complete) im.addEventListener('load', () => { drawAtlas(cv); t.needsUpdate = true; }, { once: true });
      const sign = (w, h) => { const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .75, 1 - (1 - uv.getY(i)) * (174 / 512)); return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); };
      const banner = (w, h) => { const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (776 + uv.getX(i) * 240) / 1024, uv.getY(i)); return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide })); };
      const sf = SPOTS.signFront, ss = SPOTS.signSide;
      { const m = sign(sf.w, sf.h); m.position.set(sf.u, sf.y, sf.v); root.add(m); }
      { const m = sign(ss.w, ss.h); m.position.set(ss.u, ss.y, ss.v); m.rotation.y = -Math.PI / 2; root.add(m); }
      // [usa250 whitehouse] no outside banners (they covered the columns); inside: on the side walls (not low)
      if (!low) for (const v of [-Dd / 2 + 3.2, Dd / 2 - 3.2]) for (const s of [-1, 1]) { if (s < 0 && Math.abs(v - USA_HALL.side.v) < USA_HALL.side.w / 2 + 1) continue;
        const m = banner(1.3, 4.2); m.position.set(s * (Wd / 2 - T_ - .1), H - 4.95, v); m.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; root.add(m); }
    }
    let boards = null, rev = '', drawnAt = 0;
    const makeBoards = async () => { if (boards || typeof document === 'undefined') return; boards = {};
      const bc = document.createElement('canvas'); bc.width = low ? 1024 : 1536; bc.height = Math.round(bc.width * B.h / B.w); drawWalkthrough(bc); const bt = tex(bc);
      const im = img(); if (im && !im.complete) im.addEventListener('load', () => { drawWalkthrough(bc); bt.needsUpdate = true; }, { once: true });
      const bm = plane(bt, B.w, B.h); bm.position.set(B.u, B.y, B.v + .09); root.add(bm);
      const cc = document.createElement('canvas'); cc.width = low ? 640 : 1280; cc.height = low ? 512 : 1024; const ct = tex(cc), cm = plane(ct, Cc.w, Cc.h); cm.position.set(Cc.u - .09, Cc.y, Cc.v); cm.rotation.y = -Math.PI / 2; root.add(cm);
      boards.chart = { cv: cc, t: ct }; root.updateMatrixWorld(true);
      chartStatus(boards.chart, 'Loading chart…'); };
    let feed = null, loading = false, retryAt = 0;
    return { near, tick(t, cam) {
      if (!cam) return; const dx = cam.x - S.at[0], dz = cam.z - S.at[1], dd = Math.hypot(dx, dz); if (dd > 45) return;
      if (!boards) { makeBoards().catch(() => {}); return; }
      if (!boards.chart) return;
      if (!wallMod || !feed) {
        if (loading || Date.now()<retryAt) return;
        loading=true;
        Promise.all([import('../../pumpfun/wallboards.js'),import('../../usa250/feed.js')])
          .then(([wall,usa])=>{ wallMod=wall;feed=usa.usaFeed(); })
          .catch(()=>{ retryAt=Date.now()+30000;chartStatus(boards.chart,'Chart unavailable'); })
          .finally(()=>{ loading=false; });
        return;
      }
      feed.tick(dd < 22);   // reads only inside / at the doors
      const now = Date.now(), r = feed.state.revision + '/' + (feed.state.updated.prices || 0);
      if (r !== rev || now - drawnAt > 60000) { rev = r; drawnAt = now; try { wallMod.drawWallPanel(boards.chart.cv, USA_BOARD, feed.state, now, low); boards.chart.t.needsUpdate = true; } catch (e) { chartStatus(boards.chart,'Chart unavailable');console.warn('[usa250] board draw', e.message); } } } };
  },
  label() { return null; },
  activate(q) { if (typeof window === 'undefined') return null; import('../../usa250/ui.js').then(m => m.openUsa250(q.id === 'usa250_chart' ? 'coin' : 'what')).catch(e => console.warn('[usa250] ui', e)); return null; },
};

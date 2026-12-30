// [terrain-edit] PUMPFUN PIRATES owner BUILD MODE (BANKSY: "a terrain edit device and I'll level it where needed"; "Level, flatten,
// blend - make the buttons like Sims or Jurassic World"; "Make it so I can choose ring size").
// Everyone: the saved height deltas load at startup (localStorage copy first, then the pvp function) into foot.js TERRAIN, so the drawn
// ground, the walk / collision height and the followers all use the edited ground. The owner (the server says so in terrain_get) also
// gets a 🛠 BUILD button: a bottom toolbar of round tools (LEVEL / FLATTEN / BLEND / RAISE / LOWER), size S/M/L/XL + slider (1-40 m,
// wheel, [ ], pinch), strength, UNDO, RESET AREA, EXIT. Strokes paint where you point; saves go up (owner only, server-checked).
import * as THREE from 'three';
import { TERRAIN as T, H, pieceBlockers, PROP_CAT, propKit, propBlock, propUnblock, waterAt, CO, MAP_CIRCS, MAP_BOXES } from './foot.js';
import { BUILDING_UNIT, cleanBuildOv, followBuildingColliders, snapVal, copyTransform } from './buildBuildings.js';
import { locatePoint } from '../islandGeography.js'; // [v335] rework flags name the district they sit in
import { terrainLoad, terrainSave, roomGenApi, captureInventoryOwner, adminPreferenceScope, ownerReady } from '../pvpSave.js';
import { makeTerrainSaveQueue, terrainSnapshot, terrainEqual, validTerrainDraft } from './terrainSaveQueue.js';
import * as RG from './roomGen.js'; // [sims-build] 2 m kit: drag lines / areas, room presets, describe-a-room, grow a room
// [post/cottages] BANKSY's two Build Mode HOUSE pieces are village LOCATION MARKERS only —
// areas/cottages.js builds the real cottages. &cottages=0 restores the stock markers.
const COTTAGES_ON = !(typeof location !== 'undefined' && /[?&]cottages=0(&|$)/.test(location.search));
const COTTAGE_MARKERS = new Set(['+mw2osffcajh8', '+mw2oslf9ghm9']);
const LS = 'pfp_terrain_v1', LS_UI = 'pfp_tedit_ui';
const TOOLS = [
  { id: 'level', label: 'LEVEL', ico: '⛰️', tip: 'raise / lower toward the picked height (tap 🎯 to sample)' },
  { id: 'flatten', label: 'FLATTEN', ico: '🟫', tip: 'flatten to the height where the stroke starts' },
  { id: 'blend', label: 'BLEND', ico: '🌀', tip: 'smooth / soften edges' },
  { id: 'raise', label: 'RAISE', ico: '⬆️', tip: 'push the ground up' },
  { id: 'lower', label: 'LOWER', ico: '⬇️', tip: 'dig the ground down' },
  { id: 'paint', label: 'PAINT', ico: '🖌️', tip: 'paint the ground: pick grass, sand, dirt, rock or paved path' },
  { id: 'build', label: 'BUILD', ico: '🏗️', tip: 'pick a piece · tap to place · walls / paths: DRAG a line · floor / roof: DRAG an area (2 m snap) · Q / E turn · SELECT drags, turns or deletes' },
  { id: 'dockPatch', label: 'DOCK PATCH', ico: '⚓', tip: 'Stand on the intact dock, then sample its height' },
  { id: 'floorCheck', label: 'FLOOR CHECK', ico: '◎', tip: 'Tap a visible surface to check its actual support. Read-only.' },
  { id: 'rooms', label: 'ROOMS', ico: '🏠', tip: 'pick a room preset · drag a rectangle to size it · or type a room and tap ✨ DESCRIBE (it builds where you point)' },
  { id: 'grow', label: 'GROW', ico: '↔️', tip: 'grab a wall of a built room and drag it out / in: floor, roof and side walls re-tile to fit' },
  { id: 'select', label: 'SELECT', ico: '👆', tip: 'tap a Blender building / piece (shift / MULTI = add) · DRAG / arrows move · Q / E yaw · BUILDINGS panel: XYZ · yaw/pitch/roll · scale · hide · copy · reset · colliders follow' }, // [build-mode-buildings] numeric BUILDINGS panel
  { id: 'rework', label: 'REWORK', ico: '🚩', tip: 'ONLY YOU SEE THESE: tap a part or the ground to drop a flag · PIN = that exact part · radius up to 160 m = a whole town · color + note say what to change' }];
// [v335] BANKSY t1777u/t1778u: "unlock" — nothing is LOCKED any more: Plaza shops + docks, Hill Street (with its signs) and every GLB / Kit unit can be
// selected, moved, turned, deleted (colliders off) and restored. BANKSY t1779u/t1781u: owner-only 🚩 REWORK flags (PIECES '!rw_*'), 8 colors + radius.
const RW = '!rw_', RW_COLORS = [['red', '#ff2e3b', 'RED'], ['blue', '#2f8bff', 'BLUE'], ['green', '#23d96b', 'GREEN'], ['gold', '#ffc933', 'GOLD'], ['purple', '#b84dff', 'PURPLE'], ['orange', '#ff7b1c', 'ORANGE'], ['cyan', '#1ee6eb', 'CYAN'], ['white', '#f4f7ff', 'WHITE']];
const RW_PRESETS = [[0, 'PIN'], [5, '5'], [15, '15'], [40, '40'], [80, '80 TOWN'], [140, '140 FULL']], RW_MAX = 160;
const rwHex = (c) => (RW_COLORS.find(k => k[0] === c) || RW_COLORS[0])[1], rwName = (c) => (RW_COLORS.find(k => k[0] === c) || RW_COLORS[0])[2];
// GLB / standalone units under the foot island that SELECT can move (terrain chunks, water, grass, outlines, placed + editor helpers are not units)
const UNIT = /^(plaza_(shop|dock)_|hill_(?!street|signs_merged|lod_)|battery_blender$|battery_pfp_flag$|lighthouse_|treasure_trader$|rb_fountain|fort_signs_|fort_walk_floor$|plaza_v2_signs$|casino_hall$|village_art$|d2_blender$|rb_plaza_glb$|area_cottages$)/; // [build-mode-buildings] + casino / village / D2 / plaza GLB / cottages (BUILDING_UNIT)
const HIST = 'pfp_tedit_hist';
const SIZES = { S: 3, M: 8, L: 16, XL: 30 };
const MATS = [['grass', '🌿', 'GRASS', '#6fcf4a'], ['sand', '🏖️', 'SAND', '#f2d9a0'], ['dirt', '🟤', 'DIRT', '#b8975f'], ['rock', '🪨', 'ROCK', '#939089'], ['path', '🧱', 'PATH', '#b3a690']];
export async function initTerrainEdit({ scene, camera, canvas, footRoot, walker, touch, authoredDeckAt = null, harborToFoot = null, floorProbe = null, toast = () => {} }) {
  // 1) everyone: cached deltas now, the server's when they answer
  // built-in pieces: every Kit / nature item under the foot island, by a stable id (build path + item key)
  const REG = new Map(), PIECES = new Map(), live = { on: false }; // id -> item ; id -> override
  const seen = new Set(); function scan() { const path = (o) => { const a = []; for (let x = o; x && x !== footRoot.parent; x = x.parent) { const sib = x.parent ? x.parent.children.filter(c => c.name === x.name) : [x]; a.push((x.name || 'g') + (sib.length > 1 ? ':' + sib.indexOf(x) : '')); } /* stable: names, so async area load order can't shift ids */ return a.reverse().join('/'); };
    footRoot.traverse(o => { const its = o.userData?.kitItems; if (!(its instanceof Map) || seen.has(its)) return; seen.add(its); const base = path(o.parent && !o.userData.bucket?.startsWith?.('sway') && o.isMesh && its === o.parent.userData.kitItems ? o.parent : o);
      for (const it of its.values()) { const id = base + '#' + it.key; it.id = id; const big = Math.max(it.box.max.x - it.box.min.x, it.box.max.z - it.box.min.z) > 24;
        it.locked = false; void big; it.label = (it.name || it.key.replace(/^p\d+$/, 'piece')).toUpperCase() + ' · ' + (base.split('/').slice(-2)[0] || '').split(':')[0].replace(/^(foot_|island_)/, ''); REG.set(id, it); if (PIECES.has(id)) applyGeo(it); } });
    // [v335] object units: '@' + stable path; hill buildings also own vertex ranges in the merged sign / phone meshes (hillStreet.js editRanges)
    const F = footRoot.parent || footRoot;
    let Finv = null;
    footRoot.traverse(o => { if (o.userData.editId || !o.name || o.userData.kitItems || o.name === 'placed' || !(UNIT.test(o.name) || (o.parent?.name?.startsWith('area_') && !o.parent.name.endsWith('_far') && o.isMesh))) return;
      for (let x = o.parent; x && x !== footRoot; x = x.parent) if (x.userData.editId) return; const id = '@' + path(o); if (REG.has(id)) return;
      let er = null; for (let x = o.parent; x && x !== footRoot; x = x.parent) if (x.userData.editRanges) { er = x; break; }
      const ranges = []; for (const [mn, a, n] of (er?.userData.editRanges?.[o.name] || [])) { const m = er.getObjectByName(mn); if (m?.isMesh) ranges.push([m, a, n]); }
      // The authored model can arrive later. An empty leaf cannot supply a
      // Box3 yet; leave it unregistered and check again on the next scan.
      if (!ranges.length && o.geometry === undefined && !o.children.length) return;
      // An already-registered island needs no transform sweep.
      if (!Finv) { F.updateWorldMatrix(true, true); Finv = new THREE.Matrix4().copy(F.matrixWorld).invert(); }
      const box = new THREE.Box3().setFromObject(o).applyMatrix4(Finv), v = new THREE.Vector3();
      for (const [m, a, n] of ranges) { const P = m.geometry.attributes.position; for (let i = a; i < a + n; i += 3) box.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(Finv)); }
      if (box.isEmpty() || !Number.isFinite(box.min.x)) return; o.userData.editId = id; const pw = o.getWorldPosition(new THREE.Vector3());
      for (const r of ranges) { r.c = r[0].worldToLocal(pw.clone()); (r[0].userData.unitRanges ||= []).push([r[1], r[2], id]); }
      const area = (path(o).split('/').find(x => /^area_|^plaza|^hill_street|^battery/.test(x)) || 'island').split(':')[0].replace(/^area_/, '');
      const it = { id, key: id, obj: o, isObj: true, locked: false, label: o.name.replace(/^(plaza_|hill_)/, (m0) => m0 === 'hill_' ? 'HILL STREET ' : 'PLAZA ').replace(/_/g, ' ').toUpperCase() + ' · ' + area.replace(/_/g, ' ').toUpperCase(),
        origPos: o.position.clone(), origRotY: o.rotation.y, origQuat: o.quaternion.clone(), box, ranges };
      REG.set(id, it); if (PIECES.has(id)) applyObj(it); }); }
  scan(); setInterval(() => { if (PIECES.size || live.on) scan(); }, 3000); // area kits (route, lagoon ...) build late: register + apply their saved state when they appear
  let rwHook = null; // [v335] owner only: redraws the 🚩 rework flags; everyone else keeps '!rw_*' (never sent to them anyway) as inert data
  function setPiece(id, ov) { if (id[0] === '+') return placeSet(id, ov); if (id[0] === '!' && !id.startsWith(RW)) return; /* [v346] '!env' / '!col_*' / '!noc_*' / '!cmod_*' / '!cdel_*' belong to the admin menu (js/adminWorld.js; the server keeps them) */ if (id.startsWith(RW)) { ov && ov.rework ? PIECES.set(id, ov) : PIECES.delete(id); rwHook?.(); return; }
    // [build-mode-buildings] clean + keep rx/rz/sy; colliders follow the building when the owner opts in
    if (ov && !ov.rework && id[0] !== '+') { const c = cleanBuildOv(ov); ov = c || (ov.h ? { h: 1 } : null); }
    ov && (ov.h || ov.dx || ov.dy || ov.dz || ov.ry || ov.rx || ov.rz || (ov.sx && ov.sx !== 1) || (ov.sy && ov.sy !== 1) || (ov.sz && ov.sz !== 1)) ? PIECES.set(id, ov) : PIECES.delete(id); const it = REG.get(id); if (it) it.isObj ? applyObj(it) : applyGeo(it); }
  // [v335] an object unit (Plaza shop / dock LOD, Hill Street building + its sign, battery, lighthouse ...): position / turn about its origin, or hide it + its colliders
  // [build-mode-buildings] sticky collider-follow (local preference); building transforms still ride terrain PIECES for every player
  let colFollow = (() => { try { return localStorage.getItem('pfp_build_col_follow') !== '0'; } catch { return true; } })();
  const setColFollow = (v) => { colFollow = !!v; try { localStorage.setItem('pfp_build_col_follow', colFollow ? '1' : '0'); } catch {} };
  const obsAll = () => [...MAP_CIRCS(), ...MAP_BOXES()];
  function applyObj(it) { const ov = PIECES.get(it.id) || null, prev = it.cur || null; it.cur = ov; const o = it.obj, ry = ov?.ry || 0, rx = ov?.rx || 0, rz = ov?.rz || 0;
    o.visible = !ov?.h; if (!it.origScale) it.origScale = o.scale.clone(); o.scale.set(it.origScale.x * (ov?.sx || 1), it.origScale.y * (ov?.sy || 1), it.origScale.z * (ov?.sz || 1)); /* [sims-build] GROW + uniform Y scale */ o.position.set(it.origPos.x + (ov?.dx || 0), it.origPos.y + (ov?.dy || 0), it.origPos.z + (ov?.dz || 0));
    // yaw about Y, then optional pitch/roll (cheap; used by the BUILDINGS numeric panel)
    const q = new THREE.Quaternion().copy(it.origQuat);
    if (ry) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry));
    if (rx) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), rx));
    if (rz) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rz));
    o.quaternion.copy(q); o.updateMatrixWorld(true);
    const cs = Math.cos(ry), sn = Math.sin(ry), done = new Set();
    for (const r of it.ranges) { const [m, a, n] = r, P = m.geometry.attributes.position, N = m.geometry.attributes.normal, c = r.c; if (!r.orig) { r.orig = P.array.slice(a * 3, (a + n) * 3); r.on = N ? N.array.slice(a * 3, (a + n) * 3) : null; }
      for (let i = 0; i < n; i++) { const k = (a + i) * 3, x = r.orig[i * 3] - c.x, y = r.orig[i * 3 + 1], z = r.orig[i * 3 + 2] - c.z;
        if (ov?.h) { P.array[k] = c.x; P.array[k + 1] = -500; P.array[k + 2] = c.z; continue; }
        P.array[k] = c.x + x * cs + z * sn + (ov?.dx || 0); P.array[k + 1] = y + (ov?.dy || 0); P.array[k + 2] = c.z - x * sn + z * cs + (ov?.dz || 0);
        if (r.on) { const nx = r.on[i * 3], nz = r.on[i * 3 + 2]; N.array[k] = nx * cs + nz * sn; N.array[k + 2] = -nx * sn + nz * cs; } }
      P.needsUpdate = true; if (N) N.needsUpdate = true; done.add(m.geometry); }
    for (const g of done) g.computeBoundingSphere();
    if (!!prev?.h !== !!ov?.h) pieceBlockers(it.box, !!ov?.h);
    if (colFollow) followBuildingColliders(it, ov, obsAll()); }
  function applyGeo(it) { const ov = PIECES.get(it.id) || null, prev = it.cur || null; it.cur = ov;
    for (const r of it.ranges) { const [m, a, n] = r, P = m.geometry.attributes.position, N = m.geometry.attributes.normal; if (!r.orig) { r.orig = P.array.slice(a * 3, (a + n) * 3); r.on = N ? N.array.slice(a * 3, (a + n) * 3) : null; }
      const c = it.box.getCenter(new THREE.Vector3()), cs = Math.cos(ov?.ry || 0), sn = Math.sin(ov?.ry || 0);
      for (let i = 0; i < n; i++) { const k = (a + i) * 3, x = r.orig[i * 3] - c.x, y = r.orig[i * 3 + 1], z = r.orig[i * 3 + 2] - c.z;
        if (ov?.h) { P.array[k] = c.x; P.array[k + 1] = -500; P.array[k + 2] = c.z; continue; }
        P.array[k] = c.x + x * cs + z * sn + (ov?.dx || 0); P.array[k + 1] = y + (ov?.dy || 0); P.array[k + 2] = c.z - x * sn + z * cs + (ov?.dz || 0);
        if (r.on) { const nx = r.on[i * 3], nz = r.on[i * 3 + 2]; N.array[k] = nx * cs + nz * sn; N.array[k + 2] = -nx * sn + nz * cs; } }
      P.needsUpdate = true; if (N) N.needsUpdate = true; }
    if (!!prev?.h !== !!ov?.h) pieceBlockers(it.box, !!ov?.h); }
  function replacePieces(obj) { const next = obj || {}; for (const id of [...PIECES.keys()]) if (!next[id]) setPiece(id, null); for (const [id, ov] of Object.entries(next)) setPiece(id, ov); }
  const dumpPieces = () => Object.fromEntries(PIECES);
  // [build-place] owner-placed props: PIECES '+id' = { t: catalog index, x, y, z, ry } (foot frame). One merged template per type, every copy
  // drawn INSTANCED (a few draw calls per type), with its collider / walk deck (foot.js propBlock); SELECT moves / turns / deletes them
  const LOW = !!touch, placeRoot = new THREE.Group(); placeRoot.name = 'placed'; footRoot.add(placeRoot); const TYPES = new Map(), SLOT = new Map(), BLK = new Map();
  function islandMats() { const mats = {}, outs = {}; footRoot.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return; if (o.userData.bucket && !mats[o.userData.bucket]) mats[o.userData.bucket] = o.material; if (o.name === 'island_outline') outs.plain = o.material; if (o.name === 'island_outline_sway') outs.sway = o.material; });
    const any = mats.toon || Object.values(mats)[0] || new THREE.MeshLambertMaterial({ vertexColors: true }); return { mats: new Proxy(mats, { get: (m, k) => m[k] || any }), outs: { plain: outs.plain || new THREE.MeshBasicMaterial({ color: 0x161616, side: THREE.BackSide }), sway: outs.sway || outs.plain } }; }
  function typeOf(t) { let ty = TYPES.get(t); if (ty) return ty; const P = PROP_CAT[t], { mats, outs } = islandMats(), g = propKit(P.id, LOW).build(mats, outs), parts = [];
    g.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(g); g.traverse(o => { if (o.isMesh) parts.push(o); });
    ty = { t, P, box, parts, meshes: [], ids: [], cap: 0 }; TYPES.set(t, ty); return ty; }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  const groundSeated = new Set(['tree', 'palm', 'rock', 'lamp', 'lantern']);
  // Runtime-only seating: do not rewrite the owner's saved transforms or terrain.
  const seated = (ty, r) => groundSeated.has(ty.P.id) ? { ...r, y: H(r.x, r.z) } : r;
  function redraw(ty) { if (ty.ids.length > ty.cap) { for (const m of ty.meshes) { placeRoot.remove(m); m.dispose(); } ty.cap = Math.max(16, ty.cap * 2, ty.ids.length);
      ty.meshes = ty.parts.map(o => { const m = new THREE.InstancedMesh(o.geometry, o.material, ty.cap); m.name = 'placed_' + ty.P.id; m.userData.placed = ty; m.frustumCulled = false; placeRoot.add(m); return m; }); }
    ty.ids.forEach((id, i) => { const r = seated(ty, PIECES.get(id)); _m.compose(_p.set(r.x, r.y, r.z), _q.setFromAxisAngle(UP, r.ry || 0), _s); for (const m of ty.meshes) m.setMatrixAt(i, _m); });
    for (const m of ty.meshes) { m.count = ty.ids.length; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere?.(); } }
  function placeBox(ty, r) { r = seated(ty, r); return ty.box.clone().applyMatrix4(_m.compose(_p.set(r.x, r.y, r.z), _q.setFromAxisAngle(UP, r.ry || 0), _s)); }
  function placeSet(id, rec) { const old = PIECES.get(id); if (old) { const ty = typeOf(old.t), i = ty.ids.indexOf(id); if (i >= 0) ty.ids.splice(i, 1); propUnblock(BLK.get(id)); BLK.delete(id); PIECES.delete(id); REG.delete(id); redraw(ty); }
    if (!rec || !PROP_CAT[rec.t | 0]) return;
    // village markers: skip mesh + collider while the cottage neighborhood area is on
    if (COTTAGES_ON && COTTAGE_MARKERS.has(id)) { PIECES.set(id, { t: rec.t | 0, x: +rec.x || 0, y: +rec.y || 0, z: +rec.z || 0, ry: +rec.ry || 0, marker: 1 }); return; }
    rec = { t: rec.t | 0, x: +rec.x || 0, y: +rec.y || 0, z: +rec.z || 0, ry: +rec.ry || 0 }; const ty = typeOf(rec.t); PIECES.set(id, rec); ty.ids.push(id); redraw(ty);
    const seat = seated(ty, rec); BLK.set(id, propBlock(ty.P.id, seat.x, seat.y, seat.z, seat.ry)); REG.set(id, { id, key: id, placed: true, locked: false, label: ty.P.label + ' · PLACED', box: placeBox(ty, rec), ranges: [] }); }
  const groundAt = (P, x, z) => { const h = H(x, z), w = P.water ? waterAt(x, z) : null; return w != null && w > h ? w : h; };
  let cached = null; try { const c = JSON.parse(localStorage.getItem(LS) || 'null'); cached = c; if (c?.cells) T.replace(c.cells); if (c?.pieces) replacePieces(c.pieces); if (c?.paint) T.replacePaint(c.paint); } catch {}
  let rev = 0, owner = false;
  // [cache-queue] send the saved copy's etag: an unchanged island comes back as { same: true } and the saved copy (already applied) stays
  await ownerReady;
  const sameTerrainOwner=captureInventoryOwner();
  const j = await terrainLoad(cached?.cells && typeof cached.etag === 'string' ? cached.etag : null);
  if(!sameTerrainOwner())return {owner:false};
  if (j?.ok && j.same && cached?.cells) { rev = j.rev | 0; owner = !!j.owner; }
  else if (j?.ok && j.cells) { rev = j.rev | 0; owner = !!j.owner; T.replace(j.cells); replacePieces(j.pieces); T.replacePaint(j.paint); try { localStorage.setItem(LS, JSON.stringify({ rev, etag: typeof j.etag === 'string' ? j.etag : null, cells: j.cells, pieces: j.pieces || {}, paint: j.paint || {} })); } catch {} }
  // Everyone refreshes anchored props and blockers after initial or live ground edits.
  let seatRev = -1;
  function reseatPlaced() {
    if (seatRev === T.rev) return; seatRev = T.rev;
    for (const ty of TYPES.values()) if (groundSeated.has(ty.P.id)) {
      redraw(ty);
      for (const id of ty.ids) {
        const r = seated(ty, PIECES.get(id)); propUnblock(BLK.get(id));
        BLK.set(id, propBlock(ty.P.id, r.x, r.y, r.z, r.ry));
        const it = REG.get(id); if (it) it.box = placeBox(ty, r);
      }
    }
  }
  reseatPlaced(); setInterval(reseatPlaced, 200);
  // A draft is never applied before the actual server grants owner access.
  const confirmedOwner=owner, sameOwner=captureInventoryOwner();
  const saveScope=confirmedOwner?await adminPreferenceScope():null;
  if(confirmedOwner&&!sameOwner())return {owner:false};
  const checkFloorAllowed = owner && !!floorProbe;
  // [build-mode-buildings] ?buildshot=1 forces owner UI for local screenshot harness only
  if (!owner && typeof location !== 'undefined' && /[?&](?:buildshot|shot)=1(?:&|$)/.test(location.search)) owner = true;
  if (!owner) return { owner: false };
  // 2) the owner's build mode
  const ui = Object.assign({ tool: 'level', size: 8, str: 0.5, mat: 'path', prop: 0, rot: 0, grid: true, rwColor: 'red', rwR: 0, rwShow: true }, (() => { try { return JSON.parse(localStorage.getItem(LS_UI) || '{}'); } catch { return {}; } })());
  if ((!checkFloorAllowed && ui.tool === 'floorCheck') || !TOOLS.some(t => t.id === ui.tool)) ui.tool = 'level'; // [v183] a saved SELECT tool falls back to LEVEL while it is hidden
  const keepUi = () => { try { localStorage.setItem(LS_UI, JSON.stringify(ui)); } catch {} };
  let saver=null,on = false, target = null, sampling = false, stroke = null, saveT = 0, ptr = null, pinch = null, multi = false; const sel = new Set();
  // ONE shared history for every tool (BANKSY: 'Add undo button'): cells strokes + piece changes, 60 steps, kept for the session (sessionStorage)
  let undo = [], redo = []; try { const h = JSON.parse(sessionStorage.getItem(HIST) || 'null'); if (h) { undo = h.u.map(dec); redo = h.r.map(dec); } } catch {}
  function enc(e) { return e.k === 'multi' ? { k: 'multi', e: e.e.map(enc) } : (e.k === 'cells' || e.k === 'paint') ? { k: e.k, o: [...e.o], n: [...e.n] } : e; } function dec(e) { return e.k === 'multi' ? { k: 'multi', e: e.e.map(dec) } : (e.k === 'cells' || e.k === 'paint') ? { k: e.k, o: new Map(e.o), n: new Map(e.n) } : e; }
  const keepHist = () => { try { sessionStorage.setItem(HIST, JSON.stringify({ u: undo.slice(-60).map(enc), r: redo.slice(-60).map(enc) })); } catch {} };
  const push = (e) => { undo.push(e); if (undo.length > 60) undo.shift(); redo = []; keepHist(); queueSave(); paint(); };
  const play = (e, back) => { if (e.k === 'multi') { for (const x of back ? [...e.e].reverse() : e.e) play(x, back); return; } if (e.k === 'paint') T.paint([...(back ? e.o : e.n)]); else if (e.k === 'cells') T.set([...(back ? e.o : e.n)]); else for (const [id, b, a] of e.c) setPiece(id, back ? b : a); drawSel(); };
  const css = document.createElement('style'); css.textContent = `
  #te-btn { position: fixed; top: calc(64px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); z-index: 60; display: none; }
  /* [v190] BANKSY: "move the build button to settings": no floating HUD button; owner-only ⚙ SETTINGS entry (#btn-set-build) */
  #btn-set-build.off { opacity: .5; }
  .te-r { font-family: 'Just Another Hand', cursive; border-radius: 50%; border: 3px solid #ffcd77; background: radial-gradient(circle at 35% 30%, #3a2a1a, #161616 70%); color: #ffcd77;
    box-shadow: 0 4px 0 #000, 0 0 0 2px #000 inset; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; touch-action: manipulation; padding: 0; }
  #te-btn.te-r { width: 64px; height: 64px; font-size: 15px; } #te-btn .i { font-size: 26px; line-height: 1; }
  #te-ov { position: fixed; inset: 0; z-index: 55; display: none; touch-action: none; }
  #te-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 61; display: none; padding: 8px 10px calc(10px + env(safe-area-inset-bottom)); background: linear-gradient(transparent, rgba(22,22,22,.92) 30%);
    font-family: 'Just Another Hand', cursive; color: #ffcd77; }
  .pfp-tedit #te-ov, .pfp-tedit #te-bar { display: block; } .pfp-tedit #te-btn { display: none; }
  .pfp-tedit #controls, .pfp-tedit #dk-acts, .pfp-tedit #dk-joy, .pfp-tedit #dk-jump, .pfp-tedit #dk-board-x, .pfp-tedit #dk-safe, .pfp-tedit .dk-acts, .pfp-tedit .dk-safe, .pfp-tedit [class*="joy"], .pfp-tedit [class*="jump"], .pfp-tedit [id*="emote"], .pfp-tedit [class*="emote-btn"], .pfp-tedit [class*="of-"] { display: none !important; }
  #te-bar .row { display: flex; gap: 10px; align-items: center; justify-content: center; flex-wrap: wrap; }
  #te-bar .tool { width: 74px; height: 74px; font-size: 17px; } #te-bar .tool .i { font-size: 30px; line-height: 1; }
  #te-bar .tool.sel { border-color: #fff3c4; box-shadow: 0 0 18px 6px rgba(255,205,119,.85), 0 4px 0 #000; background: radial-gradient(circle at 35% 30%, #fa0d0d, #6a0505 75%); color: #fff; }
  #te-bar .sm { width: 52px; height: 52px; font-size: 13px; } #te-bar .sm .i { font-size: 22px; }
  #te-bar .cancel-preview {min-height:44px;padding:0 12px;border:1px solid #8ad2ef;border-radius:12px;background:#152838;color:#d9f3ff;font:650 12px system-ui;cursor:pointer}
  #te-bar .cancel-preview[hidden] {display:none}
  #te-bar .exit { border-color: #fa0d0d; color: #fff; background: radial-gradient(circle at 35% 30%, #fa0d0d, #5a0000 75%); }
  #te-bar .grp { display: flex; align-items: center; gap: 6px; background: rgba(0,0,0,.45); border: 2px solid #ffcd77; border-radius: 40px; padding: 4px 10px; font-size: 22px; }
  #te-bar .grp b { min-width: 58px; text-align: center; font-size: 26px; color: #fff; }
  #te-bar .pre { font-family: inherit; font-size: 20px; width: 40px; height: 40px; border-radius: 50%; border: 2px solid #ffcd77; background: #161616; color: #ffcd77; }
  #te-bar .pre.sel { background: #ffcd77; color: #161616; }
  #te-bar input[type=range] { width: 130px; height: 28px; accent-color: #fa0d0d; }
  #te-bar .terrain-save-status {text-align:center;color:#ffefb6;font:650 14px system-ui;margin-top:5px;}
  #te-bar .tip { text-align: center; font-size: 20px; margin-top: 4px; color: #fff3c4; text-shadow: 0 2px 0 #000; }
  #te-bar .big { width: 70px; height: 70px; font-size: 16px; border-color: #fff3c4; } #te-bar .big .i { font-size: 28px; } #te-bar .sm[disabled] { opacity: .4; }
  #te-bar .paintrow { display: none; } #te-bar.paint-on .paintrow { display: flex; } #te-bar .sw { width: 56px; height: 56px; font-size: 14px; } #te-bar .sw .i { font-size: 22px; } #te-bar .sw.sel { box-shadow: 0 0 16px 5px rgba(255,205,119,.85), 0 4px 0 #000; border-color: #fff; }
  #te-bar.floor-check-on .brush, #te-bar.floor-check-on .undo, #te-bar.floor-check-on .redo { display:none; }
  #te-bar .floor-check-result { max-width:700px; margin:6px auto; color:#fff3c4; font-size:15px; text-align:center; }
  #te-bar.dock-patch-on .brush { display:none; }
  #te-bar .catrow { display: none; } #te-bar.build-on .catrow { display: flex; } #te-bar.build-on .brush { display: none; } #te-bar .cat { width: 62px; height: 62px; font-size: 14px; } #te-bar .cat .i { font-size: 26px; } #te-bar .cat.sel { box-shadow: 0 0 16px 5px rgba(255,205,119,.85), 0 4px 0 #000; border-color: #fff; background: radial-gradient(circle at 35% 30%, #fa0d0d, #6a0505 75%); color: #fff; }
  #te-bar .selrow { display: none; } #te-bar.sel-on .selrow { display: flex; } #te-bar.sel-on .brush { display: none; }
  #te-chip { position: fixed; z-index: 62; pointer-events: none; font-family: 'Just Another Hand', cursive; font-size: 20px; background: #161616; color: #ffcd77; border: 2px solid #ffcd77; border-radius: 14px; padding: 0 10px; transform: translate(-50%, -130%); display: none; white-space: nowrap; }
  #te-bar .roomrow { display: none; } #te-bar.rooms-on .roomrow { display: flex; } #te-bar.rooms-on .brush, #te-bar.grow-on .brush { display: none; } #te-bar .room-txt { width: 330px; }
  #te-bar .reworkrow { display: none; } #te-bar.rw-on .reworkrow { display: flex; } #te-bar.rw-on .brush { display: none; }
  #te-bar .rwc { width: 46px; height: 46px; font-size: 12px; color: #161616; border-color: #161616; text-shadow: none; } #te-bar .rwc.sel { border-color: #fff; box-shadow: 0 0 14px 5px rgba(255,255,255,.85), 0 4px 0 #000; transform: scale(1.12); }
  #te-bar .rw-note { font-family: inherit; font-size: 22px; width: 240px; height: 40px; border-radius: 12px; border: 2px solid #ffcd77; background: #161616; color: #fff; padding: 0 10px; }
  #te-bar .rwn { font-size: 26px; color: #fff; min-width: 56px; text-align: center; } #te-bar .rwshow.sel { background: radial-gradient(circle at 35% 30%, #23d96b, #0b4a24 75%); color: #fff; }
  #te-rw-tags { position: fixed; inset: 0; z-index: 54; pointer-events: none; overflow: hidden; }
  #te-rw-tags .rwt { position: absolute; transform: translate(-50%, -100%); white-space: nowrap; font-family: 'Just Another Hand', cursive; font-size: 19px; line-height: 1.1; padding: 1px 9px 0; border-radius: 10px; background: rgba(22,22,22,.86); border: 2px solid; color: #fff; text-shadow: 0 1px 0 #000; }
  #te-rw-tags .rwt.sel { font-size: 23px; box-shadow: 0 0 14px 3px rgba(255,255,255,.6); }
  #te-rest { position: fixed; right: 10px; bottom: 210px; z-index: 63; max-height: 40vh; overflow: auto; background: rgba(22,22,22,.95); border: 2px solid #ffcd77; border-radius: 14px; padding: 8px; font-family: 'Just Another Hand', cursive; color: #ffcd77; font-size: 20px; display: none; }
  #te-rest button { font-family: inherit; font-size: 18px; margin-left: 6px; background: #ffcd77; color: #161616; border: 0; border-radius: 8px; }
  /* [build-mode-buildings] numeric transform panel for Blender GLB buildings */
  #te-bxf { position: fixed; right: 10px; top: calc(var(--safe-t, 0px) + 70px); z-index: 64; width: 292px; max-width: calc(100vw - 20px); display: none; background: rgba(14,12,9,.96); border: 2px solid #d9a93c; border-radius: 14px; padding: 8px 10px 10px; color: #f3e3b5; font: 12px system-ui; box-shadow: 0 8px 24px #000a; }
  #te-bxf.on { display: block; } #te-bxf h4 { margin: 0 0 6px; font: 600 11px system-ui; letter-spacing: .12em; color: #d9a93c; }
  #te-bxf .nm { font: 600 13px system-ui; color: #ffcd77; margin-bottom: 6px; word-break: break-word; }
  #te-bxf .g { display: grid; grid-template-columns: 28px 1fr 36px; gap: 4px; align-items: center; margin: 3px 0; }
  #te-bxf .g b { color: #d9a93c; font-size: 11px; } #te-bxf .g input { width: 100%; height: 28px; border-radius: 8px; border: 1px solid #d9a93c; background: #161616; color: #fff; padding: 0 6px; font: 13px ui-monospace, monospace; }
  #te-bxf .g button { height: 28px; border-radius: 8px; border: 1px solid #d9a93c; background: #2a2114; color: #ffcd77; cursor: pointer; font-size: 14px; }
  #te-bxf .row2 { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
  #te-bxf .row2 button { flex: 1 1 40%; min-width: 70px; height: 32px; border-radius: 10px; border: 1px solid #d9a93c; background: #2a2114; color: #ffcd77; cursor: pointer; font: 600 11px system-ui; }
  #te-bxf .row2 button.danger { border-color: #fa0d0d; color: #fa0d0d; }
  #te-bxf .row2 button.sel { background: #23d96b33; border-color: #23d96b; color: #23d96b; }
  #te-bxf button:disabled { opacity: .5; cursor: default; }
  #te-bxf input[aria-invalid=true] { border-color: #ff6659; }
  #te-bxf .draft-tools .row2 { margin-top: 0; }
  #te-bxf .draft-tools { margin-bottom: 6px; }
  @media(max-width:650px),(max-height:680px) { #te-bxf { box-sizing: border-box; max-height: 36vh; max-height: 36dvh; overflow-y: auto; overscroll-behavior: contain; } #te-bxf .draft-tools { position:sticky; top:-8px; z-index:1; background:#100e0a; padding:4px 0; } }
  #te-bxf .hint { margin-top: 6px; font-size: 10px; color: #b9a87a; line-height: 1.35; }
  @media (max-width: 700px) { #te-bar .tool { width: 60px; height: 60px; font-size: 14px; } #te-bar .tool .i { font-size: 24px; } #te-bar input[type=range] { width: 96px; } #te-bar .row { gap: 6px; } #te-bar .row:first-child, #te-bar.build-on .catrow { flex-wrap: nowrap; overflow-x: auto; justify-content: flex-start; scrollbar-width: none; } #te-bar .row > * { flex-shrink: 0; } #te-bar .cat { width: 54px; height: 54px; font-size: 12px; } #te-bar .cat .i { font-size: 22px; } } /* [build-place] phones: tools + catalog scroll sideways (one row each) */`;
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.id = 'te-btn'; btn.className = 'te-r'; btn.title = 'BUILD MODE (owner)'; btn.innerHTML = '<span class="i">🛠️</span>BUILD'; document.body.appendChild(btn);
  const ov = document.createElement('div'); ov.id = 'te-ov'; document.body.appendChild(ov);
  const bar = document.createElement('div'); bar.id = 'te-bar'; document.body.appendChild(bar);
  const r = (cls, ico, label, title = '') => `<button class="te-r ${cls}" title="${title}"><span class="i">${ico}</span>${label}</button>`;
  bar.innerHTML = `<div class="row">${TOOLS.filter(t => checkFloorAllowed || t.id !== "floorCheck").map(t => r('tool" data-t="' + t.id, t.ico, t.label, t.tip)).join('')}
    ${r('sm pick', '🎯', 'PICK', 'LEVEL: sample a height (then tap the ground)')}</div>
    <div class="row paintrow" style="margin-top:6px">${MATS.map(([id, ico, lb, c]) => `<button class="te-r sw" data-p="${id}" title="${lb}" style="background:radial-gradient(circle at 35% 30%, ${c}, #161616 85%)"><span class="i">${ico}</span>${lb}</button>`).join('')}</div>
    <div class="row catrow" style="margin-top:6px">${PROP_CAT.map((c, i) => `<button class="te-r cat" data-c="${i}" title="${c.label}"><span class="i">${c.ico}</span>${c.label}</button>`).join('')}${r('sm prot" data-q="1', '⟲', 'TURN', 'Q')}${r('sm prot" data-q="-1', '⟳', 'TURN', 'E')}${r('sm snap', '#️⃣', 'GRID', 'GRID 1 m + 15° / FREE')}</div>
    <div class="row" id="te-dock-patch" hidden style="margin-top:6px">
      <button class="te-r sm dock-sample">SAMPLE DECK</button><button class="te-r sm dock-turn">ROTATE</button><button class="te-r sm dock-apply" disabled>APPLY PATCH</button><button class="te-r sm dock-cancel">CANCEL</button>
    </div>
    <div class="floor-check-result" hidden role="status" aria-live="polite"></div>
    <div class="row roomrow" style="margin-top:6px">${Object.entries(RG.PRESETS).map(([id, P]) => `<button class="te-r cat" data-room="${id}" title="${P.label}"><span class="i">${P.ico}</span>${P.label}</button>`).join('')}
      <input class="rw-note room-txt" type="text" maxlength="200" placeholder="describe a room: small rum cellar with barrels and a lantern…" autocomplete="off" spellcheck="false">${r('sm roomgo', '✨', 'DESCRIBE', 'build the described room where you point')}</div>
    <div class="row reworkrow" style="margin-top:6px">${RW_COLORS.map(([id, hex, lb]) => `<button class="te-r rwc" data-rwc="${id}" title="${lb} flag" style="background:${hex}">${lb}</button>`).join('')}
      <div class="grp">RADIUS ${RW_PRESETS.map(([v, lb]) => `<button class="pre rwp" data-rwr="${v}" style="width:auto;padding:0 8px;border-radius:20px">${lb}</button>`).join('')}<input type="range" class="rwr" min="0" max="${RW_MAX}" step="1"><b class="rwv"></b></div>
      <input class="rw-note" type="text" maxlength="140" placeholder="note: what to change here…" autocomplete="off" spellcheck="false"><b class="rwn">🚩 0</b>
      ${r('sm rwnew', '➕', 'NEW', 'next tap drops a NEW flag')}${r('sm rwdel', '🗑️', 'DEL FLAG', 'delete the selected flag')}${r('sm rwclear', '🧹', 'CLEAR ALL', 'remove every flag (UNDO brings them back)')}${r('sm rwshow', '👁️', 'IN-GAME', 'show your flags while playing (only you see them)')}</div>
    <div class="row" style="margin-top:8px"><button class="cancel-preview" hidden type="button">Cancel preview · Esc</button>${r('big undo', '↩️', 'UNDO', 'UNDO (Ctrl+Z)')}${r('sm redo', '↪️', 'REDO', 'REDO (Ctrl+Shift+Z / Ctrl+Y)')}
    <span class="row selrow">${r('sm multi', '➕', 'MULTI', 'add to the selection')}${r('sm mv" data-m="-1,0', '⬅️', 'LEFT')}${r('sm mv" data-m="1,0', '➡️', 'RIGHT')}${r('sm mv" data-m="0,1', '⬆️', 'AWAY')}${r('sm mv" data-m="0,-1', '⬇️', 'NEAR')}${r('sm rot" data-r="1', '⟲', 'ROT')}${r('sm rot" data-r="-1', '⟳', 'ROT')}${r('sm del', '🗑️', 'DELETE')}${r('sm rest', '🧺', 'RESTORE')}</span>
    <span class="row brush"><div class="grp">SIZE ${Object.keys(SIZES).map(k => `<button class="pre" data-s="${k}">${k}</button>`).join('')}<input type="range" class="sz" min="1" max="40" step="0.5"><b class="szv"></b></div>
    <div class="grp">STRENGTH <button class="pre sdn">−</button><input type="range" class="st" min="0.1" max="1" step="0.1"><button class="pre sup">+</button></div>
    ${r('sm reset', '♻️', 'RESET', 'RESET AREA: clear edits inside the ring')}</span>${r('sm cols', '🧱', 'COLLISIONS', 'show / add / move / remove collisions')}${r('sm exit', '✖️', 'EXIT')}<button class="cancel-preview terrain-retry" hidden type="button">Retry save</button><button class="cancel-preview terrain-current" hidden type="button">Download current unsaved edits</button><button class="cancel-preview terrain-recover" hidden type="button">Download old draft</button></div><div class="terrain-save-status" role="status" aria-live="polite"></div><div class="tip"></div>`;
  const chip = document.createElement('div'); chip.id = 'te-chip'; document.body.appendChild(chip); const rest = document.createElement('div'); rest.id = 'te-rest'; document.body.appendChild(rest);
  // [build-mode-buildings] numeric BUILDINGS panel (owner-only; only mounts after owner gate above)
  const bxf = document.createElement('div'); bxf.id = 'te-bxf'; bxf.innerHTML = `<h4>🏛 BUILDINGS</h4><div class="nm" data-bxf="name">—</div>
    <div class="draft-tools"><div class="row2"><button type="button" data-ba="apply">✔ APPLY</button><button type="button" data-ba="cancel">Cancel draft</button></div>
    <div class="hint" data-bxf="status" role="status"></div></div>
    ${[['dx','X m'],['dy','Y m'],['dz','Z m'],['ry','YAW °'],['rx','PITCH °'],['rz','ROLL °'],['sx','SCALE']].map(([k,lb]) => `<div class="g"><b>${lb}</b><input data-bf="${k}" type="number" step="any" aria-label="${lb}"><button type="button" data-bs="${k}" title="Snap ${lb}" aria-label="Snap ${lb}">#</button></div>`).join('')}
    <div class="row2"><button type="button" data-ba="reset">↺ DEFAULT</button>
    <button type="button" data-ba="copy">📋 COPY</button><button type="button" data-ba="paste">📥 PASTE</button>
    <button type="button" data-ba="hide" class="danger">👁 HIDE</button><button type="button" data-ba="follow">🧲 COLLISIONS FOLLOW</button></div>`;
  document.body.appendChild(bxf);
  let xfClip = null; const DEG = 180 / Math.PI, RAD = Math.PI / 180;
  const angKeys = new Set(['ry','rx','rz']);
  const draft = new Map();
  let draftTarget = '', draftBaseline = '';
  const draftFields = [...bxf.querySelectorAll('[data-bf]')];
  const draftStatus = bxf.querySelector('[data-bxf=status]');
  const draftApply = bxf.querySelector('[data-ba=apply]');
  const draftCancel = bxf.querySelector('[data-ba=cancel]');
  function fieldNumber(inp) {
    const n = inp.valueAsNumber, k = inp.dataset.bf;
    const limit = angKeys.has(k) ? 401.08 : 200;
    return Number.isFinite(n) && (k === 'sx' ? n >= .25 && n <= 4 : Math.abs(n) <= limit) ? n : null;
  }
  function paintDraft() {
    const invalid = draftFields.some(inp => draft.has(inp.dataset.bf) && fieldNumber(inp) === null);
    for (const inp of draftFields) {
      if (draft.has(inp.dataset.bf) && fieldNumber(inp) === null) inp.setAttribute('aria-invalid', 'true');
      else inp.removeAttribute('aria-invalid');
    }
    draftApply.disabled = invalid || !draft.size;
    draftCancel.disabled = !draft.size;
    const msg = invalid ? 'Enter a valid value (position ±200 m, angle ±401°, scale 0.25–4).' : draft.size ? 'Draft only. Apply saves changed fields to the selected buildings; Cancel discards.' : 'Edit offsets from original placement. Changes only apply when you press Apply; Ctrl+Z undoes.';
    if (draftStatus.textContent !== msg) draftStatus.textContent = msg;
  }
  function rememberDraft(inp) {
    const k = inp.dataset.bf;
    if (inp.value === inp.defaultValue && !inp.validity.badInput) draft.delete(k);
    else draft.set(k, inp.value);
    paintDraft();
  }
  function cancelNumeric() {
    if (!draft.size) return false;
    draft.clear(); fillBxf();
    toast('BUILDING DRAFT DISCARDED');
    return true;
  }
  function applyNumeric() {
    if (!draft.size || draftApply.disabled || !selBuilding()) return;
    const o = {};
    for (const inp of draftFields) {
      const k = inp.dataset.bf; if (!draft.has(k)) continue;
      const n = fieldNumber(inp); if (n === null) return;
      if (k === 'sx') o.sx = o.sy = o.sz = n;
      else o[k] = angKeys.has(k) ? n * RAD : n;
    }
    draft.clear(); setSelAbs(o, true);
  }
  function selBuilding() { const id = [...sel][0]; if (!id) return null; const it = REG.get(id); if (!it?.isObj) return null; return it; }
  function fillBxf() {
    const it = selBuilding(); const show = !!(on && ui.tool === 'select' && it);
    bxf.classList.toggle('on', show);
    if (!show) { draft.clear(); draftTarget = draftBaseline = ''; return; }
    const ids = [...sel].filter(id => REG.get(id)?.isObj && !REG.get(id).placed);
    const target = JSON.stringify(ids);
    const baseline = JSON.stringify(ids.map(id => PIECES.get(id) || null));
    if (draftTarget !== target || draftBaseline !== baseline) draft.clear();
    draftTarget = target; draftBaseline = baseline;
    bxf.querySelector('[data-bxf=name]').textContent = it.label + (sel.size > 1 ? ` (+${sel.size - 1})` : '');
    const ov = PIECES.get(it.id) || {};
    for (const inp of bxf.querySelectorAll('[data-bf]')) {
      const k = inp.dataset.bf; let v = 0;
      if (k === 'sx') v = ov.sx ?? ov.sy ?? ov.sz ?? 1;
      else if (angKeys.has(k)) v = (ov[k] || 0) * DEG;
      else v = ov[k] || 0;
      if (!draft.has(k)) { inp.defaultValue = (+v).toFixed(k === 'sx' ? 3 : 2); inp.value = inp.defaultValue; }
    }
    bxf.querySelector('[data-ba=follow]').classList.toggle('sel', colFollow); paintDraft();
  }
  function setSelAbs(abs, buildingsOnly = false) {
    const c = []; for (const id of sel) { const it = REG.get(id); if (!it || it.placed || (buildingsOnly && !it.isObj)) continue; const b = PIECES.get(id) || null;
      const a = abs.h ? { h: 1 } : cleanBuildOv({ ...(b && !b.h ? b : {}), ...abs });
      if (JSON.stringify(a) === JSON.stringify(b)) continue;
      c.push([id, b, a]); setPiece(id, a); }
    if (!c.length) { fillBxf(); return; }
    push({ k: 'piece', c }); if (abs.h) sel.clear(); drawSel(); fillBxf();
  }
  bxf.addEventListener('pointerdown', (e) => e.stopPropagation());
  for (const ev of ['keydown','keyup','keypress']) bxf.addEventListener(ev, (e) => { if (e.target.dataset.bf) { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Enter') { e.preventDefault(); applyNumeric(); } } });
  bxf.addEventListener('click', (e) => {
    const bs = e.target.closest('[data-bs]'); if (bs) { const inp = bxf.querySelector(`[data-bf="${bs.dataset.bs}"]`); if (!inp) return;
      const step = angKeys.has(bs.dataset.bs) ? 15 : (bs.dataset.bs === 'sx' ? 0.1 : (ui.grid ? 1 : 0.5));
      const n = fieldNumber(inp); if (n === null) return;
      const places = bs.dataset.bs === 'sx' ? 3 : 2;
      const lim = angKeys.has(bs.dataset.bs) ? 401.08 : 200;
      inp.value = Math.max(bs.dataset.bs === 'sx' ? .25 : -lim, Math.min(bs.dataset.bs === 'sx' ? 4 : lim, snapVal(n, step))).toFixed(places); rememberDraft(inp); return; }
    const ba = e.target.closest('[data-ba]'); if (!ba) return;
    const a = ba.dataset.ba;
    if (a === 'apply') applyNumeric();
    else if (a === 'cancel') cancelNumeric();
    else if (a === 'reset') { const c = []; for (const id of sel) { const it = REG.get(id); if (!it || it.placed) continue; const b = PIECES.get(id) || null; c.push([id, b, null]); setPiece(id, null); } if (!c.length) return toast('SELECT A BUILDING FIRST'); push({ k: 'piece', c }); drawSel(); fillBxf(); toast('RESET TO DEFAULT'); }
    else if (a === 'copy') { const it = selBuilding(); if (!it) return toast('SELECT A BUILDING FIRST'); xfClip = copyTransform(PIECES.get(it.id)); toast('TRANSFORM COPIED'); }
    else if (a === 'paste') { if (!xfClip) return toast('NOTHING COPIED'); setSelAbs({ ...xfClip }); }
    else if (a === 'hide') setSelAbs({ h: 1 });
    else if (a === 'follow') { setColFollow(!colFollow); for (const id of sel) { const it = REG.get(id); if (it?.isObj) applyObj(it); } fillBxf(); toast(colFollow ? 'COLLIDERS FOLLOW BUILDINGS' : 'COLLIDERS STAY PUT'); }
  });
  bxf.addEventListener('input', (e) => { if (e.target.dataset.bf) rememberDraft(e.target); });
  const $ = (q) => bar.querySelector(q), tip = $('.tip');
  let dockAnchor = null, dockPending = null, dockHover = null, dockYaw = 0;
  const dockType = PROP_CAT.findIndex(p => p.id === 'dock');
  let floorResult = '';
  function paintFloorCheck() {
    const active = ui.tool === 'floorCheck';
    bar.classList.toggle('floor-check-on', active);
    const el = $('.floor-check-result');
    el.hidden = !active || !floorResult;
    if (active && el.textContent !== floorResult) el.textContent = floorResult;
  }
  const paintDrag=()=>{ $('.cancel-preview').hidden=!bdrag; };
  const paint = () => { bar.classList.toggle('sel-on', ui.tool === 'select'); bar.classList.toggle('build-on', ui.tool === 'build'); bar.classList.toggle('rooms-on', ui.tool === 'rooms'); bar.classList.toggle('grow-on', ui.tool === 'grow'); bar.querySelectorAll('[data-room]').forEach(b => b.classList.toggle('sel', b.dataset.room === ui.room)); bar.querySelectorAll('.cat').forEach(b => b.classList.toggle('sel', +b.dataset.c === ui.prop)); const sn = $('.snap'); sn.lastChild.textContent = ui.grid ? 'GRID' : 'FREE'; sn.classList.toggle('sel', ui.grid); bar.classList.toggle('paint-on', ui.tool === 'paint'); bar.querySelectorAll('.sw').forEach(b => b.classList.toggle('sel', b.dataset.p === ui.mat)); $('.undo').disabled = !undo.length; $('.redo').disabled = !redo.length; $('.multi').classList.toggle('sel', multi); bar.querySelectorAll('.tool').forEach(b => b.classList.toggle('sel', b.dataset.t === ui.tool));
    bar.querySelectorAll('.pre[data-s]').forEach(b => b.classList.toggle('sel', SIZES[b.dataset.s] === ui.size)); $('.sz').value = ui.size; $('.szv').textContent = ui.size + ' m'; $('.st').value = ui.str;
    bar.classList.toggle('rw-on', ui.tool === 'rework'); bar.querySelectorAll('.rwc').forEach(b => b.classList.toggle('sel', b.dataset.rwc === (rwCur()?.color || ui.rwColor)));
    const rr = rwCur() ? rwCur().r : ui.rwR; bar.querySelectorAll('.rwp').forEach(b => b.classList.toggle('sel', +b.dataset.rwr === rr)); $('.rwr').value = rr; $('.rwv').textContent = rr ? rr + ' m' : 'PIN';
    $('.rwn').textContent = '🚩 ' + rwIds().length; const sh = $('.rwshow'); sh.lastChild.textContent = ui.rwShow ? 'IN-GAME ON' : 'IN-GAME OFF'; sh.classList.toggle('sel', !!ui.rwShow); $('.rwdel').disabled = !rwCur(); $('.rwnew').classList.toggle('sel', !selReworkId);
    const t = TOOLS.find(t => t.id === ui.tool); tip.textContent = sampling ? 'tap the ground to pick the LEVEL height' : (t.tip + (ui.tool === 'level' ? ` · target ${target == null ? 'your feet' : target.toFixed(2) + ' m'}` : '')); keepUi(); fillBxf(); paintDock(); paintFloorCheck(); };
  const setSize = (v) => { ui.size = Math.max(1, Math.min(40, Math.round(v * 2) / 2)); paint(); };
  bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
    if(b.classList.contains('terrain-current')){
      const snapshot=confirmedOwner&&sameOwner()?saver?.exportUnsaved():null;
      if(!snapshot){b.hidden=true;return;}
      let url,a;
      try{url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));
        a=document.createElement('a');a.href=url;a.download='pirates-terrain-current-unsaved-edits.json';document.body.append(a);a.click();}
      catch{toast('DOWNLOAD FAILED · KEEP THIS PAGE OPEN');}
      finally{a?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),1000);}
      return;
    }
    if(b.classList.contains('terrain-recover')){if(!legacyRecovery)return;const url=URL.createObjectURL(new Blob([JSON.stringify(legacyRecovery,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='pirates-terrain-unconfirmed-draft.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
    if(b.classList.contains('terrain-retry')){const overwrite=saver?.blocked&&confirm('Another save changed the same terrain. Keep your conflicting edits over the current map? Other changes will be preserved.');if(!saver?.blocked||overwrite)flush(!!overwrite);return;}
    if(b.classList.contains('cancel-preview')){cancelBuildDrag();return;}
    if (b.classList.contains('dock-sample')) { sampleDock(); return; }
    if (b.classList.contains('dock-turn')) { turnDock(1); return; }
    if (b.classList.contains('dock-apply')) { applyDock(); return; }
    if (b.classList.contains('dock-cancel')) { clearDock(); return; }
    if(b.dataset.t){cancelBuildDrag(false);clearDock(false);floorResult='';}
    if (b.dataset.room) ui.room = b.dataset.room; else if (b.classList.contains('roomgo')) describeHere();
    else if (b.dataset.c) ui.prop = +b.dataset.c; else if (b.dataset.q) turn(+b.dataset.q); else if (b.classList.contains('snap')) ui.grid = !ui.grid; else if (b.dataset.p) ui.mat = b.dataset.p; else if (b.dataset.t) { ui.tool = b.dataset.t; sampling = false; } else if (b.dataset.s) setSize(SIZES[b.dataset.s]);
    else if (b.classList.contains('sdn')) ui.str = Math.max(0.1, +(ui.str - 0.1).toFixed(1)); else if (b.classList.contains('sup')) ui.str = Math.min(1, +(ui.str + 0.1).toFixed(1));
    else if (b.dataset.rwc) rwSetColor(b.dataset.rwc); else if (b.dataset.rwr != null) rwSetR(+b.dataset.rwr, true); else if (b.classList.contains('rwnew')) { selReworkId = null; rwSync(); } else if (b.classList.contains('rwdel')) rwDelete(); else if (b.classList.contains('rwclear')) rwClear(); else if (b.classList.contains('rwshow')) { ui.rwShow = !ui.rwShow; rwDraw(); }
    else if (b.classList.contains('pick')) { ui.tool = 'level'; sampling = true; } else if (b.classList.contains('undo')) doUndo(); else if (b.classList.contains('redo')) doRedo(); else if (b.classList.contains('multi')) multi = !multi; else if (b.dataset.m) moveSel(...b.dataset.m.split(',').map(Number)); else if (b.dataset.r) editSel({ ry: +b.dataset.r * Math.PI / 12 }); else if (b.classList.contains('del')) delSel(); else if (b.classList.contains('rest')) showRestore(); else if (b.classList.contains('reset')) resetArea(); else if (b.classList.contains('exit')) setOn(false);
    paint(); });
  { const rt = $('.room-txt'); for (const ev of ['keydown', 'keyup', 'keypress']) rt.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Enter') { rt.blur(); describeHere(); } if (ev === 'keydown' && e.key === 'Escape') rt.blur(); }); rt.addEventListener('pointerdown', (e) => e.stopPropagation()); }
  $('.rwr').addEventListener('input', (e) => rwSetR(+e.target.value, false)); $('.rwr').addEventListener('change', () => rwCommit());
  { const nt = $('.rw-note'); for (const ev of ['keydown', 'keyup', 'keypress']) nt.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && (e.key === 'Enter' || e.key === 'Escape')) nt.blur(); }); // typing a note never walks / shoots / opens menus
    nt.addEventListener('pointerdown', (e) => e.stopPropagation()); nt.addEventListener('input', () => { const v = nt.value.slice(0, 140); ui.rwNote = v; if (rwCur()) rwEdit({ note: v }); }); nt.addEventListener('change', () => rwCommit()); }
  $('.sz').addEventListener('input', (e) => setSize(+e.target.value)); $('.st').addEventListener('input', (e) => { ui.str = +e.target.value; paint(); });
  // [v365 BANKSY t1942u] 🧱 COLLISIONS moved here from the Admin Menu: the same editor (js/adminWorld.js), mounted in a Build Mode panel
  const colP = document.createElement('div'); colP.id = 'pfp-te-cols'; document.body.appendChild(colP); let colOn = false;
  import('../adminWorld.js').then(m => { const c = document.createElement('style'); c.textContent = m.WORLD_CSS.replaceAll('#pfp-admin', '#pfp-te-cols') + `
  #pfp-te-cols{position:fixed;left:10px;top:calc(var(--safe-t,0px) + 64px);z-index:64;width:330px;max-width:calc(100vw - 20px);max-height:calc(100vh - 260px);overflow:auto;display:none;background:rgba(14,12,9,.96);border:2px solid #d9a93c;border-radius:14px;padding:4px 8px 8px;color:#f3e3b5;font:12px system-ui}
  #pfp-te-cols.on{display:block} #pfp-te-cols h4{margin:6px 0 4px;font:600 11px system-ui;letter-spacing:.14em;color:#d9a93c;display:flex;justify-content:space-between;align-items:center}`; document.head.appendChild(c); }).catch(() => {});
  const WA = () => window.PFP_WORLD_ADMIN?.() || null;
  function setCols(v) { const w = WA(); if(!v)w?.leaveCollisionEdit?.(); if (v && !w) { toast?.('COLLISIONS NEED THE OWNER ADMIN TOOLS (STILL LOADING)'); return; } colOn = !!v; if (colOn) { cancelBuildDrag(false); clearDock(false); endStroke(); } ov.style.pointerEvents = colOn ? 'none' : ''; if (colOn && !colP.dataset.m) { w.mountCols(colP); colP.dataset.m = '1'; } colP.classList.toggle('on', colOn); bar.querySelector('.cols')?.classList.toggle('sel', colOn); if (colOn) w.paint(); }
  bar.addEventListener('click', (e) => { if (e.target.closest('.cols')) { e.stopImmediatePropagation(); setCols(!colOn); } }, true);
  colP.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b?.dataset.w) WA()?.click(b); });
  for (const ev of ['input', 'change']) colP.addEventListener(ev, (e) => { if (e.target.dataset.wi || e.target.dataset.wf) WA()?.input(e.target, ev === 'change'); });
  for (const ev of ['keydown', 'keyup', 'keypress']) colP.addEventListener(ev, (e) => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });
  colP.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', () => setOn(true));
  addEventListener('keydown', (e) => { if (on && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); if (!WA()?.cancelRemoval?.()&&!WA()?.cancelDrag?.()&&!cancelBuildDrag()&&!cancelNumeric()&&!clearDock()) setOn(false); } }, true); // [v190] Esc in build mode = EXIT only (not also ⚙ settings)
  { const pz = document.querySelector('#pause .panel'), res = document.getElementById('btn-resume'); if (pz) { const sb = document.createElement('button'); sb.id = 'btn-set-build'; sb.type = 'button'; sb.className = 'ghost'; sb.textContent = '🛠️ BUILD MODE';
      pz.insertBefore(sb, res || null); const sync = () => { const ok = document.documentElement.classList.contains('pfp-onfoot'); sb.classList.toggle('off', !ok); sb.title = ok ? 'owner build mode (EXIT / Esc to leave)' : 'go ashore first'; };
      new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); sync();
      sb.addEventListener('click', () => { if (!document.documentElement.classList.contains('pfp-onfoot')) { toast('GO ASHORE FIRST, THEN OPEN BUILD MODE'); return; }
        if (!document.getElementById('pause').classList.contains('hidden')) res?.click(); document.getElementById('pause').classList.add('hidden'); setOn(true); }); } }
  function setOn(v) { if(!v){cancelBuildDrag(false);clearDock(false);endStroke();rwCommit();floorResult='';} on = v; live.on = v; if (v) scan(); rwDraw(); document.documentElement.classList.toggle('pfp-tedit', v); ring.visible = grid.visible = false; if (ghost) ghost.visible = false; if (!v) { sel.clear(); drawSel(); rest.style.display = 'none'; if (saver?.dirty || saveT) flush(); if (colOn) setCols(false); } paint(); }
  // ring + height grid preview (in the foot island's frame: footRoot's parent)
  const frame = footRoot.parent || footRoot, N = 64, GN = 9;
  const ring = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)), new THREE.LineBasicMaterial({ color: 0xffcd77, depthTest: false, transparent: true }));
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(GN * (GN - 1) * 2 * 2 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xfa0d0d, depthTest: false, transparent: true, opacity: 0.6 }));
  ring.renderOrder = grid.renderOrder = 999; ring.frustumCulled = grid.frustumCulled = false; ring.visible = grid.visible = false; frame.add(ring, grid);
  let hit = null; const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2();
  function buildRay(cx, cy) { const R = canvas.getBoundingClientRect(); ndc.set(((cx - R.left) / R.width) * 2 - 1, -((cy - R.top) / R.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    frame.updateWorldMatrix(true, false); inv.copy(frame.matrixWorld).invert(); const o = ray.ray.origin.clone().applyMatrix4(inv), d = ray.ray.direction.clone().transformDirection(inv);
    return { o, d }; }
  const floorRay = new THREE.Raycaster();
  const _floorInst = new THREE.Matrix4(), _floorWorld = new THREE.Matrix4(), _floorNormal = new THREE.Matrix3();
  function inspectFloor(cx, cy) {
    if (!checkFloorAllowed || !floorProbe?.root) { floorResult = 'Floor information is unavailable here.'; paintFloorCheck(); return; }
    buildRay(cx,cy); floorRay.ray.copy(ray.ray); floorRay.far = 150;
    const list=[];
    floorProbe.root.traverseVisible(m => {
      if (!m.isMesh || !m.material || m === ring || m === grid) return;
      const tags = /outline|water|foam|wave|sky|sea_?surface|shadow|debug|preview|hitbox/i;
      for (let n=m; n && n!==floorProbe.root; n=n.parent) {
        if (tags.test(n.name) || n===ghost || n===pgRoot || n===rwRoot || n===rwGhost) return;
      }
      list.push(m);
    });
    const hit = floorRay.intersectObjects(list,false).find(h => {
      const mat = Array.isArray(h.object.material) ? h.object.material[h.face?.materialIndex] : h.object.material;
      return h.face && mat?.visible && (mat.opacity ?? 1) >= 0.7 && !mat.wireframe;
    });
    if (!hit) { floorResult = 'No solid surface targeted. Aim at a visible floor, deck or patch of ground.'; paintFloorCheck(); return; }
    const {x,y,z}=hit.point; const deck = floorProbe.deckAt(x,z), ground = floorProbe.ground(x,z);
    const water = floorProbe.water(x,z), stand = floorProbe.stand(x,z);
    const wet = Number.isFinite(water) && water-ground > floorProbe.swimDepth;
    _floorWorld.copy(hit.object.matrixWorld);
    if (hit.object.isInstancedMesh && hit.instanceId !== undefined) {
      hit.object.getMatrixAt(hit.instanceId,_floorInst); _floorWorld.multiply(_floorInst);
    }
    const up = hit.face.normal.clone().applyNormalMatrix(_floorNormal.getNormalMatrix(_floorWorld)).y;
    const fmt = v => `${v.toFixed(2)} m`;
    let label;
    if (up < .58) label = 'Steep face / wall, not a floor. Aim at the top surface.';
    else if (wet && y <= water+.12) label = 'Underwater bottom. This point is for swimming, not walking.';
    else if (wet || y-stand > .3) label = 'No support at the visible height. A player can drop here.';
    else if (stand-y > .3) label = 'Another walking layer is above this visible surface.';
    else if (floorProbe.blocked(x,z)) label = 'Floor height matches, but a collision blocks this point.';
    else label = 'Walkable support matches at this point.';
    floorResult = `${label} Visible ${fmt(y)} · ${wet ? 'swim feet' : 'walk surface'} ${fmt(stand)}${Number.isFinite(deck) ? ' · registered dock '+fmt(deck) : ''}`;
    paintFloorCheck();
  }
  function pick(cx, cy) { const { o, d } = buildRay(cx, cy);
    let t = 0, prev = null; for (let k = 0; k < 400; k++) { const p = o.clone().addScaledVector(d, t), h = H(p.x, p.z); if (p.y <= h) { if (!prev) return null; let a = t - 1.5, b = t; for (let m = 0; m < 8; m++) { const c = (a + b) / 2, q = o.clone().addScaledVector(d, c); if (q.y <= H(q.x, q.z)) b = c; else a = c; } const q = o.clone().addScaledVector(d, b); return { x: q.x, z: q.z, y: H(q.x, q.z) }; } prev = p; t += 1.5; if (t > 600) break; } return null; }
  function drawRing() { if (!hit) { ring.visible = grid.visible = false; return; } const P = ring.geometry.attributes.position, s = ui.size;
    for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, x = hit.x + Math.cos(a) * s, z = hit.z + Math.sin(a) * s; P.setXYZ(k, x, H(x, z) + 0.08, z); } P.needsUpdate = true;
    const Q = grid.geometry.attributes.position; let n = 0; const ty = ui.tool === 'level' ? target : null;
    for (let a = 0; a < GN; a++) for (let b = 0; b < GN - 1; b++) for (const [u0, v0, u1, v1] of [[a, b, a, b + 1], [b, a, b + 1, a]]) { const X = (u) => hit.x + (u / (GN - 1) * 2 - 1) * s * 0.7, Z = (v) => hit.z + (v / (GN - 1) * 2 - 1) * s * 0.7;
      const y = (x, z) => (ty != null ? ty : H(x, z)) + 0.1; Q.setXYZ(n++, X(u0), y(X(u0), Z(v0)), Z(v0)); Q.setXYZ(n++, X(u1), y(X(u1), Z(v1)), Z(v1)); }
    Q.needsUpdate = true; ring.visible = grid.visible = true; grid.material.color.set(ty != null ? 0x67e8f9 : 0xfa0d0d); }
  // the brush: falloff-weighted cell updates, one undo record per stroke
  function apply(dt) { if (!hit || !stroke) return; const s = ui.size, [ci, cj] = T.cell(hit.x, hit.z), R = Math.ceil(s / T.G) + 1, k = Math.min(1, ui.str * dt * 4), ch = [];
    if (ui.tool === 'paint') { const L = T.LAYERS[ui.mat] ?? 6, pc = [];
      for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i > T.NX || j > T.NZ) continue; const d = Math.hypot(T.X0 + i * T.G - hit.x, T.Z0 + j * T.G - hit.z); if (d > s) continue;
        const w = 0.5 + 0.5 * Math.cos(Math.PI * d / s), q = T.IDX(i, j), cur = T.paintMap.get(q) || null, base = cur && cur[0] === L ? cur[1] : 0, nv = Math.min(1, Math.round((base + k * 2.5 * w) * 100) / 100);
        if (cur && cur[0] === L && nv <= cur[1]) continue; if (!stroke.oldP.has(q)) stroke.oldP.set(q, cur); pc.push([q, [L, nv]]); }
      if (pc.length) T.paint(pc); return; }
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i > T.NX || j > T.NZ) continue;
      const x = T.X0 + i * T.G, z = T.Z0 + j * T.G, d = Math.hypot(x - hit.x, z - hit.z); if (d > s) continue; const w = 0.5 + 0.5 * Math.cos(Math.PI * d / s), q = T.IDX(i, j);
      const cur = T.brushHeight(q); let nv = cur;
      if (ui.tool === 'raise') nv = cur + 1.5 * k * w; else if (ui.tool === 'lower') nv = cur - 1.5 * k * w;
      else if (ui.tool === 'flatten') nv = cur + (stroke.y - cur) * Math.min(1, k * 2 * w);
      else if (ui.tool === 'level') nv = cur + ((target ?? stroke.feet) - cur) * Math.min(1, k * 2 * w);
      else { let a = 0, c = 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qq = T.IDX(Math.min(T.NX, Math.max(0, i + di)), Math.min(T.NZ, Math.max(0, j + dj))); a += T.brushHeight(qq); c++; } nv = cur + (a / c - cur) * Math.min(1, k * 1.5 * w); }
      if (Math.abs(nv - cur) < 0.002) continue; if (!stroke.old.has(q)) stroke.old.set(q, T.delta.get(q) || 0); ch.push([q, T.brushDelta(q,nv)]); }
    if (ch.length) T.set(ch); }
  function endStroke() { if (stroke && stroke.old.size) { const n = new Map(); for (const q of stroke.old.keys()) n.set(q, T.delta.get(q) || 0); push({ k: 'cells', o: stroke.old, n }); }
    if (stroke && stroke.oldP.size) { const n = new Map(); for (const q of stroke.oldP.keys()) n.set(q, T.paintMap.get(q) || null); push({ k: 'paint', o: stroke.oldP, n }); } stroke = null; }
  function doUndo() { if(WA()?.cancelDrag?.()||cancelBuildDrag()||clearDock())return; const e = undo.pop(); if (!e) { toast('NOTHING TO UNDO'); return; } play(e, true); redo.push(e); keepHist(); queueSave(); paint(); }
  function doRedo() { if(WA()?.cancelDrag?.()||cancelBuildDrag())return; const e = redo.pop(); if (!e) { toast('NOTHING TO REDO'); return; } play(e, false); undo.push(e); keepHist(); queueSave(); paint(); }
  // SELECT: built-in pieces (Kit items, trees / rocks); locked = gameplay-critical (doors, shops, berths, guns, spawns, big merged buildings)
  const helpers = new Map(), selRay = new THREE.Raycaster();
  function drawSel() { for (const [id, h] of helpers) if (!sel.has(id)) { frame.remove(h); h.geometry.dispose(); h.material.dispose(); helpers.delete(id); }
    for (const id of [...sel]) { if (!REG.has(id)) sel.delete(id); } for (const id of sel) { const it = REG.get(id); if (!it) continue; let h = helpers.get(id); const ov = it.placed ? {} : PIECES.get(id) || {}; const b = it.box.clone().translate(new THREE.Vector3(ov.dx || 0, ov.dy || 0, ov.dz || 0));
      if (!h) { h = new THREE.Box3Helper(b, 0xffcd77); h.material.depthTest = false; h.renderOrder = 999; frame.add(h); helpers.set(id, h); } else h.box.copy(b); }
    const first = [...sel][0], it = first && REG.get(first); if (!it || !on) { chip.style.display = 'none'; fillBxf(); return; }
    chip.textContent = (it.placed ? 'PROP · ' : 'BUILDING / PIECE · ') + it.label + (sel.size > 1 ? ` (+${sel.size - 1})` : ''); chip.className = ''; chip.style.display = 'block'; chip.dataset.id = first; fillBxf(); }
  // [v335] everything under the pointer, nearest first: placed props, object units (walk up to the unit), merged hill ranges, Kit items; the ground in front stops it
  const shown = (o) => { for (let x = o; x && x !== footRoot; x = x.parent) if (!x.visible) return false; return true; };
  function findPiece(cx, cy) { const R = canvas.getBoundingClientRect(); ndc.set(((cx - R.left) / R.width) * 2 - 1, -((cy - R.top) / R.height) * 2 + 1); selRay.setFromCamera(ndc, camera);
    for (const h of selRay.intersectObject(footRoot, true)) { const o = h.object; if (o.userData.outline || !shown(o)) continue;
      if (o.userData.placed) { const it = h.instanceId != null && REG.get(o.userData.placed.ids[h.instanceId]); if (it) return { it, h }; continue; }
      const vi = h.face ? h.face.a : -1;
      if (o.userData.unitRanges) { const u = o.userData.unitRanges.find(([a, n, id]) => vi >= a && vi < a + n && !PIECES.get(id)?.h); if (u && REG.get(u[2])) return { it: REG.get(u[2]), h }; }
      let x = o; while (x && x !== footRoot && !x.userData.editId) x = x.parent; if (x?.userData?.editId && REG.get(x.userData.editId)) return { it: REG.get(x.userData.editId), h };
      if (o.userData.kitItems instanceof Map) { for (const it of o.userData.kitItems.values()) { if (PIECES.get(it.id)?.h) continue; if (it.ranges.some(([m, a, n]) => m === o && vi >= a && vi < a + n)) return { it, h }; } }
      if (/^chunk_/.test(o.name)) return { it: null, h }; }
    return null; }
  function pickPiece(cx, cy, add) { const f = findPiece(cx, cy), found = f?.it || null;
    if (!add) sel.clear(); if (found) { if (add && sel.has(found.id)) sel.delete(found.id); else sel.add(found.id); } drawSel();
    if (!found) toast('NOTHING SELECTABLE THERE'); return found; }
  function editSel(d) { const c = []; for (const id of sel) { const it = REG.get(id); if (!it) continue; const b = PIECES.get(id) || null;
      if (it.placed) { const a = d.h ? null : { ...b, x: b.x + (d.dx || 0), z: b.z + (d.dz || 0), ry: (b.ry || 0) + (d.ry || 0) }; if (a) a.y = groundAt(PROP_CAT[a.t], a.x, a.z); c.push([id, b, a]); setPiece(id, a); continue; }
      const a = d.h ? { h: 1 } : { ...(b && !b.h ? b : {}), dx: (b?.dx || 0) + (d.dx || 0), dy: (b?.dy || 0) + (d.dy || 0), dz: (b?.dz || 0) + (d.dz || 0), ry: (b?.ry || 0) + (d.ry || 0), rx: (b?.rx || 0) + (d.rx || 0), rz: (b?.rz || 0) + (d.rz || 0) };
      if (d.sx != null) a.sx = d.sx; if (d.sy != null) a.sy = d.sy; if (d.sz != null) a.sz = d.sz;
      // absolute overrides from BUILDINGS panel (setSelAbs) pass full dx/dy/... via d._abs
      const fin = d._abs ? cleanBuildOv({ ...(b && !b.h ? b : {}), ...d._abs }) : a;
      c.push([id, b, fin]); setPiece(id, fin); }
    if (!c.length) { toast('SELECT A PIECE FIRST'); return; } push({ k: 'piece', c }); if (d.h) sel.clear(); drawSel(); }
  function moveSel(sx, sz) { const f = new THREE.Vector3(); camera.getWorldDirection(f); frame.updateWorldMatrix(true, false); f.transformDirection(inv.copy(frame.matrixWorld).invert()); f.y = 0; f.normalize(); const rt = new THREE.Vector3(-f.z, 0, f.x), st = 0.5;
    editSel({ dx: (rt.x * sx + f.x * sz) * st, dz: (rt.z * sx + f.z * sz) * st }); }
  function delSel() { editSel({ h: 1 }); }
  function showRestore() { const hid = [...PIECES].filter(([, v]) => v.h); if (rest.style.display === 'block' || !hid.length) { rest.style.display = 'none'; if (!hid.length) toast('NOTHING DELETED'); return; }
    rest.innerHTML = '<b>RESTORE DELETED</b><br>' + hid.map(([id]) => `<div>${REG.get(id)?.label || id}<button data-id="${id}">RESTORE</button></div>`).join(''); rest.style.display = 'block'; }
  rest.addEventListener('click', (e) => { const id = e.target.dataset?.id; if (!id) return; const b = PIECES.get(id) || null; setPiece(id, null); push({ k: 'piece', c: [[id, b, null]] }); showRestore(); showRestore(); });
  function resetArea() { if (!hit) { toast('POINT THE RING AT THE GROUND FIRST'); return; } const old = new Map(), ch = [];
    for (const [q, d] of T.delta) { const i = q % (T.NX + 1), j = (q - i) / (T.NX + 1); if (Math.hypot(T.X0 + i * T.G - hit.x, T.Z0 + j * T.G - hit.z) <= ui.size) { old.set(q, d); ch.push([q, 0]); } }
    const oldP = new Map(), chP = []; for (const [q, v] of T.paintMap) { const i = q % (T.NX + 1), j = (q - i) / (T.NX + 1); if (Math.hypot(T.X0 + i * T.G - hit.x, T.Z0 + j * T.G - hit.z) <= ui.size) { oldP.set(q, v); chP.push([q, null]); } }
    if (!ch.length && !chP.length) { toast('NO EDITS IN THE RING'); return; } if (ch.length) T.set(ch); if (chP.length) T.paint(chP);
    push({ k: 'multi', e: [{ k: 'cells', o: old, n: new Map(ch) }, { k: 'paint', o: oldP, n: new Map(chP) }] }); toast(`RESET ${ch.length + chP.length} CELLS`); }
  // BUILD: ghost preview (see-through copy of the template) under the pointer; tap places it (one undo step), Q / E turn
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.45, depthWrite: false }); let ghost = null, ghostT = -1;
  const turn = (q) => { ui.rot = ((ui.rot || 0) + q * (ui.grid ? Math.PI / 12 : Math.PI / 36)) % (Math.PI * 2); paint(); };
  function snapAt(h) { const P = PROP_CAT[ui.prop], x = ui.grid ? Math.round(h.x) : h.x, z = ui.grid ? Math.round(h.z) : h.z; return { t: ui.prop, x: +x.toFixed(2), y: +groundAt(P, x, z).toFixed(2), z: +z.toFixed(2), ry: +(ui.rot || 0).toFixed(3) }; }
  function drawGhost() { const show = on && ui.tool === 'build' && hit; if (ghostT !== ui.prop) { if (ghost) frame.remove(ghost); ghost = new THREE.Group(); for (const o of typeOf(ui.prop).parts) if (!o.userData.outline) ghost.add(new THREE.Mesh(o.geometry, ghostMat)); ghost.renderOrder = 998; frame.add(ghost); ghostT = ui.prop; }
    ghost.visible = !!show; if (!show) return; const r = snapAt(hit); ghost.position.set(r.x, r.y, r.z); ghost.rotation.set(0, r.ry, 0); }
  function placeHere() { if (!hit) { toast('POINT AT THE GROUND FIRST'); return; } if ([...PIECES.keys()].filter(k => k[0] === '+').length >= 2000) { toast('PLACE LIMIT 2000'); return; }
    const id = '+' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), rec = snapAt(hit); setPiece(id, rec); push({ k: 'piece', c: [[id, null, rec]] }); }

  // ===== [sims-build t2071u-t2075u] drag-build lines / areas, room presets, describe-a-room, grow a room, drag-move =====
  // Every result is ordinary placed pieces ('+id' { t, x, y, z, ry }), so it saves through terrain_put for every player (owner-only, server-checked).
  const PG = [], pgMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.38, depthWrite: false }), pgBad = new THREE.MeshBasicMaterial({ color: 0xfa0d0d, transparent: true, opacity: 0.4, depthWrite: false });
  const pgRoot = new THREE.Group(); pgRoot.name = 'build_preview'; pgRoot.renderOrder = 998; frame.add(pgRoot);
  function preview(recs, bad = false) { for (let i = 0; i < Math.max(recs.length, PG.length); i++) { let g = PG[i]; const r = recs[i];
      if (!r) { if (g) g.visible = false; continue; }
      if (!g || g.userData.t !== r.t || g.userData.bad !== bad) { if (g) pgRoot.remove(g); g = new THREE.Group(); g.userData.t = r.t; g.userData.bad = bad; for (const o of typeOf(r.t).parts) if (!o.userData.outline) g.add(new THREE.Mesh(o.geometry, bad ? pgBad : pgMat)); pgRoot.add(g); PG[i] = g; }
      g.visible = true; g.position.set(r.x, r.y, r.z); g.rotation.set(0, r.ry || 0, 0); }
    if (PG.length > 400) { for (const g of PG.splice(400)) pgRoot.remove(g); } }
  const newId = () => '+' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const placedN = () => { let n = 0; for (const k of PIECES.keys()) if (k[0] === '+') n++; return n; };
  function commit(ch, msg) { // ch = { add: [recs], del: [ids], move: [[id, rec]] } -> one undo step
    const add = ch.add || [], del = ch.del || [], move = ch.move || []; if (placedN() + add.length - del.length > 2000) { toast('PLACE LIMIT 2000'); return false; }
    const c = []; for (const id of del) { const b = PIECES.get(id); if (!b) continue; c.push([id, b, null]); setPiece(id, null); }
    for (const [id, a] of move) { const b = PIECES.get(id); if (!b) continue; c.push([id, b, a]); setPiece(id, a); }
    for (const a of add) { const id = newId(); c.push([id, null, a]); setPiece(id, a); }
    if (!c.length) return false; push({ k: 'piece', c }); if (msg) toast(msg); return true; }
  // Use the existing DOCK piece and its author-validated save format. PLANK FLOOR is decorative.
  const dockRise = 0.70;
  function paintDock() {
    bar.classList.toggle('dock-patch-on', ui.tool === 'dockPatch');
    $('.dock-turn').disabled = !dockAnchor || !!dockPending;
    $('#te-dock-patch').hidden = ui.tool !== 'dockPatch';
    $('#te-dock-patch').style.display = ui.tool === 'dockPatch' ? 'flex' : 'none';
    $('.dock-apply').disabled = !dockPending;
    if (ui.tool === 'dockPatch') tip.textContent = dockAnchor
      ? `6 × 8 m timber · deck height ${dockAnchor.y.toFixed(2)} m · ${dockPending ? 'preview locked: apply or cancel' : 'aim next to the deck, then tap to lock a preview'}`
      : 'Stand on the intact dock, then sample its height';
  }
  function clearDock(repaint = true) {
    const active = !!dockAnchor || !!dockPending;
    if (!active) return false;
    dockAnchor = dockPending = dockHover = null; preview([]); if (repaint) paintDock(); return true;
  }
  function sampleDock() {
    const W = walker.w, F = W?.active && !W.ride && !W.body?.swim && harborToFoot?.(W.x, W.z);
    const y = F ? authoredDeckAt?.(...F) : null;
    if (!Number.isFinite(y) || !Number.isFinite(W.y) || Math.abs(W.y-y) > 0.30) { toast('STAND ON AN INTACT DOCK DECK TO SAMPLE IT'); return; }
    clearDock(false); dockYaw = 0; dockAnchor = { x: F[0], z: F[1], y }; paintDock();
  }
  function turnDock(q) {
    if (!dockAnchor || dockPending) return;
    dockYaw = (dockYaw + q*Math.PI/12)%(Math.PI*2); if (ptr) aimDock(...ptr);
  }
  function dockAtPointer(cx, cy) {
    if (!dockAnchor || dockType < 0) return null;
    const { o, d } = buildRay(cx, cy);
    if (d.y >= -0.01) return null;
    const u = (dockAnchor.y - o.y) / d.y;
    if (!(u > 0 && u < 150)) return null;
    const x = +(o.x + d.x*u).toFixed(2), z = +(o.z + d.z*u).toFixed(2);
    if (Math.hypot(x-dockAnchor.x,z-dockAnchor.z)>10) return null;
    const ry = +dockYaw.toFixed(3), c = Math.cos(ry), s = Math.sin(ry);
    const y = +(dockAnchor.y - dockRise + 0.02).toFixed(2); // small non-coplanar overlap at the join
    const rec = { t: dockType, x, y, z, ry };
    let support = false, bad = false;
    // Test inset footprint and require real overlap with intact deck, not merely a nearby sample.
    for (const ax of [-2.7, -1.35, 0, 1.35, 2.7]) for (const az of [-3.7, -1.85, 0, 1.85, 3.7]) {
      const px=x+ax*c+az*s, pz=z+az*c-ax*s, dy=authoredDeckAt(px,pz);
      if (H(px,pz) > dockAnchor.y + 0.08 || (Number.isFinite(dy) && Math.abs(dy-dockAnchor.y)>0.08)) bad = true;
      if (Number.isFinite(dy) && Math.abs(dy-dockAnchor.y)<=0.08) support = true;
    }
    const stocked = [...PIECES.values()].some(p => p.t === dockType && Math.hypot(p.x-x,p.z-z)<1);
    return { rec, bad: bad || !support || stocked || Number.isFinite(authoredDeckAt(x,z)) };
  }
  function aimDock(cx, cy, lock = false) {
    if (dockPending) return;
    dockHover = dockAtPointer(cx,cy);
    preview(dockHover ? [dockHover.rec] : [], !!dockHover?.bad);
    if (!lock) return;
    if (!dockHover || dockHover.bad) { toast(dockAnchor ? 'OVERLAP THE INTACT DECK EDGE WITH THIS PATCH' : 'SAMPLE THE INTACT DECK FIRST'); return; }
    dockPending = dockHover.rec; paintDock();
  }
  function applyDock() {
    if (ui.tool !== 'dockPatch' || !dockPending) return;
    if (commit({ add: [dockPending] }, 'DOCK PATCH PLACED · UNDO TO REMOVE')) clearDock();
  }
  const groundRect = (R) => { let y = -1e9; for (const [x, z] of [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1], [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2]]) y = Math.max(y, H(x, z)); return +y.toFixed(2); };
  function doorSide(R) { const W = walker.w, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2; const px = Number.isFinite(W?.x) ? W.x : cx, pz = Number.isFinite(W?.z) ? W.z : cz - 10; // the side facing you
    const dx = px - cx, dz = pz - cz; return Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? 'w' : 'e') : (dz < 0 ? 's' : 'n'); }
  const P2 = (h) => ({ x: h.x, z: h.z });
  let bdrag = null; // { kind: 'line' | 'area' | 'room' | 'move' | 'grow', a, b, ... }
  function dragRecs(d) { if (!d?.b) return [];
    if (d.kind === 'room') { const R0 = RG.rectOf(d.a, d.b), y = groundRect(R0); return RG.room(PROP_CAT, ui.room || 'tavern', d.a, d.b, y, doorSide(R0)).pieces; }
    const P = PROP_CAT[ui.prop], gfn = (x, z) => +groundAt(P, x, z).toFixed(2);
    if (d.kind === 'line') return RG.lineOf(PROP_CAT, P.id, P2(d.a), P2(d.b), P.shell ? groundRect(RG.rectOf(d.a, d.b)) : null, gfn);
    return RG.areaOf(PROP_CAT, P.id, P2(d.a), P2(d.b), groundRect(RG.rectOf(d.a, d.b)), gfn); }
  async function describeHere() { const txt = $('.room-txt').value.trim(); if (!txt) { toast('TYPE A ROOM FIRST, E.G. "SMALL RUM CELLAR WITH BARRELS"'); return; }
    const at = hit || (Number.isFinite(walker.w?.x) ? { x: walker.w.x + 8, z: walker.w.z } : null); if (!at) { toast('POINT AT THE GROUND FIRST'); return; }
    const D = RG.describe(txt), R0 = RG.rectOf({ x: at.x - D.w / 2, z: at.z - D.d / 2 }, { x: at.x + D.w / 2, z: at.z + D.d / 2 }), y = groundRect(R0), door = doorSide(R0);
    let recs = null, src = 'server'; const r = await roomGenApi(txt, { x: +at.x.toFixed(2), z: +at.z.toFixed(2) }, y, door).catch(() => null);
    if (r?.ok && Array.isArray(r.pieces)) recs = r.pieces.map((p) => { const t = PROP_CAT.findIndex((c) => c.id === p.id); return t < 0 ? null : { t, x: +p.x, y: +p.y, z: +p.z, ry: +p.ry || 0 }; }).filter(Boolean);
    if (!recs) { src = 'local'; recs = RG.describedRoom(PROP_CAT, txt, at, y, door).pieces; }
    if (commit({ add: recs })) toast(`✨ ${RG.PRESETS[D.preset].label} ${D.w}×${D.d} m · ${recs.length} PIECES${src === 'local' ? '' : ' (SERVER)'}`); }
  // GROW: a placed wall -> its room; a built-in unit (shop, Hill Street house ...) -> stretch it (sx / sz, needs the pvp deploy to persist)
  function growStart(cx, cy) { const f = findPiece(cx, cy), it = f?.it; if (!it) { toast('GRAB A WALL OF A BUILT ROOM (OR A BUILDING)'); return null; }
    if (it.placed) { const rec = PIECES.get(it.id), all = [...PIECES].filter(([k]) => k[0] === '+'), at = RG.roomAt(PROP_CAT, all, rec);
      if (!at) { toast('THAT PIECE IS NOT A WALL OF A ROOM WITH A FLOOR'); return null; } return { kind: 'grow', room: at, all, a: pick(cx, cy) || { x: rec.x, z: rec.z }, n: 0 }; }
    if (it.isObj) { const h = pick(cx, cy); if (!h) return null; const b = it.box, c = b.getCenter(new THREE.Vector3()), hx = (b.max.x - b.min.x) / 2, hz = (b.max.z - b.min.z) / 2, dx = h.x - c.x, dz = h.z - c.z;
      const axis = Math.abs(dx) / Math.max(hx, 0.1) > Math.abs(dz) / Math.max(hz, 0.1) ? 'x' : 'z'; return { kind: 'stretch', it, axis, sgn: Math.sign(axis === 'x' ? dx : dz) || 1, half: axis === 'x' ? hx : hz, a: h, before: PIECES.get(it.id) || null }; }
    toast('GROW WORKS ON BUILT ROOMS AND BUILDINGS'); return null; }
  function growN(d) { const R = d.room.rect, s = d.room.side, out = s === 'x0' ? d.a.x - d.b.x : s === 'x1' ? d.b.x - d.a.x : s === 'z0' ? d.a.z - d.b.z : d.b.z - d.a.z; return Math.round(out / RG.G); }
  function stretchOv(d) { const out = ((d.axis === 'x' ? d.b.x - d.a.x : d.b.z - d.a.z) * d.sgn), k = Math.max(0.5, Math.min(3, (2 * d.half + out) / (2 * d.half))), b = d.before || {};
    const sc = +(k * ((d.axis === 'x' ? b.sx : b.sz) || 1)).toFixed(3), shift = out / 2 * d.sgn; // grow away from the grabbed wall: the far wall stays put
    return { ...b, dx: +((b.dx || 0) + (d.axis === 'x' ? shift : 0)).toFixed(2), dz: +((b.dz || 0) + (d.axis === 'z' ? shift : 0)).toFixed(2), [d.axis === 'x' ? 'sx' : 'sz']: sc }; }
  function dragMove(d) { const dx = d.b.x - d.a.x, dz = d.b.z - d.a.z, sx = ui.grid ? Math.round(dx / 0.5) * 0.5 : dx, sz = ui.grid ? Math.round(dz / 0.5) * 0.5 : dz; return { sx: +sx.toFixed(2), sz: +sz.toFixed(2) }; }
  function bdragUpdate() { const d = bdrag; if (!d || !d.b) return;
    if (d.kind === 'line' || d.kind === 'area' || d.kind === 'room') { preview(dragRecs(d)); return; }
    if (d.kind === 'grow') { const n = growN(d), g = n ? RG.growRoom(PROP_CAT, d.all, d.room.rect, d.room.side, n) : null; d.n = g ? n : 0;
      const keep = new Map(d.all); if (g) { for (const id of g.del) keep.delete(id); for (const [id, m] of g.move) keep.set(id, m); }
      const shown = g ? [...g.move.map(([, m]) => m), ...g.add] : []; preview(shown, !g && n !== 0); tip.textContent = g ? `${n > 0 ? 'GROW' : 'SHRINK'} ${Math.abs(n) * RG.G} m · release to build` : n ? 'TOO SMALL' : 'drag the wall out / in'; return; }
    if (d.kind === 'stretch') { const ov = stretchOv(d); setPiece(d.it.id, ov); return; }
    if (d.kind === 'move') { const m = dragMove(d); for (const [id, b] of d.start) { const it = REG.get(id); if (!it) continue;
        if (it.placed) { const a = { ...b, x: +(b.x + m.sx).toFixed(2), z: +(b.z + m.sz).toFixed(2) }; a.y = +groundAt(PROP_CAT[a.t], a.x, a.z).toFixed(2); if (PROP_CAT[a.t].shell) a.y = b.y + (a.y - groundAt(PROP_CAT[b.t], b.x, b.z)); setPiece(id, a); }
        else setPiece(id, { ...(b || {}), dx: +((b?.dx || 0) + m.sx).toFixed(2), dz: +((b?.dz || 0) + m.sz).toFixed(2) }); } drawSel(); } }
  function cancelBuildDrag(notify=true) {
    if (!bdrag) return false;
    const d=bdrag;bdrag=null;
    if(d.kind==='move'&&d.b)for(const [id,b] of d.start)setPiece(id,b);
    if(d.kind==='stretch'&&d.b)setPiece(d.it.id,d.before);
    preview([]);drawSel();paintDrag();paint();
    if(notify)toast('BUILD PREVIEW CANCELLED');
    return true;
  }
  function bdragEnd() { const d = bdrag; bdrag = null; preview([]); paintDrag(); if (!d) return; paint();
    if (!d.b || (Math.hypot(d.b.x - d.a.x, d.b.z - d.a.z) < 0.6 && d.kind !== 'move')) { if (d.kind === 'line' || d.kind === 'area') placeHere(); if (d.kind === 'room') { d.b = { x: d.a.x + 8, z: d.a.z + 8 }; commit({ add: dragRecs(d) }, '🏠 ' + RG.PRESETS[ui.room || 'tavern'].label + ' BUILT · DRAG NEXT TIME TO SIZE IT'); } if (d.kind === 'stretch') setPiece(d.it.id, d.before); return; }
    if (d.kind === 'line' || d.kind === 'area') { const recs = dragRecs(d); commit({ add: recs }, `🧱 ${recs.length} × ${PROP_CAT[ui.prop].label}`); return; }
    if (d.kind === 'room') { commit({ add: dragRecs(d) }, '🏠 ' + RG.PRESETS[ui.room || 'tavern'].label + ' BUILT'); return; }
    if (d.kind === 'grow') { if (!d.n) return; const g = RG.growRoom(PROP_CAT, d.all, d.room.rect, d.room.side, d.n); if (g) commit(g, `↔️ ROOM ${d.n > 0 ? 'GROWN' : 'SHRUNK'} ${Math.abs(d.n) * RG.G} m`); return; }
    if (d.kind === 'stretch') { const a = PIECES.get(d.it.id) || null; push({ k: 'piece', c: [[d.it.id, d.before, a]] }); toast('↔️ BUILDING STRETCHED'); return; }
    if (d.kind === 'move') { const c = []; for (const [id, b] of d.start) c.push([id, b, PIECES.get(id) || null]); if (c.some(([, b, a]) => JSON.stringify(b) !== JSON.stringify(a))) push({ k: 'piece', c }); } }
  function bdragDown(e) { const h = pick(e.clientX, e.clientY); if (h) hit = h;
    if (ui.tool === 'build') { const P = PROP_CAT[ui.prop]; if (!P.drag) { placeHere(); return true; } if (!h) return true; bdrag = { kind: P.drag, a: P2(h), b: null }; return true; }
    if (ui.tool === 'rooms') { if (!h) { toast('POINT AT THE GROUND FIRST'); return true; } if (!ui.room) ui.room = 'tavern'; bdrag = { kind: 'room', a: P2(h), b: null }; return true; }
    if (ui.tool === 'grow') { const d = growStart(e.clientX, e.clientY); if (d) bdrag = d; return true; }
    if (ui.tool === 'select') { const f = findPiece(e.clientX, e.clientY); if (f?.it && sel.has(f.it.id) && !(multi || e.shiftKey) && h) { bdrag = { kind: 'move', a: P2(h), b: null, start: [...sel].map((id) => [id, PIECES.get(id) || null]) }; return true; } return false; }
    return false; }
  function bdragMove(e) { if (!bdrag) return; const h = pick(e.clientX, e.clientY); if (!h) return; hit = h; bdrag.b = P2(h); bdragUpdate(); }
  const draftSnapshot=()=>({cells:T.dump(),pieces:dumpPieces(),paint:T.dumpPaint()});
  function queueSave() {
    saver?.note(draftSnapshot());
    clearTimeout(saveT);saveT=setTimeout(()=>flush(),1500);
  }
  async function flush(overwrite=false) {
    clearTimeout(saveT);saveT=0;
    if(!saver)return false;
    if(stroke||bdrag?.kind==='move'||bdrag?.kind==='stretch'||rwPend){saveT=setTimeout(()=>flush(overwrite),300);return false;}
    const outcome=await saver.flush(overwrite);
    if(saver.dirty&&!saver.failed&&!saver.blocked&&sameOwner()&&!saveT)saveT=setTimeout(()=>flush(),1500);
    return outcome;
  }
  // input: one pointer paints (or picks), two pointers pinch the ring; wheel / [ ] resize on desktop
  const pts = new Map();
  ov.addEventListener('pointerdown', (e) => { ov.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { if (ui.tool === 'dockPatch') {clearDock();return;} cancelBuildDrag(false); endStroke(); const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: ui.size, r: rwCur()?.r ?? ui.rwR }; return; }
    ptr = [e.clientX, e.clientY]; if (ui.tool === 'floorCheck') {inspectFloor(...ptr);return;} if (ui.tool === 'dockPatch') {aimDock(...ptr,true);return;} if (bdragDown(e)) {paintDrag();return;} if (ui.tool === 'select') { pickPiece(e.clientX, e.clientY, multi || e.shiftKey); return; } if (ui.tool === 'rework') { rwClick(e.clientX, e.clientY, e.shiftKey); return; } hit = pick(e.clientX, e.clientY); if (!hit) return;
    if (sampling) { target = hit.y; sampling = false; paint(); toast(`LEVEL HEIGHT ${target.toFixed(2)} m`); return; }
    const W = walker.w; stroke = { y: hit.y, feet: Number.isFinite(W?.y) ? W.y : hit.y, old: new Map(), oldP: new Map() }; });
  ov.addEventListener('pointermove', (e) => { if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2 && ui.tool === 'rework') { const [a, b] = [...pts.values()]; rwSetR(Math.max(pinch.r, 4) * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(10, pinch.d), false); rwCommitSoon(); return; }
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; setSize(pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(10, pinch.d)); return; }
    ptr = [e.clientX, e.clientY]; if (ui.tool === 'dockPatch') {if (pts.size<2) aimDock(...ptr);return;} if (bdrag && pts.size === 1) bdragMove(e); });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { endStroke(); bdragEnd(); } };
  ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', (e)=>{cancelBuildDrag(false);clearDock();up(e);});
  addEventListener('blur',()=>{cancelBuildDrag(false);clearDock();});
  ov.addEventListener('wheel', (e) => { e.preventDefault(); if (ui.tool === 'rework') { const c = rwCur()?.r ?? ui.rwR; rwSetR(c + (e.deltaY > 0 ? -1 : 1) * Math.max(1, Math.round(c * 0.1)), false); rwCommitSoon(); return; } setSize(ui.size * (e.deltaY > 0 ? 0.9 : 1.1)); }, { passive: false });
  addEventListener('keydown', (e) => { if (!on || colOn || ui.tool === 'floorCheck' || e.target?.closest?.('input, textarea, select')) return; if (ui.tool === 'rework' && (e.key === '[' || e.key === ']')) { rwSetR((rwCur()?.r ?? ui.rwR) + (e.key === ']' ? 5 : -5), false); rwCommitSoon(); return; } if (ui.tool === 'rework' && (e.key === 'Delete' || e.key === 'Backspace')) { rwDelete(); return; } if (e.key === '[') setSize(ui.size - 1); else if (e.key === ']') setSize(ui.size + 1); else if (e.key === 'Escape') setOn(false); else if ((ui.tool === 'build' || ui.tool === 'dockPatch') && (e.key === 'q' || e.key === 'Q')) { if(ui.tool==='dockPatch')turnDock(1); else turn(1); } else if ((ui.tool === 'build' || ui.tool === 'dockPatch') && (e.key === 'e' || e.key === 'E')) { if(ui.tool==='dockPatch')turnDock(-1); else turn(-1); } else if (ui.tool === 'select' && (e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E')) editSel({ ry: (e.key.toLowerCase() === 'q' ? 1 : -1) * Math.PI / 12 }); else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && (e.key === 'z' || e.key === 'Z')))) { e.preventDefault(); doRedo(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); doUndo(); } else if ((e.key === 'Delete' || e.key === 'Backspace') && ui.tool === 'select') delSel(); });

  // ===== [v335] 🚩 REWORK FLAGS (owner only: terrain_get strips '!rw_*' for everyone else; zero colliders) =====
  // PIECES '!rw_<ts36><rand>' = { rework: 1, num, x, y, z (foot frame), lx, lz (town-local, coast.js w2t), r (0..160 m), note, part, partId, at, color }
  let selReworkId = null, rwHover = null, rwHoverT = 0, rwPend = null, rwPendT = 0;
  const rwIds = () => [...PIECES.keys()].filter(k => k.startsWith(RW)), rwCur = () => (selReworkId && PIECES.get(selReworkId)) || null;
  const rwRoot = new THREE.Group(); rwRoot.name = 'rework_flags'; frame.add(rwRoot);
  const tags = document.createElement('div'); tags.id = 'te-rw-tags'; document.body.appendChild(tags);
  const RWG = { pole: new THREE.CylinderGeometry(0.07, 0.09, 3.4, 8).translate(0, 1.7, 0), cap: new THREE.CylinderGeometry(0.13, 0.13, 0.12, 10), fin: new THREE.OctahedronGeometry(0.2), disc: new THREE.RingGeometry(0.35, 0.75, 32).rotateX(-Math.PI / 2), hitG: new THREE.CylinderGeometry(0.7, 0.7, 4, 6).translate(0, 2, 0),
    pen: (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 3.3, 0, 1.6, 2.9, 0, 0, 2.45, 0], 3)); g.computeVertexNormals(); return g; })() };
  const RWM = new Map(), rwGhostMaterials = new WeakSet(), brass = new THREE.MeshBasicMaterial({ color: 0xc9a14a, toneMapped: false }), goldM = new THREE.MeshBasicMaterial({ color: 0xffd34d, toneMapped: false }), poleM = new THREE.MeshBasicMaterial({ color: 0x2a1c10 }), hitM = new THREE.MeshBasicMaterial({ visible: false });
  const rwMat = (c, ghost) => { const k = c + (ghost ? ':g' : ''); let m = RWM.get(k); if (!m) { const col = new THREE.Color(rwHex(c)); m = { pen: new THREE.MeshBasicMaterial({ color: col, toneMapped: false, side: THREE.DoubleSide, transparent: !!ghost, opacity: ghost ? 0.55 : 1 }),
      disc: new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }),
      line: new THREE.LineBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: ghost ? 0.6 : 0.95, toneMapped: false }),
      band: new THREE.MeshBasicMaterial({ color: col, depthTest: false, depthWrite: false, transparent: true, opacity: ghost ? 0.25 : 0.42, toneMapped: false, side: THREE.DoubleSide }) }; RWM.set(k, m); } return m; };
  const gy = (x, z) => H(x, z) + 0.18;
  function rwFlag(rec, id, ghost) { const g = new THREE.Group(), m = rwMat(rec.color, ghost); g.userData.rwId = id; g.position.set(rec.x, rec.y, rec.z);
    const pole = new THREE.Mesh(RWG.pole, poleM), cap = new THREE.Mesh(RWG.cap, brass), pen = new THREE.Mesh(RWG.pen, m.pen), fin = new THREE.Mesh(RWG.fin, goldM), disc = new THREE.Mesh(RWG.disc, m.disc), hp = new THREE.Mesh(RWG.hitG, hitM);
    cap.position.y = 3.42; fin.position.y = 3.62; disc.position.y = 0.06; pen.name = 'rw_pennant'; disc.name = 'rw_disc'; for (const o of [pole, cap, pen, fin, disc]) { o.renderOrder = 996; if (ghost) { o.material = o.material.clone(); rwGhostMaterials.add(o.material); o.material.transparent = true; o.material.opacity = 0.55; } } hp.userData.rwId = id;
    g.add(pole, cap, pen, fin, disc); if (!ghost) g.add(hp);
    const r = +rec.r || 0; if (r > 0) { const S = 96, pts = new Float32Array(S * 3), W = Math.max(0.45, Math.min(3, r * 0.02)), band = new Float32Array(S * 2 * 3), idx = [];
      for (let k = 0; k < S; k++) { const a = k / S * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a), x = rec.x + cx * r, z = rec.z + sz * r; pts.set([x - rec.x, gy(x, z) - rec.y, z - rec.z], k * 3);
        const xi = rec.x + cx * (r - W), zi = rec.z + sz * (r - W); band.set([xi - rec.x, gy(xi, zi) - rec.y, zi - rec.z, x - rec.x, gy(x, z) - rec.y, z - rec.z], k * 6); const k2 = (k + 1) % S; idx.push(k * 2, k2 * 2, k * 2 + 1, k * 2 + 1, k2 * 2, k2 * 2 + 1); }
      const loop = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), m.line); loop.renderOrder = 997; loop.frustumCulled = false; loop.name = 'rw_ring';
      const bg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(band, 3)); bg.setIndex(idx); const bm = new THREE.Mesh(bg, m.band); bm.renderOrder = 997; bm.frustumCulled = false; bm.name = 'rw_band';
      const sp = []; for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) for (let i = 0; i < 12; i++) for (const t of [i / 12, (i + 1) / 12]) { const x = rec.x + dx * r * t, z = rec.z + dz * r * t; sp.push(x - rec.x, gy(x, z) - rec.y, z - rec.z); } // N / E / S / W spokes
      const sl = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), m.line); sl.renderOrder = 997; sl.frustumCulled = false; sl.name = 'rw_spokes'; g.add(loop, bm, sl); }
    return g; }
  function rwDispose(g) { g.traverse(o => {
    if (o.geometry && !Object.values(RWG).includes(o.geometry)) o.geometry.dispose();
    // Cursor flags borrow their meshes and range materials, but own the
    // transparent clones on the flag itself.
    if (rwGhostMaterials.delete(o.material)) o.material.dispose();
  }); }
  function rwDraw() { for (const c of [...rwRoot.children]) { rwRoot.remove(c); rwDispose(c); }
    if (selReworkId && !PIECES.has(selReworkId)) selReworkId = null;
    for (const id of rwIds()) { const rec = PIECES.get(id); if (rec && Number.isFinite(+rec.x)) rwRoot.add(rwFlag(rec, id, false)); }
    tags.innerHTML = rwIds().map(id => { const rec = PIECES.get(id); return `<div class="rwt" data-id="${id}" style="border-color:${rwHex(rec.color)}"></div>`; }).join('');
    for (const el of tags.children) { const rec = PIECES.get(el.dataset.id); el.textContent = rwLabel(rec); el.classList.toggle('sel', el.dataset.id === selReworkId); }
    paint(); }
  rwHook = () => { clearTimeout(rwDraw.t); rwDraw.t = setTimeout(rwDraw, 0); };
  const rwLabel = (rec) => `🚩 #${rec.num} · ${rwName(rec.color)} · ${rec.r ? 'R ' + rec.r + 'm' : 'PIN'} · ${String(rec.part || 'GROUND').toUpperCase().replace(/\s+/g, '_')}${rec.note ? ' — "' + rec.note + '"' : ''}`;
  const rwGhost = new THREE.Group(); rwGhost.visible = false; frame.add(rwGhost); let rwGhostKey = '';
  function rwGhostDraw() { const h = rwHover; if (!h || selReworkId) { rwGhost.visible = false; return; } const rec = { x: h.x, y: h.y, z: h.z, r: ui.rwR, color: ui.rwColor }, key = [h.x.toFixed(1), h.z.toFixed(1), ui.rwR, ui.rwColor].join();
    if (key !== rwGhostKey) { rwGhostKey = key; for (const c of [...rwGhost.children]) { rwGhost.remove(c); rwDispose(c); } rwGhost.add(rwFlag(rec, null, true)); } rwGhost.visible = true; }
  // the part under the pointer (Kit item / building / placed prop) vs the ground: the closer one wins
  function rwTarget(cx, cy) { const f = findPiece(cx, cy), g = pick(cx, cy); frame.updateWorldMatrix(true, false); const fi = inv.copy(frame.matrixWorld).invert(), cam = camera.getWorldPosition(new THREE.Vector3()).applyMatrix4(fi);
    let part = null; if (f?.it) { const p = f.h.point.clone().applyMatrix4(fi); part = { x: p.x, y: p.y, z: p.z, d: cam.distanceTo(p), part: f.it.label.split(' · ')[0], partId: f.it.id }; }
    const gd = g ? cam.distanceTo(new THREE.Vector3(g.x, g.y, g.z)) : Infinity; if (part && part.d <= gd + 0.05) return part;
    if (!g) return part; let dn = ''; try { dn = locatePoint(g.x, g.z, { onFoot: true }).district || ''; } catch {} return { x: g.x, y: g.y, z: g.z, part: 'GROUND' + (dn ? ' · ' + dn : ''), partId: '' }; }
  function rwPickFlag(cx, cy) { const R = canvas.getBoundingClientRect(); ndc.set(((cx - R.left) / R.width) * 2 - 1, -((cy - R.top) / R.height) * 2 + 1); selRay.setFromCamera(ndc, camera);
    const h = selRay.intersectObject(rwRoot, true).find(x => x.object.userData.rwId || x.object.parent?.userData.rwId); return h ? (h.object.userData.rwId || h.object.parent.userData.rwId) : null; }
  function rwClick(cx, cy, forceNew) { const fid = !forceNew && rwPickFlag(cx, cy); if (fid) { rwCommit(); selReworkId = fid; rwSync(); toast('🚩 FLAG #' + PIECES.get(fid).num + ' SELECTED'); return; }
    if (selReworkId && !forceNew) { rwCommit(); selReworkId = null; rwSync(); } const t = rwTarget(cx, cy); if (!t) { toast('POINT AT A PART OR THE GROUND'); return; } rwPlace(t); }
  function rwPlace(t) { const ids = rwIds(); if (ids.length >= 300) { toast('FLAG LIMIT 300'); return null; }
    const num = ids.reduce((m, k) => Math.max(m, PIECES.get(k).num | 0), 0) + 1, [lx, lz] = CO.w2t(t.x, t.z), id = RW + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const rec = { rework: 1, num, x: +t.x.toFixed(2), y: +t.y.toFixed(2), z: +t.z.toFixed(2), lx: +lx.toFixed(1), lz: +lz.toFixed(1), r: ui.rwR | 0, note: String(ui.rwNote || '').slice(0, 140), part: String(t.part || 'GROUND').slice(0, 60), partId: String(t.partId || '').slice(0, 160), at: Date.now(), color: ui.rwColor };
    rwCommit(); setPiece(id, rec); selReworkId = id; push({ k: 'piece', c: [[id, null, rec]] }); rwDraw(); toast(`🚩 FLAG #${num} · ${rwName(rec.color)} · ${rec.r ? 'R ' + rec.r + ' m' : 'PIN'} · ${rec.part}`); return id; }
  // edits to the selected flag apply live; one undo step per gesture (slider drag / wheel run / note typing)
  function rwEdit(patch) { const id = selReworkId, b = PIECES.get(id); if (!b) return; if (!rwPend || rwPend.id !== id) { rwCommit(); rwPend = { id, before: b }; } setPiece(id, { ...b, ...patch }); }
  function rwCommit() { clearTimeout(rwPendT); const p = rwPend; rwPend = null; if (!p) return; const a = PIECES.get(p.id) || null; if (JSON.stringify(a) !== JSON.stringify(p.before)) push({ k: 'piece', c: [[p.id, p.before, a]] }); }
  const rwCommitSoon = () => { clearTimeout(rwPendT); rwPendT = setTimeout(rwCommit, 700); };
  function rwSetR(v, commit) { v = Math.max(0, Math.min(RW_MAX, Math.round(+v || 0))); ui.rwR = v; if (rwCur()) { rwEdit({ r: v }); if (commit) rwCommit(); } paint(); }
  function rwSetColor(c) { if (!RW_COLORS.some(k => k[0] === c)) return; ui.rwColor = c; if (rwCur()) { rwEdit({ color: c }); rwCommit(); } paint(); }
  function rwSync() { const c = rwCur(), nt = $('.rw-note'); if (c) { ui.rwR = c.r | 0; ui.rwColor = c.color || 'red'; nt.value = c.note || ''; } else nt.value = ui.rwNote || ''; rwDraw(); }
  function rwDelete() { const id = selReworkId, b = PIECES.get(id); if (!b) { toast('TAP A FLAG FIRST'); return; } rwCommit(); setPiece(id, null); selReworkId = null; push({ k: 'piece', c: [[id, b, null]] }); rwDraw(); toast('🚩 FLAG #' + b.num + ' DELETED'); }
  function rwClear() { rwCommit(); const c = rwIds().map(id => [id, PIECES.get(id), null]); if (!c.length) { toast('NO FLAGS'); return; } for (const [id] of c) setPiece(id, null); selReworkId = null; push({ k: 'piece', c }); rwDraw(); toast(`🧹 CLEARED ${c.length} FLAGS (UNDO brings them back)`); }
  const _v = new THREE.Vector3();
  function rwTick() { const vis = on || (ui.rwShow && document.documentElement.classList.contains('pfp-onfoot')); rwRoot.visible = vis; tags.style.display = vis ? 'block' : 'none'; if (!vis || !rwRoot.children.length) return;
    const t = performance.now() / 1000, W = innerWidth, Hh = innerHeight; for (const g of rwRoot.children) { const d = g.getObjectByName('rw_disc'); if (d) d.scale.setScalar(1 + 0.25 * Math.sin(t * 3 + g.position.x)); const pen = g.getObjectByName('rw_pennant'); if (pen) pen.rotation.y = Math.sin(t * 2.2 + g.position.z) * 0.25; const cd = camera.position.distanceTo(g.getWorldPosition(_v)), k = Math.max(1, cd / 28) * (g.userData.rwId === selReworkId ? 1.25 : 1); for (const o of g.children) if (!/^rw_(ring|band|spokes)$/.test(o.name)) o.scale.setScalar(k); } // flags keep a readable size from a town-wide view
    for (const el of tags.children) { const rec = PIECES.get(el.dataset.id); if (!rec) continue; _v.set(rec.x, rec.y + (el.dataset.id === selReworkId ? 4.9 : 4.1), rec.z); frame.localToWorld(_v); _v.project(camera);
      if (_v.z > 1 || _v.x < -1.2 || _v.x > 1.2 || _v.y < -1.2 || _v.y > 1.2) { el.style.display = 'none'; continue; } el.style.display = 'block'; el.style.left = ((_v.x + 1) / 2 * W) + 'px'; el.style.top = ((1 - _v.y) / 2 * Hh) + 'px'; }
    // keep the tags readable: a tag that overlaps one already placed steps up a line
    const visTags = []; for (const el of tags.children) if (el.style.display !== 'none') visTags.push(el);
    if (!visTags.length) return;
    visTags.sort((a, b) => parseFloat(b.style.top) - parseFloat(a.style.top));
    const placed = []; for (const el of visTags) { let y = parseFloat(el.style.top); const x = parseFloat(el.style.left), w = el._rwW || (el._rwW = el.offsetWidth || 200);
      for (let n = 0; n < 12 && placed.some(p => Math.abs(p.y - y) < 22 && Math.abs(p.x - x) < (p.w + w) / 2); n++) y -= 23; el.style.top = y + 'px'; placed.push({ x, y, w }); } }
  rwDraw();
  let last = performance.now(), lastPick = 0;
  function tick() { requestAnimationFrame(tick); rwTick(); if (!on) return; const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (ui.tool === 'floorCheck' || ui.tool === 'dockPatch') { ring.visible = grid.visible = false; if (ghost) ghost.visible = false; return; }
    if (ptr && now - lastPick > (touch ? 60 : 30)) { lastPick = now; const h = pick(ptr[0], ptr[1]); if (h) hit = h; }
    if (ui.tool === 'rework') { ring.visible = grid.visible = false; if (ghost) ghost.visible = false; if (ptr && now - rwHoverT > 120) { rwHoverT = now; rwHover = rwTarget(ptr[0], ptr[1]); } rwGhostDraw(); return; } rwGhost.visible = false;
    if (ui.tool === 'select') { ring.visible = grid.visible = false; const id = chip.dataset.id, it = id && REG.get(id); if (it && chip.style.display === 'block') { const ov = it.placed ? {} : PIECES.get(id) || {}, c = it.box.getCenter(new THREE.Vector3()); c.x += ov.dx || 0; c.z += ov.dz || 0; c.y = it.box.max.y + (ov.dy || 0); frame.localToWorld(c); c.project(camera); chip.style.left = ((c.x + 1) / 2 * innerWidth) + 'px'; chip.style.top = ((1 - c.y) / 2 * innerHeight) + 'px'; } return; }
    if (ui.tool === 'rooms' || ui.tool === 'grow') { ring.visible = grid.visible = false; if (ghost) ghost.visible = false; return; }
    drawGhost(); if (bdrag && ghost) ghost.visible = false; if (ui.tool === 'build') { ring.visible = grid.visible = false; return; } if (stroke) apply(dt); drawRing(); }
  tick(); paint();
  // Keep drafts separate from the confirmed public map cache. Each tab
  // has its own recovery key, so an older response cannot erase another
  // tab's draft. Only the verified owner of this identity can reopen it.
  let journalKey=null,lastJournal=null,legacyRecovery=null,lastSaveState=null;
  if(saveScope)try{
    let tab=sessionStorage.getItem('pfp_terrain_tab_v2');
    if(!tab||performance.getEntriesByType?.('navigation')?.[0]?.type==='navigate'){tab=crypto.randomUUID();sessionStorage.setItem('pfp_terrain_tab_v2',tab);}
    journalKey='pfp_terrain_draft_v2:'+saveScope+':'+tab;lastJournal=localStorage.getItem(journalKey);
  }catch{}
  const saveStatus=(state,detail)=>{
    const labels={saved:'TERRAIN SAVED',pending:'TERRAIN EDITS PENDING',saving:'SAVING TERRAIN…',failed:'TERRAIN NOT CONFIRMED · EDITS KEPT',conflict:'TERRAIN CONFLICT · YOUR DRAFT KEPT',identity:'OWNER SESSION CHANGED · DRAFT KEPT',storage:'DRAFT NOT STORED LOCALLY · KEEP THIS PAGE OPEN'};
    $('.terrain-save-status').textContent=(labels[state]||state)+(detail?' · '+detail:'');
    $('.terrain-retry').hidden=!['failed','conflict','identity','storage','pending'].includes(state);
    $('.terrain-current').hidden=!(confirmedOwner&&sameOwner()&&saver?.canExportUnsaved);
    if(['failed','conflict','identity','storage'].includes(state)||state==='saved'&&lastSaveState==='saving'&&!on)toast(labels[state]+(detail?' · '+detail:''));
    lastSaveState=state;
  };
  const canonicalSave=r=>{try{localStorage.setItem(LS,JSON.stringify({rev:r.rev,etag:typeof r.etag==='string'?r.etag:null,cells:r.cells,pieces:r.pieces||{},paint:r.paint||{}}));}catch{}};
  const initial=terrainSnapshot(draftSnapshot());
  saver=makeTerrainSaveQueue({
    initial,initialWire:j?.same?cached:j||initial,rev,save:(q,r)=>confirmedOwner?terrainSave(q.cells,r,q.pieces,q.paint):Promise.resolve({ok:false,error:'Owner session required'}),
    load:()=>terrainLoad(),apply:q=>{T.replace(q.cells);replacePieces(q.pieces);T.replacePaint(q.paint);drawSel();},
    canonical:r=>{rev=r.rev;canonicalSave(r);},persist:d=>{if(!journalKey)return false;try{
      // A browser may clone sessionStorage when opening a tab. Never
      // acknowledge/delete another tab's newer draft; fork on divergence.
      if(localStorage.getItem(journalKey)!==lastJournal){
        if(!d)return true;
        const tab=crypto.randomUUID();sessionStorage.setItem('pfp_terrain_tab_v2',tab);journalKey='pfp_terrain_draft_v2:'+saveScope+':'+tab;
      }
      if(d){lastJournal=JSON.stringify(d);localStorage.setItem(journalKey,lastJournal);if(localStorage.getItem(journalKey)!==lastJournal)return false;}
      else{localStorage.removeItem(journalKey);lastJournal=null;}
      return true;
    }catch{return false;}},
    current:()=>confirmedOwner&&sameOwner(),canApply:()=>!stroke&&!(bdrag?.kind==='move'||bdrag?.kind==='stretch')&&!rwPend,
    status:saveStatus
  });
  saveStatus(confirmedOwner?'saved':'identity');
  let recovered=null;
  if(journalKey)try{
    recovered=JSON.parse(localStorage.getItem(journalKey)||'null');
    // Never adopt/delete another tab's draft automatically. Its distinct
    // local key preserves it for the original tab after reload.
  }catch{}
  if(validTerrainDraft(recovered)&&confirmedOwner){
    const canonical={ok:true,owner:true,rev,cells:j?.same?cached.cells:j?.cells||initial.cells,pieces:j?.same?cached.pieces||{}:j?.pieces||initial.pieces,paint:j?.same?cached.paint||{}:j?.paint||initial.paint,etag:j?.etag};
    if(saver.restore(recovered,canonical)&&saver.dirty)saveT=setTimeout(()=>flush(),1500);
  }
  // Old caches had no authenticated draft envelope or commit receipt.
  // Preserve an ambiguous snapshot for an explicit recovery download,
  // never replay it (even when its old revision matches).
  if(confirmedOwner&&saveScope)try{
    const key='pfp_terrain_legacy_recovery_v2:'+saveScope;
    legacyRecovery=JSON.parse(localStorage.getItem(key)||'null');
    if(cached?.cells&&cached?.pieces&&cached?.paint&&!cached.etag&&!terrainEqual(terrainSnapshot(cached),initial)){
      legacyRecovery=cached;localStorage.setItem(key,JSON.stringify(cached));
    }
    const prefix='pfp_terrain_draft_v2:'+saveScope+':';
    const other=Object.keys(localStorage).filter(k=>k.startsWith(prefix)&&k!==journalKey).map(k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}}).filter(validTerrainDraft);
    if(other.length)legacyRecovery={legacy:legacyRecovery,otherDrafts:other};
    if(legacyRecovery){$('.terrain-recover').hidden=false;toast('OTHER UNCONFIRMED TERRAIN COPY KEPT · DOWNLOAD IN BUILD MODE');}
  }catch{}
  return { owner: true, setOn, placeHere, commit, describeHere, RG, PROP_CAT, TYPES, placeRoot, REG, PIECES, sel, pickPiece, findPiece, delSel, rwPlace, rwTarget, rwClick, rwDelete, rwClear, rwSetR, rwSetColor, rwEdit, rwCommit, rwRoot, RW_COLORS, drawSel, get selReworkId() { return selReworkId; }, set selReworkId(v) { selReworkId = v; rwSync(); }, doUndo, doRedo, get undo() { return undo; }, get on() { return on; }, ui, flush, get rev() { return rev; }, fillBxf, setSelAbs, get colFollow() { return colFollow; }, setColFollow, UNIT: BUILDING_UNIT };
}

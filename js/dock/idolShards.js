// [story-missions] DAILY IDOL SHARDS ON THE MAP. BANKSY t399u/t400u (Nov 29): "Leave a few shards on map too to find, but have them change
// locations" · "Like 50 spawn points but only 5 spawn per day". Replaces the 7 FIXED jungle shards (js/island/areas/jungle.js SHARDS_ON =
// false: their code + coords are kept for a restore). The Golden Idol still needs 21 shards at the Skull Cave altar (IDOL_SHARDS = 21).
//   SPAWNS: 50 points in FOOT frame, each one beside a real named place (FOOT_POIS / mapLandmarks label), checked in the live game
//   (walkable, not blocked, not water, flat, clear of village lots, >= 3.2 m clear of every other E prompt's radius: tools probe, Nov 29).
//   TODAY: up to 5 contested locations, selected from the original pool, picked from the UTC day (the server's day) with a seeded shuffle + an 80 m spread, so they move every day but every
//   pirate sees the same 5 on the same day. The other 45 are not built, not on the map, not pickable.
//   PICKUP: the existing pfp-find path ({ item: 'val:idol_shard', spot }) -> js/inventory/ui.js -> inv_find: the SERVER decides what lands in
//   the bag. The edge (supabase/functions/pvp/inventory.ts SHARD_SPOT_RE) only takes spot ids jungle_shard_0..6, once per id per day, so
//   today's 5 use the ids jungle_shard_0..4 in pick order (the id is only the server's once-a-day key; the item really is one idol shard).
//   jungle_shard_5 / _6 stay free for the quest rewards (js/dock/storyMissions.js). Not signed in = the server says no and nothing is faked.
// Works with ?story=0 too (this is not part of the story module). ?shards=0 = no map shards at all.
import * as THREE from 'three';

import { MAP_SHARDS_ON, PER_DAY, MAP_SPOT, spawnsForDay, pickDaySlots, today } from '../island/shardSpawns.js';
import { pointInPoly } from '../island/safeZones.js';
import { createSafeZone } from './safe.js';

const KEY = 'pfp_isle_v1';                     // the island store (js/island/areas/common.js); fields: mapShardDay, mapShardsTaken

export function createIdolShards({ scene, world, layout, toast = () => {}, low = false, isOn = () => true, onFoot = () => true, day = today, avoid = [] }) {
  if (!MAP_SHARDS_ON) return null;
  const toH = layout.footToHarbor;
  const harborZone = layout.safe ? createSafeZone(layout.safe) : null;
  const harborProtected = (fx, fz) => !!harborZone?.inside(...toH(fx, fz));
  const shardProtected = (fx, fz) => pointInPoly(fx,fz) || harborProtected(fx,fz);
  // Defensive live-world check for custom scenery edits. Never relocate a claim
  // slot into water, a deck, an obstructed footprint, or another E prompt.
  function eligible(fx,fz) {
    const [x,z]=toH(fx,fz);
    if(!Number.isFinite(world.ground(x,z))||world.water?.(x,z)!=null||world.deckAt?.(x,z)!=null||world.blocked?.(x,z,x+.25,z))return false;
    return !world.footInteract.some(q=>Math.hypot(q.x-x,q.z-z)<(q.r||0)+5);
  }
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } },
    upd(fn) { const o = store.get(); fn(o); try { localStorage.setItem(KEY, JSON.stringify(o)); } catch {} return o; } };
  const root = new THREE.Group(); root.name = 'idol_shards_daily'; scene.add(root);
  // the same look as the old jungle shard (gold octahedron 0.35, stretched 1.6 tall, 1.1 m up) + a soft glow disc so it reads from afar
  const geo = new THREE.OctahedronGeometry(0.35, 0), mat = new THREE.MeshLambertMaterial({ color: 0xffc93c, emissive: 0x6a4a00 });
  const glowM = new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0.28, depthWrite: false });
  let curDay = '', list = [];   // [{ i, slot, name, x, z, y, mesh, q }]
  function taken() { const s = store.get(); return s.mapShardDay === curDay ? (s.mapShardsTaken || []) : []; }
  function build() {
    for (const s of list) { s.mesh.removeFromParent(); const k = world.footInteract.indexOf(s.q); if (k >= 0) world.footInteract.splice(k, 1); }
    curDay = day(); const got = taken();
    const pool = spawnsForDay(curDay);
    list = pickDaySlots(curDay, PER_DAY, 80, avoid, harborProtected, eligible).flatMap((i, slot) => {
      if (i === null) return []; // No eligible replacement: this claim slot stays empty.
      const [name, fx, fz] = pool[i], [x, z] = toH(fx, fz), y = world.ground(x, z);
      const g = new THREE.Group(); g.name = 'idol_shard_' + i; g.position.set(x, y, z);
      const m = new THREE.Mesh(geo, mat); m.scale.set(1, 1.6, 1); m.position.y = 1.1; g.add(m);
      if (!low) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), glowM); d.rotation.x = -Math.PI / 2; d.position.y = 0.06; g.add(d); }
      root.add(g);
      const s = { i, slot, name, fx, fz, x, z, y, mesh: g, spot: MAP_SPOT(slot) };
      s.q = { id: 'idol_shard_map_' + slot, kind: 'idol_shard', x, z, r: 1.8, mapHidden: true, used: false, label: 'COLLECT IDOL SHARD', shard: s, src: { hidden: () => taken().includes(slot) } };
      world.footInteract.push(s.q); g.visible = !got.includes(slot); return [s]; });
  }
  build();
  function pick(q) { const s = q?.shard; if (!s || curDay !== day()) { build(); return false; } if (!list.includes(s) || shardProtected(s.fx,s.fz) || taken().includes(s.slot)) return false;
    const o = store.upd(o => { if (o.mapShardDay !== curDay) { o.mapShardDay = curDay; o.mapShardsTaken = []; } o.mapShardsTaken.push(s.slot); });
    s.mesh.visible = false;
    window.dispatchEvent?.(new CustomEvent('pfp-find', { detail: { item: 'val:idol_shard', spot: s.spot, map: s.name } }));   // the SERVER puts it in the bag (or not)
    toast(`🔶 IDOL SHARD FOUND · ${o.mapShardsTaken.length}/${PER_DAY} TODAY<br><small>near ${s.name} · 21 make the Golden Idol at the Skull Cave altar · 5 new ones tomorrow, somewhere else</small>`, 3400);
    return true; }
  // the SERVER's answer for a map pickup (read-only echo from js/inventory/ui.js): say what really happened to the bag
  window.addEventListener?.('pfp-find-done', (e) => { const d = e.detail || {}; if (!d.map || !list.some(s => s.spot === d.spot)) return; const r = d.r;
    setTimeout(() => toast(r?.ok ? '🔶 IDOL SHARD · IN YOUR INVENTORY' : r?.why === 'found today' ? 'THIS SHARD WAS ALREADY CLAIMED TODAY<br><small>not added again</small>' : 'IDOL SHARD NOT SAVED<br><small>sign in to the pirate network to keep shards</small>', 2400), 3500); });
  let acc = 0;
  function tick(dt, t = performance.now() / 1000) {
    const on = !!isOn(); root.visible = on;
    if (!on) return;
    if ((acc += dt) > 2) { acc = 0; if (day() !== curDay) build(); }
    for (const s of list) if (s.mesh.visible) { const m = s.mesh.children[0]; m.rotation.y = t * 1.6 + s.slot; m.position.y = 1.1 + Math.sin(t * 2 + s.slot) * 0.08; }
  }
  // map: today's shards still lying out there (harbor frame)
  const mapList = () => { const got = taken(); return list.filter(s => !got.includes(s.slot)).map(s => ({ x: s.x, z: s.z, name: s.name })); };
  return { tick, pick, mapList, get today() { return list.map(s => ({ i: s.i, slot: s.slot, name: s.name, x: s.x, z: s.z, spot: s.spot, taken: taken().includes(s.slot) })); },
    _dev: { build, setDay: (d) => { day = () => d; build(); return list.map(s => s.name); } } };
}

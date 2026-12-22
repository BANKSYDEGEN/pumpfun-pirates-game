// [shop-npcs] BANKSY 11/30 3:10 PM "Also put a pirate npc at every shop too": a V7 pirate shopkeeper behind the counter of every shop
// that had none (clothes + accessories areas, sword / musket / musket-upgrade counters, fish stand, antiques, marketplace, the pet store
// on LOW / phones). Same pattern as the casino dealers (js/island/casino.js v7Dealers): the players' own V7 body through pirateFigure
// (Low GLB, shared assets, idle clip ticked by tickPirates only while visible), one LOD per group that hides them past 38 m (LOW /
// phones) / 60 m (desktop) and BUILDS them only the first time the camera comes that close. No new assets, no precache entries,
// no colliders (they stand behind the counters, never on a door or an E / tap prompt), no shadows on LOW.
import * as THREE from 'three';
import { armoryFillMaterial } from './weaponShopFinish.js';
export const KEEPER_LOOKS = [
  { outfit: 'shirt', hat: 'tricorn', skin: 3, hair: 2, eye: 1 },
  { outfit: 'coat', hat: 'bicorne', skin: 8, hair: 1, eye: 4 },
  { outfit: 'tshirt', hat: 'bandana', skin: 5, hair: 4, eye: 3 },
  { outfit: 'suit', hat: 'none', skin: 9, hair: 1, eye: 1 },
  { outfit: 'singlet', hat: 'bandana', skin: 2, hair: 6, eye: 4 },
  { outfit: 'shirt', hat: 'none', skin: 7, hair: 3, eye: 2 },
  { outfit: 'coat', hat: 'tricorn', skin: 4, hair: 5, eye: 3 },
  { outfit: 'tank', hat: 'tricorn', skin: 6, hair: 1, eye: 6 },
];
let _n = 0;   // varied looks across every shop (not the same pirate twice in a row)
// list: [{ x, y (number or () => number), z, yaw, look? }] in the parent's frame (yaw 0 faces +z). Returns the LOD.
export function addShopKeepers(parent, list, low = false, name = 'shop_keepers') {
  if (!parent || !list?.length) return null;
  const lod = new THREE.LOD(); lod.name = name; const near = new THREE.Group(); near.name = name + '_near';
  lod.addLevel(near, 0); lod.addLevel(new THREE.Group(), low ? 38 : 60);
  const pos = list.reduce((a, d) => a.add(new THREE.Vector3(d.x, typeof d.y === 'number' ? d.y : 0, d.z)), new THREE.Vector3()).multiplyScalar(1 / list.length);
  lod.position.copy(pos); parent.add(lod);
  const base = _n; _n += list.length;
  let started = false; const upd = lod.update.bind(lod);
  lod.update = (cam) => { upd(cam); if (!started && lod.getCurrentLevel() === 0) { started = true; build(); } };
  const build = () => import('../pirates.js').then(({ pirateFigure }) => import('../pirateGear.js').then(({ setBodyLook }) => list.forEach((d, i) => {
    const L = d.look || KEEPER_LOOKS[(base + i) % KEEPER_LOOKS.length], female = !!d.female;
    const fig = pirateFigure({ worldLitWardrobe: true, low: true, v8Display: !low, height: 1.78, female, clip: 'idle', gear: { outfit: L.outfit, hat: L.hat, pants: 'classic_pants', boots: 'boots_classic' },
      onReady: (p, dressed) => {
        const lit = new WeakMap();
        const keeperMaterial = (mat) => {
          if (!mat || mat.userData.armoryRoomFill || !(mat.isMeshLambertMaterial || mat.isMeshToonMaterial || mat.isMeshStandardMaterial)) return mat;
          let m = lit.get(mat);
          if (!m) {
            m = mat.clone();
            const sourceKey = mat.customProgramCacheKey();
            m.onBeforeCompile = mat.onBeforeCompile;
            m.customProgramCacheKey = () => sourceKey;
            lit.set(mat, armoryFillMaterial(m, true));
          }
          return m;
        };
        try { setBodyLook(p, { skinColor: L.skin, hairColor: L.hair, eyeColor: L.eye }); } catch {}
        const finish = () => p.root.traverse((o) => {
          if (!o.isMesh) return;
          if (low) o.castShadow = o.receiveShadow = false;
          if (d.armoryFill) o.material = Array.isArray(o.material) ? o.material.map(keeperMaterial) : keeperMaterial(o.material);
        });
        finish();
        // Hats and jackets finish loading after the base pirate.
        if (d.armoryFill) Promise.resolve(dressed).then(finish).catch(() => {});
      } });
    const w = new THREE.Group(); w.name = 'shop_keeper_v7'; w.add(fig);
    const y = typeof d.y === 'function' ? d.y() : (d.y || 0);   // a function = read the walk surface when first built (the shop floors are in by then)
    w.position.set(d.x - pos.x, y - pos.y, d.z - pos.z); w.rotation.y = d.yaw || 0; near.add(w);
  }))).catch((e) => console.warn('[shop keepers]', e));
  lod.addEventListener('removed', () => near.traverse((o) => { if (typeof o.userData?.dispose === 'function') try { o.userData.dispose(); } catch {} }));
  return lod;
}

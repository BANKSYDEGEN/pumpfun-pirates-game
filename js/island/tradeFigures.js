import * as THREE from 'three';
import { workDecks } from './tradeConfig.js';
import { addMaleShopDisplays, addAccessoryShopHeads } from './plazaMannequins.js';
import { clothesSurface, clothesLookSetup } from './clothesLook.js';
import { armoryFillMaterial } from './weaponShopFinish.js';

// Coordinates are local to each shop. The same dye and garment pipeline as
// the player's wardrobe gives each counter a distinct uniform.
const staff = {
  outfit_store: [
    { role: 'tailor', cloth: '#f1dfbf',
      gear: { body: 1, outfit: 'shirt', skinColor: 6, hairColor: 2, eyeColor: 2 } },
    { role: 'hatter', cloth: '#792835',
      gear: { outfit: 'coat', hat: 'bicorne', skinColor: 4, hairColor: 8, eyeColor: 3 } },
  ],
  ship_store: [
    { role: 'shipwright', cloth: '#c5d6d6',
      gear: { outfit: 'shirt', hat: 'bandana', skinColor: 7, hairColor: 1, eyeColor: 2 } },
    { role: 'captain', cloth: '#1a3952',
      gear: { outfit: 'suit', hat: 'tricorn', hatColor: 2, skinColor: 3, hairColor: 9, eyeColor: 4 } },
  ],
  fishmarket: [
    { role: 'fishmonger', cloth: '#235269',
      gear: { outfit: 'tshirt', hat: 'bandana', hatColor: 3, skinColor: 5, hairColor: 5, eyeColor: 5 } },
  ],
  marketplace: [
    { role: 'trader', cloth: '#245748',
      gear: { outfit: 'coat', hat: 'tricorn', hatColor: 1, skinColor: 8, hairColor: 2, eyeColor: 6 } },
  ],
};
const mounted = new WeakMap();
const noop = () => {}; noop.setVisible=()=>{};
const fill = mat => armoryFillMaterial(mat, true);

// Called on first approach. The LOD also suspends tickPirates when the
// player leaves. Rigged characters retain their shared low-mesh assets.
export function mountTradeFigures(parent, id, low = false) {
  if (!parent || !Object.hasOwn(staff, id) || typeof document === 'undefined') return noop;
  if (mounted.has(parent)) return mounted.get(parent);
  const lod = new THREE.LOD(), near = new THREE.Group();
  lod.name = id + '_figures';
  near.name = id + '_LOD0';
  lod.addLevel(near, 0);
  lod.addLevel(new THREE.Group(), low ? 24 : 38);
  parent.add(lod);
  let gone = false;
  const crew = [];
  function dispose() {
    if (gone) return;
    gone = true;
    mounted.delete(parent);
    parent.removeEventListener('removed', dispose);
    lod.removeFromParent(); // releases the instanced casts
    for (const figure of crew) figure.userData.dispose?.();
    near.clear(); // releases the display LOD, its garments and plaster
  }
  dispose.setVisible=visible=>{ lod.visible=visible; };
  mounted.set(parent, dispose);
  parent.addEventListener('removed', dispose);
  if (id === 'outfit_store') {
    const look = low ? fill : clothesSurface;
    if (!low) clothesLookSetup(lod);
    addMaleShopDisplays(near, 'shop_clothes', low, look);
    addAccessoryShopHeads(lod, low, look, true);
  }
  import('../pirates.js').then(async ({ pirateFigure }) => {
    if (gone) return;
    for (const [index, { role, cloth, gear }] of staff[id].entries()) {
      if(index&&low)await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      if(gone)return;
      const [x, z, step] = workDecks[id][index];
      const figure = pirateFigure({
        low: true, v8Display: !low, height: 1.78, female: gear.body === 1, clip: 'idle',
        gear: { pants: 'classic_pants', boots: 'boots_classic', ...gear },
        gearColors: { cloth, trim: '#d6ab59' },
        onReady(p, dressed) {
          // Offset the idle clips and wait for the fitted clothing before revealing the body.
          p.mixer.setTime(Math.abs(x * .17 + z * .53));
          Promise.resolve(dressed).then(() => {
            if (gone) return;
            p.root.traverse(o => {
              if (!o.isMesh) return;
              if (low) o.castShadow = o.receiveShadow = false;
              // Only the per-pirate body material gets the indoor fill.
              if (o.userData.v7) fill(o.material);
            });
            figure.visible = true;
          }).catch(e => console.warn('[trade uniform]', role, e));
        },
      });
      figure.name = 'trade_' + role;
      figure.visible = false;
      figure.position.set(x, .032 + step, z);
      crew.push(figure);
      near.add(figure);
    }
  }).catch(e => console.warn('[trade figures]', id, e));
  return dispose;
}

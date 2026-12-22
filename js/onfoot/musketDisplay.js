// Presentation-only meshes. These never replace poses, weapon sockets, hit
// inputs or the distinct map relics. Only the local eye view asks for high.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const STOCK = new Set(['rusty', 'navy', 'blunder', 'dragoon', 'bone', 'blunder_gold']);
const entries = new Map();
let loader;

export function musketDisplay(id, detail = false) {
  if (!STOCK.has(id)) return null;
  const key = id + (detail ? '_hi' : '_lo');
  let state = entries.get(key);
  if (!state) {
    entries.set(key, state = { geometry: null });
    loader ||= new GLTFLoader();
    const url = new URL(`../../assets/pirates/items/v5/weapon_musket_${id}_display_${detail ? 'hi' : 'lo'}.glb`, import.meta.url);
    loader.loadAsync(url.href).then(({ scene }) => {
      scene.updateMatrixWorld(true);
      const parts = [];
      scene.traverse(node => {
        if (!node.isMesh) return;
        const geo = node.geometry.clone().applyMatrix4(node.matrixWorld);
        for (const attr of Object.keys(geo.attributes)) {
          if (attr !== 'position' && attr !== 'normal' && attr !== 'color') geo.deleteAttribute(attr);
        }
        if (geo.hasAttribute('color')) parts.push(geo);
      });
      const geo = parts.length > 1 ? mergeGeometries(parts) : parts[0];
      if (!geo) return;
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      state.geometry = geo;
    }).catch(() => {}); // Preserve the already equipped visual if art fails to load.
  }
  return state.geometry;
}

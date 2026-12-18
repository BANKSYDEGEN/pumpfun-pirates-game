// [skin-lag] BANKSY t3079u "Game lags real bad if change ship skins".
// three r165 renderer.compile(object, camera, targetScene) collects lights from targetScene AND from `object`
// ("lights from both the target scene and the new object that will be added to the scene"). A freshly built player ship
// that is not in the scene yet still carries its stern-lantern PointLight, so every skin swap compiled the new ship's
// shaders for (scene lights + 1) point lights. The moment it was swapped in, the old ship's lantern left with it, the
// scene was back to its normal light count, and three.js recompiled those shaders synchronously on the first drawn frame:
// the async pre-compile was wasted and the swap froze like the old synchronous path. Hide the detached ship's own lights
// while it compiles so the programs match the light count it will be drawn with. Looks are untouched (lights are restored
// before the ship is ever shown).
export function compileShipForScene(renderer, obj, camera, scene, asyncCompile = true) {
  if (!renderer || !obj) return Promise.resolve();
  const hidden = [];
  let inScene = false; for (let p = obj; p; p = p.parent) if (p === scene) { inScene = true; break; }
  // only a ship that is NOT drawn in the scene yet: its lights are not part of the scene's light count
  let shown = true; for (let p = obj; p; p = p.parent) { if (!p.visible) { shown = false; break; } if (p === scene) break; }
  if (!inScene || !shown) obj.traverse(o => { if (o.isLight && o.visible) { o.visible = false; hidden.push(o); } });
  const restore = () => { for (const o of hidden) o.visible = true; hidden.length = 0; };
  try {
    if (asyncCompile && typeof renderer.compileAsync === 'function') {
      const p = renderer.compileAsync(obj, camera, scene); // compile() runs synchronously inside; polling comes after
      restore();
      return Promise.resolve(p);
    }
    renderer.compile(obj, camera, scene); restore(); return Promise.resolve();
  } catch (e) { restore(); return Promise.reject(e); }
}

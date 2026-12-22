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

// Texture uploads are separate from shader compilation. Spread new, visible
// maps over the build frames instead of uploading them all on the first draw.
function* uploadSkinMaps(renderer, mesh) {
  if (!renderer?.initTexture) return;
  const maps = new Set();
  mesh.traverseVisible(o => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m?.visible) continue;
      for (const tex of [m.map, m.normalMap, m.emissiveMap, m.alphaMap]) {
        if (tex?.isCanvasTexture && tex.image?.width && tex.image.height) maps.add(tex);
      }
    }
  });
  for (const map of maps) {
    // Three skips data transfer for textures already at the requested version.
    renderer.initTexture(map);
    yield;
  }
}

// Keep the current ship playable until its replacement is complete. Each
// yield is a cancellation point, including before the first expensive step.
// Returning the iterator runs the compiler's cleanup (including reattaching
// the cabin) before disposing a partially constructed hull.
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
export async function runShipSkinSwap({ build, current, prepare, commit, dispose,
  renderer, camera, scene, frame = nextFrame, budget = 4 }) {
  const work = { mesh: null };
  function* stages() {
    const mesh = yield* build(work);
    yield;
    prepare(mesh);
    yield;
    try { yield* uploadSkinMaps(renderer, mesh); }
    catch (e) { console.warn('[ship] deferred texture upload', e); }
    return mesh;
  }
  const steps = stages();
  try {
    let result;
    do {
      await frame();
      if (!current()) return null;
      const until = performance.now() + budget;
      do { result = steps.next(); } while (!result.done && performance.now() < until);
    } while (!result.done);
    const mesh = result.value;
    if (!current()) return null;
    // compileAsync polls program state. Never dispose a superseded ship
    // while the renderer can still be polling its materials.
    try { await compileShipForScene(renderer, mesh, camera, scene); }
    catch (e) { console.warn('[ship] shader warm-up skipped', e); }
    if (!current()) return null;
    await frame();
    if (!current()) return null;
    commit(mesh);
    work.mesh = null;
    return mesh;
  } finally {
    steps.return();
    if (work.mesh) dispose(work.mesh);
  }
}

// Advance the title ship in small scheduled slices. A quick Enter can finish the same
// iterator synchronously once the loadout is known. The only other outcome
// is cancellation, which never publishes a partial deck.
export function stageTitleShip({ build, key, current, publish, dispose, canAdvance = () => true,
  frame = requestAnimationFrame, now = () => performance.now(), budget = 3,
  warn = e => console.warn('[ship] title detail deferred until play', e) }) {
  const work = { mesh: null };
  let pending = true, steps;
  function cancel() {
    if (!pending) return;
    pending = false;
    try { steps?.return(); }
    finally { if (work.mesh) dispose(work.mesh); work.mesh = null; }
  }
  function advance(drain) {
    if (!pending) return null;
    try {
      steps ||= build(work);
      const deadline = now() + budget;
      do {
        const step = steps.next();
        if (step.done) {
          pending = false;
          work.mesh = null;
          return step.value;
        }
      } while (drain || now() < deadline);
    } catch (e) { cancel(); throw e; }
    return null;
  }
  function run() {
    if (!pending) return;
    if (!current()) return cancel();
    if (!canAdvance()) return frame(run); // admission owns the main thread; take() can still drain once needed
    try {
      const ship = advance(false);
      if (ship) publish(ship);
      else frame(run);
    } catch (e) { warn(e); }
  }
  frame(run);
  return {
    cancel,
    take(requested) {
      if (requested !== key) { cancel(); return null; }
      return advance(true);
    }
  };
}

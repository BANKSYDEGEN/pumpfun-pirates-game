// Per-ship shader inputs. X is speed relative to 10 m/s, Y is signed yaw rate.
// Two response times let fire and spray linger briefly after a change of course.
const states = new WeakMap();
const uniform = () => ({ value: { x: 0, y: 0 } });
export function motionOf(ship) {
  let state = states.get(ship);
  if (!state) {
    state = { flow: uniform(), trail: uniform(), yaw: null, bound: false };
    states.set(ship, state);
  }
  return state;
}

// Uncompiled ships also use animateShip, with no state allocation required.
export function currentFlow(ship) {
  return states.get(ship)?.flow.value;
}

function approach(v, x, y, dt, rate) {
  const k = 1 - Math.exp(-dt * rate);
  v.x += (x - v.x) * k;
  v.y += (y - v.y) * k;
}

export function stepShipMotion(ship, { dt = 0, speed = 0, alive = true } = {}) {
  const state = states.get(ship);
  if (!state) return;
  const yaw = ship.rotation.y;
  const last = state.yaw;
  state.yaw = alive && Number.isFinite(yaw) ? yaw : null;
  if (!alive || !(dt > 0 && dt <= 0.3)) {
    if (!alive || dt > 0.3) {
      state.flow.value.x = state.trail.value.x = 0;
      state.flow.value.y = state.trail.value.y = 0;
    }
    return;
  }
  let turn = 0;
  if (last !== null && state.yaw !== null) {
    const d = yaw - last;
    const angle = Math.atan2(Math.sin(d), Math.cos(d));
    // Ignore discontinuous corrections in a remote player's heading.
    if (Math.abs(angle) < 0.1 + dt * 3) turn = Math.max(-1, Math.min(1, angle / dt));
  }
  const drive = Number.isFinite(speed) ? Math.min(1, Math.abs(speed) / 10) : 0;
  approach(state.flow.value, drive, turn, dt, 8);
  approach(state.trail.value, drive, turn, dt, 2.8);
}

// Cached geometry, textures and shader programs stay shared. Each ship needs
// distinct material IDs for Three to upload uniforms on consecutive draws.
export function bindShipMotion(ship) {
  const state = motionOf(ship);
  if (state.bound) return;
  state.bound = true;
  const local = new Map();
  function bind(source) {
    const data = source?.userData;
    if (!source?.isMeshToonMaterial || !(data.shipMotion || data.uEdge)) return source;
    if (local.has(source)) return local.get(source);
    const material = source.clone();
    material.customProgramCacheKey = source.customProgramCacheKey.bind(source);
    material.onBeforeRender = source.onBeforeRender;
    material.onBeforeCompile = (s, renderer) => {
      source.onBeforeCompile(s, renderer);
      if (data.shipMotion) s.uniforms.uShipMotion = state.flow;
      if (s.uniforms.uCanvasMotion) s.uniforms.uCanvasMotion = state.flow;
    };
    local.set(source, material);
    return material;
  }
  ship.traverse(o => {
    if (o.material) o.material = Array.isArray(o.material) ? o.material.map(bind) : bind(o.material);
  });
  const previous = ship.userData.dispose;
  ship.userData.dispose = function () {
    for (const m of local.values()) m.dispose();
    local.clear();
    states.delete(ship);
    previous?.call(this);
  };
}

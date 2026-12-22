// Share a frame budget between hulls, wardrobe rebuilds, walkers and followers.
// Queued entries are replaceable. Never replay a network packet to build artwork.
export function arrivalQueue(frame, clock, maxWarm = 2) {
  const tasks = new Map();
  let pending = false, warming = 0;
  function request() {
    if (!pending && tasks.size && frame) { pending = true; frame(pump); }
  }
  function pump() {
    pending = false;
    const now = clock();
    let best = null, cost = Infinity;
    for (const [key, t] of tasks) {
      if (t.hull && warming >= maxWarm) continue;
      const rank = t.rank() - (now - t.at) * 0.5;
      if (rank < cost) { best = key; cost = rank; }
    }
    if (best == null) return; // next shader completion wakes the queue
    const t = tasks.get(best);
    tasks.delete(best);
    try {
      const work = t.run();
      if (t.hull && work?.then) {
        warming++;
        const done = () => { warming--; request(); };
        work.then(done, done);
      }
    } catch (error) { console.warn('[harbor] remote visual', error); }
    request();
  }
  return {
    add(key, run, rank = () => 0, hull = false) {
      if (!frame) return run();
      tasks.set(key, { run, rank, hull, at: tasks.get(key)?.at ?? clock() });
      request();
    },
    remove(key) { tasks.delete(key); },
    get size() { return tasks.size; }
  };
}

const mobile = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const arrivals = arrivalQueue(typeof requestAnimationFrame === 'function'
  ? fn => requestAnimationFrame(fn) : null, () => performance.now(), mobile ? 1 : 2);

export function nearRank(camera, obj) {
  const c = camera?.position;
  return c && obj ? Math.min(360, Math.hypot(c.x - obj.x, c.z - obj.z) || 0) : 0;
}

// Only throttle cosmetic work on stationary player ships. The camera can
// approach, a ship can transfer, or its new mesh can arrive on any frame.
export function mooredStep(e, dt, camera, crowded, low = mobile) {
  let span = 0;
  if (crowded && camera && e.mesh && e.net?.kind === 'player' && e.anchor && e._safe &&
      e.alive && !e.sinking && Math.abs(e.speed) < .05 && !e.turn &&
      e._visualMesh === e.mesh && Math.abs(e.x-e._visualX) + Math.abs(e.z-e._visualZ) < .1) {
    const d2 = e.mesh.position.distanceToSquared(camera.position);
    if (d2 > (low ? 155 : 230) ** 2) span = 1 / (low ? 10 : 15);
    else if (d2 > (low ? 70 : 110) ** 2) span = 1 / (low ? 20 : 30);
  }
  const elapsed = (e._visualDt || 0) + dt;
  if (span && elapsed + 1e-6 < span) { e._visualDt = elapsed; return 0; }
  e._visualX = e.x; e._visualZ = e.z; e._visualMesh = e.mesh; e._visualDt = 0;
  return elapsed;
}

// A transient RPC failure needn't throw away a healthy socket, all peers
// and their meshes. Always disconnect before the 20-second seat expires.
export function canKeepSeat(result, elapsed) {
  return elapsed >= 0 && elapsed < 17500 &&
    (result?.status >= 500 || (result?.state === 'error' && result.status === 0));
}

// Share a frame budget between hulls, wardrobe rebuilds, walkers and followers.
// Queued entries are replaceable. Never replay a network packet to build artwork.
export function arrivalQueue(frame, clock, maxWarm = 2, sliceMs = maxWarm === 1 ? 2.5 : 4) {
  const tasks = new Map();
  let pending = false, warming = 0, active = null;
  function request() {
    if (!pending && (active || tasks.size) && frame) { pending = true; frame(pump); }
  }
  function cancel(key) {
    if (!active || active.key !== key) return;
    const { steps } = active;
    active = null;
    // Run the compiler's finally blocks before releasing partial geometry.
    try { steps.return(); } catch (error) { console.warn('[harbor] cancel hull', error); }
  }
  function pump() {
    pending = false;
    const now = clock();
    let best = null, cost = Infinity;
    if (!active) {
      for (const [key, t] of tasks) {
        if (t.hull && warming >= maxWarm) continue;
        const rank = t.rank() - (now - t.at) * 0.5;
        if (rank < cost) { best = key; cost = rank; }
      }
      if (best == null) return; // next shader completion wakes the queue
    }
    try {
      let hull = true, work;
      if (!active) {
        const t = tasks.get(best);
        tasks.delete(best);
        hull = t.hull;
        work = t.run();
        if (hull && work?.next) active = { key: best, steps: work };
      }
      // Only one unfinished hull owns CPU time. The shader slots are
      // separate, so an async compile still leaves the queue free to work.
      if (active) {
        let result;
        do { result = active.steps.next(); } while (!result.done && clock() - now < sliceMs);
        if (!result.done) { request(); return; }
        active = null;
        work = result.value;
      }
      if (hull && work?.then) {
        warming++;
        const done = () => { warming--; request(); };
        work.then(done, done);
      }
    } catch (error) {
      if (active) cancel(active.key);
      console.warn('[harbor] remote visual', error);
    }
    request();
  }
  return {
    add(key, run, rank = () => 0, hull = false) {
      if (!frame) return run();
      cancel(key);
      tasks.set(key, { run, rank, hull, at: tasks.get(key)?.at ?? clock() });
      request();
    },
    // Expiration discards waiting work without synchronously closing an active compiler.
    removeQueued(key) { return tasks.delete(key); },
    remove(key) { tasks.delete(key); cancel(key); },
    get size() { return tasks.size + (active ? 1 : 0); }
  };
}

const mobile = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const arrivals = arrivalQueue(typeof requestAnimationFrame === 'function'
  ? fn => requestAnimationFrame(fn) : null, () => performance.now(), mobile ? 1 : 2);

export function nearRank(camera, obj) {
  const c = camera?.position;
  return c && obj ? Math.min(360, Math.hypot(c.x - obj.x, c.z - obj.z) || 0) : 0;
}

let nextPhase = 0;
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
  // Stagger the first sample as a group crosses a distance threshold.
  // All subsequent intervals retain the original cadence. A long frame
  // can resync the fleet, so spread it again on the next short frame.
  if (span && dt > 0 && dt < span) {
    if (e._visualSpan !== span) {
      const slots = Math.max(1, Math.ceil((span - 1e-6) / dt));
      e._visualDue = span * (1 + nextPhase++ % slots) / slots;
      e._visualSpan = span;
    }
    if (elapsed + 1e-6 < e._visualDue) { e._visualDt = elapsed; return 0; }
    e._visualDue = span;
  } else {
    e._visualSpan = 0;
    if (span && elapsed + 1e-6 < span) { e._visualDt = elapsed; return 0; }
  }
  e._visualX = e.x; e._visualZ = e.z; e._visualMesh = e.mesh; e._visualDt = 0;
  return elapsed;
}

// A transient RPC failure needn't throw away a healthy socket, all peers
// and their meshes. Always disconnect before the 20-second seat expires.
export function canKeepSeat(result, elapsed) {
  return elapsed >= 0 && elapsed < 17500 &&
    (result?.status >= 500 || (result?.state === 'error' && result.status === 0));
}

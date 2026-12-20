// The still and its trigger belong to the money-maker feature. An empty
// alcove stays walkable if that feature is disabled or its model fails.
export function cottageStillAnchor(W, D) {
  const x = W / 2 - 1.22, z = -D / 2 + 1.12;
  return {
    x, y: .14, z,
    // The pot faces -X, with the keg behind it and the tub on the +Z side.
    collider: { x: x + .15, z: z + .245, w: 1.45, d: 1.80, top: 2.05 },
    prompt: { x: x - 1.15, z: z + .10, r: 1.35, kind: 'house_still', label: 'COPPER RUM STILL' },
  };
}

export function installCottageStill(room, create) {
  const U = room.userData;
  const prior = room.getObjectByName?.('mm_rum_still');
  if (prior) return prior;
  const site = U.stillAnchor || cottageStillAnchor(U.W, U.D);
  const still = create();
  still.scale.setScalar(.85);
  still.position.set(site.x, site.y, site.z);
  still.rotation.y = -Math.PI / 2;
  room.add(still);
  const b = site.collider;
  const reserved = U.colliders.some(k => Math.abs(k.x - b.x) < .5 && Math.abs(k.z - b.z) < .5);
  if (!reserved) U.colliders.push(b);
  U.spots.still = site.prompt;
  return still;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sideAngles = [.58, -.58, 1.14, -1.14, 1.8, -1.8, 2.45, -2.45, Math.PI];

// Restrict the sight line in room space. Use a padded XZ slab for each
// furniture footprint. The tabletop can be seen over without stopping the
// camera at the front of the table. Stay below the lowest timber tie beam.
function aim(U, x, eye, z, reach, high, yaw) {
  const dx = clamp(-Math.sin(yaw) * reach, -U.W / 2 + .47 - x, U.W / 2 - .47 - x);
  const dz = clamp(-Math.cos(yaw) * reach, -U.D / 2 + .47 - z, U.D / 2 - .47 - z);
  let ceiling = U.H - .57, bedExit = 0;
  let y = clamp(high, .94, ceiling);
  let stop = 1;
  for (const c of U.colliders) {
    const a = c.x - x, b = c.z - z, w = c.w * .5 + .17, d = c.d * .5 + .17;
    const top = (c.top ?? 2.5) + .17;
    if (Math.abs(a) <= w && Math.abs(b) <= d) {
      // Posed pirates are deliberately inside their bed or chair footprint.
      // Keep the view under the near edge of the bed's fabric canopy.
      if (c.canopy) {
        const tx = dx ? (a + Math.sign(dx) * w) / dx : Infinity;
        const tz = dz ? (b + Math.sign(dz) * d) / dz : Infinity;
        bedExit = Math.min(tx, tz);
        // Retry at a neighbouring angle if this would film straight through
        // the headboard or the tied-back cloth at the front corner.
        if (dx * bedExit < a - w + .48) bedExit = Infinity;
        ceiling = Math.min(ceiling, eye + (c.canopy - .18 - eye) / Math.min(1, bedExit));
        y = Math.min(y, ceiling);
      }
      continue;
    }
    if (Math.abs(dx) < 1e-8 && Math.abs(a) > w) continue;
    if (Math.abs(dz) < 1e-8 && Math.abs(b) > d) continue;
    const tx = dx ? a / dx : 0, hx = dx ? w / Math.abs(dx) : Infinity;
    const tz = dz ? b / dz : 0, hz = dz ? d / Math.abs(dz) : Infinity;
    const enter = Math.max(0, tx - hx, tz - hz);
    const exit = Math.min(stop, tx + hx, tz + hz);
    if (enter > exit) continue;
    if (eye + (y - eye) * (y > eye ? enter : exit) >= top) continue;
    stop = Math.min(stop, enter);
  }
  // Ease the boom up when a wall is at the player's back. The camera is
  // never allowed to keep its old pitch inside a hat, beard or shoulder.
  const flat2 = stop * stop * (dx * dx + dz * dz);
  const lift = Math.sqrt(Math.max(0, 1.50 * 1.50 - flat2));
  const lx = x + dx * stop, lz = z + dz * stop;
  // The pendant hangs slightly lower than the rest of the truss.
  ceiling = Math.min(ceiling, 3.26 + .20 * (lx * lx + lz * lz));
  const lens = Math.min(ceiling, Math.max(y, eye + (y - eye) * stop, lift > 0 ? eye + lift : 0));
  return { x: lx, y: lens, z: lz, clear2: bedExit > stop ? 0 : flat2 + (lens - eye) ** 2 };
}

export function cottageCamera(U, origin, focus, yaw, pitch, distance) {
  const x = focus.x - origin.x, z = focus.z - origin.z;
  const eye = focus.y + focus.look - origin.y;
  const dist = clamp(distance || 4.4, focus.dMin, focus.dMax);
  const tilt = clamp(pitch ?? .16, -.45, .65);
  const reach = Math.cos(tilt) * dist, high = focus.y + focus.up - origin.y + Math.sin(tilt) * dist;
  let shot = aim(U, x, eye, z, reach, high, yaw);
  // When jumping beside a wall, or aiming through a bedpost, try the
  // nearest clear shoulder without changing the controls' yaw.
  if (shot.clear2 < 1.2 ** 2) {
    for (const delta of sideAngles) {
      const alt = aim(U, x, eye, z, Math.min(1.85, reach), high, yaw + delta);
      if (alt.clear2 > shot.clear2) shot = alt;
      if (shot.clear2 >= 1.2 ** 2) break;
    }
  }
  return { x: origin.x + shot.x, y: origin.y + shot.y, z: origin.z + shot.z };
}

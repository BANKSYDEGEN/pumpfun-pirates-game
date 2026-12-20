// Metres in the deck's own frame. +Z points to the bow, +X to port.
// The same stations drive the mesh, the reserved crew space and the route.
// No scene or input dependency. A future walker can follow path in either
// direction, treating each flight as a ramp between its two endpoints.
const point = (x, y, z) => ({ x, y, z });

function flight(x, fromZ, y, top) {
  const rise = top - y;
  const count = Math.ceil(rise / 0.235);
  const run = Math.max(rise * 0.855, count * 0.205);
  return { x, fromZ, toZ: fromZ - run, y, top, count,
    tread: run / count, riser: rise / count, width: 1.24 };
}

export function captainRoute({ zAt, tAt, deckAt, beam, roomTop, upperRise, boss }) {
  const t = 0.37, z = zAt(t), aft = zAt(0);
  const floor = zz => deckAt(tAt(zz));
  const x = 1.43;
  const lower = flight(x, z + 0.10, floor(z + 0.10), roomTop);
  const upper = upperRise > 0 ? flight(x, lower.toZ - 1.05, roomTop, roomTop + upperRise) : null;
  const frontZ = upper ? upper.toZ : lower.toZ;
  const sternZ = aft + 0.13;
  const helmY = upper ? upper.top : roomTop;
  const wheelZ = sternZ + Math.min(2.24, (frontZ - sternZ) * 0.65);
  const helm = point(-Math.min(1.24, beam * 0.174), helmY, wheelZ);
  const stand = point(helm.x, helmY, wheelZ - 0.40 * (boss ? 1.6 : 1.35));
  const door = { x: 0, y: floor(z), z, width: 1.28, height: 2.34 };
  const turnZ = z + 0.82;
  const path = [];
  // Start inside the quarters, keeping the path on the actual deck sheer.
  const inside = lower.toZ - 0.56;
  const samples = Math.ceil((z - inside) / 0.32);
  for (let i = 0; i <= samples; i++) {
    const zz = inside + (z - inside) * i / samples;
    path.push(point(0, floor(zz), zz));
  }
  path.push(point(0, floor(turnZ), turnZ), point(x, floor(turnZ), turnZ));
  for (const f of upper ? [lower, upper] : [lower]) {
    path.push(point(x, f.y, f.fromZ), point(x, f.top, f.toZ));
  }
  // Cross astern of the wheel, not through the wheel or its pedestal.
  path.push(point(x, helmY, stand.z), stand);
  return {
    radius: 0.45, height: 2.1, door, sternZ, lower, upper, helm, stand, path,
    upperWidth: Math.max(4.46, beam * 0.55),
    // Keep both bottom landings free of shot racks, kegs, crew and gunners.
    reserved: [-2.13, 2.13, z - 0.05, turnZ + 0.49],
  };
}

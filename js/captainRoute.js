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
  const upperWidth = Math.max(4.46,beam*.55);
  if(upper){
    // Mirror the platform's full beam. The two handrails sit at the
    // outer edges; only the standard walking radius is inset at runtime.
    upper.x=0;upper.width=upperWidth;upper.walkX=x;
  }
  const frontZ = upper ? upper.toZ : lower.toZ;
  const sternZ = aft + 0.13;
  // Retract only the raised stern face; the quarter roof and gallery below
  // already span full beam. This opens a genuine railed crosswalk aft.
  const helmY = upper ? upper.top : roomTop;
  const wheelZ = sternZ + Math.min(2.24, (frontZ - sternZ) * 0.65);
  const helm = point(-Math.min(1.24, beam * 0.174), helmY, wheelZ);
  const stand = point(helm.x, helmY, wheelZ - 0.40 * (boss ? 1.6 : 1.35));
  const plinthAft=upper?Math.min(sternZ+1.27,stand.z-.31):sternZ;
  const door = { x: 0, y: floor(z), z, width: 1.28, height: 2.34, closed: true };
  const turnZ = z + 0.82;
  // Deck entry and the return from ship_quarters share one landing.
  // Keep the player's feet and camera outside the closed companionway.
  const path = [point(0, floor(turnZ), turnZ), point(x, floor(turnZ), turnZ)];
  for (const f of upper ? [lower, upper] : [lower]) {
    const lane=f.walkX??f.x;
    path.push(point(lane,f.y,f.fromZ),point(lane,f.top,f.toZ));
  }
  // Cross astern of the wheel, not through the wheel or its pedestal.
  path.push(point(x, helmY, stand.z), stand);
  return {
    radius: 0.45, height: 2.1, door, sternZ, plinthAft, lower, upper, helm, stand, path,
    upperWidth,
    // Keep both bottom landings free of shot racks, kegs, crew and gunners.
    reserved: [-2.13, 2.13, z - 0.05, turnZ + 0.49],
  };
}

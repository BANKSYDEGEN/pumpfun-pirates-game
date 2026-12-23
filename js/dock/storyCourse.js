// Harbor coordinates. The bearing of each approach sets the line between the
// buoys. The first point is a heading reference only, never another objective.
function route([px, pz], waypoints) {
  return waypoints.map(([x, z, name, r = 26]) => {
    const length = Math.hypot(x - px, z - pz);
    const nx = (x - px) / length, nz = (z - pz) / length;
    px = x; pz = z;
    return { x, z, name, r, nx, nz };
  });
}

// Preserve gate counts in the optional west-bay-only mode so a saved course
// can always be finished, even if the captain changes modes between sessions.
const westOnly = typeof location !== 'undefined' && new URLSearchParams(location.search).get('sailall') === '0';
export const COURSES = {
  soundings: route([210, -10], [
    [65, -44, 'Pier mouth'], [-82, -161, 'West channel'], [34, -305, 'Sandbar Light'],
  ]),
  blockade: westOnly ? route([90, 36], [
    [43, 204, 'Cannon Headland'], [-135, 289, 'South watch'],
    [-271, 111, 'Outer patrol'], [-86, -100, 'West channel'],
  ]) : route([90, 36], [
    [51, 245, 'Cannon Headland'], [223, 616, 'South watch'],
    // The old third gate is now on Pilly Island's west beach. Run the
    // same four-gate course through the cleared channel to the north.
    [420, 570, 'Pilly Island Channel'], [624, 497, 'Twin passage'],
  ]),
  escape: westOnly ? route([25, -243], [
    [-137, -283, 'North watch'], [-294, -105, 'Outer reef'], [-287, 108, 'West watch'],
    [-121, 235, 'South channel'], [56, 109, 'Harbor mouth'],
  ]) : route([1210, -506], [
    [1105, -540, 'Northeast watch'], [898, -710, 'Outer reef'], [613, -767, 'North islet'],
    [310, -577, 'West watch'], [22, -313, 'Sandbar channel'],
  ]),
};

export function courseGate(id, passed) {
  const gates = COURSES[id];
  return Array.isArray(gates) && Number.isInteger(passed) ? gates[passed] ?? null : null;
}

export function courseBearing(gate, ship) {
  if (!gate || !Number.isFinite(ship?.x) || !Number.isFinite(ship?.z)) return '';
  const angle = Math.atan2(gate.x - ship.x, ship.z - gate.z);
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(angle * 4 / Math.PI) & 7];
}

// Intersect the actual movement segment with the finite opening. Crossing in
// either direction lets a missed turn be corrected without repeating a leg.
export function crossedGate(g, prev, ship) {
  if (!g || !prev || !ship || ship.alive === false || ship.anchor || ship._canoeAway || ship.sinking > 0) return false;
  const dx = ship.x - prev.x, dz = ship.z - prev.z;
  if (dx * dx + dz * dz > 16 * 16) return false; // recall or respawn jump
  const normal = dx * g.nx + dz * g.nz;
  if (Math.abs(normal) < 1e-6) return false;
  const x = prev.x - g.x, z = prev.z - g.z;
  const t = -(x * g.nx + z * g.nz) / normal;
  return t >= 0 && t <= 1 && Math.abs((x + dx * t) * g.nz - (z + dz * t) * g.nx) <= g.r;
}

// One vertex-colored mesh per buoy. The striped float, mast, signal pennant
// and lantern share a draw call. No point lights, textures or solid colliders.
function buoyGeometry(T, side) {
  const points = [], colors = [], color = new T.Color();
  const paint = side > 0 ? 0xf04735 : 0x16c9ad;
  const iron = 0x26333a, brass = 0xe49f46, ivory = 0xffefc4;
  function face(a, b, c, hex, shade = 1) {
    points.push(...a, ...b, ...c);
    color.setHex(hex).multiplyScalar(shade);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  // Each band extends from the last ring to [height, radius].
  const corner = (angle, h, w) => [w * Math.cos(angle), h, w * Math.sin(angle)];
  let y = -1.25, radius = 1.15;
  for (const [top, r, hex] of [
    [0.4, 1.65, iron], [0.65, 1.65, brass], [1.4, 1.32, paint],
    [1.91, 1.10, ivory], [2.46, 0.85, paint], [2.7, 0.24, iron],
    [7.3, 0.17, iron], [7.65, 0.87, brass], [7.84, 0.87, iron],
    [8.18, 0.83, 0xffad28], [9.12, 0.83, 0xfff8b0], [9.42, 0.92, 0xffad28],
    [9.6, 1, iron], [10.2, 0.23, paint], [10.6, 0, brass],
  ]) {
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, b = a + Math.PI / 4;
      const p = corner(a, y, radius), q = corner(b, y, radius);
      const u = corner(a, top, r), v = corner(b, top, r);
      const shade = top > 7.84 && top < 9.6 ? 1 : 0.76 + 0.24 * Math.cos(a);
      face(p, u, q, hex, shade);
      if (r > 0) face(u, v, q, hex, shade);
    }
    y = top; radius = r;
  }
  const a = [0, 7.0, 0], b = [0, 4.0, 0], c = [-1.15 * side, 6.6, 0.26];
  const d = [-1.15 * side, 4.4, 0.26], e = [-4.7 * side, 5.48, -0.12];
  face(a, b, c, ivory); face(b, d, c, ivory); face(c, d, e, paint);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geo;
}

export function createStoryCourse(T, root, waterAt) {
  let active = null, previous = null, buoys = null, time = 0;
  function tick(id, passed, ship, dt = 0) {
    const gate = courseGate(id, passed);
    if (!gate || !ship || !Number.isFinite(ship.x) || !Number.isFinite(ship.z) ||
        ship.alive === false || ship.sinking > 0 || ship._canoeAway) {
      if (active) {
        active = previous = null;
        for (const buoy of buoys) buoy.visible = false;
      }
      return false;
    }
    if (!buoys) {
      const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false, fog: false });
      buoys = [1, -1].map(side => {
        const buoy = new T.Mesh(buoyGeometry(T, side), mat);
        buoy.name = side > 0 ? 'story_port_buoy' : 'story_starboard_buoy';
        root.add(buoy);
        return buoy;
      });
    }
    if (gate !== active) {
      previous = null; active = gate;
      buoys.forEach((buoy, i) => {
        const offset = i === 0 ? gate.r : -gate.r;
        buoy.position.set(gate.x + gate.nz * offset, 0, gate.z - gate.nx * offset);
        buoy.rotation.order = 'YXZ';
        buoy.rotation.y = Math.atan2(gate.nx, gate.nz);
        buoy.visible = true;
      });
    }
    time += dt;
    for (let i = 0; i < 2; i++) {
      const { position: p, rotation } = buoys[i];
      p.y = waterAt?.(p.x, p.z) ?? 0;
      rotation.z = 0.05 * Math.sin(1.65 * time + i * 2);
    }
    if (ship.anchor) { previous = null; return false; }
    const crossed = crossedGate(gate, previous, ship);
    previous ??= {};
    previous.x = ship.x; previous.z = ship.z;
    return crossed;
  }
  return { tick };
}

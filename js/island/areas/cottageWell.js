// Local origin is WELL at grade. +Z faces the playable toss point, WELL_RIM.
// The bucket hangs to the left of the coin arc and the water stays at +1.06.
import * as THREE from 'three';

export function addWell(emit, tier) {
  const ornate = tier === 'near', pi = Math.PI;
  const e = emit.at(0, 0, 0, Math.atan2(1.45, .85));
  const oak = 0x71432c, end = 0x472e25, bronze = 0xba8946;
  const iron = 0x363430, line = 0xbb915a, green = 0x35635d;
  const stone = [0xb4a287, 0xc9bda5, 0xad9981, 0xcbb397, 0xbeb49d, 0xbfa688];
  const clay = [0xb45536, 0xc76b43, 0xa64c31, 0xc35937, 0xce754c];
  // Group masonry and tile faces by material instead of allocating hundreds
  // of tiny geometries. Flat normals retain chisel cuts and the tile lips.
  const batches = new Map();
  function face(color, kind, a, b, c, d) {
    let batch = batches.get(color);
    if (!batch) batches.set(color, batch = { kind, p: [] });
    batch.p.push(...a, ...b, ...c);
    if (d) batch.p.push(...a, ...c, ...d);
  }
  function drum(rt, rb, height, x, y, z, color, kind, n = 8, open = false, axisX = false) {
    const g = new THREE.CylinderGeometry(rt, rb, height, n, 1, open);
    if (axisX) g.rotateZ(pi / 2);
    e(g.translate(x, y, z), color, kind);
  }
  function rod(a, b, r, color, kind, n = 5) {
    const v = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(v);
    v.addScaledVector(d, .5);
    const g = new THREE.CylinderGeometry(r, r, d.length(), n, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    e(g.translate(v.x, v.y, v.z), color, kind);
  }

  // Deep skirt, recessed lime mortar, alternating courses and overhanging
  // coping. Each cap has its own radial joints and a worn bevel at the edge.
  const count = ornate ? 16 : 12;
  drum(1.15, 1.21, .5, 0, -.07, 0, 0x847967, 'stone', count, true);
  e(new THREE.RingGeometry(1.01, 1.15, count).rotateX(-pi / 2).translate(0, .18, 0), 0x9c9078, 'stone');
  drum(1.054, 1.059, 1, 0, .63, 0, ornate ? 0x776956 : 0xb6a58c, 'stone', count * 2, true);
  e(new THREE.RingGeometry(.816, 1.16, count * 2).rotateX(-pi / 2).translate(0, 1.185, 0), 0x736557, 'stone');
  e(new THREE.CircleGeometry(.938, count * 2).rotateX(-pi / 2).translate(0, 1.06, 0), 0x216367, 'water');
  const at = (angle, radius, h) => [Math.sin(angle) * radius, h, Math.cos(angle) * radius];
  for (let i = 0; i < count; i++) {
    const l = i * 2 * pi / count, r = (i + 1) * 2 * pi / count;
    face(0x584f41, 'stone', at(l, .847, 1.189), at(r, .847, 1.189), at(r, .847, 1.02), at(l, .847, 1.02));
  }
  for (let row = ornate ? 0 : 3; row <= 3; row++) {
    const cap = row === 3, lo = cap ? 1.088 : .174 + row * .304;
    for (let i = 0; i < count; i++) {
      const a = (i + (row % 2) * .5) * 2 * pi / count + .006;
      const b = a + 2 * pi / count - .012;
      const r = cap ? 1.205 : 1.109 + (i * 7 + row) % 4 * .006;
      const hi = cap ? 1.244 : lo + .291;
      const c = cap ? stone[1 + i % 2 * 2] : stone[(i * 7 + row * 3 + Math.floor(i / 4)) % stone.length];
      const l = at(a, r, lo), m = at(b, r, lo);
      const u = at(a, r, hi - .021), v = at(b, r, hi - .021);
      const t = at(a, r - .026, hi), s = at(b, r - .026, hi);
      face(c, 'stone', l, m, v, u);
      face(c, 'stone', u, v, s, t);
      if (cap) {
        const j = at(a, .808, hi), k = at(b, .808, hi);
        face(c, 'stone', t, s, k, j);
        face(0x938571, 'stone', j, k, at(b, .808, 1.025), at(a, .808, 1.025));
        face(0x867963, 'stone', l, at(a, .808, lo), at(b, .808, lo), m);
      }
      if (ornate) {
        const ri = cap ? .808 : 1.063;
        face(0x938571, 'stone', l, t, at(a, ri, hi), at(a, ri, lo));
        face(0x938571, 'stone', m, at(b, ri, lo), at(b, ri, hi), s);
      }
    }
  }
  // Mortised frame with flared knees under a square hipped canopy.
  for (const side of [-1, 1]) {
    const x = side * .994;
    e.box(.198, 1.8, .22, x, 2.13, 0, oak, 'wood');
    e.box(.245, .23, .256, x, 1.346, 0, green, 'metal');
    e.box(.185, .156, 2.65, x, 3.028, 0, end, 'wood');
    e.box(2.74, .14, .103, 0, 3.101, side * 1.32, oak, 'wood');
    e.box(.103, .14, 2.535, side * 1.32, 3.101, 0, oak, 'wood');
    if (ornate) {
      for (const sign of [-1, 1]) {
        e.box(.126, .799, .135, x, 2.77, sign * .371, oak, 'wood', 0, sign * .95);
        e.box(.256, .076, .044, x, 2.333, sign * .116, bronze, 'brass');
      }
      e.box(.302, .071, .311, x, 1.451, 0, bronze, 'brass');
      e.box(.277, .093, .318, x, 2.938, 0, green, 'paint');
      e.box(.714, .111, .135, side * .703, 2.796, 0, end, 'wood', 0, 0, side * -.64);
      drum(.133, .133, .126, side * 1.119, 2.333, 0, iron, 'metal', 9, false, true);
    }
  }
  e.box(2.71, .158, .191, 0, 3.027, 0, oak, 'wood');
  // Hand crank, spool, and tarred brass-bound pail.
  drum(.091, .091, 2.5, 0, 2.333, 0, end, 'wood', 10, false, true);
  e.box(.059, .369, .064, 1.221, 2.182, 0, iron, 'metal');
  drum(.043, .043, .247, 1.328, 2.014, 0, bronze, 'brass', 6, false, true);
  if (ornate) {
    for (const x of [-.765, -.219]) drum(.149, .149, .039, x, 2.333, 0, bronze, 'brass', 10, false, true);
    for (let i = 0; i < 8; i++) drum(.112, .113, .061, -.714 + i * .063, 2.333, 0, i % 2 ? 0xbe975b : line, 'cloth', 10, true, true);
  } else drum(.113, .113, .526, -.49, 2.333, 0, line, 'cloth', 8, false, true);
  const bx = -.493, bz = .102, top = [bx, 1.82, bz];
  rod(top, [bx, 2.34, bz], ornate ? .018 : .022, line, 'cloth');
  if (ornate) {
    // Staved pail and curved bail, fitted to the existing suspension point.
    // Keep the toss path and all other well geometry unchanged.
    const bail = i => [bx + .193 * Math.cos(i * pi / 10), 1.531 + .289 * Math.sin(i * pi / 10), bz];
    for (let j = 0; j < 10; j++) rod(bail(j), bail(j+1), .012, iron, 'metal', 5);
    for (const s of [-1, 1]) drum(.028, .028, .043, bx+s*.185, 1.531, bz, bronze, 'brass', 7, false, true);
    for (let i = 0; i < 3; i++) drum(.031, .031, .022, bx, 1.835+i*.021, bz, i===1 ? oak : line, 'cloth', 7, true);
    const q = (j,t,r) => [bx+r*Math.sin(j*pi/6),t,bz+r*Math.cos(j*pi/6)];
    const staves = [0x8c5129,0x724122,0x945432,0x9a6738,0x965a34];
    for (let j = 0; j < 12; j++) {
      const h = 1.596+.006*Math.sin(j*3.54), nextH = 1.596+.006*Math.sin((j+1)%12*3.54);
      const a=q(j,h,.184), b=q(j+1,nextH,.184), c=q(j+1,nextH,.161), d=q(j,h,.161);
      face(staves[j%staves.length], 'wood', q(j,1.277,.142), q(j+1,1.277,.142), b,a);
      face(0xbb874e, 'wood', a,b,c,d);
      face(end, 'wood', d,c,q(j+1,1.48,.147),q(j,1.48,.147));
    }
    drum(.153,.153,.011,bx,1.503,bz,0x21454a,'metal',12);
    e(new THREE.RingGeometry(.092,.099,12).rotateX(-pi/2).translate(bx,1.511,bz),0x538481,'metal');
  } else {
    for (const sign of [-1, 1]) rod(top, [bx + sign * .174, 1.568, bz], .014, iron, 'metal');
    drum(.184, .142, .31, bx, 1.432, bz, 0x98603a, 'wood', 9, true);
    e(new THREE.CircleGeometry(.182, 9).rotateX(-pi / 2).translate(bx, 1.574, bz), end, 'wood');
  }
  for (const t of [.1, .88]) {
    const r = (ornate ? .153 : .15) + .042 * t;
    drum(r, r - .004, .037, bx, 1.277 + t * .31, bz, bronze, 'brass', ornate ? 12 : 9, true);
  }

  // The roof has a closed soffit, a dark clay bed and shingle courses with
  // individual projecting lips. Raked hip rolls run right down to the eaves.
  const tile = (q, r, h, t) => {
    const s = Math.sin(q * pi / 2), c = Math.cos(q * pi / 2);
    return [r * (t * c + s), h, r * (c - t * s)];
  };
  const peak = [0, 4.047, 0], radius = 1.419, eave = 3.166;
  for (let q = 0; q < 4; q++) {
    const a = tile(q, radius, eave, -1), b = tile(q, radius, eave, 1);
    face(ornate ? 0x743422 : clay[q], 'tile', a, b, peak);
    face(end, 'wood', b, a, [0, eave, 0]);
    rod(a, peak, .054, 0xcf7146, 'tile', 7);
    if (!ornate) continue;
    for (let row = 0; row < 5; row++) {
      const n = 12 - row * 2, r = radius - row * .273, h = eave + row * .1695;
      const topR = r - .273;
      for (let i = 0; i < n; i++) {
        const tint = clay[(i * 3 + q * 2 + row + Math.floor(i / 3)) % clay.length];
        const l = i * 2 / n - .991, u = (i + 1) * 2 / n - 1.009;
        const p = tile(q, r, h + .05, l), s = tile(q, r, h + .05, u);
        face(tint, 'tile', p, s, tile(q, topR, h + .174, u), tile(q, topR, h + .174, l));
        face(0x94412b, 'tile', tile(q, r, h, l), tile(q, r, h, u), s, p);
      }
    }
  }
  drum(.062, .185, .168, 0, 4.059, 0, green, 'metal', 8);
  e(new THREE.IcosahedronGeometry(.099, 0).translate(0, 4.189, 0), bronze, 'brass');
  drum(0, .054, .181, 0, 4.329, 0, bronze, 'brass', 6, true);
  for (const [color, { kind, p }] of batches) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    e(g, color, kind);
  }
}

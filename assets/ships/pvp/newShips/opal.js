// OPAL EMPEROR · shell nacre over lagoon-blue hulls, champagne gold fittings and an imperial crown.
import { THREE, Parts, partsMat, addParts, glows, dressShip, frame, cached, dimLights, hash } from './kit.js';
import { liftRig, signatureWake } from '../pvpKit.js';

export const OPAL = {
  id: 'opal', name: 'OPAL EMPEROR', price: 0, premium: 'pvp', crewOutfit: 'opal', // [Emerly prestige outfits] own crew palette (js/crew.js OUTFIT.opal; was 'diamond')
  blurb: 'Mother-of-pearl over lagoon-blue planks, crowned in champagne gold.',
  palette: { seed: 211, wood: 0x6c9ea8, artBody: 0x83b4b8, band: 0xe6e6e4, stripe: 0xd1b17b, band2: 0x839baf, tar: 0x526776, trim: 0xeacb91, artTrim: 0xdcb578, sail: 0xf2eeff, patch: [0xe6e0ff, 0xfff4fb], hem: 0xd8cff8, lantern: 0xfff2ff, window: 0xfff0ff, stripes: 0xe0d8ff },
  sail: { bg: '#ece8ff', badge: '#7a6ab8', lines: 'rgba(180,160,255,0.12)', border: '#ffd27a' },
  flag: { bg: '#e8e2ff', badge: '#5a4a98', border: '#ffd27a' },
  parts: { oak: 0xd8d2ee, plank: 0xe8e4f4, deck: 0xf0ecff, iron: 0x6a6490, gold: 0xffd27a, glow: 0xfff2ff },
  swatch: { hull: '#83b4b8', band: '#e6e6e4', stripe: '#dcb578', sail: '#ece8ff', trim: '#ffd27a', diamond: true },
};
const GLSL = `
void shipFx(inout vec3 base, inout vec3 emit, vec3 P, vec3 W, vec3 N, vec3 Nf, vec3 Rw, float fres, float lum, vec2 uv){
  const vec3 ivory = vec3(0.86, 0.89, 0.87);
  if (NS_ROLE == 3.0) {
    base *= 0.87;
    emit += base * (0.09 + 0.15 * smoothstep(-0.35, 0.65, Rw.y) + 0.20 * fres);
    return;
  }
  if (NS_ROLE == 2.0) { // keep the fabric, stitching and skull mark, not crystal tiles
    base *= vec3(0.94, 0.98, 1.0);
    emit += base * (0.065 + fres * 0.10);
    return;
  }
  if (NS_ROLE == 4.0 || NS_ROLE == 6.0) {
    base *= 0.91;
    emit += ivory * (0.04 + fres * 0.09);
    return;
  }
  // Slow, broad growth layers, not flashing screen-space facets. The sheen shifts
  // only from cool lagoon to rose-lilac; ivory is the dominant facing surface.
  float band = 0.5 + 0.5 * sin(P.y * 2.15 + P.z * 0.23 + sin(P.z * 0.31) * 0.85);
  vec3 sheen = mix(vec3(0.25, 0.64, 0.69), vec3(0.66, 0.49, 0.66), band * 0.74);
  float body = NS_ROLE == 0.0 ? 1.0 : 0.0;
  float lower = 1.0 - smoothstep(0.45, 3.7, P.y);
  vec3 shell = mix(ivory, vec3(0.24, 0.51, 0.56), lower * body * 0.85);
  base = mix(base, shell * (0.76 + 0.24 * lum), 0.36 + body * 0.22);
  emit += mix(shell, sheen, 0.22 + fres * 0.57) * (0.045 + band * 0.038 + fres * 0.22);
}`;
const S = { id: 'opal', glsl: GLSL, finish: { detail: 0.55, shade: 0.65, clip: 0.45 } };

// Closed, continuous crown carcass: lower bevel / scalloped silhouette / inner
// return in one mesh. The gaps between peaks stay visible from the waterline.
function imperialCoronet(r, points) {
  const rings = [[1.00,0.02],[1.05,0.17],[1.02,0.67],[0.90,0.67],[0.94,0.17],[0.91,0.02]];
  const count = points * 4, pos = [], idx = [];
  const relief = [0.96, 0.27, 0, 0.27];
  for (let j = 0; j < rings.length; j++) for (let k = 0; k < count; k++) {
    const a = 2 * Math.PI * k / count, [rr, y] = rings[j];
    pos.push(r * rr * Math.cos(a), y + ((j === 2 || j === 3) ? relief[k % 4] : 0), r * rr * Math.sin(a));
  }
  for (let j = 0; j < rings.length; j++) for (let k = 0; k < count; k++) {
    const a = j * count + k, b = j * count + (k + 1) % count;
    const c = ((j + 1) % rings.length) * count + k, d = ((j + 1) % rings.length) * count + (k + 1) % count;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function geos(ud, q) {
  const low = q === 'low', F = frame(ud), seg = low ? 6 : 10, P = new Parts(), C = new Parts();
  const GOLD = 0xe8bf7f, OPAL_C = 0xe2f0ef;
  // prow: gold mount + big opal prism gem in front of the figurehead
  const [fx, fy, fz] = F.fig.p;
  P.add(new THREE.ConeGeometry(0.55, 1.1, 8, 1), { p: [fx, fy + 0.85, fz + 0.6], color: GOLD, fx: 1 });
  P.add(new THREE.OctahedronGeometry(0.95, 0), { p: [fx, fy + 1.9, fz + 0.75], s: [0.8, 1.35, 0.8], color: OPAL_C, fx: 3 });
  // opal orbs on gold posts along both rails
  const N = low ? 4 : 6;
  for (let i = 0; i < N; i++) { const t = 0.36 + i / (N - 1) * 0.46, z = F.zAt(t), y = F.railY(t) + 0.3, x = F.halfW(t) * 1.04;
    P.mirror(sx => { P.add(new THREE.CylinderGeometry(0.09, 0.12, 0.55, 6), { p: [sx * x, y - 0.25, z], color: GOLD, fx: 1 });
      P.add(new THREE.SphereGeometry(0.26, seg, Math.max(4, seg - 3)), { p: [sx * x, y + 0.2, z], color: OPAL_C, fx: 3 }); }); }
  // stern: gold finials with opal orbs on the castle corners + an opal crest on the taffrail
  P.mirror(sx => { P.add(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 8), { p: [sx * 2.3, F.railY(0.04) + 0.45, F.zAt(0.04)], color: GOLD, fx: 1 });
    P.add(new THREE.SphereGeometry(0.4, seg, Math.max(4, seg - 3)), { p: [sx * 2.3, F.railY(0.04) + 1.1, F.zAt(0.04)], color: OPAL_C, fx: 3 }); });
  P.add(new THREE.TorusGeometry(0.85, 0.12, 6, low ? 12 : 20), { p: [0, 5.6, F.zAt(0.0) - 0.42], color: GOLD, fx: 1 });
  P.add(new THREE.CircleGeometry(0.78, low ? 10 : 16), { p: [0, 5.6, F.zAt(0.0) - 0.47], r: [0, Math.PI, 0], color: OPAL_C, fx: 3 });
  // crown (built at the origin; parented to the flag pole knob)
  const R = 1.25, pts = low ? 6 : 8;
  C.add(imperialCoronet(R, pts), { color: GOLD, fx: 1 });
  C.add(new THREE.TorusGeometry(R * 1.05, 0.07, 3, pts * 2), { p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0], color: 0xb6844c, fx: 1 });
  for (let i = 0; i < pts; i++) { const a = i / pts * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
    C.add(new THREE.OctahedronGeometry(0.18, 0), { p: [x * 1.02, 1.66, z * 1.02], s: [0.9, 1.1, 0.9], color: 0xffebbf, fx: 1 });
    C.add(new THREE.OctahedronGeometry(0.2, 0), { p: [Math.cos(a + Math.PI / pts) * R * 1.03, 0.4, Math.sin(a + Math.PI / pts) * R * 1.03], color: i % 2 ? 0xb4a0c3 : 0x86c2bf, fx: 0 }); }
  for (const a of [0, Math.PI / 2]) C.add(new THREE.TorusGeometry(R * 0.85, 0.09, 4, 10, Math.PI), { p: [0, 0.7, 0], r: [0, a, 0], color: GOLD, fx: 1 }); // arches
  C.add(new THREE.OctahedronGeometry(0.42, 0), { p: [0, 1.75, 0], s: [1, 1.3, 1], color: OPAL_C, fx: 3 });
  C.add(new THREE.SphereGeometry(R * 0.8, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), { p: [0, 0.2, 0], color: 0x483663, fx: 0 }); // velvet cap
  // glows: sparse nacre flecks on the hull and quiet rig motes, crown + prow gem glow
  const G = [], pal = [0xfff2df, 0xe0d0e9, 0xc6e5e2, 0xffe2b8, 0xdce5ea];
  const ns = low ? 4 : 9;
  for (let i = 0; i < ns; i++) { const t = 0.05 + hash(i) * 0.9, side = i % 2 ? 1 : -1, up = hash(i + 50);
    G.push([side * F.halfW(t) * 1.05, F.top(t) - 2.4 + up * 3.4, F.zAt(t), 0.55 + hash(i + 9) * 0.5, pal[i % 5], 4, hash(i + 3)]); }
  const nm = low ? 0 : 4;
  for (let i = 0; i < nm; i++) { const a = i / nm * 6.283, r = 6 + hash(i + 20) * 5; G.push([Math.cos(a) * r, 6 + hash(i + 30) * 12, F.zAt(0.57) + Math.sin(a) * r, 0.5 + hash(i + 7) * 0.4, pal[(i + 1) % 5], 1, hash(i + 11)]); }
  G.push([fx, fy + 1.9, fz + 0.75, 2.4, 0xf0d8ff, 3, 0.2]);
  return { parts: P.build(), crown: C.build(), glow: G };
}

export function opalPartsOverride(ship, ctx) {
  const q = ctx.quality, G = cached('opal', ctx.ud, q, () => geos(ctx.ud, q));
  dressShip(ship, ctx, S, { outline: 0x223547, glow: 0xe9ddd2, rope: 0xa79d8a });
  const pm = partsMat(S, q);
  addParts(ctx, G.parts, pm, { outline: 0.04 });
  const pole = ctx.base.flagPole;
  if (pole) { const knob = pole.children.find(o => o.isMesh && o.geometry?.type === 'SphereGeometry'), top = knob ? knob.position.y : 4.4;
    const holder = new THREE.Group(); holder.position.set(0, top - 0.2, 0); holder.scale.setScalar(Math.max(1, ctx.len / 17.5)); ctx.add(holder, pole);
    addParts(ctx, G.crown, pm, { parent: holder, outline: 0.03 });
    glows(ctx, 'opal-crown' + q, [[0, 1.75, 0, 2.2, 0xf4e0ff, 3, 0.5], [0, 2.4, 0, 1.4, 0xffffff, 4, 0.1]], { parent: holder }); }
  glows(ctx, 'opal' + q + ctx.len.toFixed(1), G.glow, { center: [0, frame(ctx.ud).zAt(0.57)] });
  dimLights(ship, 0.4);
  signatureWake(ship, ctx, { c0: 0xffffff, c1: 0xa4cdd3, n: 44, size: 370, rise: 1.4 });
  liftRig(ctx, { lift: 0.6, sx: 1.12, sy: 1.26, sz: 1.12 });
}
OPAL.partsOverride = opalPartsOverride;
export default OPAL;


// OPAL EMPEROR · shell nacre over lagoon-blue hulls, champagne gold fittings and an imperial crown.
import { THREE, Parts, partsMat, addParts, glows, dressShip, frame, clearBoardingRail, boardingRailKey, cached, dimLights, hash } from './kit.js';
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
  const vec3 pearl = vec3(0.91, 0.94, 1.0);
  const vec3 gold = vec3(1.0, 0.73, 0.40);
  float gleam = nsSurge(P) * (0.48 + 0.52*nsDrive);
  if (NS_ROLE == 4.0 || NS_ROLE == 6.0) {
    base *= vec3(0.83, 0.90, 0.93);
    emit += pearl * fres * 0.10; return;
  }
  if (NS_ROLE == 3.0 || NS_ROLE == 7.0) {
    base = mix(base, gold, 0.42) * 0.64;
    emit += gold * (0.36*nsEnv(Rw, gold) + 0.21*fres + 0.27*gleam); return;
  }

  // Thin film colours slide with the reflected sky. Growth layers stay fixed in the shell.
  float layer = 1.48*P.y + 0.17*P.z + 0.47*sin(0.62*P.z + 0.34*P.y);
#ifndef NS_LOW
  layer += 0.52*(nsN(P*vec3(0.46, 1.2, 0.43))-0.5);
#endif
  float phase = 0.36*layer + 0.34*Rw.y + 0.14*Rw.x + 0.28*fres + 0.068*uNT + 0.12*nsTurn;
  vec3 fire = nsRainbow(phase);
  vec3 sheen = vec3(0.17, 0.28, 0.45) + fire*vec3(0.83, 0.72, 0.55);
  if (NS_ROLE == 5.0) {
    // A bright core and sharp reflected facets on the imperial stones.
    vec3 facet = nsRainbow(phase + 0.23*Nf.x + 0.17*Nf.y);
    base = mix(sheen, facet, 0.58) * 0.52;
    emit += facet*(0.34 + 0.9*gleam) + pearl*(0.22*fres + 0.43*nsEnv(Rw, sheen)); return;
  }
  if (NS_ROLE == 2.0) {
    // A scallop fan unfurls from the foot of the sail. Leave the centre seal visible.
    vec2 d = (uv-vec2(0.5,-0.06))*vec2(1.0,0.84);
    float angle = atan(d.x, d.y);
    float rib = 0.5 + 0.5*cos(24.0*angle);
    float rim = length(d) + 0.026*rib;
    float thread = nsLine(rim-0.80, 0.007) + 0.6*nsLine(rim-0.765, 0.004);
    float edge = smoothstep(0.17, 0.39, length(uv-0.5));
    base *= mix(pearl, sheen, (0.21 + 0.39*rib)*edge);
    base = mix(base, gold, 0.68*thread);
    emit += sheen*(0.05 + edge*gleam*0.24 + fres*0.18) + gold*thread*(0.24+0.51*gleam);
    return;
  }
  float lip = nsLine(fract(layer)-0.5, 0.048);
  float lower = 1.0 - smoothstep(0.30, 3.1, P.y);
  vec3 shell = mix(pearl, vec3(0.045,0.32,0.41), lower);
  shell = mix(shell, sheen, 0.23+0.19*fres+0.18*gleam);
  base = mix(base, shell*(0.65+0.32*lum), 0.74);
  emit += sheen*(0.055+0.28*fres+0.17*gleam) + pearl*lip*(0.06+0.37*gleam);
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
    if (!clearBoardingRail(ud,z,0.31)) continue;
    P.mirror(sx => { P.add(new THREE.CylinderGeometry(0.09, 0.12, 0.55, 6), { p: [sx * x, y - 0.25, z], color: GOLD, fx: 1 });
      P.add(new THREE.SphereGeometry(0.26, seg, Math.max(4, seg - 3)), { p: [sx * x, y + 0.2, z], color: OPAL_C, fx: 3 }); }); }
  // stern: gold finials with opal orbs on the castle corners + an opal crest on the taffrail
  const aftY = ud.captainRoute?.lower.top ?? F.railY(0.04)-0.95;
  const aftX = ud.captainRoute?.room ? ud.captainRoute.room.half+0.2 : F.halfW(0.04)*0.92;
  const aftZ = ud.layout.zAt(0.04);
  P.mirror(sx => {
    const x = sx*(aftX+0.3);
    P.rod([sx*(aftX-0.04),aftY+0.76,aftZ],[x,aftY+0.76,aftZ],0.085,0.07,{color:GOLD,fx:1});
    P.add(new THREE.CylinderGeometry(0.095,0.135,0.64,8), { p:[x,aftY+1.05,aftZ],color:GOLD,fx:1 });
    P.add(new THREE.SphereGeometry(0.255,seg,Math.max(4,seg-3)), { p:[x,aftY+1.53,aftZ],color:OPAL_C,fx:3 });
  });
  // A shallow crest fastened to the taffrail above the last window.
  const crestY = (ud.captainRoute?.lower.top ?? F.railY(0.01)-0.95)+0.46;
  const faceZ = F.zAt(0)-0.44;
  P.rod([0,crestY,faceZ+0.33],[0,crestY,faceZ],0.15,0.23,{color:GOLD,fx:1});
  P.add(new THREE.TorusGeometry(0.41, 0.066, 6, low ? 12 : 20), { p: [0, crestY, faceZ], color: GOLD, fx: 1 });
  P.add(new THREE.CircleGeometry(0.38, low ? 10 : 16), { p: [0, crestY, faceZ-0.02], r: [0, Math.PI, 0], color: OPAL_C, fx: 3 });
  // crown (built at the origin; parented to the flag pole knob)
  const R = 1.25, pts = low ? 6 : 8;
  // A narrow ferrule clears the swallowtail. Its flared cup seats the
  // open crown on the flagpole cap even on the extended watchtower.
  C.rod([0, -0.63, 0], [0, -0.21, 0], 0.12, 0.16, { color: GOLD, fx: 1 });
  C.rod([0, -0.22, 0], [0, 0.09, 0], 0.17, R, { color: GOLD, fx: 1, radial: pts * 2 });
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
  const mastZ = ud.layout.zAt(ud.layout.mastDefs[0][0]);
  const nm = low ? 0 : 4;
  for (let i = 0; i < nm; i++) { const a = i / nm * 6.283, r = 6 + hash(i + 20) * 5; G.push([Math.cos(a) * r, 6 + hash(i + 30) * 12, mastZ + Math.sin(a) * r, 0.5 + hash(i + 7) * 0.4, pal[(i + 1) % 5], 1, hash(i + 11)]); }
  G.push([fx, fy + 1.9, fz + 0.75, 2.4, 0xf0d8ff, 3, 0.2]);
  return { parts: P.build(), crown: C.build(), glow: G, mastZ };
}

export function opalPartsOverride(ship, ctx) {
  const q = ctx.quality, G = cached('opal|' + ctx.ud.layout.mastDefs[0][0] + boardingRailKey(ctx.ud), ctx.ud, q, () => geos(ctx.ud, q));
  dressShip(ship, ctx, S, { outline: 0x223547, glow: 0xe9ddd2, rope: 0xa79d8a });
  const pm = partsMat(S, q);
  addParts(ctx, G.parts, pm, { outline: 0.04 });
  const pole = ctx.base.flagPole;
  if (pole) { const knob = pole.children.find(o => o.isMesh && o.geometry?.type === 'SphereGeometry'), top = knob ? knob.position.y : 4.4;
    const scale = THREE.MathUtils.clamp((ctx.ud.baseLen ?? ctx.len) / 21, 0.84, 1.05);
    const holder = new THREE.Group(); holder.name = 'opal-coronet';
    holder.position.y = top + 0.63 * scale; holder.scale.setScalar(scale); ctx.add(holder, pole);
    addParts(ctx, G.crown, pm, { parent: holder, outline: 0.03 });
    glows(ctx, 'opal-crown' + q, [[0, 1.75, 0, 2.2, 0xf4e0ff, 3, 0.5], [0, 2.4, 0, 1.4, 0xffffff, 4, 0.1]], { parent: holder }); }
  glows(ctx, 'opal' + q + ctx.len.toFixed(1) + '|' + G.mastZ, G.glow, { center: [0, G.mastZ] });
  dimLights(ship, 0.4);
  signatureWake(ship, ctx, { c0: 0xffffff, c1: 0xa4cdd3, n: 44, size: 370, rise: 1.4 });
  liftRig(ctx, { lift: 0.6, sx: 1.12, sy: 1.26, sz: 1.12 });
}
OPAL.partsOverride = opalPartsOverride;
export default OPAL;


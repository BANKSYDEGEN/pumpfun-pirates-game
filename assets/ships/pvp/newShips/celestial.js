// [Emerly] CELESTIAL GALLEON (concept: /workspace/prestige-concepts/P8_celestial_galleon.jpg). A galleon cut from the night sky: the
// hull and sails are a drifting nebula (navy / violet / magenta) full of twinkling stars with gold constellations on the sails, gold
// trim, a silver crescent-moon figurehead, a gold star and orbiting planets on the masthead, stardust round the ship
// and a long golden stardust wake.
// HULL ANIMATION (shader, shared clock): domain-warped noise nebula that slowly drifts through the planks, a jittered star field whose stars
// twinkle at their own rates; sails add constellation lines + node stars. Planets orbit (one mesh, rotation on the shared clock).
import { THREE, Parts, partsMat, addParts, glows, dressShip, frame, clearBoardingRail, boardingRailKey, cached, dimLights, hash, wind } from './kit.js';
import { liftRig, signatureWake } from '../pvpKit.js';

export const CELESTIAL = {
  id: 'celestial', name: 'CELESTIAL GALLEON', price: 0, premium: 'pvp', crewOutfit: 'celestial', // [Emerly prestige outfits] own crew palette (js/crew.js OUTFIT.celestial; was 'admiral')
  blurb: 'Sails woven from the night sky. Nebulae drift through the hull, constellations shine and planets orbit the masts.',
  palette: { seed: 257, wood: 0x2a2a6a, artBody: 0x10123a, band: 0x0a0c2a, stripe: 0xffcd77, band2: 0x2a1a5a, tar: 0x05061a, trim: 0xffcd77, artTrim: 0xffcd77, sail: 0x3a2a8a, patch: [0x2a2a7a, 0x5a3aa0], hem: 0xffcd77, lantern: 0xffe8b0, window: 0xffe0a0, stripes: 0x4a3a9a },
  sail: { bg: '#2e2478', badge: '#0a0a2a', lines: 'rgba(255,220,150,0.10)', border: '#ffcd77' },
  flag: { bg: '#2a2070', badge: '#0a0a2a', border: '#ffcd77' },
  parts: { oak: 0x2a2a6a, plank: 0x34347a, deck: 0x5a4a6a, iron: 0x14163a, gold: 0xffcd77, glow: 0xffe8b0 },
  swatch: { hull: '#151a4a', band: '#0a0c2a', stripe: '#ffcd77', sail: '#3a2a8a', trim: '#ffcd77' },
};
const GLSL = `
float nsStars(vec2 grid){
  vec2 cell = floor(grid);
  float h = nsH2(cell);
  vec2 p = fract(grid)-0.22-0.56*fract(vec2(17.33,53.71)*h);
  float twinkle = 0.68+0.32*sin(uNT*(1.3+2.1*h)+43.0*h);
  float core = 1.0-smoothstep(0.015,0.095+0.07*fract(h*7.0),length(p));
#ifndef NS_LOW
  core += step(0.91,h)*(1.0-smoothstep(0.035,0.24,min(abs(p.x),abs(p.y))*5.0+length(p)));
#endif
  vec2 footprint = fwidth(grid);
  return step(0.67,h)*core*twinkle*(1.0-smoothstep(0.24,0.80,max(footprint.x,footprint.y)));
}
float nsSeg(vec2 p, vec2 a, vec2 b){
  vec2 v = b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.0,1.0));
}
void shipFx(inout vec3 base, inout vec3 emit, vec3 P, vec3 W, vec3 N, vec3 Nf, vec3 Rw, float fres, float lum, vec2 uv){
  const vec3 gold = vec3(1.0,0.68,0.26);
  const vec3 ice = vec3(0.55,0.82,1.0);
  float surge = nsSurge(P);
  if (NS_ROLE == 3.0 || NS_ROLE == 7.0) {
    base = mix(base,gold,0.47)*0.62;
    emit += gold*(nsEnv(Rw,gold)*0.37 + 0.24*fres + surge*(0.18+0.36*nsDrive)); return;
  }
  if (NS_ROLE == 4.0 || NS_ROLE == 6.0) { base *= vec3(0.69,0.62,0.82); return; }
  bool sail = NS_ROLE == 2.0;
  vec2 chart = sail ? (uv-0.5)*vec2(11.0,8.0) : vec2(P.z+0.35*P.x,P.y-1.55);
  vec3 sky = vec3(chart*vec2(0.21,0.42),0.08*uNT)+vec3(0.05*uNT,0.14*nsTurn,0.0);
#ifdef NS_LOW
  float cloud = nsN(sky);
#else
  float cloud = nsF(sky + 0.79*nsN(sky*1.8));
#endif
  float band = chart.y-1.28*sin(0.37*chart.x+0.36*uNT)+3.2*(cloud-0.5);
  float galaxy = 1.0-smoothstep(0.06,2.3,abs(band));
  vec3 nebula = mix(vec3(0.064,0.14,0.72),vec3(0.74,0.084,0.51),smoothstep(0.26,0.72,cloud));
  nebula *= galaxy*(0.21+0.53*cloud+0.32*surge);
  float stars = nsStars(chart*1.67);
#ifndef NS_LOW
  stars += 0.54*galaxy*nsStars(chart*3.14+0.2);
#endif
  // Keep the embroidery legible while the star field and comet move.
  float edge = sail ? smoothstep(.185,.35,length((uv-.5)*vec2(1.62,1.))) : 1.;
  nebula *= mix(.12,1.,edge);
  stars *= edge;
  base = base*mix(.88,.43,edge) + vec3(0.009,0.014,0.068) + nebula*0.47;
  emit += nebula*0.58 + ice*stars*(1.0+surge+0.54*nsDrive) + vec3(0.14,0.21,0.59)*fres*0.4;
  if (sail) {
    vec2 a=vec2(.18,.72), b=vec2(.36,.55), c=vec2(.52,.66), d=vec2(.64,.42), e=vec2(.82,.50), f=vec2(.45,.25);
    float l = min(min(nsSeg(uv,a,b),nsSeg(uv,b,c)),min(min(nsSeg(uv,c,d),nsSeg(uv,d,e)),nsSeg(uv,d,f)));
    float node = min(min(min(length(uv-a),length(uv-b)),min(length(uv-c),length(uv-d))),min(length(uv-e),length(uv-f)));
    float thread = edge*nsLine(l,0.005), jewel = edge*(1.0-smoothstep(0.009,0.028,node));
    // The comet keeps a continuous orbit as the wheel turns and grows a tail under sail.
    vec2 dial = (uv-0.5)*vec2(1.0,1.11);
    float r = length(dial), t = 0.84*uNT+0.48*nsTurn;
    float phase = dot(dial,vec2(cos(t),sin(t)))/max(r,0.001);
    float behind = step(0.0,dot(dial,vec2(sin(t),-cos(t))));
    float tail = smoothstep(0.58-0.52*nsDrive,1.0,phase)*behind;
    float orbit = nsLine(r-0.395,0.004);
    float comet = 1.0-smoothstep(0.006,0.037,length(dial-0.395*vec2(cos(t),sin(t))));
    base = mix(base,gold,0.68*max(thread,jewel));
    emit += gold*(0.44*thread+jewel*(1.27+0.63*phase)+0.24*orbit)
          + ice*(2.4*comet+tail*(1.0-smoothstep(0.0,0.017,abs(r-0.395))));
  }
}`;
const S = { id: 'celestial', glsl: GLSL };

function star5(r0, r1, depth) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r1 : r0; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: r1 * 0.25, bevelSegments: 1 }); g.translate(0, 0, -depth / 2); return g; }
const ARMILLARY_Y = 1.68; // measured from the flagpole cap, including on watchtower upgrades
function geos(ud, q) {
  const low = q === 'low', F = frame(ud), P = new Parts(), PL = new Parts(), POLE = new Parts(), GOLD = 0xffcd77, SILVER = 0xe8eeff;
  const [fx, fy, fz] = F.fig.p;
  // crescent moon figurehead (silver), facing forward-out, with a gold star at its tip
  P.add(new THREE.TorusGeometry(1.55, 0.42, low ? 6 : 10, low ? 14 : 24, Math.PI * 1.25), { p: [0, fy + 1.6, fz + 1.0], r: [0, Math.PI / 2, Math.PI * 0.62], s: [1, 1, 0.75], color: low ? SILVER : 0xc4d6e6, fx: low ? 1 : 0 });
  P.add(star5(0.55, 0.24, 0.18), { p: [0, fy + 3.1, fz + 1.7], r: [0, Math.PI / 2, 0], color: GOLD, fx: low ? 2 : 1 });
  if (!low) {
    P.rod([0, fy + 0.65, fz - 0.05], [0, fy + 1.35, fz + 1.25], .18, .11, { color: 0x827359, fx: 1 });
    P.rod([0, fy + 1.15, fz + 0.05], [0, fy + 1.85, fz + 1.24], .10, .09, { color: 0x9b9273, fx: 0 });
  }
  // gold star lanterns on the rails
  const N = low ? 3 : 5;
  for (let i = 0; i < N; i++) { const t = 0.36 + i / (N - 1) * 0.46, z = F.zAt(t), y = F.railY(t) + 0.45, x = F.halfW(t) * 1.04;
    if (!clearBoardingRail(ud,z,0.29)) continue;
    P.mirror(sx => { P.add(new THREE.CylinderGeometry(0.07, 0.09, 0.7, 5), { p: [sx * x, y - 0.35, z], color: GOLD, fx: 1 });
      P.add(new THREE.OctahedronGeometry(0.24, 0), { p: [sx * x, y + 0.15, z], s: [1, 1.4, 1], color: 0xfff0c0, fx: 2 }); }); }
  // stern: gold sun-and-moon disc on the taffrail
  // A shallow crest fastened to the taffrail above the last window.
  const crestY = (ud.captainRoute?.lower.top ?? F.railY(0.01)-0.95)+0.46;
  const faceZ = F.zAt(0)-0.44;
  P.rod([0,crestY,faceZ+0.33],[0,crestY,faceZ],0.15,0.23,{color:GOLD,fx:1});
  P.add(new THREE.TorusGeometry(0.41, 0.066, 6, low ? 12 : 20), { p: [0, crestY, faceZ], color: GOLD, fx: 1 });
  P.add(new THREE.CircleGeometry(0.38, low ? 10 : 16), { p: [0, crestY, faceZ-0.02], r: [0, Math.PI, 0], color: 0x1a1a5a, fx: 3 });
  // The rotating armillary sits above the pennant. Both meridians meet
  // the spindle at the poles; the little planets are fixed to the hoops.
  const radius = 1.12, segments = low ? 16 : 32;
  const brass = { color: GOLD, fx: 1 };
  POLE.rod([0, 0, 0], [0, ARMILLARY_Y, 0], 0.098, 0.055, brass);
  POLE.rod([0, ARMILLARY_Y - radius - 0.16, 0], [0, ARMILLARY_Y - radius, 0], 0.13, 0.24, brass);
  POLE.add(star5(0.71, 0.31, 0.19), { p: [0, ARMILLARY_Y, 0], color: GOLD, fx: 1 });
  for (const yaw of [0, Math.PI / 2]) {
    PL.add(new THREE.TorusGeometry(radius, 0.055, low ? 4 : 6, segments), { r: [0, yaw, 0], ...brass });
  }
  if (!low) PL.add(new THREE.TorusGeometry(radius, 0.043, 5, segments), { r: [1.21, 0, 0], color: SILVER, fx: 1 });
  PL.add(new THREE.OctahedronGeometry(0.15), { p: [0, radius, 0], color: 0xd4faff, fx: 2 });
  for (const [angle, yaw, color, size] of [[0.51, 0, 0xff9557, 0.19], [3.76, 0, 0x70e7ff, 0.16], [2.72, Math.PI / 2, 0xa48bff, 0.13]]) {
    const p = new THREE.Vector3(radius * Math.cos(angle), radius * Math.sin(angle), 0)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    PL.add(new THREE.IcosahedronGeometry(size, low ? 0 : 1), { p: p.toArray(), color, fx: 2 });
  }
  // glows: stardust round the hull + sails (twinkle), orbiting stardust, star lantern halos, the pole star corona
  const G = [];
  const ns = low ? 12 : 14; for (let i = 0; i < ns; i++) { const t = 0.03 + hash(i) * 0.94, sx = i % 2 ? 1 : -1;
    G.push([sx * (F.halfW(t) * 1.1 + hash(i + 70) * 1.5), F.top(t) - 2 + hash(i + 50) * 14, F.zAt(t), 0.4 + hash(i + 9) * 0.45, i % 4 ? 0xfff2d0 : 0xb0c0ff, 4, hash(i + 3)]); }
  const mastZ = ud.layout.zAt(ud.layout.mastDefs[0][0]);
  const nm = 8; for (let i = 0; i < nm; i++) { const a = i / nm * 6.283, r = 5 + hash(i + 20) * 6; G.push([Math.cos(a) * r, 4 + hash(i + 30) * 16, mastZ + Math.sin(a) * r, 0.35 + hash(i + 7) * 0.35, 0xffd890, 1, hash(i + 11)]); }
  G.push([0, fy + 3.1, fz + 1.7, low ? 2.2 : 1.12, 0xffd890, 3, 0.4], [0, fy + 1.6, fz + 1.0, low ? 3.2 : 1.55, 0xb8c8ff, 3, 0.7]);
  return { parts: P.build(), planets: PL.build(), pole: POLE.build(), glow: G, mastZ };
}

export function celestialPartsOverride(ship, ctx) {
  const q = ctx.quality, G = cached('celestial|' + ctx.ud.layout.mastDefs[0][0] + boardingRailKey(ctx.ud), ctx.ud, q, () => geos(ctx.ud, q)), pm = partsMat(S, q);
  dressShip(ship, ctx, S, { outline: 0x0a0a2a, glow: 0xffe0a0, rope: 0xb89a5a });
  addParts(ctx, G.parts, pm, { outline: 0.04 });
  const pole = ctx.base.flagPole;
  if (pole) {
    const knob = pole.children.find(o => o.isMesh && o.geometry?.type === 'SphereGeometry');
    const holder = new THREE.Group();
    holder.name = 'celestial-armillary';
    holder.position.y = knob?.position.y ?? (pole.userData.fh ?? 3.4) + 1;
    ctx.add(holder, pole);
    const pl = addParts(ctx, G.planets, pm, { parent: holder, outline: 0 });
    const st = addParts(ctx, G.pole, pm, { parent: holder, outline: 0 });
    const phase = hash(ship.id) * 6.283;
    pl.position.y = ARMILLARY_Y;
    pl.onBeforeRender = () => { pl.rotation.y = wind.uTime.value * 0.34 + phase; };
    st.onBeforeRender = () => { st.rotation.y = -wind.uTime.value * 0.53 + phase; };
    glows(ctx, 'celestial-pole' + q, [[0, ARMILLARY_Y, 0, 1.47, 0xffd890, 3, 0.2],
      [0, ARMILLARY_Y, 0, 0.71, 0xffffff, 4, 0.5]], { parent: holder });
  }
  glows(ctx, 'celestial' + q + ctx.len.toFixed(1) + '|' + G.mastZ, G.glow, { center: [0, G.mastZ] });
  dimLights(ship, 0.45);
  signatureWake(ship, ctx, { c0: 0xfff0b0, c1: 0xffa830, n: q === 'low' ? 70 : 58, size: q === 'low' ? 420 : 315, rise: 1.6 });
  liftRig(ctx, { lift: 0.6, sx: 1.12, sy: 1.26, sz: 1.12 });
}
CELESTIAL.partsOverride = celestialPartsOverride;
export default CELESTIAL;

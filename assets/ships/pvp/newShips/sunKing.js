// [Emerly] SUN KING (concept: /workspace/prestige-concepts/P9_sun_king.jpg). The grandest royal galleon: ivory-white hull banded in
// molten gold, ivory sails each carrying a blazing gold sun, a radiant sun-face figurehead on the bow with turning rays and a corona,
// great golden wings on the bow and the stern quarters, a gold sun on the main mast, rising sun-flare sparks and a blinding gold wake.
// HULL ANIMATION (shader, shared clock): the gold flows like molten metal (scrolling noise, hot white veins) under a sun-flare pulse
// that sweeps bow -> stern every few seconds and lights the whole hull; the sail suns' rays turn and throb. The figurehead + mast suns
// turn on the shared clock.
import { THREE, Parts, partsMat, addParts, glows, dressShip, frame, cached, dimLights, hash, wind } from './kit.js';
import { liftRig, signatureWake } from '../pvpKit.js';

export const SUNKING = {
  id: 'sunking', name: 'SUN KING', price: 0, premium: 'pvp', crewOutfit: 'sunking', // [Emerly prestige outfits] own crew palette (js/crew.js OUTFIT.sunking; was 'golden')
  blurb: 'The royal flagship of the sun. Molten gold, blazing sails and a radiant sun crown that outshines every ship afloat.',
  palette: { seed: 277, wood: 0xf2e8d0, artBody: 0xe8dcc0, band: 0xffc23a, stripe: 0xffe08a, band2: 0xd89a20, tar: 0x5a3a10, trim: 0xffcd5a, artTrim: 0xffc23a, sail: 0xfaf2de, patch: [0xf2e8cc, 0xfff8ea], hem: 0xe8b84a, lantern: 0xffe080, window: 0xffd060, stripes: 0xf0e0b8, artWindow: 0xffc850 },
  sail: { bg: '#f8efd8', badge: '#e0a020', lines: 'rgba(200,150,40,0.10)', border: '#e8b84a' },
  flag: { bg: '#ffcf4a', badge: '#a86a08', border: '#fff2c0' },
  parts: { oak: 0xe8dcc0, plank: 0xf2e8d0, deck: 0xd8b880, iron: 0x8a6a2a, gold: 0xffc23a, glow: 0xffe080 },
  swatch: { hull: '#efe4c8', band: '#ffc23a', stripe: '#ffe08a', sail: '#f8efd8', trim: '#ffc23a' },
};
const GLSL = `
void shipFx(inout vec3 base, inout vec3 emit, vec3 P, vec3 W, vec3 N, vec3 Nf, vec3 Rw, float fres, float lum, vec2 uv){
  const vec3 gold = vec3(1.0,0.49,0.065);
  const vec3 amber = vec3(0.56,0.16,0.021);
  const vec3 flare = vec3(1.0,0.82,0.37);
  float surge = nsSurge(P)*(0.52+0.69*nsDrive);
  if (NS_ROLE == 4.0 || NS_ROLE == 6.0) {
    base *= vec3(0.93,0.82,0.67);
    emit += flare*surge*0.085; return;
  }
  if (NS_ROLE == 2.0) {
    // Long sabre-shaped rays revolve around a fixed gilt disc. The smaller
    // rays counter-rotate, opening up into a brighter corona at speed.
    vec2 d = (uv-vec2(0.5,0.52))*vec2(1.0,1.15);
    float r = length(d), a = atan(d.y,d.x+0.00001);
    float t = 0.15*uNT + 0.22*nsTurn;
    float stroke = cos(12.0*(a-t+0.93*r));
    float reach = 0.35 + 0.083*nsDrive + 0.023*sin(uNT*2.2);
    float rays = smoothstep(0.18,0.196,r)*(1.0-smoothstep(reach-0.009,reach+0.009,r+0.23*(1.0-stroke)));
#ifndef NS_LOW
    float arc = cos(12.0*(a+0.63*t-0.55*r));
    rays = max(rays,0.68*smoothstep(0.185,0.20,r)*(1.0-smoothstep(0.276,0.30,r+0.18*(1.0-arc))));
#endif
    float disc = (1.0-smoothstep(0.131,0.144,r))*smoothstep(0.38,0.72,lum);
    float ring = nsLine(r-0.167,0.011);
    float light = smoothstep(0.26,1.0,cos(a-1.65*uNT));
    // Reserve the central woven device. Keep the rays outside the skull.
    float reserve = 0.12 + 0.88*smoothstep(0.16,0.26,r);
    disc *= reserve; ring *= reserve; rays *= reserve;
    float gild = max(rays,max(disc,ring));
    base = mix(base*vec3(0.98,0.94,0.87),mix(amber,gold,light),gild);
    emit += gold*(rays*0.26+disc*0.15)+flare*(ring*(0.58+light)+gild*(0.36*light+0.23*surge));
    return;
  }
  // Extract painted gold bands and feed their hot seams into the raised metal.
  float gild = smoothstep(0.16,0.35,base.r-base.b)*smoothstep(0.055,0.18,base.r-base.g);
  if (NS_ROLE == 3.0 || NS_ROLE == 7.0) gild = 1.0;
  if (NS_ROLE == 0.0) gild = max(gild, max(nsLine(P.y-0.81,0.091),nsLine(P.y-1.03,0.034)));
  vec3 flow = P*vec3(0.31,1.46,0.37)+vec3(nsTurn,-0.15*uNT,0.83*uNT);
#ifdef NS_LOW
  float heat = nsN(flow);
#else
  float heat = nsN(flow)+0.19*(nsN(flow*2.3+0.32*uNT)-0.5);
#endif
  float vein = 1.0-smoothstep(0.01,0.081,abs(heat-0.53));
  vec3 metal = mix(amber,gold,smoothstep(0.19,0.82,heat));
  base = mix(base*vec3(0.99,0.97,0.91),metal*0.69,gild);
  emit += gild*(gold*nsEnv(Rw,flare)*0.39 + flare*(0.13*fres+0.30*surge+vein*(0.18+surge)));
}`;
const S = { id: 'sunking', glsl: GLSL };

// a sun: disc + face + a ring of alternating long / short rays (in the x = 0 plane, visible from both sides)
function sun(P, r, rays, low, color = 0xffc23a) {
  P.add(new THREE.CylinderGeometry(r, r, r * 0.35, low ? 12 : 20), { r: [0, 0, Math.PI / 2], color, fx: low ? 2 : 1 });
  if (!low) for (const sx of [1, -1]) {
    P.add(new THREE.TorusGeometry(r*.91,r*.040,4,18),{p:[sx*r*.21,0,0],r:[0,Math.PI/2,0],color:0x785227,fx:0});
  }
  for (const sx of [1, -1]) { // face on both sides: brow, eyes, nose, smile
    P.add(new THREE.SphereGeometry(r * 0.55, low ? 8 : 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), { p: [sx * r * 0.15, 0, 0], r: [0, 0, -sx * Math.PI / 2], s: [1, 0.35, 1], color: 0xffe08a, fx: 1 });
    for (const ez of [-0.32, 0.32]) P.add(new THREE.SphereGeometry(r * 0.1, 6, 4), { p: [sx * r * 0.34, r * 0.18, ez * r], color: 0x8a4a08, fx: 0 });
    P.add(new THREE.TorusGeometry(r * 0.3, r * 0.05, 4, 10, Math.PI), { p: [sx * r * 0.33, -r * 0.12, 0], r: [Math.PI, sx * Math.PI / 2, 0], color: 0x8a4a08, fx: 0 }); }
  for (let i = 0; i < rays; i++) { const a = i / rays * Math.PI * 2, L = i % 2 ? r * 0.9 : r * 1.6, w = i % 2 ? r * 0.2 : r * 0.28;
    P.add(new THREE.ConeGeometry(w, L, 4), { p: [0, Math.sin(a) * (r + L / 2 - 0.05), Math.cos(a) * (r + L / 2 - 0.05)], r: [Math.PI / 2 - a, 0, 0], s: [0.35, 1, 1], color: low ? (i % 2 ? 0xffe08a : color) : (i % 2 ? 0xe3ca86 : 0xb88945), fx: low ? 2 : 1 }); }
}
// a golden wing: a fan of feathers swept back (sx = side, k = size)
function wing(P, at, sx, k, low, back = 1) {
  const n = low ? 4 : 7;
  for (let i = 0; i < n; i++) { const f = i / (n - 1), L = k * (2.6 - f * 1.3), up = 0.15 + f * 0.75;
    P.add(new THREE.ConeGeometry(0.32 * k, L, 4), { p: [at[0] + sx * 0.25, at[1] + Math.sin(up) * L * 0.45, at[2] - back * Math.cos(up) * L * 0.45], r: [-back * (Math.PI / 2 - up), 0, 0], s: [0.25, 1, 1], color: low ? (f < 0.5 ? 0xffc23a : 0xffe08a) : (f < 0.5 ? 0xaf7b41 : 0xd5b678), fx: 1 }); }
  P.add(new THREE.SphereGeometry(0.4 * k, 8, 6), { p: [at[0] + sx * 0.25, at[1], at[2]], s: [0.5, 1, 1.3], color: 0xffcd5a, fx: 1 });
}
const SUN_HEIGHT = 1.94;
function geos(ud, q) {
  const low = q === 'low', F = frame(ud), P = new Parts(), SUN = new Parts(), POLE = new Parts();
  const [fx, fy, fz] = F.fig.p;
  // golden wings along the bow and on both stern quarters
  // Fix the feather roots to the forecastle itself. Fractional length
  // alone leaves them over the forward gun on a stretched waist.
  const fore=.881, ledge=ud.art?.railY(fore) ?? F.top(fore)+.78;
  const cheek=F.halfW(fore)*.92-.06*(ledge-F.top(fore)), stemZ=ud.layout.zAt(fore);
  P.mirror(sx => {
    P.rod([sx*(cheek-.04),ledge,stemZ],[sx*(cheek+.23),ledge+.03,stemZ],.131,.086,{color:0xaf7b41,fx:1});
    wing(P,[sx*cheek,ledge+.03,stemZ],sx,1.14,low,1);
    const t=0.12, y=(ud.captainRoute?.lower.top ?? F.railY(t)-0.95)+0.44;
    const x=ud.captainRoute?.room ? ud.captainRoute.room.half+0.23 : F.halfW(t)*0.92, z=ud.layout.zAt(t);
    P.rod([sx*(x-0.045),y,z],[sx*(x+0.29),y,z],0.156,0.085,{color:0xaf7b41,fx:1});
    wing(P, [sx*x,y,z], sx, 1.04, low, 1); });
  // gold royal rail urns + a gilded stern sun crest
  const N = low ? 3 : 5;
  const bay=ud.walkInfo?.boardingBay;
  for (let i = 0; i < N; i++) { const t = .414+i/(N-1)*.366, z=ud.layout.zAt(t);
    // The pair is baked into one mesh per LOD. Omit both urn and flame,
    // including the outline, when they would have no solid rail below.
    if(bay&&Math.abs(z-bay.z)<bay.half+.23)continue;
    const rail=ud.art?.railY(t) ?? F.top(t)+.66, y=rail+.34, x=F.halfW(t)*.92-.06*(rail-F.top(t));
    P.mirror(sx => { P.add(new THREE.CylinderGeometry(0.16, 0.1, 0.5, 6), { p: [sx * x, y, z], color: 0xffc23a, fx: 1 }); P.add(new THREE.ConeGeometry(0.12, 0.5, 5), { p: [sx * x, y + 0.45, z], color: 0xffe08a, fx: 2 }); }); }
  // sun-face figurehead (turns: its own mesh) + the mast sun
  sun(SUN, 1.05, low ? 12 : 16, low);
  // The mast sun turns like a vane on its upright pin. The lowest ray
  // clears the gold-edged pennant, including on fully upgraded rigs.
  POLE.rod([0, -SUN_HEIGHT, 0], [0, 0, 0], 0.093, 0.056, { color: 0xffcb62, fx: 1 });
  POLE.rod([0, -0.87, 0], [0, -0.51, 0], 0.095, 0.21, { color: 0xe1a83d, fx: 1 });
  sun(POLE, 0.56, low ? 10 : 14, low);
  // glows: the figurehead corona + flare stars, rising sun sparks round the hull, warm halos on the urns
  const G = [];
  G.push([0, fy + 1.9, fz + 1.6, low ? 4.6 : 2.45, 0xc87a18, 3, 0.1], [0, fy + 1.9, fz + 1.6, low ? 2.6 : 1.45, 0x8a6a30, 3, 0.5], [0, fy + 1.9, fz + 1.6, low ? 3.4 : 1.82, 0xfff0c0, 4, 0.3]);
  const ns = low ? 10 : 14; for (let i = 0; i < ns; i++) { const t = hash(i + 5), sx = i % 2 ? 1 : -1;
    G.push([sx * (F.halfW(t) + 0.3 + hash(i) * 1.5), F.top(t) - 1 + hash(i + 50) * 3, F.zAt(t), 0.4 + hash(i + 9) * 0.4, i % 3 ? 0xffc040 : 0xfff2c0, 2, hash(i + 3)]); }
  const nf = low ? 6 : 7; for (let i = 0; i < nf; i++) { const t = 0.1 + hash(i + 80) * 0.8; G.push([(hash(i + 90) - 0.5) * 7, 6 + hash(i + 60) * 14, F.zAt(t), 0.6 + hash(i + 19) * 0.5, 0xfff0c0, 4, hash(i + 33)]); }
  return { parts: P.build(), sun: SUN.build(), pole: POLE.build(), glow: G, sunAt: [0, fy + 1.9, fz + 1.6] };
}

export function sunKingPartsOverride(ship, ctx) {
  const q=ctx.quality,bay=ctx.ud.walkInfo?.boardingBay;
  // Two ships with the same beam/length can have different gun/rope cuts.
  const key=bay?'sunking|'+bay.z+'|'+bay.half:'sunking';
  const G=cached(key,ctx.ud,q,()=>geos(ctx.ud,q)),pm=partsMat(S,q);
  dressShip(ship, ctx, S, { outline: 0x5a3a08, glow: 0xffd060, rope: 0xc89a4a });
  addParts(ctx, G.parts, pm, { outline: 0.04 });
  const fig = addParts(ctx, G.sun, pm, { outline: 0 }); const ph = Math.random() * 6.28;
  if (fig) { fig.position.set(...G.sunAt); fig.onBeforeRender = () => { fig.rotation.x = wind.uTime.value * (q === 'low' ? .35 : .16) + ph; }; }  // the rays turn (shared clock, no allocation)
  const pole = ctx.base.flagPole;
  if (pole) { const knob = pole.children.find(o => o.isMesh && o.geometry?.type === 'SphereGeometry'), top = knob ? knob.position.y : 4.4;
    const holder = new THREE.Group(); holder.name = 'sun-vane'; holder.position.y = top + SUN_HEIGHT; ctx.add(holder, pole);
    const ps = addParts(ctx, G.pole, pm, { parent: holder, outline: 0 }); if (ps) ps.onBeforeRender = () => { ps.rotation.y = wind.uTime.value * 0.5 + ph; };
    glows(ctx, 'sunking-pole' + q, [[0, 0, 0, q === 'low' ? 4.0 : 2.12, 0xc87a18, 3, 0.6], [0, 0, 0, q === 'low' ? 2.4 : 1.45, 0xfff0c0, 4, 0.2]], { parent: holder }); }
  glows(ctx, 'sunking' + q + ctx.len.toFixed(1), G.glow);
  dimLights(ship, 0.35);
  signatureWake(ship, ctx, { c0: 0xffffff, c1: 0xffa010, n: q === 'low' ? 76 : 60, size: q === 'low' ? 460 : 330, rise: 1.0 });
  liftRig(ctx, { lift: 0.6, sx: 1.12, sy: 1.26, sz: 1.12 });
}
SUNKING.partsOverride = sunKingPartsOverride;
export default SUNKING;

// [Emerly] POSEIDON'S THRONE (concept: /workspace/prestige-concepts/P10_poseidons_throne.jpg). The sea god's own ship: a hull of living
// water (deep blue to aqua, with caustic light webs and foam lines that flow along it), sea-glass sails, gold trim, a giant golden trident
// as the bowsprit with a glowing sea-gem and crackling lightning, coral and pearls on the rails, a gold throne relief on the transom,
// a swirling ring of sea foam round the hull, spray and bubbles, and a white-water wake.
// HULL ANIMATION (shader, shared clock): two drifting noise fields make moving caustic webs, foam crests run bow -> stern, the sails
// are glassy water with the same caustics; the trident arcs flicker + jitter in their own vertex shader; the foam ring spirals.
import { THREE, Parts, partsMat, addParts, glows, dressShip, frame, clearBoardingRail, boardingRailKey, cached, dimLights, hash, wind } from './kit.js';
import { liftRig, signatureWake } from '../pvpKit.js';

export const POSEIDON = {
  id: 'poseidon', name: "POSEIDON'S THRONE", price: 0, premium: 'pvp', crewOutfit: 'poseidon', // [Emerly prestige outfits] own crew palette (js/crew.js OUTFIT.poseidon; was 'seagreen')
  blurb: "The sea god's throne. A hull of living water, a lightning trident and the ocean itself swirling round it.",
  palette: { seed: 301, wood: 0x1a5a9a, artBody: 0x0f3a6a, band: 0x0a2a4a, stripe: 0xffcd5a, band2: 0x1a6aa8, tar: 0x06182a, trim: 0xffcd5a, artTrim: 0xffc23a, sail: 0x5ad0f0, patch: [0x4ac0e8, 0x7ae0ff], hem: 0xbff4ff, lantern: 0xbff8ff, window: 0x9ff0ff, stripes: 0x8ae8ff, artWindow: 0x9ff0ff },
  sail: { bg: '#5ad0f0', badge: '#0a3a5a', lines: 'rgba(220,255,255,0.12)', border: '#ffd27a' },
  flag: { bg: '#1a6aa8', badge: '#062a4a', border: '#ffd27a' },
  parts: { oak: 0x1a5a9a, plank: 0x2a6aa8, deck: 0x6a7a80, iron: 0x10304a, gold: 0xffc23a, glow: 0xbff8ff },
  swatch: { hull: '#124a80', band: '#0a2a4a', stripe: '#ffcd5a', sail: '#5ad0f0', trim: '#ffc23a' },
};
const GLSL = `
// Project the refracted light through two sliding sheets of water.
float nsCaustic(vec3 p){
  float a = nsN(p+vec3(0.35*uNT,0.0,-0.25*uNT));
  float b = nsN(p*1.13+vec3(3.1,-0.3*uNT,0.2*uNT));
  float web = 1.0-smoothstep(0.0,0.061,abs(a-b));
#ifndef NS_LOW
  float fine = nsN(p*2.1+vec3(-0.5*uNT,1.7,0.3*uNT));
  web = max(web,0.54*(1.0-smoothstep(0.0,0.032,abs(fine-a))));
#endif
  return web;
}
void shipFx(inout vec3 base, inout vec3 emit, vec3 P, vec3 W, vec3 N, vec3 Nf, vec3 Rw, float fres, float lum, vec2 uv){
  const vec3 aqua = vec3(0.10,0.86,1.0);
  const vec3 foam = vec3(0.76,0.99,1.0);
  const vec3 depths = vec3(0.007,0.041,0.19);
  float surge = nsSurge(P);
  if (NS_ROLE == 3.0 || NS_ROLE == 7.0) {
    float patina = (1.0-smoothstep(0.23,0.75,lum))*nsN(P*0.69);
    vec3 brass = mix(vec3(0.86,0.47,0.10),vec3(0.034,0.24,0.22),patina);
    base = mix(base,brass,0.69)*0.64;
    emit += brass*nsEnv(Rw,foam)*0.42 + aqua*(0.12*fres+0.21*surge); return;
  }
  if (NS_ROLE == 6.0 || NS_ROLE == 4.0) {
    emit += aqua*(0.10*fres+0.059*surge); return;
  }
  if (NS_ROLE == 2.0) {
    // The outer current curls around the sail seal. A pair of breaking
    // crests chase each other in the glass as the ship banks.
    vec2 d = (uv-0.5)*vec2(1.0,1.15);
    float r = length(d);
    float phase = atan(d.y,d.x+0.00001)*2.0+7.5*r-1.56*uNT+0.68*nsTurn;
    float wave = sin(phase);
    float current = r-0.389-0.047*wave;
    float crest = nsLine(current,0.009) + 0.56*nsLine(current+0.042,0.004);
    float ca = nsCaustic(vec3(uv*5.1+0.37*vec2(wave,cos(phase)),0.13*uNT));
    float edge = smoothstep(0.17,0.36,r);
    vec3 glass = mix(vec3(0.16,0.44,0.85),vec3(0.41,1.0,0.93),0.5+0.5*wave);
    base *= mix(vec3(0.78,0.95,1.0),glass,edge);
    emit += aqua*ca*(0.095+0.37*edge+0.16*nsDrive) + foam*(crest*(0.30+0.29*wave+0.26*nsDrive)+0.22*fres);
    return;
  }
  // A travelling wave rises on the outside of a turn. Two speeds of ripples
  // keep the bright leading edge from looking like a straight painted stripe.
  float roll = 0.16*P.x*nsTurn;
  float crest = P.y-1.29-roll-(0.38+0.31*nsDrive)*sin(0.74*P.z+1.78*uNT);
  crest += 0.14*sin(1.64*P.z+2.35*uNT+P.x*0.43);
  vec3 tide = vec3(0.68*P.z+0.28*uNT,1.08*P.y-roll,0.39*P.x);
  float ca = nsCaustic(tide);
  float spray = nsLine(crest+0.114*ca,0.064) + 0.4*nsLine(crest-0.22,0.024);
  float shallows = 1.0-smoothstep(0.04,1.26,abs(crest));
  vec3 water = mix(depths,vec3(0.016,0.47,0.58),shallows);
  base = mix(base,water,NS_ROLE == 1.0 ? 0.41 : 0.77);
  emit += aqua*(0.22*fres+ca*(0.23+0.38*shallows+0.2*surge))
        + foam*spray*(0.42+0.24*nsDrive+0.31*surge) + nsEnv(Rw,depths)*0.13;
}`;
const S = { id: 'poseidon', glsl: GLSL };

// lightning arcs: ribbons between trident points, eased between successive paths in the vertex shader (no JS)
const _arcMat = new THREE.ShaderMaterial({
  uniforms: { uT: wind.uTime },
  vertexShader: `attribute vec3 aB; attribute vec2 aArc; attribute float aSide; uniform float uT; varying float vA; varying float vS;
    float h1(float n){ return fract(sin(n) * 43758.5453); }
    void main(){ float t = aArc.x, id = aArc.y, pulse = uT * 8.0 + id * 3.7, k = floor(pulse), fade = smoothstep(0.,1.,fract(pulse));
      vec3 a = position, b = aB, p = mix(a, b, t), d = normalize(b - a), u = normalize(cross(d, vec3(0.3, 1.0, 0.2))), v = cross(d, u);
      float env = sin(t * 3.14159);
      vec2 seed = id * vec2(7.1,3.3) + k * vec2(1.3,2.7) + floor(t*6.0)*vec2(2.1,5.3);
      float j1 = mix(h1(seed.x),h1(seed.x+1.3),fade)-0.5, j2 = mix(h1(seed.y),h1(seed.y+2.7),fade)-0.5;
      p += (u * j1 + v * j2) * env * 1.1 * length(b - a) * 0.35;
      vec4 mv = modelViewMatrix * vec4(p, 1.0); vec3 sd = normalize(cross((modelViewMatrix * vec4(d, 0.0)).xyz, vec3(0.0, 0.0, 1.0)));
      mv.xyz += sd * aSide * 0.07 * (1.0 + env);
      vA = smoothstep(0.08,0.68,mix(h1(id*9.7+k),h1(id*9.7+k+1.0),fade)) * (0.6 + 0.4 * env); vS = aSide; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vA; varying float vS; void main(){ float a = vA * (1.0 - abs(vS) * 0.6); if (a < 0.02) discard; gl_FragColor = vec4(vec3(0.6, 0.95, 1.0) * 2.4 * a, a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
function arcs(pairs, seg) {
  const pos = [], b = [], arc = [], side = [], idx = []; let n = 0;
  pairs.forEach(([A, B], id) => { for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) { pos.push(...A); b.push(...B); arc.push(i / seg, id); side.push(s); }
    for (let i = 0; i < seg; i++) { const o = n + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } n += (seg + 1) * 2; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3));
  g.setAttribute('aArc', new THREE.Float32BufferAttribute(arc, 2)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx);
  g.computeBoundingSphere(); g.boundingSphere.radius += 4; return g;
}
// swirling foam ring at the waterline (additive, on the ship, not the bobbing body)
const _ringMat = new THREE.ShaderMaterial({
  uniforms: { uT: wind.uTime },
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uT; varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, vP.x);
      float sp = 0.5 + 0.5 * sin(a * 5.0 - r * 2.2 + uT * 2.6), sp2 = 0.5 + 0.5 * sin(a * 9.0 + r * 3.0 - uT * 3.4);
      float band = smoothstep(0.0, 0.15, r - 1.0) * (1.0 - smoothstep(0.55, 1.0, r - 1.0));
      float f = band * (pow(sp, 6.0) * 0.8 + pow(sp2, 10.0) * 0.5); if (f < 0.02) discard;
      gl_FragColor = vec4(vec3(0.75, 0.98, 1.0) * f, f); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
function geos(ud, q) {
  const low = q === 'low', F = frame(ud), P = new Parts(), GOLD = low ? 0xffc23a : 0xb48a51, CORAL = low ? [0xff5aa0, 0xc04ad8, 0xff8a6a] : [0xc96c78, 0x88637d, 0xd39976];
  // The shaft *is* the bowsprit. The jib tacks and bobstay sit on its
  // ferrules. Put the crown beyond even the longest flying jib.
  const { heel, end, reachFactor } = ud.layout.trident;
  const base = new THREE.Vector3(...heel), toe = new THREE.Vector3(...end);
  const dir = toe.clone().sub(base).normalize();
  const up = new THREE.Vector3(.24, dir.z, -dir.y).normalize();
  const fit = Math.min(1.14, Math.max(.68, F.len/35));
  const H = toe.clone().addScaledVector(dir,1.22*fit), L = base.distanceTo(H);
  const at = (d,u=0) => H.clone().addScaledVector(dir,d*fit).addScaledVector(up,u*fit).toArray();
  const metal = {color:0xe5ad50,fx:1,radial:low?8:12};
  const enamel = {color:0x075480,fx:3,radial:low?8:12};
  const shaft = (a,b,r,s,o=metal) => P.rod(a,b,r*fit,s*fit,o);
  const anchor = d => base.clone().addScaledVector(dir,d).toArray();
  const width = d => .34-.14*d/L;
  shaft(anchor(0),at(0),width(0),width(L));
  for(const f of reachFactor===.5 ? [.17,.52,1] : [.17,.52,.8,1.45,...(reachFactor>.95?[1.75]:[])]){
    const d=f*ud.layout.bsL,w=width(d)+.04;
    const band=(a,b,r,o)=>shaft(anchor(d+a*fit),anchor(d+b*fit),r,r,o);
    band(-.27,.27,w,enamel);
    for(const a of [-.31,.2])band(a,a+.11,w+.055);
    if(!low)band(-.035,.035,w+.022);
  }
  shaft(at(-.94),at(-.28),.29,.55);
  shaft(at(-.67),at(-.39),.413,.524,enamel);
  shaft(at(-.32),at(.24),.61,.39);
  P.add(new THREE.OctahedronGeometry(.68*fit), {p:at(.03), color:0x0ab7d2,fx:1});
  const tips = [];
  for (const k of [-1,0,1]) {
    const root=at(.03,k*.32);
    if(k){
      const fork=[[-.04,.22],[.03,.84],[.39,1.44],[.92,1.73],[1.85,1.78],[2.94,1.65]];
      const curve=new THREE.CatmullRomCurve3(fork.map(([d,h])=>new THREE.Vector3(...at(d,k*h))));
      P.add(new THREE.TubeGeometry(curve,low?8:14,.165*fit,low?5:8),metal);
      shaft(at(.31,k*1.35),at(-.34,k*1.67),.21,0);
    } else shaft(at(.08),at(3.57),.23,.145);
    const d=k?2.93:3.55,h=k*1.65;
    shaft(at(d-.26,h),at(d-.04,h),.215,.225,enamel);
    shaft(at(d-.06,h),at(d+.09,h),.245,.28);
    const pt=at(d+(k?1.27:1.55),k*1.52);
    shaft(at(d,h),pt,.415,0,{...metal,radial:4});
    for (const s of [-1,1]) shaft(at(d+.24,h+s*.14),at(d-.31,h+s*.52),.19,0,{...metal,radial:4});
    tips.push(pt, root);
  }
  // coral clusters on the bow + stern rails, pearls along the rails
  const reef = (t, sx, n, k) => { const z = F.zAt(t); if (!clearBoardingRail(ud,z,0.85*k+0.05)) return; const y = F.railY(t) - 0.2, x = sx * (t < 0.37 ? Math.max(2.56, F.halfW(t)) : F.halfW(t) * 0.95);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.28, h = (0.8 + hash(i + t * 9) * 0.9) * k;
      P.add(new THREE.ConeGeometry(0.16 * k, h, 5), { p: [x + Math.cos(a) * 0.35 * k, y + h / 2, z + Math.sin(a) * 0.35 * k], r: [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5], color: CORAL[i % 3], fx: low && i % 3 === 1 ? 2 : 0 }); } };
  P.mirror(sx => { reef(0.84, sx, low ? 4 : 7, 1.1); reef(0.2, sx, low ? 3 : 6, 0.76); if (!low) reef(0.52, sx, 4, 0.8); });
  const NP = low ? 4 : 7;
  for (let i = 0; i < NP; i++) { const t = 0.28 + i / (NP - 1) * 0.46; if (!clearBoardingRail(ud,F.zAt(t),.29)) continue; P.mirror(sx => P.add(new THREE.SphereGeometry(0.24, low ? 6 : 10, low ? 4 : 7), { p: [sx * F.halfW(t) * 1.04, F.railY(t) + 0.22, F.zAt(t)], color: 0xf4f8ff, fx: 1 })); }
  // A three-pronged throne carved in relief on the outside of the stern.
  // Anchor to the actual bulkhead, independent of deck length and helm height.
  const { cab, zAt } = ud.layout;
  const back = ud.art ? zAt(0.004) - 0.01 : cab.z - cab.l / 2;
  const seat = ud.art?.Q ?? cab.y0 + cab.h;
  const crest = (x, y, depth) => [x, seat + y, back - depth];
  const gilt = { color: GOLD, fx: 1 };
  P.mirror(sx => {
    P.rod(crest(sx * 0.48, 0.08, -0.048), crest(sx * 0.48, 0.08, 0.46), 0.14, 0.095, gilt);
    P.rod(crest(sx * 0.48, 0.43, -0.048), crest(sx * 0.48, 0.43, 0.4), 0.08, 0.065, gilt);
  });
  const outline = new THREE.Shape();
  outline.moveTo(0, 1.32);
  outline.quadraticCurveTo(0.26, 0.56, 0.64, 1.03);
  outline.quadraticCurveTo(0.52, 0.36, 0.92, 0.56);
  outline.lineTo(0.57, 0.02); outline.lineTo(-0.57, 0.02); outline.lineTo(-0.92, 0.56);
  outline.quadraticCurveTo(-0.52, 0.36, -0.64, 1.03);
  outline.quadraticCurveTo(-0.26, 0.56, 0, 1.32);
  const shell = new THREE.ExtrudeGeometry(outline, { depth: 0.12, curveSegments: low ? 3 : 6,
    bevelEnabled: true, bevelSegments: 1, bevelSize: 0.025, bevelThickness: 0.033 });
  P.add(shell.clone(), { p: crest(0, 0, 0.48), ...gilt });
  P.add(shell, { p: crest(0, 0.095, 0.54), s: [0.8, 0.76, 0.54], color: 0x0e5580, fx: 3 });
  P.rod(crest(-0.65, 0.08, 0.55), crest(0.65, 0.08, 0.55), 0.094, 0.094, gilt);
  P.mirror(sx => {
    P.rod(crest(sx * 0.09, 0.22, 0.59), crest(sx * 0.66, 0.48, 0.59), 0.08, 0.028, gilt);
    P.add(new THREE.IcosahedronGeometry(0.107, low ? 0 : 1), { p: crest(sx * 0.65, 0.46, 0.6), color: 0xffecd0, fx: 1 });
  });
  P.add(new THREE.TorusGeometry(0.249, 0.055, low ? 4 : 6, low ? 10 : 20), { p: crest(0, 0.44, 0.59), ...gilt });
  P.add(new THREE.OctahedronGeometry(0.242, low ? 0 : 1), { p: crest(0, 0.44, 0.59), color: 0x66edff, fx: 2 });
  // glows: trident gem + prong sparks, spray round the bow, bubbles orbiting the hull
  const G = [], gem = at(.03);
  G.push([...gem, 2.6*fit, 0x1897ca, 3, 0.2], [...gem, .85*fit, 0x63ccfc, 4, 0.6]);
  for (let i = 0; i < 6; i += 2) G.push([...tips[i], 1.2, 0xbffcff, 4, 0.1 + i * 0.2]);
  const ns = low ? 8 : 18; for (let i = 0; i < ns; i++) { const t = 0.75 + hash(i) * 0.25, sx = i % 2 ? 1 : -1; G.push([sx * (F.halfW(t) + 0.4 + hash(i + 2) * 1.2), 0.2 + hash(i + 3), F.zAt(t) + 1, 0.45 + hash(i + 4) * 0.4, 0xe0ffff, 2, hash(i + 5)]); }
  const nb = low ? 6 : 14; for (let i = 0; i < nb; i++) { const a = i / nb * 6.283; G.push([Math.cos(a) * (F.beam * 0.75 + 1), 0.4 + hash(i + 30) * 2.5, Math.sin(a) * F.len * 0.62, 0.3 + hash(i + 31) * 0.3, 0x9ff0ff, 1, hash(i + 32)]); }
  // arcs: prong tips <-> gem, prong <-> prong
  const pairs = [[tips[0], gem], [tips[2], gem], [tips[4], gem], [tips[0], tips[2]], [tips[2], tips[4]]]; if (!low) pairs.push([tips[1], tips[5]], [gem, base.clone().addScaledVector(dir, L * 0.55).toArray()]);
  return { parts: P.build(), glow: G, arcs: arcs(pairs, low ? 6 : 10) };
}

export function poseidonPartsOverride(ship, ctx) {
  const q = ctx.quality, key = 'poseidon-'+ctx.ud.layout.trident.reachFactor+boardingRailKey(ctx.ud);
  const G = cached(key, ctx.ud, q, () => geos(ctx.ud, q));
  dressShip(ship, ctx, S, { outline: 0x041a30, glow: 0xbff8ff, rope: 0xc8b070, sail: { transparent: 0.9 } });
  addParts(ctx, G.parts, partsMat(S, q), { outline: 0.04 });
  const a = new THREE.Mesh(G.arcs, _arcMat); a.renderOrder = 4; a.userData.sharedGeo = true; a.userData.nsPart = true; a.frustumCulled = false; ctx.add(a);
  const ring = cached('poseidon-ring', ctx.ud, q, () => { const g = new THREE.RingGeometry(1.0, 2.0, q === 'low' ? 32 : 64, 1); g.rotateX(-Math.PI / 2); return g; });
  const rm = new THREE.Mesh(ring, _ringMat); rm.scale.set(ctx.beam * 0.56, 1, ctx.len * 0.37); rm.position.y = 0.22; rm.renderOrder = 3; rm.userData.sharedGeo = true; rm.userData.nsPart = true;
  ctx.add(rm, ship); // level with the water, like the wake
  glows(ctx, key + q + ctx.len.toFixed(1), G.glow);
  dimLights(ship, 0.45);
  signatureWake(ship, ctx, { c0: 0xffffff, c1: 0x30c8ff, n: 80, size: 440, rise: 1.3 });
  liftRig(ctx, { lift: 0.6, sx: 1.12, sy: 1.26, sz: 1.12 });
}
POSEIDON.partsOverride = poseidonPartsOverride;
export default POSEIDON;

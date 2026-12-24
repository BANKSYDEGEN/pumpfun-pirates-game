// [clean-water] BANKSY [t393u]: AAA river + lagoon + waterfall plunge. Replaces the milky 12 m unlit ribbon /
// flat falls plane with depth-coloured, sun/storm-lit water that covers the carved bed, meets the lake
// without a stripe, and crashes into a real plunge boil. &riverfx=0 = keep the old foot.js meshes.
import * as THREE from 'three';
import { ULTRA_WATER_GLINT, WATER_FOOTPRINT_FILTER, RIVER_FRAME, RIVER_LIGHT, riverGrade } from '../ocean.js';
import { gfxFlags } from '../phoneMode.js';
import * as SeaLife from '../seaLife.js';
import { MARINE_SCALE, groupSize } from '../marineV9.js';
import { FISH_CM } from '../inventory/catalog.js';
import { riverSpeed } from './riverCurrent.js';
import { FOOT_SWIM } from './coast.js';
import { SUMMIT } from './summit.js';

export const RIVER_FX = typeof location === 'undefined' || new URLSearchParams(location.search).get('riverfx') !== '0';

// Legacy sink for unbound standalone scenes and the debug fallback.
// The live Harbor water uses a single graded, tide-coupled surface.
export const MOUTH_SINK = -2.6;
export const mouthSea = (h) => isFinite(h) ? Math.min(1, Math.max(0, (-0.2 - h) / 1.0)) : 0;
export function mouthSink(y, h) { const sea = mouthSea(h); return sea > 0 ? Math.min(y, y + (MOUTH_SINK - y) * sea * sea * (3 - 2 * sea)) : y; }

const LAKE_FALLS = (LAKE) => ({ x: LAKE.x - 1, z: LAKE.z - LAKE.r + 4.8 }); // ≈ (-206, -183.2)

// The existing rendered surface profile, shared by the mesh and on-foot swim queries.
const MOUTH = 100;
export const riverMouthAt = (s, length) => s > length - MOUTH;
const clamp01 = x => Math.min(1, Math.max(0, x));
export function riverSurfaceY(s, length, lakeRadius, lakeY) {
  const u = s / length;
  const riverY = lakeY * (1 - u) - 1.2 * u + 0.2;
  // Keep the outlet level with the lagoon disc and then ease down to the river grade.
  const t = clamp01((lakeRadius - 62.5) / 35), blend = t * t * (3 - 2 * t);
  const y = (lakeY + 0.05) * (1 - blend) + riverY * blend;
  const mt = clamp01((s - (length - MOUTH)) / MOUTH), ease = mt * mt * (3 - 2 * mt);
  return mt > 0 ? Math.min(y + 0.3, ease * -0.35 + (1 - ease) * y) : y;
}

// Dense Catmull-Rom strip (≈120 × 8) + polar lagoon disc. River half-width 11.5 m covers the ~20 m bed.
export function riverGeometry({ H, LAKE, RIVERP, low, tidal = false, w = 11.5, discR = LAKE.r + 3.5 }) {
  const NA = low ? 4 : 8, pos = [], flow = [], dir = [], dep = [], speed = [], idx = [];
  let L = 0; for (let i = 1; i < RIVERP.length; i++) L += Math.hypot(RIVERP[i][0] - RIVERP[i - 1][0], RIVERP[i][1] - RIVERP[i - 1][1]);
  // Resample denser along the polyline so curves stay silky (~120 rows on desktop)
  const step = low ? 6 : Math.max(3.2, L / 120);
  const dens = [];
  for (let i = 0; i < RIVERP.length - 1; i++) {
    const [ax, az] = RIVERP[i], [bx, bz] = RIVERP[i + 1], seg = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(seg / step));
    for (let k = 0; k < n; k++) dens.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  dens.push(RIVERP[RIVERP.length - 1]);
  // Start slightly inside the lake rim (r ~ 50 m) so the strip meets the disc at lake height
  const startR = Math.min(50, LAKE.r - 8);
  let i0 = 0; while (i0 + 1 < dens.length && Math.hypot(dens[i0 + 1][0] - LAKE.x, dens[i0 + 1][1] - LAKE.z) < startR) i0++;
  // Map s onto the original RIVERP length for the surface curve
  const sAlong = (i) => { let ss = 0; for (let k = 1; k <= i; k++) ss += Math.hypot(dens[k][0] - dens[k - 1][0], dens[k][1] - dens[k - 1][1]); return ss; };
  const scaleS = L / Math.max(1e-3, sAlong(dens.length - 1));
  const n = dens.length;
  for (let i = i0; i < n; i++) {
    const sRaw = sAlong(i) * scaleS;
    const a = dens[Math.max(0, i - 1)], b = dens[Math.min(n - 1, i + 1)], tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / tl, tz = (b[1] - a[1]) / tl, nx = -tz, nz = tx;
    const isMouth = riverMouthAt(sRaw, L);
    const rC = Math.hypot(dens[i][0] - LAKE.x, dens[i][1] - LAKE.z);
    const y = riverSurfaceY(sRaw, L, rC, LAKE.y);
    for (let k = 0; k <= NA; k++) {
      const c = -1 + 2 * k / NA, x = dens[i][0] + nx * c * w, z = dens[i][1] + nz * c * w;
      const h = H(x, z);
      // Bed depth controls optics only. All columns meet the same ocean plane.
      const yv = tidal ? riverGrade(x,y) : isMouth ? mouthSink(y,h) : y;
      pos.push(x, yv, z); flow.push(sRaw, c, 0); dir.push(tx, tz);
      const depth = isFinite(h) ? Math.max(0, yv - h) : 3;
      dep.push(depth);
      speed.push(riverSpeed(Math.hypot(x-LAKE.x,z-LAKE.z), LAKE.r, L-sRaw, c*w, depth, FOOT_SWIM.depth));
    }
  }
  const nRows = n - i0;
  for (let i = 0; i < nRows - 1; i++) for (let k = 0; k < NA; k++) {
    const a = i * (NA + 1) + k, b = a + NA + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); // +Y upward (was a,b,a+1 = -Y backface-culled)
  }

  // Lagoon disc: dense polar grid, same surface height, flow drawn toward the ESE outflow + falls swirl
  const base = pos.length / 3, NR = low ? 12 : 48, NS = low ? 48 : 96, R = discR, y = LAKE.y + 0.05;
  const falls = LAKE_FALLS(LAKE), outX = LAKE.x + 54, outZ = LAKE.z + 22; // ESE outflow ≈ [-151, -108]
  const r0 = dens[i0] || RIVERP[0], r1 = dens[Math.min(dens.length - 1, i0 + 6)] || RIVERP[1];
  const rtl = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) || 1, rtx = (r1[0] - r0[0]) / rtl, rtz = (r1[1] - r0[1]) / rtl;
  pos.push(LAKE.x, y, LAKE.z); flow.push(0, 0, 1); dir.push(0, 1);
  { const h = H(LAKE.x, LAKE.z); dep.push(isFinite(h) ? Math.max(0, y - h) : 5); }
  for (let j = 1; j <= NR; j++) for (let q = 0; q < NS; q++) {
    const an = q / NS * Math.PI * 2, r = R * Math.sqrt(j / NR), x = LAKE.x + Math.cos(an) * r, z = LAKE.z + Math.sin(an) * r;
    // Blend falls-outward swirl into river tangent across the ESE outflow throat
    let fdx = x - falls.x, fdz = z - falls.z; const fl = Math.hypot(fdx, fdz) || 1; fdx /= fl; fdz /= fl;
    const dOut = Math.hypot(x - outX, z - outZ);
    const nearOut = 1 - Math.min(1, dOut / 42), throatLock = Math.pow(1 - Math.min(1, dOut / 24), 2);
    const swirlX = fdx * 0.55 - fdz * 0.45, swirlZ = fdz * 0.55 + fdx * 0.45;
    const ox = swirlX * (1 - throatLock) + rtx * (nearOut * 0.85 + throatLock * 1.4);
    const oz = swirlZ * (1 - throatLock) + rtz * (nearOut * 0.85 + throatLock * 1.4);
    const ol2 = Math.hypot(ox, oz) || 1;
    pos.push(x, y, z); flow.push(r, 0, 1); dir.push(ox / ol2, oz / ol2);
    const h = H(x, z); dep.push(isFinite(h) ? Math.max(0, y - h) : 3);
  }
  for (let q = 0; q < NS; q++) idx.push(base, base + 1 + (q + 1) % NS, base + 1 + q);
  for (let j = 1; j < NR; j++) for (let q = 0; q < NS; q++) {
    const a = base + 1 + (j - 1) * NS + q, b = base + 1 + (j - 1) * NS + (q + 1) % NS, c = a + NS, d = b + NS;
    idx.push(a, b, c, b, d, c); // +Y (radial×tangential for increasing θ)
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 2));
  const speeds=new Float32Array(pos.length/3); // untouched lake vertices have no drift
  speeds.set(speed);
  g.setAttribute('aSpeed',new THREE.BufferAttribute(speeds,1));
  g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
  g.setIndex(idx); g.computeBoundingSphere();
  g.userData.len = L; g.userData.mouth = MOUTH; g.userData.halfW = w; g.userData.discR = discR;
  return g;
}

export function riverMaterial({ uTime, ocean = null, low, LAKE, discR = LAKE.r, ultra = gfxFlags.ultra }) {
  const sun = ocean?.uSun || { value: new THREE.Vector3(-0.45, 0.42, 0.78).normalize() };
  const falls = LAKE_FALLS(LAKE);
  const ultraWater = !low && ultra;
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, defines: low ? { LOW_Q: 1 } : ultraWater ? { ULTRA_Q: 1 } : {},
    uniforms: {
      ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uFalls: { value: new THREE.Vector2(falls.x, falls.z) },
        uLakeR: { value: LAKE.r },
        uDiscR: { value: discR },
        uMouth: { value: new THREE.Vector2(1e6, 100) },
        uLakeC: { value: new THREE.Vector2(LAKE.x, LAKE.z) },
      }]),
      ...(!low ? {
        uSunColor: ocean?.uSunColor || { value: new THREE.Color(1.0, 0.92, 0.78) },
        uSkyZenith: ocean?.uSkyZenith || { value: new THREE.Color(0.18, 0.42, 0.78) },
        uSkyHorizon: ocean?.uSkyHorizon || { value: new THREE.Color(0.72, 0.86, 0.94) },
      } : {}),
      uRiverFrame: ocean?.uRiverFrame || {value:new THREE.Vector4(0,0,0,0)},
      uHarbor: ocean?.uHarbor || {value:false},
      ...(low ? {
        uReachSky: ocean?.uSkyHorizon || {value:new THREE.Color(.72,.86,.94)},
        uReachZenith: ocean?.uSkyZenith || {value:new THREE.Color(.18,.42,.78)},
      } : {}),
      uTime, uSun: sun, uStorm: ocean?.uStorm || { value: 0 }, uFlash: ocean?.uFlash || { value: 0 },
    },
    vertexShader: /* glsl */`attribute vec3 aFlow; attribute vec2 aDir; attribute float aDepth; attribute float aSpeed;
      varying vec3 vF; varying vec2 vDir; varying float vD,vSpeed; varying vec3 vW; varying vec3 vL;
      uniform float uTime; uniform vec2 uFalls; uniform float uLakeR;
      #ifdef ULTRA_Q
        varying vec2 vWorldX; // foot mesh uses a yaw-rotated frame in Harbor
      #endif
      #include <fog_pars_vertex>
      void main(){
        vF = aFlow; vDir = aDir; vD = aDepth; vSpeed = aSpeed; vL = position;
        vec3 p = position;
        if (aFlow.z > 0.5) {
          vec2 hit=p.xz-uFalls;
          hit.x-=clamp(hit.x,-6.8,6.8);
          float rf=length(hit);
          rf+=.55*sin(p.x*.89+rf*.42);
          float ring = sin(rf * 0.55 - uTime * 2.4) * exp(-rf * 0.085) * 0.11;
          float ring2 = sin(rf * 1.15 - uTime * 3.6) * exp(-rf * 0.14) * 0.045;
          p.y += (ring + ring2) * (1.0 - smoothstep(0.0, 26.0, rf));
        }
        #ifdef ULTRA_Q
          vWorldX = normalize(modelMatrix[0].xz);
        #endif
        vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz; vL = p;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`uniform float uTime; uniform vec3 uSun; uniform float uStorm; uniform float uFlash;
      uniform vec2 uFalls; uniform float uLakeR; uniform float uDiscR; uniform vec2 uMouth; uniform vec2 uLakeC;
      varying vec3 vF; varying vec2 vDir; varying float vD,vSpeed; varying vec3 vW; varying vec3 vL;
      #include <common>
      #include <fog_pars_fragment>
      #ifdef ULTRA_Q
        varying vec2 vWorldX;
${low ? `        uniform vec3 uSunColor; uniform vec3 uSkyZenith; uniform vec3 uSkyHorizon;` : `        uniform vec3 uSunColor;`}
        ${ULTRA_WATER_GLINT}
        vec2 waterWorldXZ(vec2 local) {
          return vWorldX * local.x + vec2(-vWorldX.y, vWorldX.x) * local.y;
        }
      #endif
      #ifndef LOW_Q
${low ? `        ${WATER_FOOTPRINT_FILTER}` : `        uniform vec3 uSkyZenith; uniform vec3 uSkyHorizon;
        ${WATER_FOOTPRINT_FILTER}`}
      #endif
      ${RIVER_FRAME}
      #ifdef LOW_Q
        uniform vec3 uReachSky,uReachZenith;
      #endif
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
      vec2 rip(vec2 p, vec2 d, float k, float a, float s){ return a * k * cos(k * dot(d, p) - s * uTime) * d; }
      vec2 rot(vec2 d, float a){ float c = cos(a), s = sin(a); return vec2(d.x * c - d.y * s, d.x * s + d.y * c); }
      ${RIVER_LIGHT}
      void main(){
        float st = uStorm, lake = step(0.5, vF.z), d = max(vD, 0.0);
        vec2 p = vL.xz;
        float rLake = length(p - uLakeC);
        #ifndef LOW_Q
          // Derivatives must be evaluated before the disc/strip split discards pixels.
          float footprint = waterFootprintAt(dFdx(p), dFdy(p));
        #endif
        #ifdef ULTRA_Q
          float depthFootprint = max(abs(dFdx(d)), abs(dFdy(d)));
        #endif
        // Pixel-exact single-surface handoff at uDiscR: zero overlap lip and zero gap
        if (lake > 0.5 && rLake > uDiscR) discard;
        if (lake < 0.5 && rLake <= uDiscR) discard;
        vec2 reach=lake<.5 && hasReach()?riverCoords(vW.xz):vec2(1000.);
        // Two millimetres cover interpolation round-off at grazing angles.
        if (reach.x<joinD-.002) discard;
        vec2 fd = normalize(vDir + 1e-4);
        vec2 outThroat = uLakeC + vec2(54.0, 22.0);
        float outBlend = lake > 0.5 ? 1.0-smoothstep(6.0,34.0,length(p-outThroat)) : 1.0;
        // Blend two short intervals of advection. Multiplying a spatially varying
        // speed by the entire session time would tear foam across bends and banks.
        float a0=fract(uTime/5.0), a1=fract(a0+.5);
        float fade=smoothstep(.0,1.,abs(2.*a0-1.));
        vec2 velocity=fd*vSpeed;
        vec2 p0=p-velocity*(a0-.5)*5., p1=p-velocity*(a1-.5)*5.;
        // Use fixed directions in the lake. dot(worldPosition, varyingDirection)
        // magnifies tiny direction changes into dense spokes at the plunge.
        const vec2 wind=vec2(.92,.392);
        vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW), rf = 1.0 - smoothstep(30.0, 170.0, dist);
        vec2 g = rip(p,wind,1.55,.031,1.33) + rip(p,rot(wind,.55),2.65,.019,1.84)
               + rip(p,rot(wind,-.7),4.,.011,2.39);
        #ifdef LOW_Q
          g*=mix(.5,1.,outBlend);
        #else
          g *= waterBand(footprint, 3.4);
          g += (rip(p,rot(wind,.25),6.6,.008,3.12)+rip(p,rot(wind,-.3),9.2,.005,3.83))*waterBand(footprint,8.3);
          vec2 q=p*.68-vec2(.21,.15)*uTime; float e=.35, n0=vn(q);
          vec2 chop = vec2(vn(q + vec2(e, 0.0)) - n0, vn(q + vec2(0.0, e)) - n0) / e;
          #ifdef ULTRA_Q
            // The lake isn't an outwards stripe field. Small irregular normals
            // dominate away from the falls/outlet, using the same three noise samples.
            float calm = lake * (1.0 - outBlend);
            g = g * mix(0.79, 0.28, calm) + chop * mix(0.070, 0.090, calm) * waterNoiseWeight(footprint, 1.5);
          #else
  ${low ? `          g += chop * 0.048 * waterNoiseWeight(footprint, 1.5);` : `          float calm = lake * (1.0 - outBlend);
          g = g * mix(1.0,.37,calm) + chop * mix(.048,.073,calm) * waterNoiseWeight(footprint,1.5);`}
          #endif
        #endif
        // Plunge rings add chop on the lagoon near the falls
        vec2 hit=p-uFalls;
        hit.x-=clamp(hit.x,-6.8,6.8);
        float pr=length(hit);
        if (lake > 0.5) {
          float ang=sin(p.x*.89+pr*.42);
          g += normalize(hit + vec2(.0001,.01)) * (0.04 * sin(pr * 0.7 - uTime * 2.6 + ang * 2.0) * exp(-pr * 0.09));
        }
        #ifdef ULTRA_Q
          // Derivatives broaden glints rather than aliasing across distant small ripples.
          float subpixel = smoothstep(0.10, 0.9, footprint);
          vec2 slope = waterWorldXZ(g) * mix(1.0, 0.72, calm) * (0.9 + 0.55 * st) * rf;
          vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
        #else
          vec3 nl = normalize(vec3(-g.x, 1.0, -g.y) * vec3(0.9 + 0.55 * st, 1.0, 0.9 + 0.55 * st) * vec3(rf, 1.0, rf) + vec3(0.0, 0.0001, 0.0));
          vec3 n = normalize(nl);
        #endif
        float facing = max(dot(n, V), 0.0), fres = pow(1.0 - facing, 4.0);
        // Beer-Lambert depth: crystal shallow banks -> rich emerald/sapphire channel (all < 0.78)
        vec3 shallow = mix(vec3(.12,.47,.43),vec3(.08,.28,.26),st);
        vec3 mid = mix(vec3(.045,.30,.34),vec3(.028,.16,.18),st);
        vec3 deep = mix(vec3(.018,.153,.209),vec3(.012,.08,.11),st);
        float dm = smoothstep(0.08, 1.5, d), dd = smoothstep(1.3, 5.0, d);
        vec3 col = mix(mix(shallow, mid, dm), deep, dd);
        float lit = (0.70 + 0.40 * clamp(dot(n, uSun), 0.0, 1.0)) * (1.0 - 0.30 * st);
        col *= lit;
${low ? `        #ifdef ULTRA_Q
          vec3 skyLow = mix(uSkyHorizon, vec3(0.055, 0.085, 0.11), st);
          vec3 skyHigh = mix(uSkyZenith, vec3(0.11, 0.14, 0.19), st);
          vec3 reflectSky = mix(skyLow, skyHigh, smoothstep(0.0, 0.75, reflect(-V, n).y));
          // Preserve the local palette beneath reflected light, especially along the shore.
          col = mix(col, reflectSky, 0.025 + fres * 0.58);
` : `        #ifndef LOW_Q
          // Transmission from above and a reflection only at grazing angles.
          // This is live sky reflection, not a second scene render or baked buildings.
          vec3 skyLow = mix(uSkyHorizon, vec3(.055,.085,.11), st);
          vec3 skyHigh = mix(uSkyZenith, vec3(.11,.14,.19), st);
          vec3 reflectedSky = mix(skyLow,skyHigh,smoothstep(0.0,.75,reflect(-V,n).y));
          float grazing = 1.0 - smoothstep(.07,.59,abs(V.y));
          float opticalMirror = mix(.025 + fres*.64, .025 + grazing*.72, calm*(1.0-st*.37));
          col = mix(col,reflectedSky,opticalMirror);
        #endif
        #ifdef ULTRA_Q
`}          float speedRough = mix(0.38, 0.09, lake * (1.0 - outBlend));
          vec2 localWind = normalize(mix(fd, vec2(0.92, 0.39), lake * (1.0 - outBlend) * 0.85) + 1e-4);
          col += uSunColor * ultraSunGlint(n, V, uSun, waterWorldXZ(localWind), st, max(1.0 - rf, subpixel * 0.62), speedRough) * 0.67;
        #else
${low ? `        // The Low tier already receives these live sky uniforms for
        // the tidal join. Use them inland too; no added sampler or varying.
        vec3 skyLow = mix(uReachSky, vec3(.055,.085,.11), st);
        vec3 skyHigh = mix(uReachZenith, vec3(.11,.14,.19), st);
        vec3 sky = mix(skyLow,skyHigh,smoothstep(0.0,.75,reflect(-V,n).y));
        col = mix(col, sky, .025 + fres * .68);` : ``}
        float ndh = max(dot(n, normalize(uSun + V)), 0.0);
        col += vec3(1.0, 0.88, 0.70) * (pow(ndh, 90.0) * 0.11 * rf) * (1.0 - 0.85 * st);
        #ifndef LOW_Q
          col += vec3(1.0, 0.9, 0.75) * smoothstep(0.6, 0.95, pow(ndh, 700.0)) * 0.30 * rf * rf * waterBand(footprint, 8.0) * (1.0 - 0.9 * st);
        #endif
        #endif
        float fn=mix(vn(p0*.82),vn(p1*.82),fade);
        #ifndef LOW_Q
          fn = mix(.5, fn, waterNoiseWeight(footprint, 1.55));
        #endif
        #ifdef ULTRA_Q
          // The same advected detail that breaks the foam also varies the lit shallows.
          float edgeBreak = (fn - 0.5) * 0.72;
          float edgeAA = min(.32, .68*depthFootprint);
          float bank = (1.0 - smoothstep(0.07, 0.43 + edgeAA, d + edgeBreak)) * smoothstep(0.40, 0.76, fn) * (.36/(.36+edgeAA));
          float shallowLight = smoothstep(0.14, 0.73, d) * (1.0 - smoothstep(1.0, 3.8, d));
          col += vec3(0.030, 0.043, 0.029) * shallowLight * fn * rf * (1.0 - st * 0.82);
        #else
          float bank = (1.-smoothstep(0.,.55,d+(fn-.5)*.5)) * smoothstep(0.25, 0.6, fn + 0.15);
        #endif
        // An elongated impact along the full curtain, with irregular wakes
        // travelling away from the cliff into the quiet lake.
        float boil=0., wake=0.;
        if(lake>.5 && pr<21.){
          float advect=pr+1.4*(fn-.5)-uTime*1.66;
          float breakup=vn(vec2(p.x*.63,advect*.81))*.62+vn(vec2(p.x*1.7,advect*2.3))*.38;
          float froth=smoothstep(.32,.76,breakup+.12*sin(2.12*advect+fn*3.));
          float forward=smoothstep(-4.,-.3,hit.y);
          boil=(1.-smoothstep(.5,6.6,pr+fn-.5))*(.51+.46*froth)*forward;
          wake=(1.-smoothstep(4.,20.,pr))*smoothstep(2.,5.,pr)*froth*forward*.78;
        }
        float streak=0.;
        if(lake<.5 && vSpeed>.005){
          // vF.x is actual distance downriver, so streaks now follow the bend
          // at metres per second instead of racing along at 13-14 m/s.
          vec2 band=vec2(vF.x*.39,vF.y*12.+fn*.56);
          vec2 shift=vec2(vSpeed*5.*.39,0.);
          float thread=mix(vn(band-shift*(a0-.5)),vn(band-shift*(a1-.5)),fade);
          streak=smoothstep(.585,.85,thread*.78+fn*.22)*smoothstep(.02,.94,vSpeed)*.47*rf;
        }
${low ? `        float foam = clamp(bank * 0.72 + boil * 0.85 + wake * 0.55 + streak, 0.0, 1.0);` : `        #ifndef LOW_Q
        // Calm coves leave a shoreline, not a white ring; river/boil stay aerated.
        bank *= 1.0 - calm*.73;
        #endif
        float foam = clamp(bank * 0.72 + boil * 0.85 + wake * 0.55 + streak, 0.0, 1.0);`}
        vec3 foamCol = vec3(0.58, 0.66, 0.68) * (0.85 + 0.2 * clamp(dot(n, uSun), 0.0, 1.0)) * (1.0 - 0.35 * st);
        col = mix(col, foamCol, foam);
        col += uFlash * vec3(0.22, 0.30, 0.38) * (0.28 + fres + foam * 0.45);
        col = min(col, vec3(0.78));
        // Animated sunlight caustics on shallow lakebed & riverbed (dual-layer on PC, single-pass on mobile)
        float freshSun = smoothstep(0.06, 0.42, uSun.y) * (1.0 - st * 0.78) * rf;
        float cFade = smoothstep(0.04, 0.45, d) * (1.0 - smoothstep(1.8, 5.2, d)) * freshSun;
        // The river is a moving, deep channel. Restrict the bright bed pattern
        // to sunlit shallows seen from above. Keep the lagoon optics intact.
        if (lake<.5) cFade*=smoothstep(.19,.73,V.y)*mix(.54,.11,smoothstep(.4,2.5,d));
        if (cFade > 0.004) {
          vec2 c1 = p * 1.15 - vec2(.13,.17) * uTime + g * 2.2;
          float n1 = vn(c1);
          float r1 = 1.0 - smoothstep(0.025, 0.16, abs(n1 - 0.49));
          #ifndef LOW_Q
            vec2 c2 = p * 1.58 + vec2(.09,-.16) * uTime - g * 1.6;
            float n2 = vn(c2);
            float r2 = 1.0 - smoothstep(0.025, 0.16, abs(n2 - 0.51));
            float web = (r1 * 0.62 + r2 * 0.54 + r1 * r2 * 0.75) * waterNoiseWeight(footprint, 2.2);
            col += vec3(0.14, 0.34, 0.30) * web * cFade * (1.0 - fres * 0.85) * 0.68;
          #else
            col += vec3(0.12, 0.28, 0.26) * r1 * cFade * (1.0 - fres * 0.85) * 0.48;
          #endif
        }
        // Crystal-clear see-through emerald/turquoise depth transparency (see riverbed, lakebed, rocks & fish)
        float downView = smoothstep(0.18, 0.76, V.y);
        float a = mix(.22,.85,smoothstep(.05,3.3,d));
${low ? `        a -= (1.0 - smoothstep(0.35, 2.6, d)) * downView * 0.14 * (1.0 - st * 0.72);` : `        #ifndef LOW_Q
          float nearBed = (1.0 - smoothstep(.45, 4.4, d));
          float downward = smoothstep(.24,.73,V.y);
          a -= nearBed * downward * mix(.16, .34, calm) * (1.0 - st * .74);
          a = mix(a, max(a, .86), opticalMirror * .76);
        #endif`}
        // Reveal real bed detail and fish looking down into clear fresh water.
        // At the falls and in storms keep the existing scatter/foam instead.
        float bedWindow = smoothstep(.35,.80,V.y) * (1.0-smoothstep(4.3,7.8,d)) *
          (1.0-smoothstep(.24,.77,st)) * (1.0-clamp(boil+wake,0.0,1.0));
        a = clamp(a - .29 * bedWindow, .12, .96);
        // A grazing mirror should occlude the real bed even where the
        // water is shallow. No new effect when looking down; retain bank
        // coverage, foam and the tidal seam below.
        a = max(a,.84*fres);
        a = max(a, foam * 0.91) * smoothstep(-0.12, 0.10, vD);
        a *= 1.0 - (1.0 - lake) * smoothstep(uMouth.x - uMouth.y * 0.75, uMouth.x - 4.0, vF.x);
        gl_FragColor = vec4(col, a);
        if (reach.x<148.) {
          #ifdef LOW_Q
            vec4 fresh=reachLight(reach,V,uReachSky,uReachZenith,dist);
          #else
            vec4 fresh=reachLight(reach,V,uSkyHorizon,uSkyZenith,dist);
          #endif
          gl_FragColor=mix(fresh,gl_FragColor,smoothstep(joinD+4.,148.,reach.x));
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// Contoured waterfall curtain hugging the cliff notch, clearing GROTTO behind, plunging below lake surface.
export function waterfallGeometry({ H, LAKE, low }) {
  const NX = low ? 16 : 32, NY = low ? 32 : 64;
  const x0 = -213.5, x1 = -198.5, falls = LAKE_FALLS(LAKE);
  // Sample the actual cliff face where it drops toward the grotto roof (z ~ -193..-190, y ~ 56→21)
  const zFace0 = LAKE.z - LAKE.r - 5; // ≈ -193 — wet cliff notch above grotto
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= NY; j++) {
    const v = j / NY; // 0 = crest, 1 = plunge foot
    for (let i = 0; i <= NX; i++) {
      const u = i / NX, x = x0 + (x1 - x0) * u;
      const flute = Math.sin(u * Math.PI * 3.2) * 0.55 + Math.sin(u * Math.PI * 7.1 + 1.3) * 0.25;
      const xc = x + flute * (1 - v) * 0.35;
      // Walk a few metres into the cliff to find the wet notch height, then tuck 0.6 m inside the rock
      let zNotch = zFace0, topY = LAKE.y + 28;
      for (let s = 0; s <= 8; s++) {
        const zz = zFace0 - s * 0.6; // step north into the cliff face
        const hh = H(xc, zz);
        if (isFinite(hh) && hh > LAKE.y + 8) { zNotch = zz; topY = hh; }
      }
      topY -= 0.6; // tuck crest lip inside the rock face
      const lip = v < 0.14 ? (v / 0.14) * (v / 0.14) : 1;
      const arch = Math.sin(Math.min(1, Math.max(0, (v - 0.05) / 0.45)) * Math.PI) * 5.2;
      // Start tucked in the notch, roll over the lip, arch past GROTTO, plunge below lake
      let z = zNotch + lip * 2.4 + arch + v * v * 9.5;
      const y = topY * (1 - v) + 19.55 * v + (v > 0.85 ? 0 : Math.sin(v * Math.PI) * 0.35);
      if (v > 0.08) z = Math.max(z, -183.6);
      if (v >= 0.85) z = Math.max(z, -183.2);
      pos.push(xc, y, z); uv.push(u, 1 - v);
    }
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + NX + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  g.userData.falls = falls;
  return g;
}

export function waterfallMaterial({ uTime, low }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime },
    vertexShader: /* glsl */`varying vec2 vUv; varying float vY; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vY = position.y; vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`uniform float uTime; varying vec2 vUv; varying float vY; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hsh(i), hsh(i + vec2(1,0)), f.x), mix(hsh(i + vec2(0,1)), hsh(i + vec2(1,1)), f.x), f.y); }
      void main(){
        // Accelerating vertical flow (v stretched by gravity)
        float transit = sqrt(max(.0,1.-vUv.y)+.025)*3.12-uTime;
        float flow = fract(transit*1.42 + sin(vUv.x * 22.0 + uTime) * 0.03);
        float streak = smoothstep(0.12, 0.5, flow) * (1.-smoothstep(0.65, 1., flow));
        float lace = vn(vec2(vUv.x * 18.0, transit * 3.4));
        // Translucent deep-aqua core between lacy whitewater streams
        vec3 core = vec3(0.12, 0.38, 0.42);
        vec3 white = vec3(0.72, 0.78, 0.80);
        vec3 col = mix(core, white, clamp(streak * 0.75 + lace * 0.35, 0.0, 1.0));
        // Mist brightening near bottom third
        col = mix(col, vec3(0.65, 0.72, 0.74), (1.-smoothstep(0.,.55,vUv.y)) * 0.35);
        col = min(col, vec3(0.80));
        float sideN = vn(vec2(transit * 2.1, 2.3)) * 0.13 + vn(vec2(transit * 4.5, 7.1)) * 0.06;
        float edge = smoothstep(0.02 + sideN, 0.18 + sideN, vUv.x) * (1.-smoothstep(.82-sideN,.98-sideN,vUv.x));
        float crest = smoothstep(0.88, 1.0, vUv.y + (lace - 0.5) * 0.08);
        float a = (0.45 + 0.45 * streak + 0.2 * lace) * edge * (1.0 - crest * 0.25);
        // Swimmers should still see the lit vault beyond the curtain.
        float approach = smoothstep(1.0, 14.0, distance(cameraPosition,vW));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.92)*mix(.27,1.,approach));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// Rolling whitewater splash collar + soft rising mist at the curtain foot.
export function plungeFX({ uTime, LAKE, low }) {
  const falls = LAKE_FALLS(LAKE);
  const group = new THREE.Group(); group.name = 'foot_plunge_fx';
  // Toroidal / billowing skirt hugging y = 20.02..22.2
  const NR = low ? 12 : 24, NS = low ? 20 : 36, pos = [], uv = [], idx = [];
  for (let j = 0; j <= NR; j++) {
    const v = j / NR, y = 20.02 + v * 2.2, rad = 3.2 + v * 5.5 + Math.sin(v * Math.PI) * 1.4;
    for (let i = 0; i <= NS; i++) {
      const u = i / NS, a = u * Math.PI * 2;
      // Front/sides bias (open slightly toward +z / lake)
      const bias = 1.0 + 0.18 * Math.cos(a - 0.2);
      pos.push(falls.x + Math.cos(a) * rad * bias, y, falls.z + Math.sin(a) * rad * bias * 0.85);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) {
    const a = j * (NS + 1) + i, b = a + NS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime },
    vertexShader: `varying vec2 vUv; uniform float uTime; void main(){
      vUv = uv; vec3 p = position;
      p.y += sin(uTime * 3.2 + uv.x * 18.0) * 0.12 * uv.y;
      float outward = 1.0 + 0.04 * sin(uTime * 2.5 + uv.x * 12.0) * uv.y;
      p.x = mix(p.x, (p.x - ${falls.x.toFixed(2)}) * outward + ${falls.x.toFixed(2)}, uv.y);
      p.z = mix(p.z, (p.z - ${falls.z.toFixed(2)}) * outward + ${falls.z.toFixed(2)}, uv.y);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hsh(i), hsh(i+vec2(1,0)), f.x), mix(hsh(i+vec2(0,1)), hsh(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float churn = vn(vec2(vUv.x * 10.0 - uTime * 1.4, vUv.y * 4.0 + uTime * 0.8));
        vec3 col = mix(vec3(0.45, 0.58, 0.62), vec3(0.70, 0.76, 0.78), churn);
        col = min(col, vec3(0.80));
        float a = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.55, vUv.y) * (0.35 + 0.45 * churn);
        a *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) + 0.5; // continuous around
        float closeFade = smoothstep(1.,10.,1./gl_FragCoord.w);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.7)*mix(.12,1.,closeFade));
      }`,
  });
  const collar = new THREE.Mesh(g, m); collar.renderOrder = 5; collar.frustumCulled = false; group.add(collar);

  if (!low) {
    const N = 160, pp = new Float32Array(N * 3), sd = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 6;
      pp[i * 3] = Math.cos(a) * r; pp[i * 3 + 1] = Math.random() * 5; pp[i * 3 + 2] = Math.sin(a) * r * 0.8; sd[i] = Math.random();
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const mist = new THREE.Points(pg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime },
      vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
        void main(){ float t = fract(uTime * 0.22 + aSeed); vec3 p = position; p.y = 0.2 + t * 5.3; p.x *= 1.0 + t * 0.5; p.z *= 1.0 + t * 0.5;
          vA = sin(t * 3.14159) * 0.28; vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA *= smoothstep(1.,17.,-mv.z);
          gl_PointSize = min(146.,(28.0 + 50.0 * aSeed) * (26.0 / max(1.0, -mv.z))); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vec3(0.85, 0.90, 0.92), smoothstep(0.5, 0.0, d) * vA); }`,
    }));
    mist.position.set(falls.x, 20.2, falls.z); mist.renderOrder = 6; mist.frustumCulled = false; mist.name = 'foot_plunge_mist';
    group.add(mist);
  }
  return group;
}

export function lakeDiscR(old, LAKE) {
  const P = old?.geometry?.attributes?.position, F = old?.geometry?.attributes?.aFlow;
  if (!P || !F) return LAKE.r + 3.5;
  let r = 0; for (let i = 0; i < P.count; i++) if (F.getZ(i) > 0.5) r = Math.max(r, Math.hypot(P.getX(i) - LAKE.x, P.getZ(i) - LAKE.z));
  return r > 1 ? r : LAKE.r + 3.5;
}

// Fixed shoals, not camera-relative spawners. River loops run two flood lanes
// of the real centerline, turning continuously from a faster downstream pass
// to a slower return. These are cosmetic only; never touch fishing state.
export function freshwaterShoals({ FM, RIVERP, low, parent, makeMesh }) {
  if (!FM.waterAt || !makeMesh) return null;
  const { LAKE } = FM;
  const path = new THREE.CatmullRomCurve3(RIVERP.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  path.arcLengthDivisions = 400;
  const len = path.getLength();
  if (!Number.isFinite(len) || len < 50) return null;
  const at = new THREE.Vector3(), before = new THREE.Vector3(), after = new THREE.Vector3();
  function riverXZ(station, cross, out) {
    path.getPointAt(clamp01(station / len), out);
    path.getPointAt(clamp01((station - .6) / len), before);
    path.getPointAt(clamp01((station + .6) / len), after);
    const dx = after.x - before.x, dz = after.z - before.z, l = Math.hypot(dx, dz) || 1;
    out.x -= dz / l * cross; out.z += dx / l * cross;
    return out;
  }
  const clock = { value: 0 }, eyeDepth = { value: 0 }, W = {}, nFish = low ? 5 : 8, riverFish = low ? 4 : 7;
  // Lakes have room for several schools in view; leave the narrower river
  // at its existing two/four-school budget. Every species stays instanced.
  const maxSchools = low ? 5 : 8, maxRiverSchools = low ? 2 : 4, maxDist = low ? 38 : 47;
  // Horizontal radii (m), orbital rate (rad/s), cruising depth (m), tail rate (rad/s).
  // Stagger species by depth where their routes cross. Only the serpent
  // ranges over the entire deep central bowl.
  const gait = {
    minnow:    [1.9, .84, .36,  .24, 21],
    perch:     [3.4, 1.5, .23,  .69, 12],
    snapper:   [4.4, 1.9, .27,  .44, 14],
    eel:       [4.5, 2.1, .16, 1.97,  7],
    pike:      [6.0, 2.5, .18, 1.23,  8],
    carp:      [3.8, 1.6, .15, 1.29,  8],
    koi:       [4.9, 2.5, .13,  .47,  7],
    leviathan: [ 17,  13, .09, 3.25,  4],
  };
  const schools = [];
  function school(x, z, rotation, kinds, s = null, site = 'lagoon') {
    const id = schools.length;
    // Each authored site is a habitat. The dominant species travels together.
    // Ambush fish keep independent routes through those sites.
    let key=kinds.includes('minnow')?'minnow':'perch';
    if(kinds[0]==='snapper'&&kinds[1]==='snapper')key='snapper';
    if(kinds[0]==='carp'&&kinds.includes('eel'))key='carp';
    const size=s===null?groupSize(key,low?'low':'high',.5+.5*Math.sin(id*5.67+1.6)):riverFish;
    const solitary=kinds.filter(k=>['pike','eel','leviathan','koi'].includes(k));
    const expanded=Array(size).fill(key);
    if(kinds.includes('snapper')&&key!=='snapper'&&id%2===0&&s===null)expanded.push(...Array(low?2:4).fill('snapper'));
    if(key==='carp')expanded.push(...Array(low?3:7).fill('minnow'));
    if(kinds.includes('koi'))expanded.push('carp','carp','carp');
    if(s===null&&id===0)expanded.push(...Array(low?6:12).fill('minnow'));
    if(id!==0)expanded.unshift(...solitary);
    // Ambient fish (not the actual server-rolled catch) are visually enlarged
    // so they read from the shore. Retain the species' relative lengths.
    const members = expanded.map((kind, i) => {
      const [cm0, cm1] = FISH_CM[kind], seed = id * 3.93 + i * 2.71;
      const scale = (cm0 + (cm1 - cm0) * (.65 + .32 * Math.sin(seed))) * .0125 * MARINE_SCALE;
      const [rx, rz, omega, depth, tail] = gait[kind];
      const radius = site === 'summit' ? .48 : 1;
      const rank=expanded.slice(0,i).filter(k=>k===kind).length;
      return { kind, seed, scale, rank, rx: rx * radius, rz: rz * radius, omega, depth, rate: tail * (1 + .08 * Math.cos(seed)) };
    });
    schools.push({ k: s === null ? 'lake' : 'river', site: s === null ? site : 'river', x, z, s, id, members,
      cos: Math.cos(rotation), sin: Math.sin(rotation), ds: 0, band:s===null?id%3:0 });
  }

  // Coordinates relative to the lagoon centre. Keep the cast lane, pier
  // pilings and waterfall out of the swimming paths.
  const fry = ['snapper', 'snapper', 'minnow', 'minnow', 'minnow', 'minnow', 'minnow'];
  const weeds = ['pike', 'eel', 'perch', 'perch', 'perch', 'perch', 'perch'];
  const pool = ['carp', 'eel', 'carp', 'minnow', 'minnow', 'minnow', 'minnow'];
  const lake = (dx, dz, rotation, kinds) => school(LAKE.x + dx, LAKE.z + dz, rotation, kinds);
  lake(0, 28, 0, fry);
  lake(8, 35, 1.3, ['koi', 'carp', 'carp', 'perch', 'perch', 'perch', 'perch']);
  lake(-9, 31, 1.8, weeds);
  lake(0, 8, .3, ['leviathan', 'eel', 'snapper', 'snapper', 'perch', 'perch', 'perch']);
  lake(34, 24, -.8, weeds);
  lake(36, -9, 1.1, pool);
  lake(14, -34, .4, fry);
  lake(-17, -30, -.3, weeds);
  lake(-38, -7, 1.3, pool);
  lake(-32, 22, .9, fry);
  // Additional mixed-size schools keep the centre and the east/west banks
  // busy, rather than leaving most of the conspicuous fish at Gill's pier.
  const shoal = ['snapper', 'perch', 'snapper', 'perch', 'minnow', 'minnow', 'minnow'];
  lake(15, 19, .6, shoal);
  lake(-18, 16, -.9, weeds);
  lake(18, -8, .8, pool);
  lake(-18, -7, 1.2, shoal);
  lake(28, -21, -.4, shoal);
  lake(-6, -42, .2, pool);
  lake(30, 8, 1.1, weeds);
  lake(-30, -21, .4, shoal);
  // Deep bowl and the broad north/south basin sectors, not just the pier.
  lake(9, -17, .55, shoal);
  lake(-8, -17, -.75, weeds);
  lake(0, -2, 1.4, pool);
  lake(20, 33, .2, fry);
  lake(-32, 0, -.55, shoal);
  lake(36, 7, .8, pool);
  // Waterfall Hill's separate high-elevation basin: no leviathan here, and
  // tighter loops keep the schools in the reservoir instead of the rapids.
  const upper = (dx, dz, rotation, kinds) =>
    school(SUMMIT.x + dx, SUMMIT.z + dz, rotation, kinds, null, 'summit');
  upper(-6, -4, .4, ['carp', 'perch', 'snapper', 'perch', 'minnow', 'minnow', 'minnow']);
  upper(5, -5, -.8, shoal);
  upper(-4, 4, 1.5, ['pike', 'perch', 'snapper', 'snapper', 'perch', 'perch', 'minnow']);
  upper(5, 4, .2, ['carp', 'snapper', 'perch', 'snapper', 'minnow', 'minnow', 'minnow']);
  upper(0,-9,.7, ['eel','perch','snapper','perch','minnow','minnow','minnow']);
  upper(0,0,-.7, ['pike','carp','perch','minnow','minnow','minnow','minnow']);
  for (const f of [.14, .23, .32, .41, .50, .59, .68, .77, .85]) {
    const s = f * len;
    if (s + 17 >= len - MOUTH) continue;
    riverXZ(s, 0, at);
    school(at.x, at.z, 0, Array(riverFish).fill('perch'), s);
  }

  // Reserve each species' largest possible active prefix, not one full
  // all-species budget per mesh. Culling and water validation can only
  // remove members from these fixed authored schools. The summit never
  // shares a render layer with the lagoon/river.
  const capacities = new Map();
  const groups = new Map();
  for (const q of schools) {
    const counts = new Map();
    for (const { kind } of q.members) counts.set(kind, (counts.get(kind) || 0) + 1);
    for (const [kind, count] of counts) {
      let g = groups.get(kind);
      if (!g) groups.set(kind, g = { upper: [], lake: [], river: [] });
      g[q.site === 'summit' ? 'upper' : q.k].push(count);
    }
  }
  function prefix(counts, budget) {
    counts.sort((a, b) => b - a);
    const sums = [0];
    for (let i = 0; i < budget; i++) sums.push(sums[i] + (counts[i] || 0));
    return sums;
  }
  for (const [kind, g] of groups) {
    const upper = prefix(g.upper, maxSchools), lake = prefix(g.lake, maxSchools), river = prefix(g.river, maxRiverSchools);
    let max = upper[maxSchools];
    for (let r = 0; r <= maxRiverSchools; r++) max = Math.max(max, river[r] + lake[maxSchools - r]);
    capacities.set(kind, max);
  }

  // One snapper can skip in front of Gill's pier. Its clock and the point
  // of impact are independent of camera motion, frame rate and culling.
  const jumper = schools[0].members[0];
  const hopTime = t => t % 79 - 79 / 2;
  function pose(q, fish, i, t, dst) {
    if (q.k === 'river') {
      const u = t * .10 + q.id * 1.77 - i * .175;
      const a = u + .24 * Math.sin(u);
      riverXZ(q.s + 13 * Math.sin(a), (2.15 + .15 * i) * Math.cos(a) + .28 * Math.sin(i * 2.7), dst);
      return 0;
    }
    const lone=fish.kind==='pike'||fish.kind==='eel'||fish.kind==='leviathan';
    const lane=fish.rank%3, rank=Math.floor(fish.rank/3);
    const flash=fish.kind==='minnow'?.23:.08;
    const pulse=t*(fish.kind==='pike'?.78:1.3)+q.id-rank*.15;
    // A brief acceleration with positive forward speed through the recovery.
    const drift=fish.kind==='pike'?.143*Math.sin(pulse)+.033*Math.sin(2*pulse):Math.min(flash,fish.omega*.46)*Math.sin(pulse);
    let u=t*fish.omega+q.id*1.77-(lone?fish.seed:(rank*.34+lane*.092)*MARINE_SCALE)+drift;
    if (fish === jumper) {
      const h = hopTime(t);
      u += .34 * h * Math.exp(-h * h);
    }
    const direction = q.id % 2 ? -1 : 1;
    const a = direction * (u + .20 * Math.sin(u * 2 + q.id));
    const spread = q.site === 'summit' ? .48 : 1;
    const rx = fish.rx + .25 * lane * spread * MARINE_SCALE, rz = fish.rz + .19 * lane * spread * MARINE_SCALE;
    const c = Math.cos(a), s = Math.sin(a);
    dst.set(q.x + q.cos * rx * c - q.sin * rz * s, 0, q.z + q.sin * rx * c + q.cos * rz * s);
    // Bank and bend most at tight turns, using curvature in body lengths.
    const tangent = Math.hypot(rx * s, rz * c);
    return direction * Math.min(.66, fish.scale * rx * rz / (tangent ** 3));
  }

  // Check the whole animated body against water classification and terrain.
  const samples = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.71,.71], [-.71,.71], [-.71,-.71], [.71,-.71]];
  let maxDepth=0;
  function safeSurface(q, x, z, scale, depth) {
    let top = Infinity, bottom = -Infinity;
    for (const [a,b] of samples) {
      const y = FM.waterAt(x + a * scale * .64, z + b * scale * .64, W);
      if (!Number.isFinite(y) || W.k !== q.k || W.mouth || !Number.isFinite(W.h)) return null;
      // Both basins use the native 'lake' tag, but their surfaces are 47m
      // apart. Reject a fish that crosses into the wrong elevation layer.
      if (q.k === 'lake' && (q.site === 'summit' ? y < SUMMIT.y - 2 : y > LAKE.y + 2)) return null;
      top = Math.min(top, y);
      bottom = Math.max(bottom, W.h);
    }
    maxDepth=top-bottom-.37*scale-.11;
    return maxDepth>depth ? top : null;
  }

  const p = new THREE.Vector3(), ahead = new THREE.Vector3(), impact = new THREE.Vector3();
  const dummy = new THREE.Object3D(), candidates = [], meshes = new Map();
  let ring = null, last = -Infinity;
  function ripple(q, fish, t, age, depth) {
    pose(q, fish, 0, t - age, impact);
    const surface = safeSurface(q, impact.x, impact.z, fish.scale, depth);
    if (surface === null) return;
    if (!ring) {
      ring = new THREE.Mesh(new THREE.RingGeometry(.90, 1, 24),
        new THREE.MeshBasicMaterial({ color: 0xc5f8f8, transparent: true, depthWrite: false }));
      ring.name = 'lagoon_snapper_ripple';
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 3.2;
      parent.add(ring);
    }
    ring.visible = true;
    ring.scale.setScalar(.08 + age * .83);
    ring.material.opacity = .56 * (1 - age) ** 2;
    ring.position.set(impact.x, surface + .018, impact.z);
  }

  return function update(focus, t) {
    if (!focus || !Number.isFinite(t) || (t >= last && t - last < 1 / 30 - 1e-6)) return;
    last = t; clock.value = t;
    if (ring) ring.visible = false;
    for (const m of meshes.values()) { m.count = 0; m.visible = false; }
    candidates.length = 0;
    // The two water surfaces have different transparency render orders.
    // Select the nearby elevation layer before filling the shared meshes so
    // a middle-distance camera cannot combine upper/lower fish in one draw.
    const upperView = focus.y > (SUMMIT.y + LAKE.y) * .5 &&
      Math.hypot(focus.x - SUMMIT.x, focus.z - SUMMIT.z) < maxDist + 12;
    const renderOrder = upperView ? 4.1 : 3.1;
    for (const q of schools) {
      if (upperView !== (q.site === 'summit')) continue;
      q.ds = (focus.x - q.x) ** 2 + (focus.z - q.z) ** 2;
      if (q.ds <= maxDist ** 2) candidates.push(q);
    }
    if (!candidates.length) return;
    const water = FM.waterAt(focus.x, focus.z, W);
    eyeDepth.value = Number.isFinite(focus.y) && Number.isFinite(water) && !W.mouth && (W.k === 'lake' || W.k === 'river')
      ? Math.max(0, water - focus.y) : 0;
    candidates.sort((a, b) => a.ds - b.ds || a.id - b.id);
    // Budget cold geometry builds as well as draw calls. A teleport to the
    // pier can bring all eight forms into view on the same frame.
    let built = false, selected = 0, riverSchools = 0, available=nFish*maxSchools;
    // Reserve a small first rank at the other sites before rendering the
    // full shoal. Water tests still run for every candidate that can draw.
    let remaining=Math.min(candidates.length,maxSchools);
    for (const q of candidates) {
      if (selected >= maxSchools) break;
      if (q.k === 'river' && riverSchools >= maxRiverSchools) continue;
      if (q.k === 'river') riverSchools++;
      selected++;
      const reserve=Math.max(0,--remaining)*(low?2:4);
      const limit=Math.max(available-reserve,0);
      let placed=0;
      for (let i = 0; i < q.members.length && placed<limit; i++) {
        const fish = q.members[i], { kind, scale, seed, rate } = fish;
        let mesh = meshes.get(kind);
        if ((!mesh && built)||mesh?.count>=capacities.get(kind)) continue;
        const turn = pose(q, fish, i, t, p);
        // A near swimmer opens a gap. Revalidate the displaced path below.
        const awayX=p.x-focus.x,awayZ=p.z-focus.z;
        const avoid=Math.min(2.8*MARINE_SCALE,.82+.55*scale);
        if(eyeDepth.value>0&&Math.abs(eyeDepth.value-fish.depth)<4){
          const d=Math.hypot(awayX,awayZ);
          if(d<avoid){
            p.x+=(d>.001?awayX/d:Math.cos(seed))*(avoid-d);
            p.z+=(d>.001?awayZ/d:Math.sin(seed))*(avoid-d);
          }
        }
        const dive = t * .87 + q.id*3.93 + fish.rank*.62;
        const isLake=q.k==='lake';
        const cruiseOffset=isLake&&fish!==jumper?q.band*(q.site==='summit'?.72:1.3):0;
        const basicDepth = fish.depth + (fish===jumper?.07:.13) * Math.sin(dive) + i * .024;
        const minDepth=Math.max(.37*scale+.11,basicDepth);
        // First validate the whole swept body at its normal depth. If a
        // school cruises toward the shallows, compress its deeper lane,
        // without clipping the bottom or discarding a good shallow route.
        const top = safeSurface(q, p.x, p.z, scale, minDepth);
        if(top===null)continue;
        const depth=Math.min(maxDepth-.035,minDepth+cruiseOffset);
        if (depth<minDepth-.035 || Math.abs(focus.y - top + depth) > maxDist * .8) continue;
        if (!mesh) {
          mesh = makeMesh(clock, capacities.get(kind), eyeDepth, kind, low);
          mesh.count = 0; meshes.set(kind, mesh); parent.add(mesh);
          built = true;
        }
        pose(q, fish, i, t + .04, ahead);
        const dx = ahead.x - p.x, dz = ahead.z - p.z;
        const speed = Math.hypot(dx, dz) / .04;
        let y = top - depth, effort = Math.min(1.15, .58 + speed * .44);
        const diveSpeed = (fish===jumper?.07:.13) * .87 * Math.cos(dive);
        let pitch = Math.atan2(diveSpeed, Math.max(.36, speed));
        if (fish === jumper) {
          // Ballistic in air, matching vertical velocity underwater as the
          // tail accelerates out of the lake and then brakes on re-entry.
          const h = hopTime(t), edge = .20, v = 9.81 * edge;
          const fromEdge = Math.abs(h) - edge, ramp = 2 * depth / v;
          if (fromEdge < ramp) {
            const slope = Math.max(0, 1 - fromEdge / ramp);
            y = top + (fromEdge < 0 ? 4.905 * (edge * edge - h * h) : depth * (slope * slope - 1));
            const vy = fromEdge < 0 ? -9.81 * h : -Math.sign(h) * v * slope - diveSpeed * (1 - slope) ** 2;
            pitch = THREE.MathUtils.clamp(-Math.atan2(vy, speed), -1.06, 1.06);
            effort = fromEdge < 0 ? .33 + .85 * (h / edge) ** 2 : THREE.MathUtils.lerp(effort, 1.18, slope);
          }
          if (h >= edge && h < edge + 1) ripple(q, fish, t, h - edge, depth);
        }
        dummy.position.set(p.x, y, p.z);
        dummy.rotation.set(pitch, Math.atan2(dx, dz), turn * .18, 'YXZ');
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(mesh.count, dummy.matrix);
        mesh.userData?.pose?.(mesh.count, seed, rate, effort, turn);
        mesh.count++;placed++;available--;
      }
    }
    for (const m of meshes.values()) if (m.count) {
      m.renderOrder = renderOrder;
      m.visible = true;
      if (m.userData?.flush) m.userData.flush();
      else m.instanceMatrix.needsUpdate = true;
    }
  };
}

export function upgradeRiver(footRoot, { FM, low, uTime, ocean = null, tidal = false }) {
  if (!RIVER_FX || !footRoot || !FM?.MAP_PATHS || !FM.LAKE || !FM.H) return null;
  let old = null, oldFall = null, oldMist = null;
  footRoot.traverse(o => {
    if (!old && o.name === 'foot_freshwater') old = o;
    if (!oldFall && (o.name === 'foot_waterfall' || o.name === 'waterfall_aaa')) oldFall = o;
    if (!oldMist && o.name === 'foot_waterfall_mist') oldMist = o;
  });
  // Fallback: unnamed waterfall plane sitting near the falls cliff
  if (!oldFall) footRoot.traverse(o => {
    if (oldFall || !o.isMesh || !o.geometry?.type) return;
    if (o.geometry.type === 'PlaneGeometry' && o.position && Math.hypot(o.position.x + 206, (o.position.z || 0) + 186) < 20) oldFall = o;
  });
  if (!old) return null;
  const installed=old.userData.replacedBy;
  if (installed?.isMesh && installed.parent===old.parent && installed.material.uniforms?.uTime===uTime) {
    old.visible=false;
    return installed;
  }
  const RIVERP = FM.MAP_PATHS().river; if (!RIVERP?.length) return null;
  const discMeshR = FM.LAKE.r + 3.5;
  const discardR = FM.LAKE.r + 3.0; // 61.0 m — inside 96-gon chord (61.47 m), zero double-alpha lip
  const g = riverGeometry({ H: FM.H, LAKE: FM.LAKE, RIVERP, low, tidal, discR: discMeshR });
  const m = riverMaterial({ uTime: uTime || old.material?.uniforms?.uTime || { value: 0 }, ocean, low, LAKE: FM.LAKE, discR: discardR });
  m.uniforms.uDiscR.value = discardR;
  m.uniforms.uMouth.value.set(g.userData.len, g.userData.mouth);
  const mesh = new THREE.Mesh(g, m); mesh.name = 'foot_freshwater_fx'; mesh.renderOrder = old.renderOrder || 3; mesh.frustumCulled = false;
  mesh.position.copy(old.position); mesh.quaternion.copy(old.quaternion); mesh.scale.copy(old.scale);
  old.parent.add(mesh); old.visible = false; old.userData.replacedBy = mesh;

  // Replace stiff falls plane with contoured curtain + plunge FX
  const parent = oldFall?.parent || old.parent;
  if (oldFall) { oldFall.visible = false; oldFall.userData.replacedBy = 'curtain'; }
  if (oldMist) { oldMist.visible = false; }
  const curtain = new THREE.Mesh(
    waterfallGeometry({ H: FM.waterfallHeight || FM.H, LAKE: FM.LAKE, low }),
    waterfallMaterial({ uTime: m.uniforms.uTime, low }),
  );
  curtain.name = 'foot_waterfall_fx'; curtain.renderOrder = 4; curtain.frustumCulled = false;
  parent.add(curtain);
  const plunge = plungeFX({ uTime: m.uniforms.uTime, LAKE: FM.LAKE, low });
  parent.add(plunge);
  mesh.userData.curtain = curtain; mesh.userData.plunge = plunge;
  if (typeof SeaLife.freshwaterFishMesh === 'function' && FM.waterAt
      && (typeof location === 'undefined' || !/[?&]freshfish=0(?:&|$)/.test(location.search))) {
    // Do not initialize the path or touch GPU resources while loading at sea.
    let tick = null;
    mesh.userData.updateFreshwaterFish = (focus, t) => {
      if (!tick && (Math.hypot(focus.x - SUMMIT.x, focus.z - SUMMIT.z) < 65
          || Math.hypot(focus.x - FM.LAKE.x, focus.z - FM.LAKE.z) < FM.LAKE.r + 65
          || RIVERP.some(([x, z]) => (focus.x - x) ** 2 + (focus.z - z) ** 2 < 65 ** 2))) {
        tick = freshwaterShoals({ FM, RIVERP, low, parent: mesh, makeMesh: SeaLife.freshwaterFishMesh });
      }
      tick?.(focus, t);
    };
  }
  return mesh;
}

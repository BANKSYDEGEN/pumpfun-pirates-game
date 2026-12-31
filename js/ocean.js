import { MARINE_SCALE, LARGE_MARINE_SCALE } from './marineV9.js';
import { HOLD_MASK_SAMPLES } from './dock/holdWater.js';
import {makeRoofUniforms,roofGLSL} from './weatherRoofs.js';
import * as THREE from 'three';
import { gfxFlags } from './phoneMode.js';

// The last straight reach of the island river, in metres from the offshore
// end of MAP_PATHS().river. The surface stays planar across the material
// boundary for more than a whole Low ocean cell on either side.
export const RIVER_END_X = 520;
const GRADE = .02868, JOIN = 110;
const smoothReach = (a,b,x) => {
  const r = Math.min(1,Math.max(0,(x-a)/(b-a)));
  return r*r*(3-2*r);
};
export function riverGrade(x, upstream) {
  const d = RIVER_END_X-x;
  if (d >= 149) return upstream;
  const y = .05 + (d*GRADE-1.05)*smoothReach(46,96,d);
  return y+(upstream-y)*smoothReach(126,149,d);
}
export function tidalWeight(x,z) {
  const d = RIVER_END_X-x;
  if (d < -10 || d >= 154) return 1;
  const side = z+60+.04*d;
  const coverage = (1-smoothReach(17,28,Math.abs(side)))*(1-smoothReach(126,154,d));
  return 1-coverage*smoothReach(-10,64,d);
}

export function tidalSurface(fx,fz,still,x,z,time) {
  return still + tidalWeight(fx,fz)*waveHeight(x,z,time);
}

// Shared by the ocean and fresh water. xy is the chart endpoint in world
// coordinates, zw is the rotated downstream axis. A zero axis disables it.
export const RIVER_FRAME = /* glsl */`
  uniform vec4 uRiverFrame;
  uniform bool uHarbor;
  vec2 riverCoords(vec2 p) {
    vec2 v=p-uRiverFrame.xy, dir=uRiverFrame.zw;
    float d=-dot(v,dir);
    return vec2(d,dot(v,vec2(-dir.y,dir.x))+.04*d);
  }
  bool hasReach() { return uHarbor && dot(uRiverFrame.zw,uRiverFrame.zw)>.5; }
  const float joinD=${JOIN.toFixed(1)};
`;

// Use exactly the same moving ripples, sky, glints and transmission at the
// cut, then ease back to each native shader. No extra draw, sampler or noise map.
export const RIVER_LIGHT = /* glsl */`
  vec4 reachLight(vec2 reach, vec3 V, vec3 skyLow, vec3 skyHigh, float range) {
    vec2 dir=uRiverFrame.zw, across=vec2(-dir.y,dir.x);
    vec2 q=vec2(-reach.x,reach.y);
    float t=uTime, fine=1.-smoothstep(15.,65.,range);
    float lane=sin(q.y*.83+q.x*.31-t*.53)+.52*sin(q.x*.84-q.y*.27-t*.76);
    q+=vec2(lane*.45,.29*sin(q.x*.45-t*.55)+.12*sin(q.y*1.92+t*.31));
    vec2 g = rip(q,vec2(.92,.392),1.55,.031,1.33)
           + rip(q,vec2(.585,.811),2.65,.019,1.84)
           + rip(q,vec2(.956,-.293),4.,.011,2.39);
    g += fine*(rip(q,vec2(.99,.141),7.3,.0048,3.11)
             + rip(q,vec2(.71,-.704),10.8,.0023,4.74));
    g+=.015*vec2(sin(2.13*q.y+lane+t*.41),cos(q.x*1.48-lane-t*.68));
    vec2 grad=(g.x*dir+g.y*across)*(.88+.45*uStorm)*(1.-smoothstep(42.,165.,range));
    vec3 n=normalize(vec3(-grad.x,1.,-grad.y));
    float bank=smoothstep(3.3,10.8,abs(reach.y)+lane*.38);
    float grazing=pow(1.-clamp(dot(n,V),0.,1.),4.);
    vec3 sky=mix(skyLow,skyHigh,smoothstep(.02,.76,reflect(-V,n).y));
    float sun=clamp(uSun.y,0.,1.);
    float light=.30+.70*smoothstep(-.08,.36,sun);
    vec3 body=mix(vec3(.034,.221,.266),vec3(.102,.355,.334),bank);
    body*=(.75+.33*max(dot(n,uSun),0.)+.024*lane)*light*(1.-.43*uStorm);
    vec3 c=mix(body,sky,.045+.56*grazing);
    float spec=max(dot(n,normalize(uSun+V+vec3(0.,.0001,0.))),0.);
    c+=vec3(1.,.9,.74)*(.28*pow(spec,103.)+.68*fine*pow(spec,490.))*(1.-uStorm)*light;
    c+=uFlash*vec3(.22,.30,.38)*(.3+grazing);
    float a=mix(.80,.52,bank)-.26*smoothstep(.22,.83,V.y)*(1.-uStorm);
    return vec4(min(c,vec3(.78)),mix(a,.96,max(grazing,smoothstep(54.,205.,range))));
  }
`;

// Shared wave field: identical math on CPU (ship buoyancy) and GPU (ocean mesh).
// [dirX, dirZ, amplitude, wavelength]
export const WAVES = [
  [1.0, 0.35, 1.05, 46],
  [0.55, 1.0, 0.62, 27],
  [-0.45, 0.9, 0.34, 15],
  [0.95, -0.4, 0.2, 9],
];
const W = WAVES.map(([x, z, a, l]) => {
  const n = Math.hypot(x, z), k = (2 * Math.PI) / l;
  return { dx: x / n, dz: z / n, a, k, w: Math.sqrt(9.8 * k) };
});

// Same phases/wavelengths in every sea state. Fair water has a gentle swell,
// the existing squall setting mostly adds short chop, and tempest lifts the
// 46/27 m bands more than the fine bands (especially important on Low grids).
const FAIR_AMP = [0.82, 0.73, 0.58, 0.67];
const SQUALL_AMP = [1.04, 1.16, 1.37, 1.12];
const TEMPEST_AMP = [1.60, 1.50, 1.41, 1.16];
const SQUALL = .42;
const surfaceWaves = { value: W.map(v => new THREE.Vector4(v.dx, v.dz, v.a, v.k)) };
let waveWeather = null;
export function stepSeaWeather(dt, storm) {
  // null = networked/legacy sea, including all ranked shared Harbor/Arena play.
  // Multiplayer clients currently have local wave clocks and receive LOCAL
  // weather as well as syncable sky; keep their buoyancy and hit surface exact.
  if (storm == null) {
    if (waveWeather == null) return;
    waveWeather = null;
    for (let i = 0; i < W.length; i++) surfaceWaves.value[i].z = W[i].a = WAVES[i][2];
    return;
  }
  const target = Math.max(0, Math.min(1, Number(storm) || 0));
  const previous = waveWeather;
  waveWeather ??= 0;
  waveWeather += (target - waveWeather) * (1 - Math.exp(-Math.max(0, Math.min(.1, dt)) * .75));
  if (Math.abs(target - waveWeather) < 1e-5) waveWeather = target;
  if (waveWeather === previous) return;
  const lower = waveWeather < SQUALL, a = lower ? FAIR_AMP : SQUALL_AMP, b = lower ? SQUALL_AMP : TEMPEST_AMP;
  let k = lower ? waveWeather / SQUALL : (waveWeather - SQUALL) / (1 - SQUALL);
  k *= k * (3 - 2 * k);
  for (let i = 0; i < W.length; i++) surfaceWaves.value[i].z = W[i].a = WAVES[i][2] * (a[i] + (b[i] - a[i]) * k);
}

export function waveHeight(x, z, t) {
  let h = 0;
  for (const v of W) h += v.a * Math.sin(v.k * (v.dx * x + v.dz * z) - v.w * t);
  return h;
}

// Conservative error on the uniformly spaced ocean triangles around wildlife.
// Linear interpolation can lose at most .25 * cell^2 * maxCurvature;
// add the maximum horizontal wave slope for the animal's footprint separately.
export function seaWildlifeEnvelope(tier, out) {
  const cell = tier === 'low' ? (gfxFlags.compact ? 700 / 104 : 5) : tier === 'ultra' ? 1200 / 300 : 900 / 200;
  let slope = 0, curvature = 0, amplitude = 0;
  for (const v of W) {
    amplitude += Math.abs(v.a);
    slope += v.a * v.k;
    curvature += v.a * v.k * v.k;
  }
  out.cell = tier === 'low' ? 700 / (gfxFlags.compact ? 104 : 120) : tier === 'ultra' ? 1200 / 240 : 900 / 168;
  out.slope = slope;
  out.maxDrop = 2 * amplitude;
  out.grid = .25 * cell * cell * curvature;
}

export const FOG_COLOR = new THREE.Color(0x24414d);
export const STORM_FOG = new THREE.Color(0x121f27); // Shared by the ocean and inland water. The surfaces supply their own wind/current
// direction and normals; this function is light response only, not wave motion.
export const ULTRA_WATER_GLINT = /* glsl */`
      // Compact directional microfacet lobe. Gating and limiting its energy
      // takes the place of the four independent stylized white highlight bands.
      float ultraSunGlint(vec3 n, vec3 V, vec3 L, vec2 wind, float storm, float range, float gust) {
        float nv = max(dot(n,V), 0.0), nl = max(dot(n,L), 0.0);
        if (nl <= 0.0 || nv <= 0.0 || L.y <= -0.08) return 0.0;
        vec3 H = normalize(L+V);
        vec3 W = vec3(wind.x,0.0,wind.y);
        vec3 T = normalize(W - n * dot(W,n));
        vec3 B = cross(n,T);
        float rough = mix(0.071,0.27,clamp(storm*0.78+range*0.36+gust*0.22,0.0,1.0));
        float crossWind = rough * 0.62;
        vec2 slopes = vec2(dot(H,T)/rough,dot(H,B)/crossWind);
        float nh = max(dot(n,H),0.0);
        float hDen = max(dot(slopes,slopes)+nh*nh,0.035);
        float D = 1.0/(3.14159*rough*crossWind*hDen*hDen);
        // Schlick Fresnel for water; the visibility term damps grazing spikes.
        float f = 1.0-clamp(dot(V,H),0.0,1.0), f2 = f*f;
        float fresnelH = 0.0204+0.9796*f2*f2*f;
        float k = rough*0.62+0.038;
        float vis = nl / max(4.0*(nv*(1.0-k)+k)*(nl*(1.0-k)+k),0.06);
        float e = D*fresnelH*vis;
        return e/(1.0+e*1.10) * smoothstep(-0.065,0.03,L.y) * (1.0-storm*0.74);
      }
`;


// High/Ultra pixel-footprint filtering. Estimate sampled span once per fragment.
// Keep large waves intact; frequencies too fine for this pixel lose only
// their own contrast. This is independent of render resolution/graphics scale.
export const WATER_FOOTPRINT_FILTER = /* glsl */`
      float waterBand(float footprint, float radiansPerMetre) {
        return 1.0 - smoothstep(0.82, 2.8, footprint * radiansPerMetre);
      }
      float waterNoiseWeight(float footprint, float cellsPerMetre) {
        return 1.0 - smoothstep(0.32, 1.0, footprint * cellsPerMetre);
      }
      float waterFootprintAt(vec2 dx, vec2 dy) {
        return max(length(dx), length(dy));
      }
`;

// [aaa water] late-wave mood target (waves 6 -> 12+)
export const MAX_HULLS = 12;
const MAX_CLEARWATER_FISH = 6;
const MAX_REEF_FISH = 8;

// [aaa water] Stylized storm sea, polished: see-through turquoise near the camera / hulls / thin crests fading to
// deep navy far out (fresnel + distance), subtle toon banding, small ripples layered on the big swell (normal-map style),
// sun glints that follow uSun, soft crest foam that builds on wave tops and dissolves slowly after the crest passes,
// foam collars + bow waves around hulls, lingering foam where cannonballs land, and a 0..1 storm mood (uStorm).
// The ship wakes are separate trail ribbons (wake.js). Same wave field as the CPU buoyancy above.
// [far-water] t2443u/t2444u: distant normals + foam scroll with the Gerstner wind (no opposing far scroll); deep-sea
// horizon tint, stronger Fresnel, horizon sun-glint band; still one v348 surface / one draw call.
// [v348] BANKSY t1828u "increase the distance see the sea rn it just cuts off": ONE continuous grid (1 draw call, 0 seams, 0 overlap).
// The inner size x size m keeps its exact seg x seg spacing (waves, crest foam, splashes, uHullPad unchanged); `extra` more rows a side
// are pushed out with a separable cubic warp (slope 1 at the seam = no crease) so the sea reaches SEA_REACH m in every direction.
export const SEA_REACH = 5600;
export function seaGeometry(size, seg, extra, reach = SEA_REACH) {
  const step = size / seg, hi = size / 2, band = extra * step, n = seg + 2 * extra, tot = size + 2 * band;
  const geo = new THREE.PlaneGeometry(tot, tot, n, n); geo.rotateX(-Math.PI / 2);
  const warp = (u) => { const a = Math.abs(u); if (a <= hi + 1e-6) return u; const q = (a - hi) / band; return Math.sign(u) * (a + (reach - hi - band) * q * q * q); };
  const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, warp(P.getX(i)), 0, warp(P.getZ(i)));
  P.needsUpdate = true; geo.computeBoundingSphere(); geo.userData = { step, inner: hi, reach }; return geo;
}
// Same subdued sky opening for the atmosphere and its reflected silver.
const TEMPEST_LIGHT = /* glsl */`
      vec3 tempestAir(vec3 fog) {
        return mix(vec3(dot(fog,vec3(.2126,.7152,.0722)))*vec3(.89,.99,1.09),vec3(.088,.104,.119),.55);
      }
      vec3 tempestHorizon(vec3 nativeHorizon,vec3 fog,float strength) {
        return mix(nativeHorizon,tempestAir(fog)*1.42,strength*.92);
      }
`;
export function createOcean(quality, stormLook = false) {
  const low = quality === 'low', ultra = quality === 'ultra'; // [ultra] bigger, denser sea + sharper sun glints
  const harborClarity = !low && (typeof location === 'undefined' || !/[?&]harborclarity=0(?:&|$)/.test(location.search));
  const size = low ? 700 : ultra ? 1200 : 900;
  const seg = low ? (gfxFlags.compact ? 104 : 120) : ultra ? 240 : 168;
  const NS = low ? 6 : 10; // lingering splash foam spots
  const skirtRows = low ? (gfxFlags.compact ? 18 : 22) : ultra ? 32 : 28, gridStep = size / seg, gridBand = gridStep * skirtRows;
  const geo = seaGeometry(size, seg, skirtRows); // [v348] t1828u/t1833u: denser skirt so mid-range (past inner ~450 m) stays smooth out past the SAIL arena (~1250 m)
  // Reuse a 64 KiB noise tile for wind, wakes, reflections and foam.
  // A filtered sample replaces four trigonometric hashes per noise octave.
  const samples = new Uint8Array(256*256);
  let seed = 749;
  for (let i=0;i<samples.length;i++) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    samples[i] = seed >>> 24;
  }
  const noiseMap = new THREE.DataTexture(samples,256,256,THREE.RedFormat);
  noiseMap.wrapS = noiseMap.wrapT = THREE.RepeatWrapping;
  noiseMap.magFilter = noiseMap.minFilter = THREE.LinearFilter;
  noiseMap.needsUpdate = true;
  const uniforms = {
    uHold:{value:new THREE.Vector4()},uHoldSide:{value:new THREE.Vector4()},uHoldAxis:{value:new THREE.Vector2()},
    uCargoLocal:{value:new THREE.Matrix4()},uCargoRange:{value:new THREE.Vector3()},
    uCargoProfile:{value:Array.from({length:HOLD_MASK_SAMPLES},()=>new THREE.Vector4())},
    uCargoHatch:{value:new THREE.Vector4()},uCargoHatch2:{value:new THREE.Vector4()},
    uNoise: { value: noiseMap },
    uSkirt: { value: new THREE.Vector4(gridStep, size / 2, gridBand, 3 * (SEA_REACH - size / 2 - gridBand) / gridBand) },
    ...(ultra ? {
      uFishCount: { value: 0 },
      uFish: { value: Array.from({ length: MAX_CLEARWATER_FISH }, () => new THREE.Vector4()) },
    } : {}),
    ...(harborClarity ? {
      uReefCount: { value: 0 },
      uReefCenter: { value: new THREE.Vector4() },
      uReefDepthSpan: { value: 0 },
      uReefFish: { value: Array.from({ length: MAX_REEF_FISH }, () => new THREE.Vector4()) },
      uReefBearing: { value: Array.from({ length: MAX_REEF_FISH }, () => new THREE.Vector4()) },
    } : {}),
    uDolphin: { value: new THREE.Vector4() }, // actual rendered dolphin XYZ + uniform body scale (0 means inactive)
    uDolphinDir: { value: new THREE.Vector2(0,1) },
    uRiverFrame: { value: new THREE.Vector4(0,0,0,0) },
    uCoast: { value: null }, uCoastUV: { value: new THREE.Matrix3() }, uHarbor: { value: false },
    uTime: { value: 0 },
    uWaves: surfaceWaves,
    uSun: { value: new THREE.Vector3(-0.45, 0.42, 0.78).normalize() },
    ...(!low && stormLook ? { uTempestLight: { value: new THREE.Vector4(-.52,.35,.79,1.) } } : {}),
    uSunColor: { value: new THREE.Color(1.0, 0.92, 0.78) }, // [v343] live sun/moon tint for specular path
    uSkyZenith: { value: new THREE.Color(0.18, 0.42, 0.78) },
    uSkyHorizon: { value: new THREE.Color(0.72, 0.86, 0.94) },
    uFogColor: { value: FOG_COLOR.clone() },
    uFogDensity: { value: 0.0042 },
    uFlight: { value: 0 },
    uFlash: { value: 0 },
    uStorm: { value: 0 },
    uHulls: { value: Array.from({ length: MAX_HULLS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uHullCount: { value: 0 },
    uCanoeHull: { value: -1 }, // local canoe slot; does not affect its existing vertex hull cap
    uHullV: { value: new Array(MAX_HULLS).fill(0) },
    uMooredFoam: { value: 0 }, // bit per capped hull, fragment collar only
    // [v84] hull water cap: per hull (lid plane height at the hull centre, slope along the keel, slope across, half-beam; 0 = off)
    uHullY: { value: Array.from({ length: MAX_HULLS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uHullPad: { value: (size / seg) * 1.45 },
    uSplash: { value: Array.from({ length: NS }, () => new THREE.Vector4(0, 0, -1e4, 1)) },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms,
    defines: low ? { LOW_Q: 1 } : {
      ...(ultra ? { ULTRA_Q: 1 } : {}),
      ...(harborClarity ? { HARBOR_CLARITY: 1 } : {}),
      ...(!low && stormLook ? { TEMPEST_FILM: 1 } : {}),
    },
    vertexShader: /* glsl */`
      ${RIVER_FRAME}
      uniform float uTime; uniform vec4 uWaves[4]; uniform vec4 uSkirt;
      uniform vec4 uHulls[${MAX_HULLS}]; uniform int uHullCount; uniform vec4 uHullY[${MAX_HULLS}]; uniform float uHullPad;
      varying vec3 vWorld; varying vec3 vNormal; varying float vH; varying float vFogDepth;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = 0.0; vec2 g = vec2(0.0);
        // [v348] t1833u: damp each swell only once the skirt is too coarse for its wavelength. Playable SAIL arena is ~1250 m
        // from the camera (ocean mesh follows the player): the old farA(700,2200) flattened water under ships across the map
        // while floatShip still used full waveHeight (boats dipped under / floated above the rendered sea).
        float rFar = length(position.xz);
        float farBig = 1.0 - smoothstep(1350.0, 2600.0, rFar); // 46 m + 27 m swells: full amp across the SAIL arena (~1250 m)
        float farTiny = 1.0 - smoothstep(1250.0, 2200.0, rFar); // 15 m + 9 m ripples: full amp to the arena edge, then fade (keeps |GPU-CPU| < 0.15 m in-play)
        // Only beyond the playable wave radius: the skirt cells are too wide
        // to sample full displacement. UV keeps the original, unwarped grid.
        // Take the same cubic warp derivative as seaGeometry without adding an attribute.
        vec2 meshSpacing = vec2(uSkirt.x);
        float skirtFade = smoothstep(1250.0, 1760.0, rFar);
        if (skirtFade > 0.0) {
          vec2 ring = clamp((abs(uv-.5)*(2.0*(uSkirt.y+uSkirt.z))-uSkirt.y)/uSkirt.z,0.0,1.0);
          meshSpacing *= 1.0 + uSkirt.w * ring * ring;
        }
        for (int i = 0; i < 4; i++) {
          vec2 d = uWaves[i].xy; float a = uWaves[i].z * (i < 2 ? farBig : farTiny); float k = uWaves[i].w;
          if (skirtFade > 0.0) a *= 1.0 - skirtFade * smoothstep(1.35, 3.14, k * dot(abs(d),meshSpacing));
          float ph = k * dot(d, wp.xz) - sqrt(9.8 * k) * uTime;
          h += a * sin(ph); g += a * k * cos(ph) * d;
        }
        // Lift the existing ocean grid onto the channel profile. Leave the
        // hull cap below this block so deck masks keep working in the inlet.
        if (hasReach()) {
          vec2 q=riverCoords(wp.xz);
          float d=q.x;
          if (d> -10. && d<154. && abs(q.y)<28.) {
            float coverage=(1.-smoothstep(17.,28.,abs(q.y)))*(1.-smoothstep(126.,154.,d));
            float tide=1.-coverage*smoothstep(-10.,64.,d);
            float grade=mix(.05,${GRADE}*d-1.,smoothstep(46.,96.,d));
            h=h*tide+grade*coverage*smoothstep(-10.,46.,d);
            g=g*tide-uRiverFrame.zw*(${GRADE}*coverage*smoothstep(46.,96.,d));
          }
        }
        // [v84] water never rises into a hull: under (and one grid cell around) every afloat ship the surface is capped
        // just under that ship's gunwale plane (its water-mask lid, pitch + roll included). The cap is a plane, so the
        // flat-interpolated triangles between capped vertices stay under the deck too, on every grid density (Low / High / Ultra).
        // Only bites when a crest actually reaches the deck; normal seas around the ship are untouched.
        for (int i = 0; i < ${MAX_HULLS}; i++) {
          if (i >= uHullCount) break;
          vec4 hy = uHullY[i]; if (hy.w <= 0.0) continue;
          vec4 s = uHulls[i]; vec2 dp = wp.xz - s.xy;
          float rMax = s.w * 0.8 + hy.w + uHullPad * 1.6;
          if (dot(dp, dp) > rMax * rMax) continue;
          float c = cos(s.z), sn = sin(s.z);
          float lx = dp.x * c - dp.y * sn, lz = dp.x * sn + dp.y * c;
          float hb = hy.w + uHullPad, hl = s.w * 0.5 + uHullPad;
          float qx = abs(lx) / hb, qz = abs(lz) / hl;
          if (qx > 1.6 || qz > 1.6) continue;
          float e = sqrt(sqrt(qx * qx * qx * qx + qz * qz * qz * qz)); // rounded-rectangle footprint
          float w = 1.0 - smoothstep(0.0, 3.0, (e - 1.0) * hb);
          float cap = hy.x + lz * hy.y + lx * hy.z - 0.3;
          h = mix(h, min(h, cap), w);
        }
        wp.y = h; vH = h;
        vNormal = normalize(vec3(-g.x, 1.0, -g.y));
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp; vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uCoast; uniform mat3 uCoastUV;
      ${RIVER_FRAME}
      #ifdef ULTRA_Q
      uniform int uFishCount;
      uniform vec4 uFish[${MAX_CLEARWATER_FISH}]; // world XYZ, heading
      #endif
      #ifdef HARBOR_CLARITY
      uniform int uReefCount;
      uniform vec4 uReefCenter; // live centroid XYZ and horizontal envelope
      uniform float uReefDepthSpan;
      uniform vec4 uReefFish[${MAX_REEF_FISH}];
      uniform vec4 uReefBearing[${MAX_REEF_FISH}]; // forward XZ, inverse size, tail sway
      #endif
      uniform float uTime; uniform vec3 uSun; uniform vec3 uSunColor; uniform vec3 uSkyZenith; uniform vec3 uSkyHorizon; uniform vec3 uFogColor; uniform float uFogDensity; uniform float uFlight; uniform float uFlash; uniform float uStorm;
      uniform vec4 uWaves[4];
      uniform vec4 uHulls[${MAX_HULLS}]; uniform int uHullCount; uniform float uHullV[${MAX_HULLS}]; uniform int uMooredFoam;
      uniform int uCanoeHull;
      uniform vec4 uSplash[${NS}];
      varying vec3 vWorld; varying vec3 vNormal; varying float vH; varying float vFogDepth;
      uniform vec4 uDolphin;
      uniform vec2 uDolphinDir;
      uniform sampler2D uNoise;
      float noise(vec2 p){
        vec2 f = fract(p);
        return texture2D(uNoise,(floor(p)+f*f*(3.0-2.0*f)+0.5)/256.0).r;
      }
      float fbm2(vec2 p){ return noise(p) * 0.62 + noise(p * 2.13 + 7.1) * 0.38; }
      // one small directional ripple: slope (gradient) of a*sin(k*d.p - s*t)
      vec2 rip(vec2 p, vec2 d, float k, float a, float s){ return a * k * cos(k * dot(d, p) - s * uTime) * d; }
      #ifndef LOW_Q
      ${ULTRA_WATER_GLINT}
      #endif
      #ifndef LOW_Q
      ${WATER_FOOTPRINT_FILTER}
      #endif
      ${!low && stormLook ? 'uniform vec4 uTempestLight;\n' + TEMPEST_LIGHT : ''}
      ${RIVER_LIGHT}
      uniform vec4 uHold,uHoldSide; uniform vec2 uHoldAxis;
      uniform mat4 uCargoLocal;
      uniform vec3 uCargoRange;
      uniform vec4 uCargoHatch,uCargoHatch2,uCargoProfile[${HOLD_MASK_SAMPLES}];
      void main() {
        vec2 p = vWorld.xz; float dist = vFogDepth; float st = uStorm;
        if(uCargoRange.y>0.0){
          vec3 q=(uCargoLocal*vec4(vWorld,1.0)).xyz;
          if(q.z>=uCargoRange.x && q.z<=uCargoRange.z){
            float f=min(${HOLD_MASK_SAMPLES-1}.0-.0001,(q.z-uCargoRange.x)/uCargoRange.y);
            vec3 wall=vec3(0.0);
            // Constant-bound fragment loop keeps uniform indexing portable.
            for(int i=0;i<${HOLD_MASK_SAMPLES-1};i++){
              if(f>=float(i)&&f<float(i+1))wall=mix(uCargoProfile[i].xyz,uCargoProfile[i+1].xyz,f-float(i));
            }
            bool hatch=(abs(q.x-uCargoHatch.x)<uCargoHatch.y&&q.z>uCargoHatch.z&&q.z<uCargoHatch.w)
              ||(abs(q.x-uCargoHatch2.x)<uCargoHatch2.y&&q.z>uCargoHatch2.z&&q.z<uCargoHatch2.w);
            if(abs(q.x)<wall.x && q.y>wall.y && q.y<wall.z+(hatch?.11:.0))discard;
          }
        }
        if(uHold.z>0.0){
          vec2 delta=p-uHold.xy;
          vec2 crossAxis=vec2(-uHoldAxis.y,uHoldAxis.x);
          if(abs(dot(delta,uHoldAxis))<uHold.z && abs(dot(delta,crossAxis))<uHold.w) discard;
          vec2 side=p-uHoldSide.xy;
          if(uHoldSide.z>0.0 && abs(dot(side,uHoldAxis))<uHoldSide.z && abs(dot(side,crossAxis))<uHoldSide.w) discard;
        }
        vec3 V = normalize(cameraPosition - vWorld);
        vec2 reach=hasReach()?riverCoords(p):vec2(-1000.);
        // No ocean underneath the transparent inland channel, even at storm crests.
        if (reach.x>=joinD && reach.x<195. && abs(reach.y)<15.) discard;
        // --- ripple / macro normals: SAME direction family as the Gerstner swells (uWaves), gerstner phase speed.
        // [far-water] t2443u/t2444u: no opposing scroll at range. Near chop matches pre-change fade (45→230 m);
        // At range the long swells are shaded from their world-space phases, not interpolated skirt vertices.
        vec2 wind = normalize(uWaves[0].xy + 1e-5);
        vec2 wind2 = normalize(uWaves[1].xy + 1e-5);
        vec2 wind3 = normalize(uWaves[2].xy + 1e-5);
        vec2 wind4 = normalize(uWaves[3].xy + 1e-5);
        vec2 wL = normalize(vec2(wind.x * 0.94 - wind.y * 0.34, wind.x * 0.34 + wind.y * 0.94));
        vec2 wR = normalize(vec2(wind.x * 0.94 + wind.y * 0.34, -wind.x * 0.34 + wind.y * 0.94));
        float rfNear = 1.0 - smoothstep(45.0, 230.0, dist); // unchanged from pre-far-water
        float farAmt = smoothstep(400.0, 1600.0, dist); // 0 near / 1 far — gates color tweaks
        // Keep macro waves and useful close ripples. Reduce the energy of
        // the fine slope bands at player/camera distance, not at a different
        // rate every time adaptive resolution changes.
        float washMip = smoothstep(3.5,18.0,dist);
        float midSlope = mix(1.0,.64,washMip);
        float fineSlope = mix(1.0,.34,washMip);
        // Reuse the exact two foam noise reads to gently bend storm micro-
        // ripples. A small irregular phase breaks the uniform diagonal comb
        // without touching the macro swell, mean direction, or foam pattern.
        vec2 foamUV = p * .8 - wind * uTime * .12;
        vec2 foamSeed = vec2(noise(foamUV),noise(foamUV * 2.13 + 7.1));
        float breakUp = smoothstep(.29,.77,st) * (1.0-smoothstep(68.0,190.0,dist));
        // The cross-sea ripple trains lose coherence in the sheltered reach.
        // Reuse the moving foam phases so the lee shore has no fixed bright band.
        float riverShelter=smoothstep(0.,52.,reach.x)*(1.-smoothstep(12.,23.,abs(reach.y)));
        vec2 chop = p + (foamSeed - .5) * (.92 * breakUp + .68*riverShelter);
        #ifndef LOW_Q
        float waterFootprint = waterFootprintAt(dFdx(p), dFdy(p));
        #endif
        vec2 gN = vec2(0.0);
        if (rfNear > 0.001 || (uHarbor && dist < 260.0)) {
        #ifndef LOW_Q
        // Slow world-space interference bends the short ripples into wind lanes.
        // Do not crank the random .8/m storm noise to hide a parallel comb:
        // these long phases move coherently, and vanish with the undersampled bands.
        vec2 bend = vec2(sin(dot(p,wind2)*.042-uTime*.25),
                         sin(dot(p,wind3)*.057-uTime*.32));
        vec2 bendAcross = vec2(-bend.y,bend.x);
${low || ultra ? `        vec2 roll = chop + bend*.39;
        vec2 scatter = mix(p,chop,.58) + bendAcross*.29;` : `        // Coherent packets, using the same existing filtered foam noise.
        vec2 eddy=(foamSeed-.5)*waterNoiseWeight(waterFootprint,1.7);
        vec2 roll = chop + bend*.39 + eddy*.32;
        vec2 scatter = mix(p,chop,.58) + bendAcross*.29 + eddy.yx*.26;`}
        gN = rip(roll, wind, 2.6, 0.036, sqrt(9.8 * 2.6)) * waterBand(waterFootprint, 2.6)
           + rip(roll, wind2, 3.7, 0.025, sqrt(9.8 * 3.7)) * waterBand(waterFootprint, 3.7)
           + (rip(roll, wind3, 5.3, 0.015, sqrt(9.8 * 5.3)) * waterBand(waterFootprint, 5.3)
            + rip(scatter, wind4, 7.9, 0.0090, sqrt(9.8 * 7.9)) * waterBand(waterFootprint, 7.9)) * midSlope
           + (rip(scatter, wL, 11.0, 0.0050, sqrt(9.8 * 11.0)) * waterBand(waterFootprint, 11.0)
            + rip(scatter, wR, 9.3, 0.0057, sqrt(9.8 * 9.3)) * waterBand(waterFootprint, 9.3)
            + rip(roll, wind, 14.0, 0.0031, sqrt(9.8 * 14.0)) * waterBand(waterFootprint, 14.0)) * fineSlope;
        #else
        gN = (rip(chop, wind, 2.6, 0.035, sqrt(9.8 * 2.6))
                 + rip(chop, wind2, 3.7, 0.025, sqrt(9.8 * 3.7))) * midSlope
                + (rip(chop, wind3, 5.3, 0.016, sqrt(9.8 * 5.3))
                 + rip(chop, wind4, 7.9, 0.010, sqrt(9.8 * 7.9))) * fineSlope;
        #endif
        }
        gN *= 1.0 - .10 * breakUp;
        // Reuse the two physical phases in the far normal and the foam.
        // Never multiply world coordinates by a camera-dependent wavenumber.
        float ph0 = uWaves[0].w * dot(uWaves[0].xy,p) - sqrt(9.8*uWaves[0].w)*uTime;
        float ph1 = uWaves[1].w * dot(uWaves[1].xy,p) - sqrt(9.8*uWaves[1].w)*uTime;
        // Above the playable camera the last two swells otherwise resolve
        // into a regular lattice. Bend their fronts in world space, with
        // slow moving groups and a smaller crosswind train. The CPU sea,
        // deck views and the wavelengths under the ship stay unchanged.
        float aerial = uFlight * smoothstep(65.,310.,cameraPosition.y);
        float packet = .5, crossSea = .5, windChop = .5;
        if (aerial > 0.) {
          vec2 front = p - wind * (uTime * 2.3);
          vec2 drift=vec2(dot(front,wind),dot(front,vec2(-wind.y,wind.x)));
          packet = fbm2(front*.0061);
          crossSea = fbm2(drift*vec2(.027,.014));
          float gust = noise(front*.058);
          #ifdef LOW_Q
          float resolveChop = 1.-smoothstep(900.,3200.,dist);
          #else
          float resolveChop = 1.-smoothstep(2.,11.,waterFootprint);
          #endif
          windChop = mix(.5,fbm2(drift*vec2(.157,.052)+vec2(1.8*gust,packet)),resolveChop);
          ph0 += aerial * (10.0*(packet-.5) + 5.8*(crossSea-.5) + 2.2*(gust-.5));
          ph1 += aerial * (8.0*(crossSea-.5) - 7.0*(packet-.5) + 2.7*(gust-.5));
        }
        float h0 = uWaves[0].z * sin(ph0), h1 = uWaves[1].z * sin(ph1);
        float farFlow = smoothstep(135.0, 360.0, dist);
        float band0 = 1.0, band1 = 1.0;
        vec3 baseN = vNormal;
        if (farFlow > .001) {
          #ifdef LOW_Q
          // Avoid screen derivatives on Low; this replaces its two previous far ripple samples.
          band0 = 1.0 - smoothstep(950.0, 3150.0, dist);
          band1 = 1.0 - smoothstep(620.0, 2050.0, dist);
          #else
          band0 = waterBand(waterFootprint,uWaves[0].w);
          band1 = waterBand(waterFootprint,uWaves[1].w);
          #endif
          band0 *= mix(1.,.065+.24*packet,aerial);
          band1 *= mix(1.,.03+.24*crossSea,aerial);
          vec2 swellSlope = uWaves[0].xy * (cos(ph0)*uWaves[0].w*uWaves[0].z*band0)
                          + uWaves[1].xy * (cos(ph1)*uWaves[1].w*uWaves[1].z*band1);
          baseN = mix(vNormal,normalize(vec3(-swellSlope.x,1.0,-swellSlope.y)),farFlow);
        }
        float visualH = mix(vH,h0*band0+h1*band1,farFlow);
        if(aerial>0.){
          vec2 chopSlope=(vec2(windChop,crossSea)-.5)*vec2(.20,.10);
          baseN.xz+=aerial*(wind*chopSlope.x+vec2(-wind.y,wind.x)*chopSlope.y);
        }
        // The river grade is altitude, not a breaking wave.
        if (reach.x>0. && reach.x<154. && abs(reach.y)<28.) {
          visualH*=1.-smoothstep(0.,66.,reach.x)*(1.-smoothstep(15.,28.,abs(reach.y)));
        }
        #ifdef ULTRA_Q
        float subpixel = smoothstep(.065,.48,waterFootprint);
        gN *= .9;
        if (waterFootprint < .11 && dist < 46.0) {
          vec2 drift = p + gN * .21;
          gN += (rip(drift,wR,23.2,0.0016,15.08) + rip(drift,wL,31.5,0.0010,17.57))
                * (1.0-smoothstep(.030,.11,waterFootprint))*(1.0-smoothstep(9.0,46.0,dist));
        }
        #endif
        float rf = rfNear;
        vec3 n = normalize(baseN + vec3(-gN.x, 0.0, -gN.y) * (0.6 + 0.6 * st) * rfNear * rfNear);
        float facing = clamp(dot(n,V),0.0,1.0);
        float fres = pow(1.0 - facing, mix(4.0, 3.6, farAmt)); // near identical; slightly broader only far
        #ifndef LOW_Q
        float edge = 1.0 - facing;
        float edge2 = edge * edge;
        fres = 0.0204 + 0.9796 * edge2 * edge2 * edge;
        #endif
        float nearC = 1.0 - smoothstep(18.0, mix(170.0, 220.0, farAmt), dist); // near turquoise band unchanged
        float hh = clamp(visualH * 0.32 + 0.45, 0.0, 1.0);

        // --- hulls: foam collar, bow wave, and a clear turquoise halo
        ${low || ultra ? `float hullFoam = 0.0, halo = 0.0;` : `float hullFoam = 0.0, halo = 0.0, hullShade=0.;`}
        for (int i = 0; i < ${MAX_HULLS}; i++) {
          if (i >= uHullCount) break;
          vec4 s = uHulls[i]; vec2 dp = p - s.xy;
          float hullR = max(s.w * 1.6 + 2.5, 6.0);
          if (dot(dp, dp) > hullR * hullR) continue;
          float c = cos(s.z), sn = sin(s.z);
          float lx = dp.x * c - dp.y * sn, lz = dp.x * sn + dp.y * c; // lz forward along the keel
          // The generic collar is intentionally unchanged for ships. An open
          // paddle canoe instead leaves two short, broken strokes downstream.
          if (i == uCanoeHull) {
            float speed=abs(uHullV[i]);
            float stern = -lz*sign(uHullV[i]);
            float tail = stern-1.65;
            float reach = 2.0 + min(speed*.48,3.3);
            if (speed > .35 && tail > 0.0 && tail < reach && abs(lx) < 1.7) {
              float spread=.37+tail*.20;
              float width=.082+.017*tail;
              float arms=1.0-smoothstep(width*.25,width+.105,abs(abs(lx)-spread));
              float grain=noise(vec2(lz*1.25 - sign(uHullV[i])*uTime*1.3,lx*2.2)+s.xy*.057);
              float gaps=smoothstep(.30,.58,grain);
              float life=smoothstep(0.0,.61,tail)*(1.0-smoothstep(reach*.35,reach,tail));
              float drive=smoothstep(.35,3.7,speed);
              hullFoam=max(hullFoam,arms*gaps*life*drive*.59);
            }
            continue;
          }
          float L = s.w * 0.52, B = s.w * 0.17 + 0.6;
          float e = length(vec2(lx / B, lz / L));
          if (e > 3.0) continue;
          float spd = clamp(uHullV[i] / 13.0, 0.0, 1.0);
          float wob = noise(p * 1.4 + uTime * 1.5) * 0.28;
          bool moored = (uMooredFoam & (1 << i)) != 0;
          float collar = moored ? 0.0 : (1.0-smoothstep(1.15,1.4+wob+spd*0.25,e)) * smoothstep(0.85, 1.0, e);
          float bow = smoothstep(0.0, 0.5, lz / L - 0.45) * (1.0 - smoothstep(0.0, 0.35 + spd * 0.25, abs(abs(lx) - (1.2 - lz / L) * B * 0.9))) * step(e, 2.0 + spd * 0.6);
${low || ultra ? `          hullFoam = max(hullFoam, max(collar * (0.45 + 0.55 * spd), bow * smoothstep(0.05, 0.8, spd)));
          halo = max(halo, 1.0-smoothstep(1.05,2.6,e));` : `          // Break the oval into moving shoulders, preserve the canoe path.
          float spray=smoothstep(.24,.74,foamSeed.y*.57+foamSeed.x*.43);
          float beamSide=smoothstep(.31,.92,abs(lx)/B);
          float shoulder=smoothstep(-.9,.46,lz/L)*(1.-smoothstep(.65,1.11,lz/L));
          float impact=smoothstep(.41,.92,lz/L);
          collar*=beamSide*(.18+.82*shoulder)*(.15+.85*spray)*(.37+.63*spd);
          bow*=.24+.76*spray;
          hullShade=max(hullShade,(1.-smoothstep(.68,1.24,e))*(1.-.64*impact));
          hullFoam = max(hullFoam, max(collar * (0.45 + 0.55 * spd), bow * smoothstep(0.05, 0.8, spd)));
          halo = max(halo, (1.0-smoothstep(.94,2.06,e))*(.19+.66*spd)*(.51+.49*spray));`}
        }

        // --- palette: deep navy far out / grazing -> clear turquoise near, around hulls and through thin crests
        vec3 deep = mix(vec3(0.006, 0.032, 0.06), vec3(0.004, 0.015, 0.028), st);
        vec3 mid = mix(vec3(0.016, 0.13, 0.17), vec3(0.01, 0.065, 0.085), st);
        vec3 clear = mix(vec3(0.04, 0.33, 0.37), vec3(0.04, 0.19, 0.21), st);
        vec3 col = mix(mid, deep, clamp((1.0 - nearC) * 0.85 + fres * 0.5, 0.0, 1.0));
        col *= 0.8 + 0.3 * smoothstep(0.1, 0.8, hh);
        float clarity = clamp(nearC * (1.0 - fres) * 0.6 * smoothstep(0.2, 0.85, hh + 0.2) + halo * 0.85, 0.0, 1.0);
        col = mix(col, clear, clarity * 0.8);
        // Sunlight transmitted through wave faces and darker wind lanes in open water.
        float sunlit = smoothstep(-0.04,0.48,uSun.y)*(1.0-st)*(1.0-fres);
        float band = noise(p*0.027 + wind*uTime*0.045);
        vec3 sunH = normalize(vec3(uSun.x, 0.0, uSun.z));
        #ifdef ULTRA_Q
        // Deep water body + glowing backlit emerald/turquoise wave-crest subsurface scattering (SSS)
        vec3 waterBody = mix(vec3(.018,.067,.094),vec3(.032,.116,.136),band);
        vec3 stormBody = mix(vec3(.009,.027,.035),vec3(.022,.051,.063),band);
        col = mix(col,mix(waterBody,stormBody,st),sunlit*.79+st*(1.0-fres)*.48);
        float align = max(dot(-V,sunH),0.0);
        float crest = smoothstep(.42,.90,hh + .16*dot(n.xz,wind));
        float crestPeak = smoothstep(.28, 1.55, visualH);
        float sssGlow = crest * (0.28 + 0.72 * align * align) + crestPeak * pow(align, 2.2) * 0.85;
        col += vec3(.038,.29,.25) * sssGlow * sunlit * (.38 + .62*nearC) * (1.0 - .35*st);
        #else
        vec3 waterBody = mix(vec3(0.006,0.070,0.16),vec3(0.006,0.29,0.36),band);
        col = mix(col, waterBody, sunlit*(0.64-0.36*halo));
        float through = smoothstep(0.44,0.92,hh+0.19*dot(n.xz,wind));
        col += vec3(0.032,0.31,0.26)*through*sunlit*(0.36+nearC*0.64);
        float sss = pow(max(dot(-V, sunH), 0.0), 2.0) * smoothstep(0.32, 1.65, visualH) * (0.42 + 0.58 * nearC);
        col += vec3(0.04,0.38,0.34) * sss * 0.85 * (1.0 - 0.42 * st);
        #endif
        // Bathymetry, not camera distance, controls reef colour, see-through clarity, and shore break.
        float depth = 50.0, bedY = -30.0;
        bool hasCoast = false;
        if(uHarbor){
          vec2 uv = (uCoastUV*vec3(p,1.0)).xy;
          // The cove bed sits just above normal sea level. Even a moderate
          // swell must stay outside the inland pool, including its shallows.
          #ifdef SWIM_BASIN
          vec4 pool=SWIM_BASIN;
          vec2 basin=(uv-pool.xy)*pool.zw;
          if(dot(basin,basin)<1.06)discard;
          #endif
          if(all(greaterThanEqual(uv,vec2(-.02*aerial))) && all(lessThanEqual(uv,vec2(1.+.02*aerial)))){
            float coastHeight = texture2D(uCoast,uv).r*70.0;
            depth = max(0.0,vH+30.0-coastHeight);
            if (aerial>0.) {
              // Smooth the hard survey cuts around lighthouse foundations
              // when the camera resolves entire reef shelves. Keep the dry
              // height and the original water column at deck level.
              vec2 stepUV=1.8/vec2(textureSize(uCoast,0));
              float apron=texture2D(uCoast,uv+stepUV).r+texture2D(uCoast,uv-stepUV).r
                         +texture2D(uCoast,uv+vec2(stepUV.x,-stepUV.y)).r
                         +texture2D(uCoast,uv+vec2(-stepUV.x,stepUV.y)).r;
              float broad=max(0.,30.-17.5*apron);
              depth=mix(depth,clamp(broad,depth*.5,depth+4.),aerial*.65);
              vec2 border=min(uv,1.-uv);
              float edgeDist=min(border.x,border.y);
              depth=mix(depth,max(depth,27.),aerial*(1.-smoothstep(-.02*aerial,.016,edgeDist)));
            }
            bedY = coastHeight-30.0;
            hasCoast = true;
          }
        }
        float shelf = (1.0-smoothstep(0.3,11.5,depth))*(1.0-st*0.73);
        // Reveal more of genuinely shallow nearby water, not miles of sea
        // through rain, and retain mirror sky reflection at grazing angles.
        float shelfClarity = (1.0-smoothstep(18.0,84.0,dist)) *
          (1.0-smoothstep(.22,.78,st)) * (1.0-smoothstep(6.2,11.2,depth));
        float seeThrough = 0.0;

        #ifdef HARBOR_CLARITY
        float glassShelf = shelfClarity * (1.0-smoothstep(3.2,8.5,depth));
        #endif
        #ifndef LOW_Q
        float depthFootprint = max(abs(dFdx(depth)), abs(dFdy(depth)));
        if (shelf > .001) {
          // The existing height field measures water column, not a painted beach radius.
          // Pull through warm seabed colour at the shore; attenuate progressively into open water.
          float waterPath = depth * (1.04 + .72*(1.0-facing)) * (1.0-.18*shelfClarity);
          vec2 sandUV = p + gN * (.62 + depth*.18);
          float bentWeight = shelfClarity * smoothstep(.14,.54,V.y) *
            smoothstep(.28,1.0,depth) * (1.0-smoothstep(6.4,9.8,depth));
          if (bentWeight > .012) {
            // Trace a stable refracted direction (geometric slope + largest
            // ripples only) into the *same* terrain-height field. One guarded
            // correction captures shoals/slopes; no scene capture or new maps.
            vec3 bedN = normalize(baseN - vec3(gN.x,0.,gN.y)*.33);
            vec3 bedRay = refract(-V,bedN,.7502);
            float down = max(.56,-bedRay.y);
            vec2 scout = bedRay.xz * min(depth / down,8.5);
            vec2 uvBed = (uCoastUV*vec3(p + scout,1.0)).xy;
            if (all(greaterThanEqual(uvBed,vec2(0.0))) && all(lessThanEqual(uvBed,vec2(1.0)))) {
              float bedDepth = max(.1,vH+30.0-texture2D(uCoast,uvBed).r*70.0);
              bedDepth = clamp(bedDepth,depth*.58,depth*1.58);
              float correctedPath = mix(depth,bedDepth,.68) / down;
              sandUV = mix(sandUV,p + bedRay.xz * min(correctedPath,9.0),bentWeight);
              waterPath = mix(waterPath,correctedPath*(1.0-.18*shelfClarity),bentWeight);
            }
          }
          vec3 extinction = vec3(.32,.113,.097);
          #ifdef HARBOR_CLARITY
          // Fresnel is still evaluated normally. Reduce suspended pigment in
          // the near, genuinely shallow layer, then give the deeper shelf its
          // original absorption back; no ocean-wide color or surface change.
          extinction = mix(extinction,vec3(.185,.068,.062),glassShelf);
          #endif
          vec3 transmission = exp(-extinction*waterPath);
          float bottomGrain = mix(.5, noise(sandUV*vec2(.46,.31)), waterNoiseWeight(waterFootprint, .46));
          vec3 sand = mix(vec3(.28,.22,.14),vec3(.69,.60,.40),smoothstep(.10,.90,bottomGrain));
          float causticWeb = 0.0;
          if (uSun.y > .08 && depth < 9.5 && dist < 80.0) {
            // Dual-layer counter-drifting ridge caustics with wave-normal refraction shimmer
            vec2 cUV1 = sandUV*1.48 + gN*(1.05+depth*.16) + wind*uTime*.34;
            vec2 cUV2 = sandUV*1.92 - gN*(.72+depth*.10) + vec2(-wind.y, wind.x)*uTime*.26;
            float n1 = noise(cUV1*vec2(.84,1.14));
            float n2 = noise(cUV2*vec2(1.12,.86));
            float r1 = 1.0 - smoothstep(.018,.135,abs(n1-.49));
            float r2 = 1.0 - smoothstep(.020,.145,abs(n2-.51));
            float falloff = smoothstep(.08,.55,depth) * (1.0-smoothstep(2.4,9.5,depth)) * (1.0-smoothstep(26.0,80.0,dist));
            causticWeb = (r1*.62 + r2*.52 + r1*r2*.75) * waterNoiseWeight(waterFootprint, 2.4) * falloff * sunlit;
            sand *= 1.0 + causticWeb * (.48 + .32*bottomGrain);
          }
          // Crystal tropical turquoise volume in shallow-to-mid depths -> rich emerald/cobalt offshore
          vec3 shallowTint = vec3(.027,.36,.41);
          vec3 midTint = vec3(.012,.158,.218);
          vec3 volume = mix(shallowTint, midTint, smoothstep(1.2, 7.5, depth));
          vec3 shallows = mix(volume,sand,transmission);
          if (hasCoast && depth < 11.2) {
            // True Beer-Lambert optical see-through to the real 3D seabed, reefs, wrecks, and marine life
            float clearDepth = exp(-depth * mix(.25, .172, shelfClarity)) * (1.0 - smoothstep(7.8, 11.2, depth));
            float viewClear = (1.0 - smoothstep(20.0, 86.0, dist)) * (1.0 - smoothstep(.22, .78, st));
            seeThrough = clamp(clearDepth * viewClear * (1.0 - fres * .92), 0.0, 1.0);
            // Where real 3D seabed shows through, shift surface scatter toward luminous turquoise + shimmering caustics
            vec3 clearScatter = volume + vec3(.14,.36,.34) * causticWeb * .55;
            shallows = mix(shallows, clearScatter, seeThrough * .78);
          }
          col = mix(col,shallows,shelf*(1.0-fres)*.96);
        }
        #else
        vec3 tropical = mix(vec3(.014,.19,.25),vec3(.10,.48,.43),exp(-depth*(.46-.11*shelfClarity)));
        tropical *= (.62+.38*smoothstep(.01,.4,uSun.y))*(1.-.36*st);
        if (hasCoast && depth < 9.2 && dist < 54.0) {
          float lowClear = exp(-depth * .22) * (1.0 - smoothstep(5.8, 9.2, depth)) * (1.0 - smoothstep(16.0, 54.0, dist)) * (1.0 - smoothstep(.22, .75, st));
          seeThrough = clamp(lowClear * (1.0 - fres * .92) * .84, 0.0, 1.0);
          if (uSun.y > .10 && depth < 6.0) {
            float cLow = 1.0 - smoothstep(.03, .16, abs(noise(p * 1.15 + wind * uTime * .28) - .5));
            tropical += vec3(.12, .28, .26) * cLow * sunlit * (1.0 - smoothstep(1.2, 6.0, depth)) * .45;
          }
        }
        col=mix(col,tropical,shelf*(1.0-fres)*0.88);
        #endif
        #ifdef ULTRA_Q
        // Composite the positions of swimming fish into the water transmission,
        // not world overlays. No extra render target, scene pass, or mobile work.
        if (uFishCount > 0 && dist < 45.0 && V.y > 0.16) {
          vec3 through = refract(-V, n, 0.7502);
          float swimmers = 0.0;
          for (int i = 0; i < ${MAX_CLEARWATER_FISH}; ++i) {
            if (i >= uFishCount) break;
            vec4 fish = uFish[i];
            float below = vWorld.y - fish.y;
            if (below < 0.02 || below > min(depth, 3.0)) continue;
            float travel = below / max(0.18, -through.y);
            vec2 delta = (p + through.xz * travel - fish.xz) / ${MARINE_SCALE.toFixed(1)};
            if (dot(delta, delta) > 0.42) continue;
            vec2 forward = vec2(sin(fish.w), cos(fish.w));
            vec2 body = vec2(dot(delta, vec2(forward.y, -forward.x)), dot(delta, forward));
            float wiggle = sin(uTime * 10.0 + float(i) * 2.4) * 0.055;
            float shape = length(body / vec2(0.095, 0.34));
            float fishAA = min(.54, waterFootprint * 2.1 / ${MARINE_SCALE.toFixed(1)});
            float bodyMask = (1.0 - smoothstep(0.72 - fishAA*.38, 1.05 + fishAA, shape)) / (1.0 + fishAA*.36);
            float tailWidth = mix(0.045, 0.115, smoothstep(0.26, 0.45, -body.y));
            float tail = smoothstep(0.23, 0.33, -body.y) * (1.0 - smoothstep(0.43, 0.49, -body.y))
              * (1.0 - smoothstep(tailWidth * 0.68, tailWidth, abs(body.x - wiggle)));
            swimmers = max(swimmers, max(bodyMask, tail) * exp(-0.30 * travel));
          }
          float visibility = swimmers * (1.0 - smoothstep(24.0,45.0,dist)) * (1.0 - st * 0.65);
          col = mix(col, col * vec3(0.49,0.63,0.68) + vec3(0.002,0.010,0.012), visibility);
        }
        #endif
        #ifdef HARBOR_CLARITY
        // The rendered reef fish can't show through an opaque water surface.
        // Refract the SAME world pose into the transmitted light; the real
        // reflection, glare and foam layers still composite above them.
        vec2 reefDelta = p - uReefCenter.xz;
        float reefGate = uReefCenter.w + 7.5;
        if (uHarbor && uReefCount > 0 && dot(reefDelta,reefDelta) < reefGate*reefGate &&
            depth > .24 && depth < 10.5 && dist < 47.0 && V.y > .14 && st < .97) {
          vec3 reefRay = refract(-V,normalize(vec3(vNormal.x*.36,1.0,vNormal.z*.36)),.7502);
          vec2 rayPerM = reefRay.xz / max(.38,-reefRay.y);
          float approxDepth = vWorld.y-uReefCenter.y;
          vec2 localRefracted = reefDelta + rayPerM*approxDepth;
          // Triangle-inequality envelope around every projected fish. Most
          // coastal fragments never enter the individual silhouette loop.
          float capture = uReefCenter.w + uReefDepthSpan*length(rayPerM);
          float reefShade = 0.0;
          if (dot(localRefracted,localRefracted) < capture*capture) for (int i=0;i<${MAX_REEF_FISH};++i) {
            if (i>=uReefCount) break;
            vec4 fish = uReefFish[i];
            float below = vWorld.y-fish.y;
            if (below < .10 || below > min(depth-.065,4.0)) continue;
            float travel = below / max(.38,-reefRay.y);
            vec2 at = p + rayPerM * below - fish.xz;
            if (dot(at,at) > .34 * ${(MARINE_SCALE**2).toFixed(1)}) continue;
            vec4 bearing = uReefBearing[i];
            vec2 q = vec2(dot(at,vec2(bearing.y,-bearing.x)),dot(at,bearing.xy))*bearing.z;
            float edge = clamp(waterFootprint*bearing.z*1.333,.035,.19);
            vec2 belly = (q-vec2(0.0,.09))*vec2(7.8125,2.5);
            vec2 fluke = (q-vec2(bearing.w,-.41))*vec2(13.8889,6.5359);
            float body = 1.0-smoothstep(.64-1.43*edge,1.04+2.15*edge,dot(belly,belly));
            float tail = 1.0-smoothstep(.63-1.43*edge,1.06+2.15*edge,dot(fluke,fluke));
            float opacity = max(body,tail*.76)/(1.0+.173*travel+.016*travel*travel);
            reefShade = max(reefShade,opacity);
          }
          float contrast = reefShade*smoothstep(.14,.40,V.y)*(1.0-smoothstep(29.0,47.0,dist))
                         *(1.0-smoothstep(.44,.97,st));
          col = mix(col,col*vec3(.19,.35,.44)+vec3(.001,.006,.009),contrast*.96*(1.0-seeThrough*.72));
        }
        #endif
        // Refraction proxy for at most one real, near dolphin. This changes
        // transmitted light only; the normal opaque reflection/foam and
        // the underwater instance mesh are untouched. No new buffer or pass.
        if (uDolphin.w > 0.0 && dist < 38.0 && V.y > 0.17 && st < .94) {
          vec2 off = p-uDolphin.xz;
          float depthToBody=vWorld.y-uDolphin.y;
          if (dot(off,off) < 42.25 * ${(LARGE_MARINE_SCALE**2).toFixed(2)} && depthToBody > .15 && depthToBody < min(depth,${(4.9*LARGE_MARINE_SCALE).toFixed(2)})) {
            // Refraction with the large wave slope, not the high-frequency glints.
            vec3 through = refract(-V,normalize(vec3(vNormal.x*.33,1.0,vNormal.z*.33)),.7502);
            float travel=depthToBody/max(.32,-through.y);
            vec2 at=off+through.xz*travel;
            vec2 uv=vec2(dot(at,vec2(uDolphinDir.y,-uDolphinDir.x)),dot(at,uDolphinDir))/uDolphin.w;
            // Broaden at the chest, taper to rostrum and tail fluke. Those landmarks
            // use the same body lengths and heading as the instanced model.
            float belly = 1.0-smoothstep(.77,1.12,length((uv-vec2(0.0,.025))/vec2(.094,.36)));
            float peduncle = 1.0-smoothstep(.75,1.12,length((uv-vec2(0.0,-.33))/vec2(.042,.135)));
            float beak = 1.0-smoothstep(.76,1.13,length((uv-vec2(0.0,.37))/vec2(.033,.139)));
            float fluke = 1.0-smoothstep(.68,1.12,length(vec2(uv.x,(uv.y+.47+abs(uv.x)*.23)*1.2)/vec2(.205,.065)));
            float flippers=1.0-smoothstep(.68,1.15,length(vec2(abs(uv.x)-.10,uv.y-.13+abs(uv.x)*.60)/vec2(.11,.062)));
            float outline=max(max(belly,peduncle),max(beak,max(fluke,flippers*.9)));
            float attenuation=exp(-.185*travel)*(1.0-smoothstep(20.0,38.0,dist));
            attenuation*=smoothstep(.17,.43,V.y)*(1.0-smoothstep(.39,.94,st))*smoothstep(.15,.64,depthToBody);
            col=mix(col,col*vec3(.19,.41,.54)+vec3(.001,.006,.009),outline*attenuation*.94);
          }
        }
        float d = dot(n, uSun);${low ? `` : `
        // Clear wave faces, not clear-to-the-bottom blue. Leave Harbor transparency
        // and fish silhouettes alone; this is for true deep water beyond the shelf.
        float openSea = smoothstep(10.0,23.0,depth);
        float surfaceNear = 1.0-smoothstep(38.0,225.0,dist);
        float frontLight = smoothstep(-.03,.38,uSun.y);
        float crestGlass = smoothstep(.48,1.32,visualH)*surfaceNear
          * (1.0 - .76*st) * (1.0-fres) * frontLight;
        float troughBody = (1.0-smoothstep(-.94,.31,visualH)) * surfaceNear;
        vec3 thinWater = vec3(.006,.031,.035) * (0.50+.50*max(0.0,dot(n.xz,wind)));
        col = col*(1.0-openSea*troughBody*.24) + thinWater*(crestGlass*openSea);
        col *= 1.0-openSea*farAmt*.12;`}
        #ifdef ULTRA_Q
        float lit = mix(.72,.99,smoothstep(.02,.88,d)) * (1.0-.31*st);
        #else
        float lit = mix(0.62 + 0.42 * clamp(d, 0.0, 1.0), 0.62 + 0.24 * smoothstep(0.05, 0.12, d) + 0.2 * smoothstep(0.5, 0.56, d), 0.35) * (1.0 - 0.3 * st);
        #endif
${low || ultra ? `        col *= lit;
        #ifndef LOW_Q` : `        col *= lit;
        // Gentle depth-dependent absorption; do not darken the shallow Harbor shelf.
        float deepBand=smoothstep(10.,24.,depth)*(1.-st);
        col*=mix(vec3(1.),vec3(.79,.76,.91),deepBand);
        #ifndef LOW_Q`}
        float opticalFootprint = smoothstep(.065,.48,waterFootprint);
        #endif
        // Opacity still uses these when the optional storm shader skips
        // the clear-sky reflection block entirely.
        float skyMix = 0.0, sunGlintAlpha = 0.0;
        #ifdef TEMPEST_FILM
        float stormLens = smoothstep(.43,.79,st) * openSea;
        if (stormLens < .998) {
        #endif
        // [v343] sky reflection follows live zenith/horizon (sunrise gold / night indigo / storm)
        // [far-water] near reflection strength unchanged; far gets a bit more Fresnel so it stays wet-looking
        vec3 skyLo = mix(uSkyHorizon, vec3(0.055, 0.085, 0.11), st);
        vec3 skyHi = mix(uSkyZenith, vec3(0.11, 0.14, 0.19), st);
        float r = clamp(reflect(-V, n).y * 2.0, 0.0, 1.0);
        skyMix = mix(0.05 + fres * 0.6, 0.07 + fres * 0.68, farAmt);
        vec3 reflection = mix(skyLo,skyHi,smoothstep(0.0,1.0,r));
        #ifdef ULTRA_Q
        vec3 ray = reflect(-V,n);
        vec2 skyUV = ray.xz/(0.24+max(0.0,ray.y))*2.8-wind*uTime*0.025;
        float cloud = smoothstep(0.44,0.79,fbm2(skyUV));
        reflection = mix(reflection,skyLo*1.12,cloud*0.38*r);
        #endif
        #ifdef ULTRA_Q
        skyMix = clamp(fres * 0.87 + 0.03, 0.0, 0.95);
        // Keep the sunset warm without letting the red sky tint stamp an
        // amber border onto each slope. Retain the actual horizon mirror.
        float warmSky = smoothstep(.14,.62,skyLo.r-skyLo.b);
        float horizonMirror = smoothstep(.82,.995,fres);
        float pearl = dot(reflection,vec3(.2126,.7152,.0722));
        reflection = mix(reflection,vec3(pearl)*vec3(.98,1.,1.06),warmSky*(.60-.27*horizonMirror));
        skyMix *= 1.0-warmSky*(.55-.43*horizonMirror);
        #endif
        #ifndef LOW_Q
        // Stop the broad reflected sky from whitening every wave flank.
        // Truly grazing water still mirrors the horizon; direct sun glints are separate.
        skyMix *= .61 + .39*smoothstep(.62,.995,fres);
        #endif
        #ifdef HARBOR_CLARITY
        // Preserve a mirrored horizon without masking the near bottom.
${low ? `        skyMix *= 1.0 - .27*glassShelf*(1.0-smoothstep(.44,.86,fres));` : `        // The same shelf can reveal sand looking down and mirror the sky looking along it.
        // Use the mean view angle; small slope changes must not flash the whole lake/harbor.
        float shelfMirror = 1.0-smoothstep(.08,.52,abs(V.y));
        skyMix = mix(skyMix, mix(skyMix*.64, max(skyMix,.70), shelfMirror), glassShelf*.80);`}
        #endif
${low ? `` : `        // Wave faces catch current sky at a glance, but shorter oblique path
        // looking down stays marine blue. No broad horizon/color stripe.
        float seaGlance = 1.0-smoothstep(.13,.66,abs(V.y));
        float rollingMirror = seaGlance * surfaceNear * (1.0-.66*st);
        float mirrorShoulder = (1.0-smoothstep(.11,.52,abs(V.y))) * smoothstep(.19,.7,fres) * surfaceNear;
        skyMix = mix(skyMix,clamp(skyMix*(1.0-.22*surfaceNear*(1.0-seaGlance)) + mirrorShoulder*(.24-.12*st),0.0,.89),openSea);
        reflection = mix(reflection,reflection*mix(vec3(.78,.87,.92),vec3(.96,.98,1.0),rollingMirror),openSea*.64);
`}        col=mix(col,reflection,skyMix);
        #ifndef LOW_Q
        // Pixel-resolved sun return on both desktop tiers; toward the
        // horizon broaden the lobe rather than adding a second painted band.
        // Reflected sun sees a filtered facet instead of repeating every tiny normal
        // wave as a sparkling dot. Roughness carries the unresolvable capillary energy.
        vec3 sunFacet = normalize(mix(n,normalize(baseN),mix(.32,.49,opticalFootprint)));
        float glint = ultraSunGlint(sunFacet,V,uSun,wind,st,max(farAmt,.18+opticalFootprint*.57),band);
        // The strongest facets keep a warm highlight; the glint's tails
        // should not coat the surrounding waves in saturated gold.
        float warmKey = smoothstep(.14,.58,uSunColor.r-uSunColor.b);
        float flash = smoothstep(.08,.6,glint);
        vec3 glintColor = mix(uSunColor,vec3(dot(uSunColor,vec3(.2126,.7152,.0722))),warmKey*.32);
        // In calm Harbor water, preserve a bright sun core without washing
        // whole nearby wave faces with the soft specular tail. Open water,
        // the grazing horizon mirror and foam still use their original paths.
        float glintShoulder = 1.0;
        if (uHarbor && st < .35 && depth < 28.0 && surfaceNear > 0.0) {
          float shelter = surfaceNear * (1.0-smoothstep(19.0,28.0,depth))
                     * (1.0-smoothstep(.06,.35,st));
          glintShoulder = mix(1.0,mix(.39,1.0,smoothstep(.12,.62,glint)),shelter);
        }
        col += glintColor * glint * .84 * mix(1.,mix(.38,.80,flash),warmKey) * glintShoulder;
        sunGlintAlpha = clamp(glint * .58, 0.0, 0.85);
        #else
        // [v343] sun/moon specular path — molten gold at sunrise/sunset, silver at night
        float ndh = max(dot(n, normalize(uSun + V)), 0.0);
        float sunward = smoothstep(-0.3, 0.8, dot(-V, sunH));
        float sparkle = smoothstep(0.55, 0.95, pow(ndh, 900.0)) * rf * rf * rf * midSlope;
        #ifndef LOW_Q
          // Legacy High sparkle is narrower than a single grazing pixel.
          sparkle *= waterBand(waterFootprint, 9.0);
        #endif
        float path = pow(max(dot(-V, sunH), 0.0), 4.0) * smoothstep(0.0, 0.35, uSun.y + 0.15);
        float hiSun = 1.0 - 0.7 * smoothstep(0.35, 0.9, uSun.y); // [v386] BANKSY 'work on daytime water glare': the broad haze + path fade as the sun climbs (golden-hour paths unchanged)
        // [far-water] horizon sun-glint band — far only (cheap, no extra pass)
        float hzLook = (1.0-smoothstep(0.02,0.42,abs(V.y))) * farAmt;
        float hzGlint = pow(max(dot(-V, sunH), 0.0), 6.0) * hzLook * (0.35 + 0.65 * fres);
        col += uSunColor * (sparkle * mix(0.75, 1.15, hiSun) + pow(ndh, 60.0) * 0.14 * hiSun + path * 0.22 * hiSun + hzGlint * 0.4 * hiSun) * sunward * (1.0 - 0.75 * st);
        sunGlintAlpha = clamp(sparkle * .55, 0.0, 0.75);
        #endif
        #ifdef TEMPEST_FILM
        }
        if (stormLens > .002) {
          // Filter the tiny normals before reflecting an upper-cloud break,
          // so it resolves as broken silver on rolling faces, not glitter.
          vec3 opening = uTempestLight.xyz;
          vec3 filmFacet = normalize(mix(n,baseN,.52+.18*opticalFootprint));
          vec3 mirror = reflect(-V,filmFacet);
          float qCloud = max(dot(mirror,opening),0.0);
          float litFace = smoothstep(.63,.97,qCloud);
          float exposed = smoothstep(.19,.78,.53+.86*dot(baseN.xz,opening.xz)+.21*(band-.5));
          float cloudVeil = mix(.81,1.0,smoothstep(.23,.75,band));
          float shine = litFace * exposed * cloudVeil * (.17+.83*smoothstep(.02,.64,fres));
          // Secondary reflected sky rather than a second white sun band.
          // Both contributions rise with real slope and leave troughs dark.
          vec3 slate = mix(vec3(.011,.018,.024),vec3(.032,.046,.056),
                           smoothstep(-1.05,1.56,visualH)*(.39+.61*exposed));
          vec3 silver = vec3(.48,.55,.60) * shine * .63;
          silver += vec3(.045,.057,.069) * (litFace*.24+fres*.37);
          float daylight = uTempestLight.w;
          vec3 wetStorm = (slate+silver)*daylight;
          col = mix(col,wetStorm,stormLens);
        }
        #endif

        // --- crest foam: builds just before a big crest, then dissolves slowly behind it
        float tc0 = fract((1.5708 - ph0) / 6.2832), tc1 = fract((1.5708 - ph1) / 6.2832); // 0 at the crest, grows after it passes
        float fn = fbm2(p * 0.11 - wind * uTime * 0.035); // [far-water] foam advects with the swell, not against it
        float thr = 0.85 - 0.35 * st;
        float cov = max(exp(-tc0 * 2.6), smoothstep(0.93, 1.0, tc0)) * smoothstep(thr, thr + 0.7, visualH - mix(h0,h0*band0,farFlow) + fn * 0.65)
                  + max(exp(-tc1 * 3.2), smoothstep(0.93, 1.0, tc1)) * smoothstep(thr + 0.2, thr + 0.9, visualH - mix(h1,h1*band1,farFlow) + fn * 0.65) * 0.8;
        float ft = foamSeed.x * .62 + foamSeed.y * .38;
        #ifdef ULTRA_Q
          ft = mix(.5, ft, waterNoiseWeight(waterFootprint, 1.55));
          float ftW = waterNoiseWeight(waterFootprint, 1.9);
          ft = ft * .7 + (ftW > 0.001 ? mix(.5, noise(p * 1.9 - wind * uTime * .22), ftW) : 0.5) * .3;
        #elif !defined(LOW_Q)
          float ftW = waterNoiseWeight(waterFootprint, 1.72);
          ft = ftW > 0.001 ? mix(.5, ft * 0.7 + noise(p * 1.9 - wind * uTime * 0.22) * 0.3, ftW) : 0.5;
        #endif
        cov = clamp(cov * smoothstep(0.2, 1.3, visualH), 0.0, 1.0);
        float foam = smoothstep(1.0 - cov, 1.35 - cov, ft) * 0.8 * smoothstep(0.0, 0.2, cov);${low ? `` : `
        // Thin patchy crests only where the sea state and an actual near
        // wave warrant breaking. Existing cannon/boat/shore foam follows below.
        float breakSea = openSea * smoothstep(.31,.83,st) * (1.0-smoothstep(48.0,155.0,dist));
        float ridingEdge = 1.0-smoothstep(.027,.165,min(tc0,1.0-tc0));
        float brokenFront = ridingEdge * smoothstep(.80,1.60,visualH)
          * smoothstep(.36,.69,ft*.74+fn*.26) * waterBand(waterFootprint,uWaves[0].w*4.3);
        foam = mix(foam, max(foam*.75, brokenFront*.72), breakSea);`}
        #ifdef TEMPEST_FILM
        if (stormLens > .002) {
          // A narrow edge on each successful crest, then short-lived flecks
          // downstream. This replaces the broad storm carpet only offshore;
          // all impact, hull, wake and shoreline foam is composited afterward.
          if (visualH > .58) {
          float f0=min(tc0,1.0-tc0), f1=min(tc1,1.0-tc1);
          float lip0=1.0-smoothstep(.024,.112,f0+.036*(fn-.5));
          float lip1=1.0-smoothstep(.019,.093,f1-.030*(fn-.5));
          float clump=smoothstep(.34,.71,fn*.67+ft*.33);
          float steam=smoothstep(.013,.062,tc0)*(1.0-smoothstep(.07,.24,tc0));
          float blade=max(lip0,lip1*.63)*clump*smoothstep(.60,1.53,visualH);
          float flecks=steam*smoothstep(.46,.81,ft*.67+fn*.33)*smoothstep(.83,1.66,visualH);
          float seaAA=waterBand(waterFootprint,uWaves[0].w*3.0);
          float sharpFoam=(blade*.82+flecks*.16)*seaAA;
          foam=mix(foam,max(foam*.11,sharpFoam),stormLens*.93);
          } else foam *= mix(1.0,.17,stormLens);
        }
        #endif
        // lingering foam where cannonballs hit the water
        float spl = 0.0;
        for (int i = 0; i < ${NS}; i++) {
          vec4 s = uSplash[i]; float age = uTime - s.z;
          if (age < 0.0 || age > 6.0) continue;
          float rr = length(p - s.xy), R = s.w * (0.7 + age * 0.55), a = 1.0 - age / 6.0;
          spl = max(spl, (1.0-smoothstep(R*0.3,R,rr)) * a * a + (1.0-smoothstep(0.0,0.3*s.w,abs(rr-R))) * a * 0.8);
        }
        foam = max(foam, smoothstep(1.0 - spl, 1.25 - spl, ft) * min(spl * 3.0, 1.0));
${low ? `        #ifdef ULTRA_Q
        // The small broken front races up the wet sand; its patchier
        // remnants linger behind it instead of drawing a parallel white band.
        float wash = 0.0, bubbles = ft;
        if (depth < 3.2 || foam > .001) bubbles = mix(.5, noise(p*3.2-wind*uTime*.45), waterNoiseWeight(waterFootprint, 3.2));
        if (depth < 3.2) {
          float shoreDepth = depth + (fn-.50)*.66 + (bubbles-.50)*.16;
          float edgeAA = min(.36, .68*depthFootprint);
          float brokenLip = (1.0-smoothstep(.09,.35+edgeAA,abs(shoreDepth-.49)))
                            * smoothstep(.20,.69,ft) * (.26/(.26+edgeAA));
          float retreat = (1.0-smoothstep(.40,2.35,shoreDepth)) * smoothstep(.38,.69,ft*.62+bubbles*.38);
          wash = clamp(brokenLip*.59+retreat*.24,0.0,.69);
        }
        foam *= smoothstep(.05,.99,bubbles)*.32+.55;
        foam = max(foam,max(wash,hullFoam*(.57+.43*ft)));
        vec3 foamCol = mix(vec3(.42,.49,.51),vec3(.78,.83,.82),clamp(d*.72+.48,0.0,1.0))*(1.0-.43*st);
        #else
` : `        #ifndef LOW_Q
        // This noise was already sampled by the foam of each desktop tier.
        // Reuse it for coastal bubbles; skip the extra sample in open sea.
        float bubbles = ft;
        #ifdef ULTRA_Q
        if ((depth < 3.2 || foam > .01) && waterFootprint < 0.32) bubbles = mix(.5, noise(p*3.2-wind*uTime*.45), waterNoiseWeight(waterFootprint, 3.2));
        #else
        if (((uHarbor && depth < 3.2) || depth < 2.1 || foam > 0.01) && waterFootprint < 0.32) bubbles = mix(.5, noise(p*3.2-wind*uTime*.45), waterNoiseWeight(waterFootprint, 3.2));
        #endif
        float beachWash = 0.0, beachBlend = 0.0;
        if (uHarbor && depth < 3.2) {
          float energy = smoothstep(.12,.92,st);
          float broken = smoothstep(.29,.72,ft*.72+bubbles*.28);
          float edgeAA = min(.29,depthFootprint*.64);
          float crestPush = 1.0-smoothstep(.22,.90,tc0);
          float face = depth + (fn-.5)*(.30+.24*energy);
          float lip = (1.0-smoothstep(.035,.18+.11*energy+edgeAA,abs(face-mix(.19,.40,energy))))
                     * smoothstep(.025,.15,depth) * (.22/(.22+edgeAA));
          float tail = (1.0-smoothstep(.19,mix(.63,1.68,energy),face)) * smoothstep(.42,.80,bubbles*.63+ft*.37);
          // Follow wave depth over the real seabed; ocean foam and boat wakes stay separate.
${ultra ? `          beachWash = broken*lip*mix(.17,.82,energy)*mix(.36,1.0,crestPush)
                    + tail*mix(.05,.34,energy)*mix(1.0,.44,crestPush);` : `          float froth=smoothstep(.26,.71,.47*ft+.36*bubbles+.17*fn);
          float lace=(1.-smoothstep(.12,1.13,face))*(.26+.74*froth);
          beachWash = broken*lip*mix(.40,.82,energy)*mix(.48,1.0,crestPush)
                    + tail*mix(.12,.34,energy)*mix(1.0,.44,crestPush)
                    + lace*(.18+.18*energy)*(.68+.32*crestPush);`}
          beachBlend = 1.0-smoothstep(2.45,3.20,depth);
        }
        #endif
        #ifdef ULTRA_Q
        // The small broken front races up the wet sand; its patchier
        // remnants linger behind it instead of drawing a parallel white band.
        float wash = 0.0;
        if (depth < 3.2) {
          float shoreDepth = depth + (fn-.50)*.66 + (bubbles-.50)*.16;
          float edgeAA = min(.36, .68*depthFootprint);
          float brokenLip = (1.0-smoothstep(.09,.35+edgeAA,abs(shoreDepth-.49)))
                            * smoothstep(.20,.69,ft) * (.26/(.26+edgeAA));
          float retreat = (1.0-smoothstep(.40,2.35,shoreDepth)) * smoothstep(.38,.69,ft*.62+bubbles*.38);
          wash = clamp(brokenLip*.59+retreat*.24,0.0,.69);
        }
        foam *= smoothstep(.05,.99,bubbles)*.32+.55;
        wash = mix(wash,beachWash,beachBlend);
        foam = max(foam,max(wash,hullFoam*(.57+.43*ft)));
        vec3 foamCol = mix(vec3(.42,.49,.51),vec3(.78,.83,.82),clamp(d*.72+.48,0.0,1.0))*(1.0-.43*st);
        #else
`}        float swash = 1.0-smoothstep(0.16,1.38,depth+0.47*(ft-0.5));
        float wash = smoothstep(0.29,0.74,ft+swash*0.37)*swash;
        #ifndef LOW_Q
${low ? `        float bubbles = ft;
        if (swash>0.0 || foam>0.0 || depth<2.1) bubbles = mix(.5, noise(p*3.2-wind*uTime*0.45), waterNoiseWeight(waterFootprint, 3.2));
` : ``}        foam *= mix(0.61,1.0,smoothstep(0.18,0.65,bubbles));
${low ? `        wash += (1.0-smoothstep(0.09,0.44,abs(depth-1.55+fn*0.65)))*bubbles*0.52;` : `        wash += (1.0-smoothstep(0.09,0.44,abs(depth-1.55+fn*0.65)))*bubbles*0.52;
        wash = mix(wash,beachWash,beachBlend);`}
        #endif
        foam = max(foam,max(wash,hullFoam*(0.58+0.42*ft)));
        vec3 foamCol = mix(vec3(0.58, 0.68, 0.72), vec3(0.92, 0.98, 1.0), clamp(d * 0.8 + 0.55, 0.0, 1.0)) * (1.0 - 0.35 * st);
        #endif
        #ifdef TEMPEST_FILM
        vec3 pale = vec3(.51,.55,.57);
        foamCol = mix(foamCol,pale,stormLens*.57*(1.0-max(hullFoam,spl)));
        #endif
        // Storm wind-driven foam streaks + clinging foam where swells meet shallow rocks/pilings
        if (st > 0.12) {
          float windLane = noise(vec2(dot(p, wind) * 0.09 - uTime * 0.42, dot(p, vec2(-wind.y, wind.x)) * 0.48));
          float stormStreak = smoothstep(0.58, 0.88, windLane) * smoothstep(0.12, 0.85, st) * smoothstep(-0.1, 1.2, visualH) * (1.0 - farAmt * 0.65);
          ${low || ultra ? `foam = max(foam, stormStreak * 0.58);` : `foam = max(foam, stormStreak * .38 * smoothstep(.25,.64,ft));`}
        }
        #ifndef LOW_Q
        if (hasCoast && depth < 2.2) {
          float rockSteep = smoothstep(0.10, 0.42, depthFootprint);
          float rockCollar = (1.0 - smoothstep(0.05, 1.75, depth + (fn - 0.5) * 0.45)) * rockSteep * smoothstep(0.28, 0.72, ft);
          float surfLace = (1.0 - smoothstep(0.12, 2.1, depth)) * smoothstep(0.45, 0.84, sin(depth * 3.1 - uTime * 1.9 + fn * 3.4)) * (0.35 + 0.65 * ft) * (0.45 + 0.55 * st);
          foam = max(foam, clamp(rockCollar * 0.78 + surfLace * 0.52, 0.0, 0.92));
        }
        #endif
        if (riverShelter>0.) {
          float broken=.10+.47*smoothstep(.38,.77,ft);
          foam=mix(foam,max(foam*broken,max(hullFoam,spl)),riverShelter);
        }
${low || ultra ? `        col = mix(col, foamCol, clamp(foam, 0.0, 1.0));` : `        // Do not suppress wake/impact foam or color a dry surface.
        float torn=smoothstep(.32,.66,ft*.52+fn*.48);
        float seaFoam=st*smoothstep(2.2,6.5,depth)*(1.-max(hullFoam,spl));
        foam*=mix(1.,(.45+.55*torn)*(1.-.49*smoothstep(32.,156.,dist)),seaFoam);
        col*=1.-.36*hullShade;
        col = mix(col, foamCol, clamp(foam, 0.0, 1.0));`}
        col += uFlash * vec3(0.35, 0.45, 0.55) * (0.35 + fres + foam * 0.6);
        // Atmosphere still attenuates distant water and the land fog is untouched.
        // A long carrier, at the primary wave's speed (phase divided in both x and t),
        // retains low-contrast relief through the haze without bringing back square chop.
        vec3 fogFar = mix(mid, deep, 0.35 + 0.4 * st);
        vec3 fogSea = mix(uFogColor, fogFar, farAmt * 0.55);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        #ifdef TEMPEST_FILM
        // Keep the foreground seas crisp; gather distant wave faces into the
        // same air as the cloudy horizon without touching land fog or the seam.
        float marineHaze = stormLens * smoothstep(68.0,700.0,dist);
        fogSea = mix(fogSea,tempestAir(uFogColor),marineHaze*.73);
        fog = max(fog, marineHaze*.65);
        #endif
        float horizonDistance = length(vWorld.xz - cameraPosition.xz);
        float hz = smoothstep(2150.0, 5350.0, horizonDistance);
        if (dist > 490.0 && hz < .999) {
          float coarse = smoothstep(490.0, 1040.0, dist) * (1.0-hz);
          #ifndef LOW_Q
          coarse *= waterBand(waterFootprint, uWaves[0].w / 7.0);
          #endif
          fogSea *= 1.0 + mix(cos(ph0/7.0),packet-.5,aerial)*coarse*.085*(1.0-.40*st);
        }
        if(aerial>0.){
          col *= 1.0 + aerial*((packet-.5)*.26+(crossSea-.5)*.12+(windChop-.5)*.28);
          // Moonlight can be high in the sky too. Match reef exposure to
          // the sky, so shallows never glow like a continuous neon outline.
          float daylight=smoothstep(.06,.37,uSkyZenith.b);
          float reef=aerial*(1.-smoothstep(.0,15.,depth))*(1.-.8*st);
          vec3 atoll=mix(vec3(.28,.59,.55),vec3(.012,.27,.31),smoothstep(.0,7.,depth));
          col=mix(col,atoll*(.30+.66*smoothstep(-.05,.48,uSun.y))*(.83+.32*crossSea),.72*reef);
          col*=mix(1.,mix(.195,.42,smoothstep(1.,12.,depth)),aerial*(1.-daylight)*(1.-st));
        }
        fogSea = mix(fogSea,uFogColor,uFlight*smoothstep(1.15,2.10,uFogDensity*dist));
        vec3 seaC = mix(col, fogSea * (1.0 + uFlash * 1.5), fog);
        // Match createSky's below-horizon blend at the last covered pixels.
        // Retain a smooth optical gradient, not a flat darker strip against the sky dome.
        vec3 seaHorizon = uSkyHorizon;
        #ifdef TEMPEST_FILM
        seaHorizon = tempestHorizon(seaHorizon,uFogColor,smoothstep(.43,.79,st));
        #endif
        vec3 hzCol = mix(seaHorizon,uFogColor,smoothstep(0.0,.15,max(V.y,0.0)));
        // Looking down into the nearby coastal shelf should show the actual
        // seabed, not another layer of blue. Keep grazing reflections, storm
        // opacity, foam and direct glare on their original paths.
        float shelfWindow = shelfClarity * smoothstep(.30,.78,V.y) *
          smoothstep(.18,.65,depth) * (1.0-smoothstep(3.8,8.4,depth));
        float waterAlpha = clamp(1.0 - seeThrough * .88 - .30 * shelfWindow, 0.10, 1.0);
        waterAlpha = max(waterAlpha, clamp(foam * .96 + sunGlintAlpha + skyMix * .52 * seeThrough, 0.0, 1.0));
        waterAlpha = mix(waterAlpha, 1.0, clamp(max(hz, fog * .85), 0.0, 1.0));
        gl_FragColor = vec4(mix(seaC, hzCol, hz), waterAlpha);
        if (reach.x>24. && reach.x<joinD && abs(reach.y)<17.) {
          float flow=smoothstep(24.,106.,reach.x)*(1.-smoothstep(11.,17.,abs(reach.y)));
          vec4 fresh=reachLight(reach,V,uSkyHorizon,uSkyZenith,length(cameraPosition-vWorld));
          float wake=clamp(max(hullFoam,spl),0.,1.);
          fresh.rgb=mix(mix(fresh.rgb,foamCol,wake),uFogColor,fog);
          fresh.a=max(fresh.a,wake*.91);
          gl_FragColor=mix(gl_FragColor,fresh,flow);
        }
        // The exposed estuary shoulders are steep enough for a wave crest
        // to cut a detached sheet through dry sand. Stop visually breaking
        // water on the upper bank; keep the connected shoreline wash below.
        if(hasCoast && reach.x>10. && reach.x<84. && abs(reach.y)>17. && abs(reach.y)<34. && bedY>.58){
          float reachMargin=smoothstep(10.,23.,reach.x)*(1.-smoothstep(65.,84.,reach.x));
          float bankMargin=smoothstep(17.,21.,abs(reach.y))*(1.-smoothstep(29.,34.,abs(reach.y)));
          float dryBank=smoothstep(.58,1.18,bedY)*reachMargin*bankMargin;
          if(dryBank>.995)discard;
          gl_FragColor.a*=1.-dryBank;
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.userData.step = size / seg;
  let si = 0;
  // foam patch where a cannonball lands (ring of NS slots, no allocation)
  function addSplash(x, z, size, t) { uniforms.uSplash.value[si].set(x, z, t, size); si = (si + 1) % NS; }
  function clearSplashes() { for (const v of uniforms.uSplash.value) v.z = -1e4; }
  let shoreDepth = null, coastVisible = null;
  let sx = Infinity, sz = Infinity, nextScan = -1, school = null;
  function updateShoreSwimmers(t, focus) {
    if (!ultra || !shoreDepth || !coastVisible()) { school = null; nextScan = -1; return; }
    // Never layer the old approximation on top of a real reef shoal.
    if (uniforms.uReefCount?.value > 0) return;
    const cx = Math.round(focus.x / 12) * 12, cz = Math.round(focus.z / 12) * 12;
    if (cx !== sx || cz !== sz || t >= nextScan || t < nextScan - 2) {
      sx = cx; sz = cz; nextScan = t + 1;
      const valid = school && Math.hypot(school[0] - focus.x, school[1] - focus.z) < 27
        && shoreDepth(school[0], school[1]) < -2 && shoreDepth(school[0], school[1]) > -8;
      if (!valid) {
        school = null;
        let best = Infinity;
        for (let dz = -24; dz <= 24; dz += 8) for (let dx = -24; dx <= 24; dx += 8) {
          const x = cx + dx, z = cz + dz, score = (focus.x - x) ** 2 + (focus.z - z) ** 2;
          if (score < 36 || score >= best || score > 28 ** 2) continue;
          const floor = shoreDepth(x, z);
          if (floor > -8 && floor < -2) { school = [x, z]; best = score; }
        }
      }
    }
    if (!school) return;
    for (let i = 0; i < MAX_CLEARWATER_FISH; ++i) {
      const angle = t * 0.42 + i * 0.23 * MARINE_SCALE;
      const radius = 3.2 + (i % 3) * 0.55;
      const x = school[0] + Math.cos(angle) * radius, z = school[1] + Math.sin(angle) * radius;
      const y = waveHeight(x, z, t) - 1.12 - (i % 3) * 0.23 + Math.sin(t * 0.9 + i) * 0.15;
      const dx=-Math.sin(angle)*.46*MARINE_SCALE,dz=Math.cos(angle)*.46*MARINE_SCALE;
      if (y - Math.max(shoreDepth(x,z),shoreDepth(x+dx,z+dz),shoreDepth(x-dx,z-dz)) > .38*MARINE_SCALE) addSwimmer(x,y,z,-angle);
    }
  }
  function bindCoast(root, uv, fm, groundAt = null, riverToWorld = null) {
    const frame = uniforms.uRiverFrame.value;
    frame.set(0,0,0,0);
    if (riverToWorld) {
      const [x,z]=riverToWorld(RIVER_END_X,-60), [x1,z1]=riverToWorld(RIVER_END_X+1,-60);
      frame.set(x,z,x1-x,z1-z);
    }
    if (ultra) { shoreDepth = groundAt; coastVisible = () => root.visible; }
    uniforms.uCoastUV.value.copy(uv);
    // Work in terrain UVs so the same cut follows the harbor translation
    // and the island review camera. An unbound sea has no hole.
    let basin;
    const coast=fm.CO,C=coast?.SWIM_COVE,terrain=fm.TERRAIN;
    const pool=root.getObjectByName?.('cove_water');
    if(pool && C && terrain?.G){
      const {G,NX,NZ,X0,Z0}=terrain, w=G*(NX+1), h=G*(NZ+1);
      const [cx,cz]=coast.t2w(C.lx,C.lz);
      const values=[(cx-X0+G*.5)/w,(cz-Z0+G*.5)/h,w/C.az,h/C.ax];
      basin='vec4('+values.map(x=>x.toFixed(10)).join(',')+')';
      const u=pool.material?.uniforms;
      for(const key of ['uSun','uSunColor','uSkyHorizon','uSkyZenith','uStorm'])
        if(u?.[key])u[key]=uniforms[key];
    }
    const defines=mesh.material.defines;
    if(defines.SWIM_BASIN!==basin){
      if(basin)defines.SWIM_BASIN=basin;
      else delete defines.SWIM_BASIN;
      mesh.material.needsUpdate=true;
    }
    let revision = -1;
    mesh.onBeforeRender = () => {
      uniforms.uHarbor.value = root.visible;
      const previous=uniforms.uCoast.value, nextRevision=fm.TERRAIN.rev;
      if (!root.visible || (previous && revision===nextRevision)) return;
      // Publish a new coast map only when ready. A missing first texture or
      // interrupted rebuild must be retried even when the revision is unchanged.
      const next=fm.heightTexture();
      if (!next) return;
      uniforms.uCoast.value=next;
      revision=nextRevision;
      if (previous!==next) previous?.dispose();
    };
  }
  function setReefSchool(poses, count, x = 0, z = 0) {
    if (!harborClarity) return;
    const n = Math.min(count|0,MAX_REEF_FISH);
    uniforms.uReefCount.value = n;
    if (!n) return;
    let X=0,Y=0,Z=0, rad2=0, span=0;
    for(let i=0;i<n;i++){const p=i*5;X+=poses[p];Y+=poses[p+1];Z+=poses[p+2];}
    X/=n;Y/=n;Z/=n;
    for (let i=0;i<n;i++) {
      const p=i*5;
      uniforms.uReefFish.value[i].set(poses[p],poses[p+1],poses[p+2],poses[p+3]);
      rad2=Math.max(rad2,(poses[p]-X)**2+(poses[p+2]-Z)**2);
      span=Math.max(span,Math.abs(poses[p+1]-Y));
      const yaw=poses[p+3], sway=Math.sin(uniforms.uTime.value*8+i*1.9-2.48)*.115;
      uniforms.uReefBearing.value[i].set(Math.sin(yaw),Math.cos(yaw),1/poses[p+4],sway);
    }
    uniforms.uReefCenter.value.set(X,Y,Z,Math.sqrt(rad2)+.58*MARINE_SCALE);
    uniforms.uReefDepthSpan.value=span;
  }
  function addSwimmer(x, y, z, heading) {
    if (!ultra || uniforms.uFishCount.value >= MAX_CLEARWATER_FISH) return;
    uniforms.uFish.value[uniforms.uFishCount.value++].set(x, y, z, heading);
  }
  function clearSwimmers() { if (ultra) uniforms.uFishCount.value = 0; }
  let dolphinScore=Infinity;
  function clearDolphin() { dolphinScore=Infinity; uniforms.uDolphin.value.w=0; }
  function addDolphin(x,y,z,heading,scale,score) {
    if(!Number.isFinite(score) || score>=dolphinScore || scale<=0)return;
    dolphinScore=score;
    uniforms.uDolphin.value.set(x,y,z,scale);
    uniforms.uDolphinDir.value.set(Math.sin(heading),Math.cos(heading));
  }
  return { mesh, uniforms, addSplash, clearSplashes, bindCoast, addSwimmer, clearSwimmers, updateShoreSwimmers, addDolphin, clearDolphin, ...(harborClarity ? { setReefSchool } : {}) };
}

// The sky and the back of the water use the same Snell window. Evaluate it
// at the ray's intersection with the local mean surface, in world space.
// This keeps both layers aligned as the eye rolls or moves between waves.
export const DIVE_WINDOW = /* glsl */`
  uniform vec4 uDiveWindow; // camera depth, ripple strength, extinction scale, wave clock
  uniform vec3 uDiveTint;
  vec3 diveNormal(vec3 ray) {
    float t = uDiveWindow.w;
    vec2 p = cameraPosition.xz + ray.xz * (uDiveWindow.x / max(.32, ray.y));
    vec2 longWave = sin(mat2(.72,-.39,.41,.95)*p + vec2(-.96,.87)*t);
    vec2 chop = sin(mat2(2.8,1.68,-1.15,3.15)*p + longWave.yx*1.4 + vec2(1.53,-1.94)*t);
    vec2 fine = sin(mat2(7.8,-5.34,4.32,9.18)*p + 2.1*chop.yx + vec2(-3.2,2.64)*t);
    float resolve = 1.-smoothstep(14.,33.,uDiveWindow.x/max(.32,ray.y));
    vec2 slope = .054*longWave + .039*chop + .022*fine*resolve;
    return normalize(vec3(slope.x*uDiveWindow.y, 1., slope.y*uDiveWindow.y));
  }
  float diveAperture(float incidence) {
    // cos(asin(1/1.333)) ~= .661. Unresolved wavelets soften the boundary.
    return smoothstep(.614, .733, incidence);
  }
`;

// [v343] AAA Caribbean sky: sunny day + sunrise/sunset Mie glow + starry night + moon, storm-blended.
// Procedural FBM clouds + star cells in ONE dome shader (zero textures, zero extra draws). Driven by js/skyCycle.js.
export const SKY_R = 6500;
export function createSky(stormLook = false) {
  const geo = new THREE.SphereGeometry(SKY_R, 48, 24); // [v348] 1000 -> 6500 m: well past the sea's horizon skirt (camera.far 9000)
  const uniforms = {
    uTime: { value: 0 }, uFlash: { value: 0 }, uFogColor: { value: FOG_COLOR.clone() },
    uBolt: { value: new THREE.Vector3(0, 0, 1) }, uStorm: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.45, 0.55, 0.7).normalize() },
    uMoonDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
    uZenith: { value: new THREE.Color(0.18, 0.42, 0.78) },
    uMid: { value: new THREE.Color(0.38, 0.62, 0.92) },
    uHorizon: { value: new THREE.Color(0.72, 0.86, 0.94) },
    uSunColor: { value: new THREE.Color(1.0, 0.92, 0.78) },
    uSunVis: { value: 1 }, uMoonVis: { value: 0 }, uHarvest: { value: 0 }, uFlight: { value: 0 }, uStarVis: { value: 0 },
    ...(stormLook ? {uTempestLight:{value:new THREE.Vector4(-.52,.35,.79,1.)}} : {}),
    uCloudWarm: { value: 0 }, uGolden: { value: 0 },
    uDiveWindow: { value: new THREE.Vector4(0,0,0,0) }, uDiveTint: { value: new THREE.Color() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    defines: stormLook ? { TEMPEST_FILM: 1 } : {},
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uFlash; uniform vec3 uFogColor; uniform vec3 uBolt; uniform float uStorm;
      uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uHorizon;
      uniform vec3 uSunColor; uniform float uSunVis; uniform float uMoonVis; uniform float uHarvest; uniform float uFlight; uniform float uStarVis;
      uniform float uCloudWarm; uniform float uGolden;
      varying vec3 vDir;
      ${DIVE_WINDOW}
      ${stormLook ? 'uniform vec4 uTempestLight;\n' + TEMPEST_LIGHT : ''}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        float through = 1., path = 0.;
        if (uDiveWindow.x > 0.) {
          // Skip cloud and star work outside the window, including the whole
          // lower sky. The scene clear color there is the underwater fog.
          if (d.y < .32) discard;
          vec3 n = diveNormal(d);
          float incidence = dot(n,d);
          through = diveAperture(incidence);
          if (through <= 0.) discard;
          path = uDiveWindow.x * uDiveWindow.z / d.y;
          // Trace from water into air. Clamp the radical across the soft
          // critical-angle band so grazing samples never normalize zero.
          vec3 tangent = 1.333*(d - incidence*n);
          d = normalize(tangent + n*sqrt(max(.001,1.-dot(tangent,tangent))));
        }
        float y = d.y;
        float y01 = max(y, 0.0);
        // --- base atmosphere gradient (zenith → mid → horizon), live from skyCycle
        float hMix = pow(1.0 - y01, 2.2); // thinner horizon haze — more blue mid-sky
        float mMix = pow(y01, 0.35);
        vec3 col = mix(uHorizon, uMid, clamp(1.0 - hMix * 0.85, 0.0, 1.0));
        col = mix(col, uZenith, mMix * (1.0 - hMix * 0.2));
        // Preserve the lowest atmosphere exactly at the sea join. Above it,
        // separate a small bright solar sector from the cool opposite sky.
        vec3 flatD = normalize(vec3(d.x, 0.001, d.z));
        vec3 sunFlat = normalize(vec3(uSunDir.x, 0.001, uSunDir.z));
        float sunAz = max(dot(flatD, sunFlat), 0.0);
        float antiAz = max(dot(flatD, -sunFlat), 0.0);
        float horizonBand = exp(-y01 * 10.0);
        float graded = smoothstep(0.025, 0.125, y);
        vec3 oldGlow = uSunColor * vec3(1.0, 0.55, 0.25) * pow(sunAz, 3.0) * horizonBand * uGolden * 0.85 * uSunVis
                     + vec3(0.55, 0.35, 0.55) * pow(antiAz, 2.0) * horizonBand * uGolden * 0.35;
        vec3 newGlow = vec3(0.76, 0.43, 0.24) * pow(sunAz, 6.0) * exp(-y01 * 8.0) * uGolden * 0.63 * uSunVis
                     + vec3(0.21, 0.20, 0.29) * pow(antiAz, 4.0) * horizonBand * uGolden * 0.21;
        col += mix(oldGlow, newGlow, graded);
        float luminance = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 duskAir = luminance * vec3(0.83, 0.97, 1.08);
        col = mix(col, duskAir, graded * uGolden * (0.22 + 0.20 * (1.0 - sunAz)));

        // --- sun disc + Mie corona, bright close to the sun instead of a broad rim
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float disc = smoothstep(0.9994, 0.99985, sunDot);
        float oldCorona = pow(sunDot, 48.0) * 0.40 + pow(sunDot, 12.0) * 0.12 + pow(sunDot, 4.0) * 0.04;
        float corona = mix(oldCorona, pow(sunDot, 59.0) * 0.37 + pow(sunDot, 18.0) * 0.078, graded);
        col += uSunColor * (disc * 3.0 + corona * 0.9) * uSunVis * (1.0 - uStorm * 0.85);

        // --- moon disc + soft lunar halo
        float moonDot = max(dot(d, normalize(uMoonDir)), 0.0);
        float moonDisc = smoothstep(0.9975 - .0035*uHarvest, 0.9994 - .0028*uHarvest, moonDot);
        float moonHalo = pow(moonDot, 48.0) * 0.40 + pow(moonDot, 12.0) * 0.08; // [v393] BANKSY 'do same with moon glare': tighter, dimmer halo (was 28/5 @ .65/.22)
        col += mix(vec3(0.85, 0.90, 1.0),vec3(1.,.185,.038),uHarvest) * (moonDisc * 2.4 + moonHalo * 0.8) * uMoonVis * (1.0 - uStorm);

        // Two perspective decks. Four density octaves for the clustered
        // cumulus, two coarse samples toward the sun for self-shadow, two
        // elongated high-cloud samples. No textures, ray march or extra pass.
        vec2 uv = d.xz / (y01 + 0.20) * 2.65 + vec2(19.7, 7.1) - vec2(0.012, 0.0055) * uTime;
        float mass = noise(uv) * 0.53 + noise(uv * 2.03 + 4.1) * 0.27;
        float c = mass + noise(uv * 4.1 + 11.8) * 0.127 + noise(uv * 8.13 - 3.7) * 0.073;
        float cover = mix(0.565, 0.36, uStorm);
        float s1 = smoothstep(cover - 0.023, cover + 0.084, c);
        float core = smoothstep(cover + 0.04, cover + 0.24, c);

        vec2 ray = uSunDir.xz * (0.19 + y01 * 0.25) + vec2(0.037, -0.018);
        float ahead = noise(uv + ray) * 0.53 + noise((uv + ray) * 2.03 + 4.1) * 0.27;
        float facing = smoothstep(-0.025, 0.119, mass - ahead + 0.02);
        float night = clamp(uStarVis, 0.0, 1.0);
        float dayW = clamp(uSunVis, 0.0, 1.0);
        vec3 shadow = mix(vec3(0.038, 0.061, 0.112), vec3(0.27, 0.35, 0.45), dayW);
        vec3 lit = mix(vec3(0.15, 0.22, 0.33), vec3(0.96, 0.94, 0.88), dayW);
        shadow = mix(shadow, vec3(0.055, 0.073, 0.10), uStorm * 0.90);
        lit = mix(lit, vec3(0.26, 0.32, 0.39), uStorm * 0.86);
        float lightSide = clamp(facing * 0.70 + (1.0 - core) * 0.21 + 0.10, 0.0, 1.0);
        vec3 cloud = mix(shadow, lit, lightSide);
        float rimLight = facing * (1.0 - core) * pow(sunAz, 2.0) * dayW * uCloudWarm * (1.0 - uStorm);
        cloud = mix(cloud, vec3(0.94, 0.63, 0.45), rimLight * 0.42);

        // High thin bands flatten toward the horizon and drift at a distinct
        // rate. Atmosphere eats their contrast long before the sea edge.
        vec2 highUV = vec2(d.x * 0.86 + d.z * 0.5, d.z * 0.86 - d.x * 0.5) / (y01 + 0.18);
        highUV = highUV * vec2(1.8, 5.4) + vec2(36.1, -27.0) + vec2(-0.004, 0.002) * uTime;
        float ribbons = 0.73 * noise(highUV) + 0.27 * noise(highUV * 2.17 + 8.5);
        float air = smoothstep(0.027, 0.116, y);
        float veil = smoothstep(0.56, 0.81, ribbons) * air * dayW * (1.0 - uStorm) * 0.23;
        col = mix(col, mix(vec3(0.74, 0.82, 0.87), vec3(0.92, 0.69, 0.53), uCloudWarm * sunAz), veil);
        float cloudAmt = s1 * air * mix(mix(0.85, 0.14, night), 0.98, uStorm);
        col = mix(col, cloud, cloudAmt);
        #ifdef TEMPEST_FILM
        float stormLens = smoothstep(.43,.79,uStorm);
        if (stormLens > .002 && y > 0.0) {
          // Reuse the exact existing storm cloud samples. The directional
          // lighter gap lines up with the water's reflection; no new samples.
          vec3 opening = uTempestLight.xyz;
          float width = smoothstep(.70,.98,max(dot(d,opening),0.0));
          float crack = width * mix(.35,1.0,1.0-core) * (.64+.36*facing);
          vec3 overcast = mix(vec3(.036,.052,.067),vec3(.123,.143,.158),lightSide*.76+(1.0-core)*.13);
          vec3 litVent = vec3(.29,.33,.37) * crack;
          float belt = 1.0-smoothstep(.012,.25,y01);
          float daylight = uTempestLight.w;
          vec3 tempest = mix((overcast+litVent)*daylight,tempestAir(uFogColor)+litVent*.52*daylight,belt*.74);
          // Blend gently at the existing sea/sky join, with no dark line.
          col = mix(col,tempest,stormLens*smoothstep(.002,.065,y01)*.93);
          vec3 waterHorizon = tempestHorizon(uHorizon,uFogColor,stormLens);
          col = mix(col,waterHorizon,(1.0-smoothstep(.002,.080,y01))*stormLens);
        }
        #endif

        // --- [v345] cubed-sphere 2D cell starfield (multi-pixel heroes — no 3D lattice sub-pixel miss)
        // Twilight's scattered light swamps the stars while the disc is up.
        float twilight = 1.0 - smoothstep(-0.19, 0.010, uSunDir.y);
        float starGate = uStarVis * twilight * (1.0 - cloudAmt * 0.95) * smoothstep(0.01, 0.09, y01);
        starGate *= mix(1.,.45*smoothstep(.03,.27,y01),uFlight*smoothstep(65.,310.,cameraPosition.y));
        // Suppress sub-pixel star glitter through moving water. Moon and
        // twilight radiance still come from the shared atmosphere above.
        if (uDiveWindow.x > 0.) starGate *= .14*exp(-.46*path);
        if (starGate > 0.001) {
          // cube-map face UV from largest abs axis (uniform density, zero pole pinch)
          vec3 ad = abs(d);
          vec2 fuv; float face;
          if (ad.x >= ad.y && ad.x >= ad.z) { fuv = vec2(d.z, d.y) / max(ad.x, 1e-6); face = d.x >= 0.0 ? 0.0 : 1.0; }
          else if (ad.y >= ad.x && ad.y >= ad.z) { fuv = vec2(d.x, d.z) / max(ad.y, 1e-6); face = d.y >= 0.0 ? 2.0 : 3.0; }
          else { fuv = vec2(d.x, d.y) / max(ad.z, 1e-6); face = d.z >= 0.0 ? 4.0 : 5.0; }
          fuv = fuv * 0.5 + 0.5;
          // tier helper: N density, pKeep occupancy, soft radius + gain
          // Tier 1 heroes
          {
            float N = 26.0; vec2 suv = fuv * N; vec2 cell = floor(suv);
            float h1 = hash(cell + vec2(face * 19.0, 3.1)); float h2 = hash(cell + vec2(face * 41.0, 7.7));
            float h3 = hash(cell + vec2(face * 73.0, 11.3));
            if (h3 < 0.12) {
              vec2 ctr = cell + vec2(0.22 + 0.56 * h1, 0.22 + 0.56 * h2);
              float dist = length(suv - ctr);
              float tw = 0.72 + 0.28 * sin(uTime * (1.8 + h1 * 4.5) + h2 * 20.0);
              vec3 sc = mix(vec3(1.0, 0.94, 0.78), mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 1.0, 1.0), fract(h2 * 9.0)), fract(h1 * 13.0));
              float core = smoothstep(0.12, 0.012, dist) * 5.2;
              float glow = exp(-dist * 14.0) * 0.55;
              col += sc * (core + glow) * tw * starGate;
            }
          }
          // Tier 2 medium
          {
            float N = 52.0; vec2 suv = fuv * N; vec2 cell = floor(suv);
            float h1 = hash(cell + vec2(face * 23.0, 5.5)); float h2 = hash(cell + vec2(face * 47.0, 9.9));
            float h3 = hash(cell + vec2(face * 89.0, 15.1));
            if (h3 < 0.18) {
              vec2 ctr = cell + vec2(0.22 + 0.56 * h1, 0.22 + 0.56 * h2);
              float dist = length(suv - ctr);
              float tw = 0.75 + 0.25 * sin(uTime * (2.2 + h2 * 3.5) + h1 * 14.0);
              vec3 sc = mix(vec3(0.85, 0.9, 1.0), vec3(1.0, 0.95, 0.82), fract(h1 * 7.0));
              col += sc * smoothstep(0.14, 0.02, dist) * 2.8 * tw * starGate;
            }
          }
          // Tier 3 fine dust
          {
            float N = 95.0; vec2 suv = fuv * N; vec2 cell = floor(suv);
            float h1 = hash(cell + vec2(face * 29.0, 2.2)); float h2 = hash(cell + vec2(face * 61.0, 8.4));
            float h3 = hash(cell + vec2(face * 97.0, 12.6));
            if (h3 < 0.22) {
              vec2 ctr = cell + vec2(0.22 + 0.56 * h1, 0.22 + 0.56 * h2);
              float dist = length(suv - ctr);
              col += vec3(0.82, 0.88, 1.0) * smoothstep(0.22, 0.04, dist) * 1.3 * starGate;
            }
          }
          // richer Milky Way band
          vec2 mwd = d.xz; float mwl = length(mwd); mwd = mwl > 1e-4 ? mwd / mwl : vec2(0.6, 0.8);
          float mw = exp(-pow(d.y * 1.8 - 0.15, 2.0) * 2.5) * exp(-pow(dot(mwd, vec2(0.6, 0.8)), 2.0) * 1.2);
          float mwN = fbm(d.xz * 6.0 + d.y * 3.0);
          col += vec3(0.55, 0.6, 0.85) * mw * mwN * starGate * 0.75;
        }

        // lightning flash (storm)
        float near = pow(max(dot(d, normalize(uBolt)), 0.0), 6.0);
        col += uFlash * vec3(0.5, 0.58, 0.8) * (0.25 + c * 0.6 + near * 2.0 * s1) * uStorm;

        // below horizon: fog/sea color
        if (y < 0.0 || (uFlight > 0. && y < .055)) {
          float down = smoothstep(0.,.15,-y);
          vec3 lowerHorizon=uHorizon;
          #ifdef TEMPEST_FILM
          lowerHorizon=tempestHorizon(lowerHorizon,uFogColor,stormLens);
          #endif
          // Ease the gradient and solar glow into the sea haze from
          // above. A hard cutoff is especially visible from altitude.
          col = mix(mix(lowerHorizon,uFogColor,down),col,smoothstep(0.,.055,y));
        }
        if (uDiveWindow.x > 0.) {
          vec3 transmission = exp(-vec3(.092,.030,.022)*path);
          col = mix(uDiveTint, col, through*transmission);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  function updateTempestLight(t) {
    if (!stormLook) return;
    const sun=uniforms.uSunDir.value, h=Math.hypot(sun.x+.0001,sun.z+.0002);
    const sx=(sun.x+.0001)/Math.max(h,1e-6), sz=(sun.z+.0002)/Math.max(h,1e-6);
    const cross=.26+.11*Math.sin(t*.048), x=sx-sz*cross, z=sz+sx*cross;
    const n=Math.hypot(x,.35,z), y=Math.max(0,Math.min(1,(sun.y+.20)/.33));
    uniforms.uTempestLight.value.set(x/n,.35/n,z/n,.57+.43*y*y*(3-2*y));
  }
  return { mesh, uniforms, updateTempestLight };
}

// Jagged lightning bolt ribbon placed far off when lightning strikes (HDR so it blooms on high).
export function createBolt() {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.8, 3.4), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = -0.5;
  function strike(cam, yawHint = Math.random() * 6.28) {
    const pts = []; let x = 0, y = 260;
    while (y > 0) { pts.push([x, y]); y -= 18 + Math.random() * 26; x += (Math.random() - 0.5) * 40; }
    pts.push([x, -5]);
    const pos = [], idx = [];
    pts.forEach(([px, py], i) => { const w = 4.5 * (1 - i / pts.length) + 1.2; pos.push(px - w, py, 0, px + w, py, 0); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    // a side fork
    const k = Math.floor(pts.length * 0.4), b = pos.length / 3; let [fx, fy] = pts[k];
    for (let i = 0; i < 4; i++) { const w = 1.5 - i * 0.3; pos.push(fx - w, fy, 0, fx + w, fy, 0); if (i) { const a = b + (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } fx += 14 + Math.random() * 10; fy -= 20 + Math.random() * 10; }
    mesh.geometry.dispose();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    mesh.geometry = g;
    const dist = 520;
    mesh.position.set(cam.x + Math.sin(yawHint) * dist, 0, cam.z + Math.cos(yawHint) * dist);
    mesh.lookAt(cam.x, 0, cam.z);
    mesh.visible = true;
    return new THREE.Vector3(Math.sin(yawHint), 0.25, Math.cos(yawHint)).normalize();
  }
  return { mesh, strike };
}

// GPU rain: streaks wrap in a box around the camera.
export function createRain(count) {
  const box = new THREE.Vector3(140, 70, 140);
  const pos = new Float32Array(count * 2 * 3), end = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = Math.random() * box.x, y = Math.random() * box.y, z = Math.random() * box.z;
    for (let j = 0; j < 2; j++) { pos.set([x, y, z], (i * 2 + j) * 3); end[i * 2 + j] = j; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const uniforms = { ...makeRoofUniforms(), uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: box }, uFlash: { value: 0 }, uAlpha: { value: 0.28 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime; uniform vec3 uCam; uniform vec3 uBox; attribute float aEnd; varying float vA; varying vec3 vRainP;
      void main(){
        float drop = fract(position.x*4.23 + position.z*1.87);
        float gust = sin(uTime*0.84);
        vec3 vel = vec3(-6.0,-36.0-12.0*drop,3.0);
        vec3 p = position + vel * uTime;
        p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;
        p.x += gust*2.6;
        p -= (vel+vec3(2.18*cos(uTime*0.84),0.,0.))*(0.018+0.021*drop)*aEnd;
        vA = aEnd; vRainP = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float uFlash; uniform float uAlpha; varying float vA; varying vec3 vRainP;
      ${roofGLSL}
      void main(){ if(underRoof(vRainP))discard; gl_FragColor = vec4(vec3(0.7,0.78,0.85) + uFlash, uAlpha * (1.0 - vA * 0.6)); }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  return { mesh: lines, uniforms };
}

// World-space flakes wrap around the camera, even when sailing at full speed.
export function createSnow(count) {
  const geo = new THREE.BufferGeometry();
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const uniforms = { ...makeRoofUniforms(), uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const mesh = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime;
      uniform vec3 uCam;
      varying float alpha;
      varying float glint;
      ${roofGLSL}
      void main(){
        vec3 span = vec3(44.,26.,44.);
        float seed = position.z * 63.;
        // Fine powder and slower, tumbling clusters share the same roof mask.
        float flake=fract(seed*4.72+position.y*9.);
        glint=smoothstep(.73,1.,cos(seed*4.+uTime*(1.5+flake)));
        vec3 p = position * span;
        p += vec3(0.52*uTime + sin(uTime+seed), -(.86+position.x+flake*.35)*uTime, 0.55*cos(seed+uTime*0.8));
        p.xz+=vec2(.49,.31)*sin(uTime*.49+position.y*8.);
        p = mod(p-uCam+span*0.5,span)-span*0.5;
        vec3 wp=p+uCam;
        if(underRoof(wp)){alpha=0.;gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);return;}
        vec4 mv = viewMatrix * vec4(wp,1.);
        float d = length(p);
        alpha = smoothstep(0.6,2.,d)*(1.-smoothstep(13.,22.,d))*(1.-smoothstep(10.,13.,abs(p.y)));
        gl_PointSize = clamp((23.+position.y*25.+flake*23.)/max(1.,d),1.2,10.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float alpha;
      varying float glint;
      void main(){
        float r=length(gl_PointCoord-.5);
        vec3 tint=mix(vec3(.84,.93,1.),vec3(1.,.98,.91),glint);
        gl_FragColor=vec4(tint,alpha*(.76+.24*glint)*(1.-smoothstep(.10,.5,r)));
      }`
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

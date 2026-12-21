import { courtGroundMaps } from './courtFinish.js';
import { HARBOR_SURFACE_ON, HARBOR_SURFACE_GLSL } from './harborTerrainLook.js';
import { gfxFlags } from '../phoneMode.js';
import { shadeGround } from './ground.js';
import { seabedUniforms, DIVE_FLOOR_VERTEX, DIVE_FLOOR_ASSIGN, DIVE_FLOOR_DECL, diveFloorLight } from '../dive/seabedLight.js';
// [Raul] PUMPFUN PIRATES island "look" pass (BANKSY: legit-game quality, cohesive with the toon ships + pirates).
// - Surface detail: 8 tiling hand-painted-style layers generated once at load into ONE RG8 DataArrayTexture (13 layers) (R = albedo
//   detail, G = height), mipmapped. No downloads, no asset files. High 512 px (~5.6 MB GPU), Low 256 px (~1.4 MB).
//   Layers: 0 sand ripples, 1 grass, 2 wood grain, 3 rock, 4 roof tiles, 5 palm bark, 6 leaf veins, 7 plaster.
// - Per-vertex material id (aMat, set by kit.js from the palette) picks the layer; triplanar in island space.
//   Terrain (aMat 1) splat-blends sand <-> grass by the vertex colour + height, with a darker wet band at the waterline.
// - High: bump-from-height normals (derivative perturbation), a soft 6-step toon ramp, warm rim light.
//   Low: half-res layers, albedo detail only (no bump, no rim, no extra passes).
import * as THREE from 'three';
import { SWAY_DECL, SWAY_BODY } from './kit.js';
import { LIB_U, LIB_FDECL } from './libTex.js';   // [Timothy] the shared material library (aMat 21..32 + the town's man-made layers)

// ---------- tileable procedural layers ----------
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, P, s) { // periodic value noise, period P cells
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const m = (a) => ((a % P) + P) % P;
  const a = hash(m(xi), m(yi), s), b = hash(m(xi + 1), m(yi), s), c = hash(m(xi), m(yi + 1), s), d = hash(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, P, s, o = 4) { let t = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { t += a * vnoise(x * f, y * f, P * f, s + i * 17); a *= 0.5; f *= 2; } return t / 0.9375; }
function vor(u, v, P, s) { const x = u * P, y = v * P, ci = Math.floor(x), cj = Math.floor(y); let f1 = 9, f2 = 9, id = 0; // periodic voronoi
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const i = ci + di, j = cj + dj, mi = ((i % P) + P) % P, mj = ((j % P) + P) % P, px = i + 0.15 + 0.7 * hash(mi, mj, s), py = j + 0.15 + 0.7 * hash(mj, mi, s + 1), d = Math.hypot(x - px, y - py);
    if (d < f1) { f2 = f1; f1 = d; id = hash(mi, mj, s + 2); } else if (d < f2) f2 = d; }
  return { f1, f2, id }; }
// Bilinearly interpolated, tileable terrain noise. Power-of-two periods
// avoid the positive-modulo loops of the generic prop atlas baker.
function groundNoise(x,y,period,seed) {
  const i=Math.floor(x),j=Math.floor(y),m=period-1;
  const tx=x-i,ty=y-j,u=tx*tx*(3-2*tx),v=ty*ty*(3-2*ty);
  const a=hash(i&m,j&m,seed),b=hash((i+1)&m,j&m,seed);
  const c=hash(i&m,(j+1)&m,seed),d=hash((i+1)&m,(j+1)&m,seed);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
const sat = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LAYERS = [
  (u,v) => {
    // Wind leaves intermittent shallow ripples and small shell/silt flecks.
    // Underlying tonal patches are wider than the ripple lanes, no squares.
    const patch=.72*groundNoise(u*4,v*4,4,1)+.28*groundNoise(u*16,v*16,16,2);
    const drift=.71*groundNoise((u+v)*8,v*8,8,3)+.29*groundNoise(u*16,v*16,16,4);
    const crest=.5+.5*Math.sin((v*8+u*2+drift*1.52)*Math.PI*2);
    const e=smooth(.43,.70,patch), g=hash((u*509)|0,(v*503)|0,3);
    const lip=smooth(.48,.91,crest), shell=smooth(.94,.998,g);
    return [.44+.18*patch+e*(.29*lip-.08)+.21*(g-.5)+.034*shell,
            .40+.15*patch+.19*lip*e+.085*(g-.5)];
  }, // sand
  (u,v) => {
    // Soft, irregular thatch with two crossing directions of blade flecks.
    // No cell borders: clumps and blades are continuous and tile seamlessly.
    const wind=groundNoise(u*8,v*8,8,4)-.5;
    const tuft=smooth(.22,.78,groundNoise((u+v)*8+wind,.8*wind+(v-u)*8,8,5));
    const a=groundNoise((u+v)*64+wind*1.5,v*16,16,6);
    const b=groundNoise((u-v)*96,(u+v)*32+wind,32,54);
    const fleck=smooth(.53,.87,a*.56+b*.44), shade=.42+.19*tuft+.24*fleck;
    return [shade,.42+.17*tuft+.16*fleck];
  }, // grass / thatch
  (u, v) => { const w = fbm(u * 2, v * 8, 2, 7, 3); const gr = 0.5 + 0.5 * Math.sin((v * 22 + w * 3.0) * Math.PI * 2); const k = smooth(0.08, 0.0, Math.hypot(((u * 3) % 1) - 0.5, (((v * 2) + 0.3) % 1) - 0.5) - 0.05);
    return [0.5 + 0.3 * gr - 0.35 * k + 0.12 * (vnoise(u * 128, v * 4, 128, 8) - 0.5), 0.45 + 0.35 * gr - 0.4 * k]; },                          // wood grain + knots
  (u,v) => {
    // Natural rock has uneven patches of weathered minerals, not dark
    // contour lines around every hump (which tiled into connected loops).
    const body=.72*groundNoise(u*8,v*8,8,9)+.28*groundNoise((u-v)*16,(u+v)*16,16,11);
    const oxide=groundNoise((u+v)*16,(v-u)*16,16,10);
    const chips=groundNoise((u-v)*32,(u+v)*32,32,55);
    return [.35+.24*body+.15*oxide+.18*(chips-.5),
            .39+.26*body+.11*oxide+.116*(chips-.5)];
  }, // natural rock
  (u, v) => { const rows = 8, y = v * rows, row = Math.floor(y), x = u * rows * 0.75 + (row % 2) * 0.5, fx = x - Math.floor(x), fy = y - row;
    const sh = Math.sqrt(sat(1 - Math.pow(Math.abs(fx - 0.5) * 2, 2))) * smooth(0, 0.25, fy) * (1 - fy * 0.4);
    return [0.4 + 0.5 * sh + 0.1 * vnoise(u * 32, v * 32, 32, 11), 0.15 + 0.8 * sh]; },                                                            // scalloped roof tiles
  (u, v) => { const ring = Math.pow(0.5 + 0.5 * Math.sin(v * 12 * Math.PI * 2 + fbm(u * 4, v * 4, 4, 12) * 1.5), 3); const fib = vnoise(u * 48, v * 6, 48, 13);
    return [0.45 + 0.25 * fib - 0.3 * ring, 0.5 + 0.3 * fib - 0.45 * ring]; },                                                                     // palm bark rings
  (u, v) => { const vein = smooth(0.06, 0.0, Math.abs(((u * 6 + v * 3) % 1) - 0.5) - 0.42); const c = fbm(u * 4, v * 4, 4, 14);
    return [0.55 + 0.3 * c + 0.25 * vein, 0.4 + 0.3 * vein + 0.2 * c]; },                                                                          // leaf veins
  (u, v) => { const f = fbm(u * 3, v * 3, 3, 15, 5); const cr = smooth(0.025, 0.0, Math.abs(fbm(u * 2, v * 2, 2, 16) - 0.5));
    return [0.62 + 0.3 * f - 0.3 * cr, 0.5 + 0.3 * f - 0.4 * cr]; },                                                                              // plaster
  // [foot] on-foot island layers
  (u, v) => { const f = fbm(u * 4, v * 4, 4, 21); const c = vor(u, v, 10, 22), peb = smooth(0.32, 0.18, c.f1) * (c.id > 0.55 ? 1 : 0);
    return [0.45 + 0.35 * f + 0.3 * peb, 0.3 + 0.3 * f + 0.45 * peb]; },                                                                          // 8 dirt trail + pebbles
  (u,v) => {
    // Exposed slope and gorge layers: erosion / mineral streaks dissolve
    // into each other instead of horizontal mortar and rectangular blocks.
    const warp=groundNoise(u*4,v*4,4,31);
    const body=.69*warp+.31*groundNoise(u*8,v*8,8,23);
    const bedding=groundNoise((u+v)*16+warp*1.9,(v-u)*16+body*1.3,16,24);
    const sediment=groundNoise((u+v)*32,(v-u)*32,32,32);
    return [.33+.25*body+.22*bedding+.20*(sediment-.5),
            .34+.27*body+.20*bedding+.13*(sediment-.5)];
  }, // fractured natural cliff, not masonry
  (u,v) => {
    // Uneven stone setts with eroded joints instead of black outlines.
    const grit=vnoise(u*72,v*72,72,53);
    const c=vor(u+(grit-.5)*.025,v+(grit-.5)*.016,6,25);
    const edge=smooth(.022,.105,c.f2-c.f1), face=smooth(.79,.08,c.f1);
    return [.29+edge*(.17+.23*c.id+.13*face)+.19*(grit-.5),.18+edge*(.32+.27*face)+.15*grit];
  }, // cobbles
  (u, v) => { const rows = 6, y = v * rows, row = Math.floor(y), x = u * 3 + (row % 2) * 0.5, fx = x - Math.floor(x), fy = y - row, e = Math.min(fx, 1 - fx, fy * 0.5, (1 - fy) * 0.5), m = smooth(0.015, 0.05, e);
    const t = hash(Math.floor(x) % 3, row % rows, 26); return [(0.5 + 0.3 * t + 0.15 * fbm(u * 6, v * 6, 6, 27)) * (0.45 + 0.55 * m), m * (0.6 + 0.3 * fbm(u * 8, v * 8, 8, 28))]; }, // 11 dressed stone blocks
  (u, v) => { const wv = ((Math.floor(u * 64) + Math.floor(v * 64)) % 2) * 0.12, tw = 0.5 + 0.5 * Math.sin((u + v * 0.6) * 24 * Math.PI * 2);
    return [0.6 + wv + 0.15 * tw + 0.1 * fbm(u * 4, v * 4, 4, 29), 0.4 + 0.4 * tw]; },                                                           // 12 rope / cloth weave
];
const _tex = {};
export function detailTexture(low) {
  const S = low ? (gfxFlags.compact ? 128 : 256) : 512; if (_tex[S]) return _tex[S];
  const N = LAYERS.length, data = new Uint8Array(S * S * N * 2);
  for (let l = 0; l < N; l++) { const f = LAYERS[l], off = l * S * S * 2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [a, h] = f(x / S, y / S), i = off + (y * S + x) * 2; data[i] = 255 * sat(a); data[i + 1] = 255 * sat(h); } }
  const t = new THREE.DataArrayTexture(data, S, S, N);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = low ? 1 : 4; t.needsUpdate = true;
  t.userData.bytes = Math.round(S * S * N * 2 * 4 / 3);
  return (_tex[S] = t);
}
// soft 6-step toon ramp (linear between steps) for the island only
let _ramp = null;
export function softRamp() {
  if (_ramp) return _ramp;
  const v = [78, 112, 150, 196, 232, 255], d = new Uint8Array(v.length * 4); v.forEach((x, i) => d.set([x, x, x, 255], i * 4));
  _ramp = new THREE.DataTexture(d, v.length, 1, THREE.RGBAFormat); _ramp.minFilter = _ramp.magFilter = THREE.LinearFilter; _ramp.generateMipmaps = false; _ramp.needsUpdate = true;
  return _ramp;
}

// metres per texture tile, bump strength, per layer
const SCALE = [7, 5, 2.4, 4, 3.2, 1.6, 2.2, 3.5, 4, 9, 2.6, 3.2, 1.2], BUMP = [0.9, 0.7, 0.8, 1.4, 1.2, 1.0, 0.5, 0.6, 1.2, 1.6, 1.6, 1.4, 0.6];
export const NL = SCALE.length; // layer count (13); aMat 13 = on-foot terrain splat (aW0 / aW1 weights)
const DIVE_GARDEN_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('divegarden') !== '0';
const VERT_DECL = '\nattribute float aMat; varying float vMat; varying vec3 vOP; varying vec3 vON; attribute vec4 aW0; attribute vec4 aW1; varying vec4 vW0; varying vec4 vW1;\n';
const VERT_BODY = 'vMat = aMat; vOP = position; vON = normal; vW0 = aW0; vW1 = aW1;\n';
function fragDecl(low) {
  return `
uniform sampler2DArray uDetail; uniform float uScale[13]; uniform float uBump[13];
const int LIB_PL[12] = int[12](11, 11, 11, 7, 10, 2, 2, 2, 4, 3, 12, 12); // library layer -> procedural fallback (&plazatex=0 / not loaded)
${LIB_FDECL}
${HARBOR_SURFACE_ON ? HARBOR_SURFACE_GLSL : ''}
varying float vMat; varying vec3 vOP; varying vec3 vON; varying vec4 vW0; varying vec4 vW1;
vec2 isTri(int L, vec3 p, vec3 w) { float s = 1.0 / uScale[L]; float l = float(L);
  vec2 r = vec2(0.0);
  if (w.x > 0.01) r += texture(uDetail, vec3(p.zy * s, l)).rg * w.x;
  if (w.y > 0.01) r += texture(uDetail, vec3(p.xz * s, l)).rg * w.y;
  if (w.z > 0.01) r += texture(uDetail, vec3(p.xy * s, l)).rg * w.z;
  return r; }
`;
}
// [nature kit] cut-out cards (aMat 14): the Blender card sheet (palm fronds, leaf clusters, fern, vine) through aCardUv
const CARD_VDECL = '\nattribute vec2 aCardUv; varying vec2 vCUv;\n', CARD_FDECL = '\nuniform sampler2D uCards; varying vec2 vCUv;\n';
// Desktop experiment. Use the native ocean step and current snapped origin to
// reconstruct the same triangle at the shoreline, including past crest samples.
const SHORE_SWASH_FRAG = `
varying vec3 vSwashWorld;
uniform float uSwashStep, uSwashClock, uSwashStorm;
uniform vec3 uSwashOrigin;
uniform mat3 uSwashCove;
uniform vec4 uSwashWaves[4], uSwashC[4], uSwashS[4], uSwashLast[4];
vec4 swashHistory(vec2 world) {
  vec2 cell=(world-uSwashOrigin.xz)/uSwashStep, f=fract(cell);
  float hi=step(1.0,f.x+f.y), dir=1.0-2.0*hi;
  vec2 origin=(floor(cell)+vec2(hi))*uSwashStep+uSwashOrigin.xz;
  vec2 e=mix(f,1.0-f,hi);
  vec4 h=vec4(0.0);
  for(int i=0;i<4;i++){
    vec4 w=uSwashWaves[i], c=uSwashC[i], s=uSwashS[i], l=uSwashLast[i];
    float phase=w.w*dot(w.xy,origin)-sqrt(9.8*w.w)*uSwashClock;
    float sn=sin(phase), cs=cos(phase), C=1.0-e.x-e.y+dot(e,c.xy), S=dir*dot(e,s.xy);
    float im=sn*C+cs*S, re=cs*C-sn*S;
    h+=w.z*vec4(im,im*c.z+re*s.z,im*c.w+re*s.w,im*l.x+re*l.y);
  }
  return h;
}
`;
const SHORE_SWASH_COLOR = `
      vec2 cove=(uSwashCove*vec3(vSwashWorld.xz,1.0)).xy;
      float reach=(1.0-smoothstep(39.0,88.0,distance(cameraPosition,vSwashWorld)))
        *(1.0-smoothstep(2.67,3.05,vSwashWorld.y))
        *smoothstep(.47,.79,normalize(vON).y)
        *smoothstep(1.90,2.15,dot(cove,cove));
      if(reach>.003) {
        vec4 h=swashHistory(vSwashWorld.xz);
        vec2 pS=vOP.xz;
        float advance=smoothstep(-.015,.43,h.x-h.y);
        float pastAdvance=smoothstep(-.015,.45,h.y-h.z);
        float tideBreak=.074*sin(pS.y*.21+pS.x*.063)+.035*sin(pS.y*.44-pS.x*.13);
        float rush=(.22+.37*advance+.16*uSwashStorm)*(1.0+.21*sin(.085*pS.y+.053*pS.x));
        float currentLip=h.x+rush+tideBreak;
        // Attenuate older reaches instead of resetting the dark sand to dry
        // wherever the geometric ocean surface has already withdrawn.
        float ghost=max(h.y+.13+.32*pastAdvance, max(h.z+.08,h.w-.19));
        float dampTop=clamp(max(currentLip-.06,ghost),h.x,h.x+1.15);
        float emerged=smoothstep(-.11,.09,vSwashWorld.y-h.x);
        float retained=(1.0-smoothstep(-.06,.21,vSwashWorld.y-dampTop))*emerged;
        float swashActive=reach*shoreSand;
        float damp=retained*swashActive;
        diffuseColor.rgb*=mix(vec3(1.0),vec3(.52,.575,.595),damp);
        d.y=mix(d.y,.50,damp*.64);
        // A continuous broken leading lip advances with the wave. A much
        // thinner lattice follows the retreat and fades into the dark film.
        float irregular=.51+.23*sin(pS.y*.73-pS.x*.31+.52*sin(pS.x*.21))
          +.15*sin(pS.x*1.39+pS.y*.58+uSwashClock*.29);
        float edge=(1.0-smoothstep(.025,.18,abs(vSwashWorld.y-currentLip)))
          *(.20+.80*smoothstep(.15,.72,irregular)) * mix(.42,1.,advance);
        float trail=retained*(1.0-smoothstep(.17,.66,abs(vSwashWorld.y-h.x-.22)))
          *smoothstep(.46,.86,irregular)*mix(.37,.12,advance);
        float aerated=swashActive*emerged*clamp(edge*.74+trail*.50,0.0,.78);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.80,.79),aerated);
      }
`;
function fragColor(low, cards = false, road = null, cinematic = false, swash = null) {
  return `
float isH = 0.0; int isM = int(vMat + 0.5);
if (isM > 0) {
  vec3 tw = pow(abs(normalize(vON)), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);
  vec2 d;
  if (isM == 1) { // terrain: sand <-> grass splat by vertex colour, height-aware edge, wet band at the waterline
    float g = clamp((vColor.g - max(vColor.r, vColor.b)) * 5.0, 0.0, 1.0);
    vec2 ds = isTri(0, vOP, tw), dg = isTri(1, vOP, tw);
    float w = smoothstep(0.3, 0.7, g + (dg.y - ds.y) * 0.45);
    d = mix(ds, dg, w);
    float wet = (1.0 - w) * (1.0 - smoothstep(0.15, 1.25, vOP.y));
    diffuseColor.rgb *= mix(1.0, 0.68, wet); d.x = mix(d.x, 0.55, wet * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 1.0, 0.86), w * (1.0 - d.x) * 0.6);
  } else if (isM == 13) { // [foot] 8-way splat: sand, wet, grass, dirt | rock, cliff, cobble, jungle floor (colour comes from the vertex)
    float w[8]; w[0] = vW0.x; w[1] = vW0.y; w[2] = vW0.z; w[3] = vW0.w; w[4] = vW1.x; w[5] = vW1.y; w[6] = vW1.z; w[7] = vW1.w;
    float harbor = ${HARBOR_SURFACE_ON ? 'harborPaint(vOP)' : '0.0'};
    // Off-axis strata without another set of texture reads. Jungle uses
    // compact leaf litter rather than the vein pattern made for palm cards.
    vec3 qRock=vec3(vOP.x+.22*vOP.y, vOP.y+vOP.z*.13-vOP.x*.055, vOP.z-vOP.y*.19);
    vec3 qSand=vec3(vOP.x*.932+vOP.z*.36,vOP.y,vOP.z*.932-vOP.x*.36);
    ${!low && HARBOR_SURFACE_ON ? `
    // West Harbor land only. 0.05 m is the existing sea datum in
    // coast.js; wave height, seabed and every terrain vertex stay intact.
    float openCoast=harbor*(1.0-smoothstep(-625.0,-610.0,vOP.x))*
      smoothstep(.05,.22,vOP.y)*(1.0-smoothstep(.08,.58,vW1.z));
    float shoreSand=openCoast*smoothstep(.12,.78,vW0.x+vW0.y)*(1.0-smoothstep(4.3,6.8,vOP.y));
    if (shoreSand>.001) {
      vec2 shoreP=vOP.xz+vec2(681.0,231.0);
      // Displace the existing sand sample, not the terrain. Incommensurate
      // directions scramble the old 7m tile without a new texture lookup.
      qSand.xz+=shoreSand*vec2(
        .72*sin(shoreP.y*.32+shoreP.x*.097)+.33*sin(shoreP.x*.61-shoreP.y*.093),
        .63*sin(shoreP.x*.28-shoreP.y*.113)+.29*sin(shoreP.y*.53+shoreP.x*.187));
    }
    ` : ''}

    ${road ? `float roadWeight = texture2D(uRoad,(vOP.xz-uRoadUV.xy)*uRoadUV.zw).r * smoothstep(0.81,0.90,normalize(vON).y); bool onRoad = roadWeight > 0.04;` : `bool onRoad = false;`}
    ${!low && DIVE_GARDEN_ON ? `vec2 reefP = vOP.xz-vec2(-663.,-316.); bool inDive = vOP.y<-.45 && dot(reefP,reefP)<384.0;` : `bool inDive = false;`}
    bool inSkull = vOP.x>40.0 && vOP.x<153.0 && vOP.z>118.0 && vOP.z<241.0;
    bool needSand = w[0]>0.02 || w[1]>0.02 || inDive${!low && HARBOR_SURFACE_ON ? ' || shoreSand>0.001' : ''};
    bool needDirt = w[3]>0.001 || w[7]>0.001 || inSkull || inDive || onRoad${!low && HARBOR_SURFACE_ON ? ' || shoreSand>0.001' : ''};
    bool needRock = w[4]>0.001 || w[5]>0.001 || inSkull || inDive${!low && HARBOR_SURFACE_ON ? ' || openCoast>0.001' : ''};
    bool needCliff = w[5]>0.02 || (needRock && harbor>0.001 && (1.0-tw.y)>0.001);
    bool needCobble = w[6]>0.02 || onRoad;
    vec2 L[8];
    L[0]=needSand ? isTri(0,qSand,tw) : vec2(.5); L[1]=L[0]*vec2(.83,.66);
    L[2]=vec2(.5);
    if (w[2] > 0.02) {
      vec3 qGrass=vec3(vOP.x*.857-vOP.z*.515,vOP.y,vOP.z*.857+vOP.x*.515);
      qGrass.xz+=vec2(1.9,-2.3)*sin(qGrass.zx*vec2(.037,.029));
      L[2]=isTri(1,qGrass,tw);
    }
    L[3]=needDirt ? isTri(8,vec3(vOP.x+vOP.z*.18,vOP.y,vOP.z-vOP.x*.12),tw) : vec2(.5);
    L[4]=needRock ? isTri(3,qRock,tw) : vec2(.5);
    L[5]=needCliff ? isTri(9,qRock,tw) : vec2(.5);
    // The village-to-waterfall route is laid in worn, larger quarried
    // setts. Rotate and subtly distort the same atlas sample, so it no
    // longer reads as a tiny, ruler-straight town-road repeat on the slope.
    float hillRoad=0.0;
    L[6]=vec2(.5);
    if(needCobble) {
      hillRoad=smoothstep(-394.0,-380.0,vOP.x)*(1.0-smoothstep(-228.0,-218.0,vOP.x))
        *smoothstep(-224.0,-213.0,vOP.z)*(1.0-smoothstep(-69.0,-57.0,vOP.z));
      vec3 stoneP=vOP;
      if(hillRoad>.001) {
        vec3 localStone=vOP-vec3(-307.,22.,-145.);
        vec3 hillStone=vec3(localStone.x*.86+localStone.z*.51,localStone.y,localStone.z*.86-localStone.x*.51)*.70+vec3(-307.,22.,-145.);
        hillStone.xz+=vec2(.15*sin(vOP.z*.39+vOP.x*.13),.12*sin(vOP.x*.45-vOP.z*.19));
        stoneP=mix(vOP,hillStone,hillRoad);
      }
      L[6]=isTri(10,stoneP,tw);
    }
    L[7]=vec2(.5); if (w[7] > 0.02) L[7]=isTri(8,vOP*1.27+vec3(11.43,1.64,-2.71),tw);
    L[0].x=mix(L[0].x,.5,harbor*.20);
    L[1].x=mix(L[1].x,L[0].x*.84,harbor*.55);
    L[4]=mix(L[4],L[5],harbor*(1.0-tw.y)*.20);
    float blendWidth=.31+harbor*.04;
    float mx = 0.0; for (int i = 0; i < 8; i++) { w[i] = w[i] > 0.02 ? w[i] + L[i].y * 0.5 : 0.0; mx = max(mx, w[i]); }
    vec2 acc = vec2(0.0); float ws = 0.0; for (int i = 0; i < 8; i++) { float k = max(w[i] - (mx - blendWidth), 0.0); acc += L[i] * k; ws += k; }
    d = acc / max(ws, 1e-4);
    // Read existing albedo and height as soil stains, damp tideline and
    // mineral faces instead of flat, sharply separated colour bands.
    float green=clamp(vW0.z+vW1.w,0.0,1.0);
    // A low-frequency continuous field survives texture mips on both
    // tiers without taxing the atlas or creating tiled fields in the distance.
    float field=.5+.22*sin(vOP.x*.116-vOP.z*.069+.6*sin(vOP.z*.042))
                  +.20*sin(vOP.z*.121+vOP.x*.073+.7*sin(vOP.x*.036));
    float wet=clamp(vW0.y,0.0,1.0);
    float stone=clamp(vW1.x+vW1.y,0.0,1.0);
    float earth=clamp(vW0.w+vW1.w*.70,0.0,1.0);
    float grit=smoothstep(.31,.86,.65*L[3].x+.35*L[3].y);
    diffuseColor.rgb *= mix(vec3(1.),mix(vec3(.75,.70,.61),vec3(1.07,1.03,.96),grit*.76+field*.24),earth*.79);
    float shade=smoothstep(.26,.72,.57*d.x+.43*d.y);
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.81,.86,.77),vec3(1.10,1.09,.98),shade*.68+field*.32), green*.87);
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.67,.73,.75),vec3(.93,.96,.92),shade), wet*.93${!low && HARBOR_SURFACE_ON ? '*(1.0-.74*shoreSand)' : ''});
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.73,.80,.82),vec3(1.13,1.085,.97),shade),stone*.63);
    if(harbor>.001) {
      float cliff=stone*smoothstep(.27,.72,1.0-tw.y);
      float bedding=sin(vOP.y*.64+vOP.x*.047-vOP.z*.052+(L[4].y-.5)*3.20);
      diffuseColor.rgb*=1.0+harbor*cliff*bedding*.065;
    }
    ${!low && HARBOR_SURFACE_ON ? `
    if (shoreSand>.001) {
      // Irregular wick line above the current surveyed shore; avoid a
      // paper-straight contour or dark bands on the plaza cobbles.
      float wrack=.135*sin(vOP.z*.217+vOP.x*.073)+.053*sin(vOP.z*.41-vOP.x*.163);
      float seep=1.0-smoothstep(.47,1.45,vOP.y+wrack*1.45);
      float grain=smoothstep(.31,.79,.58*L[0].x+.42*L[0].y);
      vec3 drySand=mix(vec3(.83,.86,.83),vec3(1.30,1.31,1.28),.48*field+.52*grain);
      vec3 wetSand=mix(vec3(.49,.51,.50),vec3(.79,.80,.77),.65*grain+.35*field);
      // Only material detail: wet pack loses its sharp wind ripple relief.
      diffuseColor.rgb*=mix(vec3(1.0),mix(drySand,wetSand,seep*.92),shoreSand);
      d.y=mix(d.y,.50,seep*shoreSand*.56);
      ${swash ? SHORE_SWASH_COLOR : ''}
      float deposited=smoothstep(.36,.68,L[3].x*.43+L[4].y*.57) *
        smoothstep(.16,.51,field+stone*.44);
      // Silt mottles and glints only where existing material signals grit.
      float gravel=smoothstep(.36,.68,stone+.34*L[0].y)*deposited;
      diffuseColor.rgb*=mix(vec3(1.0),mix(vec3(.79,.80,.77),vec3(1.12,1.12,1.07),grain),shoreSand*gravel*.62);
    }
    float ledgeCoast=openCoast*stone*(1.0-smoothstep(18.0,24.0,vOP.y));
    if (ledgeCoast>.002) {
      // Broken, oblique bedding and fine oxide stains, only on existing
      // stone. No squares, faux boulders, or separate rock geometry.
      float seam=vOP.y*.74+vOP.z*.109-vOP.x*.071+(L[4].y-.50)*2.4;
      float stratum=.5+.5*sin(seam);
      float f=clamp(fwidth(seam)*.42,.02,.20);
      float seamDust=smoothstep(.48-f,.78+f,stratum);
      float minerals=.56*seamDust+.44*shade;
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.70,.78,.82),vec3(1.22,1.13,1.00),minerals),ledgeCoast*.72);
    }
    ` : ''}
    ${low || !DIVE_GARDEN_ON ? '' : `
    // Dive Garden: bedding stays on the actual terrain, not an overlay floor.
    // Sand ripples and limestone reuse the existing loaded surface samples.
    if(inDive) {
      vec2 reefLocal=reefP/vec2(13.,18.);
      float reefBlend=1.-smoothstep(.58,1.12,dot(reefLocal,reefLocal));
      float trench=1.-smoothstep(.19,.44,abs(reefLocal.x+.085*sin(reefP.y*.25)));
      float ripplePhase=reefP.y*2.50+reefP.x*.71+.69*sin(reefP.x*.57)+.36*sin(reefP.y*.33);
      float ripple=sin(ripplePhase);
      float aa=1.-smoothstep(.45,2.25,fwidth(ripplePhase));
      float cover=smoothstep(.22,.81,abs(reefLocal.x)+.46*(1.-tw.y)+.24*(L[3].y-.45))*(1.-.82*trench);
      vec3 sand=mix(vec3(.190,.180,.128),vec3(.365,.333,.241),smoothstep(.16,.84,L[0].x*.77+field*.23));
      sand*=1.+.18*aa*ripple;
      float seams=.5+.5*sin(reefP.y*.42+vOP.y*1.07+reefP.x*.25+L[4].y*.94);
      vec3 lime=mix(vec3(.122,.136,.105),vec3(.326,.333,.256),smoothstep(.18,.89,L[4].x*.61+seams*.39));
      float lightFall=1.-.46*smoothstep(3.5,12.,-vOP.y);
      vec3 beds=mix(sand,lime,cover)*mix(vec3(.68,.91,.98),vec3(1.),lightFall)*lightFall;
      diffuseColor.rgb=mix(diffuseColor.rgb,beds,reefBlend*smoothstep(.45,2.2,-vOP.y)*.91);
      d=mix(d,mix(vec2(.52+.15*aa*ripple,.43+.12*aa*ripple),L[4],cover),reefBlend*.72);
    }
    `}
    // Skull Peak reads as layered natural limestone, not a masonry tile.
    // No extra samples or lookups; all stains live on the terrain itself.
    if(inSkull){
      vec2 hill=(vOP.xz - vec2(93.0,176.0))/vec2(51.0,61.0);
      float blend=1.0-smoothstep(.55,1.0,dot(hill,hill));
      float rock=smoothstep(.18,.77,vW1.x)*blend;
      float dust=smoothstep(.19,.79,vW0.w)*blend;
      vec2 p=vOP.xz-vec2(90.,185.);
      float kink=.31*sin(p.x*.17+p.y*.18)+.18*sin(p.y*.37-p.x*.12);
      float stratum=vOP.y*.71+p.x*.063+p.y*.16+kink;
      float ledge=fract(stratum);
      float feather=clamp(fwidth(stratum)*.5,.018,.15);
      float joint=1.0-smoothstep(.04,.07+feather,ledge);
      float lip=smoothstep(.08,.18,ledge)*(1.-smoothstep(.22,.40,ledge));
      float seamContinuity=.38+.62*smoothstep(.17,.83,.5+.36*sin(p.x*.23+p.y*.18+vOP.y*.17+kink));
      float seep=smoothstep(.58,.96,.52+.30*sin(p.x*.31-p.y*.23+kink)+.17*sin(p.y*.65+p.x*.08));
      float vein=smoothstep(.70,.92,.54+.33*sin(stratum*.38+.6*sin(p.x*.17)));
      float coarse=smoothstep(.20,.80,L[4].x*.68+L[4].y*.32);
      vec3 chalk=mix(vec3(.195,.189,.157),vec3(.447,.419,.355),coarse*.68+vein*.30);
      chalk=mix(chalk, chalk*vec3(.60,.70,.61),seep*.44);
      chalk*=1.0-seamContinuity*(.22*joint-.085*lip);
      ${low?'':`
      float flake=fract(p.x*.41-p.y*.29+vOP.y*.16+.32*L[4].y);
      chalk*=1.-.17*(1.-smoothstep(.016,.05+fwidth(flake),flake))*(.5+.5*seep);
      `}
      diffuseColor.rgb=mix(diffuseColor.rgb,chalk,rock*.88);
      vec3 dustTint=mix(vec3(.205,.173,.126),vec3(.383,.315,.228),grit*.74+field*.24);
      diffuseColor.rgb=mix(diffuseColor.rgb,dustTint,dust*.72);
    }
    ${road ? `
    if (onRoad) {
      float verge=1.0-abs(2.0*roadWeight-1.0);
      float shoulder=(L[3].x-.53)*verge*.23;
      float pave = smoothstep(0.16,0.84,roadWeight + (L[6].y-0.5)*0.22+shoulder);
      d = mix(d,L[6],pave);
      vec3 oldPaving=vec3(.395,.37,.326)*mix(.83,1.13,L[6].x);
      // Mineral variation and darker recessed seams: same texture budget
      // and weather pipeline as the surrounding terrain.
      vec3 quarried=mix(vec3(.245,.228,.195),vec3(.51,.476,.407),smoothstep(.20,.78,L[6].x));
      quarried*=mix(.88,1.10,field);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(oldPaving,quarried,hillRoad),pave);
    }
    // Follow the existing road paint. No extra terrain mesh or collision.
    if(uCourtOn>.5 && vOP.x>-459. && vOP.x< -342. && vOP.z>-173. && vOP.z< -23. && vOP.y>1.9){
      vec2 margin=min(vOP.xz+vec2(459.,173.),vec2(-342.,-23.)-vOP.xz);
      float dist=distance(cameraPosition,vOP);
      float gate=smoothstep(0.,8.,min(margin.x,margin.y))*smoothstep(1.9,4.5,vOP.y)*(1.-smoothstep(55.,126.,dist));
      bool steep=normalize(vON).y<.77;
      bool lane=roadWeight>.45;
      float layer=lane?7.:(steep?14.:13.);
      vec2 plane=steep?(abs(vON.z)>abs(vON.x)?vOP.xy:vOP.zy):vec2(vOP.x,-vOP.z);
      vec2 tile=vec2(mod(layer,4.),3.-floor(layer*.25));
      vec2 st=(tile+.015625+fract(plane/(lane?2.12:(steep?4.2:2.8)))*.96875)*.25;
      vec3 texel=textureLod(uCourtEarth,st,clamp(log2(max(1.,dist*.27)),0.,3.)).rgb;
      float mask=lane?smoothstep(.45,.81,roadWeight):1.-smoothstep(.14,.45,roadWeight);
      diffuseColor.rgb*=mix(vec3(1.),clamp(texel*texel*1.676,vec3(.30),vec3(1.5)),gate*mask*(lane?.86:.65));
    }
    ` : ''}
    ${low ? '' : `
    vec2 grain = texture(uDetail,vec3(vOP.xz*0.071 + vOP.y*0.023,8.0)).rg;
    // Reuse High's existing grain lookup to read broader dry patches from
    // an aerial view. No extra per-fragment maps.
    float dryPatch=smoothstep(.25,.77,grain.x);
    diffuseColor.rgb *= mix(vec3(.81,.86,.89),vec3(1.15,1.10,1.01),dryPatch);
    diffuseColor.rgb *= mix(.85,1.10,smoothstep(.20,.76,d.y));
    d.y += (grain.y-.5)*.18;
    // High height derivatives exaggerated near grass into square-ish
    // shadow stamps. Keep their albedo detail and subdue only this relief.
    d.y = mix(d.y,.51,clamp(green*.82+stone*.26+earth*.32,0.,.88));
    `}
  }${cards ? ` else if (isM == 14) { vec4 cc = texture2D(uCards, vCUv); if (cc.a < 0.5) discard; diffuseColor.rgb *= cc.rgb * 1.35; d = vec2(0.5, dot(cc.rgb, vec3(0.3, 0.6, 0.1)) * 1.4); }` : ''}
  else if (isM == 15) { // broadleaf bark: existing grain layer, running up the trunk
    vec3 p = vOP;
    // The timber layer has grain along U. On the two trunk sides map the
    // height to U, with a shallow lean and unsynchronised projection.
    vec2 dx = texture(uDetail,vec3(p.y*.19+p.z*.11,p.z*.92+p.y*.035,2.)).rg;
    vec2 dz = texture(uDetail,vec3(p.y*.18-p.x*.07,p.x*.86-p.y*.032+.37,2.)).rg;
    vec2 dy = texture(uDetail,vec3(p.x*.27+p.z*.08,p.z*.55+p.x*.23,8.)).rg;
    vec2 bark = dx*tw.x + dy*tw.y + dz*tw.z;
    d = vec2(mix(.5,bark.x,.62),mix(.5,bark.y,.34));
    diffuseColor.rgb *= vec3(1.16,1.07,1.00);
  }
  else if (isM >= 21 || (uLibOn > 0.5 && (isM == 4 || isM == 7 || isM == 10 || isM == 11))) { // [Timothy] material library layer (libTex.js)
    int li = isM >= 21 ? min(isM - 21, 11) : (isM == 4 ? 8 : isM == 7 ? 3 : isM == 10 ? 4 : 0);
    if (uLibOn > 0.5) {
      vec4 lt = libTri(li, vOP, vON, 0.0);
      // Work on upward setts only: subdued joints and mineral colour
      // from the same library texel, not changes to vertical architecture.
      float paver=(isM==10||isM==25)?smoothstep(.60,.90,normalize(vON).y):0.;
      vec3 raw=lt.rgb*2.;
      float lum=dot(raw,vec3(.2126,.7152,.0722));
      vec3 paving=mix(raw,vec3(lum)*vec3(.97,1.,1.02),.55);
      paving=mix(paving,vec3(.98),.16)*mix(.86,1.07,smoothstep(.11,.82,lt.a));
      diffuseColor.rgb*=mix(raw,paving,paver);
      d=vec2(.5,mix(lt.a,.5,paver*.10));
    } else d = isTri(LIB_PL[li], vOP, tw);
  }
  else d = isTri(min(isM, 12), vOP, tw);
  ${low ? '' : `
  if (isM == 14 || isM == 6) {
    float sunlit = clamp(vON.y*0.5+0.5,0.0,1.0);
    diffuseColor.rgb *= mix(vec3(0.56,0.78,0.89),vec3(1.14,1.04,0.78),sunlit);
  }
  if (isM == 3 || isM == 7 || isM == 4 || isM >= 21) {
    float patina = texture(uDetail,vec3((vOP.xz+vOP.y*vec2(0.52,0.39))*0.19,8.0)).r;
    diffuseColor.rgb *= mix(vec3(0.70,0.76,0.79),vec3(1.12,1.06,0.95),smoothstep(0.22,0.78,patina));
  }`}
  ${cinematic ? `
  // Broad variation breaks up repeated rock, sand and timber tiles on Ultra.
  // Flooded sand is darker than dry sand without changing any collision or geometry.
  if (isM == 1 || isM == 13 || isM == 3 || isM == 7 || isM == 4 || isM >= 21) {
    float macro = texture(uDetail, vec3(vOP.xz * 0.0104 + vOP.y * vec2(0.017,0.009),8.0)).r;
    diffuseColor.rgb *= mix(vec3(0.76,0.81,0.83), vec3(1.10,1.055,0.98), smoothstep(0.16,0.83,macro));
    if (isM == 13) {
      float damp = smoothstep(0.08,0.63,vW0.y);
      diffuseColor.rgb *= mix(vec3(1.0),vec3(0.66,0.73,0.77),damp);
    }
  }
  ` : ''}
  diffuseColor.rgb *= 0.7 + 0.6 * d.x; isH = d.y;
}
`;
}
const FRAG_BUMP = `
if (isM > 0) { // bump from the height layer (screen-space derivatives), no tangents needed
  vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
  float hx = dFdx(isH), hy = dFdy(isH); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
  vec3 grad = sign(det) * (hx * r1 + hy * r2) * (isM == 15 ? 0.40 : uBump[isM == 1 || isM == 13 ? 0 : min(isM, 12)]) * (isM == 14 ? 0.5 : 1.0);
  normal = normalize(abs(det) * normal - grad);
}
`;
const FRAG_RIM = `
if (isM != 1 && isM != 13) { float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += vec3(1.0, 0.86, 0.66) * rim * 0.22 * diffuseColor.rgb; }
`;
// patch a MeshToonMaterial with the island surface (and optional palm sway)
// One setup allocation on explicit opt-in. Time, origin and wave amplitude remain live references.
export function beachSwashUniforms(ocean, coast, toHarbor) {
  const step = ocean.mesh?.userData.step, waves = ocean.uniforms?.uWaves, clock = ocean.uniforms?.uTime;
  if (!(step > 0) || !clock || !ocean.uniforms?.uStorm || waves?.value.length !== 4 || !coast?.SWIM_COVE) return null;
  const phase = (w, dt) => Math.sqrt(9.8*w.w)*dt;
  const trig = fn => waves.value.map(w => new THREE.Vector4(
    fn(step*w.w*w.x), fn(step*w.w*w.y), fn(phase(w,.36)), fn(phase(w,.96))));
  const C=coast.SWIM_COVE, xyz=(x,z)=>toHarbor(...coast.t2w(x,z));
  const a=xyz(C.lx,C.lz), b=xyz(C.lx+1,C.lz), c=xyz(C.lx,C.lz+1);
  const ux=(b[0]-a[0])/C.ax, uz=(b[1]-a[1])/C.ax, vx=(c[0]-a[0])/C.az, vz=(c[1]-a[1])/C.az;
  const blockCove = new THREE.Matrix3().set(ux,uz,-ux*a[0]-uz*a[1],vx,vz,-vx*a[0]-vz*a[1],0,0,1);
  return { uSwashStep:{value:step}, uSwashClock:clock, uSwashStorm:ocean.uniforms.uStorm,
    uSwashOrigin:{value:ocean.mesh.position}, uSwashWaves:waves, uSwashC:{value:trig(Math.cos)}, uSwashS:{value:trig(Math.sin)},
    uSwashLast:{value:waves.value.map(w=>new THREE.Vector4(Math.cos(phase(w,1.87)),Math.sin(phase(w,1.87)),0,0))},
    uSwashCove:{value:blockCove} };
}
// Reuse the existing sky's hemisphere colour to fade the authored lamp
// falloff; no light objects, textures or per-frame updates. Only walkable
// harbor stone near the real plaza lanterns receives the spill.
function plazaLampFragment(anchors) {
  const coords = anchors.filter(p => p.length === 2 && p.every(Number.isFinite)).slice(0, 4)
    .map(([x,z]) => `plazaSpill = max(plazaSpill, plazaFalloff(vOP.xz - vec2(${x.toFixed(3)}, ${z.toFixed(3)})));`).join(' ');
  if (!coords) return null;
  return {
    decl: `
float plazaFalloff(vec2 p) {
  float rr=dot(p,p), t=clamp(1.0-rr/88.0,0.0,1.0);
  return t*t/(1.0+0.085*rr);
}
`,
    light: `
#if NUM_HEMI_LIGHTS > 0
  if ((isM == 10 || isM == 25) && abs(vOP.y - 2.73) < 0.14 && vON.y > 0.85 &&
      vOP.x > -650.0 && vOP.x < -606.0 && vOP.z > -101.0 && vOP.z < -52.0) {
    float plazaNight = 1.0 - smoothstep(0.17, 0.52, hemisphereLights[0].skyColor.r);
    if (plazaNight > 0.0) {
      float plazaSpill = 0.0;
      ${coords}
      outgoingLight += diffuseColor.rgb * vec3(1.0,0.70,0.40) * (0.43*plazaNight*plazaSpill);
    }
  }
#endif
`
  };
}
// Dual-layer animated sunlight caustics on real 3D submerged terrain (PC High/Ultra only; zero extra texture taps).
const SEABED_CAUSTICS_DECL = `
uniform float uCausticTime;
float seabedCausticWeb(vec2 p, float t) {
  vec2 a = p * 0.44 + vec2(t * 0.42, -t * 0.28);
  vec2 b = p * 0.61 + vec2(-t * 0.31, t * 0.38);
  float w1 = sin(a.x + sin(a.y * 1.17 + t * 0.55)) * sin(a.y + cos(a.x * 1.09 - t * 0.47));
  float w2 = sin(b.x * 1.13 - cos(b.y * 0.93 - t * 0.51)) * sin(b.y * 0.97 + sin(b.x * 1.21 + t * 0.43));
  float r1 = pow(clamp(1.0 - abs(w1), 0.0, 1.0), 5.0);
  float r2 = pow(clamp(1.0 - abs(w2), 0.0, 1.0), 5.0);
  return clamp(r1 * 0.62 + r2 * 0.54 + r1 * r2 * 0.70, 0.0, 1.4);
}
`;
const SEABED_CAUSTICS_LIGHT = `
#if NUM_HEMI_LIGHTS > 0
  if (isM == 13 && vOP.y < 0.35 && vOP.y > -10.5 && vON.y > 0.20) {
    float subDepth = max(0.0, 0.25 - vOP.y);
    float day = smoothstep(0.16, 0.56, hemisphereLights[0].skyColor.r);
    float depthFade = smoothstep(0.0, 0.55, subDepth) * (1.0 - smoothstep(2.6, 10.0, subDepth));
    float distFade = 1.0 - smoothstep(32.0, 84.0, length(vViewPosition));
    float upFace = smoothstep(0.20, 0.72, vON.y);
    float cMask = day * depthFade * distFade * upFace;
    if (cMask > 0.002) {
      float web = seabedCausticWeb(vOP.xz, uCausticTime);
      // Warm sunlit sand lift + turquoise-gold shimmering caustic network on the real seabed
      outgoingLight += diffuseColor.rgb * (vec3(0.14, 0.22, 0.20) * depthFade * day * distFade * 0.55 + vec3(0.55, 0.88, 0.86) * web * cMask * 0.62);
    }
  }
#endif
  if (isM == 13 && vOP.y > -0.20 && vOP.y < 1.55 && vON.y > 0.35) {
    // Darkened, glossy wet shoreline sand band washed by incoming surf
    float wetBand = (1.0 - smoothstep(0.15, 1.45, vOP.y)) * smoothstep(-0.20, 0.05, vOP.y) * smoothstep(0.12, 0.72, vW0.x + vW0.y);
    if (wetBand > 0.005) {
      vec3 Vw = normalize(vViewPosition);
      float wetF = pow(1.0 - max(dot(normalize(normal), Vw), 0.0), 3.0);
      outgoingLight = outgoingLight * mix(1.0, 0.68, wetBand) + vec3(0.26, 0.34, 0.38) * wetF * wetBand * 0.55;
    }
  }
`;
export function islandSurface(mat, { low, uTime = null, sway = false, cards = null, road = null, swashPilot = null, plazaLamps = null }) {
  const swash = !low && HARBOR_SURFACE_ON && swashPilot;
  const tex = detailTexture(low);
  const cinematic = !low && gfxFlags.ultra;
  const plaza = !low && plazaLamps ? plazaLampFragment(plazaLamps) : null;
  mat.gradientMap = softRamp();
  mat.onBeforeCompile = (s) => {
    if (road) {
      if(!s.islandGround){
        const court=courtGroundMaps(low);
        s.uniforms.uCourtEarth=court.rgb;
        s.uniforms.uCourtOn=court.ready;
        s.fragmentShader='uniform sampler2D uCourtEarth; uniform float uCourtOn;\n'+s.fragmentShader;
      }
      s.uniforms.uRoad = { value: road.tex };
      s.uniforms.uRoadUV = { value: road.uv };
      s.fragmentShader = 'uniform sampler2D uRoad; uniform vec4 uRoadUV;\n' + s.fragmentShader;
    }
    s.uniforms.uDetail = { value: tex }; s.uniforms.uScale = { value: SCALE }; s.uniforms.uBump = { value: BUMP }; Object.assign(s.uniforms, LIB_U); if (cards) s.uniforms.uCards = { value: cards };
    if (sway) s.uniforms.uTime = uTime;
    if (!low && uTime) s.uniforms.uCausticTime = uTime;
    if (swash) Object.assign(s.uniforms,swash);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_DECL + (cards ? CARD_VDECL : '') + (sway ? SWAY_DECL : '') + (swash ? '\nvarying vec3 vSwashWorld;\n' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY + (cards ? 'vCUv = aCardUv;\n' : '') + (sway ? SWAY_BODY : '') + (swash ? 'vSwashWorld = (modelMatrix * vec4(position, 1.0)).xyz;\n' : ''));
    const diveFloor=!!uTime&&(!!s.islandGround||!!road);
    if(diveFloor){
      Object.assign(s.uniforms,seabedUniforms);
      s.vertexShader=DIVE_FLOOR_VERTEX+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+DIVE_FLOOR_ASSIGN);
    }
    const diveDecl=diveFloor?DIVE_FLOOR_DECL:'', diveLight=diveFloor?diveFloorLight(low):'';
    const shallowLight=(!low&&uTime)?(diveFloor?SEABED_CAUSTICS_LIGHT.replace('if (isM == 13 &&','if (uDiveParams.x < .05 && isM == 13 &&'):SEABED_CAUSTICS_LIGHT):'';
    if (s.islandGround) {
      return shadeGround(s, {
        low, road, harbor: HARBOR_SURFACE_ON, dive: !low && DIVE_GARDEN_ON,
        coast: (HARBOR_SURFACE_ON ? HARBOR_SURFACE_GLSL : '') + (swash ? SHORE_SWASH_FRAG : ''),
        swash: swash ? SHORE_SWASH_COLOR : '',
        caustics: (!low && uTime ? SEABED_CAUSTICS_DECL : '')+diveDecl,
        light: shallowLight+diveLight,
      });
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + fragDecl(low) + (cards ? CARD_FDECL : '') + (swash ? SHORE_SWASH_FRAG : '') + (plaza?.decl || '') + (!low && uTime ? SEABED_CAUSTICS_DECL : '')+diveDecl)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fragColor(low, !!cards, road, cinematic, swash))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (low ? '' : FRAG_BUMP))
      .replace('#include <opaque_fragment>', (low || cinematic ? '' : FRAG_RIM) + (plaza?.light || '') + shallowLight + diveLight + '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => `isl_surf_${road ? "road_" : ""}${low ? 'l' : 'h'}${sway ? '_s' : ''}${cards ? '_c' : ''}${cinematic ? '_cinema' : ''}${HARBOR_SURFACE_ON ? '_coastlook' : ''}${swash ? '_beachswash' : ''}${plaza ? '_quay_lamps' : ''}${!low && uTime ? '_caustics' : ''}${uTime ? '_divefloor' : ''}`;
  return mat;
}
// instanced grass with wind sway (tip-weighted, per-instance phase)
export function grassMaterial(mat, uTime) {
  mat.gradientMap = softRamp();
  mat.onBeforeCompile = (s) => { s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]); float w = clamp(position.y / 1.4, 0.0, 1.0); w *= w;
          float g = sin(uTime * 1.7 + ip.x * 0.13 + ip.z * 0.09) * 0.6 + sin(uTime * 3.3 + ip.x * 0.4) * 0.25;
          transformed.x += g * 0.22 * w; transformed.z += cos(uTime * 1.3 + ip.z * 0.11) * 0.12 * w; }`); };
  mat.customProgramCacheKey = () => 'isl_grass';
  return mat;
}

// ---------- small life + fire (custom shaders, fogged, one draw call each) ----------
const FOG_U = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
function instGeo(base, n, attrs) { // base BufferGeometry (non-indexed) -> InstancedBufferGeometry with per-instance attrs
  const g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
  for (const [k, size, fn] of attrs) { const a = new Float32Array(n * size); for (let i = 0; i < n; i++) { const v = fn(i); if (size === 1) a[i] = v; else a.set(v, i * size); } g.setAttribute(k, new THREE.InstancedBufferAttribute(a, size)); }
  g.instanceCount = n; return g;
}
function merged(parts) { // [[geo, hex, extra(number)]...] -> non-indexed geometry with color + aK
  const pos = [], col = [], nrm = [], kk = [], c = new THREE.Color();
  for (const [g0, hex, k] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal; c.set(hex);
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); kk.push(typeof k === 'function' ? k(P.getX(i), P.getY(i), P.getZ(i)) : k || 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(kk, 1)); return g;
}
const LIT_FRAG = `varying vec3 vC; varying vec3 vN;
  #include <common>
  #include <fog_pars_fragment>
  void main(){ float l = 0.62 + 0.38 * clamp(dot(normalize(vN), normalize(vec3(-0.4, 0.8, 0.45))), 0.0, 1.0); gl_FragColor = vec4(vC * l, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;
// seagulls circling the island (local frame), flapping in the vertex shader
export function buildBirds(low, uTime) {
  const n = low ? 4 : 9;
  const base = merged([[new THREE.SphereGeometry(.15,7,5).translate(0,.11,.42),0xf7f6f2,0],
    [new THREE.ConeGeometry(.24,.52,4).scale(1,1,.21).rotateX(Math.PI/2).translate(0,.02,-.49),0xe9edf2,0],
    [new THREE.SphereGeometry(.5,8,5).scale(.33,.28,1.06), 0xf4f6f8, 0], [new THREE.ConeGeometry(0.07, 0.3, 4).rotateX(Math.PI / 2).translate(0, 0, 0.62), 0xffb020, 0],
    [new THREE.SphereGeometry(.5,8,4).scale(1.95,.075,.55).translate(0.95, 0.05, 0), 0xe8ecf0, (x) => Math.min(1, Math.abs(x) / 1.8)], [new THREE.SphereGeometry(.5,8,4).scale(1.95,.075,.55).translate(-0.95, 0.05, 0), 0xe8ecf0, (x) => Math.min(1, Math.abs(x) / 1.8)],
    [new THREE.SphereGeometry(.5,6,4).scale(.74,.065,.35).translate(1.95, 0.06, -0.02), 0x3a3f46, 1], [new THREE.SphereGeometry(.5,6,4).scale(.74,.065,.35).translate(-1.95, 0.06, -0.02), 0x3a3f46, 1]]);
  const r = (i, k) => hash(i, k, 91);
  const g = instGeo(base, n, [['aPh', 1, (i) => r(i, 1) * 6.28], ['aR', 1, (i) => 30 + r(i, 2) * 80], ['aH', 1, (i) => 20 + r(i, 3) * 22], ['aSp', 1, (i) => (0.07 + r(i, 4) * 0.08) * (i % 3 ? 1 : -1)]]);
  const mat = new THREE.ShaderMaterial({ fog: true, uniforms: { ...FOG_U(), uTime },
    vertexShader: `uniform float uTime; attribute float aPh, aR, aH, aSp, aK; attribute vec3 color; varying vec3 vC; varying vec3 vN;
      #include <common>
      #include <fog_pars_vertex>
      void main(){ vC = color; vec3 p = position; float fl = sin(uTime * 6.5 + aPh * 3.0) * (0.5 + 0.5 * sin(uTime * 0.4 + aPh)); p.y += fl * 0.75 * aK * aK; p.y -= abs(p.x) * 0.08; p.z -= 0.31*aK*aK;
        float an = aPh + uTime * aSp, R = aR + sin(uTime * 0.21 + aPh) * 10.0; vec3 c = vec3(cos(an) * R, aH + sin(uTime * 0.5 + aPh * 3.0) * 3.0, sin(an) * R);
        vec3 f = normalize(vec3(-sin(an), 0.0, cos(an)) * sign(aSp)), rt = normalize(cross(vec3(0.0, 1.0, 0.0), f)) * -1.0; float bank = (0.20 + 0.14*sin(uTime*.41+aPh))*sign(aSp);
        vec3 up = normalize(vec3(0.0, 1.0, 0.0) + rt * bank);
        vec3 wp = c + rt * p.x + up * p.y + f * p.z; vN = rt * normal.x + up * normal.y + f * normal.z;
        vec4 mvPosition = modelViewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: LIT_FRAG });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'island_birds'; return m;
}
// One shared indexed crab silhouette. Curved articulated legs and pincers
// have overlapping root joints and painted shell shading, not a box per leg.
let crabModel;
export function crabSilhouette() {
  if (crabModel) return crabModel;
  const pos=[], col=[], index=[], joints=[], flex=[];
  const pigment=new THREE.Color(), blend=new THREE.Color();
  const add=(x,y,z,a,k,w)=>{
    pos.push(x,y,z);col.push(a.r,a.g,a.b);joints.push(k);flex.push(w);
    return joints.length-1;
  };
  const bridge=(start,rings,n)=>{
    for(let r=0;r<rings-1;r++)for(let j=0;j<n;j++){
      const a=start+r*n+j,b=start+r*n+(j+1)%n,c=a+n,d=b+n;
      index.push(a,b,c,b,d,c);
    }
  };
  const shell=[
    [-.108,.028,.020,0x4e3329],[-.083,.39,.302,0x714b3b],
    [.027,.49,.353,0x693d2d],[.127,.404,.294,0x80543e],
    [.177,.309,.222,0x8f6347],
    [.199,.033,.025,0x95694c]
  ];
  const shellSides=12;
  for(let r=0;r<shell.length;r++)for(let i=0;i<shellSides;i++){
    const [y,w,d,color]=shell[r],t=i*Math.PI*2/shellSides,cs=Math.cos(t),sn=Math.sin(t);
    const z=-d*sn-.035, cheek=1+.075*Math.cos(3*t)-.036*Math.cos(7*t), shoulder=.94+.10*sn;
    pigment.setHex(color).multiplyScalar(.82+.25*hash(i,r,44)+.12*Math.cos(t*3+r*.9));
    add(w*cs*cheek*shoulder,y+.008*Math.sin(t*4)*Math.abs(cs),z,pigment,0,0);
  }
  bridge(0,shell.length,shellSides);
  // Cap both poles so the top cannot leak pale sky through its tiny last ring.
  const top=add(0,.200,-.035,pigment.setHex(0x896147),0,0),bottom=add(0,-.109,-.035,pigment.setHex(0x4e3329),0,0);
  for(let i=0;i<shellSides;i++){
    const j=(i+1)%shellSides,b=(shell.length-1)*shellSides;
    index.push(b+i,b+j,top,j,i,bottom);
  }
  // Smooth continuous tapered polygon tube. Its first ring is buried inside
  // the shell or palm. Ring shapes make narrow leg joints and flattened claws.
  const p=new THREE.Vector3(),v=new THREE.Vector3(),u=new THREE.Vector3(),w=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),zAxis=new THREE.Vector3(0,0,1);
  const tube=(knots,n,hexA,hexB,joint,flat=1)=>{
    const start=joints.length;
    for(let r=0;r<knots.length;r++){
      const [x,y,z,radius,f]=knots[r],a=knots[Math.max(0,r-1)],b=knots[Math.min(r+1,knots.length-1)];
      v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      u.crossVectors(v,Math.abs(v.y)>.82?zAxis:up).normalize();w.crossVectors(v,u);
      for(let i=0;i<n;i++){
        const t=i*Math.PI*2/n;
        p.set(x,y,z).addScaledVector(u,Math.cos(t)*radius).addScaledVector(w,Math.sin(t)*radius*flat);
        pigment.setHex(hexA).lerp(blend.setHex(hexB),r/(knots.length-1)).multiplyScalar(.88+.20*hash(i,r,joint+4));
        add(p.x,p.y,p.z,pigment,joint,f);
      }
    }
    bridge(start,knots.length,n);
  };
  for(const s of [-1,1]){
    for(let k=0;k<4;k++){
      const z=-.29+k*.15, side=.75+k*.025-Math.abs(k-1.7)*.025;
      const tip=.78+k*.022-Math.abs(k-1.7)*.019, fan=(k-1.6)*.10;
      tube([[s*.334,-.047,z,.056,0],[s*.49,.023,z+fan*.34,.047,.09],
        [s*(side-.027),-.013,z+fan,.031,.52],
        [s*(tip+.022),-.117,z+fan+.044,.004,1]],
        4,k%2?0x79503a:0x6c4534,0x4d352a,1+k,.86);
    }
    const f=s>0?1:.95;
    const arm=(arr)=>arr.map(([x,y,z,r,w])=>[x*s*f,y,z,r,w]);
    // Merge arm, wrist and palm into one smooth chain. Silhouette cues
    // come from the broad palm and the two separate swept claw profiles.
    tube(arm([[.319,.007,.152,.062,0],[.442,.058,.266,.071,.23],
      [.469,.084,.390,.052,.59],[.535,.087,.474,.111,.91],
      [.540,.091,.550,.082,1]]),5,0x744736,0x884633,5,.74);
    tube(arm([[.591,.075,.514,.056,1],[.625,.075,.568,.049,1],[.603,.074,.625,.033,1],
      [.563,.073,.668,.006,1]]),4,0x945342,0x4e3127,5,.72);
    tube(arm([[.489,.079,.503,.049,1],[.468,.078,.555,.044,1],[.478,.076,.599,.028,1],
      [.517,.076,.635,.003,1]]),4,0x7e4a3a,0x4d2d24,5,.70);
    tube([[s*.157,.074,.217,.026,0],[s*.182,.153,.258,.020,0],
      [s*.194,.185,.280,.024,0]],4,0x6e4835,0x472f26,0);
    tube([[s*.194,.169,.266,.022,0],[s*.197,.188,.288,.027,0],
      [s*.200,.205,.304,.007,0]],5,0x252421,0x151310,0,.93);
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('aK',new THREE.Float32BufferAttribute(joints,1));
  g.setAttribute('aFlex',new THREE.Float32BufferAttribute(flex,1));
  g.computeVertexNormals();
  return (crabModel=g);
}
// Beach dressing only. The same polished mesh works on either graphics tier;
// callers retain their existing population/LOD gates and locations.
export function buildCrabs(spots, uTime) {
  const base=crabSilhouette(),n=spots.length;
  const g=instGeo(base,n,[['aP',3,(i)=>[spots[i].x,spots[i].y,spots[i].z]],['aA',1,(i)=>spots[i].a],
    ['aPh',1,(i)=>hash(i,7,13)*6.28],['aTint',3,(i)=>{
      const t=hash(i,48,73), d=hash(i,49,73);
      return [.83+.19*t+.11*d,.83+.24*t,.85+.19*t-.04*d];
    }]]);
  g.setIndex(base.index);
  const mat = new THREE.ShaderMaterial({ fog: true, uniforms: { ...FOG_U(), uTime },
    vertexShader: `uniform float uTime; attribute vec3 aP, aTint; attribute float aA, aPh, aK, aFlex; attribute vec3 color; varying vec3 vC; varying vec3 vN;
      #include <common>
      #include <fog_pars_vertex>
      void main(){ vC = color * aTint; vec3 p = position; float t = uTime * 0.6 + aPh; float go = sin(t) * 0.5 + 0.5; go = smoothstep(0.15, 0.85, go);
        float s = (go - 0.5) * 4.0 + sin(t * 0.37) * 1.5; float moving = abs(cos(t)) > 0.3 ? 1.0 : 0.0;
        if (aK > 4.5) p.y += .07*sin(t*2.7+sign(p.x))*aFlex; else if (aK > 0.5) p.y += abs(sin(uTime * 22.0 + aK * 2.1)) * 0.07 * moving*aFlex;
        vec3 f = vec3(sin(aA), 0.0, cos(aA)), rt = vec3(f.z, 0.0, -f.x);
        vec3 wp = aP + rt * s + rt * p.x + vec3(0.0, p.y + 0.12, 0.0) + f * p.z; vN = rt * normal.x + vec3(0.0, normal.y, 0.0) + f * normal.z;
        vec4 mvPosition = modelViewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: LIT_FRAG });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'island_crabs'; return m;
}
// torch flames (High): additive flickering teardrops, HDR so the bloom pass catches them
export function buildFlames(torches, uTime) {
  const base = new THREE.ConeGeometry(0.26, 1.0, 7, 3, true).translate(0, 0.5, 0).toNonIndexed();
  const g = instGeo(base, torches.length, [['aP', 3, (i) => [torches[i].x, torches[i].y + 0.1, torches[i].z]], ['aPh', 1, (i) => i * 1.7], ['aGain',1,(i)=>torches[i].flameGain??1]]);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime },
    vertexShader: `uniform float uTime; attribute vec3 aP; attribute float aPh; attribute float aGain; varying float vY; varying float vGain;
      void main(){ vec3 p = position; vY = p.y; vGain=aGain; float f = 0.85 + 0.2 * sin(uTime * 13.0 + aPh) + 0.1 * sin(uTime * 23.0 + aPh * 2.0);
        p.xz *= (1.0 - p.y * 0.85) * (1.1 + 0.15 * sin(uTime * 9.0 + aPh)); p.y *= f; p.x += sin(uTime * 7.0 + aPh + p.y * 4.0) * 0.08 * p.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(aP + p*sqrt(max(aGain,0.0)), 1.0); }`,
    fragmentShader: `varying float vY; varying float vGain; void main(){ vec3 c = mix(vec3(3.0, 2.2, 0.8), vec3(2.2, 0.6, 0.1), vY); gl_FragColor = vec4(c * (1.0 - vY * 0.7), (1.0 - vY)*vGain); }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4; m.name = 'island_flames'; return m;
}
// fishing nets draped over the pier rails (High): one alpha-tested mesh, canvas net texture
export function buildNets(spots) {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  x.clearRect(0, 0, S, S); x.strokeStyle = '#fff'; x.lineWidth = 5; for (let i = -S; i < 2 * S; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + S, S); x.stroke(); x.beginPath(); x.moveTo(i, S); x.lineTo(i + S, 0); x.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
  const geos = spots.map(({ m }) => { const g = new THREE.PlaneGeometry(3.2, 2.2, 8, 6); const P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const px = P.getX(i), py = P.getY(i); P.setZ(i, Math.sin((py + 1.1) / 2.2 * Math.PI) * 0.35 + Math.sin(px * 2.0) * 0.08); P.setY(i, py - Math.pow(Math.cos(px / 3.2 * Math.PI), 2) * 0.25 * (1.1 - py) / 2.2); U.setXY(i, U.getX(i) * 4, U.getY(i) * 3); }
    g.applyMatrix4(m); return g.toNonIndexed(); });
  const pos = [], uv = []; for (const g of geos) { pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const mat = new THREE.MeshToonMaterial({ color: 0xcdb48a, alphaMap: tex, alphaTest: 0.45, side: THREE.DoubleSide, gradientMap: softRamp() });
  const m = new THREE.Mesh(g, mat); m.name = 'island_nets'; return m;
}

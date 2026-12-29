// Fire and sparks share the same rail emitters. Only the two motion vectors
// change per ship. The vertex shader integrates a curved path from each root.
import * as THREE from 'three';
import { motionOf } from '../../../js/shipMotion.js';

export function fireGeometry(anchors, seeds, low, textured = false, fitted = false) {
  textured=!low&&textured;
  const rows = low ? 5 : textured ? 8 : 10, sparks = low ? 1 : 3;
  const xyz = [], uv = [], seed = [], indices = [], points = [], phases = [];
  for (let i = 0; i < anchors.length; i += 3) {
    const root = anchors.slice(i, i + 3), params = seeds.slice(i, i + 3);
    for (let j = 0; j <= rows; j++) {
      const a = xyz.length / 3;
      xyz.push(...root, ...root);
      seed.push(...params, ...params);
      uv.push(-1, j / rows, 1, j / rows);
      if (j < rows) indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    for (let k = 0; k < sparks; k++) {
      points.push(...root);
      phases.push((params[0] + k / sparks) % 1, params[1], (params[2] + k * 0.618) % 1);
    }
  }
  function geometry(positions, values) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(values, 3));
    return g;
  }
  const flames = geometry(xyz, seed);
  flames.setAttribute('corner', new THREE.Float32BufferAttribute(uv, 2));
  flames.setIndex(indices);
  return { flames, embers: geometry(points, phases), ...(textured ? {textured:true} : {}), ...(fitted ? {fitted:true} : {}) };
}

const FLOW = `
  uniform float uT;
  uniform vec2 uShipMotion, uFireTrail;
  attribute vec3 seed;
  // Apparent wind. Rotation moves the bow and stern in opposite directions.
  // Higher parts of a plume retain more of the previous heading and speed.
  vec3 plume(float h) {
    vec2 wind = mix(uShipMotion, uFireTrail, min(1., h));
    float gust = uT * 3.5 + position.z * 0.77 - h * 3.2;
    float phase = uT * (5.1 + seed.x * 1.5) - 7.3 * h + 31.4 * seed.z;
    float curl = sin(phase) + 0.48 * sin(1.9 * phase + 4.0 * seed.x);
    float lift = (1.0 + 0.09 * sin(gust) + 0.065 * sin(phase + 1.3))
                 * (1.0 - 0.34 * wind.x * min(1., h));
    float drag = 1.0 - exp(-2.3 * h);
    float crosswind = -0.084 * position.z * wind.y + 0.115 * sin(gust) + 0.095 * curl;
    float aft = -0.07 - 1.26 * wind.x + 0.079 * position.x * wind.y + 0.085 * cos(phase);
    return seed.y * h * vec3(crosswind * drag, lift, aft * drag);
  }`;

const RIBBON = FLOW + `
  attribute vec2 corner;
  varying vec2 vQ;
  varying float vPhase;
  void main() {
    float h = corner.y;
    vec3 offset = plume(h);
    vec4 eye = modelViewMatrix * vec4(position + offset, 1.);
    // Spread the sheet across the projected trajectory, including overhead views.
    vec2 axis = (modelViewMatrix * vec4(plume(h + 0.035) - offset, 0.)).xy;
    vec2 right = vec2(axis.y, -axis.x);
    right = dot(right,right) > 0.00001 ? normalize(right) : vec2(1., 0.);
    float width = seed.y * (0.235 + 0.095 * seed.z) * (1.0 - 0.37 * h);
    eye.xy += right * corner.x * width * length(modelMatrix[0].xyz);
    vQ = corner;
    vPhase = seed.x * 51.7 + seed.z * 19.;
    gl_Position = projectionMatrix * eye;
  }`;

const TONGUES = `
  uniform float uT;
  varying vec2 vQ;
  varying float vPhase;
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
               mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  void main() {
    float h = vQ.y;
    vec2 p = vec2(vQ.x * 1.9 + vPhase, h * 4.2 - 3.5 * uT);
    float fold = noise(p * 0.7 + vec2(0.24 * uT, vPhase)) - 0.5;
    p.x += fold * 1.6;
    float n = 0.64 * noise(p) + 0.36 * noise(p * 2.3 + vec2(vPhase, uT));
    float r = abs(vQ.x + 0.4 * fold);
    float fuel = 1.01 - 1.24 * h - r * 0.92 + (n - 0.5) * (0.68 + h * 0.68);
    float envelope = (1. - smoothstep(0.74, 1., abs(vQ.x))) *
                     (1. - smoothstep(0.82, 1., h)) * smoothstep(0., 0.085, h);
    float fire = smoothstep(-0.11, 0.18, fuel) * envelope;
    float smoke = (1. - fire) * envelope * smoothstep(0.38, 0.8, h) *
                  smoothstep(0.16, 0.86, n - r * 0.4) * 0.48;
    vec3 heat = mix(vec3(0.87,0.032,0.004), vec3(1.28,0.36,0.015), smoothstep(0.,0.54,fuel));
    heat = mix(heat, vec3(1.53,1.04,0.36), smoothstep(0.45,0.95,fuel));
    // Premultiplied heat with a soft, light-absorbing smoke crown.
    gl_FragColor = vec4(heat * fire * 0.83 + vec3(0.12,0.086,0.075) * smoke,
                        min(1., fire * 0.74 + smoke));
  }`;

const SPARKS = FLOW + `
  varying float vAge;
  void main() {
    float age = fract(seed.x + uT * (0.46 + 0.49 * seed.z));
    vec3 drift = plume(age * 1.28);
    drift.x += (seed.z - 0.5) * age * 2.8;
    drift.y += (2.2 + seed.z * 1.9) * age - 2.35 * age * age;
    drift.z -= age * age * (0.9 + 2.4 * uFireTrail.x);
    vec4 eye = modelViewMatrix * vec4(position + drift, 1.);
    gl_Position = projectionMatrix * eye;
    gl_PointSize = clamp((1. - age * 0.52) * (160. + 185. * seed.z) / max(1., -eye.z), 1.2, 8.);
    vAge = age;
  }`;

const COOL = `
  varying float vAge;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float glow = (1. - smoothstep(0.08,0.49,r)) * smoothstep(0.,0.09,vAge)
                 * (1. - smoothstep(0.56,1.,vAge));
    gl_FragColor = vec4(mix(vec3(1.,0.92,0.43),vec3(1.,0.12,0.01),vAge), glow);
  }`;

// A single repeatable, smooth noise field replaces the three hash-based
// fragment noise evaluations on the detailed High ribbons. The small R8
// texture is built once, only when a High art ship needs the textured field;
// its mip chain keeps distant flame detail from pixellating or shimmering.
let fireNoiseTexture = null;
function fireNoise() {
  if (fireNoiseTexture) return fireNoiseTexture;
  const side=128, cells=16, grid=new Float32Array(cells*cells);
  let rng=0xb53a91cd;
  for(let i=0;i<grid.length;i++) {
    rng ^= rng<<13; rng ^= rng>>>17; rng ^= rng<<5;
    grid[i]=(rng>>>0)/4294967296;
  }
  const at=(x,y)=>grid[((y+cells)%cells)*cells+(x+cells)%cells];
  const bytes=new Uint8Array(side*side);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++) {
    const px=(x+.5)*cells/side,py=(y+.5)*cells/side;
    const ix=Math.floor(px),iy=Math.floor(py);
    let a=px-ix,b=py-iy; a=a*a*(3-2*a); b=b*b*(3-2*b);
    const n0=at(ix,iy)*(1-a)+at(ix+1,iy)*a;
    const n1=at(ix,iy+1)*(1-a)+at(ix+1,iy+1)*a;
    bytes[y*side+x]=Math.round(255*(n0+(n1-n0)*b));
  }
  const texture=new THREE.DataTexture(bytes,side,side,THREE.RedFormat);
  texture.colorSpace=THREE.NoColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  fireNoiseTexture=texture;
  return texture;
}

// The original tall fields remain the only fire layer. Slightly broaden the
// ignition foot, then taper the upper ribbon to avoid enlarging the moving
// silhouette or filling the stern with extra blended fragments.
const TEXTURED_RIBBON=RIBBON.replace('eye.xy += right * corner.x * width * length(modelMatrix[0].xyz);',
  'eye.xy += right * corner.x * width * mix(1.12,0.94,smoothstep(.12,.66,h)) * length(modelMatrix[0].xyz);');
const TEXTURED_TONGUES=`
  uniform float uT;
  uniform sampler2D uFireNoise;
  varying vec2 vQ;
  varying float vPhase;
  void main() {
    float h=vQ.y;
    float envelope=(1.-smoothstep(.74,1.,abs(vQ.x)))*(1.-smoothstep(.82,1.,h))*smoothstep(0.,.085,h);
    if(envelope<.003) discard;
    vec2 p=vec2(vQ.x*1.9+vPhase,h*4.2-3.5*uT);
    float fold=texture2D(uFireNoise,(p*.7+vec2(.24*uT,vPhase))*.0625).r-.5;
    p.x+=fold*1.6;
    float n=.64*texture2D(uFireNoise,p*.0625).r
      +.36*texture2D(uFireNoise,(p*2.3+vec2(vPhase,uT))*.0625).r;
    float r=abs(vQ.x+.4*fold);
    float fuel=1.01-1.24*h-r*.92+(n-.5)*(.68+h*.68);
    float fire=smoothstep(-.11,.18,fuel)*envelope;
    float smoke=(1.-fire)*envelope*smoothstep(.38,.8,h)*smoothstep(.16,.86,n-r*.4)*.48;
    vec3 heat=mix(vec3(.87,.032,.004),vec3(1.28,.36,.015),smoothstep(0.,.54,fuel));
    heat=mix(heat,vec3(1.53,1.04,.36),smoothstep(.45,.95,fuel));
    gl_FragColor=vec4(heat*fire*.83+vec3(.12,.086,.075)*smoke,min(1.,fire*.74+smoke));
  }`;

// Fitted ship fires: a narrow turbulent hot core and broken tongues gather
// into translucent, charcoal smoke. Shared noise and two existing FX draws;
// no additional lights, billboards, textures, or draw calls.
const FITTED_RIBBON=RIBBON.replace('varying float vPhase;','varying float vPhase; varying float vViewZ;').replace('vQ = corner;','vQ = corner; vViewZ = -eye.z;').replace('plume(h + 0.035) - offset','plume(1.0)').replace(
  'float width = seed.y * (0.235 + 0.095 * seed.z) * (1.0 - 0.37 * h);',
  'float width = seed.y * (0.218 + 0.065 * seed.z) * mix(.98,1.12,smoothstep(.44,.83,h)) * (1.-.52*smoothstep(.73,1.,h));'
);
const FITTED_FIELD=`
  uniform float uT;
  varying vec2 vQ;
  varying float vPhase;
  varying float vViewZ;
  FIRE_NOISE
  void main() {
    float h=vQ.y, x=vQ.x;
    float edge=(1.-smoothstep(.55,1.,abs(x)))*(1.-smoothstep(.72,1.,h))*smoothstep(0.,.06,h)*smoothstep(.60,3.45,vViewZ);
    if(edge<.003) discard;
    // Advection stretches cells vertically. Irregular per-plume local
    // phase prevents every sheet from flaring in lockstep.
    vec2 p=vec2(x*2.7+vPhase,h*4.7-uT*2.55);
    float fold=sampleNoise(p*.61+vec2(.12*uT,2.17))-.5;
    p.x += fold*(.7+1.4*h);
    float n=fold+.5, detail=sampleNoise(p*2.65+vec2(vPhase, .31*uT));
    float neck=abs(x+.52*fold+(detail-.5)*.14);
    float fuel=1.05-1.44*h-neck*.87+(n-.5)*(.78+h*.9)+(detail-.5)*.37;
    float hot=smoothstep(-.12,.19,fuel)*edge*(1.-smoothstep(.70,.90,h));
    float core=smoothstep(.38,.80,fuel)*(.70+.30*detail);
    vec3 flame=mix(vec3(.42,.021,.004),vec3(.92,.18,.015),smoothstep(-.08,.48,fuel));
    flame=mix(flame,vec3(.99,.63,.19),core);
    // Internal pockets of transparent dark flow avoid the uniformly opaque yellow slab.
    float alpha=hot*mix(.52,.86,smoothstep(.02,.64,fuel))*(.77+.23*n);
    float smoke=edge*smoothstep(.24,.58,h)*smoothstep(.23,.81,.68*n+.32*detail-neck*.24);
    smoke*=.29*(1.-hot*.78)*(1.-smoothstep(.69,1.,h));
    vec3 soot=mix(vec3(.055,.042,.035),vec3(.20,.165,.13),detail);
    // Strict premultiplied contribution for the existing blend equation.
    gl_FragColor=vec4(flame*alpha+soot*smoke*(1.-alpha),alpha+smoke*(1.-alpha));
  }`;
const FITTED_HIGH=FITTED_FIELD.replace(
`    float smoke=edge*smoothstep(.24,.58,h)*smoothstep(.23,.81,.68*n+.32*detail-neck*.24);
    smoke*=.29*(1.-hot*.78)*(1.-smoothstep(.69,1.,h));
    vec3 soot=mix(vec3(.055,.042,.035),vec3(.20,.165,.13),detail);
`,
`    // Smoke gathers directly above the burning timber, where oxidation
    // leaves the flame transparent. Reuse the same two advected samples
    // and the existing ribbon silhouette; no extra smoke sheet.
    float smoke=edge*smoothstep(.28,.55,h)*smoothstep(.12,.68,.68*n+.32*detail-neck*.22);
    smoke*=.56*(1.-hot*.85)*(1.-smoothstep(.79,1.,h));
    vec3 soot=mix(vec3(.047,.039,.035),vec3(.14,.123,.109),detail);
`).replace('FIRE_NOISE',
  'uniform sampler2D uFireNoise; float sampleNoise(vec2 p){return texture2D(uFireNoise,p*.0625).r;}');
const FITTED_LOW=FITTED_FIELD.replace('FIRE_NOISE',
  TONGUES.slice(TONGUES.indexOf('float hash('),TONGUES.indexOf('  void main()'))+'float sampleNoise(vec2 p){return noise(p);}');
const FITTED_SPARKS=SPARKS.replace('(160. + 185. * seed.z)', '(105. + 130. * seed.z)').replace('1.2, 8.', '1.0, 5.');

export function attachFire(ship, ctx, geometry, clock) {
  const state = motionOf(ship);
  const textured=ctx.quality!=='low'&&geometry.textured===true;
  const fitted=geometry.fitted===true;
  const uniforms = { uT: clock, uShipMotion: state.flow, uFireTrail: state.trail };
  if (textured) uniforms.uFireNoise = { value: fireNoise() };
  const common = { uniforms, transparent: true, depthWrite: false };
  const sheet = new THREE.ShaderMaterial({
    ...common, vertexShader: fitted ? FITTED_RIBBON : textured ? TEXTURED_RIBBON : RIBBON, fragmentShader: fitted ? (textured ? FITTED_HIGH : FITTED_LOW) : textured ? TEXTURED_TONGUES : TONGUES, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
  });
  sheet.forceSinglePass = true;
  const sparks = new THREE.ShaderMaterial({
    ...common, vertexShader: fitted ? FITTED_SPARKS : SPARKS, fragmentShader: COOL, blending: THREE.AdditiveBlending
  });
  const flames = new THREE.Mesh(geometry.flames, sheet);
  const embers = new THREE.Points(geometry.embers, sparks);
  flames.userData.fzFlames = true;
  flames.renderOrder = 5;
  embers.renderOrder = 6;
  for (const obj of [flames, embers]) {
    obj.frustumCulled = false;
    obj.userData.sharedGeo = true;
    obj.userData.dispose = () => obj.material.dispose();
    ctx.add(obj);
  }
  return flames;
}

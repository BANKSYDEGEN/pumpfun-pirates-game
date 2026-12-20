// Fire and sparks share the same rail emitters. Only the two motion vectors
// change per ship. The vertex shader integrates a curved path from each root.
import * as THREE from 'three';
import { motionOf } from '../../../js/shipMotion.js';

export function fireGeometry(anchors, seeds, low) {
  const rows = low ? 5 : 10, sparks = low ? 1 : 3;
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
  return { flames, embers: geometry(points, phases) };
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

export function attachFire(ship, ctx, geometry, clock) {
  const state = motionOf(ship);
  const uniforms = { uT: clock, uShipMotion: state.flow, uFireTrail: state.trail };
  const common = { uniforms, transparent: true, depthWrite: false };
  const sheet = new THREE.ShaderMaterial({
    ...common, vertexShader: RIBBON, fragmentShader: TONGUES, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
  });
  sheet.forceSinglePass = true;
  const sparks = new THREE.ShaderMaterial({
    ...common, vertexShader: SPARKS, fragmentShader: COOL, blending: THREE.AdditiveBlending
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

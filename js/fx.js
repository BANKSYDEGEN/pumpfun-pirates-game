import * as THREE from 'three';
import { waveHeight } from './ocean.js';
import { toonRamp } from './toon.js';

import { shipShotPalette } from './shipPaint.js';

// Resolve only the displayed compiled model's finite authored palette.
export function shipRoundShotSkin(owner) {
  const ud=owner?.mesh?.userData;
  const id=ud?.shotPaint || ud?.skinId;
  return shipShotPalette(id) ? id : 'classic';
}

// Only active point/instance rows draw. Each private attribute has one
// reusable range; a new update replaces it because every current active row
// is already valid in the backing array, even when a frame was not rendered.
function activeAttr(attr) {
  const range = { start: 0, count: 0 };
  attr.onUpload(() => attr.clearUpdateRanges());
  return { attr, range };
}
function uploadActive(attrs, count) {
  if (!count) return;
  for (const { attr, range } of attrs) {
    attr.clearUpdateRanges();
    if (count < attr.count) {
      range.count = count * attr.itemSize;
      attr.updateRanges.push(range);
    }
    attr.needsUpdate = true;
  }
}

// Pooled GPU point particles. Two pools: normal-blend (smoke, spray, foam) and additive (fire, flashes).
class Pool {
  constructor(cap, additive, low = false) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 3); this.vel = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 3); this.size = new Float32Array(cap); this.alpha = new Float32Array(cap);
    this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.grav = new Float32Array(cap);
    this.grow = new Float32Array(cap); this.float = new Uint8Array(cap); this.drag = new Float32Array(cap); this.a0 = new Float32Array(cap);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.uploads = Object.values(g.attributes).map(activeAttr);
    this.uniforms = { uScale: { value: 400 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      // Negative point size tags cannon smoke inside the existing soft pool.
      // Sprays, muzzle embers and every other effect still use their original round kernel.
      defines: additive ? {} : { CANNON_SMOKE: 1, ...(low ? {} : { SMOKE_BILLOW: 1 }) },
      vertexShader: `uniform float uScale; attribute vec3 aColor; attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA;
        #ifdef CANNON_SMOKE
          varying float vSmoke;
        #endif
        void main(){ vC=aColor; vA=aAlpha; vec4 mv = modelViewMatrix*vec4(position,1.0);
          float limit=160.0;
          #ifdef CANNON_SMOKE
            vSmoke = aSize < 0.0 ? abs(aSize) : 0.0;
            if(vSmoke > 0.) limit=${low ? '80.0' : '128.0'};
          #endif
          gl_PointSize = min(abs(aSize) * uScale / max(-mv.z, 0.1), limit); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        #ifdef CANNON_SMOKE
          varying float vSmoke;
          #ifdef SMOKE_BILLOW
            float ashHash(vec2 p){ p=fract(p*vec2(.1031,.11369)); p+=dot(p,p.yx+19.19); return fract(p.x*p.y); }
            float ashNoise(vec2 p){
              vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
              return mix(mix(ashHash(i),ashHash(i+vec2(1,0)),f.x),mix(ashHash(i+vec2(0,1)),ashHash(i+1.),f.x),f.y);
            }
          #endif
        #endif
        void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d); if(r>0.5) discard;
          #ifdef CANNON_SMOKE
            if(vSmoke > 0.){
              // Bright shoulder of the billow toward the sky, with a darker ash core.
              // A slowly unfurling, irregular edge reads as smoke rather than a white ball.
              float density=1.0-smoothstep(.12,.48,length(d*vec2(1.,1.11)));
              float detail=.5;
              #ifdef SMOKE_BILLOW
                vec2 q=d*4.3+vec2(vC.r*77.0, vC.b*43.0);
                detail=ashNoise(q+vec2(vSmoke*.13,-vSmoke*.11));
                float lobe=length(d*vec2(1.,1.08))+(.50-detail)*.19;
                density=(1.0-smoothstep(.06,.48,lobe))*mix(.72,1.,detail);
              #endif
              density *= 1.0-smoothstep(.40,.50,r);
              vec3 ash=vC*mix(.78,1.13,clamp(.43-d.y*.85+detail*.17,0.,1.));
              gl_FragColor=vec4(ash,vA*density); return;
            }
          #endif
          gl_FragColor=vec4(vC, vA*smoothstep(0.5,0.15,r));
        }`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false;
  }
  emit(p, v, { color = [1, 1, 1], size = 1, life = 1, grav = 0, grow = 0, alpha = 1, float = false, drag = 0 } = {}) {
    let i = this.n < this.cap ? this.n++ : Math.floor(Math.random() * this.cap);
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3); this.col.set(color, i * 3);
    this.size[i] = size; this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.grow[i] = grow;
    this.a0[i] = alpha; this.alpha[i] = alpha; this.float[i] = float ? 1 : 0; this.drag[i] = drag;
  }
  // [aaa water] allocation-free emit for hot paths (bow spray, splashes)
  emitRaw(px, py, pz, vx, vy, vz, r, g, b, size, life, grav, grow, alpha, float, drag) {
    const i = this.n < this.cap ? this.n++ : Math.floor(Math.random() * this.cap), k = i * 3;
    this.pos[k] = px; this.pos[k + 1] = py; this.pos[k + 2] = pz; this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.col[k] = r; this.col[k + 1] = g; this.col[k + 2] = b;
    this.size[i] = size; this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.grow[i] = grow;
    this.a0[i] = alpha; this.alpha[i] = alpha; this.float[i] = float ? 1 : 0; this.drag[i] = drag;
  }
  update(dt, t) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this._kill(i); continue; }
      const k = i * 3, dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[k] *= dr; this.vel[k + 2] *= dr; this.vel[k + 1] = this.vel[k + 1] * dr - this.grav[i] * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.float[i]) this.pos[k + 1] = waveHeight(this.pos[k], this.pos[k + 2], t) + 0.15;
      this.size[i] += this.grow[i] * dt;
      const f = this.life[i] / this.max[i];
      if (this.size[i] < 0) {
        // Smoke births behind the flash, then dissipates while expanding, never
        // flashing at peak opacity on frame one or shrinking into a ball.
        const start = Math.min(1, (1 - f) * 10), end = Math.min(1, f * 1.65);
        this.alpha[i] = this.a0[i] * start * start * (3 - 2 * start) * end * end * (3 - 2 * end);
      } else this.alpha[i] = this.a0[i] * Math.min(1, f * 2.2);
      i++;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    uploadActive(this.uploads, this.n);
  }
  _kill(i) {
    const j = --this.n;
    if (i === j) return;
    for (const [arr, s] of [[this.pos, 3], [this.vel, 3], [this.col, 3]]) arr.copyWithin(i * s, j * s, j * s + s);
    for (const arr of [this.size, this.alpha, this.life, this.max, this.grav, this.grow, this.float, this.drag, this.a0]) arr[i] = arr[j];
  }
  clear() { this.n = 0; }
}

// Chunky cartoon puffs: instanced low-poly balls that swell then shrink away (no alpha fade).
class Puffs {
  constructor(cap, material) {
    this.cap = cap; this.n = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.uploads = [this.mesh.instanceMatrix, this.mesh.instanceColor].map(activeAttr);
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.p = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3); this.s = new Float32Array(cap); this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.rot = new Float32Array(cap); this.c = new Float32Array(cap * 3); this.drag = new Float32Array(cap); this.lift = new Float32Array(cap);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
  }
  emit(p, v, { size = 1, life = 1, color = [1, 1, 1], drag = 1.5, lift = 0 } = {}) {
    const i = this.n < this.cap ? this.n++ : Math.floor(Math.random() * this.cap);
    this.p.set([p.x, p.y, p.z], i * 3); this.v.set([v.x, v.y, v.z], i * 3); this.c.set(color, i * 3);
    this.s[i] = size; this.life[i] = life; this.max[i] = life; this.rot[i] = Math.random() * 6; this.drag[i] = drag; this.lift[i] = lift;
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this._kill(i); continue; }
      const k = i * 3, dr = Math.max(0, 1 - this.drag[i] * dt);
      this.v[k] *= dr; this.v[k + 1] = this.v[k + 1] * dr + this.lift[i] * dt; this.v[k + 2] *= dr;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      i++;
    }
    for (let j = 0; j < this.n; j++) {
      const f = 1 - this.life[j] / this.max[j];               // 0 -> 1
      const sc = this.s[j] * (f < 0.18 ? 0.4 + f / 0.18 * 0.6 : 1 - Math.pow((f - 0.18) / 0.82, 2) * 0.95) * (1 + f * 0.6);
      this._v.set(this.p[j * 3], this.p[j * 3 + 1], this.p[j * 3 + 2]);
      this._q.setFromEuler(this._e.set(this.rot[j], this.rot[j] * 0.7 + f, 0));
      this._m.compose(this._v, this._q, this._s.set(sc, sc, sc));
      this.mesh.setMatrixAt(j, this._m);
      this.mesh.instanceColor.setXYZ(j, this.c[j * 3], this.c[j * 3 + 1], this.c[j * 3 + 2]);
    }
    this.mesh.count = this.n;
    uploadActive(this.uploads, this.n);
  }
  _kill(i) {
    const j = --this.n; if (i === j) return;
    for (const [a, s] of [[this.p, 3], [this.v, 3], [this.c, 3]]) a.copyWithin(i * s, j * s, j * s + s);
    for (const a of [this.s, this.life, this.max, this.rot, this.drag, this.lift]) a[i] = a[j];
  }
  clear() { this.n = 0; this.mesh.count = 0; }
}

// Flat expanding foam rings on the water (splashes, sinking, landing loot)
class Rings {
  constructor(cap) {
    this.items = [];
    const geo = new THREE.RingGeometry(0.75, 1, 28, 1); geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < cap; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe6f7f8, transparent: true, depthWrite: false, opacity: 0 }));
      m.visible = false; m.frustumCulled = false; m.renderOrder = 1;
      this.items.push({ m, life: 0, max: 1, r0: 1, r1: 5 });
    }
    this.next = 0;
  }
  emit(p, r0 = 0.8, r1 = 6, life = 1.2) {
    const it = this.items[this.next]; this.next = (this.next + 1) % this.items.length;
    Object.assign(it, { life, max: life, r0, r1, x: p.x, z: p.z }); it.m.visible = true;
  }
  update(dt, t) {
    for (const it of this.items) {
      if (!it.m.visible) continue;
      it.life -= dt; if (it.life <= 0) { it.m.visible = false; continue; }
      const f = 1 - it.life / it.max, r = it.r0 + (it.r1 - it.r0) * (1 - Math.pow(1 - f, 2.2));
      it.m.scale.set(r, 1, r); it.m.position.set(it.x, waveHeight(it.x, it.z, t) + 0.12, it.z);
      it.m.material.opacity = 0.85 * (1 - f);
    }
  }
  clear() { for (const it of this.items) it.m.visible = false; }
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);

export class FX {
  constructor(scene, quality) {
    const cap = quality === 'low' ? 1400 : quality === 'ultra' ? 6000 : 3500; // [ultra] more spray / embers
    this.shotHeight = { value: 800 };
    this.sightPixelRatio = { value: 1 };
    this.sight = this.createSight();
    this.sightPoint = new THREE.Vector3();
    this.soft = new Pool(cap, false, quality === 'low'); this.glow = new Pool(Math.floor(cap / 2), true);
    // The transparent, depth-writing ocean is drawn at order 2. Submit ash
    // and sights afterwards, with the normal depth test against hulls/land.
    this.soft.points.renderOrder = 3;
    this.glow.points.renderOrder = 4;
    this.sight.renderOrder = 5;
    scene.add(this.sight);
    this.cannonPuffs = quality === 'low' ? 3 : quality === 'ultra' ? 7 : 5;
    scene.add(this.soft.points, this.glow.points);
    this.q = quality === 'low' ? 0.5 : quality === 'ultra' ? 1.6 : 1;
    this.bowDetail = quality === 'high' || quality === 'ultra';
    const low = quality === 'low';
    this.puff = new Puffs(low ? 120 : 320, new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp() }));
    const fireMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); fireMat.color.setScalar(1);
    this.fire = new Puffs(low ? 60 : 160, fireMat);
    this.rings = new Rings(low ? 10 : 22);
    scene.add(this.puff.mesh, this.fire.mesh, ...this.rings.items.map(i => i.m));
    this._pv = new THREE.Vector3(); this._vv = new THREE.Vector3();
  }
  setScale(s, height = 800, ratio = 1) {
    this.soft.uniforms.uScale.value = this.glow.uniforms.uScale.value = s;
    this.shotHeight.value = height;
    this.sightPixelRatio.value = ratio;
  }
  // Keep the physical mesh at the barrel. Once its projection gets very
  // small, preserve a few pixels of iron and sky reflection, in the same
  // opaque, depth-tested draw. No halo, extra lights or collider scaling.
  roundShotMaterial(radius, maxRadius, skin = 'classic') {
    const palette = shipShotPalette(skin);
    const tint = palette ? new THREE.Color(palette.body) : new THREE.Color();
    const glint = palette ? new THREE.Color(palette.glint) : new THREE.Color();
    const material = new THREE.ShaderMaterial({
      uniforms: { uHeight: this.shotHeight, uRadius: { value: radius }, uMax: { value: maxRadius },
        uSkin: { value: palette ? 1 : 0 }, uTint: {value:tint}, uGlint:{value:glint} },
      vertexShader: `
        uniform float uHeight, uRadius, uMax;
        varying vec3 vNormalEye;
        varying float vFar;
        void main(){
          vec4 eye = modelViewMatrix[3];
          float depth = max(.01, -eye.z);
          float pixel = 2. * depth / (max(1.,uHeight) * projectionMatrix[1][1]);
          float desired = pixel * clamp(uHeight * .0048, 3.9, 5.2);
          float r = clamp(desired, uRadius, uMax);
          vFar = smoothstep(uRadius * .45, uRadius * 1.4, desired);
          vNormalEye = normalMatrix * normal;
          gl_Position = projectionMatrix * (eye + modelViewMatrix * vec4(position * (r/uRadius), 0.));
        }`,
      fragmentShader: `
        uniform float uSkin;
        uniform vec3 uTint, uGlint;
        varying vec3 vNormalEye;
        varying float vFar;
        void main(){
          vec3 n = normalize(vNormalEye);
          float sky = smoothstep(-.12, .90, n.y);
          float glint = pow(max(0.,dot(n,normalize(vec3(-.42,.66,.66)))), 13.);
          float rim = 1. - smoothstep(.23, .64 + .24*vFar, n.z);
          vec3 iron = mix(vec3(.009,.008,.009),vec3(.13,.16,.19),sky);
          vec3 light = mix(vec3(.49,.52,.55),vec3(.98,.82,.57),sky);
          iron = mix(iron, uTint * mix(.25, .88, sky), uSkin);
          light = mix(light, uGlint, uSkin);
          gl_FragColor = vec4(iron + light * (rim * (.37+.49*vFar) + glint*.67), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    // Ash remains ash; just a small reflection of the colored shot. Cached
    // once per material, consumed by the existing particle pool without allocation.
    material.userData.shotAsh = palette ? [.85*.84+glint.r*.16,.81*.84+glint.g*.16,.73*.84+glint.b*.16] : null;
    return material;
  }
  createSight() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 16), 3).setUsage(THREE.DynamicDrawUsage));
    const fade = new Float32Array(16);
    for (let i = 0; i < 16; i++) fade[i] = .74 - .52 * (i / 15) ** 2;
    g.setAttribute('aFade', new THREE.BufferAttribute(fade, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthTest: true, depthWrite: false,
      uniforms: { uRatio: this.sightPixelRatio },
      vertexShader: `
        uniform float uRatio; attribute float aFade; varying float vFade;
        void main(){
          vFade = aFade;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
          gl_PointSize = (3.6 + 3.1*aFade) * uRatio;
        }`,
      fragmentShader: `
        varying float vFade;
        void main(){
          float r = length(gl_PointCoord - .5);
          vec3 c = mix(vec3(1.,.89,.62), vec3(.09,.07,.05), smoothstep(.19,.37,r));
          gl_FragColor = vec4(c, vFade * (1.-smoothstep(.32,.50,r)));
          #include <colorspace_fragment>
        }`
    });
    const points = new THREE.Points(g, m);
    points.name = 'cannon_sight'; points.frustumCulled = false; points.visible = false;
    return points;
  }
  hideSight() { this.sight.visible = false; }
  showSight(p, v, gravity, duration, blocked, shore = false) {
    const g = this.sight.geometry, attr = g.attributes.position, q = this.sightPoint;
    const n = Math.min(16, Math.max(5, Math.ceil(duration * 14)));
    let count = 0;
    for (let i = 1; i <= n; i++) {
      const f = i / n, t = duration * (shore ? f * (.15 + .85 * f) : f);
      q.set(p.x + t * v.x, p.y + t * (v.y - .5 * gravity * t), p.z + t * v.z);
      if (blocked(q)) break;
      attr.setXYZ(count++, q.x, q.y, q.z);
    }
    attr.needsUpdate = true; g.setDrawRange(0, count);
    this.sight.visible = count > 0;
  }
  n(c) { return Math.max(1, Math.round(c * this.q)); }
  muzzle(p, dir) {
    // A compact flash + warm sparks in the existing additive pool. The old
    // opaque HDR mesh read as a second bright, solid ball in a broadside.
    this.glow.emitRaw(p.x, p.y, p.z, dir.x * 4.1, .44, dir.z * 4.1,
      1.42, .77, .30, rnd(.56, .72), rnd(.09, .13), 0, -.95, .86, false, 5);
    for (let i = 0; i < this.n(10); i++) this.glow.emit(p, V(dir.x * rnd(4, 12) + rnd(-1, 1), rnd(-0.5, 2), dir.z * rnd(4, 12) + rnd(-1, 1)), { color: [1, rnd(0.5, 0.8), 0.2], size: rnd(.24, .59), life: rnd(.10, .25), alpha:.65, drag: 4 });
    // Layer a nearer ash core and a trailing, rising shell using fewer
    // sprites than the old puff+sphere pair (3/5/7 across the three tiers).
    for (let i = 0; i < this.cannonPuffs; i++) {
      const u = i / (this.cannonPuffs - 1), cross = rnd(-.64, .64) * (.63 + u * .64), along = .20 + .66 * u, v = 2.15 + u * 3.55;
      const ash = rnd(.56, .69) + .055 * u, gray = ash * .97, blue = ash * .91;
      this.soft.emitRaw(p.x + dir.x * along + dir.z * cross, p.y + .11 + rnd(-.12, .25), p.z + dir.z * along - dir.x * cross,
        dir.x * v + dir.z * cross * 1.7 + .22, rnd(.71, 1.83) + .47 * (1 - u), dir.z * v - dir.x * cross * 1.7 + .37,
        ash, gray, blue, -(1.36 + .51 * u + rnd(0, .36)), rnd(1.6, 2.32), -.16, -(1.55 + 1.1 * u), .51 + .15 * (1 - u), false, 1.34);
    }
  }
  // [aaa water] cannonball splash: central column, crown sheet, drifting mist, foam rings + floating foam (allocation-free)
  splash(p) {
    const x = p.x, y = p.y, z = p.z, R = Math.random;
    this.rings.emit(p, 0.6, 5.5, 1.3); this.rings.emit(p, 0.3, 3, 0.9);
    for (let i = 0; i < this.n(6); i++) { this._pv.set(x + (R() - 0.5) * 1.2, y + 0.2, z + (R() - 0.5) * 1.2); this._vv.set((R() - 0.5) * 3, 6 + R() * 6, (R() - 0.5) * 3); this.puff.emit(this._pv, this._vv, { size: 0.55 + R() * 0.5, life: 0.6 + R() * 0.3, color: [0.82, 0.95, 0.98], drag: 0.6, lift: -14 }); }
    for (let i = 0; i < this.n(18); i++) { const a = R() * 6.28, s = R() * 1.2; this.soft.emitRaw(x, y + 0.2, z, Math.cos(a) * s, 9 + R() * 8, Math.sin(a) * s, 0.88, 0.95, 0.98, 0.8 + R() * 0.9, 0.9 + R() * 0.6, 20, 0.4, 0.9, false, 0.2); } // column
    for (let i = 0; i < this.n(24); i++) { const a = R() * 6.28, s = 2.5 + R() * 3.5; this.soft.emitRaw(x, y + 0.1, z, Math.cos(a) * s, 4 + R() * 5, Math.sin(a) * s, 0.85, 0.93, 0.96, 0.35 + R() * 0.45, 0.6 + R() * 0.5, 18, 0, 0.85, false, 0.4); } // crown
    for (let i = 0; i < this.n(6); i++) { const a = R() * 6.28; this.soft.emitRaw(x, y + 0.8 + R(), z, Math.cos(a) * 1.5, 1 + R() * 1.5, Math.sin(a) * 1.5, 0.8, 0.87, 0.9, 2 + R() * 1.5, 1.2 + R() * 0.8, 0, 2.2, 0.28, false, 1.5); } // mist
    for (let i = 0; i < this.n(10); i++) { const a = R() * 6.28; this.soft.emitRaw(x, y, z, Math.cos(a) * 2.5, 0, Math.sin(a) * 2.5, 0.85, 0.9, 0.92, 1 + R(), 1.5 + R(), 0, 0, 0.6, true, 1.2); } // floating foam
  }
  // [aaa water] bow spray: droplets thrown off both sides of the bow + a little mist; stronger with speed and when the bow plunges
  bowSpray(x, y, z, fx, fz, sN, plunge, across) {
    if (this.bowDetail && across !== undefined) {
      // Keep the same three particles (plus the existing optional mist) and
      // random draws per burst; separate low sheet, flying droplets and haze.
      const R = Math.random, side = R() < 0.5 + across * 0.26 ? 1 : -1;
      const px = fz * side, pz = -fx * side, speed = Math.min(sN, 1.75);
      const bias = 1 + 0.20 * across * side, k = 0.65 + speed;
      for (let i = 0; i < 3; i++) {
        const a = R(), b = R(), c = R(), impact = plunge ? R() : 0, size = R(), time = R();
        const sheet = i === 0, wing = i === 1;
        const out = ((sheet ? 3.6 : wing ? 4.4 : 2.5) + a * 1.4) * k * bias;
        const fw = ((sheet ? 2.4 : wing ? 3.4 : 2.3) + b * 1.45) * k;
        const up = (sheet ? 0.65 + c * 0.62 : (wing ? 1.8 : 2.8) + c * 1.45) * k
          + (plunge ? (sheet ? 0.42 : 1.2 + impact * 1.45) * bias : 0);
        const offset = sheet ? .22 : wing ? .34 : .12;
        this.soft.emitRaw(x + px * offset, y + (sheet ? 0.01 : 0.08), z + pz * offset,
          px * out + fx * fw, up, pz * out + fz * fw, sheet ? 0.80 : 0.90, 0.94, 0.98,
          (sheet ? 0.62 + size * 0.21 : 0.27 + size * 0.24) * (0.8 + speed * 0.42),
          (sheet ? 0.24 : wing ? 0.43 : 0.48) + time * 0.23, sheet ? 6.5 : 14,
          sheet ? 0.55 : 0.08, sheet ? 0.53 : 0.81, false, sheet ? 0.74 : 0.46);
      }
      if (R() < 0.35 + 0.4 * sN) this.soft.emitRaw(x + px * .48, y + 0.14, z + pz * .48,
        px * 2.3 * bias + fx * 2, 1.05, pz * 2.3 * bias + fz * 2, 0.79, 0.88, 0.93,
        0.88 + R() * 0.73, 0.49 + R() * 0.42, 0.3, 1.42, 0.15, false, 1.65);
      return;
    }
    const R = Math.random, side = R() < 0.5 ? 1 : -1, px = fz * side, pz = -fx * side, k = 0.6 + sN;
    for (let i = 0; i < 3; i++) {
      const out = (2 + R() * 3) * k, fw = (1.5 + R() * 2) * k, up = (2.5 + R() * 3) * k + (plunge ? 2.5 + R() * 2 : 0);
      this.soft.emitRaw(x + px * 0.6, y, z + pz * 0.6, px * out + fx * fw, up, pz * out + fz * fw, 0.86, 0.93, 0.96, (0.35 + R() * 0.45) * (0.8 + 0.6 * sN), 0.5 + R() * 0.45, 16, 0.3, 0.8, false, 0.3);
    }
    if (R() < 0.35 + 0.4 * sN) this.soft.emitRaw(x + px, y + 0.3, z + pz, px * 2 + fx * 2, 1.2, pz * 2 + fz * 2, 0.82, 0.88, 0.9, 1.4 + R() * 1.2, 0.6 + R() * 0.5, 0, 2, 0.22, false, 2);
  }
  hit(p) {
    // chunky toon explosion: hot core, orange balls, then dark smoke balls rolling up
    this.fire.emit(p, V(0, 0, 0), { size: 1.8, life: 0.28, color: [3.2, 2.6, 1.2], drag: 0 });
    for (let i = 0; i < this.n(7); i++) { const d = V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 6)); this.fire.emit(p, d, { size: rnd(0.6, 1.2), life: rnd(0.3, 0.55), color: [2.6, rnd(0.9, 1.5), 0.25], drag: 3 }); }
    for (let i = 0; i < this.n(6); i++) this.puff.emit(V(p.x + rnd(-1, 1), p.y + rnd(0, 1), p.z + rnd(-1, 1)), V(rnd(-1.5, 1.5), rnd(1.5, 3.5), rnd(-1.5, 1.5)), { size: rnd(0.9, 1.6), life: rnd(1.4, 2.2), color: [0.16, 0.16, 0.18], drag: 1.2, lift: 0.8 });
    for (let i = 0; i < this.n(24); i++) { const d = V(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(3, 11)); this.glow.emit(p, d, { color: [1, rnd(0.35, 0.7), 0.12], size: rnd(1.2, 3), life: rnd(0.25, 0.6), drag: 3 }); }
    for (let i = 0; i < this.n(18); i++) { const d = V(rnd(-1, 1), rnd(0.3, 1.5), rnd(-1, 1)).multiplyScalar(rnd(3, 9)); this.soft.emit(p, d, { color: [0.35, 0.22, 0.12], size: rnd(0.3, 0.6), life: rnd(1, 1.8), grav: 16 }); } // wood splinters
    for (let i = 0; i < this.n(14); i++) this.soft.emit(p, V(rnd(-1.5, 1.5), rnd(1, 3), rnd(-1.5, 1.5)), { color: [0.18, 0.18, 0.18], size: rnd(2, 3.5), grow: 3, life: rnd(1.5, 3), alpha: 0.6, drag: 1 });
  }
  smoke(p, fire) {
    if (Math.random() < 0.35) this.puff.emit(p, V(rnd(-0.4, 0.4), rnd(2, 3.5), rnd(-0.4, 0.4)), { size: rnd(0.7, 1.2), life: rnd(1.6, 2.4), color: fire ? [0.12, 0.11, 0.11] : [0.3, 0.31, 0.33], drag: 0.8, lift: 0.4 });
    if (fire && Math.random() < 0.4) this.fire.emit(p, V(rnd(-0.3, 0.3), rnd(1.5, 2.5), rnd(-0.3, 0.3)), { size: rnd(0.4, 0.75), life: rnd(0.3, 0.5), color: [2.6, 1.0, 0.2], drag: 1 });
    this.soft.emit(p, V(rnd(-0.4, 0.4), rnd(2, 4), rnd(-0.4, 0.4)), { color: [0.12, 0.12, 0.12], size: rnd(1.5, 2.5), grow: 2.5, life: rnd(2, 3.5), alpha: 0.55 });
    if (fire) this.glow.emit(p, V(rnd(-0.5, 0.5), rnd(1.5, 3), rnd(-0.5, 0.5)), { color: [1, 0.45, 0.1], size: rnd(0.8, 1.6), life: rnd(0.3, 0.6) });
  }
  wake(p, side) {
    this.soft.emit(p, V(side.x * rnd(0.6, 1.6), 0, side.z * rnd(0.6, 1.6)), { color: [0.82, 0.88, 0.9], size: rnd(1.2, 2.2), grow: 0.9, life: rnd(2.5, 4), float: true, alpha: 0.5, drag: 0.6 });
  }
  spray(p, v) { this.soft.emit(p, v, { color: [0.85, 0.9, 0.93], size: rnd(0.5, 1), life: rnd(0.5, 0.9), grav: 16, alpha: 0.7 }); }
  ring(p, r0, r1, life) { this.rings.emit(p, r0, r1, life); }
  bubbles(p) {
    if (Math.random() < 0.05) this.rings.emit(V(p.x + rnd(-3, 3), 0, p.z + rnd(-4, 4)), 1, 6, 1.6); this.soft.emit(V(p.x + rnd(-3, 3), p.y, p.z + rnd(-5, 5)), V(0, 0, 0), { color: [0.8, 0.88, 0.9], size: rnd(1, 2.5), grow: 1, life: rnd(1, 2), float: true, alpha: 0.7 }); }
  sparkle(p) { this.glow.emit(V(p.x + rnd(-1, 1), p.y + rnd(0, 1.5), p.z + rnd(-1, 1)), V(0, rnd(0.5, 1.5), 0), { color: [1, 0.8, 0.45], size: rnd(0.4, 0.9), life: rnd(0.4, 0.9) }); }
  // Place ash along the short section just flown, independent of frame
  // rate or shore-gun physics substeps. Age out before it obscures the next
  // ripple. The existing particle buffer bounds memory even in large fights.
  shotTrail(b, p, dt, gravity) {
    const v = b.v, speed = Math.hypot(v.x, v.z);
    if (!(speed > 0) || !Number.isFinite(speed)) return;
    const spacing = (this.q < 1 ? .81 : .54) * (speed > 90 ? 1.85 : 1);
    const stride = spacing / speed;
    const ash=b.mesh?.material?.userData?.shotAsh;
    let t = b.ashDelay ?? stride;
    for (; t <= dt; t += stride) {
      const a = dt - t;
      const x = p.x - v.x * a, z = p.z - v.z * a;
      const y = p.y - a * (v.y + .5 * gravity * a);
      const w = speed > 90 ? 1.95 : 1.28;
      this.soft.emitRaw(x, y, z, rnd(-.16,.16), rnd(.12,.48), rnd(-.16,.16),
        ash?.[0] ?? .85, ash?.[1] ?? .81, ash?.[2] ?? .73, w * rnd(.91,1.16), rnd(.21,.32), -.24, 1.9,
        this.q < 1 ? .42 : .34, false, .7);
    }
    b.ashDelay = t - dt;
  }
  trail(p) { this.soft.emit(p, V(rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3)), { color: [0.78, 0.78, 0.76], size: rnd(0.6, 1.0), grow: 1.5, life: rnd(0.5, 0.9), alpha: 0.4 }); if (Math.random() < 0.5) this.glow.emit(p, V(0, 0, 0), { color: [1, 0.55, 0.2], size: 0.7, life: 0.12 }); }
  update(dt, t) { this.soft.update(dt, t); this.glow.update(dt, t); this.puff.update(dt); this.fire.update(dt); this.rings.update(dt, t); }
  clear() { this.hideSight(); this.soft.clear(); this.glow.clear(); this.puff.clear(); this.fire.clear(); this.rings.clear(); }
}

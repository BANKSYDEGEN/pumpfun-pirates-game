// Stylized props: treasure chests with light beams, and storm-shrouded rock islands on the horizon.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon, glowMat, outlineFor, woodTexture, goldTexture, rockTexture, rng } from './toon.js';
import { buildLighthouse, tickLighthouse } from './lighthouseKit.js';

// ---------- treasure chest (template, cloned per drop: geometry + materials are shared) ----------
let _chest = null;
function chestTemplate() {
  if (_chest) return _chest;
  const g = new THREE.Group();
  const wood = toon(0xffffff, woodTexture({ base: 0x8a5530, rows: 4, seed: 77, w: 256, h: 128 }));
  const gold = toon(0xffffff, goldTexture({ base: 0xffcd77 }));
  const iron = toon(0x2a2420);
  const box = new THREE.Mesh(new RoundedBoxGeometry(1.7, 1.0, 1.15, 2, 0.12), wood); box.position.y = 0.5; g.add(box);
  const lidGeo = new THREE.CylinderGeometry(0.58, 0.58, 1.7, 12, 1, false, 0, Math.PI); lidGeo.rotateZ(Math.PI / 2);
  const lid = new THREE.Mesh(lidGeo, wood); lid.position.set(0, 1.0, -0.12); lid.rotation.x = -0.55; g.add(lid);
  for (const x of [-0.6, 0.6]) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.16, 1.04, 1.2, 1, 0.04), gold); b.position.set(x, 0.5, 0); g.add(b);
  }
  const lock = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.36, 0.1, 1, 0.04), gold); lock.position.set(0, 0.8, 0.6); g.add(lock);
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.04), iron); key.position.set(0, 0.78, 0.66); g.add(key);
  // heaped coins + glowing gems
  const coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10);
  const r = rng(5);
  const coinGlow = glowMat(0xffcd77, 1.35);
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Mesh(coinGeo, i % 3 ? gold : coinGlow);
    c.position.set((r() - 0.5) * 1.3, 1.02 + r() * 0.25, (r() - 0.5) * 0.8); c.rotation.set(r() * 1.2, r() * 3, r() * 1.2); g.add(c);
  }
  const gemCols = [0xfa0d0d, 0x4ee37a, 0x5ab8ff];
  for (let i = 0; i < 3; i++) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), glowMat(gemCols[i], 2.2));
    gem.position.set((i - 1) * 0.42, 1.28, (r() - 0.5) * 0.4); g.add(gem);
  }
  g.add(outlineFor(box, 0.05), outlineFor(lid, 0.05));
  // vertical light beam so loot is easy to spot
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float a = pow(1.0 - vUv.y, 1.6) * (0.55 + 0.25 * sin(vUv.y * 30.0 - uTime * 6.0)); a *= 0.6 + 0.4 * sin(vUv.x * 6.2831 * 3.0 + uTime * 2.0); gl_FragColor = vec4(vec3(1.5, 1.05, 0.45) * a, a); }',
  });
  const beamGeo = new THREE.CylinderGeometry(0.75, 1.2, 26, 16, 1, true); beamGeo.translate(0, 13, 0);
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.renderOrder = 2; g.add(beam);
  g.userData.beamMat = beamMat;
  _chest = g;
  return g;
}
// [v145] BANKSY: "Make a different color drop when boss sinks and a map is dropped": the boss chest that carries YOUR treasure map
// (the killer's boss kill = a map, migration 026) is a crimson chest: a red pulsing beam (the normal gold one stays for every other
// drop), a red ring on the water and a parchment scroll with a red X floating over the coins. Visual only (same gold, same pickup).
let _mapChest = null, _mapBeam = null;
function mapChestTemplate() {
  if (_mapChest) return _mapChest;
  const base = chestTemplate(), g = base.clone(); g.userData = {};
  _mapBeam = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float a = pow(1.0 - vUv.y, 1.25) * (0.65 + 0.35 * sin(vUv.y * 22.0 - uTime * 8.0)); a *= 0.55 + 0.45 * sin(vUv.x * 6.2831 * 4.0 - uTime * 3.0); a *= 0.8 + 0.2 * sin(uTime * 4.0); gl_FragColor = vec4(vec3(1.9, 0.22, 0.16) * a, a); }',
  });
  g.traverse(o => { if (o.isMesh && o.material === base.userData.beamMat) { o.material = _mapBeam; o.scale.set(1.35, 1.5, 1.35); } });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.0, 32), glowMat(0xff2a1a, 1.8)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
  const scroll = new THREE.Group(); scroll.position.set(0, 2.35, 0);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.95), toon(0xf0dcaa, null, { side: THREE.DoubleSide })); scroll.add(paper);
  for (const y of [0.5, -0.5]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 8), toon(0x6b3b17)); r.rotation.z = Math.PI / 2; r.position.y = y; scroll.add(r); }
  const xm = glowMat(0xff2a1a, 2.0);
  for (const s of [1, -1]) for (const z of [0.012, -0.012]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.01), xm); b.rotation.z = s * 0.7; b.position.set(0.12, -0.05, z); scroll.add(b); }
  const dots = toon(0x7a1a10); for (let i = 0; i < 4; i++) for (const z of [0.012, -0.012]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.04, 6), dots); d.position.set(-0.5 + i * 0.13, 0.22 - i * 0.07, z); if (z < 0) d.rotation.y = Math.PI; scroll.add(d); }
  g.add(scroll);
  _mapChest = g;
  return g;
}
export function makeChest(opts) { const c = (opts?.map ? mapChestTemplate() : chestTemplate()).clone(); c.userData.shared = true; if (opts?.map) c.userData.mapDrop = true; return c; }
export function chestTime(t) { if (_chest) _chest.userData.beamMat.uniforms.uTime.value = t; if (_mapBeam) _mapBeam.uniforms.uTime.value = t; }

// ---------- horizon islands ----------
// A ring of craggy sea stacks that follows the camera (pure backdrop, no collisions), one with a lighthouse.
// [solid rocks] Islands / sea stacks / the lighthouse are SOLID and fixed in the world (they used to ride along with the
// camera as a backdrop). Layout is a deterministic grid (same on every PvP client): each CELL may hold one island design,
// jittered and rotated by a hash of the cell. Only the 3x3 cells around the camera are drawn (shared-geometry clones from a
// small pool). Every rock has a waterline circle used for ship push-out (slide + speed damping, no damage), AI avoidance,
// cannonball stops and spawn checks. Cheap: a cell lookup + a handful of circle tests per ship per frame.
export const ISLAND_CELL = 560;
const DESIGNS = 8, CLEAR_R = 190; // no rocks this close to the world origin (solo start, PvP arena centre)
const hash2 = (i, j, k = 0) => { const h = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return h - Math.floor(h); };
// Only the four placements explicitly authored in the Harbor. Repeated arena
// stacks and both families of lighthouse keep their old geometry and behavior.
const HARBOR_CLIFFS = Object.freeze({
  0: { x:-470, z:150,  start:3.82, turn:2.48, height:.57, lee:1, name:'Chalkcomb' },
  4: { x:70,   z:-490, start:-.42, turn:2.67, height:.80, lee:-1, name:'Split Crown' },
  6: { x:-118, z:488,  start:1.27, turn:2.38, height:.70, lee:1, name:'Sable Tooth' },
  7: { x:-360, z:-340, start:-2.08, turn:2.55, height:.63, lee:-1, name:'Amber Bluff' },
});
const hSmooth = (a,b,v) => {const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
function harborCliffGeometry(d, q, circles, low) {
  const main=circles[0], R=main.r, cap=main.h+2;
  const pos=[], rgb=[], ind=[], buckets=new Map(), route=[], landingRoute=[];
  const slate=new THREE.Color([0x857e6c,0x687276,0x6e6d65,0x967e66][[0,4,6,7].indexOf(d)]);
  const shade=new THREE.Color(0x44484a), pale=new THREE.Color(0xb3a891);
  const moss=new THREE.Color(0x566047), sand=new THREE.Color(0xb2a58b), wet=new THREE.Color(0x4a5454);
  const tint=new THREE.Color();
  function V(x,y,z,c){
    const i=pos.length/3;pos.push(Math.fround(x),Math.fround(y),Math.fround(z));rgb.push(c.r,c.g,c.b);return i;
  }
  function tri(a,b,c){ind.push(a,b,c);}
  function quad(a,b,c,d){tri(a,b,c);tri(c,b,d);}
  // These bands are part of the geometry and pigments, not separate UV shells.
  // No detached moss polygons or imported textures can float over the rim.
  function shadeAt(a,y,z=0,walk=false) {
    const k=Math.sin(a*2.15+d*.4)*.5+.5;
    if(walk) return tint.copy(sand).lerp(slate,.15+.18*k).lerp(wet,.65*(1-hSmooth(1,3.85,y)));
    const stat=.5+.5*Math.sin(y*.82+Math.sin(a*2.72+z)*.86+d*.77);
    const seam=.5+.5*Math.sin(y*.24-a*.45+d);
    const bands=.29+.20*Math.cos(y*.57+.56*Math.sin(a*3+d));
    tint.copy(slate).lerp(shade,bands+.17*stat+.11*k).lerp(pale,.23*seam);
    if(y<4.7)tint.lerp(wet,(1-hSmooth(.5,4.7,y))*.72);
    if(y>cap*.58)tint.lerp(moss,.34*hSmooth(.66,.94,seam*k)*hSmooth(cap*.58,cap*.92,y));
    return tint;
  }
  const sides=low?12:16;
  const coastBand=[[-3,.985],[.38,.968],[3.78,.868],[4.02,.57]];
  function rim(a){return .945+.045*Math.sin(a*3+d*.86)+.009*Math.sin(a*7-d);}
  const base=pos.length/3;
  for(const [y,r] of coastBand)for(let j=0;j<sides;j++){
    const a=j/sides*Math.PI*2, k=R*r*rim(a);
    V(Math.cos(a)*k,y,Math.sin(a)*k,shadeAt(a,y,d,true));
  }
  for(let k=0;k<coastBand.length-1;k++)for(let j=0;j<sides;j++){
    const a=base+k*sides+j,b=base+k*sides+(j+1)%sides;quad(a,b,a+sides,b+sides);
  }
  const peak=V(0,4.02,0,sand);
  for(let j=0;j<sides;j++)tri(base+(coastBand.length-1)*sides+j,base+(coastBand.length-1)*sides+(j+1)%sides,peak);

  const cliffSides=low?8:10;
  const rings=[[.00,.63],[.17,.82],[.35,.86],[.58,.78],[.81,.65],[1.00,.47]];
  const start=pos.length/3, top=Math.max(11,cap*q.height);
  for(let k=0;k<rings.length;k++)for(let j=0;j<cliffSides;j++){
    const a=2*Math.PI*j/cliffSides, [f,r]=rings[k];
    const e=.91+.11*Math.sin(a*3.0+d*.7)+.07*Math.cos(a*5.0-f*1.9);
    // Keep the entire ledge arc and its neighboring ring triangles open;
    // only grow the windward face into broad, uneven broken-rock shoulders.
    const mid=q.start+q.lee*q.turn*.5;
    const routeAngle=Math.abs(Math.atan2(Math.sin(a-mid),Math.cos(a-mid)));
    const back=hSmooth(q.turn*.5+.39,q.turn*.5+.86,routeAngle);
    const protectedR=Math.min(r,.553-.11*f);
    const mass=protectedR+(r-protectedR)*back;
    const shoulder=R*Math.min(.965,mass*e*(d===0?1.08:d===6?.94:1));
    const skew=back*(q.lee*f*f*R*.071+Math.sin(d*.8)*f*R*.043);
    const double=d===4 ? .76+.24*Math.cos(a*2.0+.27) : d===6 ? .82+.16*Math.cos(a-1.5) : d===0 ? .93+.065*Math.cos(a-1.8) : .85+.13*Math.cos(a*2+d);
    const y=3.63+(top-3.63)*f*(k>3?double:1)+Math.sin(a*2.0+d)*(.12+f*.65);
    V(Math.cos(a)*shoulder+skew,y,Math.sin(a)*shoulder*(d===0?.84:1),shadeAt(a,y,.2*f));
  }
  for(let k=0;k<rings.length-1;k++)for(let j=0;j<cliffSides;j++){
    const a=start+k*cliffSides+j,b=start+k*cliffSides+(j+1)%cliffSides;quad(a,b,a+cliffSides,b+cliffSides);
  }
  const summitY=d===4?top*.79:top*.91, summit=V(q.lee*R*.11,summitY,0,shadeAt(1.75,summitY));
  for(let j=0;j<cliffSides;j++)tri(start+(rings.length-1)*cliffSides+j,start+(rings.length-1)*cliffSides+(j+1)%cliffSides,summit);

  // A shallow, solid switch ledge follows the outside of the cliff. Neither the
  // tread nor its rock retaining face extends beyond the old waterline circle.
  const steps=low?13:15, ramp=pos.length/3, ledgeRise=Math.min(12,Math.max(5.5,R*.37));
  for(let j=0;j<=steps;j++){
    const f=j/steps,a=q.start+q.lee*q.turn*f;
    const rise=hSmooth(.05,.86,f)*ledgeRise, y=3.94+rise;
    const outer=R*(.86-.014*Math.sin(a*2+d));
    const inner=R*(.67-.023*hSmooth(.72,.95,f));
    const xz=r=>[Math.cos(a)*r,Math.sin(a)*r];
    const [xi,zi]=xz(inner),[xo,zo]=xz(outer);
    V(xi,y+.015,zi,shadeAt(a,y,0,true));
    V(xo,y,zo,shadeAt(a,y,0,true));
    const toe=R*.041;
    V(xo+Math.cos(a)*toe,-.68,zo+Math.sin(a)*toe,shadeAt(a,.36,d));
    V(xi,.82,zi,shadeAt(a,.82,d));
    route.push([(xi+xo)*.5,y+.0075,(zi+zo)*.5]);
  }
  for(let j=0;j<steps;j++){
    const a=ramp+j*4,b=a+4;
    quad(a,a+1,b,b+1);
    quad(a+1,a+2,b+1,b+2);
    quad(a+3,a,b+3,b);
  }
  const end=ramp+steps*4;quad(end,end+3,end+1,end+2);
  quad(ramp,ramp+1,ramp+3,ramp+2);
  // Chalkcomb sits just beyond the existing global canoe radius. Join its
  // existing colliding companion skerries into an inward-facing, genuinely
  // walkable strand. All its vertices stay within the original circle union.
  if(d===0 && circles[2]){
    const a=circles[1],b=circles[2], dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),sx=dx/l,sz=dz/l;
    const c=route[0], stations=[
      [b.x+sx*b.r*.95,b.z+sz*b.r*.95,.39,1.1],
      [b.x+sx*b.r*.51,b.z+sz*b.r*.51,3.49,3.2],
      [b.x,b.z,3.63,3.6],
      [(a.x+b.x)*.5,(a.z+b.z)*.5,3.76,2.2],
      [a.x,a.z,3.86,2.8],
      [c[0],c[2],3.92,2.3],
    ];
    const beach=pos.length/3;
    for(const [x,z,y,nominal] of stations){
      let w=nominal;
      for(let j=0;j<6;j++){
        const inside=([-1,1]).every(s=>circles.some(f=>(x-sz*w*s-f.x)**2+(z+sx*w*s-f.z)**2<f.r*f.r));
        if(inside)break;w*=.72;
      }
      landingRoute.push([x,y,z]);
      V(x-sz*w,y,z+sx*w,shadeAt(1,y,0,true));V(x+sz*w,y,z-sx*w,shadeAt(2,y,0,true));
      V(x-sz*w,-1.55,z+sx*w,shadeAt(1,.25));V(x+sz*w,-1.55,z-sx*w,shadeAt(2,.25));
    }
    for(let j=0;j<stations.length-1;j++){const a=beach+j*4,b=a+4;
      quad(a,a+1,b,b+1);quad(a,a+2,b,b+2);quad(a+1,a+3,b+1,b+3);
    }
  }
  // Old companion circles still have matching submerged, eroded buttresses.
  // Do not put an unrelated detached cap or tall silhouette in the walkway.
  for(const [i,c] of circles.slice(1).entries()){
    if(d===0&&i<2)continue; // two existing body outlines make Chalkcomb's joined strand
    const outside=Math.hypot(c.x,c.z)>R*1.07, n=low?4:5, k0=pos.length/3;
    const height=outside?Math.min(c.h+2,8.1+i*1.7):3.38;
    for(const [y,t] of [[-2.6,.91],[1.16,.88],[height,.43]])for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n, r=c.r*t*(.92+.07*Math.sin(a*3+d+i));
      V(c.x+Math.cos(a)*r,y+.11*Math.sin(a+d),c.z+Math.sin(a)*r,shadeAt(a,y,i));
    }
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){const a=k0+k*n+j,b=k0+k*n+(j+1)%n;quad(a,b,a+n,b+n);}
    const mid=V(c.x,height,c.z,shadeAt(0,height));for(let j=0;j<n;j++)tri(k0+2*n+j,k0+2*n+(j+1)%n,mid);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(ind);geo.computeVertexNormals();geo.computeBoundingSphere();
  // Freeze exact top-triangle queries at construction time: no per-frame ray,
  // texture read or allocations; a small spatial bucket handles each sample.
  const cell=(i,j)=>i*1024+j;
  for(let k=0;k<ind.length;k+=3){
    const a=ind[k]*3,b=ind[k+1]*3,c=ind[k+2]*3,x=pos[a],z=pos[a+2],bx=pos[b]-x,bz=pos[b+2]-z,cx=pos[c]-x,cz=pos[c+2]-z;
    const det=bx*cz-bz*cx;if(Math.abs(det)<1e-7)continue;
    const T=[x,z,pos[a+1],bx,bz,pos[b+1]-pos[a+1],cx,cz,pos[c+1]-pos[a+1],1/det];
    for(let u=Math.floor(Math.min(x,pos[b],pos[c])*.25);u<=Math.floor(Math.max(x,pos[b],pos[c])*.25);u++)
      for(let v=Math.floor(Math.min(z,pos[b+2],pos[c+2])*.25);v<=Math.floor(Math.max(z,pos[b+2],pos[c+2])*.25);v++){
        const key=cell(u,v);let q=buckets.get(key);if(!q)buckets.set(key,q=[]);q.push(T);
      }
  }
  function surface(x,z){
    const bucket=buckets.get(cell(Math.floor(x*.25),Math.floor(z*.25)));if(!bucket)return null;
    let highest=-Infinity;
    for(const a of bucket){
      const dx=x-a[0],dz=z-a[1],u=(dx*a[7]-dz*a[6])*a[9],v=(dz*a[3]-dx*a[4])*a[9];
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)highest=Math.max(highest,a[2]+u*a[5]+v*a[8]);
    }
    return Number.isFinite(highest)?highest:null;
  }
  return {geo,surface,route,landingRoute};
}

export function createIslands(quality) {
  const group = new THREE.Group();
  const rockMat = toon(0xffffff, rockTexture({ base: 0x56606a }));
  const mossMat = toon(0x3b5a44, null);
  const LOWQ = quality === 'low', rockWet = toon(0xffffff, rockTexture({ base: 0x56606a }), { vertexColors: true });
  function rock(size, seed, det = 1) {
    const g = new THREE.IcosahedronGeometry(1, det);
    const p = g.attributes.position, rr = rng(seed);
    const cache = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
      if (!cache.has(k)) cache.set(k, 0.75 + rr() * 0.5);
      const s = cache.get(k);
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
    }
    g.scale(size[0], size[1], size[2]); g.computeVertexNormals();
    return g;
  }
  // waterline circle of a rock mesh (island-local): widest vertex ring within ±3 m of the sea surface
  function footprint(mesh, baseY) {
    const p = mesh.geometry.attributes.position; let r = 0, top = 0, any = 0, rAll = 0;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + mesh.position.y + baseY, d = Math.hypot(p.getX(i), p.getZ(i));
      top = Math.max(top, y); rAll = Math.max(rAll, d);
      if (Math.abs(y) < 3) { r = Math.max(r, d); any++; }
    }
    return { x: mesh.position.x, z: mesh.position.z, r: (any ? r : rAll * 0.6) * 0.96, h: top };
  }
  const designs = [];
  for (let i = 0; i < DESIGNS; i++) {
    const r = rng(99 + i * 17);
    const isl = new THREE.Group(), circles = [];
    const H = 25 + r() * 45, Wd = 18 + r() * 22;
    const main = new THREE.Mesh(rock([Wd, H, Wd * 0.8], 100 + i), rockMat); main.position.y = H * 0.25; isl.add(main);
    const cap = new THREE.Mesh(rock([Wd * 0.75, H * 0.18, Wd * 0.6], 200 + i), mossMat); cap.position.y = H * 1.0; isl.add(cap);
    circles.push(footprint(main, -2));
    for (let k = 0; k < 3; k++) {
      const s = 0.25 + r() * 0.3, m = new THREE.Mesh(rock([Wd * s, H * s * 0.9, Wd * s], 300 + i * 3 + k), rockMat);
      m.position.set((r() - 0.5) * Wd * 2.2, H * s * 0.2, (r() - 0.5) * Wd * 1.6); isl.add(m);
      const c = footprint(m, -2); if (c.r > 1.5 && c.h > 0) circles.push(c);
    }
    let beamIdx = -1;
    if (i === 1 || i === 5) {
      // [v108] the offshore rock lighthouse: smoother faceted rock (wet-dark at the waterline), a tidy grass cap that stays inside
      // the rock's top, and the shared lighthouse kit (tower, gallery, lantern room, keeper's lean-to, working light) on a ledge
      main.geometry.dispose(); main.geometry = rock([Wd, H, Wd * 0.8], 100 + i, LOWQ ? 1 : 2); main.material = rockWet;
      { const P = main.geometry.attributes.position, col = new Float32Array(P.count * 3);
        for (let v = 0; v < P.count; v++) { const y = P.getY(v) + main.position.y - 2, k = y < 0.6 ? 0.5 : y < 3 ? 0.5 + 0.5 * (y - 0.6) / 2.4 : 1; col[v * 3] = col[v * 3 + 1] = col[v * 3 + 2] = k; }
        main.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
      circles[0] = footprint(main, -2);
      const P = main.geometry.attributes.position; let top = -1e9; for (let v = 0; v < P.count; v++) if (Math.hypot(P.getX(v), P.getZ(v)) < Wd * 0.3) top = Math.max(top, P.getY(v));
      top += main.position.y; let ringR = 0; for (let v = 0; v < P.count; v++) if (P.getY(v) + main.position.y > top - H * 0.12) ringR = Math.max(ringR, Math.hypot(P.getX(v), P.getZ(v)));
      cap.geometry.dispose(); cap.geometry = rock([ringR * 0.7, H * 0.05, ringR * 0.6], 200 + i, 1); cap.position.y = top - H * 0.04;
      const lh = buildLighthouse({ height: 19, style: 'bands', base: 'rock', baseR: 8, baseH: 5, hut: true, low: LOWQ, seed: 11 + i, wet: -99, yaw: 0.6 });
      lh.position.y = top + 0.6; lh.userData.phase = i; isl.add(lh);
      circles[0].h = Math.max(circles[0].h, top + lh.userData.top + 2); // the tower stops cannonballs too
      beamIdx = 1;
    }
    isl.traverse(o => { if (o.isMesh) o.userData.sharedGeo = true; });
    designs.push({ isl, circles, lighthouse: beamIdx >= 0 });
  }
  // ---- world layout (pure function of the cell: identical for every client) ----
  const cellInfo = new Map();
  // [Raul] harbor zone (PvP queue harbor only, see setHarbor): no grid rocks within clearR of the origin (open water, the old
  // lighthouse stack goes; the lighthouse now stands on the PUMPFUN PIRATES island), a few curated islets just past the arena
  // edge, plus the island's own world circles. Deterministic, so every client agrees.
  let zone = null;
  function cell(ci, cj) {
    const key = `${ci},${cj}`; let c = cellInfo.get(key); if (c !== undefined) return c;
    c = null;
    if (hash2(ci, cj, 1) < 0.62) {
      const x = (ci + 0.5 + (hash2(ci, cj, 2) - 0.5) * 0.5) * ISLAND_CELL, z = (cj + 0.5 + (hash2(ci, cj, 3) - 0.5) * 0.5) * ISLAND_CELL;
      if (Math.hypot(x, z) > CLEAR_R + 60 && !(zone && Math.hypot(x, z) < zone.clearR)) {
        const d = Math.floor(hash2(ci, cj, 4) * DESIGNS) % DESIGNS, rot = hash2(ci, cj, 5) * Math.PI * 2, cs = Math.cos(rot), sn = Math.sin(rot);
        // world circles (Object3D.rotation.y maps local (x,z) -> (x cos + z sin, -x sin + z cos))
        const circles = designs[d].circles.map(k => ({ x: x + k.x * cs + k.z * sn, z: z - k.x * sn + k.z * cs, r: k.r, h: k.h - 0 }));
        // [v108] harbor: no grid rock (or rock lighthouse) inside the island's land (one stood in the forest east of town)
        if (!(zone && zone.land && (zone.land(x, z) || circles.some(k => zone.land(k.x, k.z))))) c = { key, d, x, z, rot, circles };
      }
    }
    if (cellInfo.size > 4000) cellInfo.clear(); // bounded cache (pure function, cheap to recompute)
    cellInfo.set(key, c); return c;
  }
  const near = [];
  function circlesNear(x, z) { // circles in the cell under (x,z) and its neighbours (a cell's island stays inside its 3x3)
    near.length = 0; const ci = Math.floor(x / ISLAND_CELL), cj = Math.floor(z / ISLAND_CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = cell(ci + a, cj + b); if (c) for (const k of c.circles) near.push(k); }
    if (zone) for (const S of zone.sets) if (Math.hypot(x - S.bound.x, z - S.bound.z) < S.bound.r + 80) for (const k of S.circles) near.push(k);
    return near;
  }
  // ---- rendering: 3x3 cells around the camera, clones of the designs from a pool ----
  const pool = designs.map(() => []), live = new Map();
  let lastCell = '';
  function refresh(cx, cz) {
    const ci = Math.floor(cx / ISLAND_CELL), cj = Math.floor(cz / ISLAND_CELL), k = `${ci},${cj}`; if (k === lastCell) return; lastCell = k;
    const want = new Set();
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = cell(ci + a, cj + b); if (c) want.add(c.key); }
    for (const [key, o] of live) if (!want.has(key)) { group.remove(o.obj); pool[o.d].push(o.obj); live.delete(key); }
    for (const key of want) if (!live.has(key)) {
      const c = cellInfo.get(key), obj = pool[c.d].pop() || designs[c.d].isl.clone();
      obj.position.set(c.x, -2, c.z); obj.rotation.y = c.rot; group.add(obj);
      live.set(key, { obj, d: c.d, beam: designs[c.d].lighthouse ? obj.getObjectByName('lighthouse') : null });
    }
  }
  const isletObjs = [], stackActive = [], cliffCache = new Map();
  let cliffMat = null;
  function islet(d, x, z, rot, sc) { // curated coastline or untouched legacy model elsewhere
    const cfg=HARBOR_CLIFFS[d], enabled=cfg&&cfg.x===x&&cfg.z===z&&
      !(typeof location!=='undefined'&&new URLSearchParams(location.search).get('harborcliffs')==='0');
    let fresh=null, obj;
    if(enabled){
      fresh=cliffCache.get(d);
      if(!fresh){
        fresh=harborCliffGeometry(d,cfg,designs[d].circles,LOWQ);
        cliffCache.set(d,fresh);
      }
      cliffMat ||= toon(0xffffff,null,{vertexColors:true,side:THREE.DoubleSide});
      obj=new THREE.Mesh(fresh.geo,cliffMat);obj.name='harbor_stack_'+d;
      obj.userData.climbRoute=fresh.route;obj.userData.landingRoute=fresh.landingRoute;obj.userData.formation=cfg.name;
      obj.userData.sharedGeo=true;
    }else obj=designs[d].isl.clone();
    obj.position.set(x,-2,z);obj.rotation.y=rot;obj.scale.setScalar(sc);
    const c = Math.cos(rot), s = Math.sin(rot), circles = designs[d].circles.map(k => ({ x: x + (k.x * c + k.z * s) * sc, z: z + (-k.x * s + k.z * c) * sc, r: k.r * sc, h: k.h * sc }));
    const bound={x,z,r:Math.max(...circles.map(k=>Math.hypot(k.x-x,k.z-z)+k.r))};
    if(fresh)stackActive.push({ x,z,c,s,sc,w:bound.r, surface:fresh.surface });
    return { obj, circles, bound };
  }
  // zone: null (solo / arena: the original world) or { clearR, islets: [[design, x, z, rot, scale]...], island: { circles, bound } }
  const isleC = new Set();
  function setHarbor(zn) {
    for (const o of isletObjs) group.remove(o); isletObjs.length = 0; stackActive.length=0;
    for (const [key, o] of live) { group.remove(o.obj); pool[o.d].push(o.obj); live.delete(key); }
    cellInfo.clear(); lastCell = '';
    if (!zn) { zone = null; return; }
    const sets = (zn.islets || []).map(([d, x, z, rot, sc]) => { const i = islet(d, x, z, rot, sc || 1); isletObjs.push(i.obj); group.add(i.obj); return i; });
    isleC.clear(); if (zn.island) for (const S of [].concat(zn.island)) for (const k of S.circles || []) isleC.add(k); // [v347] the walkable harbor island's coarse circles
    if (zn.island) sets.push(...[].concat(zn.island)); // [Emerly] one set or a list of clustered sets (dock layout colliders)
    zone = { clearR: zn.clearR || 0, sets, land: zn.land || null, wildlifeLand: zn.wildlifeLand || null };
  }
  const shipR = (s) => { const u = s.mesh?.userData; return u ? Math.max(u.beam || 4, (u.hitLen || u.len || 14) * 0.42) : 6; };
  return {
    group, setHarbor, get harborZone() { return zone; },
    harborStackSurface(x,z){
      let y=null;
      for(const q of stackActive){
        const dx=x-q.x,dz=z-q.z;
        if(dx*dx+dz*dz>q.w*q.w)continue;
        const h=q.surface((dx*q.c-dz*q.s)/q.sc,(dx*q.s+dz*q.c)/q.sc);
        if(h!==null)y=Math.max(y??-Infinity,h*q.sc-2);
      }
      return y;
    },
    update(t, cam, storm = 0) { refresh(cam.x, cam.z); for (const o of live.values()) if (o.beam) tickLighthouse(o.beam, t, cam, storm); },
    // [v108] the rock lighthouses inside a box (world frame): for the island map + radar
    lighthousesIn(x0, x1, z0, z1) { const out = []; for (let ci = Math.floor(x0 / ISLAND_CELL); ci <= Math.floor(x1 / ISLAND_CELL); ci++) for (let cj = Math.floor(z0 / ISLAND_CELL); cj <= Math.floor(z1 / ISLAND_CELL); cj++) { const c = cell(ci, cj); if (c && designs[c.d].lighthouse && c.x >= x0 && c.x <= x1 && c.z >= z0 && c.z <= z1) out.push({ x: c.x, z: c.z }); } return out; },
    circlesNear,
    // push a ship out of any rock it overlaps: slide along the rock, bleed speed by how head-on the hit is. No damage.
    collide(s, dt) {
      const R = shipR(s); let hit = false;
      for (const c of circlesNear(s.x, s.z)) {
        const dx = s.x - c.x, dz = s.z - c.z, d = Math.hypot(dx, dz), min = c.r + R;
        if (d >= min) continue;
        const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
        s.x = c.x + nx * min; s.z = c.z + nz * min; hit = true;
        const into = -(Math.sin(s.yaw) * nx + Math.cos(s.yaw) * nz); // 1 = straight at the rock
        if (into > 0) s.speed *= Math.max(0.2, 1 - into * Math.min(1, dt * 6));
      }
      // [Emerly sail-around] heightmap land pushback around the whole island + outer islets (O(1) neighbour sample)
      if (zone && zone.land && zone.land(s.x, s.z)) {
        let bx = 0, bz = 0, n = 0;
        for (const [dx, dz] of [[10,0],[-10,0],[0,10],[0,-10],[7,7],[7,-7],[-7,7],[-7,-7]]) {
          if (!zone.land(s.x + dx, s.z + dz)) { bx += dx; bz += dz; n++; }
        }
        if (n) { const L = Math.hypot(bx, bz) || 1; s.x += bx / L * Math.max(2.5, R * 0.35); s.z += bz / L * Math.max(2.5, R * 0.35); s.speed *= 0.25; hit = true; }
        else { s.speed *= 0.15; hit = true; }
      }
      if (hit) s.rockT = 0.4; else if (s.rockT) s.rockT = Math.max(0, s.rockT - dt);
      return hit;
    },
    // AI look-ahead: a turn input that swings the bow away from a rock in its path (null = path is clear)
    avoid(s) {
      const R = shipR(s) + 6, hx = Math.sin(s.yaw), hz = Math.cos(s.yaw), look = R + 16 + Math.max(0, s.speed) * 2.2;
      // [Raul] big obstacles (the harbor island + its piers): steer round the whole disc on one sticky side, so a ship never
      // dithers between the island's many small circles. Inside the disc (between piers) the small-circle logic below runs.
      if (zone) for (const S of zone.sets) { const B = S.avoidDisc; if (!B) continue;
        const dx = B.x - s.x, dz = B.z - s.z, d = Math.hypot(dx, dz); if (d < B.r) continue;
        const along = dx * hx + dz * hz, side = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
        if (along > 0 && d - B.r < look + 45 && Math.abs(side) < B.r + R) {
          if (!s.avSide || s.avT < 0) s.avSide = side > 0 ? -1 : 1; s.avT = 1.5; return s.avSide; }
      }
      if (s.avSide) { s.avT = (s.avT || 0) - 1 / 60; if (s.avT < 0) s.avSide = 0; }
      let best = null, bt = Infinity;
      for (const c of circlesNear(s.x, s.z)) {
        const dx = c.x - s.x, dz = c.z - s.z, along = dx * hx + dz * hz; if (along < -c.r || along > look + c.r) continue;
        const side = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw); // >0: rock on the starboard (+turn) side
        if (Math.abs(side) > c.r + R) continue;
        if (along < bt) { bt = along; best = side; }
      }
      return best === null ? null : (best > 0 ? -1 : 1);
    },
    // a free spot near (x, z) for a ship of radius r (spawns, respawns)
    freeSpot(x, z, r = 12) {
      for (let tries = 0; tries < 12; tries++) {
        let ok = true;
        for (const c of circlesNear(x, z)) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), min = c.r + r + 4; if (d < min) { ok = false; const k = (min - d) + 2; x += (d > 1e-4 ? dx / d : 1) * k; z += (d > 1e-4 ? dz / d : 0) * k; } }
        if (ok) break;
      }
      return [x, z];
    },
    isFree(x, z, r = 12) { for (const c of circlesNear(x, z)) if (Math.hypot(x - c.x, z - c.z) < c.r + r + 4) return false; return true; },
    // [v347] walkable = the harbor island's real ground decides (main.js): skip its coarse circles + the ship-nav land mask (they ate balls metres above the beach)
    hitBall(p, walkable = false) { if (p.y > 80) return false; for (const c of circlesNear(p.x, p.z)) if (!(walkable && isleC.has(c)) && p.y < c.h && Math.hypot(p.x - c.x, p.z - c.z) < c.r * (p.y > 0 ? Math.max(0.35, 1 - p.y / Math.max(1, c.h)) : 1)) return true; if (!walkable && zone && zone.land && p.y < 14 && zone.land(p.x, p.z)) return true; return false; },
  };
}


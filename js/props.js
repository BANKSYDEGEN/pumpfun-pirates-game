// Stylized props: treasure chests with light beams, and storm-shrouded rock islands on the horizon.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, glowMat, outlineFor, woodTexture, goldTexture, rockTexture, rng } from './toon.js';
import { buildLighthouse, tickLighthouse } from './lighthouseKit.js';

// ---------- treasure chest (template, cloned per drop: geometry + materials are shared) ----------
// Closed outer timbers, a rim, and a recessed real interior; the barrel
// lid is a thin shell instead of an opaque half cylinder. Both share the
// same baked wood map and material, without adding render passes.
function chestBuilder(){
  const p=[],uv=[],colors=[];
  function tri(a,b,c,ua,ub,uc,shade){
    for(const [v,t] of [[a,ua],[b,ub],[c,uc]]){p.push(...v);uv.push(...t);colors.push(shade,shade,shade);}
  }
  function quad(a,b,c,d,ta,tb,tc,td,shade=1){tri(a,b,c,ta,tb,tc,shade);tri(a,c,d,ta,tc,td,shade);}
  function done(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;}
  return {tri,quad,done};
}
function cofferBody(){
  const {tri,quad,done}=chestBuilder(),N=16;
  function ring(w,d,r,y){
    const a=[];
    for(let q=0;q<4;q++)for(let j=0;j<4;j++){
      const t=(q+j/3)*Math.PI/2,mid=(q+.5)*Math.PI/2;
      a.push([Math.sign(Math.cos(mid))*(w-r)+r*Math.cos(t),y,Math.sign(Math.sin(mid))*(d-r)+r*Math.sin(t)]);
    }
    return a;
  }
  const rings=[ring(.79,.515,.075,0),ring(.85,.575,.095,.09),ring(.85,.575,.095,.9),ring(.8,.525,.08,1)];
  const lip=ring(.724,.449,.06,1),inside=ring(.715,.44,.056,.77);
  let u=0;
  const flat=v=>[v[0]/1.7+.5,v[2]/1.15+.5];
  for(let i=0;i<N;i++){
    const j=(i+1)%N,next=u+Math.hypot(rings[1][i][0]-rings[1][j][0],rings[1][i][2]-rings[1][j][2])/1.7;
    for(let k=0;k<rings.length-1;k++){
      const a=rings[k][i],b=rings[k+1][i],c=rings[k+1][j],d=rings[k][j];
      quad(a,b,c,d,[u,a[1]],[u,b[1]],[next,c[1]],[next,d[1]],k===0?.75:k===2?.91:1);
    }
    const a=rings[3][i],b=lip[i],c=lip[j],d=rings[3][j];
    quad(a,b,c,d,flat(a),flat(b),flat(c),flat(d),.86);
    quad(lip[i],inside[i],inside[j],lip[j],[u,1],[u,.77],[next,.77],[next,1],.56);
    tri([0,.77,0],inside[j],inside[i],[.5,.5],flat(inside[j]),flat(inside[i]),.52);
    tri([0,0,0],rings[0][i],rings[0][j],[.5,.5],flat(rings[0][i]),flat(rings[0][j]),.75);
    u=next;
  }
  return done();
}
function cofferLid(){
  const {quad,done}=chestBuilder(),N=12,at=(x,r,i)=>[x,r*Math.sin(i*Math.PI/N),r*Math.cos(i*Math.PI/N)];
  // With the hinge along X and the barrel arc rising along Y.
  for(let i=0;i<N;i++){
    let j=i+1,u=i/N,v=j/N;
    const A=at(-.85,.58,i),B=at(.85,.58,i),C=at(.85,.58,j),D=at(-.85,.58,j);
    quad(A,B,C,D,[0,u],[1,u],[1,v],[0,v]);
    const a=at(-.85,.526,i),b=at(.85,.526,i),c=at(.85,.526,j),d=at(-.85,.526,j);
    quad(a,d,c,b,[0,u],[0,v],[1,v],[1,u],.63);
    quad(A,D,d,a,[0,u],[0,v],[.12,v],[.12,u],.8);
    quad(B,b,c,C,[1,u],[.88,u],[.88,v],[1,v],.8);
  }
  for(const i of [0,N]){
    const A=at(-.85,.58,i),B=at(.85,.58,i),a=at(-.85,.526,i),b=at(.85,.526,i);
    if(i===0)quad(A,a,b,B,[0,0],[0,.1],[1,.1],[1,0],.85);
    else quad(A,B,b,a,[0,0],[1,0],[1,.1],[0,.1],.85);
  }
  return done();
}
let _chest = null;
function chestTemplate() {
  if (_chest) return _chest;
  const g = new THREE.Group();
  // Salt-aged oak and bronze trim keep the recognizable pickup silhouette.
  // This is shared display art only; the existing loot values, lifetime,
  // claim radius, map marker, and beam animation stay exactly as before.
  const wood = toon(0xffffff, woodTexture({ base: 0x68432a, rows: 5, seed: 77, w: 256, h: 128, seams: 0x1e130c, nails:false }),{vertexColors:true});
  const brass = toon(0xffffff, goldTexture({ base: 0xcba15b }));
  const gold = toon(0xffffff, goldTexture({ base: 0xffcc71 }));
  const iron = toon(0x302820);
  const box=new THREE.Mesh(cofferBody(),wood);g.add(box);
  const lid=new THREE.Mesh(cofferLid(),wood),angle=-.67;lid.rotation.x=angle;lid.position.set(0,.99-.58*Math.sin(angle),-.56+.58*Math.cos(angle));g.add(lid);
  // Thin straps follow the actual barrel lid, with the same hinge transform.
  // Open bands omit invisible end caps; the lid never changes its position.
  const bands=[];lid.updateMatrix();
  for (const x of [-0.6, 0.6]) {
    for(const z of [-.572,.572])bands.push(new THREE.BoxGeometry(.14,.89,.036).translate(x,.5,z));
    const stripGeo=new THREE.CylinderGeometry(.586,.586,.142,12,1,true,0,Math.PI);
    stripGeo.rotateZ(Math.PI/2);stripGeo.translate(x,0,0);stripGeo.applyMatrix4(lid.matrix);bands.push(stripGeo);
  }
  const hardware=mergeGeometries(bands);for(const b of bands)b.dispose();
  g.add(new THREE.Mesh(hardware,brass));
  const lock = new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.31, 0.09, 1, 0.025), brass); lock.position.set(0, 0.8, 0.6); g.add(lock);
  const key = new THREE.Mesh(new THREE.CylinderGeometry(.037,.037,.018,10), iron);key.rotation.x=Math.PI/2;key.position.set(0,.826,.651);g.add(key);
  const keyStem=new THREE.Mesh(new THREE.BoxGeometry(.038,.076,.018),iron);keyStem.position.set(0,.78,.651);g.add(keyStem);
  // The original individually drawn large coins looked like glowing discs.
  // Use two shared instance batches of smaller coins and restrained gold
  // highlights, preserving a visible, valuable pile without frame cost.
  const coinGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.034, 9);
  const r = rng(5),coinGlow=glowMat(0xffcd77,1.08),dummy=new THREE.Object3D();
  const coins=new THREE.InstancedMesh(coinGeo,gold,22),highlights=new THREE.InstancedMesh(coinGeo,coinGlow,6);
  let a=0,b=0;
  for(let i=0;i<28;i++){
    const lane=i<21?0:1;
    dummy.position.set((r()-.5)*1.34,0.91+lane*.105+r()*.095,(r()-.5)*.75);
    dummy.rotation.set((r()-.5)*.8,r()*6.283,(r()-.5)*.8);dummy.updateMatrix();
    if(i%5===0)highlights.setMatrixAt(b++,dummy.matrix);else coins.setMatrixAt(a++,dummy.matrix);
  }
  for(const m of [coins,highlights]){m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();g.add(m);}
  const gemCols=[0xb52940,0x259c70,0x2f84c7];
  for(let i=0;i<3;i++){
    const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.137,0),glowMat(gemCols[i],1.15));
    gem.position.set((i-1)*.38,1.09,(r()-.5)*.32);gem.rotation.set(.18*i,.63*i,0);g.add(gem);
  }
  // The real rim and the thin wood shell form their own silhouette.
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
  const scroll = new THREE.Group(); scroll.position.set(0, 2.53, 0);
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
// Sea stacks are solid and fixed in the world. The grid is deterministic across clients. Each cell may hold one design,
// jittered and rotated by a hash of the cell. Only the 3x3 cells around the camera are drawn (shared-geometry clones from a
// small pool). Every rock has a waterline circle used for ship push-out (slide + speed damping, no damage), AI avoidance,
// cannonball stops and spawn checks. Cheap: a cell lookup + a handful of circle tests per ship per frame.
export const ISLAND_CELL = 560;
const DESIGNS = 8, CLEAR_R = 190; // no rocks this close to the world origin (solo start, PvP arena centre)
const hash2 = (i, j, k = 0) => { const h = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return h - Math.floor(h); };
// One shared tiled granite map. Bake weathering and strata into the map and
// mesh vertices; no shader branch, world triplanar sampling or shadow pass.
let stackGrain=null;
function stackFinish() {
  if(!stackGrain){
    const N=128,data=new Uint8Array(N*N*4),random=rng(8143);
    const noise=Float32Array.from({length:N*N},()=>random());
    function field(x,z,n){
      const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
      const a=u*u*(3-2*u),b=v*v*(3-2*v),at=(s,t)=>noise[(s&(n-1))+N*(t&(n-1))];
      return ((1-a)*at(i,j)+a*at(i+1,j))*(1-b)+((1-a)*at(i,j+1)+a*at(i+1,j+1))*b;
    }
    for(let z=0,k=0;z<N;z++)for(let x=0;x<N;x++){
      let f=0;
      for(let n=4;n<=N;n*=2)f+=(field(x*n/N,z*n/N,n)-.5)*Math.pow(4/n,.47);
      const band=.08*Math.sin(z*Math.PI/16+f*.7)+.045*Math.sin(z*Math.PI/8+1.7);
      const hair=Math.abs(((z/16+f*.13)%1+1)%1-.5),joint=hair>.466?.10:0;
      const q=Math.min(1,Math.max(.38,.79+f*.23+band-joint+(random()-.5)*.11));
      data[k++]=Math.round(255*q);data[k++]=Math.round(248*q);data[k++]=Math.round(239*q);data[k++]=255;
    }
    const t=new THREE.DataTexture(data,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;
    t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipMapLinearFilter;t.needsUpdate=true;stackGrain=t;
  }
  return toon(0xffffff,stackGrain,{vertexColors:true});
}

// Jointed coastal granite. A single static batch contains the bedrock, tilted
// buttresses and tidal rubble. Coordinates here are metres from the waterline.
function beaconStack(circles, height, seed, mat, low) {
  const rnd=rng(5147+seed), pos=[], rgb=[],uv=[], sine=Math.sin, cosine=Math.cos;
  const R=circles[0].r;
  function tor(x,z,y,r,d,h,angle,kind,rand){
    const n=kind===0?(low?24:38):kind===1?(low?6:12):low?4:8;
    const a0=rand()*.4,c=cosine(angle),s=sine(angle),edge=[],rings=[];
    const cut=kind?(rand()-.5)*.45:0, slide=kind?(rand()-.5)*.42:0,shade=.77+rand()*.33;
    const stone=new THREE.Color().setHex([0x99938a,0xa7a197,0x908d89,0x8d8983,0x999184][Math.floor(rand()*5)]).multiplyScalar(shade);
    const profile=kind===2?
      (low?[[0,1.06,.51],[.745,.946,.91],[1,.577,1.1]]:[[0,1.06,.51],[.745,.946,.91],[.94,.81,1.02],[1,.577,1.1]]):kind===0?
      (low?[[0,1,.53],[.265,1,.95],[.3,.93,.69],[.466,.9,1],[.58,.791,1.04],[.69,.72,1],[.812,.581,1.05],[.974,.412,1],[1,.265,1.08]]:[[0,1,.53],[.265,1,.95],[.3,.93,.69],[.466,.9,1],[.525,.858,.82],[.58,.791,1.04],[.69,.72,1],[.755,.645,.86],[.812,.581,1.05],[.921,.491,.93],[.974,.412,1],[1,.265,1.08]]):
      (low?[[0,1.08,.49],[.52,1,.93],[.774,.94,.88],[.926,.844,1.02],[1,.598,1.12]]:[[0,1.08,.49],[.52,1,.93],[.774,.94,.88],[.926,.844,1.02],[.996,.71,1.09],[1,.598,1.12]]);
    for(let j=0;j<n;j++){
      const a=a0+(j+.48*rand())*Math.PI*2/n,l=kind===0?.86+.14*rand():.79+.24*rand();
      const f=t=>Math.sign(t)*Math.pow(Math.abs(t),kind===0?.92:.67);
      edge.push([l*f(cosine(a)),l*f(sine(a)),(rand()-.5)*.106]);
    }
    for(const [t,m,k] of profile){
      const ring=[];
      for(const [u,v,o] of edge){
        const l=m*(1+(rand()-.5)*.092), dx=r*(l*u+cut*(t-.43)), dz=d*(l*v+slide*(t-.43));
        const X=dx*c-dz*s+x, Z=dz*c+dx*s+z;
        const slope=-.148*(X-x)+.064*(Z-z)+o*h*(kind===0?.53:.41);
        const Y=kind===0 && t===1?y+h:y+t*h+slope*(kind===0?Math.min(1,(1-t)*4):.92);
        ring.push([X,Y,Z,k*(.91+rand()*.18)]);
      }
      rings.push(ring);
    }
    const tri=(a,b,c)=>{
      const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
      const nx=Math.abs(uy*vz-uz*vy),ny=Math.abs(uz*vx-ux*vz),nz=Math.abs(ux*vy-uy*vx);
      for(const v of [a,b,c]){
        const [X,Y,Z,k]=v;pos.push(X,Y,Z);
        const damp=.53+.47*Math.max(0,Math.min(1,(Y-.3)/5)),shade=k*damp;
        rgb.push(shade*stone.r,shade*stone.g,shade*stone.b);
        if(ny>Math.max(nx,nz))uv.push(X*.105,Z*.105);
        else uv.push((nx>nz?Z:X)*.105,(Y+X*.24-Z*.105)*.072);
      }
    };
    const cap=rings.at(-1),center=[0,0,0,1.04];
    for(const v of cap)for(let k=0;k<3;k++)center[k]+=v[k]/n;
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      for(let t=1;t<rings.length;t++){
        const a=rings[t-1], b=rings[t];
        tri(a[j],b[j],a[k]);tri(a[k],b[j],b[k]);
      }
      tri(cap[j],center,cap[k]);
    }
  }
  tor(0,0,-16,R*.954,R*.91,height+16,seed,0,rng(seed+3));
  // The long joints run across neighbouring outcrops, independent of LOD.
  for(let i=0;i<19;i++){
    const a=(i+rnd()*.47)*Math.PI*2/19, tall=i===1||i===2||i===7||i===12||i===13||i===18;
    const dist=(tall?.385:.57)*R+R*.082*rnd(),span=(tall?.321:.194)*R;
    const h=height*(tall?.62+.226*rnd():.14+.51*rnd())*(.94+.11*sine(a+seed));
    const depth=span*(.66+.4*rnd()),angle=.55+.38*rnd();
    tor(cosine(a)*dist,sine(a)*dist,-12,span,depth,h+12,angle,1,rng(seed*153+i));
  }
  for(const [j,q] of circles.entries()){
    if(j)tor(q.x,q.z,-9,q.r*.86,q.r*.79,9+q.h*.84,.68,1,rng(711+j));
    const count=low?(j?4:12):(j?7:29);
    for(let i=0;i<count;i++){
      const a=(i+rnd())*Math.PI*2/count,r=q.r*(.70+rnd()*.17),d=q.r*(.077+.116*rnd());
      const h=1.2+d*(.22+1.17*rnd());
      tor(q.x+r*cosine(a),q.z+r*sine(a),-7,d,d*.88,7+h,.53+rnd()*.45,2,rng(769*i+j));
    }
  }
  // Broken shelves meet the top of the original lighthouse foundation.
  for(let i=0;i<14;i++){
    const a=(i+.34*rnd())*Math.PI/7, r=7.8+2.3*rnd();
    const span=1.42+1.4*rnd(),h=9.68+rnd()*.82;
    if(!low||i%2===0)tor(r*cosine(a),r*sine(a),height-10.1,span,1.86,h,.72,2,rng(210+i));
  }
  if(!low)for(let i=0;i<63;i++){
    const a=rnd()*6.283,r=R*(.78+.18*rnd()),d=.46+rnd()*1.85;
    tor(r*cosine(a),r*sine(a),-3,d,d*.68,3.25+rnd()*d,.77,2,rng(23+i));
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const out=new THREE.Mesh(g,mat);out.position.y=2;out.name='granite-breakwater';
  return out;
}

export function createIslands(quality) {
  const group = new THREE.Group();
  const rockMat = toon(0xffffff, rockTexture({ base: 0x56606a }));
  const mossMat = toon(0x3b5a44, null);
  const LOWQ = quality === 'low', granite=stackFinish();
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
      // Keep the original high-detail navigation envelope for both tiers.
      const survey=new THREE.Mesh(rock([Wd,H,Wd*.8],100+i,2),rockMat);
      survey.position.y=H*.25; circles[0]=footprint(survey,-2);
      const P=survey.geometry.attributes.position; let top=-Infinity;
      for(let v=0;v<P.count;v++) if(Math.hypot(P.getX(v),P.getZ(v))<Wd*.3) top=Math.max(top,P.getY(v)+survey.position.y);
      survey.geometry.dispose();
      for(const child of isl.children) child.geometry.dispose();
      isl.clear(); isl.add(beaconStack(circles,top-1.65,i,granite,LOWQ));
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
  // Harbor terrain supplies the islands. Only lighthouse foundations need a sea stack here.
  let zone = null;
  function cell(ci, cj) {
    const key = `${ci},${cj}`; let c = cellInfo.get(key); if (c !== undefined) return c;
    c = null;
    if (hash2(ci, cj, 1) < 0.62) {
      const x = (ci + 0.5 + (hash2(ci, cj, 2) - 0.5) * 0.5) * ISLAND_CELL, z = (cj + 0.5 + (hash2(ci, cj, 3) - 0.5) * 0.5) * ISLAND_CELL;
      const d = Math.floor(hash2(ci, cj, 4) * DESIGNS) % DESIGNS, distance = Math.hypot(x, z);
      // Reject bare stacks before building either the mesh instance or its collision circles.
      if (distance > CLEAR_R + 60 && (!zone || (designs[d].lighthouse && distance >= zone.clearR))) {
        const rot = hash2(ci, cj, 5) * Math.PI * 2, cs = Math.cos(rot), sn = Math.sin(rot);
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
  // The harbor supplies either one island or a list of clustered dock and island colliders.
  const isleC = new Set();
  function setHarbor(zn) {
    for (const [key, o] of live) { group.remove(o.obj); pool[o.d].push(o.obj); live.delete(key); }
    cellInfo.clear(); isleC.clear(); lastCell = '';
    if (!zn) { zone = null; return; }
    const sets = zn.island ? [].concat(zn.island) : [];
    for (const S of sets) for (const k of S.circles || []) isleC.add(k);
    zone = { clearR: zn.clearR || 0, sets, land: zn.land || null, wildlifeLand: zn.wildlifeLand || null };
  }
  const shipR = (s) => { const u = s.mesh?.userData; return u ? Math.max(u.beam || 4, (u.hitLen || u.len || 14) * 0.42) : 6; };
  return {
    group, setHarbor, get harborZone() { return zone; },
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

// [lagoon-rework] BANKSY: "keep same shape, make hill look better and make waterfall cooler, make path nicer, make fishing nicer."
// Gill's Lagoon dressing, all COSMETIC (no colliders, decks, walk heights or interact points move: lagoon.js register() is untouched):
//   1. hill: a layered rock-strata skin over the steep crater walls + Waterfall Hill (follows the exact terrain triangles, eased out to a
//      mossy rim where the slope softens, skipped on trails / stairs / decks), petal flowers + vines
//   2. waterfall: summit lake, spillway, contoured cascade and spray (cascade.js).
//   3. path: a timber gateway with a hanging GILL'S LAGOON sign over the dock root, flower borders + lanterns along the cobbles
//   4. fishing: lanterns on the dock rails, an end-of-dock tackle station (rods, bait bucket, tackle box, stool, net, life ring),
//      water ripples round the posts, notched lily pads with lotus flowers
// low (phones / Low graphics) = coarser skin, fewer plants + particles.
import * as THREE from 'three';
import { Kit, M, box, cyl, ball, hash, jitter, W, C, instanced, sm } from './common.js';
import { waterfallFX,distantHeadwater } from './cascade.js';
import { summitDistance, SUMMIT } from '../summit.js';
export { waterfallFX };

export const LAGOON_ART = typeof location === 'undefined' || !/[?&]lagoonart=0(&|$)/.test(location.search); // &lagoonart=0 = the old lagoon
export const ART_STATS = {};
const FALLS = { x: -206, z: -183.2 };                       // = riverWater LAKE_FALLS (the plunge point)
const NOTCH = [-214.5, -197.5, -200, -177];                 // the curtain + grotto notch: no skin / no plants here
const CHUTES = [[-220.5, -215.5, -207, -180], [-196.6, -192.2, -207, -180]]; // the two side cascades carve their own channels
const vn2 = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm2 = (x, z) => vn2(x, z) * 0.55 + vn2(x * 2.03 + 7.1, z * 2.03 - 3.3) * 0.3 + vn2(x * 4.1 - 2.2, z * 4.1 + 9.4) * 0.15;
const rectD = (x, z, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]));
const _col = new THREE.Color(), _c2 = new THREE.Color();
const STRATA = [0xb08e6a, 0x8a7a68, 0xc9a97e, 0x7a6f64, 0xa5876a, 0xd6bb8e, 0x8f7b66, 0xbf9c74].map(h => new THREE.Color(h));
const MOSS = new THREE.Color(0x5e9a3c), MOSS_D = new THREE.Color(0x3f7a30), WET = new THREE.Color(0x4a4d50);

// Sculpt only the old four-box grotto shell; anchors, floor, stone decks and clearance are external.
export function grottoRockGeometry(G, low, opening=false) {
  const nx = low ? 4 : 8, nz = low ? 2 : 4, ny = low ? 2 : 4;
  const left = G.x0 + 0.41, right = G.x1 - 0.41, back = G.z0 + 0.14, mouth = G.z1;
  const pos = [], tint = [], rgb = new THREE.Color(), shade = new THREE.Color();
  const dark = new THREE.Color(0x333c40), slate = new THREE.Color(0x898477), seam = new THREE.Color(0xb1a88e);
  const rock = (a,b,c,face) => {
    const y = ((a[1] + b[1] + c[1]) / 3) - G.y;
    const xa = (a[0] + b[0] + c[0]) / 3 - left, za = (a[2] + b[2] + c[2]) / 3 - back;
    const strata = 0.5 + 0.5 * Math.sin((y + xa * 0.14 + za * 0.08) * 3.3);
    const front=sm(0,10,za);
    const wet = 1 - sm(0.15, 2.8, y), vein = sm(0.76, 1, strata);
    rgb.copy(dark).lerp(slate, Math.min(1, face * (0.42 + 0.47 * strata) * (1 - 0.40 * wet)));
    rgb.lerp(seam, 0.27 * vein * face).multiplyScalar(0.89+front*.16);
    for (const p of [a,b,c]) {
      pos.push(...p);
      shade.copy(rgb).multiplyScalar(0.94 + sm(0, 4, p[1] - G.y) * 0.06);
      tint.push(shade.r, shade.g, shade.b);
    }
  };
  const plane = (rows, cols, pt, face, flip = false) => {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = pt(i/cols,j/rows), b = pt((i+1)/cols,j/rows);
      const c = pt(i/cols,(j+1)/rows), d = pt((i+1)/cols,(j+1)/rows);
      if (flip) { rock(a,c,b,face); rock(b,c,d,face); }
      else { rock(a,b,c,face); rock(b,d,c,face); }
    }
  };
  const x = u => left + u * (right - left);
  const lip = u => G.y + 5.92 + 0.52 * Math.sin(u * Math.PI) + 0.13 * Math.sin(u * Math.PI * 6);
  const roofY = (u,v) => lip(u) + 0.14 * Math.sin(u * Math.PI * 3) * Math.sin(v * Math.PI);
  const frontZ = u => mouth - 0.19 + 0.15 * Math.sin(u * Math.PI * 5);
  const lipTop = u => G.y + 7.3 - 0.18 * Math.sin(u * Math.PI * 3.5);
  // Roof underside faces into the room; the broken outer lip shades the cave entrance.
  plane(nz,nx,(u,v) => [x(u),roofY(u,v),back + v * (frontZ(u) - back)],0.57);
  plane(1,nx,(u,v) => [x(u),lip(u) + v * (lipTop(u) - lip(u)),frontZ(u)],1);
  plane(1,nx,(u,v) => [x(u),lipTop(u) - 0.18 * (1 - v),back + v * (frontZ(u) - back)],0.94,true);
  // Sheltered ceiling: raised scallops on the original shell become narrow ribs,
  // not stalactites hanging into the playable room. Leave the entire floor untouched.
  for(let i=1;i<=(low?3:5);i++){
    const U=i/(low?4:6),k=.032;
    plane(nz,2,(u,v)=>{
      const w=U+(u-.5)*k*2;
      return [x(w),roofY(w,v)-Math.sin(u*Math.PI)*(.13+.095*Math.sin(v*Math.PI)),
        back+v*(frontZ(w)-back)];
    },.81);
  }
  // Layered rock face behind the chest. Keep every projection behind the original back wall face.
  if(opening){
    // Joined to the gallery's flat first roof edge. Overlap the ceiling
    // slightly so both detail levels stay sealed between the scallops.
    for(const [a,b,h] of [[left,-204,-.1],[-204,-200,3.62],[-200,right,-.1]]){
      plane(ny,Math.max(3,Math.ceil(nx*(b-a)/(right-left))),(u,v)=>{
        const X=a+u*(b-a),t=(X-left)/(right-left),base=G.y+h;
        return [X,base+v*(lip(t)+.32-base),
          back-.24*Math.sin(u*Math.PI*2)**2*Math.sin(v*Math.PI*3)**2];
      },.77);
    }
  }else plane(ny,nx,(u,v) => [x(u),G.y - 0.10 + v * (lip(u) - G.y + 0.20),
    back - 0.28 * Math.sin(u * Math.PI * 3) ** 2 * Math.sin(v * Math.PI * 3) ** 2],0.77);
  for (const side of [-1,1]) {
    plane(ny,nz,(u,v) => [(side < 0 ? left : right) + side * 0.14 * Math.sin(u * Math.PI * 3) ** 2 * Math.sin(v * Math.PI) ** 2,
      G.y - 0.12 + v * (roofY(side < 0 ? 0 : 1,u) - G.y + 0.26),
      back + u * (frontZ(side < 0 ? 0 : 1) - back)],0.64,side < 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();
  // Kit computes material tags and vertices per face; copy the baked RGB after its merge input is prepared.
  return { g, tint: new Float32Array(tint) };
}

export function buildGrottoRock(k, G, low, opening=false) {
  const { g, tint } = grottoRockGeometry(G, low, opening);
  const part = k.add(g, 0xffffff, { mat: 3, outline: false });
  part.attributes.color.array.set(tint);
}

// ---------------------------------------------------------------- 1. HILL: strata skin ----------------------------------------------------------------
// The ground is a 4 m triangle grid (foot.js Htri). The skin samples those exact triangles every `step` m and pushes each vertex out along a
// SMOOTHED normal by a strata profile (caprock lips every ~2.4 m, noise bulges), weighted by a smoothed steepness, so it is crack-free and
// eases to +0.1 m (a mossy rim) where the slope flattens. Where w = 0 the cell is not emitted at all.
// Use the same cliff surface at distance, but collapse gentle, fully
// covered 2×2 blocks. Keep the original triangles along ledges and every
// path/notch/shore silhouette. No new position, color or normal data.
export function farStrataIndices(W, id, P, nx, nz) {
  const indices=[], step=2, maxPos2=.48*.48;
  function emit(i,j) {
    const q=j*nx+i,a=id[q],b=id[q+1],c=id[q+nx],d=id[q+nx+1];
    if(W[q]>0&&W[q+1]>0&&W[q+nx]>0&&W[q+nx+1]>0)indices.push(a,c,b,b,c,d);
  }
  function medium(i,j) {
    if(i+step>=nx||j+step>=nz)return false;
    const q=j*nx+i,A=q,B=q+step,C=q+step*nx,D=C+step;
    for(let z=0;z<=step;z++)for(let x=0;x<=step;x++) {
      const u=x/step,v=z/step,p=q+x+z*nx;
      if(W[p]<=0||id[p]<0)return false;
      const low=u+v<=1;
      let d2=0;
      for(let k=0;k<3;k++){
        const expected=low ? (1-u-v)*P[A*3+k]+u*P[B*3+k]+v*P[C*3+k]
          : (1-v)*P[B*3+k]+(1-u)*P[C*3+k]+(u+v-1)*P[D*3+k];
        d2+=(P[p*3+k]-expected)**2;
      }
      if(d2>maxPos2)return false;
    }
    indices.push(id[A],id[C],id[B],id[B],id[C],id[D]);return true;
  }
  // Edge midpoints of two neighbouring coarse blocks share the same coarse
  // edge. When any adjoining block is retained fine, its seam endpoints
  // stay fine too; make transition fans instead of leaving T-junction gaps.
  const bx=Math.ceil((nx-1)/step), bz=Math.ceil((nz-1)/step), mask=new Uint8Array(bx*bz);
  for(let z=0;z<bz;z++)for(let x=0;x<bx;x++){
    const k=indices.length;mask[z*bx+x]=+medium(x*step,z*step);indices.length=k;
  }
  for(let z=0;z<bz;z++)for(let x=0;x<bx;x++){
    const i=x*step,j=z*step,b=z*bx+x,q=j*nx+i;
    if(!mask[b]){
      for(let v=0;v<step&&j+v<nz-1;v++)for(let u=0;u<step&&i+u<nx-1;u++)emit(i+u,j+v);
      continue;
    }
    const n=z>0&&mask[b-bx],s=z+1<bz&&mask[b+bx],w=x>0&&mask[b-1],e=x+1<bx&&mask[b+1];
    if(n&&s&&w&&e){medium(i,j);continue;}
    const ring=[q];
    if(!w)ring.push(q+nx);
    ring.push(q+2*nx);
    if(!s)ring.push(q+2*nx+1);
    ring.push(q+2*nx+2);
    if(!e)ring.push(q+nx+2);
    ring.push(q+2);
    if(!n)ring.push(q+1);
    const c=id[q+nx+1];
    for(let k=0;k<ring.length;k++)indices.push(id[ring[k]],id[ring[(k+1)%ring.length]],c);
  }
  return indices;
}

export function strataSkin({ F, H, LAKE, low, GROTTO, far = false }) {
  const Ht = F.Htri || H, step = low ? 1.8 : 0.75, X0 = -300, X1 = -110, Z0 = -292, Z1 = -62;
  const nx = Math.ceil((X1 - X0) / step) + 1, nz = Math.ceil((Z1 - Z0) / step) + 1;
  // coarse 4 m pre-pass: which 8 m blocks have any steep ground at all (skip the flat lake floor + plateau quickly)
  const slopeAt = (x, z, e = 2.5) => Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e);
  const gp = new Set(); for (let z = Z0; z <= Z1; z += 4) for (let x = X0; x <= X1; x += 4) if (slopeAt(x, z) > 0.55) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) gp.add(Math.floor((x + dx * 4 - X0) / 8) + ',' + Math.floor((z + dz * 4 - Z0) / 8));
  const W_ = new Float32Array(nx * nz).fill(-1), P = new Float32Array(nx * nz * 3), Cc = new Float32Array(nx * nz * 3), id = new Int32Array(nx * nz).fill(-1);
  const deckNear = (x, z) => { if (!F.areaDeckAt) return false; for (const [dx, dz] of [[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]]) if (F.areaDeckAt(x + dx, z + dz) != null) return true; return false; };
  const vert = (i, j) => { const q = j * nx + i; if (W_[q] !== -1) return W_[q]; const x = X0 + i * step, z = Z0 + j * step;
    if (!gp.has(Math.floor((x - X0) / 8) + ',' + Math.floor((z - Z0) / 8))) return (W_[q] = 0);
    const y = Ht(x, z), gx = (H(x + 2, z) - H(x - 2, z)) / 4, gz = (H(x, z + 2) - H(x, z - 2)) / 4, s = Math.hypot(gx, gz);
    let w = sm(0.62, 1.15, s);
    if (w > 0) { const td = F.trailDist ? F.trailDist(x, z) : 99; w *= sm(4.2, 5.8, td); }
    if (w > 0 && (F.onWalkway?.(x, z, 0.8) || deckNear(x, z))) w = 0;
    if (w > 0) w *= sm(0.5, 2.5, rectD(x, z, NOTCH)) * sm(1, 4, rectD(x, z, [GROTTO.x0, GROTTO.x1, GROTTO.z0, GROTTO.z1])) * (0.3 + 0.7 * sm(0.2, 2.2, Math.min(rectD(x, z, CHUTES[0]), rectD(x, z, CHUTES[1]))));
    if (y < LAKE.y - 2.5) w = 0;
    W_[q] = w; if (w <= 0) return 0;
    const nl = Math.hypot(gx, 1, gz), Nx = -gx / nl, Ny = 1 / nl, Nz = -gz / nl;
    const n1 = fbm2(x * 0.08, z * 0.08), band = 2.5, hh = y + (n1 - 0.5) * 3.2 + Math.sin(x * 0.05 + z * 0.03) * 1.2, f = hh / band - Math.floor(hh / band), bi = Math.floor(hh / band);
    const lip = Math.pow(f, 2.2) * (0.6 + 0.6 * hash(bi, 3)), bulge = (fbm2(x * 0.23, z * 0.23) - 0.45) * 0.9;
    const off = 0.1 + w * (0.2 + lip * 1.25 + Math.max(-0.15, bulge));
    P[q * 3] = x + Nx * off; P[q * 3 + 1] = y + Ny * off; P[q * 3 + 2] = z + Nz * off;
    // colour: banded sandstone / slate, dark crevice under each lip, moss on ledges (up-facing) + along the softening rim, wet near the falls
    _col.copy(STRATA[((bi % STRATA.length) + STRATA.length) % STRATA.length]).lerp(STRATA[(((bi + 3) % STRATA.length) + STRATA.length) % STRATA.length], fbm2(x * 0.3, z * 0.3) * 0.35);
    _col.multiplyScalar(0.86 + 0.24 * fbm2(x * 0.6 + 4, z * 0.6));
    if (f < 0.14) _col.multiplyScalar(0.5 + f * 3.5); else if (f > 0.9) _col.multiplyScalar(1.12);
    const mossK = Math.max(sm(0.55, 0.85, Ny) * sm(0.35, 0.65, fbm2(x * 0.17 + 9, z * 0.17)), 1 - sm(0.05, 0.55, w));
    _c2.copy(MOSS).lerp(MOSS_D, fbm2(x * 0.4, z * 0.4)); _col.lerp(_c2, Math.min(1, mossK));
    const wet = 1 - sm(10, 22, Math.hypot(x - FALLS.x, z - FALLS.z + 6)); if (wet > 0) _col.lerp(WET, wet * 0.55);
    Cc[q * 3] = _col.r; Cc[q * 3 + 1] = _col.g; Cc[q * 3 + 2] = _col.b; return w; };
  const pos = [], col = [], idx = []; let nV = 0;
  const vid = (i, j) => { const q = j * nx + i; if (id[q] < 0) { id[q] = nV++; pos.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); col.push(Cc[q * 3], Cc[q * 3 + 1], Cc[q * 3 + 2]); } return id[q]; };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); if (a <= 0 || b <= 0 || c <= 0 || d <= 0) continue;
    const A = vid(i, j), B = vid(i + 1, j), Cv = vid(i, j + 1), D = vid(i + 1, j + 1); idx.push(A, Cv, B, B, Cv, D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  ART_STATS.skinTris = idx.length / 3;
  const farIndices = far ? farStrataIndices(W_,id,P,nx,nz) : null;
  ART_STATS.farSkinTris = farIndices ? farIndices.length/3 : ART_STATS.skinTris;
  return { g, W: W_, P, nx, nz, step, X0, Z0, farIndices };
}
// the skin goes through the island toon material (aMat 3 = rock detail layer in look.js) as one mesh, shared by the near + far sets
function skinMesh(g, MATS) { g.setAttribute('aMat', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(3), 1));
  const m = new THREE.Mesh(g, MATS.toon); m.name = 'lagoon_strata'; m.receiveShadow = true; return m; }

// Replace candy-shaped blooms with low, sculpted tropical flowers. Each flower
// is separately terrain-grounded and has a shared, small, vertex-painted mesh.
export function lagoonFlowerGeometry(low, variant = 0) {
  const positions = [], colors = [], color = new THREE.Color();
  const petal = variant ? [0xb95d57, 0xe89e83, 0xf3cbb2] : [0xd2ae75, 0xf6e4bc, 0xfff3d7];
  const tri = (a,b,c,tones,up = true) => {
    // Petals and leaves face the sky; their curled edges remain visible at walking height.
    if(up && (b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]) < 0) { [b,c]=[c,b]; tones=[tones[0],tones[2],tones[1]]; }
    for (const [i,p] of [a,b,c].entries()) { positions.push(...p); color.set(tones[i]); colors.push(color.r,color.g,color.b); }
  };
  // A slightly bent stem, with buried roots and green midrib.
  const x=.047,z=.026,h=.36, stem=new THREE.CylinderGeometry(.012,.018,h+.14,4,1,true).toNonIndexed();
  for(let i=0;i<stem.attributes.position.count;i+=3){
    const pts=[0,1,2].map(j=>{const p=stem.attributes.position,y=p.getY(i+j)+(h-.14)/2,t=Math.max(0,y/h);return [p.getX(i+j)+x*t*t,y,p.getZ(i+j)+z*t*t];});
    tri(...pts,[0x477340,0x587e43,0x739354],false);
  }
  stem.dispose();
  // Opposed folded elliptical leaves, not isolated prongs.
  for(let j=0;j<2;j++){
    const a=0.65+j*2.65,u=Math.cos(a),v=Math.sin(a),q=(r,w,y)=>[u*r-v*w,y,v*r+u*w];
    const y=.10+j*.064,r=.19-j*.025;
    const A=[.006,y,.003],B=q(r*.45,-.052,y+.045),C=q(r*.53,0,y+.075),D=q(r,0,y+.09),E=q(r*.45,.052,y+.045);
    tri(A,B,C,[0x456340,0x6a884e,0x9ba961]);tri(B,D,C,[0x63834b,0x829d58,0x9ba961]);
    tri(A,C,E,[0x3f5d39,0x9ba961,0x516d3c]);tri(C,D,E,[0x9ba961,0x718d4c,0x516d3c]);
  }
  const center=[x,h,z],n=5;
  for(let j=0;j<n;j++){
    const a=j*Math.PI*2/n, r=.13+.009*Math.cos(j*4);
    const p=(ang,r,dy)=>[x+Math.cos(ang)*r,h+dy+.038*Math.sin(a),z+Math.sin(ang)*r];
    const L=p(a-.48,r*.75,.031),R=p(a+.48,r*.75,.031),T=p(a,r,.065),C=p(a,r*.53,.024);
    if(low){tri(center,L,T,[petal[0],petal[1],petal[2]]);tri(center,T,R,[petal[0],petal[2],petal[1]]);}
    else {tri(center,L,C,[petal[0],petal[1],petal[1]]);tri(L,T,C,[petal[1],petal[2],petal[1]]);
      tri(center,C,R,[petal[0],petal[1],petal[1]]);tri(C,T,R,[petal[1],petal[2],petal[1]]);}
    const ring=(a)=>[x+.037*Math.cos(a),h+.022,z+.037*Math.sin(a)];
    tri([x,h+.049,z],ring(a),ring(a+Math.PI*2/n),[0xffd282,0xc88e43,0xe4b75e]);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();return g;
}

export function hillDressing({ F, H, LAKE, low, MATS, OUT }) {
  const flowers = [[],[]], ground=F.Htri||H;
  // Near mobile terrain normally spans 8m; the desktop and refined path
  // tiles use 4m or 2m. Avoid flowers on unstable slopes where switching
  // the rendered terrain grid could uncover their roots or swallow blooms.
  const stableGround=(x,z)=>{
    const t=F.TERRAIN,step=(t?.G||4)*2, X=t?.X0||-940,Z=t?.Z0||-820;
    const gx=X+Math.floor((x-X)/step)*step,gz=Z+Math.floor((z-Z)/step)*step;
    const u=(x-gx)/step,v=(z-gz)/step,a=H(gx,gz),b=H(gx+step,gz),c=H(gx,gz+step),d=H(gx+step,gz+step);
    const coarse=u+v<=1?a+u*(b-a)+v*(c-a):d+(1-u)*(c-d)+(1-v)*(b-d);
    const smooth=H(x,z),near=ground(x,z),lo=Math.min(smooth,near,coarse),hi=Math.max(smooth,near,coarse);
    return hi-lo<=.18?lo:null;
  };
  const clearOf = (x, z, pad) => !(F.onWalkway?.(x, z, pad)) && (F.trailDist ? F.trailDist(x, z) > 3.4 + pad : true) && rectD(x, z, NOTCH) > 3 && (!F.areaDeckAt || F.areaDeckAt(x, z) == null);
  let retiredFans=0, retiredBlobs=0, clusters=0;
  const want = low ? { f: 70, b: 60, fl: 50 } : { f: 260, b: 200, fl: 180 };
  for (let k = 0; k < (low ? 1400 : 5200); k++) {
    const x = -296 + hash(k, 91) * 182, z = -288 + hash(k, 92) * 222, y = H(x, z), d = Math.hypot(x - LAKE.x, z - LAKE.z); if (d < LAKE.r + 1 || y < LAKE.y + 1.2 || (z <= SUMMIT.lipZ && summitDistance(x,z)<.9)) continue;
    const s = Math.hypot(H(x + 1.5, z) - H(x - 1.5, z), H(x, z + 1.5) - H(x, z - 1.5)) / 3; if (s > 1.05 || s < 0.12) continue; if (!clearOf(x, z, 1.2)) continue;
    const r = hash(k, 93), sc = 0.7 + hash(k, 94) * 0.8, yaw = hash(k, 95) * 6.28;
    if (r < 0.34 && retiredFans < want.f) retiredFans++;
    else if (r < 0.62 && retiredBlobs < want.b) retiredBlobs++;
    else if (r < 0.9 && clusters < want.fl){
      const batch=[];
      for(let j=0;j<3;j++){
        const a=yaw+j*2.3998, rad=(.17+j*.09)*sc, xx=x+Math.cos(a)*rad, zz=z+Math.sin(a)*rad;
        if(!clearOf(xx,zz,.5)||F.waterAt?.(xx,zz)!=null)continue;
        const yy=stableGround(xx,zz);if(yy==null)continue;const scale=(.8+hash(k,101+j)*.35)*sc, variant=(j+Math.floor(hash(k,99)*2))%2;
        // Plant into the lowest matching surface, rather than floating above it.
        batch.push([variant,M(xx,yy-.015,zz,a,0,0,scale)]);
      }
      if(batch.length>=2){clusters++;for(const [variant,m] of batch)flowers[variant].push(m);}
    }
  }
  const grp = new THREE.Group(); grp.name = 'lagoon_hill_dressing';
  flowers.forEach((mats,variant)=>{if(mats.length)grp.add(instanced(MATS,OUT,q=>q.add(lagoonFlowerGeometry(low,variant),0xffffff,{outline:false,mat:0,keepPaint:true}),mats,'lagoon_flowers_'+variant));});
  ART_STATS.vines = 0; ART_STATS.plants = clusters; ART_STATS.flowerStems=flowers[0].length+flowers[1].length;
  return grp;
}

// ---------------------------------------------------------------- 2. WATERFALL ----------------------------------------------------------------
// Sample the original curtain rather than solving terrain twice. This preserves the lip and plunge
// positions and replaces subpixel lace with broad streams that don't flicker in the distant view.
export function distantFallsVeil(nearGeometry, uTime = { value: 0 }) {
  const P = nearGeometry.attributes.position, U = nearGeometry.attributes.uv;
  let nearWidth = 1;
  while (nearWidth < U.count && U.getY(nearWidth) === 1) nearWidth++;
  const nearHeight = P.count / nearWidth;
  const nx = 8, ny = 16, pos = [], uv = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const k = Math.round(j * (nearHeight - 1) / ny) * nearWidth + Math.round(i * (nearWidth - 1) / nx);
    pos.push(P.getX(k), P.getY(k), P.getZ(k)); uv.push(i / nx, 1 - j / ny);
    if (j < ny && i < nx) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass:true, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
    vertexShader: `varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        float u = vUv.x, v = vUv.y;
        float edge = smoothstep(0.03, 0.17, u) * (1.0 - smoothstep(0.83, 0.97, u));
        float strand = 0.5 + 0.5 * sin(u * 19.0 + sin(u * 9.0 + v * 3.5) * 0.8);
        float pulse = 0.5 + 0.5 * sin(v * 20.0 + uTime * 5.2 + u * 5.6);
        float plunge = 1.0 - smoothstep(0.03, 0.31, v);
        float foam = max(0.24 + 0.49 * strand + 0.11 * pulse, plunge * 0.85);
        vec3 col = mix(vec3(0.15, 0.44, 0.52), vec3(0.93, 0.98, 1.0), foam);
        gl_FragColor = vec4(col, edge * smoothstep(0.0, 0.045, v) * (0.63 + 0.28 * foam));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  // Streaming updates near-only animation hooks; use the world clock for the far veil.
  m.uniforms.uTime = uTime;
  g.addEventListener('dispose', () => m.dispose());
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 5; mesh.frustumCulled = false; mesh.name = 'lagoon_falls_veil_far';
  return mesh;
}
// a ribbon that hugs the cliff face between x0..x1 from the lip (first ground above yTop - 1) down to the pool, sampled off H
function faceRibbon(H, x0, x1, zFrom, zTo, yBot, nx, ny, push = 0.35, yCap = 1e9) {
  const pos = [], uv = [], idx = [];
  let yTop = -1e9; for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx; for (let z = zFrom; z >= zTo; z -= 0.5) yTop = Math.max(yTop, Math.min(H(x, z), H(x, zFrom - 30))); }
  yTop = Math.min(yTop, H((x0 + x1) / 2, zTo), yCap);
  for (let j = 0; j <= ny; j++) { const v = j / ny, y = yTop - 0.4 + (yBot - yTop + 0.4) * v;
    for (let i = 0; i <= nx; i++) { const u = i / nx, x = x0 + (x1 - x0) * u; let z = zFrom; for (let zz = zTo; zz <= zFrom; zz += 0.25) { if (H(x, zz) < y) { z = zz; break; } }
      const bow = Math.sin(u * Math.PI) * 0.3; pos.push(x, y, z + push + bow + v * v * 1.2); uv.push(u, 1 - v); } }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return { g, yTop };
}
export function waterfallShoulders(H, LAKE, low) {
  const coords=[],colors=[],normColor=new THREE.Color();
  const ranges=[[-225,-218.25],[-194.9,-188.1]],stone=[0x827b69,0xada28b,0x68645b,0x948c7e];
  const bands=low?6:10,cols=low?6:10;
  for(const [x0,x1] of ranges){
    const rib=faceRibbon(H,x0,x1,-189,-209,LAKE.y+.4,cols,bands,.13).g;
    const P=rib.attributes.position;
    for(let j=0;j<bands;j++)for(let i=0;i<cols;i++){
      if((i+j*3)%7===0)continue;
      const a=j*(cols+1)+i,b=a+cols+1;
      const at=(id,front)=>{
        const x=P.getX(id),y=P.getY(id),z=P.getZ(id);
        const edge=Math.sin(Math.PI*(id%(cols+1))/cols);
        return [x,y+(front?(P.getY(a)-P.getY(b))*.64:0),z+edge*(front ? .30+.27*hash(id,j) : 0)];
      };
      const v0=at(a,false),v1=at(a+1,false),u0=at(b,true),u1=at(b+1,true);
      const tone=stone[(j+Math.floor(i*.35))%stone.length];
      for(const [pts,scale] of [[[v0,u0,v1],.88],[[v1,u0,u1],1.03]]) {
        normColor.setHex(tone).multiplyScalar(scale);
        for(const p of pts){coords.push(...p);colors.push(normColor.r,normColor.g,normColor.b);}
      }
    }
    rib.dispose();
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('aMat',new THREE.Float32BufferAttribute(new Float32Array(coords.length/3).fill(3),1));
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function pointsMat(uTime, vs, fs, additive = false) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTime: { value: 0 }, uPx: { value: 1 } }, vertexShader: vs, fragmentShader: fs });
}
// ---------------------------------------------------------------- 3 + 4. PATH + FISHING ----------------------------------------------------------------
function signTexture() {
  try { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'); if (!g) return null;
    g.fillStyle = '#7a4a26'; g.fillRect(0, 0, 512, 128); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,220,170,0.08)'; g.fillRect(0, i * 22, 512, 11); }
    g.strokeStyle = '#3b2414'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 118);
    g.fillStyle = '#ffe2a0'; g.font = 'bold 62px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowOffsetY = 3; g.fillText("GILL'S LAGOON", 256, 68);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; } catch { return null; }
}
export function dockDressing({ k, DOCK, DOCK_Y, LAKE, H }) {
  const zc = (DOCK.z0 + DOCK.z1) / 2, X = DOCK.x, hw = DOCK.hw, lanterns = [];
  // gateway over the dock root: two posts on the rail line, a crossbeam, knee braces, hanging lanterns (the sign board is a textured mesh)
  const gz = DOCK.z0 - 0.35, gy = DOCK_Y;
  for (const s of [-1, 1]) { W(k, box(0.26, 3.9, 0.26), C.WOOD_D, M(X + s * (hw + 0.2), gy + 1.95 - 0.3, gz)); W(k, box(0.42, 0.3, 0.42), C.STONE_D, M(X + s * (hw + 0.2), gy + 0.05, gz));
    W(k, box(0.12, 0.9, 0.12), C.WOOD_D, M(X + s * (hw - 0.25), gy + 3.05, gz, 0, 0, s * 0.75), false);
    W(k, cyl(0.02, 0.02, 0.4, 3), C.IRON, M(X + s * (hw + 0.85), gy + 3.25, gz), false); lanterns.push([X + s * (hw + 0.85), gy + 2.85, gz]); }
  W(k, box(hw * 2 + 2.2, 0.26, 0.3), C.WOOD_D, M(X, gy + 3.5, gz)); W(k, box(hw * 2 + 1.6, 0.12, 0.36), C.WOOD, M(X, gy + 3.7, gz), false);
  for (const s of [-1, 1]) W(k, cyl(0.015, 0.015, 0.5, 3), C.IRON, M(X + s * 1.0, gy + 3.15, gz), false);
  // rail-post lanterns (every other post, alternating sides) + mooring rope swags along the rails
  let n = 0; for (let z = DOCK.z0 - 2; z >= DOCK.z1 + 3; z -= 4) { const s = n % 2 ? 1 : -1; n++; if (n % 2 === 0 && z > DOCK.z1 + 6) continue;
    const x = X + s * (hw + 0.05); W(k, box(0.08, 0.08, 0.5), C.IRON, M(x + s * 0.2, DOCK_Y + 1.05, z, 0, 0, 0, [1, 1, 1]), false); W(k, box(0.08, 0.5, 0.08), C.WOOD_D, M(x, DOCK_Y + 1.1, z), false);
    lanterns.push([x + s * 0.4, DOCK_Y + 0.82, z]); }
  // end-of-dock tackle station (west side + the end rail; the east end stays clear for the swim ladder at z1 + 0.6)
  const ez = DOCK.z1 + 1.0, wx = X - hw + 0.35;
  W(k, cyl(0.24, 0.2, 0.42, 9), 0x8a8f96, M(wx, DOCK_Y + 0.21, ez + 1.4)); W(k, cyl(0.25, 0.25, 0.04, 9), 0x5a5f66, M(wx, DOCK_Y + 0.42, ez + 1.4), false);       // bait bucket
  W(k, cyl(0.2, 0.2, 0.05, 9), 0x6b4a2a, M(wx, DOCK_Y + 0.4, ez + 1.4), false); for (let i = 0; i < 4; i++) W(k, cyl(0.02, 0.02, 0.22, 3), 0xd27a7a, M(wx + (hash(i, 1) - 0.5) * 0.2, DOCK_Y + 0.45, ez + 1.4 + (hash(i, 2) - 0.5) * 0.2, i, 1.2), false);
  W(k, box(0.6, 0.3, 0.36), 0x2f6b4a, M(wx + 0.05, DOCK_Y + 0.15, ez + 2.4)); W(k, box(0.62, 0.06, 0.38), 0x24543a, M(wx + 0.05, DOCK_Y + 0.33, ez + 2.4), false); W(k, box(0.3, 0.04, 0.04), C.IRON, M(wx + 0.05, DOCK_Y + 0.42, ez + 2.4), false); // tackle box
  W(k, cyl(0.2, 0.2, 0.06, 8), C.WOOD_L, M(wx + 0.1, DOCK_Y + 0.5, ez + 3.6)); for (let i = 0; i < 3; i++) W(k, cyl(0.03, 0.03, 0.5, 4), C.WOOD_D, M(wx + 0.1 + Math.cos(i * 2.1) * 0.13, DOCK_Y + 0.24, ez + 3.6 + Math.sin(i * 2.1) * 0.13), false); // stool
  for (let i = 0; i < 3; i++) W(k, cyl(0.018, 0.03, 2.8, 4), i === 1 ? 0x3a2a1a : C.WOOD_L, M(X - 0.6 + i * 0.6, DOCK_Y + 1.25, DOCK.z1 - 0.1, 0, -0.5, (i - 1) * 0.15), false);   // rods in holders off the end rail
  for (let i = 0; i < 3; i++) W(k, cyl(0.05, 0.05, 0.3, 6), C.IRON, M(X - 0.6 + i * 0.6, DOCK_Y + 0.25, DOCK.z1 + 0.25), false);
  W(k, new THREE.TorusGeometry(0.34, 0.09, 6, 14), (p) => (Math.atan2(p.y, p.x) * 2 / Math.PI + 4) % 1 < 0.5 ? 0xd8322f : 0xf4efe6, M(X - hw - 0.12, DOCK_Y + 0.55, ez + 6.5, Math.PI / 2), false); // life ring
  W(k, cyl(0.3, 0.3, 0.16, 10), 0xc9a26a, M(wx, DOCK_Y + 0.08, ez + 5.0), false); W(k, new THREE.TorusGeometry(0.22, 0.06, 5, 12), 0xb08a52, M(wx, DOCK_Y + 0.18, ez + 5.0, 0, Math.PI / 2), false); // rope coil
  W(k, cyl(0.26, 0.2, 0.42, 9), 0xb98a4a, M(wx + 0.05, DOCK_Y + 0.21, ez + 7.4)); W(k, cyl(0.0, 0.12, 0.3, 3), 0x6f9a3a, M(wx + 0.05, DOCK_Y + 0.5, ez + 7.4, 0, 0, 0.5, [1, 1, 0.2]), false); // fish basket + a tail
  // a drying net draped over the west rail
  W(k, box(0.04, 0.7, 2.6), 0x8fa38a, M(X - hw - 0.12, DOCK_Y + 0.5, zc - 6), false); for (let i = 0; i < 5; i++) W(k, ball(0.07, 5, 3), 0xff9a2a, M(X - hw - 0.14, DOCK_Y + 0.82, zc - 7.2 + i * 0.6), false);
  // buoys bobbing off the dock (static), and pilings caps
  for (const [dx, dz, c] of [[-4.5, -6, 0xd8322f], [4.8, -12, 0xffc93c], [-5.2, -20, 0xf4efe6]]) W(k, ball(0.3, 8, 5), c, M(X + dx, LAKE.y + 0.12, zc + dz));
  return lanterns;
}
// water ripples round the dock posts + slow rings drifting through the pads (one quad over the dock)
export function rippleSheet({ DOCK, LAKE, low }) {
  const zc = (DOCK.z0 + DOCK.z1) / 2, L = Math.abs(DOCK.z1 - DOCK.z0) + 18, posts = [];
  for (let z = DOCK.z0 - 2; z >= DOCK.z1; z -= 4) for (const s of [-1, 1]) posts.push(new THREE.Vector2(DOCK.x + s * (DOCK.hw + 0.05), z));
  while (posts.length < 20) posts.push(new THREE.Vector2(1e4, 1e4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uP: { value: posts.slice(0, 20) } }]),
    vertexShader: `varying vec2 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform vec2 uP[20]; varying vec2 vW;
      #include <common>
      #include <fog_pars_fragment>
      void main(){ float a = 0.0;
        for (int i = 0; i < 20; i++) { float d = distance(vW, uP[i]); if (d > 3.2) continue; float w = fract(d * 0.9 - uTime * 0.55);
          a += smoothstep(0.12, 0.0, abs(w - 0.5) - 0.02) * smoothstep(3.2, 0.4, d) * 0.35; }
        for (int i = 0; i < 3; i++) { float fi = float(i); float ph = fract(uTime * 0.13 + fi * 0.37); vec2 c = vec2(${DOCK.x.toFixed(1)} + sin(fi * 2.7 + floor(uTime * 0.13 + fi * 0.37) * 1.9) * 7.0, ${zc.toFixed(1)} + cos(fi * 1.9 + floor(uTime * 0.13 + fi * 0.37) * 2.3) * 18.0);
          float d = distance(vW, c), r = ph * 3.5; a += smoothstep(0.18, 0.0, abs(d - r)) * (1.0 - ph) * 0.5; }
        gl_FragColor = vec4(vec3(0.92, 0.97, 1.0), clamp(a, 0.0, 0.6));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  const g = new THREE.PlaneGeometry(22, L); const mesh = new THREE.Mesh(g, m); mesh.rotation.x = -Math.PI / 2; mesh.position.set(DOCK.x, LAKE.y + 0.07, zc - 4); mesh.renderOrder = 4; mesh.name = 'lagoon_ripples';
  g.addEventListener('dispose', () => m.dispose()); // The streamed area owns this geometry and shader.
  return { mesh, mat: m };
}
// lantern glow halos (one Points cloud, flickering)
export function lanternGlow(list, low) {
  const p = new Float32Array(list.length * 3), s = new Float32Array(list.length); list.forEach((q, i) => { p.set(q, i * 3); s[i] = hash(i, 71); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const m = pointsMat(null, `attribute float aS; uniform float uTime; uniform float uPx; varying float vF; void main(){ vF = 0.8 + 0.2 * sin(uTime * (7.0 + aS * 5.0) + aS * 30.0) * sin(uTime * 3.1 + aS * 9.0);
      vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = ${low ? '90.0' : '130.0'} * uPx / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
    `varying float vF; void main(){ float d = length(gl_PointCoord - 0.5); float core = smoothstep(0.12, 0.0, d), halo = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vec3(1.0, 0.78, 0.38) * (halo * 0.45 + core) * vF, 1.0); }`, true);
  g.addEventListener('dispose', () => m.dispose());
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 9; pts.name = 'lagoon_lantern_glow'; return { pts, mat: m };
}
export { signTexture };

// ---------------------------------------------------------------- the one hook lagoon.js calls ----------------------------------------------------------------
// ctx: { MATS, OUT, low, H, uTime, near, far, LAKE, DOCK, DOCK_Y, GROTTO, STONES, avoid, lanterns } -> { tick(t) }
export function buildLagoonArt(ctx) {
  const { MATS, OUT, low, H, waterfallHeight = H, uTime, near, far, LAKE, DOCK, DOCK_Y, GROTTO, STONES, lanterns = [], dockHasSign = false } = ctx; const mats = [], t0 = performance.now(); let dead = false, F = null, dressing = null, rev = -1;
  const plantBatches = [];
  const addPlantBatch = group => { plantBatches.push(group); near.add(group); };
  const px = () => { try { return Math.min(2, window.devicePixelRatio || 1); } catch { return 1; } };
  // Match both the lake and the crest at the area streaming boundary.
  const fx = waterfallFX({ H: waterfallHeight, LAKE, low, uTime, ocean:ctx.ocean }); near.add(fx.grp); mats.push(...fx.mats);
  const vf = fx.grp.getObjectByName('lagoon_falls_veil');
  if (vf && far) far.add(distantFallsVeil(vf.geometry, uTime), distantHeadwater(H));
  // fishing: ripples, lantern glow, the gateway sign, notched lily pads + lotus flowers
  const rp = rippleSheet({ DOCK, LAKE, low }); near.add(rp.mesh); mats.push(rp.mat);
  if (lanterns.length) { const lg = lanternGlow(lanterns, low); near.add(lg.pts); mats.push(lg.mat); }
  if(!dockHasSign){ const tex = signTexture(); const gz = DOCK.z0 - 0.35, mat = tex ? new THREE.MeshLambertMaterial({ map: tex }) : new THREE.MeshLambertMaterial({ color: 0x7a4a26 });
    const wood = new THREE.MeshLambertMaterial({ color: 0x6b4527 }); const sg = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.72, 0.1), [wood, wood, wood, wood, mat, mat]); sg.position.set(DOCK.x, DOCK_Y + 2.72, gz); sg.name = 'lagoon_gate_sign';
    near.add(sg); }
  { const pads = [], lotus = []; const _q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), castX = DOCK.x, castZ = DOCK.z1 - 7;
    const clusters = [[-232, -88], [-178, -92], [-248, -120], [-160, -130], [-226, -160], [-185, -165], [-196, -78], [-216, -104], [-170, -108], [-240, -140]];
    clusters.forEach(([cx, cz], ci) => { const n = low ? 5 : 11; for (let i = 0; i < n; i++) { const a = hash(ci, i) * 6.28, r = Math.sqrt(hash(i, ci + 3)) * 5.5, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if ((ctx.landing && z> -99 && z< -89 && x> -214 && x< -197) || Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r - 4 || Math.hypot(x - castX, z - castZ) < 7 || (Math.abs(x - DOCK.x) < 3.5 && z > DOCK.z1 - 2 && z < DOCK.z0) || STONES.some(s => Math.hypot(x - s.x, z - s.z) < 2.4) || Math.hypot(x - FALLS.x, z - FALLS.z) < 16) continue;
      const s = 0.6 + hash(i, ci + 7) * 0.9; pads.push(new THREE.Matrix4().compose(new THREE.Vector3(x, LAKE.y + 0.06 + (i % 3) * 0.004, z), _q.setFromAxisAngle(up, hash(ci + 2, i) * 6.28).clone(), new THREE.Vector3(s, 1, s)));
      if (hash(i, ci + 11) < 0.28) lotus.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.1 * s, LAKE.y + 0.1, z), _q.setFromAxisAngle(up, a).clone(), new THREE.Vector3(s * 0.9, s * 0.9, s * 0.9))); } });
    const padGeo = () => { const g = new THREE.CircleGeometry(0.62, 12, 0.35, Math.PI * 2 - 0.55); g.rotateX(-Math.PI / 2); return g; };
    addPlantBatch(instanced(MATS, OUT, (q) => { W(q, padGeo(), (p) => Math.hypot(p.x, p.z) < 0.18 ? 0x6fbf4a : 0x3f9a3a, M(0, 0, 0), false); W(q, cyl(0.62, 0.6, 0.03, 12), 0x2f7a30, M(0, -0.02, 0), false); }, pads, 'lagoon_pads2'));
    addPlantBatch(instanced(MATS, OUT, (q) => { for (let j = 0; j < 7; j++) { const a = j / 7 * 6.28; W(q, cyl(0, 0.09, 0.28, 3), j % 2 ? 0xffd0ea : 0xffffff, M(Math.cos(a) * 0.1, 0.11, Math.sin(a) * 0.1, -a, 0, 0.6, [1, 1, 0.35]), false); }
      W(q, ball(0.06, 6, 4), 0xffd23a, M(0, 0.12, 0), false); }, lotus, 'lagoon_lotus'));
    ART_STATS.pads = pads.length; ART_STATS.lotus = lotus.length; }
  // Primary terrain is already rendered. The detached strata overlay could
  // disagree with the streamed terrain LOD and leave floating ledges.
  const buildHill = () => { if (dead || !F) return; const ts = performance.now();
    if (dressing) { near.remove(dressing); dressing.traverse(c => { if (c.isMesh) c.geometry?.dispose(); }); }
    dressing = hillDressing({ F, H: F.H || H, LAKE, low, MATS, OUT }); near.add(dressing);
    ART_STATS.skinTris = ART_STATS.farSkinTris = 0;
    rev = F.TERRAIN ? F.TERRAIN.rev : 0;
    ART_STATS.hillMs = Math.round(performance.now() - ts); };
  try { import('../foot.js').then(m => { F = m; buildHill(); }).catch(e => { console.warn('[lagoon-art] hill', e); }); } catch (e) { console.warn('[lagoon-art]', e); }
  ART_STATS.buildMs = Math.round(performance.now() - t0);
  // The lazy area normally has no ocean context. Share the river's live
  // sky, lightning and storm uniforms once both groups have been mounted.
  let weatherBound=!!ctx.ocean;
  function bindWeather(){
    if(weatherBound||!near.parent)return;
    const river=near.parent.getObjectByName('foot_freshwater_fx')?.material?.uniforms;
    if(river)for(const mat of fx.mats){
      for(const key of ['uSun','uSunColor','uStorm','uFlash','uSkyHorizon','uSkyZenith']){
        if(river[key])mat.uniforms[key]=river[key];
      }
    }
    weatherBound=true;
  }
  let tEdit = 0;
  return { stats: ART_STATS, dispose() {
    if (dead) return;
    dead = true;
    // Geometry is handled by the area streamer. Each water-plant mesh also
    // owns an instance upload; its terrain-kit materials stay borrowed.
    for (const group of plantBatches) for (const mesh of group.children) mesh.dispose();
  },
    tick(t,cam) { bindWeather(); const p = px(); for (const m of mats) { m.uniforms.uTime.value = t; if (m.uniforms.uPx) m.uniforms.uPx.value = p; }
      if (F?.TERRAIN && dressing && F.TERRAIN.rev !== rev) { if (!tEdit) tEdit = t + 2.5; else if (t > tEdit) { tEdit = 0; rev = F.TERRAIN.rev; buildHill(); } } } };
}

// [Raul] PUMPFUN PIRATES island art: merge kit. Every prop is added as plain geometry + a flat colour into a
// "bucket" (one material each); build() merges each bucket into ONE mesh and every outlined piece into ONE
// inverted-hull outline mesh, so the whole island is a handful of draw calls on phones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { outlineFor } from '../toon.js';

const _c = new THREE.Color(), _v = new THREE.Vector3();
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();

// [look] palette colour -> surface layer: 2 wood, 3 rock / stone, 4 roof tiles, 5 palm bark, 6 leaf, 7 plaster
const PAL = new Map([[0xb06a36, 2], [0x7b4524, 2], [0xd99a5b, 2], [0xc98a4c, 2], [0xe7c08d, 2], [0xa36a3c, 2], [0xb07a30, 2], [0xa9b4c2, 3], [0x7f8a99, 3], [0x8d97a5, 3], [0x95a3b5, 3], [0xc3ccd8, 3], [0xc6cdd6, 3],
  [0xf0362c, 4], [0xb51f18, 4], [0xa96a38, 5], [0xc98b4e, 5], [0x2fbf4a, 6], [0x8cf05a, 6], [0x3fca45, 6], [0x2fa83c, 6], [0xfff1d2, 7], [0xe9e2d0, 7]]);
const _hsl = {};
function matFor(hex) {
  if (PAL.has(hex)) return PAL.get(hex);
  _c.set(hex).getHSL(_hsl); const { h, s, l } = _hsl;
  if (s < 0.2 && l > 0.35 && l < 0.92) return 3;                 // greys -> rock
  if (h > 0.2 && h < 0.45 && s > 0.35 && l < 0.75) return 6;     // greens -> leaf
  if (h > 0.03 && h < 0.11 && s > 0.3 && l < 0.6) return 2;      // browns -> wood
  return 0;
}
// matrix from position / rotation (radians, YXZ so yaw reads naturally) / scale (number or [x,y,z])
export function M(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
  if (Array.isArray(s)) _s.set(s[0], s[1], s[2]); else _s.set(s, s, s);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s);
}

// Build Mode and per-face paint require independent triangle corners. Leave
// unused UV sets out of the expansion, keeping the original attributes intact
// for disposal and callers that reuse a primitive as a template.
function expandPiece(geo, atlas) {
  if (!geo.index) return geo;
  const original = geo.attributes;
  const { uv, uv1, uv2, ...used } = original;
  if (atlas && uv) used.uv = uv;
  geo.attributes = used;
  try { return geo.toNonIndexed(); }
  finally { geo.attributes = original; }
}

// Ralph-Tavern-and-Lights cast street fittings, kept in the old per-piece
// editor slots. The source mould's section/rim colours and profile are retained;
// each section is fitted to its original primitive's local envelope.
const fixtureMoulds=new Map();
function fixtureMould(part,low){
  const key=part+':'+low;
  if(fixtureMoulds.has(key))return fixtureMoulds.get(key);
  const pos=[],paint=[],ink=new THREE.Color();
  const iron=0x282930,patina=0x39605b,bronze=0x956039,trim=0xd8a660,brass=0xb37b3e;
  const pt=(r,y,a)=>[Math.sin(a)*r,y,Math.cos(a)*r];
  function vertex(p,c){pos.push(...p);ink.set(c);paint.push(ink.r,ink.g,ink.b);}
  function quad(a,b,c,d,tint){
    vertex(a,tint);vertex(b,tint);vertex(c,tint);vertex(a,tint);vertex(c,tint);vertex(d,tint);
  }
  function cast(rows,n=low?6:10){
    for(let i=1;i<rows.length;i++){
      const [r,h]=rows[i-1],[R,H,c]=rows[i];
      for(let j=0;j<n;j++){
        const a=(j+.5)*Math.PI*2/n,b=(j+1.5)*Math.PI*2/n;
        quad(pt(r,h,a),pt(r,h,b),pt(R,H,b),pt(R,H,a),c);
      }
    }
  }
  function bar(a,r,h,R,H,w,d,c){
    const q=(x,r,y)=>[r*Math.sin(a)+x*Math.cos(a),y,r*Math.cos(a)-x*Math.sin(a)];
    const lo=[q(-w,r+d,h),q(w,r+d,h),q(w,r-d,h),q(-w,r-d,h)];
    const hi=[q(-w,R+d,H),q(w,R+d,H),q(w,R-d,H),q(-w,R-d,H)];
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(lo[i],lo[j],hi[j],hi[i],c);}
  }
  const rim=()=>cast([[.073,3.32],[.094,3.399,iron],[.286,3.502,iron],[.293,3.559,trim],[.277,3.604,iron]]);
  const cap=()=>cast([[.342,4.251],[.369,4.292,iron],[.393,4.33,trim],[.399,4.366,iron],
    [.252,4.431,patina],[.095,4.573,patina],[.091,4.62,bronze],[.054,4.648,iron],
    [.081,4.722,brass],[.0,4.828,trim]],6);
  if(part==='shaft'){
    cast([[.184,.251],[.138,.681,iron],[.17,.699,brass],[.17,.77,iron],[.103,.86,patina],
      [.074,3.147,iron],[.117,3.183,brass],[.117,3.271,iron],[.073,3.32,patina]]);
    if(!low)for(let j=0;j<6;j++)bar((j+.5)*Math.PI/3,.135,.254,.092,.672,.012,.043,bronze);
  }else if(part==='rim')rim();
  else if(part==='cap')cap();
  else if(part==='cage'||part==='sconce'){
    rim();
    for(let j=0;j<6;j++){
      const a=(j+.5)*Math.PI/3;
      bar(a,.246,3.589,.344,4.287,.019,.024,iron);
      if(!low){
        bar(a,.095,3.207,.266,3.515,.015,.017,bronze);
        if(part==='sconce')bar(a,.337,4.356,.096,4.556,.015,.018,brass);
      }
    }
    cast([[.342,4.251],[.369,4.292,iron],[.393,4.33,trim]],6);
    cast([[.261,3.712],[.266,3.738,bronze]],6);
    if(part==='sconce')cap();
  }else{
    // Original leaded amber glass profile. Two cross-box editor slots keep
    // opposing face sets; both are fitted once to the same physical pane.
    const rows=[[.231,3.581,0xf59939],[.25,3.702,0xffbd63],[.283,3.934,0xfff5bd],
      [.32,4.175,0xffd781],[.332,4.274,0xee9732]];
    for(let j=0;j<6;j++){
      const a=(j+.5)*Math.PI/3,b=a+Math.PI/3,mid=(a+b)/2;
      const xWing=Math.abs(Math.sin(mid))>Math.abs(Math.cos(mid));
      if(part==='glassX'&&!xWing||part==='glassZ'&&xWing)continue;
      for(let i=1;i<rows.length;i++){
        const [r,y,c]=rows[i-1],[R,Y,C]=rows[i];
        for(const [v,k] of [[pt(r,y,a),c],[pt(r,y,b),c],[pt(R,Y,b),C],
          [pt(r,y,a),c],[pt(R,Y,b),C],[pt(R,Y,a),C]])vertex(v,k);
      }
    }
  }
  const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();g.setAttribute('color',new THREE.Float32BufferAttribute(paint,3));g.computeBoundingBox();
  fixtureMoulds.set(key,g);return g;
}

// Retain the legacy editor bbox (including rotation and parent matrix) so
// saved hide/move/rotate operations and collider matching use the old pivot.
// No new Kit.add calls, tag changes, or numbering reservations.
function legacyFixturePart(k,part,reference,color,opts,low){
  reference.computeBoundingBox();
  const src=fixtureMould(part,low),g=src.clone();
  const split=part==='glassX'||part==='glassZ';
  const a=(split?fixtureMould('glass',low):src).boundingBox;
  const b=reference.boundingBox.clone();
  if(split){
    const c=b.getCenter(new THREE.Vector3()),w=Math.min(b.max.x-b.min.x,b.max.z-b.min.z)*.5;
    b.min.x=c.x-w;b.max.x=c.x+w;b.min.z=c.z-w;b.max.z=c.z+w;
  }
  const as=a.getSize(new THREE.Vector3()),bs=b.getSize(new THREE.Vector3());
  g.translate(-a.min.x,-a.min.y,-a.min.z);
  g.scale(bs.x/as.x,bs.y/as.y,bs.z/as.z);g.translate(b.min.x,b.min.y,b.min.z);
  // Preserve the original site-specific warm tint, as the producer did for
  // leaded glass; keep cast iron/brass/patina colours authored in the mould.
  if(part.startsWith('glass')){
    const C=g.attributes.color,t=new THREE.Color(color),warm=new THREE.Color(0xffd27a);
    for(let i=0;i<C.count;i++)C.setXYZ(i,Math.min(1,C.getX(i)*t.r/warm.r),
      Math.min(1,C.getY(i)*t.g/warm.g),Math.min(1,C.getZ(i)*t.b/warm.b));
  }
  const mm=k.stack[k.stack.length-1].clone();if(opts.m)mm.multiply(opts.m);
  reference.applyMatrix4(mm);reference.computeBoundingBox();const oldBox=reference.boundingBox.clone();
  reference.dispose();
  const result=k.add(g,color,{...opts,mat:0,keepPaint:true});
  k.pieces[k.pieces.length-1].box=oldBox;
  return result;
}

export class Kit {
  constructor({ outlineK = 0.09 } = {}) { this.b = new Map(); this.out = []; this.stack = [new THREE.Matrix4()]; this.outlineK = outlineK; this.tag = null; this.pn = 0; this.pieces = []; } // [build-mode] tag = the selectable item the next add()s belong to (null: each add is its own piece)
  fixture(part,reference,color,opts,low){return legacyFixturePart(this,part,reference,color,opts,low);}
  // run fn with every add() placed inside parent matrix m
  // Decorative layers must not renumber saved Build Mode selections.
  detail(key, fn) {
    const { tag, pn } = this;
    this.tag = tag || key;
    try { fn(); } finally { this.tag = tag; this.pn = pn; }
  }
  // Keep the original selectable piece order/path, but give one replaceable visual
  // section its own toon/outline batches. Neither collision nor editor IDs move.
  visualSection(name, fn) {
    const before=this.section;
    this.section=name;
    try { fn(); } finally { this.section=before; }
  }
  at(m, fn) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m)); fn(); this.stack.pop(); }
  // geo: any BufferGeometry (consumed). color: hex | (localPos, i) => hex. opts: bucket, m (Matrix4), outline, sway (fn localPos -> 0..1)
  add(geo, color, { bucket = 'toon', m = null, outline = true, sway = null, mat = null, keepPaint = false, sourceIndex = null } = {}) {
    const g = expandPiece(geo, bucket === 'atlas');
    if (g !== geo) geo.dispose();
    const P = g.attributes.position, n = P.count;
    // [look] surface material id for js/island/look.js (0 = flat colour): explicit, else from the palette colour
    const mid = mat !== null ? mat : bucket === 'toon' || bucket === 'sway' ? matFor(typeof color === 'function' ? color(_v.fromBufferAttribute(P, 0), 0) : color) : 0;
    if (bucket !== 'atlas') {
      if (!keepPaint || !g.attributes.color) {
        const col = new Float32Array(n * 3);
        if (typeof color === 'function') {
          for (let i = 0; i < n; i++) {
            _c.set(color(_v.fromBufferAttribute(P, i), i));
            col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
          }
        } else {
          // Solid timber, stone and hardware use one colour. Three's set()
          // performs the sRGB conversion; repeating it per vertex costs the
          // dock/town kit build without changing a single output value.
          const { r, g, b } = _c.set(color);
          for (let i = 0; i < col.length; i += 3) {
            col[i] = r; col[i + 1] = g; col[i + 2] = b;
          }
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      g.deleteAttribute('uv');
    }
    if (bucket === 'sway') {
      const w = new Float32Array(n);
      for (let i = 0; i < n; i++) w[i] = sway ? sway(_v.fromBufferAttribute(P, i)) : 0;
      g.setAttribute('aSway', new THREE.BufferAttribute(w, 1));
    }
    g.deleteAttribute('uv1'); g.deleteAttribute('uv2');
    const mm = this.stack[this.stack.length - 1].clone(); if (m) mm.multiply(m);
    g.applyMatrix4(mm);
    // Surface IDs are small integers. WebGL reads unnormalized bytes as
    // their exact float values in look.js, with no shader or palette change.
    const Layer = Number.isInteger(mid) && mid >= 0 && mid <= 255 ? Uint8Array : Float32Array;
    g.setAttribute('aMat', new THREE.BufferAttribute(new Layer(n).fill(mid), 1));
    if (this.ao && mid !== 1 && g.attributes.color) { const C = g.attributes.color; // [look] baked contact AO in the vertex colours
      // Indexed source triangles reuse vertices. The transformed positions
      // are identical for those occurrences; sample terrain contact once.
      const count = geo.attributes.position.count;
      if (!sourceIndex && count < n) sourceIndex = geo.index?.array;
      let sourceAO = null;
      if (sourceIndex && sourceIndex.length === n) {
        if (!this.aoSamples || this.aoSamples.length < count) this.aoSamples = new Float64Array(count);
        sourceAO = this.aoSamples.fill(NaN, 0, count);
      }
      if(sourceAO)for (let i = 0; i < n; i++) {
        let k=sourceAO[sourceIndex[i]];
        if(Number.isNaN(k))sourceAO[sourceIndex[i]]=k=this.ao(P.getX(i), P.getY(i), P.getZ(i));
        C.setXYZ(i, C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k);
      } else for (let i = 0; i < n; i++) { const k = this.ao(P.getX(i), P.getY(i), P.getZ(i)); C.setXYZ(i, C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k); } }
    const section = this.section;
    const group = section ? bucket + ':' + section : bucket;
    if (!this.b.has(group)) this.b.set(group, []);
    this.b.get(group).push(g);
    const pc = { key: this.tag || 'p' + this.pn, bucket: group, gi: this.b.get(group).length - 1, o: -1 }; this.pn++; g.computeBoundingBox(); pc.box = g.boundingBox.clone(); this.pieces.push(pc); // [build-mode]
    if (outline) {
      const o = outlineFor(new THREE.Mesh(g), 1).geometry; // smooth-normal shell (thickness set by the merged material)
      for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal' && !(bucket === 'sway' && k === 'aSway')) o.deleteAttribute(k);
      if (bucket === 'sway' && !o.attributes.aSway) o.setAttribute('aSway', g.attributes.aSway.clone());
      const k = outline === true ? 1 : outline, N = o.attributes.normal; // per-piece thickness rides in the normal length
      for (let i = 0; i < N.count; i++) { _v.fromBufferAttribute(N, i).normalize().multiplyScalar(k); N.setXYZ(i, _v.x, _v.y, _v.z); }
      this.out.push({ g: o, sway: bucket === 'sway', section }); pc.o = this.out.length - 1;
    }
    return g;
  }
  // merge: { bucket: material }, outline materials { plain, sway }. Returns a Group of merged meshes.
  build(mats, outlineMats) {
    const grp = new THREE.Group(), stats = {};
    const offs = new Map(), meshes = new Map(); // [build-mode] each piece's vertex range in its merged mesh
    for (const [k, list] of this.b) { let o = 0; offs.set(k, list.map(x => { const r = [o, x.attributes.position.count]; o += r[1]; return r; }));
      // Keep custom, non-integer layer values intact. Three requires a
      // single component type throughout each merged bucket.
      if (list.some(x => x.attributes.aMat.array instanceof Float32Array)) {
        for (const x of list) {
          const layer = x.attributes.aMat.array;
          if (layer instanceof Uint8Array) x.setAttribute('aMat', new THREE.Float32BufferAttribute(layer, 1));
        }
      }
      const g = mergeGeometries(list, false); list.forEach(x => x.dispose());
      g.computeBoundingSphere();
      const [bucket, section] = k.split(':');
      const mesh = new THREE.Mesh(g, mats[bucket]); mesh.name = 'island_' + k; mesh.userData.bucket = bucket;
      if (section) { mesh.userData.visualSection=section; mesh.userData.noMerge=true; }
      grp.add(mesh); stats[k] = g.attributes.position.count / 3; meshes.set(k, mesh);
    }
    const oOff = new Map(), oMesh = {}, outlines = new Map();
    this.out.forEach(({ g, sway, section }, i) => {
      const k = (sway ? 'sway' : 'plain') + (section ? ':' + section : '');
      if (!outlines.has(k)) outlines.set(k, { list: [], n: 0, sway, section });
      const entry=outlines.get(k), n=g.attributes.position.count;
      oOff.set(i,[k,entry.n,n]); entry.n+=n; entry.list.push(g);
    });
    for (const [key,{list,sway,section}] of outlines) {
      const g=mergeGeometries(list,false);list.forEach(x=>x.dispose());g.computeBoundingSphere();
      const o=new THREE.Mesh(g,sway ? outlineMats.sway : outlineMats.plain);
      o.name=(sway ? 'island_outline_sway' : 'island_outline')+(section ? ':'+section : '');o.userData.outline=true;
      if(section){o.userData.visualSection=section;o.userData.noMerge=true;}
      grp.add(o);oMesh[key]=o;
    }
    const items = new Map(); for (const pc of this.pieces) { const m = meshes.get(pc.bucket); if (!m) continue; const [a, n] = offs.get(pc.bucket)[pc.gi];
      let it = items.get(pc.key); if (!it) items.set(pc.key, it = { key: pc.key, ranges: [], box: pc.box.clone() }); else it.box.union(pc.box);
      it.ranges.push([m, a, n]); if (pc.o >= 0 && oOff.has(pc.o)) { const [sw, oa, on] = oOff.get(pc.o); if (oMesh[sw]) it.ranges.push([oMesh[sw], oa, on]); } }
    for (const m of meshes.values()) m.userData.kitItems = items; grp.userData.kitItems = items;
    this.b.clear(); this.out = []; this.pieces = []; this.pn = 0; this.aoSamples = null;
    if(this.quayLights?.length){grp.userData.quayLights=this.quayLights;this.quayLights=null;}
    grp.userData.tris = stats;
    // Optional grouped planter details retain the parent kit's visibility.
    if(this.finishBeds){this.finishBeds(grp);this.finishBeds=null;}
    return grp;
  }
}

// inverted-hull outline material (+ optional palm sway) driven by a shared time uniform
export function outlineMaterial(thickness, uTime = null) {
  const m = new THREE.MeshBasicMaterial({ color: 0x161616, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uOutline = { value: thickness };
    if (uTime) s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uOutline;' + (uTime ? SWAY_DECL : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (uTime ? SWAY_BODY : '') + 'transformed += normal * uOutline;');
  };
  m.customProgramCacheKey = () => 'isl_outline' + (uTime ? '_sway' : '');
  return m;
}
// palm fronds: world-space merged geometry, per-vertex sway weight (0 at the trunk, 1 at the leaf tip)
export const SWAY_DECL = '\nuniform float uTime; attribute float aSway;\n';
export const SWAY_BODY = `{ float ph = dot(position.xz, vec2(0.071, 0.053)); float w = aSway * aSway;
  transformed.x += (sin(uTime * 1.35 + ph) * 0.38 + sin(uTime * 3.1 + ph * 2.0) * 0.08) * w;
  transformed.z += cos(uTime * 1.05 + ph * 1.3) * 0.26 * w; transformed.y += sin(uTime * 2.2 + ph) * 0.14 * w; }\n`;

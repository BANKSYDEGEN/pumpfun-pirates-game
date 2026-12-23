// V7 male shop displays share the REAL body + garment fit pipeline with players and preview cards.
// The old merged wooden male forms are removed from plaza_shops*.glb; stands and female forms stay.
// [clothes-aaa] BANKSY t232u "Make maniquins v7 pirates with no skin or hair color": the clothes shop's V7 bodies are BLANK forms. The
// V7 asset itself is untouched (no fork): each sex gets ONE cloned body geometry (shared by every mannequin of that sex) with the real
// V7 head and its sculpted hair / beard flattened into the skull ([v7-forms] blankBodyGeometry), plus ONE shared matte plaster material
// (no texture, no skin tone). The garments keep their colours.
// Everything here is freed when the display LOD leaves the scene ('removed').
import * as THREE from 'three';
export const MALE_SHOP_DISPLAYS = {
  ship_store: [
    { x: -5.5, z: -4.5, y: 0, height: 1.78, yaw: 0, gear: { outfit: 'shirt', hat: 'none' } },   // [ship-aaa] behind the hall's counters (lz -39.6)
    { x: 6, z: -4.5, y: 0, height: 1.78, yaw: 0, gear: { outfit: 'suit', hat: 'none' } },
  ],
  // [clothes-aaa] the walk-in clothes shop (building frame: x across, z = toward the street, front wall z = +6, back wall z = -12);
  // [outfit-store] the building is Clothes + Accessories now (centre lx -44): the CLOTHING area is the left half (x -9.5 .. -0.5),
  // two window forms either side of its arch (x -5), the round dais in the middle of its hall. The Accessories half has plaster busts (GLB).
  shop_clothes: [
    { x: -8.05, z: 4.35, y: .2, yaw: .35, gear: { outfit: 'shirt', hat: 'none' } },
    { x: -1.95, z: 4.35, y: .2, yaw: -.35, female: true, gear: { outfit: 'shirt', hat: 'none' } },   // [v361] V7 female display (BANKSY t1919u)
    { x: -5.62, z: -1.0, y: .2, yaw: .45, gear: { outfit: 'suit', hat: 'none' } },
    { x: -4.38, z: -1.0, y: .2, yaw: -.45, gear: { outfit: 'tshirt', hat: 'none' } },
  ],
  // The former crew building has a static, built-in accessories counter (no hiring / crew mannequin).
};
export const BLANK_FORMS = new Set(['shop_clothes']);
// [v7-statue] BANKSY 7:52 PM "Those aren't v7 pirate mannequins": the forms are the UNMODIFIED V7 pirate (same sculpt, hair, beard,
// braid, face, eyes, proportions; the same High / Low asset the players use) painted ONE matte stone colour, like a statue of the V7
// pirate: no skin tone, no hair colour. The Meshy paint only survives as a narrow light / dark value (luminance) so the painted eyes,
// brows and hair strands still read in that one colour. Only the bare torso / arms / legs sit SHRINK inside their normals so the
// fitted garments never clip; the head, hair, beard and braid keep their exact V7 shape.
export const NECK = { m: 0.86, f: 0.9 };   // bind pose metres: nothing above this moves
export const SHRINK = 0.012;   // metres (bind pose) the bare body sits inside the garments it wears
export const STATUE_TONE = 0xbcae9a;   // pale warm stone: reads against the cream walls, warm under the shop's painted lamps
let _matUsers = 0; const _geo = {}, _mats = {}, _lookClones = new Map(), _linenClones = new Map();   // source garment material -> its lit clone (clothes shop)
export function mannequinMaterial(src = null, key = 'm', v8 = false, cache = true) {   // one matte stone per sex (it borrows that body's own albedo for value only)
  const style = key + (v8 ? '-v8' : '');
  if (!cache || !_mats[style]) { const m = new THREE.MeshLambertMaterial({ color: STATUE_TONE, map: src?.map || null, normalMap: src?.normalMap || null, side: THREE.DoubleSide, name: 'mannequin_stone' });
    m.userData.mannequin = true;
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
      float lum7 = dot(texture2D(map, vMapUv).rgb, vec3(.2126, .7152, .0722));
      diffuseColor.rgb *= clamp(.6 + .9 * sqrt(lum7) - .25, .5, 1.);   // one colour: the paint only as a soft light / dark value
    #endif`);
      if (v8) {
        // V8 display finish for a plaster casting: sculpt detail stays matte
        // and neutral, with no actual skin, hair, iris or tattoo colour.
        s.vertexShader = 'varying vec3 vFormBind8;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFormBind8 = position;');
        s.fragmentShader = 'varying vec3 vFormBind8;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
          vec3 cast8 = vFormBind8 * 240.0;
          float grain8 = sin(cast8.x + cast8.z * .64) * sin(cast8.y - cast8.z * .39);
          float span8 = max(length(fwidth(cast8.xy)), fwidth(cast8.z));
          outgoingLight *= 1.0 + (1.0 - smoothstep(.7, 2.5, span8)) * grain8 * .023;
          #include <opaque_fragment>`);
      }
    };
    m.customProgramCacheKey = () => v8 ? 'mannequin-stone-v8' : 'mannequin_stone';
    if (!cache) return m; _mats[style] = m; }
  return _mats[style];
}
async function maskPixels(url) {
  try { const im = await (await import('../pirateGLB.js')).v7MaskImage(url); if (!im) return null;   // [perf v466] the same image the V7 body shader loaded (was a 2nd fetch)
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 256, 256);
    return { w: 256, h: 256, d: g.getImageData(0, 0, 256, 256).data }; } catch { return null; }
}
// one shared body geometry per sex + LOD (the source geometry is never modified): the V7 geometry as-is, except the bare skin below
// the neck (not hair: the tint mask's hair channel, so his beard and her braid keep their shape) eased SHRINK inward
export function blankBodyGeometry(src, fem, mask) {
  const neck = NECK[fem ? 'f' : 'm'], g = src.clone(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
  const hairAt = (i) => { if (!mask || !U) return 0; const u = U.getX(i), v = U.getY(i); const px = Math.min(mask.w - 1, Math.max(0, Math.floor(u * mask.w))), py = Math.min(mask.h - 1, Math.max(0, Math.floor(v * mask.h))); return mask.d[(py * mask.w + px) * 4 + 1] / 255; };
  if (N) for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y <= 0.22 || y >= neck || hairAt(i) > 0.3) continue;
    const k = SHRINK * Math.min(1, (neck - y) / 0.05, (y - 0.22) / 0.04); P.setXYZ(i, P.getX(i) - N.getX(i) * k, y - N.getY(i) * k, P.getZ(i) - N.getZ(i) * k); }
  P.needsUpdate = true; g.computeBoundingSphere(); g.userData.mannequin = true;
  return g;
}
async function blankBody(p, fem, low, finishDetail = false) {
  let body = null; p.root.traverse(o => { if (o.isSkinnedMesh && o.geometry?.attributes?._tint && (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = o; });
  if (!body) return;
  const k = (fem ? 'f' : 'm') + (low ? 'lo' : 'hi');
  if (!_geo[k]) _geo[k] = (async () => { let cfg = null; try { cfg = JSON.parse(body.userData.v7tint || 'null'); } catch {}
    const mask = await maskPixels(cfg?.mask || ('assets/pirates/v7_' + (fem ? 'female' : 'male') + '_tint' + (low ? '_lo' : '') + '.webp')); return blankBodyGeometry(body.geometry, fem, mask); })();
  const g = await _geo[k]; const mat = mannequinMaterial(body.material, k, finishDetail && p.v8); body.geometry = g; body.material = mat; body.userData.blank = true;
  return mat;
}
export function disposeBlankForms() { for (const k of Object.keys(_geo)) { Promise.resolve(_geo[k]).then(g => g?.dispose?.()); delete _geo[k]; }
  for (const k of Object.keys(_mats)) { _mats[k].dispose(); delete _mats[k]; }   // the borrowed albedo stays: it belongs to the shared V7 asset
  for (const cache of [_lookClones, _linenClones]) { for (const m of cache.values()) m.dispose(); cache.clear(); } }
// the garments on a blank form: one lit clone per source material (shared by every form wearing it; the player's own materials untouched)
function litClone(src, look, linen = false) {
  if (!src || src.userData?.mannequin) return src;
  const cache = linen && src.isMeshBasicMaterial ? _linenClones : _lookClones;
  let c = cache.get(src);
  if (!c) {
    // Only the women's linen window display: lean geometry is retained,
    // but cloth responds to light instead of flattening to an unlit white box.
    c = cache === _linenClones ? new THREE.MeshLambertMaterial({
      name: 'display_linen', map: src.map, vertexColors: src.vertexColors,
      color: src.color.clone().multiplyScalar(.76), side: src.side,
      alphaTest: src.alphaTest, transparent: src.transparent, opacity: src.opacity,
      depthWrite: src.depthWrite, toneMapped: src.toneMapped, fog: src.fog,
    }) : src.clone();
    c.onBeforeCompile = src.onBeforeCompile; if (src.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) c.customProgramCacheKey = src.customProgramCacheKey;
    c.userData = { ...src.userData }; delete c.userData.clothesLook; look(c); cache.set(src, c); }
  return c;
}
// These display poses are frozen at .35 s: compute exact posed bounds once, not every frame.
export function cullStaticShopFigure(root) {
 root.updateWorldMatrix(true,false);root.updateMatrixWorld(true); // refresh SkinnedMesh attached bind inverses too
 root.traverse(o=>{if(!o.isMesh)return;if(o.isSkinnedMesh)o.computeBoundingSphere();else if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
  const b=o.isSkinnedMesh?o.boundingSphere:o.geometry.boundingSphere;o.frustumCulled=!!b&&Number.isFinite(b.radius)&&b.radius>0;if(o.isSkinnedMesh&&o.frustumCulled)b.radius+=.001;});
}
// Figures in stores use the same 1.78m floor-to-crown scale as neighboring
// keepers. Measure the parsed body in the display pose, not an authored GLB
// unit multiplier (which previously made these two merchants enormous).
export function fitStoreMerchant(root, y, height) {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root, true);
  const span = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(span) || span <= 0.01) return false;
  const scale = height / span;
  root.scale.setScalar(scale);
  root.position.y = y - bounds.min.y * scale;
  return true;
}
export function addMaleShopDisplays(parent, id, low = false, look = null) {
  const list = MALE_SHOP_DISPLAYS[id]; if (!list) return;
  const lod = new THREE.LOD(); lod.name = 'v7_shop_displays_' + id;
  // [perf v466] hidden past 38 m (phones) / 60 m (desktop, was 120), and only BUILT the first time the camera comes that close (their V7 bodies +
  // garment GLBs were ~2.6 MB and ~240k triangles on every harbor enter). Display meshes stay on the same Low assets; desktop uses the V8 finish.
  const group = new THREE.Group(); lod.addLevel(group, 0); lod.addLevel(new THREE.Group(), low ? 38 : 60); parent.add(lod);
  const blank = BLANK_FORMS.has(id); if (blank) _matUsers++;
  const paced = low && id === 'shop_clothes';
  const afterPaint = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  let ready = null, gone = false; const start = () => (ready ||= build());
  const upd = lod.update.bind(lod); lod.update = (cam) => { upd(cam); if (!ready && lod.getCurrentLevel() === 0) start(); };
  Object.defineProperty(parent.userData, 'mannequinsReady', { get: start, configurable: true, enumerable: false });   // reading it (tools/v7/game_scenes.js) starts the build
  const build = () => { const r = Promise.all([import('../pirateGLB.js'), import('../pirateGear.js')]).then(async ([{ PirateGLB }, { applyGear }]) => {
    const make = async (d, i) => {
    const p = await PirateGLB.create({ lod: 'lo', v8Display: !low, female: !!d.female });
    if (paced && gone) { p.dispose?.(); return null; }
    try {
    await applyGear(p, { ...d.gear, body: d.female ? 1 : 0, pants: 'classic_pants', boots: 'boots_classic' });
    if (paced && gone) { p.dispose?.(); return null; }
    if (blank) { const sm = await blankBody(p, !!d.female, true, !low);
      if (paced && gone) { p.dispose?.(); return null; }
      if (sm && look && !sm.userData.clothesLook) look(sm);
      if (look) {
        const linen = !low && p.v8 && d.female && d.gear.outfit === 'shirt' ? p.items.outfit?.obj : null;
        p.root.traverse(o => {
          if (!o.isMesh || !o.material || o.userData.blank) return;
          const finish = m => litClone(m, look, o === linen);
          o.material = Array.isArray(o.material) ? o.material.map(finish) : finish(o.material);
        });
      } }
    p.mixer.setTime(.35);
    const fit = d.height && fitStoreMerchant(p.root, d.y, d.height);
    p.root.name = 'v7_mannequin_' + id + '_' + i;
    p.root.position.set(d.x, fit ? p.root.position.y : (d.y ?? .718), d.z); p.root.rotation.y = d.yaw;
    if (!fit) p.root.scale.setScalar(d.height ? 1.3 : (d.scale ?? 1.3));   // [clothes-aaa] y .2 = the clothes shop's display plinths
    p.root.traverse(o => { if (o.isMesh) { o.castShadow = !low; o.frustumCulled = false; } });
    group.add(p.root); cullStaticShopFigure(p.root); return p;
    } catch (e) { if (paced) p.dispose?.(); throw e; }
    };
    if (!paced) return Promise.all(list.map(make));
    // Keep the fitted figures but avoid cloning and dressing all four in the same entry burst.
    const built = [];
    for (let i = 0; i < list.length; i++) {
      await afterPaint();
      if (gone) break;
      try { const p = await make(list[i], i); if (p) built.push(p); }
      catch (e) { console.warn('[V7 mannequins] mobile display failed', e); }
    }
    return built;
  });
  r.catch(e => console.warn('[V7 mannequins] load failed', e)); return r; };
  lod.addEventListener('removed', () => { gone = true; if (!ready) { if (blank && --_matUsers <= 0) { _matUsers = 0; disposeBlankForms(); } return; } ready.then(ps => { for (const p of ps) { try { p.dispose?.(); } catch {} } }).catch(() => {});
    if (blank && --_matUsers <= 0) { _matUsers = 0; disposeBlankForms(); } });
}

// Physical display sockets relative to the Clothes & Accessories building.
// LOD0 has four wall casts and the hat stand; LOD1 already omits two wall
// casts; distant LOD2 has no interior. Real masks, hats, racks and plinths
// remain in the original shop GLB (we only drop its plaster triangles).
const SHELF_ROWS = [
  { x: .944, y: 1.915, z: 3.60, female: false, yaw: Math.PI/2, height:.438 },
  { x: .932, y: 1.915, z: 2.55, female: true, yaw: Math.PI/2, height:.438 },
  { x: .944, y: 1.915, z: 1.50, female: false, yaw: Math.PI/2, height:.438 },
  { x: .932, y: 1.915, z: .45, female: true, yaw: Math.PI/2, height:.438 },
];
const HAT_STAND = { x:8.65,y:1.345,z:-9.965,female:false,yaw:-.22,height:.755,rear:true };
export const accessoryHeadSlots = (lod) => lod === 0 ? [...SHELF_ROWS, HAT_STAND] :
  lod === 1 ? [...SHELF_ROWS.slice(0,2),HAT_STAND] : [];
export function accessoryPlasterIndex(geo, matrix, slots) {
  const p=geo.attributes.position, c=geo.attributes.color, src=geo.index;
  if (!p || !c || !src || !slots.length) return null;
  const loc=new Int8Array(p.count).fill(-1), links=new Int32Array(p.count).fill(-1);
  const v=new THREE.Vector3(), weld=new Map();
  const find=(a)=>{while(links[a]!==a){links[a]=links[links[a]];a=links[a];}return a;};
  const join=(a,b)=>{const u=find(a),v=find(b);if(u!==v)links[v]=u;};
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(matrix);
    const id=slots.findIndex(d=>d.rear ? v.x>8.38&&v.x<8.92&&v.y>1.36&&v.y<2.03&&v.z>-10.17&&v.z<-9.73
      : v.x>.72&&v.x<1.07&&v.y>1.92&&v.y<2.36&&Math.abs(v.z-d.z)<.185);
    if(id<0)continue;
    loc[i]=id;links[i]=i;
    const key=[Math.round(v.x*1e4),Math.round(v.y*1e4),Math.round(v.z*1e4)].join(',');
    const other=weld.get(key);if(other==null)weld.set(key,i);else join(other,i);
  }
  // The old flat-shaded casts have duplicated vertices and multiple darker
  // face colors. Match whole, isolated connected components, anchored by the
  // source plaster pigment. Components extending outside the known boxes stay.
  for(let i=0;i<src.count;i+=3){
    const a=src.getX(i),b=src.getX(i+1),d=src.getX(i+2);
    if(loc[a]>=0&&loc[a]===loc[b]&&loc[a]===loc[d]){join(a,b);join(a,d);}
  }
  const plaster=new Set(), clipped=new Set();
  for(let i=0;i<p.count;i++){
    if(loc[i]<0)continue;
    if(Math.abs(c.getX(i)-.659)<.012&&Math.abs(c.getY(i)-.612)<.012&&Math.abs(c.getZ(i)-.533)<.012)plaster.add(find(i));
  }
  const index=[], removed=new Uint16Array(slots.length);
  for(let i=0;i<src.count;i+=3){
    const a=src.getX(i),b=src.getX(i+1),d=src.getX(i+2);
    if(loc[a]!==loc[b]||loc[a]!==loc[d])for(const k of [a,b,d])if(loc[k]>=0)clipped.add(find(k));
  }
  for(let i=0;i<src.count;i+=3){
    const a=src.getX(i),b=src.getX(i+1),d=src.getX(i+2),tag=loc[a];
    if(tag>=0&&tag===loc[b]&&tag===loc[d]&&plaster.has(find(a))&&!clipped.has(find(a)))removed[tag]++;
    else index.push(a,b,d);
  }
  // Guard against changed Blender files accidentally hiding the wrong prop.
  if(removed.some((n,i)=>n<5||n>(slots[i].rear?240:100)))return null;
  return { index, removed };
}

// A single static neutral-pose head per sex shared by all sockets in a LOD.
// Cut the existing sculpt at the neck (both bind-pose cut planes are above
// the lifted shoulders/hands); copy only position, normal and UV. Weld
// identical full vertex records only, preserving all original UV chart seams.
export function castShopHead(src, female) {
  const {position:p, normal:n, uv}=src.attributes;
  if(!p||!n||!uv)return null;
  const cut=female ? .878 : .818, pts=[],nr=[],tex=[],ix=[], cache=new Map(), rim=[];
  const data=(i)=>[p.getX(i),p.getY(i),p.getZ(i), n.getX(i),n.getY(i),n.getZ(i), uv.getX(i),uv.getY(i)];
  function emit(v){
    const [x,y,z,nx,ny,nz,u,w]=v;
    const key=[x,y,z,nx,ny,nz,u,w].map(x=>Math.round(x*1e6)).join(',');
    let i=cache.get(key);if(i!=null)return i;
    i=pts.length/3;cache.set(key,i);pts.push(x,y-cut,z);const len=Math.hypot(nx,ny,nz)||1;nr.push(nx/len,ny/len,nz/len);tex.push(u,w);return i;
  }
  const triangle=(a,b,c)=>{if(a!==b&&a!==c&&b!==c)ix.push(a,b,c);};
  const get=src.index?(i)=>src.index.getX(i):(i)=>i;
  for(let i=0,N=src.index?.count??p.count;i<N;i+=3){
    const a=get(i),b=get(i+1),c=get(i+2);
    if(Math.max(p.getY(a),p.getY(b),p.getY(c))<cut)continue;
    const src=[data(a),data(b),data(c)], out=[];
    for(let k=0;k<3;k++){
      const a=src[k], b=src[(k+1)%3], inA=a[1]>=cut, inB=b[1]>=cut;
      if(inA)out.push(a);
      if(inA!==inB){const t=(cut-a[1])/(b[1]-a[1]), v=a.map((x,j)=>x+(b[j]-x)*t);v[1]=cut;rim.push(v);out.push(v);}
    }
    if(out.length>=3){const a=emit(out[0]);for(let k=1;k+1<out.length;k++)triangle(a,emit(out[k]),emit(out[k+1]));}
  }
  if(!ix.length)return null;
  // A hidden underside cap keeps the cut from becoming a see-through cavity.
  if(rim.length>=3){
    const loX=Math.min(...rim.map(v=>v[0])),hiX=Math.max(...rim.map(v=>v[0]));
    const loZ=Math.min(...rim.map(v=>v[2])),hiZ=Math.max(...rim.map(v=>v[2]));
    const center=pts.length/3, x=(loX+hiX)/2,z=(loZ+hiZ)/2, N=20;
    pts.push(x,0,z);nr.push(0,-1,0);tex.push(rim[0][6],rim[0][7]);
    for(let i=0;i<N;i++){const a=2*Math.PI*i/N;pts.push(x+Math.cos(a)*(hiX-loX)*.495,-.0002,z+Math.sin(a)*(hiZ-loZ)*.495);nr.push(0,-1,0);tex.push(rim[0][6],rim[0][7]);}
    for(let i=0;i<N;i++)ix.push(center,center+i+1,center+(i+1)%N+1);
  }
  const g=new THREE.BufferGeometry().setIndex(ix);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nr,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  g.computeBoundingBox();g.computeBoundingSphere();return g;
}

export function addAccessoryShopHeads(lod, low, look = null, emptySockets = false) {
  if (!lod || !lod.levels?.length) return;
  let pending=null, gone=false;
  const casts=[], replacements=[], upd=lod.update.bind(lod);
  const start=()=>pending||=(async()=>{
    const {loadPirateGLB,PIRATE_GLB,pirateLookRevision,compactV9BodyProfile}=await import('../pirateGLB.js');
    // Phone: use the existing decimated sculpt from the precached crew
    // assets, not runtime vertex clustering, which tears some atlas seams.
    // Only read it here: no vessel rig, body selection or wardrobe is changed.
    const glbs=await Promise.all(['male','female'].map(s=>loadPirateGLB(low
      ? `assets/pirates/pirate_${s}_v7_crew.glb` : PIRATE_GLB[s].lo)));
    if(gone)return;
    const revision=pirateLookRevision({lod:'lo',phone:low,v8Display:!low,compactV9:true,query:typeof location==='undefined'?'':location.search});
    const v8=!low&&revision>=8;
    for(const [k,gl] of glbs.entries()){
      let body=null;gl.scene.traverse(o=>{if(o.isSkinnedMesh&&o.geometry.attributes._tint)body=o;});
      if(!body)throw new Error('No pirate sculpt');
      const profile=revision===9?compactV9BodyProfile(body,k===1):null;
      if(revision===9&&!profile)throw new Error('Unverified compact V9 head');
      const geo=castShopHead(profile?.view||body.geometry,k===1);
      if(!geo)throw new Error('No head cast');
      const material=mannequinMaterial(body.material,k?'f':'m',v8,false);if(look)look(material);
      casts.push({geo,material});
    }
    for(const {object:level} of lod.levels){
      const number=+(/_LOD(\d)$/.exec(level.name)||[])[1], slots=accessoryHeadSlots(number);
      if(!slots.length)continue;
      // The new atelier has empty sockets. Only the old GLB needs its plaster removed.
      if (!emptySockets) {
        const solid=level.children.find(o=>o.isMesh&&o.name.endsWith('_solid'));
        if(!solid)continue;solid.updateMatrix();
        const cut=accessoryPlasterIndex(solid.geometry,solid.matrix,slots);
        if(!cut)continue;
        // Share the original packed vertices instead of cloning the room's buffers.
        const old=solid.geometry, geo=new THREE.BufferGeometry();
        for(const [name,attribute] of Object.entries(old.attributes))geo.setAttribute(name,attribute);
        geo.setIndex(cut.index);geo.boundingBox=old.boundingBox;geo.boundingSphere=old.boundingSphere;
        solid.geometry=geo;replacements.push({solid,old,geo});
      }
      for(const [k,{geo,material}] of casts.entries()){
        const row=slots.filter(d=>+d.female===k);if(!row.length)continue;
        const mesh=new THREE.InstancedMesh(geo,material,row.length), mark=new THREE.Object3D();
        mesh.name='accessory_pirate_head_'+(k?'female':'male');mesh.userData.lookRevision=revision;
        mesh.castShadow=!low;mesh.receiveShadow=!low;
        row.forEach((d,i)=>{mark.position.set(d.x,d.y,d.z);mark.rotation.y=d.yaw;
          mark.scale.setScalar(d.height/geo.boundingBox.max.y);mark.updateMatrix();mesh.setMatrixAt(i,mark.matrix);});
        mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();level.add(mesh);
      }
    }
  })().catch(e=>console.warn('[accessory heads]',e));
  lod.update=(camera)=>{
    upd(camera);
    if(!pending&&lod.getCurrentLevel()===0&&camera.getWorldPosition(_headCamera).distanceTo(lod.getWorldPosition(_headShop))<(low?20:25))start();
  };
  Object.defineProperty(lod.userData,'accessoryHeadsReady',{get:start,configurable:true});
  lod.addEventListener('removed',()=>{
    gone=true;
    for(const {solid,old,geo} of replacements){solid.geometry=old;geo.dispose();}
    for(const {object:level} of lod.levels)for(const mesh of [...level.children])if(mesh.name.startsWith('accessory_pirate_head_')){mesh.removeFromParent();mesh.dispose();}
    for(const {geo,material} of casts){geo.dispose();material.dispose();}
  });
}
const _headCamera=new THREE.Vector3(), _headShop=new THREE.Vector3();

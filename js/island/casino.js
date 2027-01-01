import { finishMaterial } from './doubloonFinish.js';
import { mountRooms } from './clubPlay.js';
import { CLUB_ON } from './casinoData.js';
import { RISE, LIFT, BANK, CLUB_SLOTS, CLUB_ACTORS, CLUB_Y, registerClub } from './casinoClub.js';
import { doorCuts } from './casinoDoor.js';
import { buildDoubloon,raiseShell,raisedY,streetLamps } from './casinoArt.js';
import { dressHillDoor, HILL_DOOR_ART } from './hillDoorDress.js';
// [Timothy] THE GOLDEN DOUBLOON CASINO (#47, BANKSY via Emerly): the walk-in pirate casino on Main Street (east row, between the SQUAD HALL #33
// and the UPGRADE SHOP #5). Model: tools/casino_blender/build_casino.py -> assets/island/casino_hall.glb (desktop: LOD0 + LOD1) and
// casino_hall_low.glb (phones: LOD1), meshopt, vertex colour toon (solid + glow, the hill street's look + material library).
// Data (footprint, the four stations, the terrain rule): js/island/casinoData.js. Gameplay UI: js/casino/ui.js (opened by the dock / island page).
// foot.js wiring (all guarded, all no-ops with &casino=0): coastH -> casinoGround (the hall's ground is the street level), buildStreet ->
// [AAA] BANKSY t214u-t216u ("3A studio touch": tables, signs, spacing, lighting, a raised ceiling): the tables are a separate sculpted kit
// (assets/island/casino_tables.glb: LOD0 + LOD1, casino_tables_low.glb: LOD1) instanced at the hall's 'kit' placements, the printed felts
// are canvas decals (js/island/casinoFelt.js), and the light baked into the vertex colours is topped with additive floor pools, flame halos
// and (desktop) soft lamp cones, plus a small fixed realtime rig. ?castables=0 = no kit, ?casfx=0 = no pools / halos / cones.
// casinoSite (the hall's colliders: hollow walls with the arch open + the tables / bar / props; the interior walk deck; the Squad Hall's north
// strip deck; the four E points; the map lot), grass -> casinoClear. plazaShops.js loads it with the hill street and adds buildCasino() to the scene.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildFelts, loadFeltFont } from './casinoFelt.js';
import { casinoFootInside, casinoFootRenderable, casinoStaffApproach, lazyCasinoTables, CASINO_LAZY_ON } from './casinoLazy.js';   // [v659] the working 3D tables are built only when the player enters the casino
import { stripDecorChips, stripDecorRegions, DECOR_REGIONS } from './decorChips.js';
const TABLE3D_ON = !(typeof location !== 'undefined' && /[?&]table3d=0(?![^&])/.test(location.search));   // [v659] same flag as table3d.js, without loading that module at world load   // [Emerly casino3d] blackjack / dice / slots play on the real tables
import { softRamp } from './look.js';
import { libMaterial } from './libTex.js';
import { casinoSurface, casinoLookSetup } from './casinoLook.js';   // [pass2] damask / carpet / boards + painted lamp light
import { t2w, t2wYaw } from './coast.js';
import { casinoLocalToTown,casinoTownToLocal } from './casinoParcel.js';
import {villageRoadY} from './village.js';
import { CASINO_ON, CASINO_HALL, CASINO_TABLES, CASINO_WING, CASINO_WING_TABLES, CASINO_Y, SQUAD_NORTH_DECK, streetGrade, casinoGround, casinoClear, casinoOverlap, casinoInteract } from './casinoData.js';
export { CASINO_ON, CASINO_HALL, CASINO_TABLES, CASINO_Y, casinoGround, casinoClear, casinoOverlap, casinoInteract };

export let CASINO_KIT = null;        // { low, lods: [Group], colliders: [['b', x, z, w, d] | ['c', x, z, r]] (three.js building frame), tables, mats }
let _p = null, PLACED = false;
const LOD_D = 55;                    // desktop: LOD0 -> LOD1 (m)

export const clubPlaced = () => !!CASINO_KIT?.club;

function openClub(K) {
  if (!CLUB_ON || !K.wing || !K.lods.length) return;
  const edits = [];
  for(const level of K.lods) for(const mesh of level.children) {
    const geo=mesh.geometry, cuts=doorCuts[geo.attributes.position.count+'_'+geo.index.count];
    if(!cuts)return; // handle an older GLB in the browser cache as a closed wall
    edits.push([geo,cuts,mesh]);
  }
  const wall=K.colliders.find(q=>q[1]===-7.725 && q[4]===26.35);
  const front=K.colliders.find(q=>q[1]===-8.075 && q[4]===14.6);
  if(!wall||!front||!edits.length)return;
  for(const [geo,cuts,mesh] of edits){
    mesh.updateMatrix();raiseShell(geo,mesh.matrix);
    for(let i=0;i<cuts.length;i+=2)geo.index.array.fill(0,cuts[i],cuts[i+1]);
    geo.index.needsUpdate=true;
  }
  // The upper guard rails already supply the collision between both openings.
  K.colliders=K.colliders.filter(q=>q!==front&&q!==wall);
  K.colliders.push(['b',-7.725,-27.745,.65,11.61],['b',-8.075,7.02,.65,.56]);
  K.footprint.ceil=8.2+LIFT;K.wing.ceil=7+LIFT;
  // Remove light sprites belonging to sconces on the demolished partition.
  const keep=([x,y,z])=>x> -6.81||x< -8.95||z< -21.96||z>6.385||y>7.79;
  // Discard the old bank of slot-machine bulbs above the replaced
  // cabinets. The new reels carry their own on-model lighting.
  K.halos=K.halos.filter(p=>keep(p)&&Math.abs(p[1]-2.28)>.02&&Math.abs(p[2]+6.33)>.026);
  K.lamps=K.lamps.filter(keep);
  for(const light of [...K.lamps,...K.halos])light[1]=raisedY(light[1],light[2],light[0]);
  for(const [x,y,z] of streetLamps)K.halos.push([x,y,z+.746,.74]);
  K.placements.push(['slots',...BANK,0,RISE]);
  K.dealers.push(...CLUB_ACTORS);
  if(K.low) K.mats.solid.defines={...K.mats.solid.defines,PFP_SMALL_HALL:1};
  K.club=true;
}

export function loadCasinoReady(low) {
  if (!CASINO_ON) return Promise.resolve(null);
  if (_p) return _p;
  // Keep a small constant bias. Slope bias pulled nearly edge-on gilding
  // through the gallery posts and the stair wall during camera moves.
  const solid = casinoSurface(bakeLit(libMaterial(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp(), polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 }), low), 0.22)); solid.name = 'casino_solid';
  const tsolid = casinoSurface(bakeLit(libMaterial(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp() }), low), 0.5)); tsolid.name = 'casino_tables_solid';   // the table kit: brighter self-lit bake (the lamp pools)
  if(!low) { finishMaterial(solid,false); finishMaterial(tsolid,false); }
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); glow.name = 'casino_glow';
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), q = typeof location !== 'undefined' ? location.search : '';
  const dressDuringBoot = !CASINO_LAZY_ON;
  const tableKitOn = !/[?&]castables=0(&|$)/.test(q);
  const tableURL = `assets/island/casino_tables${low ? '_low' : ''}.glb`;
  let encodedDecor = null;
  // Share the staged transfer when a walker crosses from the far approach to the porch.
  const warmDecor = () => {
    if (!tableKitOn) return Promise.resolve(null);
    return (encodedDecor ||= new THREE.FileLoader().setResponseType('arraybuffer').loadAsync(tableURL).catch(() => null));
  };
  const decodeDecor = () => {
    const pending = warmDecor();
    return pending.then(bytes => {
      if (encodedDecor === pending) encodedDecor = null;
      return bytes ? loader.parseAsync(bytes, THREE.LoaderUtils.extractUrlBase(tableURL)) : loader.loadAsync(tableURL);
    });
  };
  const loadKit = () => !tableKitOn ? Promise.resolve(null) : (
    dressDuringBoot ? loader.loadAsync(tableURL) : decodeDecor()
  ).catch(e => { console.warn('[casino] the table kit failed to load', e); return null; });
  const hallP = loader.loadAsync(`assets/island/casino_hall${low ? '_low' : ''}.glb`);
  const decorP = async () => {
    // Start the font in parallel. The optional face can take four seconds
    // on a cold cache. Allow a short grace period then use the felt fallback.
    const font=loadFeltFont(), gl=await loadKit();
    if(!gl)return null;
    await Promise.race([font,new Promise(done=>setTimeout(done,120))]);
    return tableKit(gl,low,tsolid,glow);
  };
  _p = Promise.all([hallP, dressDuringBoot ? decorP() : null]).then(([gl, kit]) => {
    gl.scene.updateMatrixWorld(true); let root = null; gl.scene.traverse(o => { if (o.name === 'casino_hall' && !o.isMesh) root = o; });
    if (!root) throw new Error('no casino_hall node');
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), rel = new THREE.Matrix4(), lods = [], ex = root.userData || {};
    for (const c of root.children) { const lv = +(/_LOD(\d)\b/.exec(c.name) || [])[1]; if (isNaN(lv)) continue;
      const g = new THREE.Group(); g.name = c.name;
      c.traverse(mm => { if (!mm.isMesh) return; const mat = /glow/.test(mm.material?.name || '') ? glow : solid, mesh = new THREE.Mesh(mm.geometry, mat);
        rel.multiplyMatrices(inv, mm.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.name = c.name + '_' + mat.name.replace('casino_', '');
        // The entrance's stone masonry is the exterior material reference.
        // Recolour only the original outward plaster triangles, before existing arch cuts/raise.
        if(mat===solid){
          const geo=mesh.geometry,{position,normal,uv,color}=geo.attributes,n=position.count,ix=geo.index?.count;
          if((n===169931&&ix===308463||n===40285&&ix===71541)&&color?.itemSize===3&&color.normalized&&uv&&normal){
            const p=new THREE.Vector3(),nn=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(rel),selected=[];
            for(let i=0;i<n;i++){
              if(Math.floor(uv.getX(i)*16)!==4)continue;
              p.fromBufferAttribute(position,i).applyMatrix4(rel);
              if(p.y<5.99||p.y>9.61||Math.abs(p.z-7.25)>=.01)continue;
              nn.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
              if(nn.z>.9)selected.push(i);
            }
            if(selected.length===48){
              for(const i of selected){
                const wear=Math.floor(uv.getX(i)*32)%2;
                uv.setX(i,(2+wear+.5)/32); // shared library ashlar, same as entrance
                color.setXYZ(i,color.getX(i)*.70,color.getY(i)*.73,color.getZ(i)*.81);
              }
              color.needsUpdate=true;uv.needsUpdate=true;
            }
          }
        }

        mesh.castShadow = !low && mat === solid; mesh.receiveShadow = !low && mat === solid; g.add(mesh); });
      lods[low ? lv - 1 : lv] = g; }
    const J = (s, d) => { try { return JSON.parse(s || d); } catch { return JSON.parse(d); } };
    CASINO_KIT = { low, lods: lods.filter(Boolean), colliders: J(ex.colliders, '[]'), tables: J(ex.tables, '{}'), footprint: J(ex.footprint, '{}'), wing: J(ex.wing, 'null'), dealers: J(ex.dealers, '[]'), mats: { solid, glow },
      placements: J(ex.kit, '[]'), pools: J(ex.pools, '[]'), halos: J(ex.halos, '[]'), lamps: J(ex.lamps, '[]'), kit, ...(dressDuringBoot ? {} : { loadDecor: decorP, warmDecor, tableKitOn }) };
    openClub(CASINO_KIT);
    return CASINO_KIT;
  }).catch(e => { console.warn('[casino] the casino model failed to load (no casino this session)', e); CASINO_KIT = null; return null; });
  return _p;
}

// [AAA] the baked interior light (vertex colours) also glows a little on its own, so the lamp pools + chandelier light read even where the
// sun / realtime rig can't reach (phones have no realtime casino lights at all): emissive += albedo * k
function bakeLit(mat, k) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, r) => { if (base) base(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(3)};`); };
  mat.customProgramCacheKey = () => key() + '_bk' + k.toFixed(3);
  return mat;
}
// the table kit GLB -> { kinds: { blackjack: [[geometry, material, local matrix] per LOD level] }, felts }
function tableKit(gl, low, solid, glow) {
  let root = null; gl.scene.traverse(o => { if (o.name === 'casino_tables' && !o.isMesh) root = o; }); if (!root) return null;
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), kinds = {};
  for (const c of root.children) { const m = /^(\w+?)_LOD(\d)$/.exec(c.name); if (!m) continue; const lv = low ? +m[2] - 1 : +m[2];
    const parts = []; c.traverse(mm => { if (!mm.isMesh) return;   // the node matrix stays separate (it carries the meshopt dequantisation)
      const loc = new THREE.Matrix4().multiplyMatrices(inv, mm.matrixWorld); if (m[1] === 'roulette') stripDecorChips(mm.geometry, loc); else if (TABLE3D_ON && DECOR_REGIONS[m[1]]) stripDecorRegions(mm.geometry, loc, DECOR_REGIONS[m[1]]);   // [v655] no decorative chips on the roulette tables: only real bets show
      parts.push([mm.geometry, /glow/.test(mm.material?.name || '') ? glow : solid, loc]); });
    (kinds[m[1]] ||= [])[lv] = parts; }
  let felts = null; try { felts = JSON.parse(root.userData?.felts || 'null'); } catch { felts = null; }
  return { kinds, felts };
}
// one InstancedMesh per (kind, material) at every placement of that kind (three.js building frame [kind, x, z, yaw])
function kitLevel(K, lv) {
  const g = new THREE.Group(); g.name = 'casino_tables_LOD' + lv; const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const [kind, levels] of Object.entries(K.kit.kinds)) {
    if (kind === 'slots' && TABLE3D_ON) continue; // the real cabinets are built with the lazy 3D table jobs
    const list = K.placements.filter(p => p[0] === kind), parts = levels[lv]; if (!list.length || !parts) continue;
    for (const [geo, mat, loc] of parts) { const im = new THREE.InstancedMesh(geo, mat, list.length); im.name = `casino_${kind}_LOD${lv}_${mat === K.mats.glow ? 'glow' : 'solid'}`;
      list.forEach(([, x, z, yaw, lift=0], i) => { q.setFromAxisAngle(up, yaw); mm.compose(new THREE.Vector3(x, lift, z), q, one).multiply(loc); im.setMatrixAt(i, mm); });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = !K.low && mat !== K.mats.glow && lv === 0; im.receiveShadow = !K.low && mat !== K.mats.glow; g.add(im); }
  }
  return g;
}
// soft additive light: radial floor pools (one InstancedMesh), flame halos (one Points), desktop lamp cones over the tables (one InstancedMesh)
let _glowTex = null;
function glowTex() {
  if (_glowTex !== null) return _glowTex;
  const c = typeof document !== 'undefined' && document.createElement ? document.createElement('canvas') : null, g = c && c.getContext ? c.getContext('2d') : null;
  if (!g) return (_glowTex = false);
  c.width = c.height = 128; const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.08,'rgba(255,255,255,0.88)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(0.6, 'rgba(255,255,255,0.14)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); _glowTex = new THREE.CanvasTexture(c); _glowTex.colorSpace = THREE.SRGBColorSpace; return _glowTex;
}
function casinoFx(K) {
  const tex = glowTex(); if (!tex) return null;
  const grp = new THREE.Group(), add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }; grp.name = 'casino_fx';
  const m = new THREE.Matrix4(), col = new THREE.Color();
  if (K.pools.length) {
    const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tex, ...add, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), K.pools.length); im.name = 'casino_pools';
    K.pools.forEach(([x, z, r, I], i) => { m.makeScale(r, 1, r*1.17).setPosition(x, 0.03, z);
      im.setMatrixAt(i,m);
      const light = x<0 ? col.setRGB(.92,.42,.15) : col.setRGB(.85,.24,.19);
      im.setColorAt(i,light.multiplyScalar(I*(K.low?.36:.29))); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.renderOrder = 2; grp.add(im);
  }
  if (K.halos.length) {
    const pos = new Float32Array(K.halos.length * 3), siz = new Float32Array(K.halos.length);
    K.halos.forEach(([x, y, z, s], i) => { pos.set([x, y, z], i * 3); siz[i] = s; });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('size', new THREE.BufferAttribute(siz, 1));
    const mat = new THREE.ShaderMaterial({ ...add, uniforms: { map: { value: tex }, scale: { value: 600 }, tint: { value: new THREE.Color(1.0, 0.72, 0.4) } },
      vertexShader: 'attribute float size; uniform float scale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(size * scale / max(-mv.z, 0.1), 1.0, 256.0); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 tint; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(tint * a * 0.85, 1.0); }' });
    const pts = new THREE.Points(geo, mat); pts.name = 'casino_halos'; pts.frustumCulled = false; pts.renderOrder = 3;
    pts.onBeforeRender = (r) => { mat.uniforms.scale.value = r.getDrawingBufferSize(_v2).y * 0.9; };
    grp.add(pts);
  }
  const tables = K.placements.filter(p => p[0] !== 'slots');
  if (!K.low && tables.length) {   // the lamp cones: a faint warm shaft from each table lamp's hood down onto the felt
    const geo = new THREE.CylinderGeometry(0.4, 1.45, 1.95, 28, 6, true); geo.translate(0, 0.975 + 0.9, 0);   // hood (2.85) -> just above the felt
    const mat = new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color(1.0, 0.68, 0.36) }, k: { value: 0.11 } },
      vertexShader: 'varying float vF, vH; void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);'
        + ' vec3 v = normalize(cameraPosition - wp.xyz); vF = abs(dot(n, v)); vH = (position.y - 0.9) / 1.95; gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: 'uniform vec3 tint; uniform float k; varying float vF, vH; void main(){ float a = pow(vF, 2.2) * smoothstep(0.0, 0.35, vH) * (0.35 + 0.65 * vH) * k; gl_FragColor = vec4(tint * a, 1.0); }' });
    mat.name = 'casino_cones';
    const im = new THREE.InstancedMesh(geo, mat, tables.length); im.name = 'casino_cones'; const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const OFF = { blackjack: [0, 0.62], roulette: [-0.35, 0], dice: [0, 0] };
    tables.forEach(([kind, x, z, yaw], i) => { const [ox, oz] = OFF[kind] || [0, 0], c = Math.cos(yaw), s = Math.sin(yaw); q.setFromAxisAngle(up, yaw);
      m.compose(new THREE.Vector3(x + ox * c + oz * s, 0, z - ox * s + oz * c), q, one); im.setMatrixAt(i, m); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.renderOrder = 3; grp.add(im);
  }
  return grp;
}
const _v2 = new THREE.Vector2();

// world placement of the hall (foot frame): origin = the footprint centre at the walk deck, front (+z building frame) = -lx
export function casinoPlace() { const [x, z] = t2w(CASINO_HALL.lx, CASINO_HALL.lz); return { x, y: CASINO_Y, z, yaw: t2wYaw(CASINO_HALL.ly) }; }

// The old street climbed to the club's upper doorway. Rum Row is level,
// so the relocated facade gets a real stone stair, leaving the other
// half of the lane unobstructed. Same step list for geometry and walking.
export const CLUB_ENTRY=Object.freeze({x:-20.6,front:7.25,run:4.65,w:3.42,n:12});
export function clubEntrySteps(){
  const {x,front,run,w,n}=CLUB_ENTRY,p=casinoLocalToTown(x,front+run),base=villageRoadY(p.lx,p.lz)??CASINO_Y-.18;
  return Array.from({length:n},(_,i)=>({x,z:front+run*(i+.5)/n,w,d:run/n+.012,y:CLUB_Y-(CLUB_Y-base)*i/n,base}));
}

// foot.js buildStreet (after the Squad Hall): colliders, decks, E points, map lot. Returns true when the hall stands.
export function casinoSite({ addBox, addCirc, addDeck, INTERACT, LOTS_MAP }) {
  if (!CASINO_ON) return false;
  const tw = (lx, lz) => t2w(lx, lz);
  const K = CASINO_KIT; if (!K || !K.lods.length) return false;
  const P = casinoPlace(), c = Math.cos(P.yaw), s = Math.sin(P.yaw), at = (bx, bz) => [P.x + bx * c + bz * s, P.z - bx * s + bz * c];
  for (const q of K.colliders) { const [cx, cz] = at(q[1], q[2]); if (q[0] === 'c') addCirc(cx, cz, q[3]); else addBox(cx, cz, q[3], q[4], P.yaw); }
  const deck=(I,tag)=>{const [x,z]=tw((I.lx0+I.lx1)/2,(I.lz0+I.lz1)/2);
    addDeck({x,z,hw:(I.lx1-I.lx0)/2,hl:(I.lz1-I.lz0)/2,yaw:P.yaw,y:CASINO_Y,tag});};
  if(addDeck) {
    deck({...CASINO_HALL.inner,lz1:CASINO_HALL.rect.lz1+.15},'casino');
    if(K.wing)deck(CASINO_WING.inner,'casino_wing');
  }
  if(K.club){
    registerClub({at,addBox,addDeck,INTERACT,LOTS_MAP,yaw:P.yaw});
    if(addDeck)for(const q of clubEntrySteps()){
      const [x,z]=at(q.x,q.z);addDeck({x,z,hw:q.w/2,hl:q.d/2,yaw:P.yaw,y:q.y,tag:'casino_club_entry'});
      for(const side of [-1,1]){
        const [rx,rz]=at(q.x+side*(q.w/2+.1),q.z);
        addBox(rx,rz,.2,q.d,P.yaw,{y0:q.base-.1,y1:q.y+.74});
      }
    }
  }
  for (const t of K.wing ? [...CASINO_TABLES, ...CASINO_WING_TABLES,...(K.club?CLUB_SLOTS:[])] : CASINO_TABLES) { const [x, z] = tw(t.e.lx, t.e.lz); INTERACT.push({ id: t.id, x, z, r: t.r, label: t.label, game: t.game, casino: true, ...(t.live ? { live: true } : {}) }); }
  if (K.wing) { const R = CASINO_WING.rect; LOTS_MAP?.push({ lx: (R.lx0 + R.lx1) / 2, z: (R.lz0 + R.lz1) / 2, w: R.lz1 - R.lz0, d: R.lx1 - R.lx0, side: 1, label: 'CASINO: HIGH SEAS ROOM', col: '#d4a017', tc: '#fde68a', ldx: 40, ldy: -40 }); }
  LOTS_MAP?.push({ lx: CASINO_HALL.lx, z: CASINO_HALL.lz, w: CASINO_HALL.rect.lz1-CASINO_HALL.rect.lz0, d: CASINO_HALL.rect.lx1-CASINO_HALL.rect.lx0, side: 1, label: 'THE GOLDEN DOUBLOON CASINO', col: '#d4a017', tc: '#fde68a', ldx: 40, ldy: -60 });
  PLACED = true;
  return true;
}

// All station labels are tied to the same authored standing point as the
// interaction. A floor inlay marks where to stand, not a new chair or hitbox.
const STATION_INLAYS = [
  ['blackjack', 'BLACKJACK', '♠', '#294033'],
  ['roulette', 'ROULETTE', '◉', '#48292d'],
  ['dice', 'DICE', '◆', '#283a46'],
  ['slots', 'SLOTS', 'Ⅲ', '#483321'],
];
export function casinoWayfindingLayout(wing) {
  return (wing ? [...CASINO_TABLES, ...CASINO_WING_TABLES] : CASINO_TABLES).map(t => ({
    id: t.id, game: t.game, x: casinoTownToLocal(t.e.lx,t.e.lz)[0], z: casinoTownToLocal(t.e.lx,t.e.lz)[1],
    tableSide: Math.sign(casinoTownToLocal(t.at.lx,t.at.lz)[0]-casinoTownToLocal(t.e.lx,t.e.lz)[0]), width: t.game === 'slots' ? 0.94 : 1.22, depth: 0.54,
  }));
}
function casinoWayfinding(wing, low) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'), u = low ? 128 : 256, v = low ? 48 : 64;
  canvas.width = u; canvas.height = v * (wing ? 5 : 4);
  const ctx = canvas.getContext?.('2d'); if (!ctx) return null;
  const faces = [], uv = [];
  const draw = (i, title, symbol, enamel) => {
    const y = i * v + 4, b = v - 8, h = u - 8;
    ctx.fillStyle = '#1e170e'; ctx.fillRect(4, y, h, b);
    ctx.strokeStyle = '#bd914d'; ctx.lineWidth = Math.max(1, u / 128);
    ctx.strokeRect(5.5, y + 1.5, h - 3, b - 3);
    ctx.fillStyle = enamel; ctx.fillRect(9, y + 5, h - 10, b - 10);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillStyle = '#f9df9d'; ctx.font = 'bold ' + Math.round(v * .40) + 'px Georgia, serif';
    ctx.fillText(symbol, u * .154, y + b * .52, u * .17);
    ctx.fillStyle = '#fcf0d0'; ctx.font = 'bold ' + Math.round(u * .101) + 'px Georgia, serif';
    ctx.fillText(title, u * .58, y + b * .54, u * .68);
  };
  const quad = (a, b, c, d, row) => {
    faces.push(...a, ...b, ...c, ...a, ...c, ...d);
    const t = 1 - (row * v + 2) / canvas.height, bt = 1 - ((row + 1) * v - 2) / canvas.height;
    uv.push(0, bt, 1, bt, 1, t, 0, bt, 1, t, 0, t);
  };
  STATION_INLAYS.forEach(([, title, symbol, enamel], i) => draw(i, title, symbol, enamel));
  if (wing) {
    // Only letters on the existing dark board above the rear arch. Same atlas
    // and draw call as the inlays; no new standing prop in the arch.
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = '#f9df9d';
    ctx.font = 'bold ' + Math.round(v * .64) + 'px Georgia, serif';
    ctx.fillText('HIGH SEAS ROOM', u / 2, v * 4.53, u * .88);
    const labelY=y=>CASINO_KIT?.club?raisedY(y,-6.429,0):y;
    quad([-2.17, labelY(5.27), -6.429], [2.17, labelY(5.27), -6.429], [2.17, labelY(5.72), -6.429], [-2.17, labelY(5.72), -6.429], 4);
  }
  for (const m of casinoWayfindingLayout(wing)) {
    const row = STATION_INLAYS.findIndex(p => p[0] === m.game);
    const du = m.width / 2 * m.tableSide, dv = m.depth / 2 * m.tableSide;
    // The hall planks are +.024 and painted lamp pools +.030. Keep the inlay above the
    // surface without changing stance height and the plate readable from the aisle.
    const y = 0.034;
    const a = [m.x - dv, y, m.z - du], b = [m.x - dv, y, m.z + du];
    const c = [m.x + dv, y, m.z + du], d = [m.x + dv, y, m.z - du];
    quad(a, b, c, d, row);
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = low ? 2 : 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const material = new THREE.MeshBasicMaterial({ map, alphaTest: .45, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, material); mesh.name = 'casino_station_wayfinding';
  return mesh;
}

// the placed hall (after foot.js buildStreet): desktop one THREE.LOD (LOD0 near, LOD1 far), phones the LOD1 meshes (2 draw calls)
export function buildCasino(roadY) {
  const K = CASINO_KIT; if (!K || !PLACED || !K.lods.length) return null;
  const P = casinoPlace(), g = new THREE.Group(); g.name = 'casino_hall'; g.position.set(P.x, P.y, P.z); g.rotation.y = P.yaw;
  if (HILL_DOOR_ART) {
    const { arch, w, floorY } = CASINO_HALL;
    const front = CASINO_HALL.d*.5;
    const geo = dressHillDoor({ lot:'casino', opening:arch.open, boxWidth:w, kind:'casino' },
      {small:K.low,sample:(x,z) => {
        const {lx,lz}=casinoLocalToTown(x,front+z);
        const rr=villageRoadY(lx,lz); // Rum Row graded approach
        return Number.isFinite(rr)?((floorY-P.y)*(1-Math.min(1,z/.22))+(rr-P.y)*Math.min(1,z/.22)):(floorY-P.y);
      } });
    geo.translate(0,0,front);
    const m = new THREE.Mesh(geo,K.mats.solid); m.name='casino_entry_trim';m.receiveShadow=!K.low;g.add(m);
  }
  if(K.club){
    const stairs=clubEntrySteps(),material=new THREE.MeshStandardMaterial({color:0x9e8d77,roughness:.9}),railMaterial=new THREE.MeshStandardMaterial({color:0x504638,roughness:.82});
    const geom=new THREE.BoxGeometry(1,1,1),blocks=new THREE.InstancedMesh(geom,material,stairs.length),sides=new THREE.InstancedMesh(geom,railMaterial,stairs.length*2);
    const o=new THREE.Object3D();let k=0;
    for(let i=0;i<stairs.length;i++){
      const q=stairs[i],h=q.y-q.base+.16;
      o.position.set(q.x,q.y-P.y-h/2,q.z);o.scale.set(q.w,h,q.d);o.updateMatrix();blocks.setMatrixAt(i,o.matrix);
      for(const side of [-1,1]){
        const hh=h+.74;o.position.set(q.x+side*(q.w/2+.1),q.y-P.y+.74-hh/2,q.z);o.scale.set(.2,hh,q.d);o.updateMatrix();sides.setMatrixAt(k++,o.matrix);
      }
    }
    blocks.name='Rum Row club entrance stone stair';sides.name='Rum Row club stair parapets';
    blocks.receiveShadow=sides.receiveShadow=!K.low;g.add(blocks,sides);
    const decorFeet=()=>{const inside=casinoFootRenderable();if (inside !== false) return inside;
      return !globalThis.__pfpTutOpen && casinoStaffApproach(K.low, K.low ? 15 : 22);};
    const stoneSource=K.lods[0].children.find(o=>o.material===K.mats.solid);
    const litSource=K.lods[0].children.find(o=>o.material===K.mats.glow);
    g.add(buildDoubloon(K.low,decorFeet,K.placements,stoneSource,litSource,K.low?null:K.lods[1],casinoFootRenderable));
    mountRooms(g,K.low,casinoFootInside,false,casinoFootRenderable); // Watching shared tables still requires actual interior feet.
  }
  try { casinoLookSetup(K, P); } catch (e) { console.warn('[casino] pass2 look', e); }
  const dressInterior = () => {
    if (K._dressed) return;
    K._dressed = true;   // The static table kit, felts, wayfinding and lamps share the original near level.
    if (K.kit) {
      K.lods.forEach((lv, i) => { if (K.kit.kinds && Object.values(K.kit.kinds).some(l => l[i])) lv.add(kitLevel(K, i)); });
      const felts = buildFelts(K.kit.felts, K.placements, { low: K.low, anisotropy: K.low ? 2 : 8 });
      if (felts) K.lods[0].add(felts);
      if (!/[?&]casway=0(&|$)/.test(location.search)) {
        const inlays = casinoWayfinding(!!K.wing, K.low);
        if (inlays) K.lods[0].add(inlays);
      }
    }
    if (!/[?&]casfx=0(&|$)/.test(location.search)) { const fx = casinoFx(K); if (fx) K.lods[0].add(fx); }
    if (!CASINO_LAZY_ON) Promise.all([import('./liveWheel.js'), import('./table3d.js')]).then(([W, T]) => { W.addLiveWheel(K); T.addTables3d(K); });
  };
  // A failed transfer must leave the dressing and wheel jobs available
  // for a retry. Never cache a fulfilled promise for missing furniture.
  const prefetchDecor = K.loadDecor ? () => (K.decorReady ||= K.loadDecor().then(kit => {
    if(!kit && K.tableKitOn!==false)throw new Error('Casino furniture unavailable');
    K.kit=kit;
    dressInterior();
  }).catch(error=>{
    K.decorReady=null;
    throw error;
  })) : null;
  if (!prefetchDecor) dressInterior();
  if (CASINO_LAZY_ON) lazyCasinoTables(K, g, prefetchDecor);
  if (K.low) g.add(K.lods[0]);
  else { const lod = new THREE.LOD(); lod.name = 'casino_lod'; K.lods.forEach((lv, i) => lod.addLevel(lv, i ? LOD_D : 0)); g.add(lod);
    const update=lod.update.bind(lod);
    lod.update=cam=>{
      update(cam);
      // A boosted jump above the occupied footprint must not select the
      // exterior-only packed LOD or hide the actual 3D table groups.
      if(casinoFootRenderable()===true){
        lod._currentLevel=0;
        lod.levels.forEach(({object},i)=>{object.visible=i===0;});
      }
    };
  }
  // warm chandelier light (desktop only, a fixed count so shaders never recompile): [AAA] the grand chandelier + down the wing, hung under the
  // raised ceilings (with the club, hall 11.2 m, wing 10.0 m), plus one low fill over the hall's tables. ?caslights=0 = off // [v394 hotfix] realtime casino point lights off by default after a GPU context-loss report; &caslights=1 to test
  if (!K.low && !/[?&]caslights=0(&|$)/.test(location.search)) {
    const spots = [[0, 0.05, 4.1, 7.0, 15], [0, 0.05, 2.6, 2.6, 10]]; if (K.wing) spots.push([0, 11.5, 4.3, 5.6, 13], [0, 22.3, 4.3, 5.6, 13]);
    if (new URLSearchParams(location.search).get('caslights') === '1') for (const [bx, by, y, I, d] of spots) { const L = new THREE.PointLight(0xffb060, I, d, 1.3); L.position.set(bx, K.club ? raisedY(y,-by,bx) : y, -by); L.name = 'casino_light'; g.add(L); }
  }
  if (K.dealers?.length && !/[?&]casdealers=0(&|$)/.test(location.search)) v7Dealers(g, K.dealers, K.low);   // [t2007u] the dealers + bartender are V7 PUMPFUN PIRATES
  let tris = 0; K.lods[0].traverse(o => { if (o.isMesh) tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; });
  g.userData.tris = tris;
  return g;
}

// [t2007u] BANKSY: "make the dealers v7 pumpfun pirates". The Blender build leaves a marker per dealer (building frame x, y, z, facing, kind 1 = the bartender);
// each gets the real V7 body (lo GLB, Draco), male / female alternating, playing the idle clip (ticked while on screen). ?casdealers=0 = none
export function v7Dealers(g, list, low = false) {
  // [perf v461] the ~10 V7 dealers are ~45k tris each and were drawn from anywhere on the island (even at sea): one LOD over the hall hides them
  // past 60 m (phones) / 90 m (desktop); the hall + wing interiors are all well inside that
  const dl = new THREE.LOD(); dl.name = 'casino_dealers_lod'; const near = new THREE.Group(); dl.addLevel(near, 0); dl.addLevel(new THREE.Group(), low ? 60 : 90); g.add(dl); // [t2010u/t2011u] dressed through the game's own pirate builder: every dealer + the bartender wear the SAME casino suit
  // [t2012u/t2013u] mixed skin tones, hair + eye colours (1-based SKIN / HAIR / EYE_SWATCHES in js/pirateGear.js, natural range only)
  const LOOKS = [[3, 2, 1], [8, 1, 4], [5, 4, 3], [9, 1, 1], [2, 6, 4], [7, 3, 2], [4, 5, 3], [6, 1, 6], [1, 7, 5], [8, 8, 1]];
  // Show at most two nearest front-hall cast members on approach. The
  // interior limits and the standalone art-preview policy do not change.
  let started = false, mods=null, pending=null, last=-Infinity, lastPose=-Infinity, wasInside=false, wasApproaching=false;
  const residents=new Map(), pool=[[],[]], parking=new THREE.Group();
  parking.name='casino_dealers_parked'; parking.visible=false; dl.add(parking);
  const female=([,,,,kind],i) => kind===3 || (kind===2 ? i===10||i===13 : kind!==1 && i%2===1);
  const origin=new THREE.Vector3(), inverse=new THREE.Vector3();
  function load() {
    return (pending ||= Promise.all([import('../pirates.js'), import('../pirateGear.js')])
      .then(m => (mods=m)).catch(e => { console.warn('[casino] V7 dealers', e); pending=null; return null; }));
  }
  const upd=dl.update.bind(dl);
  dl.update = cam => {
    upd(cam);
    const playerInside=casinoFootRenderable();
    if (playerInside === null) {
      if (!started && dl.getCurrentLevel()===0) { started=true; load().then(m => { if(m)list.forEach((row,i)=>spawn(row,i,m)); }); }
      return;
    }
    const inside=playerInside===true;
    const approaching=!inside && dl.getCurrentLevel()===0 && casinoStaffApproach(low);
    near.visible=inside||approaching;
    const now=performance.now(), dt=Math.min(.075,Math.max(0,(now-lastPose)*.001));
    lastPose=now;
    if(inside||approaching)for(const [i,w] of residents)moveEntrance(w,list[i],approaching,dt);
    if(inside)for(const [i,w] of residents){
      const kind=list[i][4];
      if(kind<2)continue;
      const state=g.userData.cardSeats?.[i-10];
      if(kind===2)w.visible=state!==false;
      const phase=(now*.001+i*2.13)%(kind===4?5.3:7.1);
      const lean=phase<1.25?Math.sin(phase*Math.PI/1.25):0;
      w.rotation.order='YXZ';
      w.rotation.x=.102*lean;
      w.rotation.y=list[i][3]+(kind===2?.19*Math.sin(phase*.885):0);
      w.updateMatrix();
    }
    if(now-last<200&&inside===wasInside&&approaching===wasApproaching)return;
    last=now;wasInside=inside;wasApproaching=approaching;
    if(!inside&&!approaching){const far=residents.keys().next().value;if(far!==undefined)unload(far);return;}
    if(!mods){load();return;}
    cam.getWorldPosition(origin); near.worldToLocal(inverse.copy(origin));
    const slots=[0,0], keep=[];
    for(const {i} of list.map(([x,y],i)=>({i,d:(x-inverse.x)**2+(-y-inverse.z)**2}))
      .filter(({i})=>inside||(list[i][1]<=6&&list[i][4]<2)).sort((a,b)=>a.d-b.d || a.i-b.i)){
      const sex=+female(list[i],i);
      if(slots[sex]<(low?2:5)){slots[sex]++;keep.push(i);}
      if(keep.length===(approaching?2:low?4:10))break;
    }
    const far=[...residents.keys()].find(i=>!keep.includes(i));
    // Cull non-entrance actors immediately on leaving, without allocating
    // anything while moving the existing rigs to their hidden reuse pool.
    if(approaching)for(const i of [...residents.keys()])if(!keep.includes(i))unload(i);
    if(far!==undefined) {if(inside)unload(far);return;} // teardown and allocation never share a frame
    const next=keep.find(i=>!residents.has(i));
    if(next!==undefined){
      const row=list[next], w=pool[+female(row,next)].pop();
      if(w){placeDealer(w,row,next);paintDealer(w,w.children[0].userData.v4,mods[1].setBodyLook);}
      const actor=w||spawn(row,next,mods);
      if(approaching)moveEntrance(actor,row,true,0,true);
      residents.set(next,actor);
    }
  };
  // Park rather than create/dispose new skeletons on every visit. The parent
  // stays hidden and in the scene so tickPirates can resume each reused rig.
  function unload(i) {
    const w=residents.get(i); if(!w)return;
    parking.add(w); pool[+female(list[i],i)].push(w); residents.delete(i);
  }
  // The authored dealer stations are tucked behind the solid façade.
  // At the exterior LOD their actual rigs greet visitors from the two clear
  // flanks of the entrance carpet, then walk back to their own stations.
  function moveEntrance(w,row,approaching,dt,snap=false) {
    const [x,y,,a,kind]=row;
    if(kind!==0 || y>6 || !w.userData.entranceHome) return;
    if(!approaching&&!w.userData.entranceMoving) return;
    const [homeX,homeZ]=w.userData.entranceHome;
    const tx=approaching?(x<0?-1.58:1.58):homeX, tz=approaching?5.14:homeZ;
    const dx=tx-w.position.x,dz=tz-w.position.z, d=Math.hypot(dx,dz), step=snap?d:Math.min(d,dt*2.55);
    if(d>1e-4) {w.position.x+=dx*step/d;w.position.z+=dz*step/d;}
    const moving=!snap&&d>step+.025;
    w.rotation.y=moving?Math.atan2(dx,dz):approaching?0:Math.atan2(Math.sin(a),-Math.cos(a));
    w.userData.entranceMoving=approaching||moving;
    if(w.userData.entranceWalk!==moving){
      w.userData.entranceWalk=moving;w.children[0].userData.v4?.play(moving?'walk':'idle',{fade:.16});
    }
  }
  function paintDealer(w,p,setBodyLook) {
    if(!p)return;
    const [skinColor,hairColor,eyeColor]=LOOKS[w.userData.dealerLook % LOOKS.length];
    try { setBodyLook(p,{skinColor,hairColor,eyeColor}); } catch(e) { console.warn('[casino] dealer look',e); }
  }
  function spawn(row, i, [{pirateFigure},{setBodyLook}]) {
    const w=new THREE.Group();w.name='casino_dealer_v7';
    const fig=pirateFigure({ worldLitWardrobe:true, low:true,v8Display:!low,height:1.78,female:female(row,i),clip:'idle',
      gear:{outfit:'suit',pants:'classic_pants',boots:'shoes_buckle'},onReady:p=>paintDealer(w,p,setBodyLook) });
    w.add(fig); placeDealer(w,row,i); return w;
  }
  function placeDealer(w,[bx,by,bz,a,kind],i) {
    w.visible=true;w.rotation.x=0;w.userData.dealerLook=i;
    w.position.set(bx, bz + (kind === 1 ? 0.42 : 0.03), -by); /* the bartender stands on the duckboard behind the bar */
    w.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a)); near.add(w);
    if(kind>=2){
      w.rotation.y=a;
      w.name=kind===2?'casino_poker_player':kind===3?'casino_bess':'casino_slot_player';
      return;
    }
    w.name='casino_dealer_v7';
    if (kind !== 1) {   // [v670] BANKSY: a dealer stood INSIDE the roulette table (head through the felt). Step every dealer 0.6 m straight back, behind its table's edge
      const back = new THREE.Vector3(0, 0, -1).transformDirection(w.matrixWorld); w.position.add(w.parent.worldToLocal(w.getWorldPosition(new THREE.Vector3()).addScaledVector(back, 0.6)).sub(w.parent.worldToLocal(w.getWorldPosition(new THREE.Vector3()))));
    }
    w.userData.entranceHome=[w.position.x,w.position.z];
    w.userData.entranceMoving=false;
    if(w.userData.entranceWalk){w.userData.entranceWalk=false;w.children[0].userData.v4?.play('idle',{fade:.16});}
  }
}

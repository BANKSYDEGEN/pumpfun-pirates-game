import { GALLERY_ON as CLUB_ON } from './casinoData.js';
import { guildLot } from './guildSites.js';
import { STREET_BOUNCE } from './courtFinish.js';
import { GUILD_ON } from './guildSwitch.js';
import { t2w } from './coast.js';
import { dressHillDoor, hillDoorProfile, HILL_DOOR_ART } from './hillDoorDress.js';
import { hillHouse, houseGeometry, isHillHouse } from './townHouses.js';
import { VILLAGE_ON } from './village.js';
import { PET_LOT, PET_STORE } from '../pumpfun/site.js';
// [Timothy] PUMPFUN PIRATES hill street (Main Street, plaza -> town gate) as Blender-made models (BANKSY 7:35 PM "fix the buildings up the hill
// and make them match the plaza buildings and look good", his Port Royal reference, "multi story on both sides", "make them all shops").
// Source: tools/hill_blender/hill_street_blender.py -> assets/island/hill_street.glb (21 rentable shop buildings), hill_sword_shop.glb (R3 = #36,
// by the coliseum MAIN_GATE), hill_musket_shop.glb (R1+R2 = #34+#35: ONE wide building, origin R2, + an empty 'merged' R1 marker);
// [Raul hill-weapons] the old weapon lots L6 / R6 are plain rent shops (rent_23 / rent_24); *_low.glb = phones (LOD1 only).
// Same look as the plaza shops (plazaShops.js): vertex colour toon, solid + glow.
// foot.js buildStreet calls hillLot() once per lot (one guarded line, Raul's file): when the models are loaded the lot gets the Blender building,
// its own slide-friendly box colliders (walls with the doorway open, counter, the weapon-shop barrels) instead of the solid footprint box, and
// the colonial house is skipped; otherwise (load failed, ?hillglb=0, ?plaza=1) it returns false and the old house is built as before.
// Empty rental shells are replaced at both distances. Keep the recorded door origins
// for sill dressing and saved placement. Only staffed shops retain accessible rooms.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { softRamp } from './look.js';
import { armoryFillMaterial, markArmoryFill } from './weaponShopFinish.js';
import { libMaterial } from './libTex.js';   // [Timothy] the shared material library (TEXCOORD_0 = layer code)
import { RENTABLE_SHOPS, SQUAD_HALL } from './hillShops.js';  // [Timothy v312] the widened Squad Hall (R0) footprint / door / E · SQUAD HALL point (generated)

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const PET_REWORK_HILL = !(Q && Q.get('petold') === '1');
export const HILL_GLB_ON = !(Q && Q.get('hillglb') === '0');
export let HILL_KIT = null;          // { low, mats, lots: { L3: { lods: [Group], sign: Mesh, empty: Object3D, colliders, kind } } }
export const HILL_PLACES = [];       // [{ key, m: Matrix4 }] (foot-world) filled by hillLot
const RECTS = [];                    // town-local footprints of the placed buildings (+ the closed alleys): no grass in the shop rooms
export const hillClear = (lx, lz) => { for (const r of RECTS) if (lx > r[0] && lx < r[1] && lz > r[2] && lz < r[3]) return true; return false; };
const FILES = ['hill_street', 'hill_sword_shop', 'hill_musket_shop', 'hill_big_shop'];   // hill_big_shop = the SQUAD HALL (R0, [Timothy v312])
const LOD_D = 46;                    // desktop: LOD0 -> LOD1 (m)

const ARMORY_ART = {
  hill_sword_shop: { stem:'hill_sword_shop_ironhall_v1', lot:'R3', door:'door_swords', sign:'sign_swords' },
  hill_musket_shop: { stem:'hill_musket_shop_armory_v2', prior:'hill_musket_shop_armory_v1', lot:'R2', door:'door_muskets', sign:'sign_muskets' },
};
// Same existing Hill loading slot, not a title/service-worker preload. Old immutable
// URLs are deliberately kept: stale/offline/404/invalid new GLB -> original shop.
export async function loadHillArmoryArt(stem,low,load,legacyOnly=false) {
  const alt=ARMORY_ART[stem];
  if(alt && !legacyOnly) for (const src of [alt.stem, alt.prior].filter(Boolean)) {
    try {
      const gl=await load(src);
      const lot=gl.scene.getObjectByName('hill_'+alt.lot);
      const meta=lot?.userData;
      const lods=low?[1]:[0,1];
      if(!meta || meta.empty !== alt.door || meta.sign !== alt.sign ||
          !Array.isArray(JSON.parse(meta.colliders)) ||
          !lot.getObjectByName(alt.door) || !lot.getObjectByName(alt.sign) ||
          lods.some(i=>!lot.getObjectByName('hill_'+alt.lot+'_LOD'+i)))
        throw Error('Incomplete Hill Road armory model');
      return gl;
    } catch { /* Decode/schema failure also falls back to the original artwork. */ }
  }
  return load(stem);
}
// The High GLB keeps packed Int16 positions. Bake its node scale before
// the existing triplanar library reads local position (Low already merges).
function armoryMaterialMetres(mesh) {
  const a = mesh.geometry.getAttribute('position'), sx = mesh.scale.x, sy = mesh.scale.y, sz = mesh.scale.z;
  if (!a || a.normalized || sx !== 1/2048 || sy !== sx || sz !== sx) return;
  const positions = new Float32Array(a.count * 3);
  for (let i=0,j=0; i<a.count; ++i) {
    positions[j++] = a.getX(i) * sx;
    positions[j++] = a.getY(i) * sy;
    positions[j++] = a.getZ(i) * sz;
  }
  mesh.geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
  mesh.geometry.boundingBox = mesh.geometry.boundingSphere = null;
  mesh.scale.setScalar(1);
}
const SIGN_MERGE = (() => { try { return !/[?&]signmerge=0/.test(location.search); } catch { return true; } })();
// Default guilds own every staffed lot. For the remaining homes we need
// only the original door position and front wall center, not a full decode
// of the retired rental models. harborArtEntry verifies both GLB surveys.
const HOME_DOORS = {
  L4: [-0.699999988079071, -0.07699999958276749, 4.118508815765381, 0.0],
  L5: [0, 0, 4.597529411315918, 0.0],
  L6: [1.399999976158142, 0.15399999916553497, 4.884892463684082, 0.0],
  L7: [1.7000000476837158, 0.18700000643730164, 4.047045707702637, 0.0],
  L8: [-1.899999976158142, -0.20900000631809235, 4.1924052238464355, 0.0],
  L9: [0, 0, 4.235525131225586, 0.0],
  L10: [-1.899999976158142, -0.20900000631809235, 4.194087028503418, 0.0],
  L11: [0, 0, 4.840007305145264, 0.0],
  L12: [-0.7256441116333008, -0.07982084900140762, 4.086394786834717, -2.2255],
  R6: [0.5, -0.054999999701976776, 4.869900703430176, 0.0],
  R7: [-1.7000000476837158, 0.18700000643730164, 4.804487228393555, 0.0],
  R8: [2.5, -0.2750000059604645, 4.74755334854126, 0.0],
  R9: [0, 0, 4.438100814819336, 0.0],
  R10: [-2, 0.2199999988079071, 4.487703323364258, 0.0],
  R11: [1.600000023841858, -0.17599999904632568, 4.366058349609375, 0.0],
  R12: [2.225644111633301, -0.24482084810733795, 4.389613628387451, 2.2255],
};

export function loadHill(low) {
  if (!HILL_GLB_ON) return Promise.resolve(null);
  const solid = libMaterial(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), low); solid.name = 'hill_solid'; armoryFillMaterial(solid);   // shop floors lie 1 cm over the terrain
  // With the guilds and club present, this solid batch contains only
  // street houses and paving. Leave the older mixed interior batch alone.
  if (GUILD_ON && CLUB_ON) {
    const compile = solid.onBeforeCompile, key = solid.customProgramCacheKey();
    solid.onBeforeCompile = function(shader,renderer) {
      compile.call(this,shader,renderer);
      const offset = 'varying vec2 vSconce;\n';
      shader.vertexShader = offset + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float code=max(0.,uv.y-2.);
        vSconce=(vec2(floor(code/1024.),mod(code,1024.))-512.)/32.;
      `);
      shader.fragmentShader = offset + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        ${STREET_BOUNCE}
        float plaster=smoothstep(.52,.91,dot(diffuseColor.rgb,vec3(.3,.6,.1)));
        float spill=1.-smoothstep(.0,2.55,dot(vSconce,vSconce));
        vec3 warmth=vec3(.30,.123,.033)*spill*spill*mix(.27,1.,streetNight);
        totalEmissiveRadiance += diffuseColor.rgb*(streetFill*(1.-.2*plaster)+warmth);
      `);
    };
    solid.customProgramCacheKey = () => key + '_street';
  }
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); glow.name = 'hill_glow';
  let armorySolid;
  const makeArmorySolid = () => {
    const m = solid.clone();
    // Three clones userData but not its compile hook.
    delete m.userData.armoryRoomFill;
    return armoryFillMaterial(libMaterial(m, true));
  };
  const pick = (m,armory) => /glow/.test(m.name) ? glow :
    armory ? (armorySolid ||= makeArmorySolid()) : solid, lots = {};
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = stem => loader.loadAsync(`assets/island/${stem}${low ? '_low' : ''}.glb`);
  function addHome(key,empty,profile) {
    const home=hillHouse(key,empty.position,profile.boxCenter);
    const lods=(low?[1]:[0,1]).map(level=>{
      const g=new THREE.Group(); g.name='hill_'+key+'_LOD'+level;
      const mesh=new THREE.Mesh(houseGeometry(home,level===1),solid);
      mesh.name=g.name+'_solid';
      mesh.position.set(home.offset,empty.position.y-home.du*home.slope,0);
      mesh.castShadow=mesh.receiveShadow=!low;
      g.add(mesh);return g;
    });
    // One filled footprint prevents entry through the doors or party walls.
    // Keep the old external 30 cm wall allowance without blocking the street.
    const colliders=[['b',home.offset,0,home.w+.60,home.d+.60]];
    lots[key]={lods,sign:null,empty,colliders,profile,home,kind:'house',span:null,merged:null};
  }
  function placeHomes() {
    for (const { lot, empty: name } of RENTABLE_SHOPS) {
      const door = HOME_DOORS[lot];
      if (!door) continue;
      const empty = new THREE.Object3D();
      empty.name = name;
      empty.position.fromArray(door);
      const profile = hillDoorProfile(lot,empty.position);
      profile.boxCenter = door[3];
      addHome(lot,empty,profile);
    }
  }
  const one = (f) => loadHillArmoryArt(f,low,load,Q?.get('hillarmories')==='0').then(gl => {
    gl.scene.updateMatrixWorld(true); const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
    gl.scene.traverse(o => { if (!/^hill_[LR]\d+$/.test(o.name) || o.isMesh) return; inv.copy(o.matrixWorld).invert(); const ex = o.userData || {}, lods = []; let sign = null, empty = null, armoryRoom = null;
      const key=o.name.slice(5);
      if (ex.kind==='rent' && isHillHouse(key)) {
        // Rental notices are baked into both detail meshes as well as the
        // hanging plate. Use only the old doorway transform and footprint.
        const marker=o.getObjectByName(ex.empty);
        const old=JSON.parse(ex.colliders||'[]');
        empty=new THREE.Object3D(); empty.name=ex.empty;
        rel.multiplyMatrices(inv,marker.matrixWorld).decompose(empty.position,empty.quaternion,empty.scale);
        const profile=hillDoorProfile(key,empty.position,old);
        addHome(key,empty,profile);
        return;
      }
      if ((ex.kind === 'musket' && o.name === 'hill_R2') || (ex.kind === 'sword' && o.name === 'hill_R3')) {
        try { armoryRoom = JSON.parse(ex.interior); } catch {}
      }
      for (const c of o.children) { const lv = +(/_LOD(\d)$/.exec(c.name) || [])[1];
        if (!isNaN(lv)) { const g = new THREE.Group(); g.name = c.name;
          c.traverse(mm => { if (!mm.isMesh) return; const mesh = new THREE.Mesh(mm.geometry, pick(mm.material,!low && ex.armoryMaterialMetres)); rel.multiplyMatrices(inv, mm.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale);
            if (!low && ex.armoryMaterialMetres && mesh.material === armorySolid)
              armoryMaterialMetres(mesh);
            if (armoryRoom && mesh.material !== glow) markArmoryFill(mesh, armoryRoom);
            mesh.name = c.name + '_' + mesh.material.name.replace('hill_', ''); mesh.castShadow = !low && mesh.material !== glow; mesh.receiveShadow = !low && mesh.material !== glow; g.add(mesh); });
          lods[low ? lv - 1 : lv] = g; continue; }
        if (c.name === ex.sign) { let src = c.isMesh ? c : null; c.traverse(mm => { if (!src && mm.isMesh) src = mm; }); if (src) { sign = new THREE.Mesh(src.geometry, solid); rel.multiplyMatrices(inv, src.matrixWorld).decompose(sign.position, sign.quaternion, sign.scale); sign.name = ex.sign; sign.castShadow = !low; } continue; }
        if (c.name === ex.empty) { empty = new THREE.Object3D(); empty.name = ex.empty; rel.multiplyMatrices(inv, c.matrixWorld).decompose(empty.position, empty.quaternion, empty.scale); } }
      if (HILL_DOOR_ART && empty) for (const g of lods.filter(Boolean)) g.traverse(mesh => {
        if (mesh.isMesh && mesh.material === glow) softenDoorLanterns(mesh,empty.position,o.name.slice(5));
      });
      let colliders = [], span = null; try { colliders = JSON.parse(ex.colliders || '[]'); span = ex.span ? JSON.parse(ex.span) : null; } catch (e) { /* none */ }
      lots[o.name.slice(5)] = { lods: lods.filter(Boolean), sign, empty, colliders, kind: ex.kind || 'rent', merged: ex.merged || null, span }; }); });   // [Raul hill-weapons] merged / span: the R1+R2 MUSKET SHOP
  // Launch all required GLB requests before assembling the procedural homes.
  const requests = FILES.filter(f => (!CLUB_ON || f !== 'hill_big_shop') &&
    (!GUILD_ON || (!ARMORY_ART[f] && f !== 'hill_street'))).map(one);
  if (GUILD_ON) requests.push(Promise.resolve().then(placeHomes));
  return Promise.all(requests).then(() => { HILL_KIT = { low, lots, mats: { solid, glow } }; return HILL_KIT; })
    .catch(e => { console.warn('[hill] Blender hill street failed, the colonial houses instead', e); HILL_KIT = null; return null; });
}

// Neutralize overbright exterior glass ONLY; leave windows, sign paint and interior bulbs alone.
function softenDoorLanterns(mesh,p,lot) {
  mesh.updateMatrix();
  const a=mesh.geometry.getAttribute('color'), v=mesh.geometry.getAttribute('position');
  if (!a||!v) return;
  const out=new Float32Array(a.count*a.itemSize), q=new THREE.Vector3();
  const radius=hillDoorProfile(lot,p)?.opening/2+1.5;
  // Quantized source points are decoded by the original relative mesh transform.
  let touched=false;
  for(let i=0;i<a.count;i++) {
    q.fromBufferAttribute(v,i).applyMatrix4(mesh.matrix);
    const hit = q.z>p.z+.10 && q.z<p.z+1.2 && Math.abs(q.x-p.x)<radius && q.y>p.y+1.8 && q.y<p.y+4.5;
    touched ||= hit;
    const n=i*a.itemSize;
    out[n]=a.getX(i)*(hit?.72:1);out[n+1]=a.getY(i)*(hit?.73:1);out[n+2]=a.getZ(i)*(hit?.70:1);
    if(a.itemSize===4)out[n+3]=a.getW(i);
  }
  if(touched) { const geo=mesh.geometry.clone(); geo.setAttribute('color',new THREE.BufferAttribute(out,a.itemSize)); mesh.geometry=geo; }
}
// foot.js buildStreet, once per Main Street lot (world coords): true = this lot is the Blender building (colliders added here), false = build the old house
const LABEL = { sword: 'SWORD SHOP', musket: 'MUSKET SHOP' };
export function hillLot({ side, n, z, w, d, lx, x, wz, yaw, y, addBox, addCirc, LOTS_MAP }) {
  const key = (side < 0 ? 'L' : 'R') + n, L = HILL_KIT && HILL_KIT.lots[key];
  if (guildLot(key,LOTS_MAP,addBox,RECTS)) return true;
  if (L && L.kind === 'merged') { const M_ = HILL_KIT.lots[L.merged]; return !!(M_ && M_.lods.length); }   // [Raul hill-weapons] R1 = the south bay of the MUSKET SHOP (R2): built (+ colliders, map) with R2
  if (!L || !L.lods.length) return false;
  if (key === PET_LOT.lot && PET_REWORK_HILL) { if (!VILLAGE_ON) { LOTS_MAP?.push({ lx, z, w, d, side, label: 'PET STORE (L4)', col: '#fbbf24', tc: '#fde68a' }); RECTS.push([PET_STORE.x0 - 0.6, lx + d / 2 + 0.4, z - w / 2 - 0.9, z + w / 2 + 0.9]); } return true; }   // [post-village] old L4 lot = the Rum Row junction (no house)
  if (VILLAGE_ON && key === 'L5' && PET_REWORK_HILL) { LOTS_MAP?.push({ lx, z: (PET_STORE.z0 + PET_STORE.z1) / 2, w: PET_STORE.z1 - PET_STORE.z0, d, side, label: 'PET STORE (L5)', col: '#fbbf24', tc: '#fde68a' }); RECTS.push([PET_STORE.x0 - 0.6, lx + d / 2 + 0.4, z - w / 2 - 0.9, z + w / 2 + 0.9]); return true; }   // [post-petstore] procedural walk-in (plazaTown + model.js petShellParts) replaces the L4 house + its colliders
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (bx, bz) => [x + bx * c + bz * s, wz - bx * s + bz * c];
  for (const q of L.colliders) { const [cx, cz] = at(q[1], q[2]); if (q[0] === 'c') addCirc(cx, cz, q[3]); else addBox(cx, cz, q[3], q[4], yaw); }
  const lots = Object.keys(HILL_KIT.lots).filter(k => HILL_KIT.lots[k].merged === key).concat(key).sort().join('+');   // 'R1+R2' for the double MUSKET SHOP
  const nm = key === PET_LOT.lot ? 'PET STORE (L4)' : LABEL[L.kind] ? `${LABEL[L.kind]} (${lots})` : null, zz = L.span ? (L.span[0] + L.span[1]) / 2 : z, ww = L.span ? L.span[1] - L.span[0] : w;   // span: town lz range of a widened building
  const cz=L.home?z+side*L.home.offset:zz, width=L.home?.w??ww;
  LOTS_MAP?.push({ lx, z: cz, w: width, d, side, label: nm, col: nm ? '#fbbf24' : 'rgba(240,220,190,0.9)', tc: nm ? '#fde68a' : '#fff' });
  RECTS.push([lx - d / 2 - 0.4, lx + d / 2 + 0.4, cz - width / 2 - 0.9, cz + width / 2 + 0.9]);
  HILL_PLACES.push({ key, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, wz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)) });
  return true;
}

// [Timothy v312] BANKSY pt381u "Upgrade the squad hall ... Make it wider, enhance inside and outside": hill_big_shop.glb (R0) is the SQUAD HALL
// again, rebuilt in tools/hill_blender/hill_street_blender.py squad_hall(): 24 x 14.5 m (was the 16.6 m empty rent shop), 3 storeys, a 5 m arched
// portal, a walk-in war room (war table, armory + captains' lounge wings, the squad roster board) with its own colliders. foot.js buildStreet (one
// guarded block, Raul's file) places it at SQUAD_HALL (lx 21.25, lz -71, front on the building line lx 14, lz -83 .. -59) and puts the 'SQUAD HALL (R0)'
// map entry + INTERACT 'squadhall' (E · SQUAD HALL) at SQUAD_HALL.interact inside the hall. false = load failed / ?hillglb=0 / &bigshop=0: the old hall.
export const BIG_SHOP_ON = !(Q && Q.get('bigshop') === '0');   // &bigshop=0 = the old town-kit Squad Hall building (before / after shots)
const squadKit = () => { const L = BIG_SHOP_ON && HILL_KIT && HILL_KIT.lots.R0; return L && L.lods.length && L.kind === 'squad' ? L : null; };
export const squadHall = () => (squadKit() ? SQUAD_HALL : null);   // foot.js: the hall data once the Blender hall is the one that stands
export function bigShop({ x, y, wz, yaw, lx, z, addBox, addCirc }) {
  if (!squadKit()) return false;
  return hillLot({ side: 1, n: 0, z, w: SQUAD_HALL.w, d: SQUAD_HALL.d, lx, x, wz, yaw, y, addBox, addCirc });
}
// the ground under the hall stays on the Main Street grade (the plaza blend dipped the south end 0.4 m below the floor): flat inside the footprint,
// eased back to the terrain over 2.5 m outside it (foot.js terrain, coast mode; static flags only: the terrain is built before the GLBs load)
const SQ_GROUND_ON = HILL_GLB_ON && BIG_SHOP_ON && !!SQUAD_HALL;
export function hallGround(lx, lz, h) {
  if (PET_REWORK_HILL && lx >= PET_STORE.x0 - 2.5 && (lx <= PET_STORE.x1 - .3 || (lx <= PET_STORE.x1 + .15 && Math.abs(lz - PET_STORE.door.lz) < PET_STORE.door.w / 2 + .6)) && lz >= PET_STORE.z0 - 2.6 && lz <= PET_STORE.z1 + 1.6) h = Math.min(h, PET_STORE.floor - .1);   // [post-petstore] no terrain through the pet store's plank floor
  if (!SQ_GROUND_ON) return h; const R = SQUAD_HALL.rect, dx = Math.max(R.lx0 - 0.6 - lx, 0, lx - R.lx1 - 0.6), dz = Math.max(R.lz0 - 0.6 - lz, 0, lz - R.lz1 - 0.6), dd = Math.hypot(dx, dz);
  if (dd >= 2.5) return h; const t = 1 - dd / 2.5, k = t * t * (3 - 2 * t), ys = 3.0 + Math.max(0, -lz - 50) * 0.11; return h + (ys - h) * k;
}
// the street crates / barrels: none in front of the portal (foot.js street dressing, east row)
export const hallFront = (lz) => (CLUB_ON || !!squadKit()) && Math.abs(lz - SQUAD_HALL.door.lz) < SQUAD_HALL.doorW / 2 + 1.4;
// js/island/coliseum.js NEW_STORES (&colirent=1 only): a store whose footprint overlaps the hall is not built
export const squadOverlap = (lx0, lx1, lz0, lz1) => { if (!squadKit()) return false; const R = SQUAD_HALL.rect; return lx0 < R.lx1 && lx1 > R.lx0 && lz0 < R.lz1 && lz1 > R.lz0; };

// [Timothy] material library: the layer is projected in object space; merged into the world frame (phones) a building turned a quarter turn
// would swap the grain of its top faces (deck boards, roof tiles along the ridge), so flip their swap bit back (side faces keep it)
function libTurn(geo, m) {
  const U = geo.attributes.uv, N = geo.attributes.normal; if (!U || !N) return; const e = m.elements, quarter = Math.abs(e[2]) > Math.abs(e[0]);   // x axis mostly turned onto z
  if (!quarter) return;
  for (let i = 0; i < U.count; i++) { const ny = Math.abs(N.getY(i)); if (ny < Math.abs(N.getX(i)) || ny < Math.abs(N.getZ(i))) continue;
    const c = Math.floor(U.getX(i) * 32); if (c < 2) continue; U.setX(i, ((c ^ 1) + 0.5) / 32); }
}
// [Emerly] BANKSY: the coliseum entrance shops (#45 / #46, js/island/coliseum.js NEW_STORES, &colirent=1 only) = the same empty rent shop as the hill
// street (the R0 big shop model), placed again (cloned in buildHill). &colirent=0 = the old stone boxes. [Timothy v312] R0 is the Squad Hall now
// (never cloned onto another plot): the stores keep their stone boxes, and #46 (it overlaps the widened hall) is skipped (squadOverlap).
export const COLI_RENT_ON = BIG_SHOP_ON && !(Q && Q.get('colirent') === '0');
export function rentLot({ id, x, y, wz, yaw, addBox, addCirc }) {
  const L = COLI_RENT_ON && HILL_KIT && HILL_KIT.lots.R0; if (!L || !L.lods.length || L.kind === 'squad') return false;
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (bx, bz) => [x + bx * c + bz * s, wz - bx * s + bz * c];
  for (const q of L.colliders) { const [cx, cz] = at(q[1], q[2]); if (q[0] === 'c') addCirc(cx, cz, q[3]); else addBox(cx, cz, q[3], q[4], yaw); }
  HILL_PLACES.push({ key: 'R0', id, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, wz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)) });
  return true;
}
// [v335] meshopt-quantized attributes (normalized Int16 / Uint8) -> Float32 before baking a world matrix into them: the merged sign plates
// used to clamp to +-1 m at the frame origin (a merged mesh can't keep the node's dequantize scale)
function floatify(geo) {
  for (const k of ['position', 'normal', 'color', 'uv']) { const a = geo.attributes[k]; if (a && (a.normalized || !(a.array instanceof Float32Array) || a.isInterleavedBufferAttribute)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } }
  if (geo.attributes.color && geo.attributes.color.itemSize === 4) { const a = geo.attributes.color, f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } geo.setAttribute('color', new THREE.BufferAttribute(f, 3)); }
  return geo; }
// Vacant houses are closed shells. Terrain hollows at the back of a lot
// must not lower its front door below the paving. Fit the whole assembly
// before merging either LOD. Shops retain their authored walkable floors.
function fitHouse(lot, placement, roadY) {
  if (!lot.home || !roadY) return placement;
  const p=lot.empty.position, {opening}=lot.profile, e=placement.elements;
  let lift=0;
  // Both leaves and the bottom hinges are level, even on the crossfall.
  // Allow a 6 cm stone lip above the highest point under the entire sill.
  for(let i=0;i<=8;i++)for(const depth of [.16,.34,.52]){
    const x=p.x+(i/8-.5)*(opening+.10), z=p.z+depth;
    const road=roadY(e[0]*x+e[8]*z+e[12], e[2]*x+e[10]*z+e[14]);
    if(Number.isFinite(road)) lift=Math.max(lift,road+.06-(e[13]+p.y));
  }
  if(!lift)return placement;
  const fitted=placement.clone();
  fitted.elements[13]+=lift;
  return fitted;
}

// Stretch only the authored stone skirt down to its footing. Raising a
// whole shell on the hillside must not expose a gap on the downhill side.
// The house generator keeps every window, door, trim and triangle count.
function fitFoundation(lot, placement, fitted, terrainY) {
  if(!lot.home || !terrainY)return lot;
  const {home,empty}=lot, e=fitted.elements;
  const baseY=e[13]+empty.position.y-home.du*home.slope;
  let depth=home.base+Math.max(0,e[13]-placement.elements[13]);
  for(let j=0;j<=8;j++)for(let i=0;i<=8;i++){
    if(i&&i!==8&&j&&j!==8)continue;
    const x=home.offset+(i/8-.5)*(home.w+.064),z=(j/8-.5)*(home.d+.07);
    const y=terrainY(e[0]*x+e[8]*z+e[12],e[2]*x+e[10]*z+e[14]);
    if(Number.isFinite(y))depth=Math.max(depth,baseY-y+.24);
  }
  if(depth<=home.base+.001)return lot;
  const lods=lot.lods.map(lv=>{
    const g=lv.clone(true), mesh=g.children[0];
    mesh.geometry=houseGeometry({...home,base:depth},lv.name.endsWith('LOD1'));
    return g;
  });
  return {...lot,lods};
}

// the placed street (call after foot.js buildStreet): desktop one THREE.LOD per building; phones all LOD1 buildings merged (2 draw calls)
export function buildHill(roadY, terrainY) {
  const K = HILL_KIT; if (!K || !HILL_PLACES.length) return null;
  const root = new THREE.Group(); root.name = 'hill_street'; let tris = 0;
  const merge = { solid: [], glow: [] }, entries = [], seenEntries = [], signs = [], signObj = [], pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), mm = new THREE.Matrix4();
  const used = new Set(), owner = new Map();   // [v335] geo -> 'hill_<id>': BUILD MODE moves / deletes each building's vertices (+ its sign) inside the merged meshes
  for (const { key, m: placement, id } of HILL_PLACES) { let L = K.lots[key]; if (!L) continue;
    const m = id ? placement : fitHouse(L, placement, roadY);
    if(!id)L=fitFoundation(L,placement,m,terrainY);
    if (used.has(key)) { const sg = L.sign && L.sign.clone(), em = L.empty && L.empty.clone(); if (sg) sg.name = 'sign_' + (id || key); if (em) em.name = 'door_' + (id || key); L = { ...L, lods: L.lods.map(lv => lv.clone(true)), sign: sg, empty: em }; } used.add(key);   // [Emerly] a second placement of one model (coliseum rent shops)
    const g = new THREE.Group(); g.name = 'hill_' + (id || key); m.decompose(g.position, g.quaternion, g.scale); root.add(g);
    if (K.low) { g.updateMatrix(); L.lods[0].traverse(o => { if (!o.isMesh) return; o.updateMatrix(); mm.multiplyMatrices(g.matrix, o.matrix); const geo = o.geometry.clone();
        for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) geo.deleteAttribute(k);
        floatify(geo); geo.applyMatrix4(mm); libTurn(geo, mm); owner.set(geo, g.name); (o.material === K.mats.glow ? merge.glow : merge.solid).push(geo); }); }
    else { const lod = new THREE.LOD(); lod.name = 'hill_lod_' + key; L.lods.forEach((lv, i) => lod.addLevel(lv, i ? LOD_D : 0)); g.add(lod);
      L.lods[0].traverse(o => { if (o.isMesh) tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; }); }
    if (L.sign && SIGN_MERGE && !K.low) { g.updateMatrix(); L.sign.updateMatrix(); const geo = L.sign.geometry.clone(); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) geo.deleteAttribute(k);
      floatify(geo); geo.applyMatrix4(mm.multiplyMatrices(g.matrix, L.sign.matrix)); signs.push(geo); owner.set(geo, g.name); signObj.push([g, L.sign]); } // [perf3] the sign plates: one mesh, not one draw (+ shadow draw) each
    else if (L.sign) g.add(L.sign); if (L.empty) g.add(L.empty);
    const profile = HILL_DOOR_ART && !id && (L.profile || hillDoorProfile(key,L.empty?.position,L.colliders));
    if (profile) {
      const p = L.empty.position, e = m.elements;
      const floor = (x,z) => {
        const wx=e[0]*(p.x+x)+e[8]*(p.z+z)+e[12], wz=e[2]*(p.x+x)+e[10]*(p.z+z)+e[14];
        const doorY = e[13]+p.y+x*profile.slope;
        const ry = roadY?.(wx,wz);
        // Keep the apron flush on a changing grade. Shop floors blend over 22 cm.
        const t = L.home ? 1 : Math.min(1,z/.22);
        return Number.isFinite(ry) ? (doorY*(1-t) + ry*t) - e[13]-p.y : x*profile.slope;
      };
      let geo = dressHillDoor(profile,{sample:floor,small:K.low,house:!!L.home});
      geo.translate(p.x,p.y,p.z); geo.applyMatrix4(m);
      const n = geo.index?.count ?? geo.attributes.position.count;
      if (K.low && merge.solid.length && !merge.solid[0].index) { const a=geo.toNonIndexed(); geo.dispose(); geo=a; }
      owner.set(geo,g.name);
      if (K.low) merge.solid.push(geo); else entries.push(geo);
      seenEntries.push({ lot:key, triangles:n/3 });
    }
  }
  if (HILL_DOOR_ART && PET_REWORK_HILL && typeof roadY === 'function') {
    const S=PET_STORE, [wx,wz]=t2w(S.x1,S.door.lz);
    // This belongs to Hill Street paving, not the separately built / loaded Pet Store.
    // Match its flat sill first, then fade out to the existing cross-sloped sidewalk.
    let geo=dressHillDoor({lot:'pet',opening:S.door.w,boxWidth:S.door.w,kind:'pet'},
      {small:K.low,sample:(x,z)=>{
        const t=Math.min(1,z/.25), y=roadY(wx+x,wz+z);
        return Number.isFinite(y)?(y-S.floor)*t:0;
      }});
    geo.translate(wx,S.floor,wz);
    const tris=geo.index.count/3;
    if(K.low&&merge.solid.length&&!merge.solid[0].index){const a=geo.toNonIndexed();geo.dispose();geo=a;}
    if(K.low)merge.solid.push(geo);else entries.push(geo);
    seenEntries.push({lot:'pet',triangles:tris});
  }
  const ranges = {}, track = (list, name) => { let a = 0; for (const gg of list) { const n = gg.attributes.position.count, u = owner.get(gg); if (u) (ranges[u] ||= []).push([name, a, n]); a += n; } };
  if (entries.length) {
    const geo=mergeGeometries(entries,false);
    if (geo) { track(entries,'hill_street_entry_trim'); geo.computeBoundingSphere(); const mesh=new THREE.Mesh(geo,K.mats.solid);
      mesh.name='hill_street_entry_trim'; mesh.receiveShadow=true; root.add(mesh); tris+=geo.index.count/3; }
    entries.forEach(gg => gg.dispose());
  }
  if (signs.length) { let geo = null; try { geo = mergeGeometries(signs, false); } catch (e) { geo = null; } if (geo) track(signs, 'hill_signs_merged'); signs.forEach(gg => gg.dispose());
    if (geo) { geo.computeBoundingSphere(); const mesh = new THREE.Mesh(geo, K.mats.solid); mesh.name = 'hill_signs_merged'; mesh.castShadow = true; root.add(mesh); } else signObj.forEach(([gg, sg]) => gg.add(sg)); }
  if (K.low) for (const [k, list] of Object.entries(merge)) { if (!list.length) continue; const geo = mergeGeometries(list, false); if (geo) track(list, 'hill_street_merged_' + k); list.forEach(gg => gg.dispose()); if (!geo) continue; geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, K.mats[k]); mesh.name = 'hill_street_merged_' + k; root.add(mesh); tris += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3; }
  root.userData.tris = tris; root.userData.entries = seenEntries; root.userData.editRanges = ranges; void pos; void q; void sc;
  return root;
}

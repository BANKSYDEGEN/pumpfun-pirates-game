// [Emerly gunacc / v332] BANKSY t1747u: rich multi-part pirate-craft attachments on the held musket
// (frame: butt = origin, barrel +Z, muzzle = musketMuzzle(id)). Shared geos/materials → tiny draw cost.
import * as THREE from 'three';
import { toon } from '../toon.js';
import { musketMuzzle } from './swords.js';
import { smith, GOLD, LIGHT, BRONZE, IRON, IVORY, METAL, LEATHER, STONE, FIRE, BONE } from '../legendary/smith.js';
import { guns } from '../legendary/gunPatterns.js';

let M = null, built = null;
const init = () => {
  if (M) return;
  M = {
    brass: toon(0xc9a24a, null, { key: 'gunacc-brass' }),
    brassHot: toon(0xe8c76a, null, { key: 'gunacc-brass2', emissive: 0x3a2a00, emissiveIntensity: 0.18 }),
    steel: toon(0xcfd6de, null, { key: 'gunacc-steel' }),
    steelEdge: toon(0xe8eef4, null, { key: 'gunacc-steel2' }),
    iron: toon(0x3a3a40, null, { key: 'gunacc-iron' }),
    leather: toon(0x4a2e18, null, { key: 'gunacc-leather' }),
    leatherDk: toon(0x2a1a10, null, { key: 'gunacc-leather2' }),
    ivory: toon(0xe8dcc0, null, { key: 'gunacc-ivory' }),
    ivory2: toon(0xd4c4a0, null, { key: 'gunacc-ivory2' }),
    mahogany: toon(0x6b3a1e, null, { key: 'gunacc-mahog' }),
    glass: toon(0x3ecfb0, null, { key: 'gunacc-glass', emissive: 0x0a4a3a, emissiveIntensity: 0.55 }),
    glassR: toon(0x7ad0ff, null, { key: 'gunacc-glass2', emissive: 0x0a3050, emissiveIntensity: 0.45 }),
  };
  built = { scope: null, bayonet: null, stock: null, horn: null };
};

function grp() { const g = new THREE.Group(); g.userData.gunacc = true; return g; }
function add(g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.userData.gunacc = true; g.add(o); return o;
}

function makeScope() {
  const g = grp();
  // two iron clamp rings + risers straddling the barrel
  for (const z of [-0.12, 0.12]) {
    add(g, new THREE.TorusGeometry(0.032, 0.007, 6, 12), M.iron, 0, 0, z, Math.PI / 2, 0, 0);
    add(g, new THREE.BoxGeometry(0.018, 0.028, 0.014), M.iron, 0, 0.028, z);
  }
  // stepped 3-stage brass spyglass tube
  add(g, new THREE.CylinderGeometry(0.018, 0.022, 0.14, 10).rotateX(Math.PI / 2), M.brass, 0, 0.048, -0.02);
  add(g, new THREE.CylinderGeometry(0.022, 0.028, 0.12, 10).rotateX(Math.PI / 2), M.brassHot, 0, 0.048, 0.1);
  add(g, new THREE.CylinderGeometry(0.028, 0.034, 0.06, 10).rotateX(Math.PI / 2), M.brass, 0, 0.048, 0.19); // objective bell
  add(g, new THREE.TorusGeometry(0.036, 0.006, 5, 12), M.brassHot, 0, 0.048, 0.22, Math.PI / 2, 0, 0);
  // knurled eyepiece cuff + glass lenses
  add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10).rotateX(Math.PI / 2), M.brassHot, 0, 0.048, -0.1);
  add(g, new THREE.CircleGeometry(0.015, 10), M.glassR, 0, 0.048, -0.116);
  add(g, new THREE.CircleGeometry(0.026, 10), M.glass, 0, 0.048, 0.222);
  return g;
}

function makeBayonet() {
  const g = grp();
  // heavy iron muzzle socket collar
  add(g, new THREE.CylinderGeometry(0.038, 0.04, 0.08, 10).rotateX(Math.PI / 2), M.iron, 0, 0, 0);
  add(g, new THREE.TorusGeometry(0.042, 0.006, 5, 12), M.steel, 0, 0, 0.04, Math.PI / 2, 0, 0);
  // S-quillon crossguard
  add(g, new THREE.BoxGeometry(0.12, 0.014, 0.018), M.steel, 0, -0.01, 0.05);
  add(g, new THREE.SphereGeometry(0.012, 6, 4), M.steel, 0.06, -0.01, 0.05);
  add(g, new THREE.SphereGeometry(0.012, 6, 4), M.steel, -0.06, -0.01, 0.05);
  // offset shank below bore + tapered triangular blade
  add(g, new THREE.BoxGeometry(0.016, 0.02, 0.1), M.steel, 0, -0.028, 0.12);
  const blade = new THREE.ConeGeometry(0.018, 0.42, 3); blade.rotateX(Math.PI / 2);
  add(g, blade, M.steelEdge, 0, -0.032, 0.34);
  // bright edge bevel strip
  add(g, new THREE.BoxGeometry(0.004, 0.01, 0.36), M.steelEdge, 0.01, -0.032, 0.32);
  return g;
}

function makeStock() {
  const g = grp();
  // stitched oiled-leather cheek wrap around buttstock
  add(g, new THREE.BoxGeometry(0.075, 0.14, 0.1), M.leather, 0, 0.01, 0.04);
  add(g, new THREE.BoxGeometry(0.08, 0.04, 0.11), M.leatherDk, 0, 0.07, 0.04); // comb pad
  // lace ridges
  for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(0.082, 0.008, 0.01), M.leatherDk, 0, -0.04 + i * 0.04, 0.09);
  // brass tacks / rivets
  for (const [x, y] of [[0.03, 0.05], [-0.03, 0.05], [0.03, -0.02], [-0.03, -0.02], [0, 0.08]]) {
    add(g, new THREE.SphereGeometry(0.007, 5, 4), M.brass, x, y, 0.09);
  }
  // curved burnished brass buttplate + sling swivel
  add(g, new THREE.BoxGeometry(0.08, 0.15, 0.018), M.brassHot, 0, 0, -0.02, -0.15);
  add(g, new THREE.TorusGeometry(0.018, 0.004, 5, 10), M.brass, 0, -0.06, -0.01, Math.PI / 2, 0, 0);
  return g;
}

function makeHorn() {
  const g = grp();
  // multi-segment curved ivory horn (approximated with tapered cylinders angled)
  add(g, new THREE.CylinderGeometry(0.018, 0.028, 0.1, 8), M.ivory, 0.02, 0, -0.05, 0.4, 0, 0.5);
  add(g, new THREE.CylinderGeometry(0.028, 0.034, 0.09, 8), M.ivory2, 0.05, -0.02, 0.02, 0.55, 0, 0.35);
  add(g, new THREE.CylinderGeometry(0.034, 0.022, 0.08, 8), M.ivory, 0.07, -0.04, 0.08, 0.7, 0, 0.2);
  // mahogany end-cap finial + engraved brass band + pouring nozzle
  add(g, new THREE.SphereGeometry(0.022, 8, 6), M.mahogany, 0.01, 0.01, -0.1);
  add(g, new THREE.TorusGeometry(0.03, 0.005, 5, 10), M.brass, 0.05, -0.02, 0.02, 0.5, 0, 0.35);
  add(g, new THREE.CylinderGeometry(0.008, 0.014, 0.04, 6), M.brassHot, 0.08, -0.055, 0.12, 0.8, 0, 0.15);
  // leather sling straps
  add(g, new THREE.BoxGeometry(0.012, 0.008, 0.16), M.leatherDk, 0.01, 0.03, 0.02, 0.2, 0, 0.3);
  add(g, new THREE.BoxGeometry(0.012, 0.008, 0.14), M.leather, 0.03, -0.05, 0.04, -0.15, 0, 0.25);
  return g;
}

// Fittings reuse the same cached geometry and palette on every model.
export function styleFitting(o,id){
  if(!id)return o;
  const resize={
    deck:[1,.96,.76],lookout:[1,1,1.14],horizon:[1.06,1,1.32],
    pike:[.88,.94,1.17],hook:[1.18,1,.73],fang:[1.14,1.1,1.06],
    whaler:[1.08,1,1.14],walnut:[1,.96,.93],anchor:[1.14,1.04,1.26],
    runner:[.9,.93,.9],watch:[1,1,1.09],tempest:[1.08,1.08,1.18]
  }[id];
  if(resize)o.scale.set(...resize);
  if(!o.isGroup||!M)return o;
  const recolor=(from,to)=>o.children.forEach(p=>{if(p.material===M[from])p.material=M[to]});
  if(id==='lookout'||id==='anchor')recolor('brass','iron');
  if(id==='horizon'){recolor('iron','brassHot');recolor('glass','glassR');}
  if(id==='whaler')recolor('leather','ivory');
  if(id==='walnut')recolor('leather','mahogany');
  if(id==='anchor')recolor('leather','iron');
  if(id==='tempest'||id==='watch'){recolor('ivory',id==='watch'?'mahogany':'iron');recolor('ivory2','brassHot');}
  if(id==='fang')recolor('steel','brassHot');
  if(id==='hook'){recolor('steel','brass');o.children.slice(-2).forEach(p=>{p.position.y-=.022;p.rotation.x=.11;});}
  return o;
}
function cloneAcc(kind) {
  init();
  if (!built[kind]) {
    built[kind] = kind === 'scope' ? makeScope() : kind === 'bayonet' ? makeBayonet()
      : kind === 'stock' ? makeStock() : makeHorn();
  }
  return built[kind].clone(true);
}

// Mounts in the same engraved material as the heirloom. One shared geometry
// per accessory, profile and tier. Scope height clears fins and crest spines,
// the bayonet sits below the bore, and the leather heel leaves the gem exposed.
const seats = {
  blunder: { scopeZ:.526, rise:.089, drop:.135, heel:-.092, size:.113 },
  dragoon: { scopeZ:.657, rise:.079, drop:.075, heel:-.097, size:.109 },
  navy:    { scopeZ:.747, rise:.076, drop:.070, heel:-.082, size:.099 },
  bone:    { scopeZ:.708, rise:.124, drop:.084, heel:-.091, size:.113 }
};
const fitted = new Map();
function sight({turn,plate,low}, {rise}, {trim,glow,barrel}) {
  // Four telescoping brass tubes, with a fluted objective bell.
  const sides = low ? 8 : 14;
  const cuff = (z,r,w,color) => turn(0,z,0,[[-w,r*.8],[-w*.7,r],[w*.7,r],[w,r*.8]],color,METAL,sides);
  turn(0,0,0,[[-.112,0],[-.11,.023],[-.057,.022],[-.056,.019],[.074,.019],[.108,.024],[.161,.026],[.187,.033],[.206,.035],[.206,0]],barrel,METAL,sides);
  turn(0,0,0,[[-.081,.022],[-.072,.024],[.022,.024],[.027,.018]],trim,METAL,sides);
  turn(0,0,0,[[.087,.02],[.105,.025],[.161,.028],[.191,.035]],trim,METAL,sides);
  cuff(-.105,.027,.009,trim); cuff(-.017,.025,.004,LIGHT);
  cuff(.070,.023,.007,trim); cuff(.196,.038,.013,LIGHT);
  if(!low)for(const z of [-.041,-.03,.108,.127,.153])cuff(z,z<0?.025:.029,.0025,GOLD);
  for(const z of [-.075,.127]){
    plate([[-rise+.012,z-.029],[-rise+.012,z+.029],[-.021,z+.012],[-.019,z-.012]],.016,IRON,trim,.84);
    cuff(z,z<0?.028:.03,.008,IRON);
  }
  // Convex sea-glass ends, seated just inside their rims.
  turn(0,0,0,[[.206,.031],[.213,.019],[.214,0]],glow,STONE,sides);
  turn(0,0,0,[[-.115,.018],[-.118,0]],glow,STONE,sides);
}
function point({loft,plate,line,turn,low},seat,{trim,glow,barrel}) {
  // The shoe crosses the underside of the muzzle ring. The blade is offset
  // below it to keep the firing line open even on the widest bell.
  plate([[-.024,-.046],[.035,-.045],[.035,.02],[.016,.076],[-.056,.091],[-.057,.052]],.022,barrel,trim,.83);
  turn(-.017,0,0,[[-.04,0],[-.037,.022],[.052,.022],[.063,.012]],trim);
  plate([[-.089,.055],[-.063,.039],[.023,.05],[.033,.068],[-.07,.08]],.017,trim,LIGHT,.76);
  const profile=[[.059,-.032,.012],[.093,-.032,.027],[.138,-.032,.024],[.342,-.025,.017],[.417,-.017,.012],[.492,.001,.0001]];
  loft(profile.map(([z,x,r])=>[z,x,r,r,Math.min(.011,r)]),[0x9aadc8,0xe2eafa,0x8295a9,0x304256,0x909dac,0xf5f6ff]);
  for(const s of [-1,1]){
    if(!low)line([[-.032,.085,.011*s],[-.025,.342,.011*s],[-.015,.426,.009*s,.0002]],.0019,glow,FIRE,4);
    line([[-.019,-.022,.022*s,.006],[-.019,.021,.022*s,.006],[-.029,.056,.017*s,.003]],.005,LIGHT,METAL,5);
  }
}
function heel({turn,line,low}, {size:r}, {trim}) {
  const N = low ? 10 : 18;
  turn(0,0,0,[[-.03,0,0],[-.025,r*.9,.042],[-.015,r,.054],[.019,r,.054],[.033,r*.93,.048],[.035,0,0]],0x542619,LEATHER,N);
  for(const z of [-.015,.023]){
    turn(0,z,0,[[-.008,r*.94,.048],[-.006,r*1.022,.056],[.006,r*1.022,.056],[.008,r*.94,.048]],trim,METAL,N);
  }
  if(!low)for(const s of [-1,1])for(let j=-3;j<=3;j++){
    const x=j*r*.22,d=.054*Math.sqrt(1-(x/r)**2);
    line([[x-.004,-.009,d*s],[x+.004,.017,d*s]],.0021,LIGHT,METAL,4);
  }
}
function flask({curve,line,orb,low},seat,{trim}) {
  // One curved ivory powder horn on the outer side of the sling.
  curve([[.022,-.102,0,.008],[-.012,-.064,0,.018],[-.032,-.015,0,.027],[-.036,.045,0,.034],[-.021,.09,0,.037]],.016,IVORY,BONE,low?7:15);
  line([[.026,-.111,0,.006],[.012,-.091,0,.016],[.005,-.081,0,.014],[-.006,-.065,0,.016]],.011,trim);
  line([[-.028,.068,0,.036],[-.021,.089,0,.04],[-.017,.102,0,.036],[-.014,.108,0,.008]],.03,trim);
  line([[-.018,.096,0,.037],[-.016,.102,0,.037]],.037,IRON);
  for(const z of [-.064,.055]){
    const y=z<0?-.012:-.033;
    line([[y,z,0],[.016,z-.03,-.008],[.065,z-.022,-.034]],.007,BRONZE,LEATHER);
    orb(.063,z-.022,-.029,.01,.01,.006,trim,METAL,3);
    line([[y-.002,z-.006,0,z<0?.022:.036],[y+.002,z+.006,0,z<0?.022:.036]],.01,trim);
  }
}
const craft = {scope:sight,bayonet:point,stock:heel,horn:flask};
export function addRelicFittings(parent, weapon, acc, low=false) {
  const {base,muzzle} = weapon.userData;
  const seat = seats[base];
  if (!seat || !muzzle) return parent;
  function mount(slot, x, y, z) {
    const key = base + ':' + slot + ':' + Number(low);
    if (!fitted.has(key)) {
      const t = smith(low);
      craft[slot](t,seat,guns[base]);
      fitted.set(key,t.finish().rotateX(Math.PI/2));
    }
    const part = new THREE.Mesh(fitted.get(key),weapon.material);
    part.userData.gunacc = true;
    part.name = 'Fitted ' + slot;
    part.layers.mask = weapon.layers.mask;
    part.position.set(x,y,z);
    parent.add(part);
  }
  if(acc?.scope)mount('scope',0,muzzle[1]+seat.rise,seat.scopeZ);
  if(acc?.bayonet)mount('bayonet',0,muzzle[1]-seat.drop,muzzle[2]-.028);
  if(acc?.stock)mount('stock',0,seat.heel,.008);
  if(acc?.horn)mount('horn',.067,-.047,.47);
  return parent;
}

/** Attach fitted accessories onto musket mesh `m`. Returns `m`. */
export function accMeshes(m, acc, id) {
  const state = m.userData.forge;
  if (state?.muzzle) {
    const weapon = m.getObjectByName('legendaryMusketOrn');
    if (weapon) return addRelicFittings(m, weapon, acc, state.shell === undefined);
  }
  init();
  const mz = musketMuzzle(id), L = Math.max(0.6, mz.z || 1.38), y = mz.y || 0.06;
  if (acc?.scope) { const o = styleFitting(cloneAcc('scope'),acc.styles?.scope); o.position.set(0, y + 0.01, L * 0.55); m.add(o); }
  if (acc?.bayonet) { const o = styleFitting(cloneAcc('bayonet'),acc.styles?.bayonet); o.position.set(0, y - 0.01, L + 0.02); m.add(o); }
  if (acc?.stock) { const o = styleFitting(cloneAcc('stock'),acc.styles?.stock); o.position.set(0, -0.01, 0.02); m.add(o); }
  if (acc?.horn) { const o = styleFitting(cloneAcc('horn'),acc.styles?.horn); o.position.set(0.02, y - 0.06, L * 0.28); m.add(o); }
  return m;
}

/** Standalone attachment group for gearThumbs / shop cards (no musket parent). */
export function accThumbMesh(slot) {
  init();
  return cloneAcc(slot === 'scope' || slot === 'bayonet' || slot === 'stock' || slot === 'horn' ? slot : 'scope');
}

/** [weapon-sync] remove fitted accessories from musket mesh `m` (clones share geometry + materials: nothing to dispose). */
export function stripAccMeshes(m) {
  if (!m) return m;
  for (let i = m.children.length - 1; i >= 0; i--) if (m.children[i].userData?.gunacc) m.remove(m.children[i]);
  return m;
}

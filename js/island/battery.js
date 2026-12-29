// Cannon Hill. Town-local x runs along the quay, +z points to sea.
// The static stonework and foot contacts share the stair tread profile.
import { updatePillyGunCover } from './areas/pillyStronghold.js';
import { deckGun,gunDimensions } from '../navalGuns.js';
import { RAMP,rampY,hillWorks } from './batteryWorks.js';
export { RAMP,rampY,stairTreadAt,onTerrace,HILL_BOUNDS } from './batteryWorks.js';
import * as THREE from 'three';
import { M } from './kit.js';
import { gfxFlags } from '../phoneMode.js';
import * as CO from './coast.js';
import { BATTERY_KIT, buildBatteryStatic } from './plazaShops.js';   // [Timothy] Blender battery art + gun models (null = procedural)

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const BATTERY = { lx: 160, lz: 42, ring: 15, y: 21, deckR: 22, paveR: 20 };
export const FOOT = { lx0: 110, lx1: 122, lz0: -4, lz1: 4 };                    // flat paved apron at the ramp foot (RAMP.y0), off the quay's east end
export const LANDING = { lx0: 174, lx1: 186, lz0: -4, lz1: 20 };                // flat at BATTERY.y, joins the gun deck
const DECK_JOIN = [[180,8],[176,22],[169,30],[165,36]];
const DECK_JOIN_HW = 1.65;
function deckJoinDistance(lx,lz) {
  if (lx < 162 || lx > 184 || lz < 12 || lz > 39) return Infinity;
  let d = Infinity;
  for (let i=1;i<DECK_JOIN.length;i++) {
    const [ax,az]=DECK_JOIN[i-1],[bx,bz]=DECK_JOIN[i],dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((lx-ax)*dx+(lz-az)*dz)/(dx*dx+dz*dz)));
    d=Math.min(d,Math.hypot(lx-ax-t*dx,lz-az-t*dz));
  }
  return Math.max(0,d-DECK_JOIN_HW);
}
export const GUNS = Array.from({ length: 6 }, (_, i) => { const a = -0.75 + i * 0.3, B = BATTERY;
  return { i, a, lx: B.lx + Math.sin(a) * B.ring, lz: B.lz + Math.cos(a) * B.ring, slx: B.lx + Math.sin(a) * (B.ring - 3.1), slz: B.lz + Math.cos(a) * (B.ring - 3.1) }; });
// [cannon-hill] BANKSY "upgrade cannon hill, make the flag real pumpfun pirate flag" (= tools/plaza_blender/battery_blender.py MAST / GATE / MAG):
//   MAST  the signal mast at the deck centre (compass-rose medallion, octagonal plinth, yard + lanterns) flying the REAL PUMPFUN PIRATES flag
//         (assets/skull_transparent.png on black, the ships' / Hilltop Fort's art) as an animated cloth; fly = town direction the cloth streams
//   GATE  arched battery gate over the ramp head (piers on the parapet lines: the 8 m walk width is untouched)
//   MAG   stone powder magazine on the deck's harbour side, door facing in (props strip + sea-chart table in front)
export const MAST = { lx: 160, lz: 42, r: 1.8, top: 17.0, flag: [6.4, 4.2], fly: [-0.76, 0.65] };
export const GATE = { lx: 172.5, hw: 4.2, pw: 1.8, pd: 1.4 };
export const MAG = { a: -1.95, r: 16.5, w: 6.2, d: 4.6 };
const magAt = (x, y) => { const a = MAG.a, lx0 = BATTERY.lx + Math.sin(a) * MAG.r, lz0 = BATTERY.lz + Math.cos(a) * MAG.r;   // magazine-local (x along the arc, y in) -> town
  return [lx0 + x * Math.cos(a) - y * Math.sin(a), lz0 - x * Math.sin(a) - y * Math.cos(a)]; };
export const MAG_COLLIDERS = [{ box: magAt(0, 0), w: MAG.w + 0.5, d: MAG.d + 0.5 }, { box: magAt(0, MAG.d / 2 + 0.85), w: MAG.w + 0.1, d: 1.7 }, { circ: magAt(2.0, MAG.d / 2 + 2.05), r: 0.95 }];
export const AIM = { yaw: 0.5, pitch: [0.03, 0.45], rest: 0.1, reload: 5 };    // [v171] live shots: up to 0.45 rad (long range), 5 s reload    // radians either side of the embrasure; elevation range

const rectD = (lx, lz, R) => Math.hypot(Math.max(R.lx0 - lx, 0, lx - R.lx1), Math.max(R.lz0 - lz, 0, lz - R.lz1));
const near = (lx, lz) => lx > 96 && lx < 214 && lz > -24 && lz < 80;
// terrain stamp (foot.js coastH): gun deck + landing flat at BATTERY.y, the ramp a straight grade; 4.5-5 m feathers into the hill
export function ground(lx, lz, h) {
  if (!near(lx, lz)) return h;
  const B = BATTERY, d = Math.min(Math.max(0, Math.hypot(lx - B.lx, lz - B.lz) - B.deckR), rectD(lx, lz, LANDING));
  if (d < 5) { const w = 1 - sm(0, 5, d); h = h * (1 - w) + B.y * w; }
  // Flatten the whole turning pad including both edges of the diagonal
  // connection. Keep the apron out of the shipping channel.
  if (deckJoinDistance(lx,lz)<3.2) h=B.y;
  // The rear terrace meets the artillery platform along both shoulders.
  // Keep its entire bearing surface level on the 4 m terrain grid. The
  // next row (z=4) belongs to the stair and retains its authored grade.
  const df = rectD(lx, lz, FOOT); if (df < 4.5) { const w = 1 - sm(0, 4.5, df); h = h * (1 - w) + RAMP.y0 * w; }
  const dr = rectD(lx, lz, RAMP); if (dr < 4.5) { const w = 1 - sm(0, 4.5, dr); h = h * (1 - w) + rampY(lx) * w; }
  if(lz>=8 && lx>=138 && lx<=186 && lz<=48)return B.y;
  // Reserve a pocket for the risers. The four-metre lattice under a
  // landing can otherwise cut across its two slope changes.
  if (dr<.001 && lx>122.01 && lx<=174.001) h-=.64;
  return h;
}
// cobble paint weight (foot.js colorAt / splatAt): ramp, landing, gun deck
const crown = {lx0:135,lx1:190,lz0:5,lz1:49};
export function pave(lx, lz) {
  if (!near(lx, lz)) return 0;
  const d = Math.min(rectD(lx,lz,crown),rectD(lx, lz, RAMP), rectD(lx, lz, FOOT), rectD(lx, lz, LANDING), deckJoinDistance(lx,lz), Math.max(0, Math.hypot(lx - BATTERY.lx, lz - BATTERY.lz) - (BATTERY.deckR+2)));
  return 1 - sm(0.5, 2.5, d);
}
// foliage (foot.js foliageSpots): 2 = nothing at all (path + deck), 1 = no trees / palms / ferns (cliff rocks on the faces stay)
export function clearAt(lx, lz) {
  if (!near(lx, lz)) return 0;
  const r = Math.hypot(lx - BATTERY.lx, lz - BATTERY.lz);
  if (rectD(lx,lz,crown)<2.5 || r < BATTERY.deckR + 2 || rectD(lx, lz, RAMP) < 7 || rectD(lx, lz, FOOT) < 5 || rectD(lx, lz, LANDING) < 7) return 2;
  return r < 40 || rectD(lx, lz, RAMP) < 14 || rectD(lx, lz, LANDING) < 14 ? 1 : 0;   // no trees / palms anywhere round the guns or over the ramp
}

// Dressed signal-gate stonework, weathered painted plaques and ramp mile bands.
function buildSignalGate({ k, W, box, T }) {
  const yaw0 = CO.t2wYaw(0);
  const ochre = 0xbd9661, limestone = 0xcbb395, worn = 0xac9378;
  const gateY = rampY(GATE.lx);
  const put = (lx, y, lz, dx, dy, dz, color, mat) => {
    const [x, z] = T(lx, lz); W(k, box(dx, dy, dz), color, mat, M(x, y, z, yaw0), false);
  };

  // The new trim stays on the pier / attic, above the old opening and out of the approach.
  for (const face of [-1, 1]) {
    const lx = GATE.lx + face * (GATE.pw * 0.5 + 0.052);
    for (const pier of [-1, 1]) {
      const z = pier * (GATE.hw + GATE.pd * 0.5);
      put(lx, gateY + 3.85, z, 0.16, 0.54, 1.35, limestone, 11);
      put(lx, gateY + 4.23, z, 0.20, 0.18, 1.45, ochre, 11);
      for (let h = 0; h < 4; h++)
        put(lx, gateY + 1.05 + 0.55 * h, z, 0.12, 0.42, 0.74 + (h & 1) * 0.3, h & 1 ? worn : limestone, 11);
    }
  }
}

// Routes are laid over the authored walk surfaces, not new ramps or colliders.
// Shared Plaza fork: uphill to the gun deck, out along the mole to the lighthouse.
export const BATTERY_PLAZA_LINK = [[94,2.6],[100,2.6],[104,2.6],[107.8,2.4],[110,0]];
export const BATTERY_LIGHTHOUSE_LINK = [[107.8,2.4],[108,6.3],[108,12],[108,24]];
export const BATTERY_GUIDE = [[FOOT.lx0, 0], [RAMP.lx0, 0], [LANDING.lx0, 0], ...DECK_JOIN];
export const BATTERY_CONCOURSE_R = 8.0;
export function batteryConcourse(a, r = BATTERY_CONCOURSE_R) {
  return [BATTERY.lx + Math.sin(a) * r, BATTERY.lz + Math.cos(a) * r];
}
function buildBatteryWaymarks({ k, W, T, H, walkY = H, plazaLink = false }) {
  const pts = [];
  const tri = (a, b, c, lift = 0.038) => {
    const dy = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
    for (const q of dy >= 0 ? [a, b, c] : [a, c, b]) {
      const [x, z] = T(q[0], q[1]); pts.push(x, walkY(x, z) + lift, z);
    }
  };
  const quad = (a, b, c, d, lift) => { tri(a, b, c, lift); tri(a, c, d, lift); };
  const flush = (color, mat = 0) => {
    if (!pts.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    pts.length = 0; g.computeVertexNormals();
    W(k, g, color, mat, M(), false);
  };
  // Brass route strips follow a common mitre at every turn. Keep the
  // threshold and the three-way fork clear instead of crossing the bands.
  function lane(path,width,trimStart=0,trimEnd=0) {
    const segments=path.slice(1).map(([x,z],i)=>{
      const dx=x-path[i][0], dz=z-path[i][1], length=Math.hypot(dx,dz);
      return {dx:dx/length,dz:dz/length,length};
    });
    const mitres=path.map(([x,z],i)=>{
      const a=segments[Math.max(0,i-1)], b=segments[Math.min(i,segments.length-1)];
      const scale=1/(1+a.dx*b.dx+a.dz*b.dz);
      return distance=>[x-(a.dz+b.dz)*distance*scale,z+(a.dx+b.dx)*distance*scale];
    });
    for(let i=0;i<segments.length;++i){
      const {dx,dz,length}=segments[i];
      const start=i===0?trimStart:0, end=i===segments.length-1?trimEnd:0;
      const n=Math.ceil((length-start-end)/2);
      for(const side of [-1,1]){
        function edge(distance) {
          const [x,z]=mitres[i](distance*side), [u,v]=mitres[i+1](distance*side);
          return t=>[x+start*dx+(u-x-(start+end)*dx)*t,z+start*dz+(v-z-(start+end)*dz)*t];
        }
        const inner=edge(width),outer=edge(width+.22);
        for(let j=0;j<n;++j)quad(inner(j/n),outer(j/n),outer((j+1)/n),inner((j+1)/n));
      }
    }
  }
  // Trace the shoulder of the paved connection between the Blender landing and circular deck.
  // The two halves share a centre line and closely sample the same walk surface.
  const shoulders = DECK_JOIN.map(([x,z],i) => {
    const [ax,az]=DECK_JOIN[Math.max(0,i-1)], [bx,bz]=DECK_JOIN[Math.min(i+1,DECK_JOIN.length-1)];
    const l=Math.hypot(bx-ax,bz-az);
    return [(az-bz)/l*DECK_JOIN_HW,(bx-ax)/l*DECK_JOIN_HW];
  });
  for(let i=1;i<DECK_JOIN.length;i++){
    const a=DECK_JOIN[i-1],b=DECK_JOIN[i],u=shoulders[i-1],v=shoulders[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2.6);
    const sample=(t,k)=>[a[0]+(b[0]-a[0])*t+k*(u[0]+(v[0]-u[0])*t),a[1]+(b[1]-a[1])*t+k*(u[1]+(v[1]-u[1])*t)];
    for(let j=0;j<n;j++)for(const k of [-1,0])quad(sample(j/n,k),sample(j/n,k+1),sample((j+1)/n,k+1),sample((j+1)/n,k),.025);
  }
  flush(0xc5b69d,11);
  if (plazaLink) {
    lane(BATTERY_PLAZA_LINK.slice(0,-1),.82,0,1.45);
    // Match the breaks at the ends of the sheared mole slab.
    const [fork,bend,,end]=BATTERY_LIGHTHOUSE_LINK;
    const seam=[CO.MOLE.lx,CO.MOLE_JOIN.lz1];
    lane([fork,bend,seam],.82,1.45,.012);
    lane([seam,[CO.MOLE.lx,CO.MOLE_RUN.lzFlat],end],.82,.012);
  }
  lane(BATTERY_GUIDE.slice(0,2),1.16);
  // The upper brass edges follow the actual walk in promenade().
  // One continuous stone promenade around the signal mast, with six spokes terminating
  // at the existing stand points, not across carriage or powder-magazine footprints.
  for (let i=0;i<32;i++) {
    const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
    quad(batteryConcourse(a,7.35),batteryConcourse(a,8.65),batteryConcourse(b,8.65),batteryConcourse(b,7.35));
  }
  flush(0xc6ac83, 11);
  for(const gun of GUNS){
    const dx=Math.sin(gun.a),dz=Math.cos(gun.a);
    const p=(r,k)=>[BATTERY.lx+dx*r-dz*k,BATTERY.lz+dz*r+dx*k];
    quad(p(8.69,-.38),p(8.69,.38),p(12.0,.38),p(12.0,-.38));
  }
  flush(0xb99c74, 11);
  const tick=(x,z,dx,dz,len,wid)=>{
    const p=(a,b)=>[x+dx*a-dz*b,z+dz*a+dx*b];
    quad(p(-len,-wid),p(len,-wid),p(len,wid),p(-len,wid),0.045);
  };
  // One brass mark at each end of the ascent.
  for(const x of [RAMP.lx0-1.5,LANDING.lx0+1])tick(x,0,1,0,.31,.075);
  for(const gun of GUNS){
    const dx=Math.sin(gun.a),dz=Math.cos(gun.a);
    tick(gun.slx-dx*.91,gun.slz-dz*.91,dx,dz,.14,.78);
    tick(gun.slx+dz*.72,gun.slz-dx*.72,dx,dz,.45,.075);
    tick(gun.slx-dz*.72,gun.slz+dx*.72,dx,dz,.45,.075);
  }
  flush(0xd4ab68);
}

// static art + colliders, merged into the coast kit (0 extra draw calls). o = foot.js buildCoast helpers
export function buildArt(o) {
  const { k, box, cyl, T, H, addBox, addCirc, retireRockCirc, torchPost, F, C } = o, yaw0 = CO.t2wYaw(0), B = BATTERY;
  // Ultra-only: same coast batch/materials, no new render passes, colliders or Low geometry.
  if (gfxFlags.ultra && BATTERY_KIT) k.detail('signal_gate_stonework', () => buildSignalGate(o));
  k.detail('brass_battery', () => buildBatteryWaymarks(o));
  const KB = BATTERY_KIT, W = KB ? () => {} : o.W;   // [Timothy] Blender art loaded: draw nothing procedural, keep every collider + the lamps
  { const [x, z] = T(MAST.lx, MAST.lz); addCirc(x, z, MAST.r); W(k, cyl(1.6, 1.7, 0.9, 8), C.STONE_D, 11, M(x, B.y + 0.45, z)); }   // [cannon-hill] signal-mast plinth (mast + flag: createGuns)
  // [cannon-hill] gatehouse piers (on the ramp parapet lines) + powder magazine, its props strip and chart table; ramp-foot bollards
  for (const s of [-1, 1]) { const [x, z] = T(GATE.lx, s * (GATE.hw + GATE.pd / 2)); addBox(x, z, GATE.pw, GATE.pd, yaw0); W(k, box(GATE.pw, 7, GATE.pd), C.STONE, 11, M(x, rampY(GATE.lx) + 1.5, z, yaw0)); }
  for (const c of MAG_COLLIDERS) { const [x, z] = T(...(c.box || c.circ)); if (c.box) addBox(x, z, c.w, c.d, CO.t2wYaw(MAG.a)); else addCirc(x, z, c.r); }
  { const [x, z] = T(...magAt(0, 0)); W(k, box(MAG.w, 3.2, MAG.d), C.STONE, 11, M(x, B.y + 1.6, z, CO.t2wYaw(MAG.a))); }
  for (const s of [-1, 1]) addCirc(...T(FOOT.lx0 + 0.5, s * 4.6), 0.4);
  if (KB?.rocks) for (const [lx, lz, r] of KB.rocks) addCirc(...T(lx, lz), r);
  if (KB?.retiredRocks && retireRockCirc) for (const [lx, lz] of KB.retiredRocks) retireRockCirc(...T(lx,lz));
  // a wall piece centred on (lx, lz), long axis along town lx (len) or lz (alongZ), top at y, 7 m deep into the ground
  const wall = (lx, lz, len, top, alongZ = false, th = 0.8, col = C.STONE) => { const [x, z] = T(lx, lz), hgt = 8;
    W(k, box(alongZ ? th : len, hgt, alongZ ? len : th), col, 11, M(x, top - hgt / 2, z, yaw0));
    W(k, box(alongZ ? th + 0.2 : len + 0.04, 0.22, alongZ ? len + 0.04 : th + 0.2), C.STONE_D, 11, M(x, top + 0.08, z, yaw0), false);   // coping
    addBox(x, z, alongZ ? th : len, alongZ ? len : th, yaw0); };
  // ramp: parapet walls both sides (stepped 3 m pieces following the grade), lamps at the foot, halfway and the top
  for (let lx = RAMP.lx0 + 1.5; lx < RAMP.lx1; lx += 3) { const y = rampY(lx) + 1.0; wall(lx, RAMP.lz0 - 0.4, 3.02, y); wall(lx, RAMP.lz1 + 0.4, 3.02, y); }
  // landing: parapet on the open south + east sides
  for (let lx = LANDING.lx0 + 1.5; lx < LANDING.lx1 + 0.8; lx += 3) wall(lx, LANDING.lz0 - 0.4, 3.02, B.y + 1.0);
  for (let lz = LANDING.lz0 + 1.5; lz < LANDING.lz1 - 4; lz += 3) wall(LANDING.lx1 + 0.4, lz, 3.02, B.y + 1.0, true);
  // gun deck: parapet arc round the seaward rim, low in front of each gun (embrasure), a little higher between them
  for (let a = -1.05; a <= 1.051; a += 0.15) { const g = GUNS.some(q => Math.abs(q.a - a) < 0.08), r = 19.4, [x, z] = T(B.lx + Math.sin(a) * r, B.lz + Math.cos(a) * r), top = B.y + (g ? .09 : .23);
    W(k, box(3.2, 8, 1.2), C.STONE, 11, M(x, top - 4, z, CO.t2wYaw(a))); W(k, box(3.3, 0.22, 1.4), C.STONE_D, 11, M(x, top + 0.08, z, CO.t2wYaw(a)), false);
    addBox(x, z, 3.2, 1.2, CO.t2wYaw(a)); }
  // shot piles + powder kegs beside each gun; the guns' own carriages are solid (createGuns draws them)
  for (const q of GUNS) { const side = q.a < 0 ? -1 : 1, px = Math.cos(q.a) * side, pz = -Math.sin(q.a) * side;
    const [bx, bz] = T(B.lx + 15*Math.sin(q.a) + px * 2.4 - Math.sin(q.a) * 1.2, B.lz + 15*Math.cos(q.a) + pz * 2.4 - Math.cos(q.a) * 1.2), y = B.y;
    for (const [dx, dy, dz] of [[-0.3, 0.2, -0.3], [0.3, 0.2, -0.3], [-0.3, 0.2, 0.3], [0.3, 0.2, 0.3], [0, 0.62, 0]]) W(k, new THREE.SphereGeometry(0.24, 8, 6), C.IRON, 0, M(bx + dx, y + dy, bz + dz), false);
    const [kx, kz] = T(B.lx + 15*Math.sin(q.a) + px * 2.4 - Math.sin(q.a) * 3.2, B.lz + 15*Math.cos(q.a) + pz * 2.4 - Math.cos(q.a) * 3.2);
    W(k, cyl(0.42, 0.42, 0.95, 10), C.WOOD, 2, M(kx, y + 0.47, kz)); W(k, cyl(0.44, 0.44, 0.08, 10), C.IRON, 0, M(kx, y + 0.75, kz), false);
    addCirc(bx, bz, 0.55); addCirc(kx, kz, 0.5);
    const [gx, gz] = T(q.lx, q.lz); addCirc(gx, gz, 1.45);
    // [collisions] one rounded footprint per gun station (gun -> shot pile -> keg): the gaps between them were narrower than you
    // (V-notches you stuck in); bridge circles close them so you slide round the whole group
    addCirc((gx + bx) / 2, (gz + bz) / 2, 0.75); addCirc((bx + kx) / 2, (bz + kz) / 2, 0.5); }
  // lamps ([cannon-hill] + 2 more along the ramp's north parapet)
  for (const [lx, lz, y] of [[RAMP.lx0 - 0.6, RAMP.lz0 - 0.4, RAMP.y0], [RAMP.lx0 - 0.6, RAMP.lz1 + 0.4, RAMP.y0], [(RAMP.lx0 + RAMP.lx1) / 2, RAMP.lz0 - 0.4, rampY((RAMP.lx0 + RAMP.lx1) / 2) + 1.1],
    [LANDING.lx0 + 1, LANDING.lz0 - 0.4, B.y + 1.1], [B.lx, B.lz - 14, B.y], [135.5, RAMP.lz1 + 0.4, rampY(135.5) + 1.1], [161.5, RAMP.lz1 + 0.4, rampY(161.5) + 1.1]]) { const [x, z] = T(lx, lz); torchPost(k, F, x, y === null ? H(x, z) : y, z); }
}

// Reuse the ship casting with identical old station and muzzle geometry.
// The stock cannon range, aim response, reload and network payload remain in dock/battery.
export function createGuns(root,MATS,OUT,low,roof=[],island=[]){
  const model=deckGun(gunDimensions(1.18,1,.61,.505),!!low,true,true);
  const tip=2.45,pivotY=1.2,pivotZ=.15;
  const size=new THREE.Vector3(tip/model.tip,pivotY/model.axis,pivotY/model.axis);
  const [cx,cz]=CO.t2w(BATTERY.lx,BATTERY.lz);
  const st=buildBatteryStatic(new THREE.Vector3(cx,0,cz),CO.t2wYaw(0));
  if(st)root.add(st);
  const works=hillWorks(low,GUNS,[[174,0],[177.57,0],[180,2.5],...DECK_JOIN],true);
  const [ox,oz]=CO.t2w(0,0);works.position.set(ox,0,oz);works.rotation.y=CO.t2wYaw(0);
  root.add(works,buildPfpFlag(low,!st));
  function batch(geometry,name,count,x,y,z,r){
    const m=new THREE.InstancedMesh(geometry,model.material,count);
    m.name=name;m.castShadow=m.receiveShadow=!low;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.boundingSphere=new THREE.Sphere(new THREE.Vector3(x,y,z),r);
    root.add(m);return m;
  }
  const trucks=batch(model.geometry,'battery_carriage',GUNS.length,cx,BATTERY.y,cz,24);
  const barrel=batch(model.barrel,'battery_barrel',GUNS.length,cx,BATTERY.y,cz,24);
  // Enclose every station including the outward barrel tip. The first
  // carriage is now a full fort width away from the far battery.
  const bounds=new THREE.Box3(),mid=new THREE.Vector3();
  for(const q of roof)bounds.expandByPoint(new THREE.Vector3(q.x,q.y,q.z));
  bounds.getCenter(mid);
  const radius=mid.distanceTo(bounds.max)+4;
  const roofBatch=roof.length ? [
    batch(model.geometry,'fort_battery_carriage',roof.length,mid.x,mid.y,mid.z,radius),
    batch(model.barrel,'fort_battery_barrel',roof.length,mid.x,mid.y,mid.z,radius),
  ] : [];
  const guns=GUNS.map(q=>{
    const [x,z]=CO.t2w(q.lx,q.lz),[sx,sz]=CO.t2w(q.slx,q.slz),rest=CO.t2wYaw(q.a);
    return {...q,x,y:BATTERY.y,z,sx,sz,rest,yaw:rest,pitch:AIM.rest,recoil:0,ty:rest,tp:AIM.rest,cool:0};
  });
  guns.push(...roof.map(q=>({...q,yaw:q.rest,pitch:AIM.rest,recoil:0,ty:q.rest,tp:AIM.rest,cool:0})));
  // Separate instancing bounds keep island guns independent of Crown Citadel LOD.
  // Existing hill and citadel IDs retain their previous network indices.
  const islandBatch=[];
  const firstIsland=guns.length;
  if(island.length){
    bounds.makeEmpty();
    for(const q of island){
      bounds.expandByPoint(new THREE.Vector3(q.x,q.y,q.z));
      guns.push({...q,i:guns.length,yaw:q.rest,pitch:AIM.rest,recoil:0,ty:q.rest,tp:AIM.rest,cool:0});
    }
    bounds.getCenter(mid);const r=mid.distanceTo(bounds.max)+4;
    islandBatch.push(batch(model.geometry,'pilly_battery_carriage',island.length,mid.x,mid.y,mid.z,r),
      batch(model.barrel,'pilly_battery_barrel',island.length,mid.x,mid.y,mid.z,r));
  }
  if(island.length)model.barrel.computeBoundingBox();
  const base=new THREE.Matrix4(),tube=new THREE.Matrix4(),turn=new THREE.Matrix4();
  function pose(g){
    const sy=Math.sin(g.yaw),cy=Math.cos(g.yaw),z=pivotZ-g.recoil*.9;
    base.makeRotationY(g.yaw-Math.PI/2).setPosition(g.x+sy*z,g.y,g.z+cy*z);
    tube.copy(base);tube.elements[13]+=pivotY;
    tube.multiply(turn.makeRotationZ(g.pitch)).scale(size);
    const a=g.pilly?islandBatch[0]:g.roof?roofBatch[0]:trucks;
    const b=g.pilly?islandBatch[1]:g.roof?roofBatch[1]:barrel;
    const i=g.pilly?g.i-firstIsland:g.roof?g.i-GUNS.length:g.i;
    a.setMatrixAt(i,base.scale(size));b.setMatrixAt(i,tube);
    if(g.pilly)updatePillyGunCover(g,tube,model.barrel.boundingBox);
    a.instanceMatrix.needsUpdate=b.instanceMatrix.needsUpdate=true;
  }
  function muzzle(g,outP,outD){
    const s=Math.sin(g.yaw),c=Math.cos(g.yaw),cp=Math.cos(g.pitch);
    outD.set(s*cp,Math.sin(g.pitch),c*cp);
    return outP.set(g.x+pivotZ*s,g.y+pivotY,g.z+pivotZ*c).addScaledVector(outD,tip);
  }
  function update(dt){
    for(const g of guns){
      const r0=g.recoil;g.recoil=Math.max(0,g.recoil-dt*1.6);
      let dy=g.ty-g.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));const k=Math.min(1,dt*4),oy=g.yaw,op=g.pitch;
      g.yaw+=dy*k;g.pitch+=(g.tp-g.pitch)*k;g.cool=Math.max(0,g.cool-dt);
      if(r0!==g.recoil||Math.abs(oy-g.yaw)>1e-5||Math.abs(op-g.pitch)>1e-5)pose(g);
    }
  }
  guns.forEach(pose);
  return {guns,meshes:[trucks,barrel,...roofBatch,...islandBatch],roofBatch,islandBatch,update,muzzle,pose};
}

// ---- [cannon-hill] the REAL PUMPFUN PIRATES flag (BANKSY "make the flag real pumpfun pirate flag"): the project's Jolly Roger
// (assets/skull_transparent.png composited on pirate black, the same art as the ships' flags + Hilltop Fort's pfpFlagMaterial) as a waving
// cloth. Both single-sided meshes share the same waving attributes; the back has reversed triangle winding and a u-flipped texture. The skull reads upright and un-mirrored
// from both sides. A plain black cloth until the image loads (and in node, where there is no Image / document).
export const PFP_FLAG_SRC = 'assets/skull_transparent.png';
let FLAG_MATS = null;
export function pfpFlagMats() {
  if (FLAG_MATS) return FLAG_MATS;
  const front = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.FrontSide }); front.name = 'battery_pfp_flag';
  const back = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.FrontSide }); back.name = 'battery_pfp_flag_back';
  FLAG_MATS = { front, back, ready: false };
  if (typeof document !== 'undefined' && typeof Image !== 'undefined' && typeof document.createElement === 'function') {
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 672; const g = c.getContext && c.getContext('2d'); if (!g) return;
      g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, 1024, 672);
      g.globalAlpha = 0.06; g.fillStyle = '#ffffff'; for (let y = 0; y < 672; y += 6) g.fillRect(0, y, 1024, 2); g.globalAlpha = 1;   // faint weave
      g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, 40, 672);   // hoist tape
      const sc = Math.min(1024 * 0.78 / img.width, 672 * 0.86 / img.height), w = img.width * sc, h = img.height * sc; g.drawImage(img, 20 + (1024 - w) / 2, (672 - h) / 2, w, h);
      const tf = new THREE.CanvasTexture(c); tf.colorSpace = THREE.SRGBColorSpace; tf.anisotropy = 8;
      const tb = tf.clone(); tb.wrapS = THREE.RepeatWrapping; tb.repeat.x = -1; tb.offset.x = 1; tb.needsUpdate = true;
      front.map = tf; back.map = tb; for (const m of [front, back]) { m.color.set(0xffffff); m.needsUpdate = true; } FLAG_MATS.ready = true; };
    img.src = PFP_FLAG_SRC; }
  return FLAG_MATS;
}
// the mast flag (cloth waves in onBeforeRender: only while drawn) + a skull plaque on each face of the gate's keystone
export function buildPfpFlag(low, withPole = false) {
  const g = new THREE.Group(); g.name = 'battery_pfp_flag'; const F = pfpFlagMats(), [FW, FH] = MAST.flag, B = BATTERY;
  const geo = new THREE.PlaneGeometry(FW, FH, low ? 12 : 24, low ? 6 : 12); geo.translate(FW / 2, 0, 0);
  const base = Float32Array.from(geo.attributes.position.array); geo.computeBoundingSphere(); geo.boundingSphere.radius += 1.2;
  const cloth = new THREE.Group(); cloth.name = 'battery_pfp_flag_cloth';
  const [mx, mz] = CO.t2w(MAST.lx, MAST.lz), [ax, az] = CO.t2w(MAST.lx + MAST.fly[0], MAST.lz + MAST.fly[1]), yaw = Math.atan2(-(az - mz), ax - mx);
  cloth.position.set(mx, B.y + MAST.top - 0.4 - FH / 2, mz); cloth.rotation.y = yaw;
  // Reversed winding, not a distinct BackSide shader. Both sides keep the
  // same attribute buffers; the existing wave updates the two faces at once.
  // The already scheduled back-face prime can now cover the front as well.
  const reverse=new THREE.BufferGeometry();
  for(const [name,attribute] of Object.entries(geo.attributes))reverse.setAttribute(name,attribute);
  const index=geo.index.array.slice();
  for(let i=0;i<index.length;i+=3){const t=index[i+1];index[i+1]=index[i+2];index[i+2]=t;}
  reverse.setIndex(new THREE.BufferAttribute(index,1));reverse.boundingSphere=geo.boundingSphere.clone();
  const fm = new THREE.Mesh(geo, F.front), bm = new THREE.Mesh(reverse, F.back); fm.name = 'battery_pfp_flag_front'; bm.name = 'battery_pfp_flag_back';
  fm.position.x = bm.position.x = 0.22; fm.castShadow = bm.castShadow = !low; cloth.add(fm, bm);
  const pos = geo.attributes.position; let last = -1;
  const wave = (t) => { for (let i = 0; i < pos.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], u = Math.max(0, x / FW);
      pos.array[i * 3 + 2] = (Math.sin(u * 7.0 - t * 5.2 + y * 0.35) * 0.34 + Math.sin(u * 13.0 - t * 8.1) * 0.07) * Math.pow(u, 1.15);
      pos.array[i * 3 + 1] = y - 0.18 * u * u + Math.sin(u * 5.0 - t * 4.0) * 0.05 * u; }
    pos.needsUpdate = true; cloth.rotation.y = yaw + Math.sin(t * 0.7) * 0.08; };
  fm.onBeforeRender = () => { const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; if (t === last) return; last = t; wave(t); };
  g.userData.wave = wave; wave(0); g.add(cloth);
  if (withPole) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, MAST.top, 10), new THREE.MeshLambertMaterial({ color: 0x5e3b20 })); pole.position.set(mx, B.y + MAST.top / 2, mz); g.add(pole); }   // procedural fallback
  const pg = new THREE.PlaneGeometry(1.5, 1.0), yG = rampY(GATE.lx) + 5.36;
  for (const s of [-1, 1]) { const [px, pz] = CO.t2w(GATE.lx + s * 0.93, 0), [qx, qz] = CO.t2w(GATE.lx + s * 1.93, 0), p = new THREE.Mesh(pg, F.front);
    p.name = 'battery_gate_plaque'; p.position.set(px, yG, pz); p.rotation.y = Math.atan2(qx - px, qz - pz); g.add(p); }
  return g;
}

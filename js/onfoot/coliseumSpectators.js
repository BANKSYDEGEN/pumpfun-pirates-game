// Read-only seat assignment, using on-foot positions the client already receives.
import * as THREE from 'three';
import * as COLISEUM from '../island/coliseum.js';
import { w2t } from '../island/coast.js';

export const CAPTAINS_IN_STANDS = 8;
export const CREW_PER_BENCH = 3;
const stableIndex = id => {
  let h=2166136261;
  for (let i=0;i<id.length;i++) h=Math.imul(h^id.charCodeAt(i),16777619);
  return (h>>>0)%CAPTAINS_IN_STANDS;
};
export function spectatorSlots(ids) {
  const used=new Set(), slots=new Map();
  for (const id of [...new Set(ids)].sort()) {
    const start=stableIndex(id);
    for (let i=0;i<CAPTAINS_IN_STANDS;i++) {
      const q=(start+i)%CAPTAINS_IN_STANDS;
      if (!used.has(q)) { used.add(q); slots.set(id,q); break; }
    }
  }
  return slots;
}
const SEAT_DRAW_DIST2 = 10240, MAX_ROSTER = CAPTAINS_IN_STANDS * 2, HEARD_MS = 6000;
const CREW_DRAW_ON = typeof location === 'undefined' || !/[?&](followers|rcrew)=0(&|$)/.test(location.search);
const validCanoe = c => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite)
  && Math.abs(c[0]) < 20 && Math.abs(c[1]) < 1 && Math.abs(c[2]) < 1;
const drawNear = (camera, s) => !camera ||
  (camera.position.x-s.x)**2+(camera.position.y-s.y)**2+(camera.position.z-s.z)**2 < SEAT_DRAW_DIST2;

export function coliseumSpectators(layout, benches=COLISEUM.COLISEUM_CREW_SEATS || [], clock=()=>performance.now()) {
  const groups=Array.from({length:CAPTAINS_IN_STANDS},(_,slot)=>benches.slice(slot*CREW_PER_BENCH,(slot+1)*CREW_PER_BENCH).map(s=>{
    const [x,z]=layout.footToHarbor(s.x,s.z);
    return {x,y:s.y,z,yaw:s.yaw};
  }));
  const remote=new Map(), current=[];
  let slots=new Map(), prev='', outfit=null, painted='';
  const overflow=[];
  const inShell=(x,z)=>{
    if (!COLISEUM.COLISEUM_ON || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    const [lx,lz]=w2t(...layout.harborToFoot(x,z));
    // Fixed inset: a late observer with the same pose derives the same result.
    return COLISEUM.inFoot(lx,lz,1.25);
  };
  function observe(id, ft, hasFt, fy, cn) {
    const old=remote.get(id), now=clock();
    if ((Number.isFinite(fy) && fy !== 0) || validCanoe(cn)) { remote.delete(id); return; }
    if (!hasFt) { if (old && now-old.heard<=HEARD_MS) old.heard=now; return; }
    if (!ft || !inShell(ft[0],ft[1])) { remote.delete(id); return; }
    if (old) { old.heard=now; return; }
    // Normal Harbor cap is eight. Retain a little headroom for reconnects without
    // giving room traffic an unbounded render-side map.
    if (remote.size>=MAX_ROSTER) {
      let last=id;
      for (const [key,r] of remote) {
        if (now-r.heard>HEARD_MS) remote.delete(key);
        else if (key>last) last=key;
      }
      if (remote.size>=MAX_ROSTER) { if (last===id) return; remote.delete(last); }
    }
    remote.set(id,{heard:now});
  }
  function update(id, local) {
    current.length=0;
    // Use the same half-metre pose grid as normal outgoing Harbor walking.
    if (local && inShell(Math.round(local.x*2)/2,Math.round(local.z*2)/2)) current.push(id);
    const now=clock();
    for (const [key,p] of remote) {
      if (now-p.heard>HEARD_MS) remote.delete(key);
      else if (key!==id) current.push(key);
    }
    const sig=current.sort().join('\u0000');
    if (prev!==sig) { prev=sig; slots=spectatorSlots(current); }
  }
  function seatsFor(id) {
    const g=groups[slots.get(id)];
    return g?.length===CREW_PER_BENCH ? g : null;
  }
  function drawOverflow(scene,camera,localId,peers,shoreAllowed=true) {
    overflow.length=0;
    // Position/color only change when an occupied cushion switches renderer.
    let pattern=0;
    if (CREW_DRAW_ON&&shoreAllowed) for (const [id,slot] of slots) {
      if (id===localId) continue;
      const bench=seatsFor(id);
      if (!bench) continue;
      const native=peers.get(id)?.crew?.list;
      let mask=0;
      for (let i=0;i<bench.length;i++) {
        const s=bench[i], actor=native?.[i];
        if (!drawNear(camera,s) || (actor?.spectating && actor.p.object.visible)) continue;
        mask|=1<<i;
      }
      if (!mask) continue;
      overflow.push(id,slot,mask);
      pattern|=mask<<(slot*CREW_PER_BENCH);
    }
    const sig=pattern ? overflow.join(':') : '';
    if (sig===painted) return;
    painted=sig;
    let drawn=0;
    if (pattern) {
      outfit ||= makeSeatedOverflow(scene);
      for (let j=0;j<overflow.length;j+=3) {
        const id=overflow[j],slot=overflow[j+1],mask=overflow[j+2];
        const v=stableIndex(id);
        for(let i=0;i<CREW_PER_BENCH;i++) if(mask&(1<<i)) outfit.place(drawn++,groups[slot][i],v+i);
      }
    }
    outfit?.show(drawn);
  }
  function clear() {
    current.length=0; remote.clear(); slots.clear(); prev='';
    if (painted) outfit?.show(0);
    painted='';
  }
  return {observe,forget:id=>remote.delete(id),update,seatsFor,drawOverflow,clear};
}

// A cheap reserve bench figure, not another walking pirate or combat actor.
// One static instance batch for the whole Coliseum; no GLB, textures, skinning,
// physics, shadow-map draws or persistent gear. Visible native crews keep their
// actual loadouts. Only missing actors at the authored cushions get these LODs.
function makeSeatedOverflow(scene) {
  const parts=[];
  const add=(g,color,x,y,z,rx=0,ry=0,rz=0)=>{
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    parts.push({g,c:new THREE.Color(color)});
  };
  const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z);
  const cyl=(a,b,h,n=7)=>new THREE.CylinderGeometry(a,b,h,n);
  const egg=(r,x,y,z)=>new THREE.SphereGeometry(r,8,5).scale(x,y,z);
  const coat=0x6e889a, trim=0xc69449, pants=0x302f37, boot=0x3a2d2a, skin=0xd9a47b, felt=0x352e40;
  add(cyl(.24,.275,.47),coat,0,.25,0);
  add(box(.071,.36,.036),trim,0,.28,.221);
  add(cyl(.145,.214,.067),0xeee0c2,0,.49,.005);
  add(egg(.217,1,1.05,.99),skin,0,.678,.032);
  add(egg(.201,1.025,.72,.865),0x492f29,0,.743,-.065);
  add(cyl(.192,.241,.148),felt,0,.878,.021);
  // Folded tricorne brim: keep three raised corners instead of a straight band.
  const brim=cyl(.28,.285,.038,12), rim=brim.attributes.position;
  for (let i=0;i<rim.count;i++) {
    const x=rim.getX(i), z=rim.getZ(i);
    if (x*x+z*z<.001) continue;
    const fold=(1+Math.cos(3*Math.atan2(x,z)))*.5;
    const scallop=.86+.14*fold;
    rim.setXYZ(i,x*scallop,rim.getY(i)+.052*fold,z*scallop);
  }
  brim.computeVertexNormals();
  add(brim,felt,0,.802,.021);
  add(cyl(.245,.245,.029),trim,0,.839,.021);
  for (const sx of [-1,1]) {
    add(box(.131,.138,.484),pants,sx*.116,-.023,.222);
    // Knees and heels hang past the existing bench fascia, not through it.
    add(box(.132,.303,.137),boot,sx*.116,-.178,.448,-.12);
    add(box(.149,.114,.213),boot,sx*.116,-.323,.49);
    add(cyl(.066,.078,.30),coat,sx*.242,.226,.083,.67,0,sx*.14);
    add(egg(.067,.93,.87,1.03),skin,sx*.24,.114,.193);
    add(box(.034,.041,.021),0x33282a,sx*.074,.694,.221);
  }
  let n=0, nIndices=0;
  for(const {g} of parts) { n+=g.attributes.position.count; nIndices+=g.index.count; }
  const positions=new Float32Array(n*3), normals=new Float32Array(n*3), colors=new Float32Array(n*3);
  const indices=new Uint16Array(nIndices);
  let v=0, e=0;
  for (const {g,c} of parts) {
    const p=g.attributes.position, q=g.attributes.normal;
    positions.set(p.array,v*3); normals.set(q.array,v*3);
    for (let j=0;j<p.count;j++) { const i=(v+j)*3; colors[i]=c.r; colors[i+1]=c.g; colors[i+2]=c.b; }
    for (const j of g.index.array) indices[e++]=v+j;
    v+=p.count; g.dispose();
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geom.setAttribute('normal',new THREE.BufferAttribute(normals,3));
  geom.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geom.setIndex(new THREE.BufferAttribute(indices,1));
  const mesh=new THREE.InstancedMesh(geom,new THREE.MeshLambertMaterial({vertexColors:true}),CAPTAINS_IN_STANDS*CREW_PER_BENCH);
  mesh.name='Coliseum reserve crew LOD'; mesh.count=0; mesh.visible=false;
  // Every live transform is already distance-tested; avoid stale instancing
  // bounds when the assignment changes mid-round.
  mesh.frustumCulled=false;
  const pose=new THREE.Object3D(), palette=[0xfff2de,0xe8f5ff,0xf5ded0,0xe7eded].map(c=>new THREE.Color(c));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return {
    place(i,s,variant) {
      pose.position.set(s.x,s.y+.055,s.z); pose.rotation.y=s.yaw;
      pose.updateMatrix(); mesh.setMatrixAt(i,pose.matrix); mesh.setColorAt(i,palette[variant%palette.length]);
    },
    show(n) {
      mesh.count=n; mesh.visible=n>0;
      if (n) { mesh.instanceMatrix.needsUpdate=true; mesh.instanceColor.needsUpdate=true; }
    },
  };
}
const boneAt=new THREE.Vector3(), hips=new WeakMap();
export function seatCrew(c, seat, camera, dt) {
  const obj=c.p.object;
  c.spectating=true; c.fight=null; c.pose='sit'; c.speed=0;
  c.x=seat.x; c.y=seat.y; c.z=seat.z; c.yaw=seat.yaw;
  const u=obj.userData;
  delete u.canoeSeat; u.emote=null;
  if (u._cfW) { u._cfW.gun.visible=false; u._cfW.sword.visible=false; }
  obj.visible=drawNear(camera,seat);
  // Bench top is the hips' height, not the origin at the pirate's feet.
  obj.position.set(seat.x,seat.y-.78,seat.z); obj.rotation.set(0,seat.yaw,0,'YXZ');
  if (!obj.visible) return;
  c.p.update(dt,0,'sit');
  let hip=hips.get(obj);
  if (!hip || !hip.parent) { obj.traverse(o=>{if (o.isBone && o.name==='root') hip=o;}); if (hip) hips.set(obj,hip); }
  if (hip) { hip.getWorldPosition(boneAt); obj.position.y+=seat.y+.025-boneAt.y; }
}

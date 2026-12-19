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
export function coliseumSpectators(layout, benches=COLISEUM.COLISEUM_CREW_SEATS || []) {
  const groups=Array.from({length:CAPTAINS_IN_STANDS},(_,slot)=>benches.slice(slot*CREW_PER_BENCH,(slot+1)*CREW_PER_BENCH).map(s=>{
    const [x,z]=layout.footToHarbor(s.x,s.z);
    return {x,y:s.y,z,yaw:s.yaw};
  }));
  const entered=new Set(), current=[];
  let slots=new Map(), prev='';
  function update(id, local, peers) {
    current.length=0;
    const add=(key,p)=>{
      if (!p || !COLISEUM.COLISEUM_ON || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return;
      // In the shell, not in the exterior safe skirt, old weapon pads, or streets.
      const [lx,lz]=w2t(...layout.harborToFoot(p.x,p.z));
      if (COLISEUM.inFoot(lx,lz,entered.has(key)?0:1.25)) current.push(key);
    };
    add(id,local);
    for (const [key,p] of peers) if (key!==id && p.fy==null && !p.cn && !p.body?.swim) add(key,p);
    const sig=current.sort().join('\u0000');
    if (prev!==sig) { prev=sig; slots=spectatorSlots(current); entered.clear(); for (const k of current) entered.add(k); }
  }
  return {update,seatsFor:(id)=>groups[slots.get(id)]?.length===CREW_PER_BENCH?groups[slots.get(id)]:null,clear(){current.length=0;entered.clear();slots.clear();prev='';}};
}
const boneAt=new THREE.Vector3(), hips=new WeakMap();
export function seatCrew(c, seat, camera, dt) {
  const obj=c.p.object, d2=camera ? (camera.position.x-seat.x)**2+(camera.position.y-seat.y)**2+(camera.position.z-seat.z)**2 : 0;
  c.spectating=true; c.fight=null; c.pose='sit'; c.speed=0;
  c.x=seat.x; c.y=seat.y; c.z=seat.z; c.yaw=seat.yaw;
  const u=obj.userData;
  delete u.canoeSeat; u.emote=null;
  if (u._cfW) { u._cfW.gun.visible=false; u._cfW.sword.visible=false; }
  obj.visible=d2<10240;
  // Bench top is the hips' height, not the origin at the pirate's feet.
  obj.position.set(seat.x,seat.y-.78,seat.z); obj.rotation.set(0,seat.yaw,0,'YXZ');
  if (!obj.visible) return;
  c.p.update(dt,0,'sit');
  let hip=hips.get(obj);
  if (!hip || !hip.parent) { obj.traverse(o=>{if (o.isBone && o.name==='root') hip=o;}); if (hip) hips.set(obj,hip); }
  if (hip) { hip.getWorldPosition(boneAt); obj.position.y+=seat.y+.025-boneAt.y; }
}

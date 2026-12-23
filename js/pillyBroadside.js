// Class-tagged Harbor AI ONLY. Physical barrels are independent of the
// legacy combat budget, which remains 2 marks (Commodore: existing 5–7).
import {gunList} from './upgrades.js';
import {PILLY_FLEET_SOCKETS} from './pillyFleetSockets.js';
import {rippleGap} from './broadsideAim.js';

export function pillyBroadsidePlan(ship, side) {
  const u=ship?.mesh?.userData, id=ship?.pilly?.id, boss=!!ship?.big;
  if(!Number.isInteger(id)||id<0||id>5||u?.fleetClass!==id||boss&&id!==5||
     !['port','star'].includes(side)||!Number.isInteger(ship.cannons)||
     (boss?(ship.cannons<5||ship.cannons>7):ship.cannons!==2))return null;
  const socket=PILLY_FLEET_SOCKETS[boss?6:id];
  const upper=u.muzzles?.[side]?.filter(g=>g&&!g.userData?.boardingOpening)||[];
  const lower=u.lowerMuzzles?.[side]?.filter(g=>g&&!g.userData?.boardingOpening)||[];
  if(upper.length!==socket.gun.length||lower.length!==socket.lower.length)return null;
  const row=upper.flatMap((g,i)=>lower[i]?[g,lower[i]]:[g]);
  if(new Set(row).size!==row.length)return null;
  const legacy=gunList(ship,side);
  if(legacy.length!==ship.cannons||legacy.some(g=>!row.includes(g)))return null;
  return {row,legacy,shore:new Set(legacy.map(g=>row.indexOf(g))),side};
}
export function pillyVolley(plan) {
  return {count:plan.row.length,budgetCount:plan.legacy.length,paid:new Set(),total:null};
}
// Only locally observed impacts of real projectile trajectories spend this
// victim-local budget. Preserve the exact prior per-shell armored rounding,
// never round every physical gun up to 1, and never pay a repeat index.
export function pillyHullShare(volley,index,armor,damageMultiplier,random=Math.random) {
  if(!Number.isInteger(index)||index<0||index>=volley.count||volley.paid.has(index))return 0;
  volley.paid.add(index);
  if(volley.total===null){
    volley.total=0;
    for(let i=0;i<volley.budgetCount;i++)
      volley.total+=Math.max(1,Math.round((6+random()*4)*1.12*(damageMultiplier||1)*(1-(armor||0))));
  }
  return Math.floor(volley.total*(index+1)/volley.count)-Math.floor(volley.total*index/volley.count);
}
// Old peers ignore the additive marker and get their byte-for-byte legacy
// rows; new peers derive every barrel from their known local class, not from
// a claimed wire count or damage. Fail closed on an invalid marked packet.
export function decodePillyBroadside(owner, packet) {
  if(packet?.fleetAll!==1||!Array.isArray(packet.b)||!packet.b.length)return null;
  const a=packet.b[0];if(!Array.isArray(a)||!(a[7]===0||a[7]===1))return null;
  const side=a[7]===1?'star':'port',plan=pillyBroadsidePlan(owner,side);
  if(!plan||packet.b.length!==plan.legacy.length)return null;
  const gap=rippleGap(plan.legacy.length);
  if(packet.b.some((b,i)=>!Array.isArray(b)||b.length!==9||!b.every(Number.isFinite)||
    b[7]!==a[7]||b[8]!==i||b[3]!==a[3]||b[4]!==a[4]||b[5]!==a[5]||
    Math.abs(b[6]-i*gap)>.011))return null;
  return {plan,velocity:a.slice(3,6)};
}

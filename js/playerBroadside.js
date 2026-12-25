// Local player presentation, not new damage authority. The existing
// damage-carrying sockets are deduplicated when the hull has fewer real
// barrels than its old upgrade count. Every additional fitted barrel fires
// a harmless visible shot. No change to stats, prices, rewards or old wire
// damage rows; legacy peers can still replay the original gun indices.
import {gunList} from './upgrades.js';
import {gunStation} from './crewGunPose.js';
import {rippleGap} from './broadsideAim.js';

export function playerSocketKey(m) {
  const station=gunStation(m);
  return station<0?null:(m.userData.lowerGun?'lower:':'upper:')+station;
}
function mounted(mesh,m) {
  if(!m?.isObject3D)return false;
  for(let p=m.parent;p;p=p.parent)if(p===mesh)return true;
  return false;
}
function physicalRow(ship,side) {
  const mesh=ship?.mesh,u=mesh?.userData;
  if(!u||u.stormFleet||!Number.isInteger(u.fleetClass)||u.fleetClass<0||u.fleetClass>5||
     !['port','star'].includes(side)||u.harborModel)return null;
  const upper=(u.muzzles?.[side]||[]).filter(m=>m&&!m.userData?.boardingOpening);
  const lower=(u.lowerMuzzles?.[side]||[]).filter(m=>m&&!m.userData?.boardingOpening);
  const row=upper.flatMap((m,i)=>lower[i]?[m,lower[i]]:[m]).concat(lower.slice(upper.length));
  if(!upper.length||row.length>18||new Set(row).size!==row.length||
     row.some(m=>!mounted(mesh,m)||playerSocketKey(m)===null)||
     new Set(row.map(playerSocketKey)).size!==row.length)return null;
  return row;
}
export function playerBroadsidePlan(ship,side) {
  const row=physicalRow(ship,side);
  if(!row||!Number.isInteger(ship.cannons)||ship.cannons<1||ship.cannons>12)return null;
  const legacy=gunList(ship,side);
  if(!legacy.length||legacy.length>12||legacy.some(m=>!row.includes(m)))return null;
  const used=new Set(),live=[];
  for(let i=0;i<legacy.length;i++){
    const muzzle=legacy[i];if(used.has(muzzle))continue;
    used.add(muzzle);live.push({muzzle,legacyIndex:i});
  }
  const extra=row.map((muzzle,index)=>({muzzle,index,key:playerSocketKey(muzzle)})).filter(x=>!used.has(x.muzzle));
  // Fewer real guns than the old stat means fewer legitimate shells.
  // Do not invent invisible extra combat hits or increase hit amounts.
  return {row,live,extra,side};
}
export function resolvePlayerVisualMuzzle(ship,side,key) {
  return physicalRow(ship,side)?.find(m=>playerSocketKey(m)===key)||null;
}
export function decodePlayerVisualBroadside(owner,packet,from) {
  if(packet?.playerAll!==1||owner?.net?.kind!=='player'||owner.net.id!==from||
     packet.o!==from||!owner.alive||!Array.isArray(packet.b)||!packet.b.length)return null;
  const a=packet.b[0];if(!Array.isArray(a)||!(a[7]===0||a[7]===1))return null;
  const side=a[7]===1?'star':'port',plan=playerBroadsidePlan(owner,side);
  if(!plan?.extra.length||packet.b.length!==plan.live.length)return null;
  const gap=rippleGap(plan.live.length);
  if(packet.b.some((b,i)=>!Array.isArray(b)||b.length!==9||!b.every(Number.isFinite)||
    b[7]!==a[7]||b[8]!==plan.live[i].legacyIndex||b[3]!==a[3]||b[4]!==a[4]||b[5]!==a[5]||
    Math.abs(b[6]-i*gap)>.011))return null;
  return {plan,velocity:a.slice(3,6)};
}

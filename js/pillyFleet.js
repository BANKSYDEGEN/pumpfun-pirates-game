// Harbor patrol visuals only; the current host remains responsible for
// damage, spawning, HP and rewards. This module never grants loot or access.
import * as THREE from 'three';
import {FLEET_CLASSES} from './fleetClasses.js';
import {PILLY_FLEET_SOCKETS} from './pillyFleetSockets.js';
import {GUN_POSE_SLOTS} from './crewGunPose.js';
import {compileRemoteSteps,remoteHullSpec} from './upgradeVisuals.js';
import {fleetLodBody,fleetLodReady} from './pillyFleetLod.js';
import {COMMODORE} from '../assets/ships/pvp/unlockSkins.js';
import {disposeShip,SCHEMES,shipSwimProfile,addSimpleRudder} from './ships.js';
const guns=[0,1,2,3,5,8];
export const PILLY_FLEET=Object.freeze(FLEET_CLASSES.map(({name,rank},id)=>Object.freeze({
 id,name,levels:Object.freeze({hull:rank,cannons:guns[id],sails:rank,range:rank,armor:rank,reload:rank,rudder:rank}),
 proposedHealthMultiplier:[.70,.82,.94,1.06,1.18,1.30][id],proposedBaseBooty:[25,35,45,55,65,75][id],
 proposedVolley:4+guns[id]
})));
export const harborPatrolClass=id=>PILLY_FLEET[id]||null;
// Fresh IDs encode the new compiler class without expanding the bot row.
// Old IDs decode to null: new peers continue using the legacy renderer for
// existing older hosts. Old builds cannot decode new IDs; see release notes.
export function fleetBotId(seq,peerSuffix,def){
 if(!PILLY_FLEET.includes(def)||!Number.isSafeInteger(seq)||seq<1||typeof peerSuffix!=='string'||!/^[a-zA-Z0-9_-]{4}$/.test(peerSuffix))return null;
 return 'b'+seq+'f'+def.id+peerSuffix;
}
export function fleetBotClass(id){
 const m=typeof id==='string'&&/^b([1-9][0-9]{0,10})f([0-5])[a-zA-Z0-9_-]{4}$/.exec(id);
 if(!m)return null;
 return PILLY_FLEET[Number(m[2])];
}
export function nextFleetPatrol(bots,start=0){
 const counts=PILLY_FLEET.map(()=>0);
 for(const e of bots)if(e.alive&&!e.fade&&!e.harborBoss&&e.pilly)counts[e.pilly.id]++;
 const min=Math.min(...counts);
 for(let i=0;i<counts.length;i++){const id=(start+i)%counts.length;if(counts[id]===min)return PILLY_FLEET[id];}
}
const p=SCHEMES.slime;
const compactRudderMat=new THREE.MeshBasicMaterial({color:0x58301a});
const livery=Object.freeze({id:'pilly-slime',swatch:{hull:p.wood,band:p.band,stripe:p.stripe,trim:p.trim,sail:p.sail},parts:{oak:p.wood,iron:p.tar,gold:p.trim,glow:p.lantern}});
export const fleetOptions=({flagMap,quality,shadows,boss=false}={})=>({skin:boss?COMMODORE:livery,scheme:boss?'commodore':'slime',flagMap,flagScale:boss?1.45:1.15,quality,shadows,pvp:true,aiPilly:true,...(boss?{boss:true}:{})});
export function fleetSpec(def,boss=false){return remoteHullSpec(def.levels,boss?COMMODORE:livery);}
export function distantPilly(def,opts){
 const spec=fleetSpec(def,!!opts.boss),mesh=new THREE.Group(),socket=PILLY_FLEET_SOCKETS[opts.boss?6:def.id];
 const {body,authored}=fleetLodBody(opts.boss?6:def.id,opts,spec,FLEET_CLASSES[def.id],socket);mesh.add(body);
 const u=mesh.userData={...spec,body,isShip:true,harborModel:true,authoredFleetLod:authored,skinId:opts.skin.id,npcMasts:FLEET_CLASSES[def.id].masts.length+(spec.sailTrim.fourthMast?1:0),muzzles:{port:[],star:[]},sails:[],lanterns:[]};
 u.fleetClass=def.id;
 // Match the actual compiled gun and captain positions at every LOD.
 // Stand-ins use dimension metadata in world units (root scale 1).
 u.deckGuns=socket.deckGuns;u.deckY=socket.deckY;
 if(socket.lookout)u.walkInfo={lookoutClearance:true};
 u.lowerMuzzles={port:[],star:[]};
 for(const side of ['port','star'])for(const [rows,output,lower] of [[socket.gun,u.muzzles[side],false],[socket.lower,u.lowerMuzzles[side],true]])for(const [x,y,z,opening,station] of rows){
  const m=new THREE.Object3D();m.position.set(side==='port'?x:-x,y,z);
  if(opening)m.userData.boardingOpening=true;
  // Proxy barrels must identify the same sparse station and floor as the
  // detailed hull, so delayed exact gunner launches remain exact across LOD.
  // Missing/invalid metadata stays on the existing legacy animation path.
  if(Number.isInteger(station)&&station>=0&&station<GUN_POSE_SLOTS)m.userData.station=station;
  if(lower)m.userData.lowerGun=true;
  u.body.add(m);output.push(m);
 }
 u.anchors=[{role:'captain',pos:new THREE.Vector3(...socket.captain)}];
 u.buildOpts={boss:!!opts.boss};
 u.swimHull=shipSwimProfile({...socket.raw,quarters:true});
 // Authored packed far LOD for tiers 1–6 already includes a baked blade.
 // Never double it. Optional fallback and original tier0 pack have none.
 if(!authored||(!opts.boss&&def.id===0)){
  const prof=u.swimHull;
  addSimpleRudder(mesh,{back:prof.z0,heel:prof.shape.keel(.02)+.055*spec.depth,head:prof.shape.top(.37)-.5*socket.raw.scale-.22*spec.depth,width:.39*spec.depth,depth:spec.depth,material:compactRudderMat});
 }

 return mesh;
}
// Both stand-in and detailed compiler have the same unscaled dimension
// metadata; apply the existing room-level size factor exactly once.
function applyRoomScale(mesh,factor){
 if(factor===1)return;
 const u=mesh.userData;mesh.scale.multiplyScalar(factor);
 for(const key of ['len','hitLen','baseLen','beam','depth'])u[key]*=factor;
}
export function fleetDetail(){
 let job=null;
 function replace(e,next){
  const old=e.mesh;if(!old.parent){disposeShip(next);return false;}
  applyRoomScale(next,e.aiK||1);
  next.position.copy(old.position);next.quaternion.copy(old.quaternion);
  next.userData.body.quaternion.copy(old.userData.body.quaternion);
  if(next.userData.rudder&&old.userData.rudder)next.userData.rudder.rotation.y=old.userData.rudder.rotation.y;
  next.visible=old.visible;
  old.parent.add(next);old.removeFromParent();e.mesh=next;if(e.harborBoss)e.bw=false;disposeShip(old);return true;
 }
 function clear(){
  if(!job)return;
  job.steps.return();if(job.work.mesh)disposeShip(job.work.mesh);job=null;
 }
 function tick(ships,eye,low,optics=null){
  // Peer compiler also lives on the same frame. Keep fewer full hulls on
  // phone, always favor closest, and keep a last good model on failures.
  const near=low?160:240,far=near+65,max=low?2:4;
  const zoom=optics?Math.max(1,Math.min(4,Math.tan(55*Math.PI/360)/Math.tan(optics.fov*Math.PI/360))):1;
  const nearby=ships.filter(e=>e.pilly&&e.alive&&e.mesh.parent).map(e=>{
   const dx=e.x-eye.x,dz=e.z-eye.z,d=dx*dx+dz*dz;
   // Optical promotion targets a visible hull; preserve physical near hulls
   // and the existing absolute full-detail mesh budget.
   const aim=optics&&d>1&&(dx*optics.direction.x+dz*optics.direction.z)>Math.sqrt(d)*Math.hypot(optics.direction.x,optics.direction.z)*Math.cos(Math.max(12,optics.fov*1.4)*Math.PI/180);
   const eventNear=Number.isFinite(e.detailRange)?Math.min(near,e.detailRange):near;
   const eventFar=Number.isFinite(e.detailRange)?Math.min(far,eventNear+30):far;
   const range=(e.mesh.userData.harborModel?eventNear:eventFar)*(aim?zoom:1);
   return {e,d,range,rank:!optics||d<8100||e.boarded?d:8100+d/(aim?zoom*zoom:1)};
  }).sort((a,b)=>a.rank-b.rank);
  const selected=new Set(nearby.filter(({e,d,range})=>d<range*range||e.boarded).slice(0,max).map(({e})=>e));
  for(const {e} of nearby)if(!selected.has(e)&&!e.mesh.userData.harborModel&&!e.boarded)replace(e,distantPilly(e.pilly,e.fleetOpts));
  // One late class asset upgrade per frame; preserve sockets and simulation.
  const ready=nearby.find(({e})=>e.mesh.userData.harborModel&&!e.mesh.userData.authoredFleetLod&&fleetLodReady(e.fleetOpts.boss?6:e.pilly.id));
  if(ready)replace(ready.e,distantPilly(ready.e.pilly,ready.e.fleetOpts));
  if(job&&(!selected.has(job.e)||!job.e.alive||!job.e.mesh.parent))clear();
  if(!job){
   const target=nearby.find(({e})=>selected.has(e)&&e.mesh.userData.harborModel&&!(e.retryAfter>performance.now()));
   if(target){const e=target.e,work={};job={e,work,steps:compileRemoteSteps(e.pilly.levels,e.fleetOpts,work)};}
  }
  if(!job)return;
  const {e,steps}=job,end=performance.now()+(low?1.2:2.2);
  try{
   do{
    const s=steps.next();
    if(s.done){replace(e,s.value);job=null;return;}
   }while(performance.now()<end);
  }catch(error){e.retryAfter=performance.now()+10000;clear();console.warn('[Pilly fleet] keeping distant hull',error);}
 }
 return {tick,clear};
}

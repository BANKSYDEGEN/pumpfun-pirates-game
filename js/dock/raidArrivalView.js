// Shared visual prelude only. Nothing here is a combatant, collision, loot
// source, host-controlled enemy or game-state writer. The server's immutable
// event timestamp selects the same real hull + route for every client.
import * as THREE from 'three';
import {PILLY_FLEET,distantPilly,fleetOptions} from '../pillyFleet.js';
import {animateShip,disposeShip} from '../ships.js';
import {sampleArrival} from './raidArrivalTimeline.js';
const mix=(a,b,t)=>a+(b-a)*t,clamp=t=>Math.max(0,Math.min(1,t));
const yawMix=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const EMPTY=Object.freeze([]);
export function createRaidArrivalView({world,layout,camera,quality='low',low=false,flagMap,waveHeight,gameClock=()=>0,enabled=()=>false,clock=()=>performance.now(),raiderFactory=null}){
 const root=new THREE.Group();root.name='server-thornwatch-arrival';
 const records=new Map();let plan=null,eventId=null,phase=null,stamp=-Infinity,serverNow=0,loader=null,shipList=EMPTY,shipListDirty=false;
 const pos=new THREE.Vector3(),q=new THREE.Quaternion(),bodyQ=new THREE.Quaternion();
 const harbor=p=>{const [x,z]=layout.footToHarbor(p.x,p.z);return{x,z,yaw:p.yaw};};
 const terrain=(x,z)=>{const [fx,fz]=layout.harborToFoot(x,z);return world.foot?.H?.(fx,fz)??world.ground(x,z);};
 const wave=(x,z)=>waveHeight(x,z,gameClock());
 const distance=p=>Math.hypot(camera.position.x-p.x,camera.position.z-p.z);
 function getRecord(l){let r=records.get(l.lane);if(!r){r={lane:l.lane,vessel:null,ladder:null,crew:null,pending:null,alive:true};records.set(l.lane,r);}return r;}
 function buildLadder(l){
  // Same board-opening rim and .29 m ladder pitch as the real deck.
  // The independent visual assembly never changes when shared fleet LOD
  // replaces the hull. Rope lower end remains below the waterline.
  const g=new THREE.Group();g.name='raid-sloop-rope-ladder';
  const h=l.deckY+.10,bottom=-.67,x=-(l.ropeRim+.14),z=l.deckExit[1],half=.36;
  const rope=new THREE.MeshBasicMaterial({color:0x725743}),rung=new THREE.MeshLambertMaterial({color:0x825535});
  const make=(geo,material,x,y,z,tilt=0)=>{const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.rotation.z=tilt;g.add(m);};
  // outward flare, two ropes, actual ladder opening aligned with the compiled hull
  const dy=h-bottom,length=Math.hypot(dy,.10),tilt=-Math.atan2(.10,dy);
  for(const zz of [-half,half])make(new THREE.CylinderGeometry(.018,.018,length,5),rope,x-.05,(h+bottom)/2,z+zz,tilt);
  for(let y=h-.17;y>bottom;y-=.29)make(new THREE.BoxGeometry(.115,.055,2*half+.068),rung,x-.10*(h-y)/dy,y,z);
  g.userData.dispose=()=>{g.traverse(o=>o.geometry?.dispose());rope.dispose();rung.dispose();};
  root.add(g);return g;
 }
 function dropShip(r){if(!r.vessel)return;r.vessel.alive=false;r.vessel.mesh.removeFromParent();disposeShip(r.vessel.mesh);r.vessel=null;shipListDirty=true;r.ladder?.removeFromParent();r.ladder?.userData.dispose?.();r.ladder=null;}
 function dropCrew(r){const c=r.crew;r.crew=null;r.pending=null;if(c){c.group.removeFromParent();c.model.dispose?.();}}
 function dispose(r){r.alive=false;dropCrew(r);dropShip(r);}
 function clear(){for(const r of records.values())dispose(r);records.clear();root.removeFromParent();plan=null;eventId=null;phase=null;stamp=-Infinity;shipList=EMPTY;shipListDirty=false;}
 function accept(s){
  if(!s?.arrival||!['waiting','live'].includes(s.phase)){clear();return;}
  if(eventId!==s.raidId){clear();eventId=s.raidId;}
  if(plan&&(plan.routeRev!==s.arrival.routeRev||plan.scheduledAt!==s.arrival.scheduledAt||plan.battleNotBefore!==s.arrival.battleNotBefore)){clear();return;}
  plan=s.arrival;phase=s.phase;
  // Time moves monotonically even if received server timestamps jitter.
  const now=clock();serverNow=Math.max(s.serverNow,stamp===-Infinity?0:serverNow+Math.max(0,now-stamp));stamp=now;
 }
 function vessel(r,l,p,underway){
  if(!r.vessel){const def=PILLY_FLEET[l.shipClass],opts=fleetOptions({flagMap:flagMap?.(),quality,shadows:false});
   const mesh=distantPilly(def,opts);mesh.name='raid-pilly-sloop';root.add(mesh);
   r.vessel={pilly:def,fleetOpts:opts,mesh,alive:true,x:p.x,z:p.z,yaw:p.yaw,detailRange:low?85:120};shipListDirty=true;
   r.ladder=buildLadder(l);
  }
  const v=r.vessel,m=v.mesh,u=m.userData,L=(u.hitLen||u.len)*.4,B=u.beam*.5,fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),px=Math.cos(p.yaw),pz=-Math.sin(p.yaw);
  const c=wave(p.x,p.z),f=wave(p.x+fx*L,p.z+fz*L),a=wave(p.x-fx*L,p.z-fz*L),left=wave(p.x+px*B,p.z+pz*B),right=wave(p.x-px*B,p.z-pz*B);
  v.x=p.x;v.z=p.z;v.yaw=p.yaw;
  m.position.set(p.x,(c+f+a)/3-.6+.17*u.depth,p.z);m.rotation.set(0,p.yaw,0);
  u.body.rotation.set(-Math.atan2(f-a,2*L),0,Math.atan2(left-right,2*B)*.8);animateShip(m,gameClock(),underway?1:.2);m.updateMatrixWorld(true);
  u.body.getWorldPosition(pos);u.body.getWorldQuaternion(q);root.worldToLocal(pos);root.getWorldQuaternion(bodyQ).invert();
  r.ladder.position.copy(pos);r.ladder.quaternion.copy(bodyQ.multiply(q));r.ladder.visible=distance(p)<(low?72:105);
  return u.body;
 }
 function prepareCrew(r){
  if(r.crew||r.pending)return;
  let token={};r.pending=token;
  loader||=raiderFactory?Promise.resolve(raiderFactory):import('../crewAiPilly.js').then(m=>m.makePillyRaider);
  loader.then(make=>make({low,horde:true,phase:(r.lane%9)/9,arrivalRig:true})).then(model=>{
   if(!r.alive||r.pending!==token||phase!=='waiting'){model.dispose?.();return;}
   r.pending=null;const group=new THREE.Group();group.name='raid-arrival-pilly';group.visible=false;group.add(model.root);root.add(group);r.crew={group,model};
  }).catch(()=>{if(r.pending===token)r.pending=null;loader=null;});
 }
 function showCrew(r,l,p,sbody,now,dt){
  if(!r.crew)return;
  const {group,model}=r.crew;let x,z,y,yaw,pitch=0,transit=null,moving=false;
  const ship=harbor(p.ship),outYaw=ship.yaw-Math.PI/2;
  if((p.state==='aboard'||p.state==='disembark')&&!sbody){group.visible=false;return;}
  if(p.state==='aboard'){
   sbody.localToWorld(pos.set(l.deckExit[0],l.deckY,l.deckExit[1]));({x,y,z}=pos);yaw=outYaw;
  }else if(p.state==='disembark'){
   const t=p.progress,rx=-(l.ropeRim+.14),rz=l.deckExit[1],entry=harbor({x:l.swim.pts[0][0],z:l.swim.pts[0][1],yaw:0});
   const land=l.deckExit[0];
   if(t<.28){const f=smooth(t/.28);sbody.localToWorld(pos.set(mix(land,rx-.24,f),l.deckY+.03,rz));({x,y,z}=pos);yaw=yawMix(outYaw,ship.yaw+Math.PI/2,f);moving=true;}
   else if(t<.76){const f=smooth((t-.28)/.48);sbody.localToWorld(pos.set(rx-.24-.10*f,mix(l.deckY+.03,-.32,f),rz));({x,y,z}=pos);yaw=ship.yaw+Math.PI/2;transit='ladder';}
   else {const f=smooth((t-.76)/.24);sbody.localToWorld(pos.set(rx-.34,-.32,rz));x=mix(pos.x,entry.x,f);z=mix(pos.z,entry.z,f);y=mix(pos.y,wave(x,z)-.60,f);yaw=yawMix(ship.yaw+Math.PI/2,Math.atan2(l.swim.pts[1][0]-l.swim.pts[0][0],l.swim.pts[1][1]-l.swim.pts[0][1]),f);pitch=1.03*f;transit='swim';}
  }else{
   const c=harbor(p.crew);x=c.x;z=c.z;yaw=c.yaw;
   if(p.state==='swim'){const f=smooth((p.progress-.88)/.12),g=terrain(x,z);y=mix(wave(x,z)-.60,Number.isFinite(g)?g:wave(x,z)-.60,f);pitch=1.03*(1-f);transit=f<.92?'swim':null;moving=f>.65;}
   else{y=terrain(x,z);moving=p.state==='march';}
  }
  if(![x,y,z,yaw].every(Number.isFinite)){group.visible=false;return;}
  pos.set(x,y,z);root.worldToLocal(pos);group.position.copy(pos);group.rotation.set(pitch,yaw,0,'YXZ');group.visible=true;
  model.update({dt,t:now/1000,moving,pace:1,arrivalMotion:transit});
 }
 function tick(dt){
  if(!plan)return;dt=Math.min(.1,Math.max(0,dt));
  const now=clock();if(!enabled()||now-stamp>7500){clear();return;}
  const rows=sampleArrival(plan,serverNow+Math.max(0,now-stamp));if(!rows)return;
  for(const p of rows){
   const l=plan.lanes.find(l=>l.lane===p.lane),ship=harbor(p.ship),crew=p.crew?harbor(p.crew):ship,r=getRecord(l);
   let sbody=null;const optic=camera.fov<30?1.5:1,nearShip=distance(ship)<optic*(r.vessel?(low?220:290):(low?195:260));
   if(nearShip){if(!root.parent)world.root.add(root);sbody=vessel(r,l,ship,p.state==='aboard');}else dropShip(r);
   if(phase==='waiting'&&distance(crew)<(r.crew?(low?105:135):(low?90:120))){
    if(!root.parent)world.root.add(root);prepareCrew(r);showCrew(r,l,p,sbody,now,dt);
   }else dropCrew(r);
  }
  if(!records.size||(![...records.values()].some(r=>r.vessel||r.crew||r.pending)))root.removeFromParent();
 }
 // First wave is canonical lane-id 1..3. Detach the very same loaded Pilly
 // model into raidView when possible. No new health or simulation data.
 function takeRaider(raid,lane){
  if(eventId!==raid||phase!=='live'||lane<1||lane>3)return null;
  const r=records.get(lane),c=r?.crew;if(!c)return null;
  r.crew=null;c.model.root.removeFromParent();c.group.removeFromParent();c.model.update({dt:0,t:clock()/1000});return c.model;
 }
 function vessels(){if(shipListDirty){shipList=[...records.values()].flatMap(r=>r.vessel?[r.vessel]:[]);shipListDirty=false;}return shipList;}
 return {accept,clear,tick,takeRaider,vessels};
}

// Presentation only. Native rigs, health strips and interpolated canonical
// snapshots; no hit/kill callbacks, no local enemy AI, no economy imports.
import * as THREE from 'three';
import {loadPirate} from '../onfoot/pirate.js';
import {healthStrip,updateHp} from '../island/moneyMakers/pillyHud.js';
import {RAIDER_WINDUP,RAIDER_RECOVERY} from '../raiderMotion.js';
import {raidGridPoint,RAID_TERMINAL} from './raidAuthority.js';
import {THORN} from '../island/areas/southSites.js';
const mix=(a,b,f)=>a+(b-a)*f;
const yawMix=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;
export function createRaidView({world,layout,low=false,clock=()=>performance.now(),enemyFactory=null,pirateFactory=loadPirate,observerNear=()=>false,takeRaider=()=>null}){
 const root=new THREE.Group();root.name='server-thornwatch-battle';
 let records=new Map(),snapshot=null,actor=null,marker=null,own=null,sourceTick=-1,observerSeenAt=-Infinity,observerSnapshot=null;
 let factoryPromise=null,prepared=null;
 const enemyLoader=()=>factoryPromise||=(enemyFactory?Promise.resolve(enemyFactory):import('../crewAiPilly.js').then(m=>m.makePillyRaider));
 function prepare(){
  if(!prepared)prepared=enemyLoader().then(f=>f({low,horde:true,phase:0})).then(m=>{m.dispose?.();return true;}).catch(()=>{factoryPromise=null;prepared=null;return false;});
  return prepared;
 }

 const hpoint=(a)=>{const [x,z]=layout.footToHarbor(...raidGridPoint(a.ix,a.iz));return{x,z,yaw:a.aim*Math.PI/4};};
 // The server pins the lower apron's real collision layer. Render on the
 // exact authored foot ground, never using presentation terrain for authority.
 function yAt(x,z){const [fx,fz]=layout.harborToFoot(x,z);world.layer?.(THORN.y);try{return world.foot?.groundAt?.(fx,fz)??world.ground(x,z);}finally{world.layer?.(null);}}
 const pos=(r,now)=>{const f=Math.min(1,Math.max(0,(now-r.at)/200));return{x:mix(r.from.x,r.to.x,f),z:mix(r.from.z,r.to.z,f),yaw:yawMix(r.from.yaw,r.to.yaw,f)};};
 function disposeRecord(r){r.dead=true;r.o.removeFromParent();r.model?.dispose?.();r.bar.material.map.dispose();r.bar.material.dispose();}
 function makeRecord(key,a,enemy,at){
  const o=new THREE.Group();o.name=enemy?'raid-pilly':'raid-defender';root.add(o);
  const p=hpoint(a),bar=healthStrip(o);bar.position.y=2.15;
  const r={key,o,bar,enemy,ally:!enemy,max:a.maxHp,hp:a.hp,from:p,to:p,at,actTick:a.actTick,action:a.lastAct,
   actAt:at,dead:false,model:null};updateHp(r);
  r.o.visible=false;
  if(enemy){
   const inherited=snapshot?.wave===1?takeRaider(snapshot.raidId,a.id):null;
   if(inherited){r.model=inherited;o.add(inherited.root);o.visible=true;return r;}
   const load=enemyLoader();
   load.then(factory=>factory({low,horde:true,phase:(a.id%9)/9})).then(m=>{
    if(r.dead){m.dispose?.();return;}
    r.model=m;o.add(m.root);o.visible=true;
   }).catch(()=>{r.failed=true;});
  }else{
   r.model=pirateFactory({low,outline:!low});o.add(r.model.object);o.visible=true;r.model.prepare?.();
  }
  return r;
 }
 function markerAt(){
  if(marker)return;
  const [x,z]=layout.footToHarbor(THORN.x-2.05,THORN.z+.28);
  marker=new THREE.Mesh(new THREE.RingGeometry(.78,.94,32),new THREE.MeshBasicMaterial({color:0xffbe68,side:THREE.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));
  marker.rotation.x=-Math.PI/2;marker.position.set(x,yAt(x,z)+.055,z);root.add(marker);
 }
 function clearScene(){
  for(const r of records.values())disposeRecord(r);records.clear();
  if(marker){marker.removeFromParent();marker.geometry.dispose();marker.material.dispose();marker=null;}
  root.removeFromParent();snapshot=null;actor=null;own=null;sourceTick=-1;
 }
 function clear(){clearScene();observerSnapshot=null;observerSeenAt=-Infinity;}
 function accept(s,id){
  if(!s){clear();return;}
  // The ordinary remote-player layer already renders defenders. Observers
  // receive only the canonical event enemies; never a second local AI.
  if(!id){
   if(s.phase!=='live'){clear();return;}
   observerSnapshot=s;observerSeenAt=clock();
   if(actor)clearScene();
   if(observerNear()) present(s,null);else if(snapshot)clearScene();
   return;
  }
  observerSnapshot=null;observerSeenAt=-Infinity;
  if(snapshot&&!actor)clearScene();
  present(s,id);
 }
 function present(s,id){
  if(snapshot&&s.raidId!==snapshot.raidId)clearScene();
  if(!root.parent)world.root.add(root);markerAt();actor=id;
  const now=clock(),newTick=s.tick!==sourceTick;sourceTick=s.tick;snapshot=s;
  const self=s.actors.find(x=>x.id===id);
  if(self&&(!own||newTick)){
   const p=hpoint(self);own={from:own?pos(own,now):p,to:p,at:now,a:self};
  }
  const seen=new Set();
  for(const [list,enemy] of [[id?s.actors:[],false],[s.enemies,true]])for(const a of list){
   if(a.id===id||!a.hp||a.active===false)continue;const key=(enemy?'e':'p')+a.id;seen.add(key);
   let r=records.get(key);if(!r){r=makeRecord(key,a,enemy,now);records.set(key,r);}
   if(newTick){r.from=pos(r,now);r.to=hpoint(a);r.at=now;}
   if(r.hp!==a.hp){const old=r.hp;r.hp=a.hp;r.max=a.maxHp;updateHp(r,old);}
   if(a.actTick>r.actTick){r.actTick=a.actTick;r.action=a.lastAct;r.actAt=now;}
  }
  for(const [key,r] of records)if(!seen.has(key)){disposeRecord(r);records.delete(key);}
  if(marker){marker.material.color.setHex(s.doorHp>200?0xffbe68:s.doorHp>100?0xff8a37:0xff4a3a);marker.material.opacity=.55+.35*s.doorHp/300;}
 }
 function tick(dt){
  if(!actor&&observerSnapshot){
   if(clock()-observerSeenAt>7500){clear();return;}
   if(!observerNear()){if(snapshot)clearScene();return;}
   if(!snapshot)present(observerSnapshot,null);
  }
  if(!snapshot)return;
  dt=Math.min(.1,Math.max(0,dt));const now=clock();
  for(const r of records.values()){
   const p=pos(r,now),x0=r.o.position.x,z0=r.o.position.z;
   const speed=r.hasPose?Math.min(8,Math.hypot(p.x-x0,p.z-z0)/Math.max(.016,dt)):0;
   r.hasPose=true;r.o.position.set(p.x,yAt(p.x,p.z),p.z);r.o.rotation.y=p.yaw;
   const elapsed=(now-r.actAt)/1000,swing=r.action==='strike'&&r.actTick>0?Math.max(0,RAIDER_WINDUP+RAIDER_RECOVERY-elapsed):0;
   if(r.enemy){r.model?.update({dt,t:now/1000,moving:speed>.12,chase:speed>2.5,pace:Math.max(.25,Math.min(1.5,speed/2.6)),swing,windup:RAIDER_WINDUP});}
   else{r.model?.update(dt,speed,speed>.12?'walk':'idle');}
  }
 }
 function selfFrame(){if(!own)return null;const p=pos(own,clock());return {...p,y:yAt(p.x,p.z),hp:own.a.hp,maxHp:own.a.maxHp,
  actTick:own.a.actTick,lastAct:own.a.lastAct};}
 return {accept,tick,clear,selfFrame,prepare,get modelReady(){return [...records.values()].every(r=>r.model&&!r.failed);}};
}

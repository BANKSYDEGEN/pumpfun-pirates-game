// Owner-only LOCAL practice. No network, inventory, XP, mission or save APIs.
import * as THREE from 'three';
import {createEnemies} from '../island/moneyMakers/enemies.js';
import {THORN,SOUTH_ON} from '../island/areas/southSites.js';
import {RAIDER_WINDUP,RAIDER_RECOVERY} from '../raiderMotion.js';
export const THORN_PRACTICE=Object.freeze({hp:300,waves:3,doorDamage:12,near:48,walkStep:.32,maxSearch:2300});
const routes=[
 [[286,86],[297,86],[296,77],[297,74],[298,71],[300.5,70.4]],
 [[309.4,86],[306,84],[302,79],[301,76],[302,70.4]],
 [[327,82],[321,84],[315,84],[310,82],[306,78],[305,75],[304,70.4]]
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const door=[THORN.x-2.05,THORN.z+.28];
export function planThornRoutes(toHarbor,legal){
 const all=[];const pt=p=>{const [x,z]=toHarbor(...p);return{x,z};};
 const segment=(a,b)=>{
  const n=Math.max(1,Math.ceil(dist(a,b)/THORN_PRACTICE.walkStep));
  let prev=a;
  for(let i=1;i<=n;i++){const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};if(!legal(q,prev))return false;prev=q;}
  return true;
 };
 // A short deterministic local detour only when the surveyed apron/trail
 // isn't clear. Every edge, including the exact start and goal, is swept.
 function detour(a,b){
  const step=1,open=[{...a,g:0,f:dist(a,b),parent:null}],best=new Map([[0,0]]);
  const key=(x,z)=>Math.round((x-a.x)/step)+Math.round((z-a.z)/step)*1000;
  for(let i=0;open.length&&i<THORN_PRACTICE.maxSearch;i++){
   open.sort((p,q)=>q.f-p.f);const p=open.pop();
   if(dist(p,b)<1.5&&segment(p,b)){const path=[b];for(let x=p;x.parent;x=x.parent)path.push({x:x.x,z:x.z});return path.reverse();}
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
    const q={x:p.x+dx*step,z:p.z+dz*step};
    if(dist(a,q)>48||dist(b,q)>48)continue;
    const k=key(q.x,q.z),g=p.g+Math.hypot(dx,dz);
    if(g>=(best.get(k)??Infinity)||!segment(p,q))continue;
    best.set(k,g);open.push({...q,g,f:g+dist(q,b),parent:p});
   }
  }
  return null;
 }
 for(const route of routes){
  const wanted=route.map(pt),path=[wanted[0]];if(!legal(path[0],path[0]))continue;let valid=true;
  for(let i=1;i<wanted.length;i++){
   const a=path.at(-1),b=wanted[i],leg=segment(a,b)?[b]:detour(a,b);
   if(!leg){valid=false;break;}path.push(...leg);
  }
  if(valid)all.push(path);
 }
 return all;
}
export function createThornPractice({world,layout,actor,eligible,low=false,notice=()=>{},paint=()=>{},enemyFactory=createEnemies}){
 let session=null,core=null,marker=null,seq=0,summary={state:'idle',hp:0,wave:0,remaining:0,distance:0};
 const [doorX,doorZ]=layout.footToHarbor(...door),objective={x:doorX,z:doorZ};
 const [centreX,centreZ]=layout.footToHarbor(THORN.x,THORN.z);
 const near=p=>p&&Number.isFinite(p.x+p.z)&&Math.hypot(p.x-centreX,p.z-centreZ)<=THORN_PRACTICE.near;
 const ground=(x,z)=>world.foot?.groundAt?.(...layout.harborToFoot(x,z))??world.ground(x,z);
 const legal=(q,p)=>Number.isFinite(ground(q.x,q.z))&&world.water(q.x,q.z)==null&&world.deckAt?.(q.x,q.z)==null&&
   Math.abs(ground(q.x,q.z)-ground(p.x,p.z))<.52&&!world.blocked(q.x,q.z,p.x,p.z);
 // Lower front apron, not the raised fighting deck. The native world uses
 // a layer for collision; restore the captain's layer immediately.
 const apron=fn=>{world.layer?.(THORN.y);try{return fn();}finally{world.layer?.(null);}};
 function remove(){if(core){core.clear();core.root.removeFromParent();core=null;}if(marker){marker.removeFromParent();marker.geometry.dispose();marker.material.dispose();marker=null;}}
 function show(s){summary={state:s.state,hp:s.hp,wave:s.wave,remaining:core?.alive().length||0,distance:Math.round(Math.hypot((actor()?.x??centreX)-centreX,(actor()?.z??centreZ)-centreZ))};paint(summary);}
 function stop(){remove();session=null;summary={state:'idle',hp:0,wave:0,remaining:0,distance:0};paint(summary);}
 function finish(state){
  if(!session)return;session.state=state;show(session);remove();
  notice(state==='won'?'PRACTICE WON · THORNWATCH HELD':state==='lost'?'PRACTICE LOST · POWDER DOOR BREACHED':state==='timeout'?'PRACTICE ENDED · TIME EXPIRED':'PRACTICE CANCELLED · APPROACH OR PILLY MODEL UNAVAILABLE',3000);
  session=null;
 }
 function start(proof){
  if(!SOUTH_ON||typeof proof!=='function'||!proof())return {ok:false,why:'Verified owner required.'};
  if(session)return {ok:false,why:'A practice raid is already active.'};
  session={id:++seq,proof,state:'waiting',hp:THORN_PRACTICE.hp,wave:0,delay:0,clock:0,paths:null};
  show(session);return {ok:true};
 }
 function spawnWave(s){
  s.wave++;s.state='fighting';s.delay=0;s.loadWait=0;
  const paths=s.paths;
  // One raider from each independently validated direction. A three-wave
  // siege has nine actors total, at most three live even on phones.
  for(let i=0;i<paths.length;i++){
   const path=paths[i],a=path[0],e=core.spawn('raider',a.x,a.z,{hp:45+5*(s.wave-1),tag:'thornwatch-practice',home:[a.x,a.z]});
   e.route=path;e.next=1;e.bashAt=0;e.bashDone=true;if(e.o)e.o.visible=false;
  }
  show(s);notice('THORNWATCH PRACTICE · WAVE '+s.wave+'/'+THORN_PRACTICE.waves,2000);
 }
 function directive(e){
  const s=session;if(!s||s.state!=='fighting')return {...e,hold:true,chase:false};
  if(e.hitT>0){e.bashDone=true;return {...e,hold:true,chase:false};}
  if(e.next<e.route.length){
   let q=e.route[e.next];if(dist(e,q)<.24&&e.next<e.route.length-1)q=e.route[++e.next];
   if(dist(e,q)<.33&&e.next===e.route.length-1)e.next++;
   else {const dx=q.x-e.x,dz=q.z-e.z,n=Math.hypot(dx,dz)||1;
    return {...q,chase:true,attackTarget:{x:e.x+dx/n*4,z:e.z+dz/n*4}};}
  }
  // Held pose at the real door approach: a completed, uninterrupted swing
  // costs private objective HP once. No world door collision is changed.
  e.yaw=Math.atan2(doorX-e.x,doorZ-e.z);
  if(!e.bashDone&&s.clock>=e.bashAt){
   e.bashDone=true;
   if(dist(e,objective)<3.05){s.hp=Math.max(0,s.hp-THORN_PRACTICE.doorDamage);show(s);}
  }
  if(e.swing<=0&&e.cool<=0){e.swing=RAIDER_WINDUP+RAIDER_RECOVERY;e.windup=RAIDER_WINDUP;e.cool=1.8;e.bashAt=s.clock+RAIDER_WINDUP;e.bashDone=false;}
  return {...e,chase:false,hold:true};
 }
 function begin(s){
  s.paths=apron(()=>planThornRoutes(layout.footToHarbor,legal));
  if(s.paths.length<2){finish('unavailable');return false;}
  core=enemyFactory({root:world.root,ground,blocked:(x,z,e)=>!legal({x,z},e),me:()=>actor(),low,emitKills:false,
    directive,windup:()=>RAIDER_WINDUP,hurt:()=>{},separation:1.1});
  marker=new THREE.Mesh(new THREE.RingGeometry(.6,.77,32),new THREE.MeshBasicMaterial({color:0xff9035,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));
  marker.rotation.x=-Math.PI/2;marker.position.set(doorX,ground(doorX,doorZ)+.07,doorZ+.8);world.root.add(marker);
  spawnWave(s);return true;
 }
 let nextPaint=0;
 function tick(dt){
  const s=session;if(!s)return;
  if(!s.proof()||!eligible()){stop();return;}
  const p=actor();
  if(s.state==='waiting'){if(p?.alive&&near(p))begin(s);else if((nextPaint-=dt)<=0){nextPaint=.5;show(s);}return;}
  if(!p?.alive||!near(p)){stop();notice('PRACTICE ENDED · LEFT THORNWATCH',2000);return;}
  dt=Math.max(0,Math.min(.1,dt));
  // Never run/attack as the temporary skeleton fallback. Native assets
  // must finish loading first; if unavailable, close the private event.
  let pending=false;
  for(const e of core.alive())if(e.o){e.o.visible=!!e.pilly?.root;pending||=!e.pilly?.root;}
  if(pending){if((s.loadWait+=dt)>12)finish('unavailable');return;}
  s.clock+=dt;
  if(s.clock>=180){finish('timeout');return;}
  apron(()=>core.tick(dt,s.clock));
  if(core.alive().length!==summary.remaining)show(s);
  if(!s.hp){finish('lost');return;}
  if(!core.alive().length){
   if(s.wave>=THORN_PRACTICE.waves){finish('won');return;}
   if((s.delay+=dt)>=2.5){core.clear();spawnWave(s);}
  }
 }
 const combatToken=p=>session?.state==='fighting'&&near(p)?session.id:null;
 const ready=()=>core?.alive().every(e=>!e.o||!!e.pilly?.root)===true;
 const valid=(token,p)=>token!=null&&token===combatToken(p)&&session.proof()&&eligible()&&ready();
 function sword(token,W,f,S){return valid(token,W)&&core.sword(W,f,{...S,clearPath:(x,z)=>S.clearPath?.(x,z,ground(x,z))!==false&&Math.abs(W.y-ground(x,z))<1.7});}
 function shot(token,W,x,z,f,best,dmg,vOk){
  if(!valid(token,W))return null;
  // The battle caller supplies its already truncated native shot ray.
  // No other combat pipeline receives this private hit.
  return core.shot(x,z,f,best,dmg,vOk);
 }
 function aimables(){return session?.state==='fighting'&&near(actor())&&ready()?core.aimables():[];}
 return {start,stop,tick,combatToken,sword,shot,aimables,status:()=>({...summary}),get active(){return !!session;}};
}

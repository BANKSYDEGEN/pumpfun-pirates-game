// Actual authored coastal terrain + streamed render LODs, not the flat survey fixture.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {DEEP_TREASURE_SITES,chestXZ,deepTreasureEligibility,diveTelemetry,DEEP_TREASURE_VERSION} from '../js/dock/deepTreasure.js';
import {DEEP_TREASURE_SITE_MAP} from '../supabase/functions/pvp/deepTreasure.ts';
globalThis.location={search:'?coast=1',href:'http://localhost/?coast=1'};
const FM=await import('../js/island/foot.js');
const {createCoastalWrecks}=await import('../js/seaLife.js');
const {createFreeSwim}=await import('../js/onfoot/freeSwim.js');
const terrain=FM.TERRAIN;
const oxy={entitled:true,submerged:true,airLeft:65,mode:'free_swim',divePosVerified:true,deepTreasureVersion:DEEP_TREASURE_VERSION};
const instance='pfp-harbor-1';
for(const q of DEEP_TREASURE_SITES)test('live terrain and clear swim through '+q.id,async()=>{
 const root=new T.Group(),site=createCoastalWrecks({footRoot:root,FM,quality:'low'});
 const [x,z]=chestXZ(q),c=Math.cos(q.yaw),s=Math.sin(q.yaw);
 const point=(a,b)=>[x+a*c+b*s,z-a*s+b*c];
 const cx=Math.floor((q.x-terrain.X0)/(terrain.G*terrain.CH)),cz=Math.floor((q.z-terrain.Z0)/(terrain.G*terrain.CH));
 const db=DEEP_TREASURE_SITE_MAP.get(q.id),camera={x:x+9*s,y:-15,z:z+9*c};
 let mesh,t=1;
 try{
  for(const step of [1,2,4]){
   if(mesh){root.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
   mesh=new T.Mesh(FM.chunkGeo(cx,cz,step));mesh.name='chunk_'+cx+'_'+cz;root.add(mesh);
   site.update(camera,++t);
   for(let i=0;i<150&&!root.getObjectByName('dive_'+q.id);i++)await new Promise(r=>setTimeout(r,10));
   site.update(camera,++t);
   const a=site.treasure(),g=root.getObjectByName('dive_'+q.id);
   assert(g?.visible,'enhanced site visible on actual LOD '+step);assert.equal(root.getObjectByName('coastal_sunken_wreck').visible,false);
   const [hx,hz]=FM.CO.toHarbor(a.x,a.z);assert(Math.hypot(hx-db.chestX,hz-db.chestZ,a.y-db.chestY)<.05,'server coordinate match');
  }
  // Approach from the true entrance; both physical ground and the visual site floor count.
  const world={water(a,b){const p=point(a,b),tag={}; const w=FM.waterAt(...p,tag);return tag.k==='sea'?w+17.4:null;},
   ground(a,b){const p=point(a,b);return Math.max(FM.H(...p),site.floor(...p))+17.4;},
   blocked(a,b){return FM.hitCollider(...point(a,b));},
   diveBlocked(a,y,b,eye){return site.diveBlocked(...[point(a,b)[0],y-17.4,point(a,b)[1],eye]);}};
  const w={x:0,y:14.95,z:13,speed:0,camYaw:Math.PI,yaw:Math.PI,pitch:.18,dist:7,keys:{},joy:{},body:{swim:true},active:true};
  const sw=createFreeSwim({w,world,low:true,camera:new T.PerspectiveCamera(),swimSpeed:3});
  assert(sw.enter(),'entrance is water');
  function step(){assert(sw.active);sw.swimStep(1/30);assert(!world.diveBlocked(w.x,w.y,w.z,false));assert(w.y>=world.ground(w.x,w.z)+.139);if(sw.active){sw.view(); const p=point(w.x,w.z);site.update({x:p[0],y:w.y-17.4,z:p[1]},t+=1/30);}}
  const sink=n=>{for(let j=0;j<n;j++){sw.diveDeeper();for(let i=0;i<23;i++)step();}};
  const advance=(sign,goal)=>{w.joy={on:true,x:0,y:-sign};for(let j=0;j<270&&sign*(w.z-goal)>0;j++)step();w.joy={};assert(Math.abs(w.z-goal)<.14,'actual swim clearance at '+w.z+' vs '+goal);};
  for(let i=0;i<9;i++)step();sink(8);advance(1,1.5);
  const [fx,fz]=point(w.x,w.z); const [hx,hz]=FM.CO.toHarbor(fx,fz),vw={...w,x:hx,y:w.y-17.4,z:hz};
  assert.equal(deepTreasureEligibility({active:true,w:vw,site:{id:q.id,x:db.chestX,y:db.chestY,z:db.chestZ},water:.05,oxygen:oxy,instance,evidence:diveTelemetry(vw,.05,instance)}),'ready');
  if(['deep_siren','deep_storm','deep_crimson'].includes(q.id)){advance(1,-3.8);sw.rise();for(let i=0;i<90;i++)step();assert(sw.active&&w.y<6,'roof blocks ascent');sink(4);advance(1,-15);}else advance(-1,13);
  sw.rise();for(let i=0;i<180&&sw.active;i++)step();assert(!sw.active,'clear exit to surface');
  site.update({x:x+200,z,y:-4},++t);assert.equal(root.getObjectByName('dive_'+q.id),undefined);
 }finally{site.update({x:x+200,z,y:0},++t);mesh?.geometry.dispose();mesh?.material.dispose();}
});

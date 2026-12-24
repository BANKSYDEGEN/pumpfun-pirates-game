import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {fakeDom} from './helpers/fakeDom.mjs';
import {BTN,padAction,resolve,footPromptBindings} from '../js/gamepad.js';
const dom=fakeDom({search:'?coast=1'});
const {createWalker}=await import('../js/onfoot/walker.js');
const {createCanoe,SAIL,islandSpawnRing}=await import('../js/dock/canoe.js');
const F=await import('../js/island/foot.js'),CO=await import('../js/island/coast.js');
const {insideSafeZoneH}=await import('../js/island/safeZones.js');
const {openSeaOutsideTerrain}=await import('../js/dock/world.js');
const layout={FM:F,harborToFoot:CO.fromHarbor};
// Start the seated canoe using the existing cinematic fixture API. The
// removed helm action no longer launches or seats a captain by teleport.
const deploy=(canoe,ctx)=>{const {s,docking}=ctx;const ok=canoe.tutDeploy(s,docking,{x:s.x,z:s.z,yaw:s.yaw});canoe.state.script=false;return ok;};

const scenario=(low,override={})=>{
 const canvas=dom.doc.createElement('canvas'),camera=new T.PerspectiveCamera(),scene=new T.Scene();
 const pirate={object:new T.Group(),update(){}};
 const world={ground:(x,z)=>F.H(...CO.fromHarbor(x,z)),water:(x,z)=>F.waterAt(...CO.fromHarbor(x,z)),blocked:(x,z)=>{const [fx,fz]=CO.fromHarbor(x,z);return !openSeaOutsideTerrain(F,x,z,fx,fz)&&(!F.insideTerrainWalkGrid(fx,fz)||F.hitCollider(fx,fz));},...override};
 const walker=createWalker({camera,canvas,world,pirate,touch:low,low,canExplore:()=>true});
 const ship={x:0,z:0,yaw:0,alive:true,sinking:0,anchor:true,speed:0,sail:0,turn:0,mesh:{userData:{beam:10,len:32}}};
 [ship.x,ship.z]=islandSpawnRing(24,SAIL.r*.7).find(([x,z])=>world.ground(x,z)<-12&&!insideSafeZoneH(x,z));
 const dock={mode:'sea',berths:[]},controls={enabled:true};
 const canoe=createCanoe({scene,layout,walker,pirate,world,waveY:(x,z)=>world.water(x,z)||0,low,touch:low,canvas});
 let onFoot=false;
 const ctx={s:ship,docking:dock,walker,controls,
  goSwimAt(x,z,yaw){walker.enter(x,z,yaw);onFoot=true;return true;},
  walkerExit(){walker.exit();onFoot=false;},
  goAboard(){walker.exit();onFoot=false;}
 };
 const prompts=()=>canoe.prompts({s:ship,onFoot,W:walker.w,docking:dock});
 const run=(n=1)=>{for(let i=0;i<n;i++){canoe.tick(1/60,{s:ship,joy:walker.w.joy,camera,controls,pirateObj:pirate.object});if(onFoot)walker.update(1/60);}};
 const find=(p,tag)=>[p?.a,p?.b,p?.c].find(x=>x?.tag===tag);
 return {canoe,walker,world,ship,ctx,prompts,run,find,camera,get onFoot(){return onFoot;}};
};
for(const low of [false,true])test(`${low?'Low':'High'} actual canoe + Walker exit to open sea, dive, surface and climb back three times`,()=>{
 const g=scenario(low),{canoe,walker,world,ship,ctx,prompts,run,find}=g,w=walker.w,d=walker.freeSwim;
 assert.equal(deploy(canoe,ctx),true);
 const anchor=[ship.x,ship.z,ship.yaw];
 // Paddle enough that the ship is no longer the immediate boarding target.
 canoe.onKey({code:'KeyW'},true);run(220);canoe.onKey({code:'KeyW'},false);run(110);
 assert.ok(Math.hypot(canoe.state.cx-ship.x,canoe.state.cz-ship.z)>25);
 assert.equal(insideSafeZoneH(canoe.state.cx,canoe.state.cz),false);
 const boat=[canoe.state.cx,canoe.state.cz,canoe.state.cyaw];
 assert.equal(F.insideTerrainWalkGrid(...CO.fromHarbor(...boat.slice(0,2))),false,'boat is outside authored terrain grid');
 for(let n=0;n<3;n++){
   const a=find(prompts(),'leaveCanoeSwim');assert.ok(a&&!a.disabled);
   const pa=prompts(),slots=[pa?.a,pa?.b,pa?.c],i=slots.findIndex(x=>x?.tag===a.tag);
   const input={alternateFoot:true,prompt:slots.map(x=>!!(x&&!x.disabled))};
   const button=footPromptBindings(input)[i];assert.ok(button);
   assert.equal(resolve(padAction('foot',BTN[button],{},input),input),['promptA','promptB','promptC'][i]);
   assert.equal(canoe.act(a.tag,ctx),true);assert.equal(canoe.mode,'afloat');assert.equal(g.onFoot,true);assert.ok(w.body.swim);
   assert.ok(canoe.mesh.visible);assert.ok(canoe.hullCap());assert.ok(canoe.hullCap().speed===0);
   const start=[w.x,w.z];assert.ok(d.canEnter());assert.ok(d.enter());run(70);
   assert.ok(d.depth>1.82);assert.ok(g.camera.position.y<world.water(g.camera.position.x,g.camera.position.z));
   assert.equal(find(prompts(),'boardCanoeWater'),undefined);assert.equal(canoe.act('boardCanoeWater',ctx),false);
   // Dive deeper while floating on the same spot. No boat movement from swim keys.
   d.diveDeeper();run(60);assert.ok(d.depth>3);d.rise();run(120);assert.equal(d.active,false);
   assert.equal(w.body.swim,true);assert.deepEqual([w.x,w.z],start);
   const b=find(prompts(),'boardCanoeWater');assert.ok(b);assert.equal(b.key,'E');
   assert.equal(canoe.act(b.tag,ctx),true);assert.equal(g.onFoot,false);assert.equal(canoe.mode,'canoe');run(2);
   assert.ok(pirateSeat(canoe,walker));assert.deepEqual([canoe.state.cx,canoe.state.cz,canoe.state.cyaw],boat);
   assert.deepEqual([ship.x,ship.z,ship.yaw],anchor);assert.equal(ship.anchor,true);assert.equal(ship.speed,0);assert.equal(ship.sail,0);
 }
 // Stale requests cannot create a second canoe or move the ship.
 assert.equal(canoe.act('boardCanoeWater',ctx),false);
});
function pirateSeat(canoe,walker){return canoe.mode==='canoe'&&!walker.w.active;}
test('reboard is surface-only and reach-limited; distant swimmer can return directly to anchored ship',()=>{
 const g=scenario(false),{canoe,walker,ctx,run,ship}=g;
 assert.ok(deploy(canoe,ctx));assert.ok(canoe.act('leaveCanoeSwim',ctx));
 const anchor=[ship.x,ship.z,ship.yaw],w=walker.w;
 walker.enter(w.x+200,w.z,w.yaw);
 assert.equal(canoe.act('boardCanoeWater',ctx),false);assert.equal(canoe.mode,'afloat');assert.ok(canoe.mesh.visible);
 walker.enter(ship.x+(canoe.state.cx>ship.x?-7:7),ship.z,0);
 const board=g.find(g.prompts(),'boardShipSwim');assert.ok(board);
 assert.ok(canoe.act(board.tag,ctx));assert.equal(canoe.mode,'sea');assert.equal(canoe.mesh.visible,false);
 assert.deepEqual([ship.x,ship.z,ship.yaw],anchor);
});
test('cannot dismount into blocked or shallow water, or while steering quickly',()=>{
 for(const override of [{blocked:()=>true},{water:(x,z)=>F.H(...CO.fromHarbor(x,z))+.5}]){
   const g=scenario(false,override);assert.ok(deploy(g.canoe,g.ctx));
   assert.equal(g.find(g.prompts(),'leaveCanoeSwim'),undefined);assert.equal(g.canoe.act('leaveCanoeSwim',g.ctx),false);
 }
 const g=scenario(false);deploy(g.canoe,g.ctx);
 g.canoe.onKey({code:'KeyW'},true);g.run(100);
 assert.equal(g.canoe.act('leaveCanoeSwim',g.ctx),false);assert.equal(g.canoe.mode,'canoe');
});
test('dock entry allows visual exploration everywhere in harbor, routes same E/Q/H actions and does not change safe-zone combat',()=>{
 const ix=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.match(ix,/return where==='harbor'&&!pv.spectating;/);
 assert.match(ix,/setActs\(mk\(cp\?\.a, 'E'\), mk\(cp\?\.b, 'Q'\), mk\(cp\?\.c, 'H'\)\)/);
 assert.match(ix,/cp\?\.a\?\.tag==='boardCanoeWater'/);
 assert.match(ix,/inSafe: \(x, z\) => insideSafeZoneH\(x, z\)/);
});

test('open sea outside the terrain grid is navigable within sailing disc, never outside it or on a dry/collision edge',()=>{
 const [x,z]=islandSpawnRing(24,SAIL.r*.7).find(([x,z])=>{const [fx,fz]=CO.fromHarbor(x,z);return !F.insideTerrainWalkGrid(fx,fz)&&F.H(fx,fz)<-12;});
 const [fx,fz]=CO.fromHarbor(x,z);assert.equal(openSeaOutsideTerrain(F,x,z,fx,fz),true);
 assert.equal(openSeaOutsideTerrain(F,SAIL.cx+SAIL.r+2,SAIL.cz,fx,fz),false);
 assert.equal(openSeaOutsideTerrain({...F,hitCollider:()=>true},x,z,fx,fz),false);
 assert.equal(openSeaOutsideTerrain({...F,H:()=>0},x,z,fx,fz),false);
 assert.equal(openSeaOutsideTerrain({...F,insideTerrainWalkGrid:()=>true},x,z,fx,fz),false);
 assert.equal(openSeaOutsideTerrain(F,x,z,0,0),false);
});


test('canoe BOARD SHIP requires a reachable, live ship when shown and when used',()=>{
 for(const reason of ['sinking','dead','out of reach']){
   const g=scenario(true),{canoe,ship,ctx}=g;
   assert.equal(deploy(canoe,ctx),true);
   assert.ok(g.find(g.prompts(),'boardShip'));
   if(reason==='sinking')ship.sinking=.3;
   else if(reason==='dead')ship.alive=false;
   else {
     canoe.onKey({code:'KeyW'},true);g.run(230);
     canoe.onKey({code:'KeyW'},false);g.run(90);
   }
   const before=[ship.x,ship.z,ship.yaw];
   assert.equal(g.find(g.prompts(),'boardShip'),undefined,reason);
   let returned=false;
   assert.equal(canoe.act('boardShip',{...ctx,goAboard(){returned=true;}}),false,reason);
   assert.equal(returned,false);assert.equal(canoe.mode,'canoe');
   assert.equal(canoe.mesh.visible,true);
   assert.deepEqual([ship.x,ship.z,ship.yaw],before);
   if(reason==='out of reach')assert.ok(g.find(g.prompts(),'leaveCanoeSwim'),'normal water exit stays available');
 }
 const g=scenario(true),{canoe,ship,ctx}=g;
 assert.equal(deploy(canoe,ctx),true);
 let returns=0;
 assert.ok(g.find(g.prompts(),'boardShip'));
 assert.equal(canoe.act('boardShip',{...ctx,goAboard(){returns++;}}),true);
 assert.equal(returns,1);assert.equal(canoe.mode,'sea');assert.ok(ship.anchor);
});

test('no moored Board Ship teleport: only offshore Return to Ship remains available',()=>{
  const g=scenario(true),{canoe,ship,ctx,walker}=g;
  assert.ok(deploy(canoe,ctx));
  assert.equal(g.find(g.prompts(),'boardShip')?.label,'RETURN TO SHIP');
  ctx.docking.mode='docked';
  assert.equal(g.find(g.prompts(),'boardShip'),undefined);
  assert.equal(canoe.act('boardShip',ctx),false);
  assert.equal(canoe.mode,'canoe');
  const h=scenario(true);assert.ok(deploy(h.canoe,h.ctx));
  assert.ok(h.canoe.act('leaveCanoeSwim',h.ctx));
  h.walker.enter(h.ship.x-7,h.ship.z,0);
  assert.equal(h.find(h.prompts(),'boardShipSwim')?.label,'RETURN TO SHIP');
  h.ctx.docking.mode='docked';
  assert.equal(h.find(h.prompts(),'boardShipSwim'),undefined);
  assert.equal(h.canoe.act('boardShipSwim',h.ctx),false);
  assert.equal(h.onFoot,true);
  h.ctx.docking.mode='sea';
  h.walker.enter(h.ship.x-70,h.ship.z,0);
  assert.equal(h.canoe.act('boardShipSwim',h.ctx),false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './helpers/bridgeFootFixture.mjs';
const {floor,T,F,scene}=fixture(true),Y=6.5,ROOF=13.7;
const {createPillyPatrol}=await import('../js/dock/pillyPatrol.js');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const {strongholdHit}=await import('../js/island/areas/pillyStronghold.js');
const {applyPopulationWorld,applyStrongholdStatus,strongholdPopulationEnabled}=await import('../js/worldPopulation.js');
const saved=globalThis.fetch;
globalThis.ProgressEvent??=class extends Event{constructor(name,p){super(name);Object.assign(this,p)}};
globalThis.fetch=async req=>{
 const u=new URL(req.url??String(req));
 if(u.pathname!=='/assets/pirates/items/v7/pet_pilly.glb')return saved(req);
 const bytes=readFileSync(new URL('../assets/pirates/items/v7/pet_pilly.glb',import.meta.url));
 return new Response(bytes,{headers:{'content-length':String(bytes.length)}});
};
let viewerLayer=null;
function layer(y){viewerLayer=y;floor.setLayer(y);}
function atHeight(op,x,z,y,...args){const prev=viewerLayer;layer(y);try{return floor[op](x,z,...args);}finally{layer(prev);}}
function makeFixture(low){
 const p={x:-496,y:Y,z:561,alive:true},cores=[],root=new T.Group();scene.add(root);
 let protectedView=false,damage=0,rewards=0;
 const world={root,ground:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,deckAt:()=>null,rayTrees:strongholdHit,
   groundAtHeight:(x,z,y)=>atHeight('groundAt',x,z,y),
   waterAtHeight:(x,z,y)=>atHeight('waterAt',x,z,y),
   blockedAtHeight:(x,z,y,px,pz)=>atHeight('blocked',x,z,y,px,pz)};
 const patrol=createPillyPatrol({world,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>protectedView?null:p,streamActor:()=>p,strongholdEnabled:strongholdPopulationEnabled,
   low,hurt:()=>damage++,reward:{hit:async()=>{rewards++;return{ok:false}}},enemies:ctx=>{const c=createEnemies(ctx);cores.push(c);return c;}});
 const active=()=>cores.flatMap(c=>c.list);
 return {p,patrol,active,protect:v=>protectedView=v,readDamage:()=>damage,readRewards:()=>rewards,dispose(){patrol.clear();root.removeFromParent();}};
}
let server=Date.now();
const enable=(b)=>{applyPopulationWorld({});applyStrongholdStatus(b,++server,performance.now(),true);};
test('actual world scoped blocked helper forwards previous point and always restores viewer layer',()=>{
 const src=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('  function blockProbeAtHeight('),src.indexOf('  function ledgePoseFloor('));
 // Build a lexical copy of the exact scoped helper and verify it forwards
 // the prior point, including restoring the global layer after exceptions.
 const f=Function('let lhLayer=13.7;const calls=[],args=[];let fault=false;function layer(y){lhLayer=y;calls.push(y)};function blocked(...a){args.push([lhLayer,...a]);if(fault)throw Error("probe");return true};'+code+';return {blockProbeAtHeight,calls,args,layer:()=>lhLayer,fault:()=>fault=true};')();
 assert.equal(f.blockProbeAtHeight(1,2,6.5,3,4),true);
 assert.deepEqual(f.args,[[6.5,1,2,3,4]]);assert.deepEqual(f.calls,[6.5,13.7]);assert.equal(f.layer(),13.7);
 f.fault();assert.throws(()=>f.blockProbeAtHeight(1,2,6.5,3,4),/probe/);
 assert.equal(f.layer(),13.7);assert.match(src,/blockedAtHeight:blockProbeAtHeight/);
});
test('raw gallery floor and roof independently remain correct; a real guard no longer snaps to viewer roof',()=>{
 const q=makeFixture(true);enable(true);
 try{
  layer(Y);for(let i=0;i<130;i++)q.patrol.tick(.05,true);const e=q.active()[0];assert.ok(e);
  const [x,z]=[-516,604.375];assert.equal(floor.groundAt(x,z),Y);assert.equal(floor.blocked(x,z),false);
  // Start inside the newly traversable lower gallery, not a fabricated
  // height: the real opposite floor exists at the very same x/z.
  e.x=x;e.z=z;e.o.position.set(x,Y,z);
  q.p.x=x;q.p.z=z;q.p.y=ROOF;layer(ROOF);
  assert.equal(floor.groundAt(x,z),ROOF);
  for(let i=0;i<12;i++){q.patrol.tick(.05,true);assert.ok(Math.abs(e.o.position.y-Y)<.65);}
  assert.equal(floor.groundAt(x,z),ROOF,'guard probe restores viewer actual roof layer');
  assert.deepEqual(q.patrol.crewTargets(),[]);assert.equal(q.patrol.sword(q.p,{x:1,z:0},{reach:2.2,arc:1.2}),false);
  assert.equal(q.readDamage(),0);assert.equal(q.readRewards(),0);
  // Move to lower gallery: exact same coordinate now remains ordinary
  // walkable ground and a local guard can see/fight an eligible visitor.
  q.p.y=Y;layer(Y);
  for(let i=0;i<100;i++)q.patrol.tick(.05,true);
  assert.ok(q.active().every(a=>Math.abs(a.o.position.y-Y)<.65));
  assert.ok(q.active().some(a=>a.alertUntil>0),'ordinary lower-gallery combat still alerts');assert.equal(q.readRewards(),0);
  assert.equal(floor.groundAt(x,z),Y);
 }finally{q.dispose();layer(null)}
});
for(const low of [true,false])test('all twelve actual GLB guards keep courtyard layer under roof viewer; protection and caps unchanged '+(low?'Low':'High'),async()=>{
 const q=makeFixture(low);enable(true);q.protect(true);layer(ROOF);
 try{
  const seen=new Set(),cap=low?4:8;
  for(const [x,z] of [[-516,596],[-452,565],[-388,596]]){
   q.p.x=x;q.p.z=z;q.p.y=ROOF;assert.equal(floor.groundAt(x,z),ROOF);
   for(let i=0;i<180;i++){
    q.patrol.tick(.05,true);assert.ok(q.active().length<=cap);
    for(const e of q.active()){seen.add(e.spawnId);assert.ok(Math.abs(e.o.position.y-Y)<.65,JSON.stringify([x,z,e.spawnId,e.o.position.y]));}
   }
   for(let i=0;i<200&&q.active().some(e=>e.pilly?.pending);i++)await new Promise(r=>setTimeout(r,10));
   assert.ok(q.active().length>0);assert.ok(q.active().every(e=>e.pilly?.root?.parent===e.o));
   assert.equal(floor.groundAt(x,z),ROOF);assert.deepEqual(q.patrol.crewTargets(),[]);assert.equal(q.patrol.sword(q.p,{x:1,z:0},{reach:2.2}),false);assert.equal(q.patrol.hit({e:q.active()[0]},20),false);
  }
  assert.deepEqual([...seen].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>40+i));
  assert.equal(q.readDamage(),0);assert.equal(q.readRewards(),0);
  enable(false);q.patrol.tick(.05,true);assert.equal(q.active().length,0);
  enable(true);for(let i=0;i<40;i++)q.patrol.tick(.05,true);assert.ok(q.active().length);
  applyPopulationWorld({'!pop_land_pilly':{enabled:false}});q.patrol.tick(.05,true);assert.equal(q.active().length,0);
  applyPopulationWorld({});for(let i=0;i<40;i++)q.patrol.tick(.05,true);assert.ok(q.active().length);
  q.patrol.tick(.05,false);assert.equal(q.active().length,0);
 }finally{q.dispose();layer(null)}
});
test('ordinary guard naturally chases from courtyard into real lower gallery, then remains below roof viewer',()=>{
 const q=makeFixture(true);enable(true);layer(Y);
 try{
  for(let i=0;i<130;i++)q.patrol.tick(.05,true);
  q.p.x=-516;q.p.z=604.375;q.p.y=Y;let entered=0;
  for(let i=0;i<700;i++){
   q.patrol.tick(.05,true);
   for(const e of q.active())if(e.x<-513&&Math.abs(e.z-596)<20){entered++;assert.ok(Math.abs(e.o.position.y-Y)<.65);}
  }
  const e=q.active().find(e=>e.x<-513&&Math.abs(e.z-596)<20);
  assert.ok(entered>0&&e,'ordinary chase naturally reaches the newly open gallery');
  console.log('natural gallery samples',entered);
  q.p.x=e.x;q.p.z=e.z;q.p.y=ROOF;layer(ROOF);
  assert.equal(floor.groundAt(q.p.x,q.p.z),ROOF);
  const previousDamage=q.readDamage();
  for(let i=0;i<40;i++){q.patrol.tick(.05,true);assert.ok(q.active().every(a=>Math.abs(a.o.position.y-Y)<.65));}
  assert.equal(q.readDamage(),previousDamage);assert.equal(q.readRewards(),0);
  assert.equal(floor.groundAt(q.p.x,q.p.z),ROOF);
 }finally{q.dispose();layer(null);}
});

import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const THREE=await import('three');
const F=await import('../js/island/foot.js');
const SAFE=await import('../js/island/safeZones.js');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const {createPillyPatrol,PATROL_SITES,PATROL_TOTAL}=await import('../js/dock/pillyPatrol.js');
const {createPatrolRewards}=await import('../js/dock/pillyRewards.js');
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);F.buildInland(atlas,true,[]);F.buildCoast(atlas,true,[],false);
test('40 unique slots and every camp ring dry, contested, clear of authored POIs and decks',()=>{
 assert.equal(PATROL_TOTAL,40);
 const ids=PATROL_SITES.flatMap(s=>s.stops.map((_,i)=>s.firstId+i));
 assert.deepEqual(ids,Array.from({length:40},(_,i)=>i));
 for(const s of PATROL_SITES){
  const [x,z]=s.home;
  for(let r=0;r<=24;r+=3)for(let a=0;a<Math.PI*2;a+=Math.PI/16){
   const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
   assert.equal(SAFE.pointInPoly(u,v),false,[x,z,u,v]);
   assert.equal(F.waterAt(u,v),null,[x,z,u,v]);
   assert.equal(F.areaDeckAt(u,v),null,[x,z,u,v]);
  }
  for(const [i,p] of s.stops.entries()){
   assert.ok(F.H(...p)>4);
   assert.equal(F.hitCollider(...p,.65),false);
   const q=s.stops[(i+1)%4];
   for(let j=0;j<=20;j++){
    const u=p[0]+(q[0]-p[0])*j/20,v=p[1]+(q[1]-p[1])*j/20;
    assert.equal(F.hitCollider(u,v,.65),false,[s.home,i,j,u,v]);
   }
  }
  assert.ok(F.FOOT_POIS.every(q=>Math.hypot(q.x-x,q.z-z)>36));
 }
});
test('both tiers stream four enemies per camp with 40 stable slots and no stranded actors',()=>{
 const oldDoc=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
 try{
  for(const low of [true,false]){
   const p={x:0,y:0,z:0,alive:true},cores=[];
   const patrol=createPillyPatrol({world:{root:new THREE.Group(),ground:()=>0,water:()=>null,blocked:()=>false},
    layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>p,low,
    enemies:ctx=>{const c=createEnemies(ctx);cores.push(c);const spawn=c.spawn;
    c.spawn=(k,x,z,o)=>spawn(k,x,z,{...o,pilly:false});return c;}});
   const seen=[];
   for(const site of PATROL_SITES){
    // Approach from a direction whose nearest camp is this one.
    const [x,z]=site.home;Object.assign(p,{x:x+38,z});
    for(let j=0;j<110;j++)patrol.tick(.05,true);
    const active=cores.flatMap(c=>c.list);
    assert.equal(active.length,4,[low,site.home]);
    assert.deepEqual(active.map(e=>e.spawnId).sort((a,b)=>a-b),[0,1,2,3].map(i=>site.firstId+i));
    seen.push(...active.map(e=>e.spawnId));
    assert.ok(active.every(e=>Math.hypot(e.x-x,e.z-z)<=24));
   }
   assert.equal(new Set(seen).size,40);
   patrol.tick(.05,false);assert.ok(cores.every(c=>!c.list.length));
  }
 }finally{globalThis.document=oldDoc;}
});
test('reward client starts authenticated encounter; only confirmed fatal receipt pays and announces',async()=>{
 const calls=[],gold=[],notices=[];
 let n=0;
 const reward=createPatrolRewards({call:async(a,b)=>{calls.push([a,b]);if(a.endsWith('start'))return {ok:true,encounter:'abc',hp:45};
  n++;return n===1?{ok:true,hp:25,dead:false,delta:0}:n===2?{ok:false,error:'hit cadence',left_s:1}:n===3?{ok:true,hp:5,dead:false,delta:0}:{ok:true,hp:0,dead:true,delta:50,gold:1050,rev:5};},
  credit:r=>gold.push(r.gold),notify:m=>notices.push(m),refreshPresence:async()=>{},netId:()=> 'net'});
 const e={},s={spawn:3,x:1,z:2,enemyX:3,enemyZ:4,weapon:'sword',damage:20};
 assert.equal((await reward.hit(e,s)).hp,25);
 assert.equal((await reward.hit(e,s)).cooldown,undefined);
 assert.equal((await reward.hit(e,s)).hp,5);
 const r=await reward.hit(e,s);assert.equal(r.hp,0);
 assert.deepEqual(gold,[1050]);assert.equal(notices.filter(m=>m.includes('+50')).length,1);
 assert.equal(calls.filter(([a])=>a.endsWith('start')).length,1);
 assert.equal(new Set(calls.map(([,b])=>b.reqId)).size,5);
});
test('network retry reuses request; rejection never credits; cooldown distinct from cadence',async()=>{
 const calls=[],gold=[];
 const reward=createPatrolRewards({call:async(a,b)=>{calls.push([a,b]);if(calls.length===1)return {ok:false,error:'offline'};return {ok:false,error:'respawn cooldown',left_s:32};},credit:r=>gold.push(r)});
 const r=await reward.hit({}, {spawn:1,x:1,z:2});
 assert.deepEqual(r,{cooldown:32});assert.equal(calls[0][1].reqId,calls[1][1].reqId);assert.deepEqual(gold,[]);
});
test('actual patrol HP waits for server and only confirmed fatal receipt emits drop burst',async()=>{
 const oldDoc=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
 try{
  const site=PATROL_SITES[0],p={x:site.home[0]+42,z:site.home[1],y:0,alive:true};
  let core,resolve;
  const patrol=createPillyPatrol({sites:[site],world:{root:new THREE.Group(),ground:()=>0,water:()=>null,blocked:()=>false},
   layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>p,low:true,
   reward:{hit:()=>new Promise(r=>{resolve=r;})},
   enemies:ctx=>{core=createEnemies(ctx);const spawn=core.spawn;core.spawn=(k,x,z,o)=>spawn(k,x,z,{...o,pilly:false});return core;}});
  patrol.tick(.05,true);const e=core.list[0];assert.ok(e);
  Object.assign(p,{x:e.x+1,z:e.z});
  patrol.hit({e},21);assert.equal(e.hp,45);assert.ok(e.rewardBusy);
  resolve({ok:false,error:'hit cadence',hp:45});
  await new Promise(r=>setImmediate(r));assert.equal(e.hp,45);
  patrol.hit({e},21);resolve({ok:true,hp:24,dead:false,delta:0});
  await new Promise(r=>setImmediate(r));assert.equal(e.hp,24);
  patrol.hit({e},21);resolve({ok:true,hp:3,dead:false,delta:0});
  await new Promise(r=>setImmediate(r));assert.equal(e.hp,3);
  patrol.hit({e},21);resolve({ok:true,hp:0,dead:true,delta:50,gold:50});
  await new Promise(r=>setImmediate(r));assert.equal(e.hp,0);
  assert.equal(core.root.children.filter(o=>o.name==='pilly_reward_coin').length,3);
  patrol.tick(.05,false);assert.equal(core.root.children.length,0);
 }finally{globalThis.document=oldDoc;}
});

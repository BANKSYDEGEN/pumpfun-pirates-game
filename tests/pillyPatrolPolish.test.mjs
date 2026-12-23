import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js'),{pillyBodyShot,PATROL_FLINCH,LAND_PILLY_HIT_R}=await import('../js/raiderMotion.js'),{patrolFormation,createPillyPatrol,PATROL_SITE,PATROL_SEPARATION}=await import('../js/dock/pillyPatrol.js');
const painted=[];globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(t){painted.push(t);}})})};
test('actual bar material becomes visible only after receipt-backed HP changes and disappears on heal/KO',async()=>{
 const me={x:100,z:100,y:0,alive:true},root=new T.Group(),core=createEnemies({root,ground:()=>0,me:()=>me,emitKills:false});
 const e=core.spawn('raider',100,100,{pilly:false,tag:'local_patrol'});e.pilly={root:new T.Group(),hitRadius:LAND_PILLY_HIT_R};
 assert.equal(e.bar.material.visible,false);assert.equal(e.bar.material.depthTest,true);
 e.wind=.5;e.aim={};core.react(e,'musket');assert.equal(e.hp,45);assert.equal(e.aim,null);assert.equal(e.wind,0);assert.equal(e.hitT,PATROL_FLINCH);assert.equal(e.bar.material.visible,false);
 core.damage(e,19,'musket');assert.equal(e.hp,26);assert.equal(e.bar.visible,true);assert.equal(e.bar.material.visible,true);assert.ok(!painted.some(s=>s.includes(' / ')),'bar has no numeric HP text');assert.ok(!painted.some(s=>/^−\d/.test(s)),'no floating damage numbers');
 core.syncHp(e,45);assert.equal(e.bar.material.visible,false);core.damage(e,45,'musket');assert.equal(e.bar.material.visible,false);
});
test('round crown and feet reject empty-cylinder corner shots, central body retains forgiving hit radius',()=>{
 const e={x:.77,z:4,K:{scale:1},hp:45,pilly:{hitRadius:LAND_PILLY_HIT_R}};
 const f={x:0,z:1},at=y=>(_d,a,b)=>y>=a&&y<=b;
 assert.ok(pillyBodyShot(e,()=>0,0,0,f,9,at(1.1))!==null);
 assert.equal(pillyBodyShot(e,()=>0,0,0,f,9,at(1.84)),null);
 assert.equal(pillyBodyShot(e,()=>0,0,0,f,9,at(.10)),null);
 e.x=.3;assert.ok(pillyBodyShot(e,()=>0,0,0,f,9,at(1.84))!==null);
 assert.equal(pillyBodyShot(e,()=>0,0,0,f,3,at(1.84)),null);
});
test('four overlapping guards separate even while windup holds them and do not push through a wall',()=>{
 const root=new T.Group(),cap={x:0,z:0,alive:true},core=createEnemies({root,ground:()=>0,me:()=>cap,emitKills:false,separation:PATROL_SEPARATION,blocked:(x,z)=>x < -2.5||z < -2.5||x>2.5||z>2.5,directive:e=>({x:e.x,z:e.z,chase:false,hold:true})});
 for(let i=0;i<4;i++)core.spawn('raider',0,0,{pilly:false,tag:'local_patrol'});
 for(let i=0;i<150;i++)core.tick(.033,i*.033);
 let min=100;
 for(const e of core.list){assert.ok(Math.abs(e.x)<=2.5&&Math.abs(e.z)<=2.5);for(const q of core.list)if(q!==e)min=Math.min(min,Math.hypot(e.x-q.x,e.z-q.z));}
 assert.ok(min>1.70,min);
});
test('formation chooses separate attack lanes and never treats the lane as the victim',()=>{
 const p={x:10,z:10},mates=Array.from({length:4},(_,slot)=>({x:0,z:0,hx:0,hz:0,slot,marksman:slot===3}));
 const lanes=mates.map(e=>patrolFormation(e,p,()=>true,mates));
 assert.ok(lanes.slice(0,3).every(q=>Math.abs(Math.hypot(q.x-p.x,q.z-p.z)-1.52)<1e-9));
 assert.ok(Math.hypot(lanes[3].x-p.x,lanes[3].z-p.z)>6);
 for(let i=0;i<lanes.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(lanes[i].x-lanes[j].x,lanes[i].z-lanes[j].z)>1.8);
});
test('patrol HP remains unchanged while server receipt pending; denied shot cannot mint loot or damage',async()=>{
 const [x,z]=PATROL_SITE.home,p={x,y:0,z,alive:true};let finish,core;
 const world={root:new T.Group(),ground:()=>0,water:()=>null,blocked:()=>false};
 const patrol=createPillyPatrol({sites:[PATROL_SITE],world,actor:()=>p,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},reward:{hit:()=>new Promise(r=>finish=r)},enemies:ctx=>{core=createEnemies(ctx);return core;}});
 const e=core.spawn('raider',x,z+2,{pilly:false,tag:'local_patrol'});Object.assign(e,{pilly:{root:new T.Group(),hitRadius:LAND_PILLY_HIT_R},spawnId:1,slot:0});
 patrol.hit({e},19);assert.equal(e.hp,45);assert.ok(e.hitT>0);finish({ok:false});await new Promise(r=>setImmediate(r));assert.equal(e.hp,45);assert.equal(e.bar.material.visible,false);
 patrol.hit({e},19);finish({ok:true,hp:26});await new Promise(r=>setImmediate(r));assert.equal(e.hp,26);assert.equal(e.bar.material.visible,true);
});

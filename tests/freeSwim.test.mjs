import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
import {BTN,padAction,resolve} from '../js/gamepad.js';
const dom=fakeDom();
const {createWalker}=await import('../js/onfoot/walker.js');
const {PHYS}=await import('../js/onfoot/physics.js');
const F=await import('../js/island/foot.js');
const points=[
  {id:'sea',xyz:[245,310],yaw:0},
  {id:'lake',xyz:[-210,-135],yaw:0},
  {id:'river',xyz:[-120,-97],yaw:Math.PI/2},
];
function game(low,world,canExplore) {
 const camera=new T.PerspectiveCamera(),canvas=dom.doc.createElement('canvas');
 const pirate={object:new T.Group(),update(){}};
 const walker=createWalker({camera,canvas,world,pirate,low,touch:low,canExplore});
 const run=(f=1)=>{for(let k=0;k<f;k++)walker.update(1/60);};
 const key=(code,down=true)=>walker.onKey({code,preventDefault(){}},down);
 return {walker,camera,run,key};
}
function geoWorld(){
 let layer=null;
 const ground=(x,z)=>F.H(x,z), water=(x,z)=>F.waterAt(x,z);
 const blocked=(x,z)=>!Number.isFinite(F.H(x,z))||F.hitCollider(x,z);
 return {ground,water,blocked,layer:v=>{layer=v;},get ly(){return layer;}};
}
for(const low of [true,false])for(const p of points)test(`${p.id} · ${low?'Low':'High'} real Walker can move below the surface and return repeatedly`,()=>{
 const world=geoWorld(), g=game(low,world), w=g.walker.w, d=g.walker.freeSwim;
 g.walker.enter(...p.xyz,p.yaw);g.run();
 world.water(w.x,w.z);assert.equal(F.WATER_KIND.k,p.id);
 assert.equal(d.canEnter(),true);
 for(let rep=0;rep<3;rep++){
   const [x,z]=[w.x,w.z];
   assert.equal(d.enter(),true);g.run(52);
   assert.ok(d.active); assert.ok(d.depth>=1.82);
   assert.ok(g.camera.position.y<world.water(g.camera.position.x,g.camera.position.z));
   assert.ok(g.camera.position.y>world.ground(g.camera.position.x,g.camera.position.z)+.12);
   const a=d.prompts();
   assert.equal(a.a.key,'E');assert.equal(a.b.key,'Q');
   const padA=resolve(padAction('foot',BTN.A,{}, {alternateFoot:true}),{prompt:[!!a.a,!!a.b]});
   const padX=resolve(padAction('foot',BTN.X,{}, {alternateFoot:true}),{prompt:[!!a.a,!!a.b]});
   assert.equal(padA,'promptA');assert.equal(padX,'promptB');
   a.b.fn(); // also the actual second touch action
   if(low)Object.assign(w.joy,{on:true,x:0,y:-.84});else g.key('KeyW',true);
   const start=world.water(w.x,w.z);g.run(13);
   assert.ok(Math.hypot(w.x-x,w.z-z)>.18,'underwater swim moves horizontally');
   assert.ok(w.y>=world.ground(w.x,w.z)+.138,'feet stop at the bed');
   assert.ok(w.y<start-1.7,'head remains under the water');
   assert.ok(w.speed<=PHYS.swim[0]+.001,'never faster than existing normal swim');
   g.key('KeyW',false);w.joy.on=false;w.joy.x=0;w.joy.y=0;
   const end=[w.x,w.z];a.a.fn();g.run(125);
   assert.equal(d.active,false);assert.equal(w.freeSwimming,false);assert.equal(w.body.swim,true);
   assert.deepEqual([w.x,w.z],end);assert.ok(Math.abs(w.y-(world.water(...end)-PHYS.float))<1e-6);
   assert.ok(g.camera.position.y>world.water(g.camera.position.x,g.camera.position.z));
   assert.equal(world.ly,null,'does not leave the shared collision layer pinned');
 }
});
test('Shallow, solid and dry boundaries protect both body and underwater camera; no persistent state',()=>{
 const world={
   ground:(x,z)=>z>=4?-1.0:-6,
   water:(x,z)=>z<-1||x>4?null:0,
   blocked:(x,z)=>z<-.55||x>1.15,
 };
 const g=game(false,world), w=g.walker.w,d=g.walker.freeSwim;
 g.walker.enter(0,6,0);g.run();assert.equal(d.canEnter(),false,'wading does not dive');
 g.walker.enter(0,0,0);g.run();assert.equal(d.enter(),true);
 g.run(60);assert.ok(g.camera.position.z>=-.55,'booms shorten before the obstruction');
 g.key('KeyW');g.run(90);g.key('KeyW',false);
 assert.ok(w.z<4,'cannot swim underwater through the bank');
 assert.ok(w.y>world.ground(w.x,w.z));
 g.key('KeyD');g.run(60);g.key('KeyD',false);
 assert.ok(w.x<=1.15,'cannot cross a solid underwater blocker');
 assert.equal(d.active,true);
 g.walker.exit();assert.equal(d.active,false);
 g.walker.enter(0,0,0);g.run();assert.equal(d.enter(),true);
 g.walker.w.adminHook=()=>true;g.run();
 assert.equal(d.active,false,'existing administrative movement owns its frame');
});
test('salvage/ladder rides retain their controls and cannot overlap free swim',()=>{
 const g=game(false,geoWorld()),w=g.walker.w,d=g.walker.freeSwim;
 g.walker.enter(...points[0].xyz,0);g.run();
 w.ride=()=> 'active';assert.equal(d.canEnter(),false);
 w.ride=null;g.run();assert.equal(d.enter(),true);
 w.ride=()=> 'active';g.run();assert.equal(d.active,false);
});

test('shared bounded river drift applies during shallow submergence and while rising, never through its bank',()=>{
 const world={ground:()=>-7,water:()=>0,blocked:(x)=>x>2.1,current:(_x,_z,_y,out)=>Object.assign(out,{x:.85,z:0})};
 const g=game(true,world), w=g.walker.w,d=g.walker.freeSwim;
 g.walker.enter(0,0,0);g.run();assert.equal(d.enter(),true);
 g.run(90);
 assert.ok(w.x>1.2&&w.x<1.34);assert.equal(w.speed,0,'idle current is not a speed boost');
 d.rise();g.run(70);assert.equal(d.active,false);
 assert.ok(w.x>1.35 && w.x<=2.1,'rise takes the same collision-respecting current');
});

test('Denied safe-zone entry does not offer a dive or accept a stale dive activation',()=>{
 const world={ground:()=>-8,water:()=>0,blocked:()=>false};
 const g=game(false,world,(x)=>x<.5),d=g.walker.freeSwim;
 g.walker.enter(1,0,0);g.run();
 assert.equal(d.canEnter(),false);assert.equal(d.enter(),false);assert.equal(d.prompts(),null);
});

test('Input, river drift and underwater camera stop at the protected boundary; manual surface stays available',()=>{
 const world={ground:()=>-8,water:()=>0,blocked:()=>false,current:(_x,_z,_y,out)=>Object.assign(out,{x:1.15,z:0})};
 const g=game(true,world,(x,z)=>x<.7&&z>-.1),w=g.walker.w,d=g.walker.freeSwim;
 g.walker.enter(0,0,0);g.run();assert.equal(d.enter(),true);
 g.run(70);assert.ok(w.x>.6&&w.x<.7,'drift reaches but does not cross boundary');
 assert.ok(g.camera.position.z>-.1,'camera does not cross boundary');
 g.key('KeyD');g.run(25);g.key('KeyD',false);assert.ok(w.x<.7);
 assert.equal(d.prompts().a.fn(),true);
 for(let i=0;i<110&&d.active;i++){g.run();assert.ok(w.x<.7);}
 assert.equal(d.active,false);assert.equal(w.body.swim,true);
});

test('Joining a shared combat room while submerged starts vertical-only ascent and permits manual surface',()=>{
 let shared=false;
 const world={ground:()=>-8,water:()=>0,blocked:()=>false,current:(_x,_z,_y,out)=>Object.assign(out,{x:1.15,z:0})};
 const g=game(false,world,()=>!shared),w=g.walker.w,d=g.walker.freeSwim;
 g.walker.enter(0,0,0);g.run();assert.equal(d.enter(),true);g.run(60);
 assert.ok(d.depth>2);const [x,z,y]=[w.x,w.z,w.y];
 shared=true;g.key('KeyW');g.run();
 assert.ok(d.active&&d.rising);assert.ok(w.y>y);assert.deepEqual([w.x,w.z],[x,z]);
 assert.equal(d.prompts().b,null);assert.equal(d.diveDeeper(),false);
 assert.equal(d.prompts().a.fn(),true);
 for(let i=0;i<100&&d.active;i++){g.run();assert.deepEqual([w.x,w.z],[x,z]);}
 assert.equal(d.active,false);assert.equal(d.canEnter(),false);
});

for (const kind of ['keyboard','stick']) test(`${kind}: view pitches the forward stroke, strafing holds depth, and up swims naturally to the surface`,()=>{
 const world={ground:()=>-30,water:()=>0,blocked:()=>false};
 const g=game(kind==='stick',world),w=g.walker.w,d=g.walker.freeSwim;
 const stroke=(f,s=0)=>{if(kind==='stick')Object.assign(w.joy,{on:!!(f||s),x:s,y:-f});
   else for(const [k,v] of [['KeyW',f>0],['KeyS',f<0],['KeyD',s>0],['KeyA',s<0]])g.key(k,v);};
 g.walker.enter(0,0,0);w.pitch=.9;g.run(1);
 // Looking down + pushing forward in ordinary surface swim does not auto-dive.
 stroke(1);g.run(25);assert.equal(d.active,false);
 stroke(0);assert.equal(d.enter(),true);g.run(70);assert.ok(d.depth>2);
 const start=d.depth,z0=w.z;stroke(1);g.run(60);
 assert.ok(d.depth>start+1.8&&w.z>z0+1.1,'down and forward translate along the down-facing camera');
 const dir=g.camera.getWorldDirection(new T.Vector3());
 assert.ok(Math.abs(dir.y+Math.sin(w.pitch))<1e-6,'third-person lens follows exact pitch');
 const deep=d.depth;
 stroke(0,1);g.run(36);assert.ok(Math.abs(d.depth-deep)<1e-6&&w.x<-.4,'strafe does not dive');
 stroke(-1);g.run(17);assert.ok(d.depth<deep-.2,'back swims in the opposite direction');
 const beforeRise=d.depth;
 w.pitch=-.92;stroke(1);g.run(12);assert.ok(d.depth<beforeRise-.2,'view upward ascends immediately');
 g.run(150);assert.equal(d.active,false);assert.equal(w.body.swim,true);
});

test('pitch cannot bypass physical roof, seabed, vertical limits or manual dive/surface buttons',()=>{
 let roof=true;
 const world={ground:()=>-5,water:()=>0,blocked:()=>false,
    diveBlocked:(_,y)=>roof&&y>-2.2&&y<-.7};
 const g=game(false,world),w=g.walker.w,d=g.walker.freeSwim;
 roof=false;g.walker.enter(0,0,0);g.run();assert.equal(d.enter(),true);g.run(80);roof=true;
 w.pitch=-1.3;g.key('KeyW');g.run(100);assert.ok(d.active&&d.depth>=2.19,'cannot pierce overhead with view stroke');
 d.prompts().b.fn();g.run(32);assert.ok(d.depth>3.2,'explicit down wins over looking up');
 w.pitch=1.29;g.run(150);assert.ok(d.depth<=4.861&&d.depth>4.8,'bottom clearance retained');
 g.key('KeyW',false);assert.equal(d.rise(),true);g.run(130);
 assert.ok(d.active&&d.rising&&d.depth>=2.19);assert.equal(d.prompts().a.label,'SWIM OUT TO SURFACE');
 roof=false;g.run(130);assert.equal(d.active,false,'manual surface still exits when clear');
});

import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {swimMesh}=await import('../js/swimRig.js');
const {seaLife,SHARK_ENCOUNTER}=await import('../js/seaLife.js');
const {coastalMesh}=await import('../js/coastalRig.js');
const {LENGTH,ASPECT,groupSize,ageScale,glide,strikeMotion,strikeState,baitSchool}=await import('../js/marineV9.js');

test('reference lengths match model and encounter scale',()=>{
 assert.equal(LENGTH.shark,SHARK_ENCOUNTER.length);
 for(const [kind,length] of Object.entries(LENGTH)){
   const mesh=ASPECT[kind]?coastalMesh(kind,false,1):swimMesh(kind,false,1,{value:0});
   mesh.geometry.computeBoundingBox();
   const {min,max}=mesh.geometry.boundingBox;
   assert.ok(Math.abs(length*(max.z-min.z)/(ASPECT[kind]||1)-length)<.002,kind);
   mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
 }
});
test('family sizes, independent large hunters and calf proportions',()=>{
 for(const [kind,lo,hi] of [['dolphin',6,11],['orca',4,7],['blacktip',2,4],['bait',72,120],['blueWhale',1,1],['whale',1,2],['tiger',1,1],['shark',1,1],['pike',1,1],['hammerhead',1,1]]){
   assert.equal(groupSize(kind,'ultra',0),lo);assert.equal(groupSize(kind,'ultra'),hi);
   for(let i=0;i<40;i++){
     const seed=i/39;assert.ok(groupSize(kind,'low',seed)<=groupSize(kind,'ultra',seed));
   }
 }
 assert.ok(ageScale('dolphin',2)<ageScale('dolphin',1));
 assert.ok(ageScale('orca',2)<ageScale('orca',1));
});
test('analytic glide has positive speed consistent with displacement',()=>{
 for(const k of Object.keys(LENGTH))for(let i=0;i<50;i++){
    const t=i*1.74;
    const a=glide(k,t-.001,1.78,1,{}),b=glide(k,t+.001,1.78,1,{}),c=glide(k,t,1.78,1,{});
    assert.ok(c.speed>.37&&c.effort>0);
    assert.ok(Math.abs((b.distance-a.distance)/.002+1-c.speed)<.00001);
 }
});
test('great white bite opens, closes and recovers without jumping stroke phase at different frame rates',()=>{
 const outcomes=[];
 for(const fps of [20,60,120]){
   const strike=strikeState(),step=1/fps;
   for(const [phase,dur] of [['approach',1],['windup',1.1],['lunge',.4],['retreat',.5]]){
     for(let i=0;i<Math.round(dur*fps);i++){
       const a=strike.phase;strikeMotion(strike,step,phase,i*step,.32);
       assert.ok(strike.phase>a&&strike.phase-a<7*step);
     }
     if(phase==='lunge')assert.ok(strike.gape>.96);
   }
   assert.ok(strike.gape<.09);
   outcomes.push(strike.phase);
 }
 assert.ok(Math.max(...outcomes)-Math.min(...outcomes)<.1);
 const mesh=swimMesh('shark',false,2,{value:1e6});
 const shader={...T.ShaderLib.phong,uniforms:{}};mesh.material.onBeforeCompile(shader);
 mesh.userData.pose(0,2,0,1,.08,1,14);
 const data=shader.uniforms.swimBones.value.image.data;
 assert.equal(data[35],1);assert.ok(data[71]<.2);
 assert.ok(mesh.geometry.attributes.mandible.array.some(v=>v===1));
 assert.ok(mesh.geometry.attributes.enamel.array.some(v=>v<0));
 assert.match(shader.vertexShader,/jawSwing/);
});
for(const tier of ['low','high','ultra'])test('submerged bait school is bounded, lazily built, and clears on blocked water '+tier,()=>{
 const s=new T.Scene(),water={isFree:()=>true,harborZone:{wildlifeLand:()=>false}};
 const run=seaLife(s,water,()=>0,tier,null,null,null,null,{defer:true});
 const focus={x:44,z:23},view={submerged:true,camera:{x:44,y:-4,z:23},shoreGround:()=>-16};
 for(let i=0;i<20;i++){
    const before=s.children.length;run(i/30,focus,true,view);assert.ok(s.children.length<=before+1);
 }
 const g=s.getObjectByName('sea_baitfish');assert.ok(g?.visible);
 assert.ok(g.count>=groupSize('bait',tier,0)&&g.count<=groupSize('bait',tier));
 assert.ok(g.instanceMatrix.array.every(Number.isFinite));
 for(let i=0;i<g.count;i++)assert.ok(g.instanceMatrix.array[16*i+13]<-1);
 assert.equal(s.children.filter(m=>m.name==='sea_baitfish').length,1);
 water.harborZone={wildlifeLand:()=>true};run(1,focus,true,view);
 assert.equal(g.count,0);assert.ok(!g.visible);run(1.1,focus,false,view);assert.ok(s.children.every(m=>!m.visible));
});
test('baitfish split around an approaching diver and re-form after exit',()=>{
 for(const fps of [24,60]){
   const mesh=swimMesh('bait',true,120,{value:0}),school=baitSchool();
   let ratio;
   for(let k=0;k<fps;k++)ratio=school.tick(mesh,k/fps,1/fps,100,0,-3,0,0,{x:0,y:-3,z:0});
   assert.ok(ratio>.99);
   for(let i=0;i<100;i++){
     const a=mesh.instanceMatrix.array,x=a[i*16+12];assert.ok(Math.abs(x)>.5);
   }
   for(let k=0;k<3*fps;k++)ratio=school.tick(mesh,1+k/fps,1/fps,100,0,-3,0,0,null);
   assert.ok(ratio<.02);assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
 }
});

import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createV8Motion,soleHeight} from '../js/onfoot/v8Motion.js';

const T=await import('three');
function actor(female) {
  const bytes=readFileSync(new URL('../assets/pirates/pirate_'+(female?'female':'male')+'_v7_hi.glb',import.meta.url));
  const gl=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const bones=gl.nodes.map(n=>{
    const b=new T.Bone(); b.name=n.name.replaceAll('.','');
    if(n.translation)b.position.fromArray(n.translation);
    if(n.rotation)b.quaternion.fromArray(n.rotation);
    return b;
  });
  gl.nodes.forEach((n,i)=>n.children?.forEach(j=>bones[i].add(bones[j])));
  const scene=new T.Group(); scene.add(...bones.filter(b=>!b.parent));
  const root=new T.Group();root.scale.setScalar(1.25);root.add(scene);
  const body=new T.Mesh();scene.add(body);
  return {v7:true,root,scene,bones,atlasMeshes:[body],female};
}
function pilot(female){
  const p=actor(female);p.addPost=(_,apply,order)=>{assert.equal(order,2.5);p.sample=apply};
  p.clip='walk';p.action={time:0,getClip:()=>({duration:1})};
  p.motionV8=createV8Motion(p);p.motionV8.data={};return p;
}
for(const female of [false,true]){
 const sex=female?'female':'male';
 test(sex+' sole curves are continuous over both loop boundaries',()=>{
   for(const run of [false,true])for(let i=0;i<=120;i++){
     const t=i/120,v=soleHeight(female,run,t);
     assert.ok(Math.abs(v)<.1);assert.ok(Math.abs(v-soleHeight(female,run,t-1))<1e-9);
     assert.ok(Math.abs(v-soleHeight(female,run,t+.000001))<.0001);
   }
 });
 test(sex+' stair direction, recovery, missing updates and world transforms',()=>{
   const p=pilot(female),m=p.motionV8,B=p._swRig.B,hip=B.root.position.clone(),original=p.bones.map(b=>b.quaternion.clone());
   let u=0;const angles=[];
   for(const direction of [1,-1,0]){
     for(let j=0;j<120;j++){
       p.action.time=j/120;
       m.terrain({x:0,y:direction*u*.021,z:u*.05},true,true);u++;
       m.capture();p.sample(1/120);
       if(direction!==0 && j>30){assert.ok(B.root.position.equals(hip),'live tread pelvis unchanged');for(let i=0;i<original.length;i++)assert.ok(p.bones[i].quaternion.equals(original[i]),'original live stair bone pose');assert.ok(B['thigh.L'].quaternion.equals(original[p.bones.indexOf(B['thigh.L'])]),'live tread thigh is left for ground IK');}
       if(j===44)angles.push(B.spine.rotation.x); // live treads preserve the entire original animation
       for(const b of p.bones)assert.ok(Math.abs(b.quaternion.length()-1)<.00001);
       m.restore();m.restore();assert.ok(hip.equals(B.root.position));
       for(let i=0;i<original.length;i++)assert.ok(p.bones[i].quaternion.equals(original[i]));
     }
   }
   assert.ok(Math.abs(angles[0]-angles[1])<1e-8,'no new stair-specific lean');
   assert.equal(p.root.position.lengthSq(),0);assert.equal(p.root.scale.y,1.25);
 });
 test(sex+' transitions across water, ladder, slide, jump, rowing, combat, tools, dance and idle without cumulative drift',()=>{
   const p=pilot(female),m=p.motionV8,B=p._swRig.B,orig=B.root.position.clone();
   p.clip='idle';
   for(let cycle=0;cycle<3;cycle++)for(const state of ['swim','ladder','climb','slide','air','canoe','zip','sword','mine','dig','fish','jig','idle']){
     for(let i=0;i<40;i++){
       const t=i/40;
       m.data={air:state==='air',slide:state==='slide',airVy:7-14*t,rowCycle:6*t,rowPower:1};
       p._sw={st:state,w:['swim','climb','canoe','ladder'].includes(state)?1:0,ph:5*t,kick:3*t,drive:1,under:t,vy:-2,pull:7*t,rung:3*t,over:0,kk:t};
       p._zip=state==='zip'?{speed:23,cycle:t*7,swing:.35,w:1}:null;
       p._em=state==='mine'?{e:4,t,w:1,mine:true}:null;
       m.battle=state==='sword'?{w:1,act:{t:t*.42},recoil:.12}:null;
       m.rod=state==='fish'?{rod:new T.Group(),tip:new T.Vector3(),target:new T.Vector3(3,0,8),castTime:t,fighting:t>.5}:null;
       m.capture();p.sample(1/40);
       if(state==='jig')m.jig(t,1);
       if(state==='dig')m.excavate(t*1.92);
       if(m.rod)assert.ok(m.rod.tip.length()>.1);
       for(const b of p.bones)assert.ok(Number.isFinite(b.position.length())&&Math.abs(b.quaternion.length()-1)<.00001,state);
       m.restore();assert.ok(B.root.position.equals(orig));
     }
   }
   assert.equal(p.root.children.filter(o=>o.name==='v8_mining_pick').length,1);
   assert.equal(p.root.getObjectByName('v8_mining_pick').visible,false);
 });
}

for(const female of [false,true]){
 test((female?'female':'male')+' special skins and fitted hooks keep original motions and do not create a second tool',()=>{
   const p=pilot(female),m=p.motionV8,B=p._swRig.B,original=B.root.position.clone();
   p.footSkin='skeleton';p._em={e:4,t:.59,w:1,mine:true};m.capture();p.sample(1/60);assert.ok(B.root.position.equals(original));assert.equal(p.root.getObjectByName('v8_mining_pick'),undefined);m.restore();
   p.footSkin='pirate';p.items={handR:{id:'hook_iron'}};m.capture();p.sample(1/60);assert.equal(p.root.getObjectByName('v8_mining_pick'),undefined);assert.ok(!m.toolsAllowed());m.restore();
   p.items={};m.capture();p.sample(1/60);const tool=p.root.getObjectByName('v8_mining_pick');assert.ok(tool?.visible);m.restore();
   p.footSkin='pilly';m.capture();p.sample(1/60);assert.equal(tool.visible,false);m.restore();
 });
 test((female?'female':'male')+' portable rod line starts at the same-frame scaled rod tip',()=>{
   const p=pilot(female),m=p.motionV8;p.clip='idle';m.data={};
   const rod=new T.Group();rod.scale.y=1.68;
   const geom=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0,3,4,5],3));
   const tip=new T.Vector3();m.rod={rod,tip,line:new T.Line(geom,new T.LineBasicMaterial()),target:new T.Vector3(4,0,8),castTime:.3,fighting:true};
   m.capture();p.sample(1/60);
   const end=new T.Vector3(0,rod.scale.y/2,0).applyQuaternion(rod.quaternion).add(rod.position);
   assert.ok(end.distanceTo(tip)<1e-6);assert.ok(new T.Vector3().fromBufferAttribute(geom.attributes.position,0).distanceTo(tip)<1e-6);
   assert.deepEqual(new T.Vector3().fromBufferAttribute(geom.attributes.position,1).toArray(),[3,4,5]);m.restore();
 });
}

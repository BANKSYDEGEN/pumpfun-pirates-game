import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {projectHoldWater,updateHoldWater} from '../js/dock/holdWater.js';
const {Matrix4,Object3D,Vector2,Vector3,Vector4}=await import('three');
const p={low:-1.205,floor:1.175,hold:{x:0,aft:-10.6,fore:-4.3,side:{z:-9.2,inner:1.285,outer:2.97,halfZ:1.40}}};
const uniforms=()=>({uHold:{value:new Vector4()},uHoldSide:{value:new Vector4()},uHoldAxis:{value:new Vector2()}});
function covered(v,u){
 const {x:a,y:b}=u.uHoldAxis.value;
 return [u.uHold.value,u.uHoldSide.value].some(k=>{
  const x=v.x-k.x,z=v.z-k.y;
  return k.z>0&&Math.abs(x*a+z*b)<k.z&&Math.abs(-x*b+z*a)<k.w;
 });
}
test('rolled, pitched and moving hull covers the full stair, cargo hold and side turn, not the adjacent sea',()=>{
 for(const yaw of [-2.4,0,1.14])for(const tilt of [-1,0,1]){
  const D=new Object3D();D.position.set(385,1.4,-284);D.rotation.set(.25*tilt,yaw,.23*tilt,'YXZ');D.scale.setScalar(1.39);D.updateMatrixWorld();
  const u=uniforms();assert.equal(projectHoldWater(u,p,D.matrixWorld),true);
  assert.ok(Math.abs(u.uHoldAxis.value.length()-1)<1e-8);
  for(const [x0,x1,z0,z1] of [[-1.40,1.40,p.hold.aft,p.hold.fore],[1.285,2.97,-10.6,-7.8]]){
   for(const x of [x0,(x0+x1)/2,x1])for(const z of [z0,(z0+z1)*.5,z1])for(const y of [p.low,(p.low+p.floor)*.5,p.floor])
    assert.equal(covered(new Vector3(x,y,z).applyMatrix4(D.matrixWorld),u),true,JSON.stringify({x,y,z,yaw,tilt}));
  }
  for(const x of [-3.8,4.5])
   assert.equal(covered(new Vector3(x,0,-8.9).applyMatrix4(D.matrixWorld),u),false);
 }
});
test('final drawn frame updates after motion and clears when on deck/ropes or leaving the hold',()=>{
 const frame={y:0,scale:1},deckFrame=new Object3D(), W={x:0,y:p.low,z:-8,body:{}};
 let stage='hold';
 const D={frame,deckFrame,surface:{local:(x,z)=>[x,z],deck:{route:{plan:p},at:()=>({stage})}}};
 const u=uniforms();
 for(const indoors of ['hold','holdStairs','room','passage']){
  stage=indoors;deckFrame.position.x+=7;updateHoldWater(u,D,W);
  assert.ok(u.uHold.value.z>0);
  assert.equal(u.uHold.value.x,deckFrame.position.x);
 }
 for(const outside of ['deck','lookout','plank','quarter','forecastle']){
  stage=outside;updateHoldWater(u,D,W);assert.equal(u.uHold.value.z,0);assert.equal(u.uHoldSide.value.z,0);
 }
 stage='hold';W.ride={exteriorRope:true};updateHoldWater(u,D,W);assert.equal(u.uHold.value.z,0);
 W.ride=null;updateHoldWater(u,D,W);assert.ok(u.uHold.value.z>0);updateHoldWater(u,null,W);assert.equal(u.uHold.value.z,0);
});

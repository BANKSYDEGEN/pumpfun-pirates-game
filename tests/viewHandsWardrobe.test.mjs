import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createViewHands} from '../js/viewHands.js';
import {createMotion,groundPose} from '../js/viewMotion.js';
const fixture=()=>{
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(78,16/9,.085,1000);
  const hands=createViewHands(scene);
  const group=scene.getObjectByName('Local view hands'), [left,right]=group.children;
  return {scene,camera,hands,group,left,right};
};
const color=(node,i=0)=>new T.Color().fromBufferAttribute(node.geometry.attributes.color,i);
test('new arm layers reconnect at the wrist and refresh colors only on look changes',()=>{
  const {camera,hands,left,right}=fixture();
  const look={gear:{outfit:'coat',outfitColor:4,skinColor:8}};
  const frame=()=>hands.update(camera,null,{},'foot',2,null,createMotion(),look);
  frame();
  for(const wrist of [left,right]){
    const grip=wrist.getObjectByName('grip'), sleeve=wrist.getObjectByName('sleeve');
    grip.geometry.computeBoundingBox();sleeve.geometry.computeBoundingBox();
    assert.ok(grip.geometry.boundingBox.max.z>0);
    assert.ok(sleeve.geometry.boundingBox.min.z<0);
    const cuff=sleeve.geometry.userData.roles.indexOf(1);
    const blue=color(sleeve,cuff),brown=color(grip),v=grip.geometry.attributes.color.version;
    assert.ok(blue.b>blue.r*3);assert.ok(brown.r>brown.b*3);
    frame();assert.equal(grip.geometry.attributes.color.version,v);
    look.gear={...look.gear,outfitColor:1};
    frame();const red=color(sleeve,cuff);assert.ok(red.r>red.b*3);
    look.gear={...look.gear,outfitColor:4};
    frame();
  }
});
test('the equipped hook is shown on its chosen side and the sword remains on the other hand',()=>{
  const {camera,hands,left,right}=fixture(),sword=new T.Mesh(new T.BoxGeometry());
  const rig={sword,st:{},swordHand:'L'};
  hands.update(camera,{rig,zone:1},{},'foot',3,null,createMotion(),{gear:{hook:'hook',hookSide:'R'}});
  assert.ok(right.getObjectByName('hook').visible&&!right.getObjectByName('grip').visible);
  assert.equal(left.children[4].geometry,sword.geometry);assert.equal(right.children.length,4);
  assert.ok(left.position.x<0);
  rig.swordHand='R';
  hands.update(camera,{rig,zone:1},{},'foot',4,null,createMotion(),{gear:{hook:'hook',hookSide:'L'}});
  assert.equal(left.children.length,4);assert.equal(right.children[4].geometry,sword.geometry);
  assert.ok(right.position.x>0);
});
test('tracked VR hands open and close independently and disappear with tracking loss',()=>{
  const {camera,hands,left,right,group}=fixture();
  const track=grip=>({tracked:true,b:[false,grip],position:new T.Vector3(.3,0,-.35),quaternion:new T.Quaternion()});
  const vr={left:track(false),right:track(true)},motion=createMotion();
  hands.update(camera,null,{},'foot',3,vr,motion);
  assert.equal(left.getObjectByName('open').visible,true);
  assert.equal(right.getObjectByName('grip').visible,true);
  assert.ok(right.position.equals(vr.right.position));
  vr.left.tracked=false;hands.update(camera,null,{},'foot',4,vr,motion);
  assert.ok(!left.visible&&right.visible);
  hands.hide();assert.ok(!group.visible);
});
test('idle wrists stay outside the middle of the view; walking swings opposite arms before sprinting',()=>{
  const motion=createMotion(), left=new T.Group(),right=new T.Group(),camera=new T.PerspectiveCamera(78,16/9,.085,1000);
  camera.updateMatrixWorld();
  motion.tick(.03,0,{speed:0},{},'foot');
  groundPose(left,0,motion);groundPose(right,1,motion);
  for(const h of [left,right])assert.ok(h.position.clone().project(camera).y<-.75);
  for(let i=0;i<15;i++)motion.tick(.03,i/30,{speed:3.3},{},'foot');
  motion.stride=Math.PI/2;
  groundPose(left,0,motion);groundPose(right,1,motion);
  assert.ok(Math.abs(left.position.z-right.position.z)>.045);
  assert.equal(motion.run,0);
});

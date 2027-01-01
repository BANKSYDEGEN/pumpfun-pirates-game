import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSite } from '../js/gallery/rooms.js';

test('the grand stair works both ways without closing the passage underneath',()=>{
 const s=makeSite();
 s.flight(-10.6,-18.5,0,.058,4.8,4.48,27,true);
 s.slab([[-2.24,-18.498],[-2.24,-20.202],[2.24,-20.202],[2.24,-18.498]],4.8);
 s.flight(-20.2,-28.1,0,4.8,9.54,4.48,27,true);
 s.finish();
 for(const reverse of [false,true]){
  let h=reverse?9.54:.058;
  for(let i=0;i<=350;i++){
   const z=reverse?-28.1+i*.05:-10.6-i*.05;
   const next=s.floor(0,z,h);
   assert.ok(next!==null&&Math.abs(next-h)<.04,'bad step at '+z);
   assert.equal(s.wall(0,z,next),false);
   h=next;
  }
  assert.ok(Math.abs(h-(reverse ? .058 : 9.54))<.001);
 }
 for(let x=-2.8;x<2.8;x+=.05){
  assert.equal(s.wall(x,-17.5,.058),false);
  assert.equal(s.floor(x,-17.5,.058),.058);
 }
 assert.ok(s.ceiling(0,-17.5,.058)>3.5);
 assert.equal(s.wall(0,-13,.058),true);
 assert.equal(s.wall(2.1,-17.5,4.2),true);
});

test('terrace guards block between posts and at angled corners only at their level',()=>{
 const s=makeSite();
 const outline=[[-17.594,-20.726],[-17.594,-50.795],[7.542,-67.535],[7.542,-20.726]];
 s.slab(outline,21.74);
 for(let i=0;i<4;i++)s.guard(...outline[i],...outline[(i+1)%4],21.74);
 s.finish();
 const foot={setLayer(){},groundAt(){return 0},blocked(){return false},jumpCeiling(){return null}};
 const {toWorld}=s.connect(foot,{x:-589.6,y:2.72,z:-68.75,yaw:Math.PI});
 for(let i=0;i<4;i++){
  const [x,z]=outline[i],[u,v]=outline[(i+1)%4];
  for(let k=0;k<=400;k++){
   const a=toWorld(x+(u-x)*k/400,z+(v-z)*k/400);
   foot.setLayer(24.46);
   assert.equal(foot.galleryBlocked(...a,...a),true);
   foot.setLayer(18.36);
   assert.notEqual(foot.galleryBlocked(...a,...a),true);
  }
 }
 assert.equal(foot.galleryBlocked(...toWorld(0,12)),null);
});

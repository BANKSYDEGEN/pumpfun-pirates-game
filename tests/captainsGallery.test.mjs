import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSite, flagship, armillaryBase } from '../js/gallery/rooms.js';
import { portraitRegister } from '../js/gallery/exhibit.js';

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

test('one continuous hall spans both former stair pits and the rear salon',()=>{
 const s=makeSite();s.finish();
 for(const z of [-1.42,-2.61,-.23,-13.9,-15.09,-12.71,-7.9]){
  for(let x=-16.4;x<0;x+=.063){
   assert.equal(s.floor(x,z,.058),.058);
   assert.equal(s.wall(x,z,.058),false);
  }
 }
 for(let z=6;z>=-54;z-=.1)assert.equal(s.floor(-5,z,.058),.058);
 assert.equal(s.floor(5,-65,.058),.058);
 assert.equal(s.floor(-14,-60,.058),null);
 assert.equal(s.floor(-22,-29,.058),null);
});

test('bench, rotated planter, guard and roof surfaces support feet only above their lip',()=>{
 const s=makeSite(),roof=21.74;
 s.slab([[-17,-21],[-17,-51],[7,-66],[7,-21]],roof);
 s.platform(4,-25,Math.PI/2,3.12,1.05,roof,roof+.61);
 s.platform(6,-45,Math.PI/2,3.83,.828,roof,roof+.797);
 s.guard(-17,-21,-17,-50,roof);
 s.platform(-5,-42,0,10,14,roof,roof+3,u=>roof+1+2*Math.sqrt(1-(u/5)**2));
 s.finish();
 for(const [x,z,top] of [[4,-26,roof+.61],[6,-46.5,roof+.797],[-17,-23,roof+1.1],[-5,-42,roof+3],[-2,-42,roof+2.6]]){
  assert.equal(s.wall(x,z,roof),true);
  assert.equal(s.wall(x,z,top),false);
  assert.ok(Math.abs(s.floor(x,z,top+.3)-top)<.001);
  assert.equal(s.floor(x,z,top),top);
  assert.equal(s.wall(x,z,.058),false);
 }
 assert.equal(s.floor(3,-26,roof+.61),roof);
 assert.equal(s.floor(6,-42,roof+.797),roof);
});

test('twenty original labels in release order, even when bays repeat',()=>{
 const ids=[1,10,11,12,13,15,16,33,74,100,106,172,224,250,253,307,310,321,325,333];
 const art=[106,307,...ids.slice().reverse()].map(id=>({id}));
 const register=portraitRegister(ids,art);
 assert.deepEqual(register.map(a=>a.id),ids);
 assert.equal(new Set(register).size,20);
 assert.throws(()=>portraitRegister(ids,art.filter(a=>a.id!==172)),/172/);
});

test('both ground displays keep collision on their plinths and the viewing aisle clear',()=>{
 const s=makeSite();s.finish();
 for(const [x,z] of [flagship,armillaryBase]){
  assert.equal(s.wall(x,z,.058),true);
  for(const offset of [-2,2]){
   assert.equal(s.floor(x,z+offset,.058),.058);
   assert.equal(s.wall(x,z+offset,.058),false);
  }
 }
 assert.equal(s.wall(-23.25,-.44,.058),false);
 assert.equal(s.wall(-17.883,-18.045,.058),false);
});

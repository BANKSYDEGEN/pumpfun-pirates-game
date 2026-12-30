import test from 'node:test';
import assert from 'node:assert/strict';
import {wallFaceCandidates} from '../js/onfoot/wallCover.js';
import {MAP,BTN,padAction,resolve} from '../js/gamepad.js';
const wall={t:1,x:4,z:0,hx:.2,hz:4,c:1,s:0,y0:0,y1:3};
test('physical wall face produces nearby, collision-clear outward anchor',()=>{
 const [a]=wallFaceCandidates([wall],2.8,1,0);
 assert.ok(Math.abs(a.x-3.26)<1e-8);assert.equal(a.z,1);assert.equal(a.nx,-1);assert.equal(a.nz,0);
 assert.equal(wallFaceCandidates([wall],1.5,0,0).length,0);
 assert.equal(wallFaceCandidates([wall],2.8,3.9,0).length,0);
 assert.equal(wallFaceCandidates([wall],2.8,1,3).length,0);
});
test('retired, relocated, circular and low or overhead geometry cannot anchor',()=>{
 for(const w of [{...wall,off:true},{...wall,sup:true},{...wall,t:0},{...wall,y1:.6},{...wall,y0:2},{...wall,hz:.2}])
  assert.equal(wallFaceCandidates([w],2.8,1,0).length,0);
});
test('rotated wall follows real box normal',()=>{
 const [q]=wallFaceCandidates([{...wall,x:0,c:0,s:1}],0,1.2,0);
 assert.ok(Math.abs(q.z-.74)<1e-8);assert.ok(Math.abs(q.nx)<1e-8);assert.equal(q.nz,1);
});
test('L1/LB cover only in foot; no team mutation on L1; other modes and controls unchanged',()=>{
 assert.equal(resolve(padAction('foot',BTN.LB,{},{}),{canCover:true,area:true,quests:true}),'cover');
 assert.equal(resolve(MAP.foot[BTN.LB],{canCover:false,area:true,quests:true}),null);
 assert.equal(resolve(MAP.foot[BTN.LB],{canCover:true,riding:true}),null);
 assert.equal(MAP.foot[BTN.A],'jump');assert.equal(MAP.foot[BTN.R3],'crouch');assert.equal(MAP.foot[BTN.L3],'viewPreset');
 assert.equal(MAP.sea[BTN.LB],'firePort');assert.equal(MAP.ui[BTN.LB],'tabPrev');assert.equal(MAP.map[BTN.LB],'mapZoomOut');
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../js/onfoot/walker.js',import.meta.url),'utf8');
function fixture({floor=0,water=null,blockApproach=false}={}){
 const w={active:true,x:2.8,z:1,y:0,body:{},speed:4,joy:{},keys:{}},pirate={object:{userData:{}}};
 let scope=true;
 const world={wallCoverCandidates:()=>wallFaceCandidates([wall],w.x,w.z,w.y),layer(){},
   ground:()=>floor,water:()=>water,blocked:(x,z,px,pz)=>blockApproach||x>3.35,blockedAtHeight:(x,z,y)=>x>3.35};
 const defs=source.slice(source.indexOf('  function stance('),source.indexOf('  function canSlide()'));
 const coverFns=source.slice(source.indexOf('  function canCover()'),source.indexOf('  function toggleCrouch()'));
 const stepCode=source.slice(source.indexOf('  function step(dx'),source.indexOf('  function slideMove('));
 const releaseCode=source.match(/    if\(cover&&\(!canCover\(\)[\s\S]+?cancelCover\(\);/)[0];
 const api=runInNewContext(`(()=>{let vx=4,vz=0,slideLeft=0,shoreTrace=null;const DEFLECT=null;
   ${defs}\n${coverFns}\n${stepCode}
   return {toggleCover,canCover,cancelCover,update:mag=>{${releaseCode}},get active(){return !!cover;}}})()`,{w,world,pirate,shoreMotion:()=>scope});
 return {w,api,scope:v=>{scope=v;}};
}
test('production walker anchor toggles and movement/transition cancellation restores stand',()=>{
 let f=fixture();
 assert.equal(f.api.toggleCover(),true);assert.equal(f.api.active,true);
 assert.equal(f.w.crouch,true);assert.equal(f.w.speed,0);assert.ok(Math.abs(f.w.x-3.26)<1e-8);
 assert.equal(f.api.toggleCover(),true);assert.equal(f.api.active,false);assert.equal(f.w.crouch,false);
 for(const cancel of [f=>f.api.update(.8),f=>{f.w.body.air=true;f.api.update(0)},f=>{f.w.body.swim=true;f.api.update(0)},f=>{f.w.ride={};f.api.update(0)},f=>{f.scope(false);f.api.update(0)},f=>{f.w.jumpQ=true;f.api.update(0)}]){
   f=fixture();assert.equal(f.api.toggleCover(),true);cancel(f);assert.equal(f.api.active,false);assert.equal(f.w.crouch,false);
 }
});
test('production walker refuses slope, submerged, blocked, airborne and disallowed approaches',()=>{
 for(const f of [fixture({floor:.4}),fixture({water:1}),fixture({blockApproach:true})]){
   assert.equal(f.api.toggleCover(),false);assert.equal(f.w.x,2.8);
 }
 for(const field of ['air','swim','climb','hop','wade']){
   const f=fixture();f.w.body[field]=1;assert.equal(f.api.toggleCover(),false);
 }
 const f=fixture();f.scope(false);assert.equal(f.api.toggleCover(),false);
});

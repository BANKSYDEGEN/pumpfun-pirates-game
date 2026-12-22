import test from 'node:test';
import assert from 'node:assert/strict';
import {crewLookScore,easeCrewLook} from '../js/crewAttention.js';

const seat={info:[0,1,.27,0],v:2},p={x:3,y:2,z:0,yaw:Math.PI/2};
const avatar={x:5,y:3.35,z:2.2,mode:'deck',activity:1};
const fresh=()=>({yaw:0,pitch:0,roll:0});
test('attention tracks the real near avatar, rejects silhouettes behind or on another level',()=>{
 assert.ok(Number.isFinite(crewLookScore(p,avatar,0)));
 assert.equal(crewLookScore(p,{...avatar,x:15},0),Infinity);
 assert.equal(crewLookScore(p,{...avatar,y:-2},0),Infinity);
 assert.equal(crewLookScore(p,{...avatar,x:1,z:0},0),Infinity);
 assert.equal(crewLookScore({...p,hidden:true},avatar,0),Infinity);
 assert.equal(crewLookScore(p,{...avatar,x:0,z:1,mode:'shore'},0),Infinity);
});
test('smooth bounded head-only turn with easing home before gun or impact action',()=>{
 const g=fresh(),snap={...seat},motion={...p};
 for(let i=0;i<35;i++){
  const before=g.yaw;easeCrewLook(g,seat,p,avatar,i/60,1/60,false,false);
  assert.ok(Math.abs(g.yaw-before)<.09);
 }
 assert.ok(g.yaw<-.31&&g.yaw>=-.88);
 assert.ok(g.pitch<0&&g.pitch>=-.23);
 for(let i=0;i<60;i++)easeCrewLook(g,seat,p,avatar,1.3+i/60,1/60,true,false);
 assert.deepEqual(g,fresh());
 assert.deepEqual(seat,snap);assert.deepEqual(p,motion);
});
test('individual watch scans quietly, stop when no onlooker activity is represented',()=>{
 const g=fresh();const other={...seat,info:[0,1,.62,0]};
 let gMax=0,hMax=0,diff=0;const h=fresh();
 for(let i=0;i<550;i++){
  const t=i/60;easeCrewLook(g,seat,p,null,t,1/60,false,true);easeCrewLook(h,other,p,null,t,1/60,false,true);
  gMax=Math.max(gMax,Math.abs(g.yaw));hMax=Math.max(hMax,Math.abs(h.yaw));diff+=Math.abs(g.yaw-h.yaw);
 }
 assert.ok(gMax>.06&&gMax<=.17&&hMax>.06&&hMax<=.17&&diff>5);
 for(let i=0;i<140;i++)easeCrewLook(g,seat,p,null,10+i/60,1/60,false,false);
 assert.deepEqual(g,fresh());
});

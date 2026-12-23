import assert from 'node:assert/strict';
import {makeTrail,makeMover,followStep,crewStartSpot,createCrewHops} from '../js/onfoot/followPath.js';
let count=0;const pass=x=>console.log('PASS',++count,x);
const captain={x:0,z:0,yaw:0,speed:0},slots=[];
for(let i=0;i<3;i++){const [x,z]=crewStartSpot(captain,i,slots,()=>true);slots.push({x,z,yaw:0,speed:0,stuck:0,idleT:0,look:0});}
for(let i=0;i<slots.length;i++){assert.ok(Math.hypot(slots[i].x,slots[i].z)>=1);for(let j=0;j<i;j++)assert.ok(Math.hypot(slots[i].x-slots[j].x,slots[i].z-slots[j].z)>=.9);}
pass('three distinct local formation slots');
const trail=makeTrail();trail.push(0,0);const original=slots.map(c=>[c.x,c.z]);
for(let frame=0;frame<120;frame++)for(let i=0;i<3;i++)followStep(slots[i],captain,1/60,{trail,move:makeMover(()=>false),back:2.4+1.6*i,side:i?1:-1,i,fixedStart:original[i]});
assert.deepEqual(slots.map(c=>[c.x,c.z]),original);pass('idle on initial breadcrumb retains distinct slots instead of converging on captain');
captain.z=1;trail.push(captain.x,captain.z);for(let frame=0;frame<120;frame++){captain.z+=.04;trail.push(captain.x,captain.z);for(let i=0;i<3;i++)followStep(slots[i],captain,1/60,{trail,move:makeMover(()=>false),back:2.4+1.6*i,side:i?1:-1,i,fixedStart:original[i]});}
assert.ok(slots[0].z>original[0][1]+2);pass('breadcrumb route resumes when captain actually moves');
const blocked=(x,z)=>z<-.3||Math.abs(x)>.65;const squeezed=crewStartSpot({x:0,z:0,yaw:0},0,[],(x,z)=>!blocked(x,z));
assert.ok(!squeezed||!blocked(...squeezed));pass('blocked or narrow route never manufactures unsupported spawn');
const crossed=crewStartSpot({x:0,z:0,yaw:0},0,[],(x,z,px,pz)=>!(pz>=-.45&&z<-.45)&&Math.abs(x)<=.5&&z<=0);
assert.equal(crossed,null);pass('substep collision checks reject endpoint behind wall/edge');
const h=createCrewHops(),body=[{id:0,ok:true},{id:1,ok:true},{id:2,ok:true}],hits=[];
h.schedule(body);for(let i=0;i<42;i++)h.update(1/60,c=>c.ok,c=>hits.push(c.id));assert.deepEqual(hits,[0,1,2]);pass('separately timed visual hops');
h.schedule(body);h.update(.05,()=>true,c=>hits.push(c.id));h.clear();h.update(.25,()=>true,c=>hits.push(c.id));h.update(.25,()=>true,c=>hits.push(c.id));assert.deepEqual(hits,[0,1,2]);pass('exit/re-enter cancellation excludes stale timed callbacks');
h.schedule(body);body[1].ok=false;for(let i=0;i<42;i++)h.update(1/60,c=>c.ok,c=>hits.push(c.id));assert.deepEqual(hits,[0,1,2,0,2]);pass('busy/absent/dead slots never receive cosmetic hop');
console.log('PASS',count,'checks');

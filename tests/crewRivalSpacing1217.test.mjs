import test from 'node:test';
import assert from 'node:assert/strict';
import {createCrewFight,CF} from '../js/onfoot/crewFight.js';
const unit=(id,x,z,y=0)=>({id,x,z,y,yaw:0,speed:0,p:{object:{visible:true,userData:{},rotation:{x:0}}}});
function fixture({angle=0,blocker=true,captainInWay=true,otherFloor=false,wall=()=>false,safe=()=>false,mode='sword',friendly=false,escort=false}={}){
 const make=(id,x,z)=>unit(id,Math.cos(angle)*x-Math.sin(angle)*z,Math.sin(angle)*x+Math.cos(angle)*z);
 const c=make('attacker',0,0),target=make('target',5,0),b=make('blocker',2,0),cap=make('own',-1,0),foe=make('enemy',captainInWay?3.3:7,captainInWay?0:3);
 if(otherFloor){b.y=3;foe.y=3;}
 const ally=make('ally',1,0),mine=friendly?[c,ally]:[c],rivals=blocker?[target,b]:[target];
 let t=0,calls=0,maxStep=0;const path=[];
 const cf=createCrewFight({crewOf:id=>id==='me'?mine:rivals,captainOf:id=>id==='me'?cap:foe,now:()=>t,nativeStance:true,walkBlocked:(x,z)=>{calls++;return wall(x,z);},inSafe:safe,strikeClear:(a,d)=>{for(let i=0;i<=10;i++){const x=a.x+(d.x-a.x)*i/10,z=a.z+(d.z-a.z)*i/10;if(wall(x,z)||safe(x,z))return false;}return true;},flagEscort:id=>escort&&id==='me'?{rivals:['rival']}:null});
 if(escort)cf.protect('me',mode,'rival',t);else cf.engage('me',mode,'rival',t);
 const run=(n=120,change=()=>{})=>{for(let i=0;i<n;i++){
  change(i,{c,target,b,cap,foe});const px=c.x,pz=c.z;t+=.05;cf.tick(.05,t);
  maxStep=Math.max(maxStep,Math.hypot(c.x-px,c.z-pz));
  path.push({x:c.x,z:c.z,b:Math.hypot(c.x-b.x,c.z-b.z),cap:Math.hypot(c.x-foe.x,c.z-foe.z),target:Math.hypot(c.x-target.x,c.z-target.z),ally:Math.hypot(c.x-ally.x,c.z-ally.z),safe:safe(c.x,c.z),wall:wall(c.x,c.z)});
 }};
 return {cf,c,target,b,cap,foe,ally,rivals,path,run,get calls(){return calls;},get maxStep(){return maxStep;}};
}
test('cosmetic melee routes around opposing crew AND captain without losing valid progress, across five rotations',()=>{
 for(const angle of [0,.3,Math.PI/2,1.1,Math.PI]){
  const f=fixture({angle});f.run();
  assert.ok(f.path.every(q=>q.b>=.899&&q.cap>=.899),'same floor bodies cannot be traversed');
  assert.ok(f.maxStep<=CF.rush*.05+1e-8,'no speed boost or snap');
  assert.ok(f.cf.log.length>0&&f.cf.log[0].t<1.3,'short detour still reaches designated target');
  assert.equal(f.cf.log[0].victim,f.target);
  assert.ok(f.cf.log.every(q=>q.kind==='slash'&&f.rivals.includes(q.victim)),'never captain or new target');
  assert.ok(f.calls<600,'bounded existing mover probes');
 }
});
test('unobstructed lane and different-floor rival bodies do not add a dodge',()=>{
 for(const opts of [{blocker:false,captainInWay:false},{otherFloor:true}]){
  const f=fixture(opts);f.run(18);
  assert.ok(f.path.every(q=>Math.abs(q.z)<1e-10));
  assert.ok(f.cf.log.length&&Math.abs(f.cf.log[0].t-.8)<1e-8);
 }
});
test('waypoint invalidates if blocker moves or target retreats, without crossing or teleporting',()=>{
 const f=fixture();f.run(120,(i,{b,target})=>{if(i===5){b.z=3;target.x=7;}});
 assert.ok(f.path.every(q=>q.b>=.899&&q.cap>=.899));
 assert.ok(f.maxStep<=CF.rush*.05+1e-8);
 assert.ok(f.cf.log.length&&f.cf.log[0].victim===f.target);
});
test('short wall beside preferred passing side is respected and opposite side can be used',()=>{
 const f=fixture({wall:(x,z)=>x>.35&&x<2.5&&z>.2&&z<2.5});f.run();
 assert.ok(f.path.every(q=>!q.wall&&q.b>=.899&&q.cap>=.899));
 assert.ok(f.path.some(q=>q.z<-.55));assert.ok(f.cf.log.length,'bounded reroute reaches target');
});
test('solid terrain/ship/water or safe boundary cannot be crossed or struck through by bypass',()=>{
 for(const opts of [{wall:x=>x>1.25},{safe:x=>x>1.25&&x<3.5}]){
  const f=fixture(opts);f.run();
  assert.ok(f.path.every(q=>q.x<=1.25+1e-6&&!q.wall&&!q.safe));
  assert.equal(f.cf.log.length,0);
 }
});
test('gun lane, friendly barrel block, and moving CTF escort preserve their existing semantics',()=>{
 const g=fixture({mode:'gun'});g.run(18);
 assert.ok(g.path.every(q=>q.x===0&&q.z===0));assert.ok(g.cf.log.length&&g.cf.log[0].kind==='shot');
 const f=fixture({mode:'gun',friendly:true});f.run(2);assert.equal(f.cf.log.some(q=>q.i===0),false);
 const e=fixture({mode:'sword',escort:true});e.cap.speed=2;e.run(120);assert.equal(e.cf.log.length,0);assert.ok(e.path.every(q=>q.x===0&&q.z===0));
});
test('reciprocal three-on-three sword skirmish keeps own and opposing standing bodies apart',()=>{
 const mine=[unit('m0',0,-1.25),unit('m1',0,0),unit('m2',0,1.25)];
 const rivals=[unit('r0',4,1.25),unit('r1',4,0),unit('r2',4,-1.25)];
 const own=unit('own',-1,0),enemy=unit('enemy',5,0);
 let t=0;const cf=createCrewFight({crewOf:id=>id==='me'?mine:rivals,captainOf:id=>id==='me'?own:enemy,now:()=>t,walkBlocked:()=>false,nativeStance:true,strikeClear:()=>true});
 cf.engage('me','sword','rival',t);cf.engage('rival','sword','me',t);
 for(let i=0;i<50;i++){
  t+=.05;cf.tick(.05,t);
  const all=[...mine,...rivals,own,enemy];
  for(let a=0;a<all.length;a++)for(let b=a+1;b<all.length;b++)assert.ok(Math.hypot(all[a].x-all[b].x,all[a].z-all[b].z)>=.89);
 }
 assert.ok(cf.log.length>0);
 assert.ok(cf.log.every(e=>e.by==='me'?rivals.includes(e.victim):mine.includes(e.victim)));
});

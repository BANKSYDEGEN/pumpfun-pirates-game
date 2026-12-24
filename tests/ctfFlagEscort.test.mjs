import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const THREE=await import('three');
const {createRookCTF,ctfFlagEscort,ctfBases}=await import('../js/dock/rookCTF.js');
const {toHarbor}=await import('../js/island/coast.js');
const {createCrewFight,CF}=await import('../js/onfoot/crewFight.js');
const {FLAG_ESCORT_BACK,FLAG_ESCORT_SIDE}=await import('../js/onfoot/followers.js');
const layout={footToHarbor:toHarbor},bases=ctfBases(layout),me='aaaaaa',enemy='bbbbbb',mate='cccccc',observer='dddddd';
const mk=()=>({phase:'live',match:'match1',side:'red',ready:true,counts:{red:2,yellow:1,blue:0},readyCounts:{red:2,yellow:1,blue:0},
 players:[{net:me,side:'red',ready:true},{net:enemy,side:'yellow',ready:true},{net:mate,side:'red',ready:true},{net:observer,side:'blue',ready:true}],
 flags:{red:{state:'home'},yellow:{state:'held',holder:me},blue:{state:'home'}}});
test('confirmed flag carrier on two of three teams only; paused, stale, unready, own flag, idle spectators fail closed',()=>{
 const s=mk();assert.deepEqual(ctfFlagEscort(s,me,me,1),{match:'match1',side:'red',flag:'yellow',rivals:[enemy]});
 assert.equal(ctfFlagEscort(s,mate,me,1),null);
 for(const x of [{paused:true},{waiting:true},{ready:false},{side:null},{phase:'finished'},{match:null}]) assert.equal(ctfFlagEscort({...s,...x},me,me,1),null);
 assert.equal(ctfFlagEscort(s,me,me,10001),null);
 assert.equal(ctfFlagEscort(s,me,me,-1),null);
 assert.equal(ctfFlagEscort({...s,flags:{red:{state:'held',holder:me}}},me,me,1),null);
 // Remote yellow carrier of red flag is represented accurately too.
 const remote={...s,flags:{red:{state:'held',holder:enemy},yellow:{state:'home'}}};
 assert.deepEqual(ctfFlagEscort(remote,enemy,me,1)?.rivals,[me,mate]);
 assert.equal(ctfFlagEscort(remote,observer,me,1),null);
});
test('actual CTF controller follows server possession, cancels immediately on death, scope change and stale response',async()=>{
 let t=1,sv=mk(),key='room-1',calls=0,p={...bases.red.home,ground:true,alive:true};
 const c=createRookCTF({world:{root:new THREE.Group()},layout,selfId:()=>me,position:()=>p,peerPosition:()=>null,now:()=>t,makeUi:null,
   scope:()=>({key,room:null,live:true}),call:async()=>{calls++;return {ok:true,state:sv};}});
 await c.tick(true);assert.ok(c.escort());assert.equal(calls,1);
 for(let i=0;i<100;i++)assert.ok(c.escort());assert.equal(calls,1,'no added network polls');
 t+=10001;assert.equal(c.escort(),null);
 await c.tick(true);assert.ok(c.escort());
 p={...p,alive:false};assert.equal(c.escort(),null);p={...p,alive:true};
 c.ko();assert.equal(c.escort(),null,'immediate local drop, before server response');
 await new Promise(r=>setImmediate(r));
 key='room-2';assert.equal(c.escort(),null);
 c.exit();assert.equal(c.escort(),null);
});
const unit=(x,z,y=0)=>({x,z,y,yaw:0,speed:0,p:{object:{visible:true,userData:{}}}});
test('escort automatic crew defense never targets a captain, chases out of escort range, or engages teammates',()=>{
 let t=1,owner=unit(0,0),rival=unit(4,0),c=unit(1,0),d=unit(2,0),isGuard=true,teammate=unit(1,1);
 const crews={me:[c],[enemy]:[d],[mate]:[teammate]},caps={me:owner,[enemy]:rival,[mate]:owner};
 const fight=createCrewFight({crewOf:id=>crews[id]||[],captainOf:id=>caps[id],now:()=>t,flagEscort:id=>id==='me'&&isGuard?{rivals:[enemy]}:null,isSquadMate:id=>id===mate});
 assert.equal(fight.protect('me','sword',mate),false);
 assert.ok(fight.protect('me','sword',enemy));
 fight.tick(.1,t);assert.equal(fight.hpOf(d),CF.hp-CF.swordDmg);assert.equal(fight.hpOf(rival),CF.hp);
 assert.equal(fight.wire().ct,enemy);
 d.x=6;const old=c.x;t+=1;fight.protect('me','sword',enemy);fight.tick(.5,t);assert.equal(c.x,old,'formation owns chase movement');assert.equal(c.fight,null);
 c.x=5;d.x=5.5;fight.tick(.5,t);assert.equal(c.fight,null,'follower catches up before engaging');
 c.x=1;d.x=2;d.y=4;fight.tick(.5,t);assert.equal(c.fight,null,'no cross-level chase on treehouses');
 d.y=0;fight.protect('me','gun',enemy);fight.tick(.2,t);assert.equal(fight.hpOf(rival),CF.hp);
 // Capturing/dropping clears autonomous mode, while unrelated crew fights are not removed.
 isGuard=false;fight.tick(.1,t);assert.equal(fight.wire().cm,0);
 fight.engage('me','sword',enemy,t);fight.stopProtection('me');assert.equal(fight.wire().ct,enemy);
});
test('flag guard stays behind the captain with two distinct flanks and a rear guard',()=>{
 assert.deepEqual(FLAG_ESCORT_BACK,[2,2,3.6]);assert.deepEqual(FLAG_ESCORT_SIDE,[-1.6,1.6,0]);
 assert.ok(FLAG_ESCORT_BACK.every(x=>x>=1.5));assert.ok(FLAG_ESCORT_SIDE[0]!==FLAG_ESCORT_SIDE[1]);
});

function downedEscortFixture(){
 let t=0,guard=true;
 const a=unit(1,0),d=unit(2,0),b=unit(1,0);
 d.p.object.rotation={x:0};
 const crews={me:[a],[enemy]:[d],second:[b]},caps={me:unit(0,0),[enemy]:unit(4,0),second:unit(0,0)};
 const fight=createCrewFight({crewOf:id=>crews[id]||[],captainOf:id=>caps[id],now:()=>t,
   flagEscort:id=>id==='me'&&guard?{rivals:[enemy]}:null});
 const step=dt=>{t+=dt;fight.tick(dt,t);};
 fight.protect('me','sword',enemy);
 for(let i=0;i<5;i++)step(.85);
 assert.equal(fight.log.filter(e=>e.kind==='slash').length,5);
 assert.ok(fight.koOf(d)>0);
 assert.ok(d.p.object.rotation.x<0);
 return {fight,d,crews,step,drop(){guard=false;fight.stopProtection('me');}};
}
test('knockdown expires after capture/drop removes the final escort fight',()=>{
 const {fight,d,step,drop}=downedEscortFixture();
 drop();
 assert.equal(fight.fights.size,0);
 assert.equal(fight.wire().cm,0);
 for(let i=0;i<60;i++)step(.1);
 assert.equal(fight.koOf(d),0);
 assert.equal(d.p.object.rotation.x,0);
 assert.equal(fight.log.length,5);
});
test('shared target recovery advances once per tick, even with two fights naming it',()=>{
 const {fight,d,step}=downedEscortFixture();
 fight.engage('second','sword',enemy);
 const start=fight.koOf(d);
 step(.1);
 assert.ok(Math.abs(fight.koOf(d)-(start-.1))<1e-9);
});
test('a clear on departure resets a pending knockdown, including removed follower objects',()=>{
 const {fight,d,crews,drop}=downedEscortFixture();
 drop();
 crews[enemy]=[];
 assert.equal(fight.recovering,true);
 fight.clear();
 assert.equal(fight.recovering,false);
 assert.equal(fight.koOf(d),0);
 assert.equal(d.p.object.rotation.x,0);
});

import test from 'node:test';
import A from 'node:assert/strict';
import {createEncounter,DUEL} from '../js/npc/encounter.js';
import {createShoreCrewCombat,SHORE_MUSKET} from '../js/onfoot/shoreCrew.js';

function fixture(){
 let wall=false,safe=false,water=false,enabled=true,held=2,journal=0,shots=0,crewDamage=0;
 const p={x:0,y:0,z:0,alive:true};
 const c={x:1.3,y:0,z:4.5,shoreSlot:0,body:{},p:{object:{visible:true,userData:{}}}};
 const world={ground:()=>0,water:()=>water?1:null,blocked:()=>wall,rayTrees:()=>null};
 const zone=()=>safe;
 let ai;
 const f=createEncounter({world,safe:zone,player:()=>p,crewDefender:()=>c,crewHurt:()=>crewDamage++,hurt(){},remember:()=>journal++});
 const a=f.spawn({id:'resident'},{x:1.3,z:6},{x:1.3,z:10});a.ready=true;
 ai=createShoreCrewCombat({world,followers:()=>({list:[c]}),player:()=>p,enabled:()=>enabled,weapon:()=>held,safe:zone,targets:f.crewTargets,shot:()=>shots++});
 const tick=n=>{for(let i=0;i<n;i++){f.step(a,.05);ai.tick(.05);}};
 function provoke(){const d=Math.hypot(a.x,a.z);const hit=f.trace(0,0,{x:a.x/d,z:a.z/d},20);A.ok(hit);A.equal(f.hit(hit,1),true);}
 return {p,c,a,f,ai,tick,provoke,stats:()=>({journal,shots,crewDamage}),setWall:v=>wall=v,setSafe:v=>safe=v,setWater:v=>water=v,setEnabled:v=>enabled=v,setHeld:v=>held=v};
}
test('real resident that attacks crew gains a local musket retaliation path, no player reward',()=>{
 const t=fixture();A.equal(t.f.crewTargets().length,0);t.provoke();
 t.tick(70);
 A.ok(t.stats().shots>0,'musket crew actually returns fire');A.ok(t.a.hp<DUEL.hp-1);A.equal(t.stats().journal,1);
});
test('resident shot callback rejects neutral/stale, blocked, safe, dead, wet, airborne, transfer, close or distant crew',()=>{
 const t=fixture();t.provoke();const target=t.f.crewTargets()[0],hp=t.a.hp;
 for(const [on,off] of [
  [()=>t.setWall(true),()=>t.setWall(false)],[()=>t.setSafe(true),()=>t.setSafe(false)],
  [()=>t.setWater(true),()=>t.setWater(false)],[()=>t.c.shoreDead=true,()=>delete t.c.shoreDead],
  [()=>t.c.body.air=true,()=>delete t.c.body.air],[()=>t.c.deckTransfer=true,()=>delete t.c.deckTransfer],
  [()=>t.c.z=5.8,()=>t.c.z=4.5],[()=>t.c.z=-20,()=>t.c.z=4.5],
  [()=>t.c.y=3,()=>t.c.y=0]
 ]){on();A.equal(target.shoot(t.c),false);A.equal(t.a.hp,hp);off();}
 A.equal(target.shoot(null),false);A.equal(target.shoot(t.c),true);A.equal(t.a.hp,hp-SHORE_MUSKET.damage);
 t.f.disengage(t.a);A.equal(target.shoot(t.c),false);A.equal(t.stats().journal,1);
});
test('regroup preserves crew no-fire control; original sword path still strikes',()=>{
 const t=fixture();t.provoke();t.ai.command('regroup');t.tick(40);A.equal(t.stats().shots,0);A.equal(t.a.hp,DUEL.hp-1);
 t.setHeld(1);t.ai.command('attack');t.tick(60);A.ok(t.a.hp<DUEL.hp-1);A.equal(t.stats().shots,0);
});

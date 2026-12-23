import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const dock=read('js/dock/index.js'), main=read('js/main.js'), pvp=read('js/pvp.js');
const presence=dock.slice(dock.indexOf('  function ownerAway(){'),dock.indexOf('  function handlePeer(m)'));
const guard=dock.match(/invuln: (\(s\) => on &&[^\n]+),\n/)[1];
const makePresence=(options={})=>{
 const player={mesh:{},x:10,z:10},s={player,on:true,onFoot:false,deckWalk:null,shipHull:{inHull:false},canoe:{mode:'sea'},walker:{w:{}},docking:{mode:'sea'},zone:{inside:()=>false},...options};
 const f=new Function('s',`with(s){const P=()=>player;${presence};return {ownerAway,ownerAtHelm,invuln:${guard}}}`);
 return {s,...f(s)};
};
test('only physically absent owner protects own hull outside safe zones',()=>{
 for(const [label,patch,away,helm] of [
 ['helm',{},false,true],['land',{onFoot:true},true,false],
 ['swimming',{onFoot:true,walker:{w:{swim:true}}},true,false],
 ['canoe',{canoe:{mode:'canoe'}},true,false],['legacy cabin',{onFoot:true,shipHull:{inHull:true}},false,false],
 ['own deck',{onFoot:false,deckWalk:'own'},false,false],
 ['cabin aboard',{onFoot:false,deckWalk:'own'},false,false],
 ['hold aboard',{onFoot:false,deckWalk:'own'},false,false],
 ['lookout aboard',{deckWalk:'own',walker:{w:{ride:()=>{}}}},false,false],
 ['rope from land or water',{deckWalk:'own',walker:{w:{ride:{exteriorRope:true}}}},true,false],
 ['foreign hull',{deckWalk:{mesh:{},visit:{id:'peer123'}}},true,false],
 ['foreign mesh without visit',{deckWalk:{mesh:{}}},true,false],
 ['crossed rail',{deckWalk:'crossed'},true,false],
 ['overboard before next draw',{deckWalk:'overboard'},true,false],
 ['wrong mode',{on:false,onFoot:true},false,false],
 ]){
 const q=makePresence(patch);
 if(q.s.deckWalk==='own')q.s.deckWalk={mesh:q.s.player.mesh};
 if(q.s.deckWalk==='crossed')q.s.deckWalk={mesh:q.s.player.mesh,dockJump:{crossed:true}};
 if(q.s.deckWalk==='overboard')q.s.deckWalk={mesh:q.s.player.mesh,overboardPending:true};
 assert.equal(q.ownerAway(),away,label);
 assert.equal(q.ownerAtHelm(),helm,label);
 assert.equal(q.invuln(q.s.player),away,label);
 assert.equal(q.invuln({mesh:{},x:10,z:10,crew:true,um:1}),false,'not another hull '+label);
 }
});
test('safe harbor and East berth preserved without spoofable peer or crew flags',()=>{
 const q=makePresence();q.s.player._offshore=true;q.s.player._canoeAway=true;q.s.player.um=1;
 assert.equal(q.invuln(q.s.player),false,'stale parked flags cannot shield own helm');
 q.s.docking={mode:'docked',berth:{remote:true}};
 assert.equal(q.invuln(q.s.player),true);
 assert.equal(q.invuln({x:10,z:10,um:1}),false);
 q.s.zone.inside=()=>true;
 assert.equal(q.invuln({x:10,z:10}),true);
});
test('receiving lethal hit changes neither HP nor attribution or reward when away',()=>{
 const src=pvp.slice(pvp.indexOf('  function localDamage('),pvp.indexOf('  function onHit('));
 const pl={alive:true,hp:44,maxHp:100,armor:0.2,x:1,y:2,z:3};
 const me={dead:false,protect:0,lastBy:'previous',lastDamageAt:13};
 let shield=true,damages=0;
 const K={dock:{invuln:s=>s===pl&&shield},damage:(s,a)=>{s.hp-=a;damages++;}};
 const ADM={god:false},THREE={Vector3:class{}};
 const f=new Function('P','me','K','ADM','THREE','performance',src+';return localDamage')(()=>pl,me,K,ADM,THREE,{now:()=>123});
 f(99999,'attacker',{});assert.deepEqual([pl.hp,me.lastBy,me.lastDamageAt,damages],[44,'previous',13,0]);
 ADM.god=true;f(99999,'attacker',{});assert.equal(pl.hp,44);ADM.god=false;
 shield=false;f(10,'attacker',{});assert.deepEqual([pl.hp,me.lastBy,me.lastDamageAt,damages],[36,'attacker',123,1]);
 me.protect=1;f(99999,'other',{});assert.equal(pl.hp,36);
});
test('ambient/direct damage uses same owner guard before health and sinking; remote wire cannot change it',()=>{
 assert.match(main,/function damage\(s, amt, p, src = null\) \{\s*if \(!s.alive\) return;\s*if \(dock\?\.invuln\(s\)\) return;/);
 assert.match(pvp,/if \(target === pl\) return localDamage/);
 assert.match(pvp,/if \(m.k !== 'c'\) \{ localDamage/);
 assert.match(pvp,/if \(!K.dock\?\.ownerAtHelm\?\.\(\)\) return;/);
 assert.match(pvp,/if \(bat\).*localDamage\(dmg, m.s/);
 assert.match(pvp,/d\.docking\?\.mode === 'docked' \|\| d\.ownerAway\(\)/);
 assert.doesNotMatch(presence,/\.um\b|\.crew\b|_offshore|_canoeAway/);
});
test('anchor and motion are not owner presence, and stale peer flags cannot shield an attached captain',()=>{
 for(const [anchor,speed] of [[true,0],[false,0],[false,7]]){
   for(const stage of ['helm','deck','cabin','hold','lookout','legacyCabin']){
     const q=makePresence();
     Object.assign(q.s.player,{anchor,speed,_offshore:true,_canoeAway:true,um:1,crew:true,st:{um:1}});
     if(stage==='legacyCabin'){q.s.onFoot=true;q.s.shipHull.inHull=true;}
     else if(stage!=='helm')q.s.deckWalk={mesh:q.s.player.mesh,surface:{stage}};
     assert.equal(q.ownerAway(),false,stage);
     assert.equal(q.invuln(q.s.player),false,stage);
     if(stage!=='legacyCabin'){q.s.deckWalk=null;q.s.onFoot=true;assert.equal(q.invuln(q.s.player),true,'left '+stage);}
   }
 }
});
test('delayed authenticated hit received after stepping off cannot replace earlier killer or set combat timer',()=>{
 const src=pvp.slice(pvp.indexOf('  function localDamage('),pvp.indexOf('  // ---------------- deaths, piles, gold ----------------'));
 const pl={alive:true,hp:44,maxHp:100,armor:0,x:1,y:2,z:3}, shooter={x:3,z:3,mesh:{}}, me={dead:false,protect:0,lastBy:'earlier',lastDamageAt:1};
 let away=true,damages=0;const K={dock:{invuln:s=>s===pl&&away},damage:(s,a)=>{s.hp-=a;damages++;}};
 const f=new Function('K','P','me','ADM','THREE','performance','isNetId','ownerObj','isSq','buckets','MAX_HIT','clamp','myId','where','bots','hostId','harborPvpCanHit','BATTERY_GUNS','batteryShotRecent','isSquadMate','batteryProtected','BATTERY_RANGE','BALL_DMG','PVP_DMG_MUL','crewHit',src+';return onHit')(
 K,()=>pl,me,{}, {Vector3:class{}},{now:()=>100},s=>/^[a-z0-9]{6,20}$/.test(s),s=>s==='sender123'?shooter:null,()=>false,new Map(),100,(v,a,b)=>Math.max(a,Math.min(v,b)),'victim123','harbor',new Map(),null,()=>!away,[{x:0,z:0}],()=>true,()=>false,()=>false,100,[6,12],1,()=>{});
 f({s:'sender123',h:[['victim123',90]]},'sender123');assert.deepEqual([pl.hp,me.lastBy,me.lastDamageAt,damages],[44,'earlier',1,0]);
 f({s:'sender123',g:0,h:[['victim123',10]]},'sender123');assert.deepEqual([pl.hp,me.lastBy,me.lastDamageAt,damages],[44,'earlier',1,0]);
 f({s:'sender123',h:[['victim123',10]]},'spoof12');assert.equal(pl.hp,44);
 away=false;f({s:'sender123',h:[['victim123',10]]},'sender123');assert.deepEqual([pl.hp,me.lastBy,me.lastDamageAt,damages],[34,'sender123',100,1]);
});

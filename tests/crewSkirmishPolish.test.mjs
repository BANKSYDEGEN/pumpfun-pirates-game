import test from 'node:test';import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const {createCrewFight,createCrewSkirmishHud,CF}=await import('../js/onfoot/crewFight.js');
const unit=(x,z,y=0)=>({x,z,y,yaw:0,speed:0,p:{object:{visible:true,userData:{},rotation:{x:0}}}});
function fixture(opt={}){
 const cap=unit(0,0),enemy=unit(5,0),crew=[unit(1,0),unit(0,1),unit(-1,0)],rival=[unit(4,0),unit(5,1)],crews={me:crew,rival},caps={me:cap,rival:enemy};
 let t=0;const cf=createCrewFight({crewOf:id=>crews[id]||[],captainOf:id=>caps[id],now:()=>t,nativeStance:true,...opt});
 const run=(sec,dt=.05)=>{for(let i=0;i<sec/dt;i++){t+=dt;cf.tick(dt,t);}};
 return {cf,crew,rival,caps,crews,run,get t(){return t}};
}
test('native captain stance changes immediately without another hit, existing cooldown and no procedural duplicate weapons',()=>{
 const w=fixture();assert.ok(w.cf.engage('me','gun','rival'));w.run(.1);
 assert.ok(w.crew[0].skirmishPose?.skirmish);assert.equal(w.crew[0].skirmishPose.remote,false);assert.equal(w.crew[0].p.object.userData._cfW,undefined);
 assert.ok(w.crew[0].skirmishPose.shoreRecoil>0);assert.ok(w.cf.setMode('me','sword'));assert.equal(w.cf.wire().cm,2);
 w.run(.1);assert.equal(w.crew[0].fight,'sword');assert.ok(!w.cf.log.slice(1).some(x=>x.kind==='shot'));
 w.cf.setMode('me',null);assert.equal(w.cf.wire().cm,0);for(const c of w.crew){assert.equal(c.skirmishPose,null);assert.equal(c.fight,null);}
});
test('same-team join, dead, spectator, hidden, different floor and water cannot be cosmetic targets',()=>{
 let team=false;const w=fixture({sameTeam:()=>team});assert.ok(w.cf.engage('me','gun','rival'));for(const c of w.rival)c.y=8;
 w.run(1);assert.equal(w.cf.log.length,0);for(const c of w.rival)c.y=0;
 w.rival[0].p.object.visible=false;w.rival[1].body={swim:true};w.run(1);assert.equal(w.cf.log.length,0);
 team=true;w.cf.tick(.1,w.t);assert.equal(w.cf.active,false);assert.equal(w.cf.engage('rival','sword','me'),false);
});
test('crew melee respects real movement block and strike occlusion without crossing a protected wall',()=>{
 const w=fixture({walkBlocked:(x,z,px,pz)=>px<2.1&&x>=2.1||x>=2.1, strikeClear:(a,b)=>a.x>=2.1&&b.x>=2.1});
 w.cf.engage('me','sword','rival');w.run(4);
 assert.ok(w.crew.every(c=>c.x<2.1));assert.equal(w.cf.log.length,0);
 assert.ok(w.crew.every((c,i)=>w.crew.every((d,j)=>i===j||Math.hypot(c.x-d.x,c.z-d.z)>.6)));
});
test('friendly barrel crossing holds fire and side steps rather than shooting through allied crew or captain',()=>{
 const w=fixture({walkBlocked:()=>false});w.crew[0].x=1;w.crew[0].z=0;w.crew[1].x=2;w.crew[1].z=0;w.crew[2].x=-1;w.crew[2].z=0;
 w.cf.engage('me','gun','rival');w.run(.1);assert.equal(w.cf.log.some(e=>e.i===0),false);
 assert.ok(Math.abs(w.crew[0].z)>0,'blocked gun steps out of the line');
 // No extra target authority: any shot only ever names opposing crew.
 w.run(2);assert.ok(w.cf.log.every(e=>w.rival.includes(e.victim)));
});
test('post-hit HUD is separate, released on clear or disappearance, no HP store writes',()=>{
 const calls=[];const w=fixture({healthHud:{hit:(...a)=>calls.push(['hit',...a]),tick:(...a)=>calls.push(['tick',...a]),release:c=>calls.push(['release',c])}});
 w.rival[0].healthHud={hp:72};assert.ok(w.cf.engage('me','gun','rival'));w.run(.1);
 const hit=calls.find(x=>x[0]==='hit');assert.ok(hit);assert.equal(hit[2],CF.hp-CF.gunDmg);assert.equal(w.rival[0].healthHud.hp,72);
 w.crews.rival=[];w.cf.tick(.1,w.t);assert.ok(calls.some(x=>x[0]==='release'&&x[1]===hit[1]));
 w.cf.clear();assert.equal(w.cf.recovering,false);
});
test('actual native health strip only allocated on injury, independent from real roster strip, disposed once',async()=>{
 const {fakeDom}=await import('./helpers/fakeDom.mjs');const dom=fakeDom({search:''});const create=dom.doc.createElement.bind(dom.doc),paint=[];
 const context=new Proxy({fillText:(...a)=>paint.push(a)},{get:(o,k)=>o[k]??(()=>{})});
 dom.doc.createElement=(...args)=>{const e=create(...args);if(args[0]==='canvas')e.getContext=()=>context;return e;};
 const THREE=await import('three'),hudFn=await import('../js/island/moneyMakers/pillyHud.js'),hud=createCrewSkirmishHud(hudFn);
 const c=unit(3,2);c.p.object=new THREE.Group();c.healthHud={hp:71,bar:{visible:true}};
 assert.equal(c.p.object.children.length,0);hud.hit(c,75,100,100,true);assert.equal(c.p.object.children.length,1);const bar=c.p.object.children[0];
 assert.equal(c.healthHud.hp,71);assert.equal(bar.visible,false);c.healthHud.bar.visible=false;hud.tick(c,.1,unit(0,0));assert.equal(bar.visible,true);assert.equal(bar.material.depthTest,true);
 assert.equal(paint.filter(([s])=>s!=='').length,0,'no label or numbers');
 let tex=0,mat=0;bar.material.map.addEventListener('dispose',()=>tex++);bar.material.addEventListener('dispose',()=>mat++);
 hud.release(c);hud.release(c);assert.equal(c.p.object.children.length,0);assert.equal(tex,1);assert.equal(mat,1);assert.equal(c.healthHud.hp,71);
});
test('cosmetic KO hides the strip, clears the pose, and a new session/respawn starts at full cosmetic HP',()=>{
 const calls=[];const me=unit(1,0),foe=unit(2,0),caps={me:unit(0,0),rival:unit(3,0)};
 let t=0;const cf=createCrewFight({crewOf:id=>id==='me'?[me]:[foe],captainOf:id=>caps[id],now:()=>t,nativeStance:true,healthHud:{hit:(c,h)=>calls.push(['hit',h]),release:c=>calls.push(['release',c])}});
 assert.ok(cf.protect('me','sword','rival')===false);assert.ok(cf.engage('me','sword','rival'));
 for(let i=0;i<5;i++){t+=.85;cf.tick(.85,t);}
 assert.equal(cf.koOf(foe)>0,true);assert.equal(cf.hpOf(foe),CF.hp);assert.equal(calls.at(-1)[0],'release');assert.ok(foe.p.object.rotation.x<0);
 cf.clear();assert.equal(cf.recovering,false);assert.equal(foe.p.object.rotation.x,0);assert.equal(me.skirmishPose,null);
 cf.engage('me','sword','rival',t);t+=.1;cf.tick(.1,t);assert.equal(cf.hpOf(foe),CF.hp-CF.swordDmg);
 cf.clear();assert.equal(cf.hpOf(foe),CF.hp);assert.equal(calls.at(-1)[0],'release');
});
test('real-weapon readiness gates cosmetic strikes and shot ray starts at native muzzle (not a guessed hand)',()=>{
 let ready=false,origins=[];
 const w=fixture({weaponReady:()=>ready,muzzleOf:()=>({x:1.234,y:1.789,z:2.345}),rayTrees:o=>{origins.push(o);return null;}});
 w.cf.engage('me','gun','rival');w.run(.5);assert.equal(w.cf.log.length,0);assert.ok(w.crew[0].skirmishPose);
 ready=true;w.run(.1);assert.ok(w.cf.log.length>0);assert.ok(origins.every(o=>o[0]===1.234&&o[1]===1.789&&o[2]===2.345));
});
test('blocked gun terrain rays retry at bounded cadence instead of every frame',()=>{
 let rays=0;const w=fixture({strikeClear:()=>{rays++;return false;}});
 w.cf.engage('me','gun','rival');w.run(2,1/60);
 assert.equal(w.cf.log.length,0);assert.ok(rays<27,'at most four attempts per actor per second');assert.ok(rays>4);
});
test('existing remote battle state supplies selected model and hook-side for actual cosmetic rig, no new wire schema',async()=>{
 const {readFileSync}=await import('node:fs');const net=readFileSync(new URL('../js/onfoot/net.js',import.meta.url),'utf8'),battle=readFileSync(new URL('../js/onfoot/battle.js',import.meta.url),'utf8');
 assert.match(net,/ba\[5\].*ba\[7\]/);assert.match(net,/skirmish,p\.crewWeaponLook,p\.capG/);
 const body=battle.slice(battle.indexOf('function followerStance'),battle.indexOf('function muzzleWorld'));
 assert.match(body,/SWORD_IDS\[remoteWeapons\.sword\]/);assert.match(body,/MUSKET_IDS\[remoteWeapons\.musket\]/);assert.match(body,/swordHand\(remoteCaptainGear\)/);assert.match(body,/swordHand\(getLocalGear\(\)\)/);
 assert.doesNotMatch(body,/peerR\.set|groundKd|takeHit|attack\(/);
});

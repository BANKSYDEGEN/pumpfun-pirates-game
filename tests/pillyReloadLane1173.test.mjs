import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const {createPillyPatrol,PATROL_SITE,PATROL_SHOT,marksmanReloadLeg}=await import('../js/dock/pillyPatrol.js');
const {makePillyRaider}=await import('../js/crewAiPilly.js');
const canvas=()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})});
test('stable opposite reload lanes, one clear corner alternative; no water/deck/wall/crowding or range drift',()=>{
 const p={x:10,z:0},a={x:0,z:0,slot:0,reloadSerial:1},b={...a,slot:1};
 const l=marksmanReloadLeg(a,p,()=>true,[a]),r=marksmanReloadLeg(b,p,()=>true,[b]);
 assert.equal(Math.sign(l.z),-Math.sign(r.z));assert.equal(Math.hypot(l.x,l.z),1.45);
 assert.deepEqual(marksmanReloadLeg(a,p,(_,z)=>z<=0,[a]),l.z<=0?l:r);
 assert.deepEqual(marksmanReloadLeg(a,p,()=>true,[a],q=>q.z<=0),l.z<=0?l:r);
 assert.equal(marksmanReloadLeg(a,p,()=>true,[a],()=>false),null);
 assert.equal(marksmanReloadLeg(a,p,(_,z)=>Math.abs(z)<.12,[a]),null);
 assert.equal(marksmanReloadLeg(a,p,()=>true,[a,{x:0,z:-1.9},{x:0,z:1.9}]),null);
 assert.equal(marksmanReloadLeg(a,{x:11.99,z:0},()=>true,[a]),null);
 assert.equal(marksmanReloadLeg(a,{x:5,z:0},()=>true,[a]),null);
 assert.equal(marksmanReloadLeg(a,{x:13,z:0},()=>true,[a]),null);
});
test('actual Low and High armed actors: same shot timing and damage, deliberate reload lane, no jitter in corner',async t=>{
 const old={doc:globalThis.document,fetch:globalThis.fetch,progress:globalThis.ProgressEvent};
 globalThis.document={baseURI:'https://offline.invalid/',createElement:canvas};
 globalThis.fetch=async req=>{const u=new URL(req.url||String(req));assert.equal(u.origin,'https://offline.invalid');const bytes=await readFile(fileURLToPath(new URL('..'+u.pathname,import.meta.url)));return new Response(bytes,{status:200,headers:{'content-length':String(bytes.length)}});};
 globalThis.ProgressEvent??=class extends Event{constructor(n,p){super(n);Object.assign(this,p);}};
 t.after(()=>{globalThis.document=old.doc;globalThis.fetch=old.fetch;globalThis.ProgressEvent=old.progress;});
 const [x,z]=PATROL_SITE.home;
 async function fixture(low,mode){
  const p={x:x+10,z,y:0,alive:true};let core,tm=0;
  let blocker=(a,b)=>mode==='narrow'&&Math.abs(b-z)>.2&&Math.abs(a-x)<.8;
  const hits=[],shots=[];
  const world={root:new T.Group(),ground:()=>0,water:()=>null,blocked:(a,b)=>blocker(a,b)};
  const patrol=createPillyPatrol({sites:[PATROL_SITE],world,layout:{footToHarbor:(...v)=>v,harborToFoot:(...v)=>v},actor:()=>p,hurt:n=>hits.push(n),shot:(...v)=>shots.push({t:tm,v}),low:true,enemies:ctx=>(core=createEnemies(ctx))});
  const e=core.spawn('raider',x,z,{tag:'local_patrol',pilly:false});
  const rig=await makePillyRaider({low,armed:true});
  e.o.userData.hips.removeFromParent();e.o.add(rig.root);
  Object.assign(e,{pilly:rig,marksman:true,slot:low?1:0,route:0,turnAt:99,alertUntil:99,wind:0,fireAfter:0});
  const modes=[];const original=rig.setWeaponPose;
  rig.setWeaponPose=state=>{modes.push(state.mode);return original(state);};
  const tick=()=>{tm+=.05;patrol.tick(.05,true);assert.equal(blocker(e.x,e.z),false);};
  const step=n=>{for(let i=0;i<n;i++)tick();};
  const near=(v,w,tol=.015)=>assert.ok(Math.abs(v-w)<tol,JSON.stringify({v,w}));
  try{
    while(!shots.length&&tm<2)tick();
    assert.equal(shots.length,1);assert.deepEqual(hits,[PATROL_SHOT.dmg]);assert.equal(e.hp,e.max);
    const first=shots[0].t,fireAfter=e.fireAfter;
    // Visible fire + reload cannot translate.
    step(18);near(e.x,x);near(e.z,z);assert.ok(modes.includes('fire')&&modes.includes('reload'));
    if(mode==='narrow'){
     step(24);near(e.x,x);near(e.z,z);assert.equal(e.reloadMove.attempted,true);assert.equal(e.reloadMove?.goal??null,null);
    }else if(mode==='hit'){
     step(5);assert.ok(Math.abs(e.z-z)>.15);const at=e.z;
     core.damage(e,5,'musket');step(8);near(e.z,at);assert.equal(e.reloadMove,null);assert.equal(e.hp,e.max-5);
    }else if(mode==='dynamic'){
     step(5);const displacement=e.z-z;assert.ok(Math.abs(displacement)>.15);
     const at=e.z;blocker=(a,b)=>Math.abs(a-x)<.5&&(b-at)*Math.sign(displacement)>.10;
     step(12);near(e.z,at);assert.equal(e.reloadMove?.goal??null,null);
    }else{
     step(15);assert.ok(Math.abs(e.z-z)>.9&&Math.abs(e.z-z)<1.5);near(e.x,x);
     const at=e.z;step(12);near(e.z,at);assert.equal(e.reloadMove?.goal??null,null);
     const heading=Math.atan2(p.x-e.x,p.z-e.z);assert.ok(Math.abs(Math.atan2(Math.sin(heading-e.yaw),Math.cos(heading-e.yaw)))<.1);
     // Real rig, no floating gun: continue to use fitted grip and native carry.
     rig.root.updateMatrixWorld(true);
     const hand=rig.root.getObjectByName('pilly-patrol-right-hand').getWorldPosition(new T.Vector3());
     const grip=rig.musket.localToWorld(new T.Vector3(0,-.014,.365));
     assert.ok(hand.distanceTo(grip)<1e-5);assert.equal(rig.musket.visible,true);
    }
    assert.equal(e.fireAfter,fireAfter,'same cooldown until next aim');assert.equal(shots.length,1);
    while(shots.length<2&&tm<first+6)tick();
    assert.equal(shots.length,2);assert.ok(shots[1].t-first>=PATROL_SHOT.cooldown+PATROL_SHOT.aim-.10);
    assert.equal(hits.length,2);assert.ok(hits.every(h=>h===PATROL_SHOT.dmg));
    assert.equal(e.hp,e.max-(mode==='hit'?5:0));
    // Threat closes after second shot: old reload lane cannot force retreat or hold.
    p.x=e.x+1;p.z=e.z;e.cool=0;step(6);
    assert.ok(e.wind>0||e.swing>0,'existing close sword fallback');
    assert.equal(e.reloadMove,null);
  }finally{patrol.clear();}
 }
 await fixture(false,'clear');
 await fixture(true,'clear');
 await fixture(false,'narrow');
 await fixture(true,'dynamic');
 await fixture(false,'hit');
});

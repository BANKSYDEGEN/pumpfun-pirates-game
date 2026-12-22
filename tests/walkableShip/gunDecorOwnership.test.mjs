import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local fixture only.');};globalThis.Image=class{set src(v){this.onerror?.();}};
const {crewLodOf,prepareLowerGunners,setLowerGunnersVisible}=await import('../../js/crew.js');
const T=await import('three'),{KIT}=await import('../../js/shipKit.js'),{pvpSkin}=await import('../../js/pvpSkins.js'),{compilePreview}=await import('../../js/upgradeVisuals.js'),{disposeShip}=await import('../../js/ships.js');
KIT.ready=true;
test('deferred decorative meshes have unique visibility, shared geometry, no access/collider mutations and no remote allocation',()=>{
 const opt={quality:'low',flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true};
 const levels={hull:6,cannons:8,sails:6,range:6,armor:6,reload:5};
 const [owner,other,remote]=[true,true,false].map(ownerGunDeck=>compilePreview(levels,{...opt,ownerGunDeck}));
 try{
  const name='owned-lower-storage-and-station-decor';
  const a=owner.userData.captainRoute,b=other.userData.captainRoute,rem=remote.userData.captainRoute;
  assert.equal(rem.showGunDeckDressing,undefined);assert.equal(rem.plan.hold.bulkhead,undefined);
  assert.equal(a.showGunDeckDressing(false),false);assert.equal(owner.getObjectByName(name),undefined);
  assert.equal(a.plan.hold.bulkhead.leaves.length,2);
  const hold=a.plan.hold,blocks=hold.blocks.length;
  assert.equal(a.showGunDeckDressing(true),false,'no synchronous cold build');
  let steps=0;while(!a.warmGunDeckDressing()){++steps;assert.ok(steps<100);assert.equal(a.showGunDeckDressing(true),false);}
  assert.ok(steps>=10&&steps<=70,`budgeted steps ${steps}`);
  assert.equal(a.showGunDeckDressing(true),true);
  const first=owner.getObjectByName(name);assert.ok(first.visible&&first.children.every(m=>m.geometry.attributes.position.count>0));
  assert.equal(other.getObjectByName(name),undefined);
  assert.equal(b.showGunDeckDressing(true),true);
  assert.notEqual(first,other.getObjectByName(name));
  assert.ok(first.children.every((m,i)=>m.geometry===other.getObjectByName(name).children[i].geometry));
  assert.equal(a.showGunDeckDressing(false),true);assert.equal(first.visible,false);
  assert.equal(other.getObjectByName(name).visible,true);
  assert.equal(a.showGunDeckDressing(true),true);assert.equal(owner.getObjectByName(name),first);
  assert.equal(hold.blocks.length,blocks);assert.equal(hold.bulkhead.leaves.length,2);
 }finally{[owner,other,remote].forEach(disposeShip);}
});

test('reboarding reuses the separate lower palette, and a skin swap retires it',()=>{
 const levels={hull:6,cannons:8,sails:6};
 const make=skin=>compilePreview(levels,{quality:'high',ownerGunDeck:true,pvp:true,flagMap:new T.Texture(),skin:pvpSkin(skin)});
 const old=make('golden'),oldBody=old.userData.body,oldUpper=crewLodOf(oldBody);
 let n=0;while(!prepareLowerGunners(oldBody))assert.ok(++n<32);
 const oldLower=oldUpper.userData.lowerPrep.lower, native=oldLower.userData.nativeV7;
 assert.equal(setLowerGunnersVisible(oldBody,true),true);
 assert.equal(setLowerGunnersVisible(oldBody,false),true);
 assert.equal(setLowerGunnersVisible(oldBody,true),true);
 assert.equal(oldUpper.userData.lowerPrep.lower,oldLower);
 disposeShip(old);assert.equal(native.disposed,true);
 const newShip=make('diamond'),newBody=newShip.userData.body,u=crewLodOf(newBody);
 try{
  assert.equal(u.userData.lowerPrep.lower,undefined);
  let j=0;while(!prepareLowerGunners(newBody))assert.ok(++j<32);
  const next=u.userData.lowerPrep.lower;
  assert.notEqual(next,oldLower);assert.equal(next.visible,false);
  assert.equal(native.disposed,true);
  assert.equal(u.userData.seats.filter(s=>s.lower).length,0);
 }finally{disposeShip(newShip);}
});

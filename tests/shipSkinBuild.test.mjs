import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Real geometry and materials, with canvas pixel reads stubbed in Node.
const ctx = new Proxy({}, {get:(_,k) => {
  if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({addColorStop(){}});
  if (k === 'getImageData') return (_,__,w,h) => ({data:new Uint8ClampedArray(w*h*4)});
  if (k === 'measureText') return () => ({width:10});
  return () => {};
}});
globalThis.Image = class { set src(v){ queueMicrotask(()=>this.onerror?.()); } };
globalThis.document = {createElement:()=>({width:64,height:64,style:{},getContext:()=>ctx})};
const {Texture}=await import('three');
const {compilePreview,compileSkinSteps,skinBuildKey}=await import('../js/upgradeVisuals.js');
const {disposeShip,setShipDetail}=await import('../js/ships.js');
const {SKINS}=await import('../js/skins.js');
const {crewU}=await import("../js/crew.js");
const opts = {quality:'low',pvp:true,flagMap:new Texture(),skin:SKINS.find(s=>s.id==='classic')};
const levels = {hull:2,armor:2,range:2,sails:3,cannons:3,reload:2,rudder:2};
function shape(ship) {
  const u=ship.userData;
  return [u.key,u.hitLen,u.len,u.gunT,u.fireGuns,u.deckGuns,u.lookoutRoute,u.captainRoute,
    u.sails.length, u.muzzles.port.map(m=>m.position.toArray()),
    u.traitsMesh.children.map(m=>[m.material.name,m.geometry.index.count])];
}
test('interleaved skin and preview keep the correct rig, palette, quality, gun rows and walkable deck',()=>{
  setShipDetail(true);
  const first=compilePreview(levels,opts);
  const alt={...opts,skin:{id:'test-copper',parts:{oak:0x441100,iron:0x552211,gold:0xba7328}}};
  const work={}, steps=compileSkinSteps(levels,alt,work);
  assert.ok(!work.mesh);
  let tick=steps.next(), stepsTaken=1;
  while(!tick.done) {
    if(stepsTaken===4) {
      const other=compilePreview({}, {...opts,pvp:false,quality:'high'});
      disposeShip(other);
    }
    tick=steps.next();stepsTaken++;
  }
  const ship=tick.value;
  assert.ok(stepsTaken>15);
  assert.equal(work.mesh,ship);
  assert.equal(ship.userData.key,skinBuildKey(levels,alt));
  assert.notEqual(ship.userData.key,first.userData.key);
  const control=compilePreview(levels,alt);
  assert.deepEqual(shape(ship),shape(control));
  const trim = vessel=>vessel.userData.traitsMesh.children.find(m=>m.material.name==='upg-iron');
  assert.ok(trim(ship));
  assert.notEqual(trim(first).material.map,trim(ship).material.map);
  assert.equal(trim(ship).material.map,trim(control).material.map);
  assert.notEqual(trim(ship).geometry.index.array,trim(control).geometry.index.array);
  assert.equal(ship.getObjectByName('quarters.fittings').geometry,first.getObjectByName('quarters.fittings').geometry);
  for (const m of [first,ship,control])disposeShip(m);
});
test('helm uses the mounted deck and ship-specific trim without texture or draw duplication',()=>{
  setShipDetail(true);
  const first=compilePreview({},opts);
  const skin=SKINS.find(s=>s.id==='midnight');
  const other=compilePreview({}, {...opts,skin});
  const read=ship=>{
    let crew,hasDeckMap=false,hasTrimMap=false;
    ship.traverse(o=>{if(o.userData?.crewMesh)crew=o;});
    const U=crew.material.uniforms;
    ship.traverse(o=>{
      if(o.material?.map===U.uHelmDeckMap.value)hasDeckMap=true;
      if(o.material?.map===U.uHelmTrimMap.value)hasTrimMap=true;
    });
    assert.equal(crewU(ship),U);
    assert.equal(U.uHelmDeckMap.value.name,'ship.deck');
    assert.ok(hasDeckMap,'same texture object used by the ship deck');
    assert.ok(hasTrimMap,'same texture object used on the base ship gold trim');
    assert.deepEqual(U.uHelmFinish.value.toArray(),[1,1]);
    return [U,crew.geometry.index.count];
  };
  const [a,countA]=read(first),[b,countB]=read(other);
  assert.equal(countA,countB,'no new wheel geometry or material draws');
  assert.equal(a.uHelmDeckMap.value,b.uHelmDeckMap.value,'existing shared ship deck');
  assert.equal(a.uHelmMetal.value.getHex(),0xd2a257);
  assert.equal(b.uHelmMetal.value.getHex(),skin.parts.gold);
  assert.equal(b.uHelmTimber.value.getHex(),skin.parts.deck);
  assert.notEqual(a.uHelmTrimMap.value,b.uHelmTrimMap.value);
  disposeShip(first);disposeShip(other);
});

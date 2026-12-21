// node --import ./tests/helpers/threeRegister.mjs --test tests/legendaryWield.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { fakeDom } from './helpers/fakeDom.mjs';
import { createBladeGlimmers } from '../js/legendary/glimmer.js';
import { LEGENDS } from '../js/legendary/collection.js';

fakeDom();
const {swordGeo, SWORD_IDS} = await import('../js/onfoot/swords.js');
const {decorateSword} = await import('../js/onfoot/weaponDecor.js');
const {localWeaponLook,decodeWeaponLook,localWireLook} = await import('../js/onfoot/weaponLook.js');
const {carryHand,carryFromDigits,carryDigits} = await import('../js/carryRules.js');

function grip(id,low){
  const m=new T.Mesh(swordGeo(id));m.layers.enable(5);
  if(!low){
    const o=new T.Mesh(m.geometry);o.userData.outline=true;m.add(o);
  }
  return m;
}
function visiblePart(m){
  const camera=new T.Camera(),found=[];
  m.traverseVisible(o=>{if(o.isMesh&&o.layers.test(camera.layers))found.push(o)});
  return found;
}
for(const low of [false,true])test('native swords (LOD '+(low?'low':'high')+'): same-base rarity, both hands, peers and holsters',()=>{
  for(const {base} of LEGENDS)for(const hook of ['none','hook']){
    const hand=carryHand({hook});
    const wire=carryDigits({carrySword:base},SWORD_IDS,[]);
    const peer=carryFromDigits(...wire,SWORD_IDS,[]).carrySword;
    const my=grip(base,low),other=grip(peer,low);
    const parent=new T.Bone();parent.add(my);
    my.position.x=hand==='L'?.15:-.15;my.scale.setScalar(.85);
    my.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(0,0,1));
    const q=my.quaternion.clone(),pos=my.position.clone(),flags=my.layers.mask;
    for(const sword of ['common','legendary','rare','legendary','epic','common']){
      globalThis.PFP_WEAPON_RARITY={sword};
      decorateSword(my,base,localWeaponLook());
      decorateSword(other,peer,decodeWeaponLook(localWireLook()));
      if(sword==='legendary'){
        const [blade]=visiblePart(my);
        assert.equal(visiblePart(my).length,1);
        assert.notEqual(blade,my);
        assert.equal(blade.geometry,visiblePart(other)[0].geometry);
        assert.equal(blade.material,visiblePart(other)[0].material);
        assert.equal(my.userData.forge.tip.length,3);
        assert.ok(my.userData.forge.tip.every(Number.isFinite));
        assert.ok(my.userData.forge.tip[1]>.65);
        assert.ok(Number.isInteger(my.userData.forge.trail));
        assert.equal(blade.layers.mask,flags);
        assert.ok(blade.userData.legendary);
        my.visible=false;assert.deepEqual(visiblePart(my),[]);my.visible=true;
      }else{
        assert.equal(visiblePart(my).length,low?1:2);
        assert.equal(visiblePart(my)[0],my);
        assert.equal(my.layers.mask,flags);
        assert.equal(my.userData.forge,undefined);
        assert.equal(other.userData.forge,undefined);
      }
      assert.equal(my.parent,parent);assert.ok(my.position.equals(pos));assert.ok(my.quaternion.equals(q));
    }
  }
});
test('exclusive store sword bases keep their original appearance',()=>{
  for(const base of ['sabre_gilded','blade_gold']){
    const m=grip(base,false);
    decorateSword(m,base,decodeWeaponLook(3));
    assert.equal(visiblePart(m)[0],m);
    assert.equal(m.userData.forge,undefined);
  }
});
for(const low of [false,true])test('one bounded batch for active glimmers, LOD '+(low?'low':'high'),()=>{
  const root=new T.Group(),fx=createBladeGlimmers(root,low),camera=new T.Vector3();
  const rigs=Array.from({length:17},(_,i)=>({
    obj:new T.Group(),fig:new T.Group(),sword:decorateSword(grip('cutlass',low),'cutlass',decodeWeaponLook(3)),
    st:{zone:1},act:{kind:1,t:0,seq:i}
  }));
  const sample=(rig,v)=>v.fromArray(rig.sword.userData.forge.tip).applyQuaternion(rig.sword.quaternion);
  const frame=t=>{
    fx.begin();
    for(const r of rigs){
      r.sword.rotation.z=t*6;r.act.t=t;
      fx.swing(r,r.act,.42,camera,sample);
    }
    fx.finish();
  };
  frame(.13);assert.equal(root.children.length,0);
  frame(.15);frame(.17);frame(.18);
  assert.equal(root.children.length,1);
  const ribbon=root.children[0],g=ribbon.geometry,a=g.attributes.position;
  assert.equal(ribbon.visible,true);
  assert.ok(new T.Vector3().fromBufferAttribute(a,0).distanceTo(sample(rigs[0],new T.Vector3()))<1e-5);
  assert.ok(a.array.every(Number.isFinite));
  assert.ok(g.attributes.color.array.every(Number.isFinite));
  assert.ok(g.drawRange.count<=(low?180:960));
  frame(.4);assert.equal(ribbon.visible,false);
  frame(.16);assert.equal(ribbon.visible,false);
  frame(.19);assert.equal(ribbon.visible,true);
  camera.x=100;frame(.2);assert.equal(ribbon.visible,false);
  camera.x=0;for(const r of rigs)r.sword.visible=false;
  frame(.24);frame(.26);assert.equal(ribbon.visible,false);
  fx.clear();assert.equal(ribbon.visible,false);
});

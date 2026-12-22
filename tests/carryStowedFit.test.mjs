import './helpers/threeRegister.mjs';
import * as T from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import {weaponSections,displayedGunSpan,fitSling} from '../js/carryFit.js';
import {setSlingKeepers} from '../js/carryScabbard.js';
import {readFileSync} from 'node:fs';
import {swordGeo} from '../js/onfoot/swords.js';
import {carryShows,swordHolstered} from '../js/carryRules.js';

test('stow keeps idle and aiming swords on the hip; drawn sword, crew and swimming keep their previous copies',()=>{
  assert.ok(swordHolstered());assert.ok(swordHolstered({armedMusket:true}));
  assert.ok(!swordHolstered({armedSword:true}));assert.ok(!swordHolstered({crew:true}));
  assert.deepEqual(carryShows({onFoot:true,state:'idle',armedSword:true}),{sword:false,musket:true});
  assert.deepEqual(carryShows({onFoot:true,state:'swim'}),{sword:false,musket:true});
  assert.deepEqual(carryShows({onFoot:false,state:'idle'}),{sword:false,musket:false});
});
test('stock, visible attachments and scope transforms contribute together; inactive base and ghost outline do not',()=>{
  const gun=new T.Mesh(new T.BoxGeometry(.07,.13,1.14));gun.geometry.translate(0,0,.57);
  const scope=new T.Mesh(new T.BoxGeometry(.04,.07,.26));scope.position.set(-.117,0,.35);
  const ghost=new T.Mesh(new T.BoxGeometry(.8,.8,2));ghost.userData.outline=true;
  gun.add(scope,ghost);
  const out=weaponSections(gun,'gun',0,1.14);
  assert.ok(out[0].x0>-.038&&out[0].x0<-.031);
  assert.ok(out[4].x0<-.13&&out[4].x0>-.144);
  assert.equal(weaponSections(gun,'gun',0,1.14),out);
  const relic=new T.Mesh(new T.BoxGeometry(.19,.04,.21));relic.name='legendaryMusketOrn';relic.position.z=.94;
  gun.userData.forge={};gun.add(relic);
  const forged=weaponSections(gun,'gun',0,1.14);
  assert.equal(forged[0].x0,Infinity);assert.ok(forged[10].x0<-.08);assert.ok(forged[4].x0<-.13);
});
test('relocated ornament and real stock beyond cosmetic muzzle both constrain the sling',()=>{
  const body=new T.Mesh(new T.BoxGeometry(.07,.10,1.35).translate(0,0,.58));
  const tip=new T.Mesh(new T.BoxGeometry(.10,.13,.15));
  tip.position.set(-.09,0,1.36);body.add(tip);
  const ignored=new T.Mesh(new T.BoxGeometry(.30,.30,8));ignored.userData.outline=true;body.add(ignored);
  const a=displayedGunSpan(body,1.2);
  assert.ok(a[0]<-.08);assert.ok(a[1]>1.42&&a[1]<1.46);
  assert.equal(displayedGunSpan(body,1.2),a);
  const section=weaponSections(body,'gun',...a);
  assert.ok(section[0].x0<-.01&&section.at(-1).x0<-.12);
  tip.visible=false;
  assert.ok(displayedGunSpan(body,1.2)[1]<1.26);
});
test('fit clears every occupied bin but does not float because of an empty bin past the shoulder',()=>{
  const target=[Infinity,-.12,-.14,-.13,Infinity,Infinity];
  const fit=fitSling(target,1.17);
  for(const [k,z] of target.entries())assert.ok(fit.z0+fit.slope*(k+.5)/target.length<=z+1e-9);
  assert.ok(fit.gap<.04);assert.ok(fit.z0>-.22);
});
test('no sword case or leather bag is allocated for the authored full-length blades',()=>{
  const carry=readFileSync(new URL('../js/carryWeapons.js',import.meta.url),'utf8');
  const accessories=readFileSync(new URL('../js/carryScabbard.js',import.meta.url),'utf8');
  assert.doesNotMatch(carry+accessories,/setScabbard|scabbardFor|hipFrog|sword.*\.sheath/);
  assert.match(carry,/st\.hip\.add\(m\)/);
  assert.match(carry,/stowedBladeMaterial/);
  for(const id of ['rusty','cutlass','rapier','bone','sabre_gilded','blade_gold']){
    const blade=swordGeo(id);blade.computeBoundingBox();
    assert.ok(blade.boundingBox.min.y<.0);
    assert.ok(blade.boundingBox.max.y>.32);
  }
});

test('the leather sling is a single reusable draw that reaches the fitted coat surface',()=>{
 const st={musket:new T.Group()};
 setSlingKeepers(st,[{z:.37,cross:.08,depth:.22},{z:.71,cross:-.02,depth:.14}]);
 const o=st.keepers;assert.ok(o?.visible&&o.parent===st.musket);
 o.geometry.computeBoundingBox();assert.ok(o.geometry.boundingBox.min.x<-.20);
 setSlingKeepers(st,[]);assert.ok(!o.visible);
});

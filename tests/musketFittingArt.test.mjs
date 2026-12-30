import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FITTING_ART, fittingSlots, fittingKey, chooseFittingArt, fittingArtId, confirmFittingArt, activeFittingArt} from '../js/musketFittingArt.js';
import {muskKeyAt, muskLevelCost} from '../js/inventory/catalog.js';
import {setGunInstances, applyGunAcc} from '../js/musketUpgrades.js';
import {localWireLook,localWeaponLook,decodeWeaponLook} from '../js/onfoot/weaponLook.js';
import {accMeshes} from '../js/onfoot/gunAccMesh.js';
import {fittingPanel} from '../js/inventory/fittingPanel.js';

const acc=Object.fromEntries(fittingSlots.map(s=>[s,fittingKey(s)]));
const make=(level,gid='abc')=>({gid,acc,place:'equip',item:muskKeyAt('navy',level)});
test('16 styles validate against the owned fitting, exact copy and server item level',()=>{
  for(const slot of fittingSlots)for(const [id,,lv] of FITTING_ART[slot]){
    if(lv>1)assert.equal(chooseFittingArt(make(lv-1),slot,id),false);
    const g=make(lv,id);
    assert.equal(chooseFittingArt({...g,acc:{}},slot,id),false);
    assert.equal(chooseFittingArt(g,slot,id),true);
    assert.equal(fittingArtId(g,slot),id);
    if(lv>1)assert.notEqual(fittingArtId({...g,item:muskKeyAt('navy',lv-1)},slot),id);
    assert.equal(fittingArtId(make(lv,'second'),slot),FITTING_ART[slot][0][0]);
  }
  const heirloom={...make(20),item:'wpn:musket:relic_navy:legendary:20'};
  assert.equal(chooseFittingArt(heirloom,'scope','horizon'),false);
});
test('local geometry choice does not change wire, effects, other copies or refresh authority',()=>{
  const g=make(20),base={reload:3.8,dmg:19,range:78,wide:.55};
  setGunInstances([g]); confirmFittingArt(g);
  const stats=applyGunAcc(base), w=localWireLook(),plain=decodeWeaponLook(w);
  for(const slot of fittingSlots)assert.equal(chooseFittingArt(g,slot,FITTING_ART[slot].at(-1)[0]),true);
  const d=localWeaponLook();
  assert.equal(localWeaponLook(),d);
  assert.deepEqual(applyGunAcc(base),stats);
  assert.equal(localWireLook(),w);
  assert.equal(d.v,w);assert.notEqual(d.mu,plain.mu);
  assert.equal(plain.acc.styles,undefined);
  assert.deepEqual(d.acc.styles,{scope:'horizon',stock:'anchor',horn:'tempest',bayonet:'fang'});
  confirmFittingArt({...g,acc:{stock:acc.stock}});
  assert.deepEqual(activeFittingArt(),{stock:'anchor'});
  confirmFittingArt(null);
  assert.equal(localWeaponLook(),plain);
});
test('all art variants reuse geometry, preserve attachment mounts and leave default materials intact',()=>{
  for(const id of ['rusty','navy','blunder','dragoon','bone']){
    const base=accMeshes(new T.Group(),acc,id);
    for(const slot of fittingSlots)for(const [style,,level] of FITTING_ART[slot]){
      const m=accMeshes(new T.Group(),{...acc,styles:{[slot]:style}},id);
      assert.equal(m.children.length,base.children.length);
      for(let i=0;i<m.children.length;i++){
        const p=m.children[i], b=base.children[i];
        assert.deepEqual(p.position.toArray(),b.position.toArray());
        assert.equal(p.children.length,b.children.length);
        assert.equal(p.children[0].geometry,b.children[0].geometry);
      }
      const i=['scope','bayonet','stock','horn'].indexOf(slot);
      if(level>1)assert.notDeepEqual(m.children[i].scale.toArray(),base.children[i].scale.toArray());
    }
    const next=accMeshes(new T.Group(),acc,id);
    for(let i=0;i<next.children.length;i++)assert.equal(next.children[i].children[0].material,base.children[i].children[0].material);
  }
});
test('panel uses real costs and inventory requirements, never promises combat changes',()=>{
  const c=muskLevelCost(5), gun=make(5);
  const opts={gun, info:{level:5,rarity:'common'},parts:2,gold:1400,owner:false,accessories:true,loose:()=>0,ready:true};
  assert.deepEqual(c,{gold:1500,parts:3});
  const p=fittingPanel(opts);
  assert.match(p,/Next level · 1,500 Booty \+ 3 musket parts/);
  assert.match(p,/Still need 100 Booty and 1 musket part</);
  assert.match(p,/value="lookout" disabled>Lookout · 4× · Lv 9/);
  assert.match(p,/Scope lenses change view zoom only/);
  assert.doesNotMatch(p.match(/<select[^>]*>[\s\S]*?<\/select>/g).join(''),/(less spread|more kick|new range)/i);
  assert.doesNotMatch(fittingPanel({...opts,ready:false}),/data-fit-art/);
  assert.match(fittingPanel({...opts,info:{level:20,rarity:'legendary'}}),/Maximum level reached/);
});

test('fitting panel shows existing effects only for exact confirmed fitted accessories',()=>{
  const opts={gun:{...make(19,'fresh-default'),acc:{scope:fittingKey('scope'),stock:fittingKey('horn')}},info:{level:19,rarity:'legendary'},parts:0,gold:0,owner:false,accessories:true,loose:()=>1,ready:true};
  const equipped=fittingPanel(opts);
  assert.match(equipped,/Scope · Fitted effect: scope zoom 3x/);
  assert.doesNotMatch(equipped,/recoil -30%|reload -5%|\+3 dmg/);
  assert.match(fittingPanel({...opts,gun:{...opts.gun,place:'bag'}}),/Scope · Effect when equipped/);
  assert.doesNotMatch(fittingPanel({...opts,ready:false}),/Fitted effect/);
});

test('confirmed scope copy supplies its own unlocked lens; another copy and detached scope reset',()=>{
  const g=make(16,'lens-test'),other=make(16,'different-lens');
  assert.equal(chooseFittingArt(g,'scope','horizon'),true);
  confirmFittingArt(g);assert.equal(activeFittingArt().scope,'horizon');
  const opts={gun:g,info:{level:16,rarity:'legendary'},parts:0,gold:0,owner:false,accessories:true,loose:()=>0,ready:true,gunsmith:{mode:'active',parts:0,owner:false}};
  const p=fittingPanel(opts);
  assert.match(p,/Horizon · 6×/);assert.match(p,/scope zoom 6x/);assert.match(p,/To Lv 20 · 4 musket parts/);
  confirmFittingArt(other);assert.equal(activeFittingArt().scope,undefined);
  confirmFittingArt({...g,acc:{}});assert.equal(activeFittingArt().scope,undefined);
  confirmFittingArt({...g,item:muskKeyAt('navy',15)});assert.equal(activeFittingArt().scope,undefined);
  confirmFittingArt(null);
});

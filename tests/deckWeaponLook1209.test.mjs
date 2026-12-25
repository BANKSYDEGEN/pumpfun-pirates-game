import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fakeDom} from './helpers/fakeDom.mjs';
const {doc}=fakeDom();
{const make=doc.createElement;doc.createElement=t=>{const e=make(t);if(t==='canvas')e.getContext=()=>new Proxy({measureText:()=>({width:50})},{get:(o,k)=>k in o?o[k]:()=>{},set:()=>true});return e}}
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {loadPirate}=await import('../js/onfoot/pirate.js');
const {PirateGLB}=await import('../js/pirateGLB.js');
const {syncCarry}=await import('../js/carryWeapons.js');
const {decodeWeaponLook,setObjLook,localWeaponLook}=await import('../js/onfoot/weaponLook.js');
const {setGunInstances,setMuskLevels}=await import('../js/musketUpgrades.js');
function rig(root,lod='lo'){
 const body=new T.SkinnedMesh(new T.BoxGeometry(.52,1.75,.42,14,40,1));root.add(body);
 const bones=['root','forearmR','forearmL','spine'].map(name=>Object.assign(new T.Bone(),{name}));
 body.add(bones[0]);bones[0].add(...bones.slice(1));body.bind(new T.Skeleton(bones));
 return {v5:true,v7:true,lod,scene:root,footSpeed:0,footState:'idle',body,addPost(name,fn){this[name+'Post']=fn}};
}
test('local deck walker stamps authoritative equipped look before a combat tick; same real legendary decoration persists across shore and rank swap',t=>{
 t.mock.method(GLTFLoader.prototype,'loadAsync',async()=>({scene:new T.Group().add(new T.Mesh(new T.BoxGeometry()))}));
 for(const lod of ['lo','hi'])for(const base of ['navy','relic_navy']){
  const local = loadPirate({local:true,low:lod==='lo',deferredGear:()=>({carryMusket:base})});
  local.object.visible=false; // no async GLB rig needed for CPU binding; actual loadPirate.update is still used
  const p=rig(local.object,lod);syncCarry(p,{carryMusket:base,carrySword:'rapier'},p.body);
  const gun=p.carry.musket;
  globalThis.PFP_WEAPON_RARITY={sword:'rare',musket:'legendary'};
  setGunInstances([{gid:'golden1',item:'wpn:musket:'+base+':legendary',place:'equip',acc:{scope:'val:acc_scope',stock:'val:acc_stock'}}]);
  setMuskLevels({skin:true});
  // Deliberately never call battle.tick; onFoot is false on ship deck.
  local.update(.016,0,'idle');p.carryPost(.016);
  assert.equal(local.object.userData.wlook,localWeaponLook());
  assert.equal(gun.userData.id,base);assert.equal(!!gun.userData.forge,base.startsWith('relic_'));
  const gold=gun.getObjectByName('legendaryMusketOrn');assert.ok(gold);
  if(base.startsWith('relic_')){assert.ok(gold.isMesh);assert.equal(gold.userData.gilded,true);}assert.equal(gun.children.filter(x=>x.userData.gunacc).length,2);
  assert.ok(gun.visible);const geometry=gold.geometry;
  // Same root is used ashore, so the old shore battle stamping must not cause a second decorate.
  setObjLook(local.object,localWeaponLook());local.update(.016,1,'idle');p.carryPost(.016);
  assert.equal(p.carry.musket,gun);assert.equal(gun.getObjectByName('legendaryMusketOrn'),gold);assert.equal(gold.geometry,geometry);
  // Confirmed changed equipment look (same base weapon) updates the deck without combat or inventory side effects.
  globalThis.PFP_WEAPON_RARITY={sword:'common',musket:'epic'};setMuskLevels({skin:false});setGunInstances([{gid:'other1',item:'wpn:musket:'+base+':epic',place:'equip',acc:{}}]);
  local.update(.016,0,'idle');p.carryPost(.016);
  assert.equal(p.carry.musket,gun);assert.equal(gun.userData.id,base);assert.equal(gun.userData.forge,undefined);assert.equal(gun.children.filter(x=>x.userData.gunacc).length,0);
  local.dispose();
 }
});
test('local avatar prepare stamps the look before deferred wardrobe can resolve; other avatars retain their own network look',t=>{
 t.mock.method(PirateGLB,'create',()=>new Promise(()=>{}));
 globalThis.PFP_WEAPON_RARITY={sword:'common',musket:'legendary'};
 const own=loadPirate({local:true,low:true,deferredGear:()=>({carryMusket:'navy'})});
 assert.equal(own.object.userData.wlook,undefined);own.prepare();
 assert.equal(own.object.userData.wlook.musket,'legendary');
 const other=loadPirate({local:false,low:true,deferredGear:()=>({carryMusket:'navy'})});
 other.object.visible=false;const peer=decodeWeaponLook(4);setObjLook(other.object,peer);
 other.update(.016,0,'idle');assert.equal(other.object.userData.wlook,peer);
 other.prepare();assert.equal(other.object.userData.wlook,peer);
 own.dispose();other.dispose();
});
test('only existing local cosmetic look is stamped, with existing opt-out; not a ship combat enable',()=>{
 const pirate=readFileSync(new URL('../js/onfoot/pirate.js',import.meta.url),'utf8');
 const battle=readFileSync(new URL('../js/onfoot/battle.js',import.meta.url),'utf8');
 const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.match(pirate,/const LOCAL_WEAPON_LOOK_ON = wsyncOn\(\);/);
 assert.match(pirate,/if \(local && LOCAL_WEAPON_LOOK_ON\) setObjLook\(root, localWeaponLook\(\)\)/);
 assert.match(pirate,/function prepare\(\) \{\s*if \(fig \|\| disposed\) return;\s*refreshWeaponLook\(\)/);
 assert.match(pirate,/function update\(dt, speed = 0, state = 'idle'\) \{\s*refreshWeaponLook\(\)/);
 assert.match(dock,/battle\?\.tick\(dt, onFoot, pirate\)/);
 assert.match(battle,/if \(!onFoot \|\| !pirate\) \{ if \(me.zone \|\| me.onFoot\) leave\(\); drawStance\(false\); return; \}/);
});

test('wsync=0 leaves local holster look unmodified',async()=>{
 const saved=location.search;location.search='?wsync=0';
 try{const {loadPirate:legacy}=await import('../js/onfoot/pirate.js?weaponLookOff');
 const p=legacy({local:true,low:true,deferredGear:()=>null});p.object.visible=false;
 globalThis.PFP_WEAPON_RARITY={musket:'legendary'};
 p.update(.016);assert.equal(p.object.userData.wlook,undefined);p.dispose();}
 finally{location.search=saved;}
});

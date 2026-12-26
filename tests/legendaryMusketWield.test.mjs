// node --import ./tests/helpers/threeRegister.mjs --test tests/legendaryMusketWield.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {fakeDom} from './helpers/fakeDom.mjs';

const {doc}=fakeDom();
const create=doc.createElement;
doc.createElement=t=>{
  const el=create(t);
  if(t==='canvas')el.getContext=()=>new Proxy({measureText:()=>({width:50})},
    {get:(o,k)=>k in o?o[k]:()=>{},set:()=>true});
  return el;
};
const {musketGeo,musketMuzzle,SWORD_IDS,MUSKET_IDS}=await import('../js/onfoot/swords.js');
const {decorateMusket}=await import('../js/onfoot/weaponDecor.js');
const {localWeaponLook,localWireLook,encodeWeaponLook,decodeWeaponLook,setObjLook}=await import('../js/onfoot/weaponLook.js');
const {setGunInstances,setMuskLevels}=await import('../js/musketUpgrades.js');
const {carryDigits,carryFromDigits}=await import('../js/carryRules.js');
const {syncCarry,carryArmed}=await import('../js/carryWeapons.js');
const {MUSKETS}=await import('../js/legendary/firearms.js');
const shellName='legendaryMusketOrn';
const mounts=['scope','bayonet','stock','horn'];
const attachments=m=>m.children.filter(c=>c.userData.gunacc);
function gun(geometry,low){
  const m=new T.Mesh(geometry);
  m.layers.enable(6);
  m.castShadow=!low;
  if(!low){
    const ink=new T.Mesh(geometry);
    ink.userData.outline=true;
    m.add(ink);
  }
  return m;
}
function visibleMeshes(m){
  const camera=new T.Camera(),parts=[];
  m.traverseVisible(o=>{if(o.isMesh&&o.layers.test(camera.layers)&&!o.userData.gunacc)parts.push(o)});
  return parts;
}

for(const low of [true,false]){
  const quality=low?'lo':'hi';
  test('late '+quality+' weapon imports keep the heirloom and both stock grips, then restore the original',async t=>{
    // Same GLB and loader as weaponStreaming.test.mjs. Keep network out of tests.
    t.mock.method(GLTFLoader.prototype,'loadAsync',async function(path){
      const data=await readFile(new URL(path));
      return this.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
    });
    const assets=await import('../js/onfoot/swords.js?lateRelic='+quality);
    const equipped=decodeWeaponLook(12);
    const fixtures=MUSKETS.map(({base})=>{
      const m=gun(assets.musketGeo(base),low);
      const raw=m.geometry.attributes.position;
      const flags=m.layers.mask;
      assets.applyLegendaryOrnament(m,'musket',base,equipped.musket);
      return {m,base,raw,flags,orn:m.getObjectByName(shellName)};
    });
    await Promise.all(fixtures.map(({base})=>assets.loadWeaponModels(low,{musket:base})));
    for(const {m,base,raw,flags,orn} of fixtures){
      assert.notEqual(m.geometry.attributes.position,raw);
      assert.ok(orn?.isMesh);
      assert.equal(visibleMeshes(m).length,1);
      assert.equal(visibleMeshes(m)[0],orn);
      assert.equal(orn.castShadow,!low);
      assert.equal(orn.layers.mask,flags);
      for(const hand of ['grip_l','grip_r']){
        const point=assets.weaponEmpty('musket',base,hand);
        assert.ok(point&&orn.geometry.boundingBox.containsPoint(point),base+' '+hand);
      }
      const tip=new T.Vector3().fromArray(m.userData.forge.muzzle);
      assert.ok(tip.distanceTo(assets.weaponEmpty('musket',base,'muzzle'))<.00001);
      assert.ok(tip.distanceTo(musketMuzzle(base))<.00001);
      assets.stripLegendaryOrnament(m);
      assert.equal(m.layers.mask,flags);
      assert.equal(visibleMeshes(m).length,low?1:2);
      assert.equal(visibleMeshes(m)[0],m);
      assert.equal(m.geometry,assets.musketGeo(base));
      assert.equal(m.userData.forge,undefined);
    }
  });

  test(quality+' held copies and peer snapshots preserve skins, all 16 attachment combinations and swap state',()=>{
    const sparks=new Set(),models=new Set();
    for(const {base,key} of MUSKETS){
      const digits=carryDigits({carryMusket:base},SWORD_IDS,MUSKET_IDS);
      const peer=carryFromDigits(...digits,SWORD_IDS,MUSKET_IDS).carryMusket;
      assert.equal(peer,base);
      const my=gun(musketGeo(base),low),other=gun(musketGeo(peer),low);
      const arm=new T.Bone();arm.add(my);my.scale.setScalar(.7);
      my.position.set(-.15,1.1,.1);my.rotation.set(-.05,.03,.01);my.updateMatrix();
      const world=my.matrix.clone(),flags=my.layers.mask,materials=new Set();
      for(const gilded of [false,true])for(let i=0;i<16;i++){
        const acc=Object.fromEntries(mounts.filter((_,j)=>i&(1<<j)).map(k=>[k,'val:acc_'+k]));
        setGunInstances([{gid:'p1',place:'equip',item:key,acc}]);
        setMuskLevels({skin:gilded});
        globalThis.PFP_WEAPON_RARITY={sword:'legendary',musket:'legendary'};
        decorateMusket(my,base,localWeaponLook());
        decorateMusket(other,peer,decodeWeaponLook(localWireLook()));
        const [mine]=visibleMeshes(my),[theirs]=visibleMeshes(other);
        assert.equal(visibleMeshes(my).length,1);
        assert.equal(mine.name,shellName);
        assert.equal(theirs.geometry,mine.geometry);
        assert.equal(theirs.material,mine.material);
        assert.equal(mine.userData.gilded,gilded);
        assert.equal(mine.geometry.userData.shared,true);
        assert.equal(mine.material.userData.shared,true);
        assert.equal(mine.layers.mask,flags);
        assert.ok(Number.isInteger(my.userData.forge.spark));
        assert.equal(my.userData.forge.spark,other.userData.forge.spark);
        sparks.add(my.userData.forge.spark);models.add(mine.geometry);materials.add(mine.material);
        for(const m of [my,other]){
          const mounted=attachments(m);
          assert.equal(mounted.length,Object.keys(acc).length);
          for(const fitting of mounted){
            assert.ok(fitting.isMesh&&fitting.geometry.userData.shared);
            assert.equal(fitting.children.length,0);
            assert.equal(fitting.material,mine.material);
            assert.equal(fitting.layers.mask,flags);
            assert.ok(fitting.geometry.attributes.position.array.every(Number.isFinite));
          }
          if(i===15){
            const [scope,bayonet,stock,horn]=mounted.map(a=>a.position.z);
            assert.ok(bayonet>scope&&scope>horn&&horn>stock);
            const muzzle=new T.Vector3().fromArray(m.userData.forge.muzzle);
            assert.ok(Math.abs(bayonet-muzzle.z+.028)<1e-5);
            m.updateWorldMatrix(true,true);
            const socket=new T.Box3().setFromObject(mounted[1]);
            assert.ok(socket.max.y < muzzle.applyMatrix4(m.matrixWorld).y,'bayonet leaves the bore clear');
          }
        }
        my.updateMatrix();assert.ok(my.matrix.equals(world));assert.equal(my.parent,arm);
        my.visible=false;assert.equal(visibleMeshes(my).length,0);my.visible=true;
      }
      assert.equal(materials.size,2,'standard and gilded are separately cached');
      for(const musket of ['common','legendary','epic','legendary','rare']){
        decorateMusket(my,base,decodeWeaponLook(encodeWeaponLook({musket})));
        assert.equal(!!my.userData.forge,musket==='legendary');
        assert.equal(attachments(my).length,0);
        if(musket!=='legendary'){
          assert.equal(my.layers.mask,flags);
          assert.equal(visibleMeshes(my)[0],my);
          assert.equal(my.getObjectByName(shellName),undefined);
        }
      }
    }
    setMuskLevels({skin:false});
    assert.equal(sparks.size,4);assert.equal(models.size,4);
  });
}
test('rusty and golden shop skins retain their original geometry',()=>{
  for(const base of ['rusty','blunder_gold']){
    const mesh=gun(musketGeo(base),false);
    decorateMusket(mesh,base,decodeWeaponLook(511));
    assert.equal(mesh.userData.forge,undefined);
    assert.equal(visibleMeshes(mesh)[0],mesh);
    assert.equal(attachments(mesh).length,4);
    decorateMusket(mesh,base,decodeWeaponLook(0));
    assert.equal(mesh.getObjectByName(shellName),undefined);
    assert.equal(attachments(mesh).length,0);
  }
});
test('carry post fits the back, hides on draw, and keeps the sword at the opposite hip',t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',async()=>({scene:new T.Group().add(new T.Mesh(new T.BoxGeometry()))}));
  for(const lod of ['hi','lo'])for(const hook of ['hook_iron','none']){
    const root=new T.Group(),body=new T.SkinnedMesh(new T.BoxGeometry(.52,1.75,.42,14,40,1));
    root.add(body);
    const bones=['root','forearmR','forearmL','spine'].map(name=>Object.assign(new T.Bone(),{name}));
    body.add(bones[0]);bones[0].add(...bones.slice(1));body.bind(new T.Skeleton(bones));
    const p={v5:true,v7:true,lod,scene:root,footSpeed:0,footState:'idle',addPost(name,fn){this[name+'Post']=fn}};
    for(const {base} of MUSKETS){
      syncCarry(p,{carryMusket:base,carrySword:'rapier',hook},body);
      const st=p.carry,m=st.musket;
      for(const wl of [0,255,511,3,12,0]){
        const lk=decodeWeaponLook(wl);
        setObjLook(root,lk);p.carryPost(.03);
        assert.equal(!!m.userData.forge,lk.musket==='legendary');
        assert.equal(!!st.sword.userData.forge,lk.sword==='legendary');
        assert.equal(attachments(m).length,lk.accBits===15?4:0);
        assert.equal(m.parent.name,'spine');
        assert.ok(m.position.toArray().every(Number.isFinite)&&m.position.z<0);
        assert.ok(m.visible);
        const prior=m.getObjectByName(shellName);
        carryArmed(root,false,true);p.carryPost(.03);
        assert.equal(m.visible,false);
        assert.equal(st.sword.parent.name,'root');
        carryArmed(root,false,false);p.carryPost(.03);
        assert.equal(m.visible,true);
        // Stowing a musket leaves the sword at the hip. A sword draw
        // alone releases it to the selected hand and hides the duplicate.
        assert.equal(st.sword.parent.name,'root');
        assert.ok(st.sword.visible && st.holstered);
        carryArmed(root,true,false);p.carryPost(.03);
        assert.equal(st.sword.parent.name,hook==='none'?'forearmR':'forearmL');
        assert.equal(st.sword.visible,false);
        carryArmed(root,false,false);p.carryPost(.03);
        assert.ok(st.sword.visible && st.holstered);
        assert.equal(m.getObjectByName(shellName),prior,'no redraw on equal look');
      }
    }
  }
});

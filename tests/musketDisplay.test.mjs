import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { musketDisplay } from '../js/onfoot/musketDisplay.js';
import { musketGeo, musketMuzzle, weaponEmpty } from '../js/onfoot/swords.js';
import { syncCarry, carryArmed } from '../js/carryWeapons.js';
import { createViewHands } from '../js/viewHands.js';
import { decorateMusket } from '../js/onfoot/weaponDecor.js';
import { setObjLook, decodeWeaponLook } from '../js/onfoot/weaponLook.js';

const ids = ['rusty','navy','blunder','dragoon','bone','blunder_gold'];
const tick=()=>new Promise(resolve=>setTimeout(resolve,4));
async function waitFor(read) {
  for(let i=0;i<250;i++){ const value=read(); if(value) return value; await tick(); }
  assert.fail('native model did not load');
}
test('requested displays use new lazy art on the back and through the native first-person pose',async t=>{
  const calls=[];
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(url){
    calls.push(url);
    const data=await readFile(new URL(url));
    return this.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  });
  const root=new T.Group(), body=new T.SkinnedMesh(new T.BoxGeometry(.52,1.75,.42,14,40,1));
  root.add(body);
  const bones=['root','forearmR','forearmL','spine'].map(name=>Object.assign(new T.Bone(),{name}));
  body.add(bones[0]);bones[0].add(...bones.slice(1));body.bind(new T.Skeleton(bones));
  const p={v5:true,v7:true,lod:'hi',scene:root,footSpeed:0,footState:'idle',addPost(name,fn){this[name+'Post']=fn}};
  const viewScene=new T.Scene(), camera=new T.PerspectiveCamera(65,16/9,.06,40);
  const view=createViewHands(viewScene), eye=()=>viewScene.getObjectByName('View musket');
  const look=decodeWeaponLook(255);
  setObjLook(root,look);
  for(const id of ids){
    const carried=musketGeo(id);
    syncCarry(p,{carryMusket:id},body);
    const back=p.carry.musket;
    const l=await waitFor(()=>{p.carryPost(.02);return back.userData.display && back.geometry;});
    assert.equal(l,musketDisplay(id));
    assert.ok(l.index.count/3<=1350);
    assert.equal(back.parent.name,'spine');
    assert.ok(back.position.z<0);
    assert.equal(back.children.filter(c=>c.userData.gunacc).length,4);
    const item=decorateMusket(new T.Mesh(carried),id,look);
    const rig={musket:item,musketId:id,st:{}}, battle={rig,zone:2};
    const holder={v4:{lod:'hi'}};
    carryArmed(root,false,true);p.carryPost(.02);
    assert.equal(back.visible,false,'no second visible copy when drawing');
    const h=await waitFor(()=>{
      view.update(camera,battle,{camYaw:0},'first',3,null,null,holder);
      return eye()?.geometry!==carried&&eye()?.geometry;
    });
    assert.equal(h,musketDisplay(id,true));
    assert.ok(h.index.count>l.index.count && h.index.count/3<=10300);
    assert.equal(item.geometry,carried,'held third-person animator still owns original');
    assert.equal(eye().children.length,item.children.length);
    assert.ok(eye().visible);
    view.update(camera,battle,{camYaw:0},'first',4,null,null,{v4:{lod:'lo'}});
    assert.equal(eye().geometry,l);
    view.update(camera,{rig,zone:0},{camYaw:0},'first',4.5,null,null,{v4:{lod:'lo'}});
    assert.equal(eye(),undefined);
    carryArmed(root,false,false);p.carryPost(.02);assert.equal(back.visible,true);
    const anchor=weaponEmpty('musket',id,'muzzle');
    if(anchor) assert.ok(musketMuzzle(id).equals(anchor),'combat socket stays original');
  }
  for(const id of ['relic_navy','relic_blunder','relic_dragoon','relic_bone']){
    const relicLook=decodeWeaponLook(12);
    const item=decorateMusket(new T.Mesh(musketGeo(id)),id,relicLook);
    assert.ok(item.userData.forge);
    view.update(camera,{zone:2,rig:{musket:item,musketId:id,st:{}}},{camYaw:0},'first',6,null,null,{v4:{lod:'hi'}});
    assert.ok(eye().getObjectByName('legendaryMusketOrn'));
    assert.equal(eye().geometry,item.geometry);
    assert.equal(musketDisplay(id,true),null);
  }
  const displayCalls=calls.filter(path=>path.includes('_display_'));
  assert.equal(displayCalls.length,12);
  assert.equal(new Set(displayCalls).size,12);
});

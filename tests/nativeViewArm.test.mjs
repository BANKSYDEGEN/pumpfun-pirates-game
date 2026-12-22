import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {nativeViewArms,nativeViewHook} from '../js/nativeViewArm.js';
import {createViewHands} from '../js/viewHands.js';
import {createMotion} from '../js/viewMotion.js';
import {musketGeo,loadWeaponModels,weaponEmpty} from '../js/onfoot/swords.js';
import {decorateMusket} from '../js/onfoot/weaponDecor.js';
const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder)
  .register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new T.Texture())}));
globalThis.self??=globalThis;
async function fetchMesh(path){
  const bytes=await readFile(new URL('../assets/pirates/'+path,import.meta.url));
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  let first;scene.traverse(o=>{if(!first&&o.isSkinnedMesh)first=o;});return first;
}
function rig(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(78,1.8,.085,1000),hands=createViewHands(scene),motion=createMotion(),w={camYaw:0,eyeRay:{}};
  const view=scene.getObjectByName('Local view hands'),[left,right]=view.children;
  return {scene,camera,motion,hands,w,left,right};
}
for(const body of ['male','female'])for(const lod of ['hi','lo'])test('actual '+body+' '+lod+' arms retain atlas UV, bone-bounded topology and running/helm/VR poses',async()=>{
  const source=await fetchMesh('pirate_'+body+'_v7_'+lod+'.glb');
  const sourceAttr=source.geometry.attributes.position,tex=source.material.map;
  const a=rig(),data={gear:{outfit:'shirtless'},v4:{female:body==='female',lod,v7:true,atlasMeshes:[source]}};
  for(const [i,r] of [a.left,a.right].entries()){
    const set=nativeViewArms(source,i?1:-1,body==='female');assert.equal(set.source,source);
    assert.equal(set,nativeViewArms(source,i?1:-1,body==='female'));
    for(const name of ['bare','open','stride','gun','rim']){
      const g=set[name];assert.ok(g.userData.sourceArm);
      assert.ok(g.index.count>300&&g.index.count<3100,name+' arm has bounded geometry');
      assert.ok(g.hasAttribute('aNativeUv'),'preserves source UV island');
      assert.ok(new Set(g.getAttribute('aNativeUv').array).size>70);
    }
    assert.notDeepEqual(set.stride.getAttribute('position').array,set.open.getAttribute('position').array);
    assert.equal(source.geometry.attributes.position,sourceAttr);
    a.motion.tick(.016,0,{speed:7},{},'foot');
    a.hands.update(a.camera,null,a.w,'foot',1,null,a.motion,data);
    assert.equal(r.children[0].geometry,set.stride);
    assert.equal(r.children[1].geometry,set.bare);
    assert.equal(r.children[0].material.userData.armUniforms.armAtlas.value,tex);
    a.motion.kind='wheel';a.motion.contacts=[true,true];a.motion.rimQ=[new T.Quaternion(),new T.Quaternion()];
    a.motion.rimSize=1;a.motion.rimLift=[0,0];a.motion.reach[i].set(i?.24:-.24,-.24,-.5);
    a.hands.update(a.camera,null,a.w,'helm',2,null,a.motion,data);
    assert.equal(r.children[0].geometry,set.rim);
    assert.ok(r.position.equals(a.motion.reach[i]));
    a.motion.helmFrame=new T.Quaternion();a.motion.helmEye=new T.Vector3();
    a.motion.rimLift[i]=.73;
    a.hands.update(a.camera,null,null,'helm',2.25,null,a.motion,data);
    const hand=r.children[0],sleeve=r.children[1],joint=r.userData.style.joint;
    assert.equal(hand.geometry,set.rim);
    assert.equal(hand.morphTargetInfluences[0],.73);
    assert.equal(set.rim.morphAttributes.position[0],set.open.attributes.position);
    assert.equal(sleeve.geometry,set.bare);
    assert.equal(sleeve.material,joint.material);
    assert.equal(joint.source.userData.armUniforms.armAtlas.value,tex);
    assert.ok(hand.position.distanceTo(sleeve.position)<.00001);
    assert.ok(Math.abs(joint.wrist.distanceTo(joint.elbow)-.278)<1e-6);
    assert.ok(set.rim.attributes.position.array.every(Number.isFinite));
    const shader={uniforms:{},vertexShader:'#include <beginnormal_vertex>\n#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    sleeve.material.onBeforeCompile(shader);
    assert.ok(shader.vertexShader.includes('elbowTurn')&&shader.vertexShader.includes('aNativeUv'));
    assert.equal(shader.uniforms.armAtlas.value,tex);
    const track={tracked:true,position:new T.Vector3(.2,-.24,-.5),quaternion:new T.Quaternion(),b:[false,false]};
    a.motion.contacts=[false,false];a.motion.kind='ground';
    a.hands.update(a.camera,null,a.w,'foot',3,{left:track,right:track},a.motion,data);
    assert.equal(r.children[2].geometry,set.open);
    assert.ok(r.children[2].visible);
    assert.equal(sleeve.material,joint.source);
    assert.equal(sleeve.position.length(),0);
    assert.equal(hand.position.length(),0);
  }
});
test('equipped hook is the actual source on each side, with the actual material; a pending finish is never substituted',async()=>{
  const a=rig(),v4={items:{}},look={v4,gear:{hook:'hook_gold',hookSide:'R'}};
  a.hands.update(a.camera,null,a.w,'foot',1,null,a.motion,look);assert.ok(!a.right.children[3].visible);
  for(const side of ['L','R']){
    const r=side==='L'?a.left:a.right,hand='hand'+side,id='hook_'+side.toLowerCase();
    const mesh=await fetchMesh('items/v8_mariner_hook_r1/'+id+'_male_lo.glb');
    v4.items[hand]={id,obj:mesh};look.gear={...look.gear,hookSide:side};
    a.hands.update(a.camera,null,a.w,'foot',1.2,null,a.motion,look);assert.ok(!r.children[3].visible);
    mesh.userData.gold=true;
    a.hands.update(a.camera,null,a.w,'foot',1.4,null,a.motion,look);
    const hook=r.children[3],fit=nativeViewHook(mesh,side==='L'?-1:1,false);
    assert.equal(hook.geometry,fit);assert.ok(hook.visible&&!r.children[0].visible);
    assert.equal(hook.material,mesh.material);assert.equal(hook.geometry.index.count,mesh.geometry.index.count);
    assert.deepEqual(hook.geometry.attributes.color.array,mesh.geometry.attributes.color.array);
  }
});
test('first-person musket keeps every equipped part, source finish and pose while ignoring only exterior outlines',()=>{
  const a=rig(),musketId='relic_navy',src=new T.Mesh(musketGeo(musketId),new T.MeshStandardMaterial({vertexColors:true}));
  decorateMusket(src,musketId,{musket:'legendary',accBits:15,acc:{stock:true,scope:true,horn:true,bayonet:true}});
  const battle={rig:{musket:src,musketId,st:{}},zone:2,tps:{st:{ads:1}}};
  a.hands.update(a.camera,battle,a.w,'foot',2);
  const v=a.scene.getObjectByName('View musket');
  function compare(orig,copy,root){
    assert.equal(copy.geometry,orig.geometry);
    if(orig.material&&['MeshToonMaterial','MeshStandardMaterial'].includes(orig.material.type)){
      assert.notEqual(copy.material,orig.material);assert.equal(copy.material.userData.viewSource,orig.material.uuid);
      assert.ok(copy.material.color.equals(orig.material.color));assert.equal(copy.material.map,orig.material.map);
    }else assert.equal(copy.material,orig.material);
    if(!root){assert.ok(copy.position.equals(orig.position));assert.ok(copy.quaternion.equals(orig.quaternion));assert.ok(copy.scale.equals(orig.scale));}
    const children=orig.children.filter(x=>(x.isMesh||x.isGroup)&&!x.userData.outline);
    assert.equal(copy.children.length,children.length);children.forEach((o,i)=>compare(o,copy.children[i],false));
  }
  compare(src,v,true);
  const pending=new T.Mesh(new T.BoxGeometry(),src.material);
  pending.geometry.userData.awaitingNativeView=true;battle.rig.musket=pending;
  a.hands.update(a.camera,battle,a.w,'foot',3);assert.ok(!a.scene.getObjectByName('View musket').visible);
  assert.equal(a.w.eyeRay.barrel,null);
  delete pending.geometry.userData.awaitingNativeView;
  a.hands.update(a.camera,battle,a.w,'foot',4);assert.ok(a.scene.getObjectByName('View musket').visible);
});

test('real hook replaces the entire hand while streaming, on the dock, under VR and at the wheel',async()=>{
  const avatar=await fetchMesh('pirate_female_v7_lo.glb');
  const a=rig(),gear={hook:'hook_gold',hookSide:'L',body:1,outfit:'shirtless'};
  const v4={female:true,lod:'lo',atlasMeshes:[avatar],items:{}};
  for(const side of ['L','R']){
    gear.hookSide=side;
    const node=side==='L'?a.left:a.right,other=side==='L'?a.right:a.left;
    const model=await fetchMesh('items/v8_mariner_hook_r1/hook_'+side.toLowerCase()+'_female_lo.glb');
    const slot='hand'+side;
    v4.items[slot]=null;
    function assertHook(mode,kind,vr,scuba=false,actual=true){
      a.motion.kind=kind;
      a.motion.contacts=kind==='wheel'?[true,true]:[false,false];
      a.hands.update(a.camera,null,a.w,mode,2,vr,a.motion,{gear,v4,scubaVisual:scuba});
      assert.equal(node.children[0].visible,false);assert.equal(node.children[2].visible,false);
      assert.equal(node.children[3].visible,actual);
      assert.ok(other.children[0].visible||other.children[2].visible);
    }
    assertHook('foot','ground',null,false,false);
    v4.items[slot]={id:'hook_'+side.toLowerCase(),obj:model};
    assertHook('foot','ground',null,false,false); // old/unfinished iron does not stand in for gold
    model.userData.gold=true;
    assertHook('foot','ground',null);
    assert.ok(node.children[1].geometry.userData.hookWrist);
    assert.ok(!nativeViewArms(avatar,side==='L'?-1:1,true).bare.userData.hookWrist);
    const mesh=node.children[3],sleeve=node.children[1],cup=mesh.geometry.userData.hookFit.cup;
    const p=sleeve.geometry.attributes.position;
    for(let i=0;i<p.count;i++)assert.ok(p.getZ(i)>=cup-.0091);
    assertHook('foot','swim',null,true);
    v4.footMesh=avatar;assertHook('foot','ground',null);delete v4.footMesh;
    const track=(x,grip)=>({tracked:true,b:[false,grip],position:new T.Vector3(x,-.22,-.52),quaternion:new T.Quaternion()});
    assertHook('foot','ground',{left:track(-.22,false),right:track(.22,true)});
    a.motion.helmFrame=new T.Quaternion();a.motion.helmEye=new T.Vector3();
    a.motion.rimQ=[new T.Quaternion(),new T.Quaternion()];a.motion.rimSize=1;a.motion.rimLift=[0,0];
    a.motion.reach[0].set(-.23,-.23,-.50);a.motion.reach[1].set(.23,-.24,-.50);
    assertHook('helm','wheel',null);
    assert.ok(node.children[1].position.equals(node.children[3].position));
    v4.items[slot]=null;
  }
});
test('real left and right hooks cradle authored musket anchors without moving the display barrel or authoritative aim',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(path){
    const b=await readFile(new URL(path));return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  });
  const a=rig();
  const hookFiles={};
  for(const side of ['L','R'])hookFiles[side]=await fetchMesh('items/v8_mariner_hook_r1/hook_'+side.toLowerCase()+'_male_hi.glb');
  for(const id of ['navy','relic_dragoon']){
    await loadWeaponModels(false,{musket:id});
    const musket=new T.Mesh(musketGeo(id),new T.MeshToonMaterial({vertexColors:true}));
    if(id.startsWith('relic_'))decorateMusket(musket,id,{musket:'legendary',accBits:15,acc:{stock:true,scope:true,horn:true,bayonet:true}});
    const battle={rig:{st:{},musket,musketId:id},zone:2,tps:{st:{ads:0}}};
    for(const ads of [0,1]){
      a.camera.zoom=ads?1.5:1;a.camera.updateProjectionMatrix();battle.tps.st.ads=ads;
      const update=data=>a.hands.update(a.camera,battle,a.w,'foot',5,null,a.motion,data);
      update();update();const held=a.scene.getObjectByName('View musket');
      // After the initial quick-draw settles.
      const put=data=>a.hands.update(a.camera,battle,a.w,'foot',5.3,null,a.motion,data);
      put();held.updateWorldMatrix(true,true);const live=held.matrixWorld.clone();
      for(const side of ['L','R']){
        const hook=hookFiles[side],other=side==='L'?a.right:a.left;
        const grip=weaponEmpty('musket',id,side==='L'?'grip_l':'grip_r');assert.ok(grip);
        put({gear:{hook:'hook_iron',hookSide:side},v4:{items:{['hand'+side]:{id:'hook_'+side.toLowerCase(),obj:hook}}}});
        const h=(side==='L'?a.left:a.right).children[3];assert.ok(h.visible);assert.ok(other.children[0].visible);
        assert.ok(!h.parent.children[0].visible&&!h.parent.children[2].visible);
        const contact=h.localToWorld(h.geometry.userData.hookFit.aperture.clone());
        assert.ok(contact.distanceTo(held.localToWorld(grip.clone()))<.045,side+' '+id+' held at its real anchor');
        const barrel=a.w.eyeRay.barrel.elements;
        assert.ok(barrel.every((v,i)=>Math.abs(v-live.elements[i])<1e-5));
      }
    }
  }
});

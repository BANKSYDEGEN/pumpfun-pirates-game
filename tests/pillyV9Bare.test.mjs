import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const T=await import('three');
const {clone}=await import('three/addons/utils/SkeletonUtils.js');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {pillyUltra,makePillyV9}=await import('../js/pillyV9.js');
const {pillyLooks,dressGeometry}=await import('../js/pillyDress.js');
const {gfxFlags}=await import('../js/phoneMode.js');
const raw=await readFile(new URL('../assets/pirates/items/v7/pet_pilly.glb',import.meta.url));
const {scene:source,animations}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
const meshes=root=>{const a=[];root.traverse(o=>{if(o.isSkinnedMesh)a.push(o)});return a};
test('bare V9 retains all six source bones, exact 8556 triangles and one draw; dormant clothing can be fitted separately',()=>{
  const root=clone(source),p=makePillyV9(root,source);
  assert.equal(root.userData.characterVersion,9);assert.equal(p.rig.bones.length,6);assert.equal(p.body.geometry.index.count/3,8556);
  assert.equal(meshes(root).length,1);assert.equal(Object.keys(pillyLooks).length,11);
  for(const kit of Object.keys(pillyLooks)){
    const g=dressGeometry(kit,true,p.rig);
    if(kit==='original')assert.equal(g,null);
    else {
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.ok(g.attributes.skinIndex.array.every(i=>i<p.rig.bones.length));
      assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    }
    assert.equal(meshes(root).length,1,'optional gear must not become active');
  }
  p.dispose();p.dispose();assert.equal(meshes(root).length,0);assert.equal(meshes(source).length,6);
});
test('V9 facial effects preserve original bone poses and all CPU skin vertices in native animation clips',()=>{
  const a=clone(source),b=clone(source),p=makePillyV9(a,source),old=meshes(b);
  const mixer=new T.AnimationMixer(a),reference=new T.AnimationMixer(b);
  const v=new T.Vector3(),q=new T.Vector3();let max=0;
  for(const clip of animations){
    mixer.stopAllAction();reference.stopAllAction();mixer.clipAction(clip).play();reference.clipAction(clip).play();
    for(let step=0;step<12;step++){
      mixer.update(.073);reference.update(.073);
      p.post(.073,'run',step%2?'focus':'shout');
      a.updateMatrixWorld(true);b.updateMatrixWorld(true);
      for(const bone of p.rig.bones){
        const r=b.getObjectByName(bone.name);
        assert.ok(bone.position.equals(r.position)&&bone.quaternion.equals(r.quaternion)&&bone.scale.equals(r.scale));
      }
      let at=0;
      for(const m of old)for(let i=0;i<m.geometry.attributes.position.count;i++){
        m.getVertexPosition(i,v);v.applyMatrix4(m.matrixWorld);
        p.body.getVertexPosition(at++,q);q.applyMatrix4(p.body.matrixWorld);
        max=Math.max(max,v.distanceTo(q));
      }
    }
  }
  assert.ok(max<1e-5,'rest/skinning mismatch '+max);assert.ok(p.c.mouth.value.x>0);
  p.dispose();
});
test('High and Ultra near NPCs only; no low, phone, compact or default unsupported renderer',()=>{
 const old={...gfxFlags};try{
  for(const f of [{ultra:true,nativeTex:false},{ultra:false,nativeTex:true}]){
   Object.assign(gfxFlags,f,{compact:false,phoneMode:false});
   assert.equal(pillyUltra(false),true);assert.equal(pillyUltra(true),false);
   gfxFlags.compact=true;assert.equal(pillyUltra(false),false);gfxFlags.compact=false;
   gfxFlags.phoneMode=true;assert.equal(pillyUltra(false),false);
  }
 }finally{Object.assign(gfxFlags,old)}
});
test('player skin and companion source unchanged by NPC upgrade; optional dress not in precache',async()=>{
 const read=async s=>readFile(new URL('../'+s,import.meta.url),'utf8');
 const runtime=await read('js/pillyV9.js'),deck=await read('js/crewAiPilly.js'),sw=await read('sw.js');
 assert.doesNotMatch(runtime,/import.*pillyDress|wardrobe\(/);
 assert.doesNotMatch(deck,/wear\(|dressGeometry|paradeCutlass/);
 assert.match(sw,/pillyV9\.js/);assert.doesNotMatch(sw,/pillyDress\.js/);
 assert.doesNotMatch(await read('js/onfoot/capsulePirate.js'),/pillyV9/);
 assert.doesNotMatch(await read('js/onfoot/pilly.js'),/pillyV9/);
});

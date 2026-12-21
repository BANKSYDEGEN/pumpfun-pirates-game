import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeCapsulePirate } from '../js/onfoot/capsulePirate.js';

const asset = path => readFile(new URL('../assets/pirates/'+path, import.meta.url));
const data = await asset('items/v7/pet_pilly.glb');
const source = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
  data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')).scene;

// The original vertex block precedes the added sleeves and cuffs. Isolate
// the gloves themselves rather than measuring the full forearm silhouette.
let nativeCount=0;
source.traverse(o=>{ if(o.isSkinnedMesh) nativeCount+=o.geometry.attributes.position.count; });

// Build the game's actual joint hierarchy without starting Draco workers
// or decoding the human texture atlases in Node.
async function figure(female,lod) {
  const bytes = await asset('pirate_'+(female?'female':'male')+'_v7_'+lod+'.glb');
  const gl = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const nodes = gl.nodes.map(n=>{
    const b=new THREE.Bone();
    b.name=n.name.replaceAll('.','');
    if(n.translation)b.position.fromArray(n.translation);
    if(n.rotation)b.quaternion.fromArray(n.rotation);
    if(n.scale)b.scale.fromArray(n.scale);
    return b;
  });
  gl.nodes.forEach((n,i)=>n.children?.forEach(k=>nodes[i].add(nodes[k])));
  const root=new THREE.Group();
  root.add(...nodes.filter(b=>!b.parent));
  root.updateMatrixWorld(true);
  const sk=new THREE.Skeleton(gl.skins[0].joints.map(j=>nodes[j]));
  const body=new THREE.SkinnedMesh();
  body.bind(sk,new THREE.Matrix4());
  root.add(body);root.scale.setScalar(1.25);root.position.y=female?0:-.002625;
  return {root,female,lod,atlasMeshes:[body],_v7Tint:{v7Face:{value:new THREE.Vector2()}}};
}

for(const female of [false,true]) for(const lod of ['hi','lo']) {
  test('Pilly uses the pirate armature and both weapon sockets, '+(female?'female ':'male ')+lod,async()=>{
    const p=await figure(female,lod), rig=p.atlasMeshes[0].skeleton;
    const mesh=await makeCapsulePirate(p,source), g=mesh.geometry;
    assert.equal(rig,mesh.skeleton);
    assert.equal(g.groups.length,0);
    assert.equal(Array.isArray(mesh.material),false);
    assert.ok(g.index.count/3<13000);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    const {position:P,skinWeight:W,skinIndex:I}=g.attributes;
    for(let i=0;i<W.count;i++) {
      assert.ok(Math.abs(W.getX(i)+W.getY(i)-1)<1e-6);
      assert.ok(I.getX(i)<rig.bones.length && I.getY(i)<rig.bones.length);
    }
    p.root.add(mesh);p.root.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(mesh,true);
    assert.ok(Math.abs(bounds.min.y)<.001);
    assert.ok(Math.abs(bounds.max.y-1.75)<.002);
    for(const [side,sign] of [['R',-1],['L',1]]) {
      const hand=rig.getBoneByName('forearm'+side);
      const id=rig.bones.indexOf(hand);
      hand.rotation.set(1.2,sign*1.1,-.9);
      hand.parent.rotation.set(.5,-1.2,sign*.7);
      p.root.updateMatrixWorld(true);rig.update();
      const socket=hand.localToWorld(new THREE.Vector3(sign*.15/p.root.scale.x,0,0));
      const glove=new THREE.Box3(), v=new THREE.Vector3();
      for(let i=0;i<nativeCount;i++) if(I.getX(i)===id) {
        mesh.applyBoneTransform(i,v.fromBufferAttribute(P,i)).applyMatrix4(mesh.matrixWorld);
        glove.expandByPoint(v);
      }
      assert.ok(glove.containsPoint(socket));
      assert.ok(glove.getCenter(v).distanceTo(socket)<.007);
    }
    if(lod==='hi') {
      p._v7Tint.v7Face.value.set(.9,.6);mesh.onBeforeRender();
      assert.deepEqual(mesh.morphTargetInfluences,[.9,.6]);
      for(const a of g.morphAttributes.position) {
        assert.equal(a.count,P.count);
        assert.ok(a.array.some(x=>Math.abs(x)>.01));
      }
    } else assert.equal(g.morphAttributes.position,undefined);
    // Equipping while the arms are rotated or while IK is correcting
    // a step must not change the skin vertices that are bound to them.
    p.root.position.y+=.08;
    const other=await makeCapsulePirate(p,source);
    assert.deepEqual(P.array,other.geometry.attributes.position.array);
    for(const o of [mesh,other]) {o.geometry.dispose();o.material.dispose();}
  });
}

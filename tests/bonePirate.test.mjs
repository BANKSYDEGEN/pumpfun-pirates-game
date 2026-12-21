import './helpers/threeRegister.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeV7SwordApply, v7SwordPose } from '../js/onfoot/v7Sword.js';
const T = await import('three');
const { makeBonePirate } = await import('../js/onfoot/bonePirate.js');

// Read the native joint hierarchy straight from the game GLB. No browser,
// texture decoder, network, or duplicate rig fixture required.
function nativeBody(sex, lod) {
  const data = readFileSync(new URL('../assets/pirates/pirate_'+sex+'_v7_'+lod+'.glb', import.meta.url));
  const gl = JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  const nodes = gl.nodes.map(node => {
    const b = new T.Bone();
    b.name = node.name.replaceAll('.','');
    if (node.translation) b.position.fromArray(node.translation);
    if (node.rotation) b.quaternion.fromArray(node.rotation);
    if (node.scale) b.scale.fromArray(node.scale);
    return b;
  });
  for (const [i,node] of gl.nodes.entries()) for (const child of node.children || []) nodes[i].add(nodes[child]);
  const root = nodes[gl.scenes[0].nodes[0]];
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(gl.skins[0].joints.map(i => nodes[i]));
  const body = new T.SkinnedMesh();
  body.bind(skeleton,new T.Matrix4());
  root.add(body);
  root.scale.setScalar(1.25);
  return { root, lod, atlasMeshes:[body] };
}

for (const sex of ['male','female']) for (const lod of ['hi','lo']) {
  test('prestige skeleton binds to '+sex+' '+lod+' and holds both grips during a strike',()=>{
    const p = nativeBody(sex,lod), base = p.atlasMeshes[0], skeleton=base.skeleton;
    const m = makeBonePirate(p);
    assert.equal(m.parent,null);
    assert.equal(m.skeleton,skeleton);
    assert.equal(m.geometry.groups.length,0);
    assert.ok(!Array.isArray(m.material));
    assert.ok(m.geometry.index.count/3 <= (lod==='lo'?6000:13000));
    const { position,normal,skinIndex,skinWeight }=m.geometry.attributes;
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
    const ids = new Set();
    for(let i=0;i<position.count;i++){
      ids.add(skinIndex.getX(i));
      assert.equal(skinWeight.getX(i),1);
    }
    assert.equal(ids.size,11); // no hair or cloth tail joints on this skin
    assert.ok([...ids].every(id=>skeleton.bones[id]));
    p.root.add(m);
    const b=Object.fromEntries(skeleton.bones.map(o=>[o.name,o]));
    const B={root:b.root,spine:b.spine,head:b.head,tL:b.thighL,tR:b.thighR,
      uL:b.upperarmL,uR:b.upperarmR,fL:b.forearmL,fR:b.forearmR};
    const apply=makeV7SwordApply(T);
    for(const hand of ['L','R']){
      const arm=B['f'+hand], idx=skeleton.bones.indexOf(arm);
      apply(B,v7SwordPose(.2/.42,{female:sex==='female',hand}),1,p.root.quaternion,hand);
      p.root.updateMatrixWorld(true);
      const at=arm.localToWorld(new T.Vector3((hand==='L'?1:-1)*.15/p.root.scale.x,0,0));
      const samples=new T.Box3(), point=new T.Vector3();
      for(let i=0;i<position.count;i++) if(skinIndex.getX(i)===idx){
        m.applyBoneTransform(i,point.fromBufferAttribute(position,i)).applyMatrix4(m.matrixWorld);
        if(point.distanceTo(at)<.055) samples.expandByPoint(point);
      }
      assert.ok(samples.containsPoint(at),'weapon socket within knuckles');
    }
    const mid=makeBonePirate(p);
    assert.deepEqual(mid.geometry.attributes.position.array,position.array,'no captured pose at equip time');
    for (const mesh of [mid,m,base]) {mesh.geometry.dispose();mesh.material.dispose();}
  });
}

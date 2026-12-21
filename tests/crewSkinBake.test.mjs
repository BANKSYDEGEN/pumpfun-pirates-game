import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skinCrewMesh } from '../js/crewV4.js';

function fixture() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 1,0,0, 1,1,0, 0,1,0, 2,1,0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0,0,1]).flat(), 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array(5).fill([0,1,0,0]).flat(), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1,0,0,0, 0,1,0,0, .75,.25,0,0, .25,.75,0,0, 1,0,0,0], 4));
  g.setIndex([0,1,2, 2,3,0, 4,1,2]);
  const mesh = new THREE.SkinnedMesh(g), left = new THREE.Bone(), right = new THREE.Bone();
  left.name = 'thigh.L'; right.name = 'forearmR'; mesh.add(left, right);
  mesh.bind(new THREE.Skeleton([left, right]));
  return mesh;
}

test('crew skinning transforms only referenced vertices and expands them in the fitted triangle order', () => {
  const mesh = fixture(), g = mesh.geometry;
  // The final triangle is hidden under the outfit.
  const idx = g.index.array.subarray(0, 6), visited = [];
  const transform = mesh.applyBoneTransform;
  mesh.applyBoneTransform = function(i, v) { visited.push(i); return transform.call(this, i, v); };
  const result = { pos: [4,5,6], nrm: [1,0,0], part: [0] };
  const poses = [];
  for (const angle of [0, .6]) {
    mesh.skeleton.bones[1].rotation.y = angle;
    mesh.updateMatrixWorld(true); mesh.skeleton.update();
    visited.length = 0;
    skinCrewMesh(mesh, idx, result, 1, 1.5, .25);
    assert.deepEqual(visited, [0,1,2,3]);
    assert.deepEqual(result.part, [0,1,4,1,1,4,1]);
    assert.deepEqual(result.pos.slice(0, 3), [4,5,6]);
    assert.deepEqual(result.nrm.slice(0, 3), [1,0,0]);

    const flat = mesh.clone();
    flat.geometry = g.toNonIndexed();
    const expanded = { pos: [], nrm: [], part: [] };
    skinCrewMesh(flat, null, expanded, 0, 1.5, .25);
    for (const field of ['pos', 'nrm', 'part']) {
      const size = field === 'part' ? 1 : 3;
      assert.deepEqual(result[field].slice(size), expanded[field].slice(0, idx.length * size));
    }
    poses.push(result.pos.slice());
  }
  assert.notDeepEqual(poses[0], poses[1]);
});

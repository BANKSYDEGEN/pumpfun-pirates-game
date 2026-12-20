import assert from 'node:assert/strict';
import test from 'node:test';
import { lookoutRoute, focusLookoutSpyglass, applyLookoutProjection } from '../js/lookoutRoute.js';

test('spyglass clips past the entire fitting at every ship scale without moving the eyepiece',()=>{
  for(const tower of [false,true])for(const scale of [.65,1,1.17,1.65,2.2]){
    const route=lookoutRoute({mast:3,floor:2,top:19,scope:true,tower});
    const {scope}=route;
    const camera={fov:55,near:.11,pos:[scope.x,scope.y,scope.z],updates:0,updateProjectionMatrix(){this.updates++;}};
    const q=focusLookoutSpyglass(camera,scale);
    const size=tower?1.04:.86;
    const fitEnvelope=Math.hypot(1.559,.16)*size*scale;
    assert.ok(camera.near>fitEnvelope);
    assert.deepEqual(camera.pos,[scope.x,scope.y,scope.z]);
    assert.equal(camera.fov,20);
    assert.equal(camera.updates,1);
    applyLookoutProjection(camera,20,q.near);
    assert.equal(camera.updates,1);
    applyLookoutProjection(camera,q.base.fov,q.base.near);
    assert.deepEqual([camera.fov,camera.near,camera.updates],[55,.11,2]);
  }
});

test('an already raised near plane is never reduced while scoped',()=>{
  const camera={fov:47,near:4,updateProjectionMatrix(){}};
  const q=focusLookoutSpyglass(camera,1);
  assert.equal(camera.near,4);
  applyLookoutProjection(camera,q.base.fov,q.base.near);
  assert.equal(camera.fov,47);
  assert.equal(camera.near,4);
});

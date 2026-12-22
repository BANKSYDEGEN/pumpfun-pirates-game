import assert from 'node:assert/strict';
import test from 'node:test';
import { lookoutRoute, focusLookoutSpyglass, applyLookoutProjection, lookoutScopeFov, stepLookoutZoom, lookoutZoomState, scrollLookoutZoom, lookoutZoomKey } from '../js/lookoutRoute.js';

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

test('scope zoom starts at original view, steps in and out, and restores the original projection',()=>{
  const camera={fov:71,near:.087,updates:0,updateProjectionMatrix(){this.updates++;}};
  const q=focusLookoutSpyglass(camera,1.26);
  assert.equal(lookoutScopeFov(q),20);
  const a=lookoutZoomState(q);
  assert.equal(a.magnification,'4.0');
  for(let i=0;i<20;i++)stepLookoutZoom(q,1);
  assert.equal(lookoutScopeFov(q),9);
  assert.equal(lookoutZoomState(q).more,false);
  applyLookoutProjection(camera,lookoutScopeFov(q),q.near);
  assert.equal(camera.fov,9);
  assert.ok(camera.near>3);
  for(let i=0;i<20;i++)stepLookoutZoom(q,-1);
  assert.equal(lookoutScopeFov(q),32);
  assert.equal(lookoutZoomState(q).less,false);
  assert.equal(stepLookoutZoom(q,NaN),false);
  assert.equal(stepLookoutZoom(q,0),false);
  applyLookoutProjection(camera,q.base.fov,q.base.near);
  assert.deepEqual([camera.fov,camera.near],[71,.087]);
  assert.equal(lookoutScopeFov(focusLookoutSpyglass(camera,1)),20);
});

test('ordinary wheel notch and trackpad steps do not accumulate momentum across directions',()=>{
  const q={level:2,wheelDelta:0,base:{fov:67}};
  assert.equal(scrollLookoutZoom(q,{deltaY:-120}),true);
  assert.equal(lookoutScopeFov(q),16);
  for(let i=0;i<7;i++)assert.equal(scrollLookoutZoom(q,{deltaY:3}),false);
  assert.equal(scrollLookoutZoom(q,{deltaY:-3}),false);
  assert.equal(scrollLookoutZoom(q,{deltaY:3}),false);
  assert.equal(scrollLookoutZoom(q,{deltaY:2,deltaMode:1}),true);
  assert.equal(lookoutScopeFov(q),20);
  assert.equal(scrollLookoutZoom(q,{deltaY:-1,deltaMode:2}),true);
  assert.equal(lookoutScopeFov(q),16);
  assert.equal(lookoutZoomKey('Equal'),1);
  assert.equal(lookoutZoomKey('NumpadAdd'),1);
  assert.equal(lookoutZoomKey('Minus'),-1);
  assert.equal(lookoutZoomKey('NumpadSubtract'),-1);
  for(const name of ['KeyW','ArrowUp','KeyS','ArrowDown','Escape','KeyQ'])assert.equal(lookoutZoomKey(name),0);
});

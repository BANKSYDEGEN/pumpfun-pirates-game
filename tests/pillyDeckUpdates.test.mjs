import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { attachAiPillyCrew, AI_PILLY_URL } from '../js/crewAiPilly.js';

test('AI deck rigs update once after sampling, sleep at distance and wake with current bone and bind matrices', async () => {
  const bytes = await readFile(new URL('../' + AI_PILLY_URL, import.meta.url));
  const saved = { document: globalThis.document, fetch: globalThis.fetch, ProgressEvent: globalThis.ProgressEvent };
  globalThis.document = { baseURI: 'https://offline.invalid/' };
  globalThis.fetch = async req => {
    assert.equal(req.url ?? String(req), document.baseURI + AI_PILLY_URL);
    return new Response(bytes, { headers: { 'content-length': String(bytes.length) } });
  };
  globalThis.ProgressEvent ??= class extends Event { constructor(type, props) { super(type); Object.assign(this, props); } };
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 500), ship = new T.Group(), lod = new T.LOD();
  scene.add(ship); ship.add(lod);
  const mesh = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial());
  mesh.geometry.setAttribute('aPart', new T.Float32BufferAttribute([5,5,5,5], 1));
  const u = mesh.material.uniforms = {
    uNativeCrew: {value:0}, uFireP: {value:2}, uFireS: {value:0}, uGap: {value:.13},
    uDk: {value:new T.Vector4()}, uDk2: {value:new T.Vector4()}, uS: {value:1.35}, uCapOff: {value:0}, uT: {value:0}
  };
  lod.addLevel(mesh, 0); lod.addLevel(new T.Group(), 95);
  const seats = Array.from({length:12}, (_, i) => ({ o:[1,0,i-6], info:[i === 11 ? 1 : 0, 1, i/12, i] }));
  let state;
  try {
    state = attachAiPillyCrew(lod, mesh, seats, false);
    await state.setGear(); mesh.onBeforeRender(null, scene, cam);
    function render(t, z) {
      ship.position.set(1, t / 2, z); ship.rotation.y = t * .3; u.uT.value = t;
      cam.updateMatrixWorld(true); scene.updateMatrixWorld(true);
      scene.onBeforeRender({}, scene, cam);
    }
    render(0, -20);
    assert.equal(state.actors.length, seats.length);
    let visits = 0;
    const nodes = [];
    for (const a of state.actors) a.root.traverse(o => {
      nodes.push(o);
      const update = o.updateMatrixWorld;
      o.updateMatrixWorld = function(force) { visits++; return update.call(this, force); };
    });
    const matrices = () => nodes.map(o => [o.matrixWorld.toArray(), o.bindMatrixInverse?.toArray()]);
    for (const [t,z,near] of [[1,-19,true], [2,-70,false], [2.3,-21,true], [4,-120,false], [5,-15,true]]) {
      visits = 0; render(t,z);
      assert.equal(state.group.visible, near);
      assert.equal(visits, near ? nodes.length : 0);
      if (!near) continue;
      const actual = matrices();
      T.Group.prototype.updateMatrixWorld.call(state.group, true);
      assert.deepEqual(matrices(), actual);
    }
    console.log('AI deck nodes per full rig traversal:', nodes.length);
  } finally {
    state?.group.userData.dispose();
    Object.assign(globalThis, saved);
  }
});

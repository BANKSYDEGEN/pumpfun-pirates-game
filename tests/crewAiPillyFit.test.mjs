import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { AI_PILLY_URL, AI_PILLY_H_TARGET, bakeAiPillyRestPose, makePillyRaider } from '../js/crewAiPilly.js';

test('real packed ship Pilly static tiers reproduce the skinned body height and deck origin at one instance draw', async () => {
  const bytes = await readFile(new URL('../'+AI_PILLY_URL, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gl = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset+bytes.byteLength),'');
  const root = gl.scene;
  root.updateMatrixWorld(true);
  const skinBox = new THREE.Box3().setFromObject(root, true);
  const boundHeight=skinBox.max.y-skinBox.min.y;
  const k=AI_PILLY_H_TARGET/boundHeight;
  const oldBake=bakeAiPillyRestPose(root,16,false);
  oldBake.geo.computeBoundingBox();
  const old=oldBake.geo.boundingBox;
  assert.ok((old.max.y-old.min.y)*k>2.7 && (old.min.y-skinBox.min.y)*k<-1.1);
  for(const cells of [0,16]){
    const mesh=bakeAiPillyRestPose(root,cells);
    mesh.geo.computeBoundingBox();const fitted=mesh.geo.boundingBox;
    assert.ok(Math.abs((fitted.max.y-fitted.min.y)*k-1.75)<.03);
    assert.ok(Math.abs((fitted.min.y-skinBox.min.y)*k)<.03);
    assert.ok(mesh.tris<(cells?3500:30000));
    if(cells) assert.ok(mesh.tris<=oldBake.tris);
    mesh.geo.dispose();
  }
  // Existing land-raider art remains the old bake (it has its own refit and socket).
  const prevDoc=globalThis.document, prevFetch=globalThis.fetch, prevProgress=globalThis.ProgressEvent;
  try {
    globalThis.document={baseURI:'https://offline.invalid/'};
    globalThis.fetch=async req=>{
      assert.equal(req.url??String(req),'https://offline.invalid/'+AI_PILLY_URL);
      return new Response(bytes,{status:200,headers:{'content-length':String(bytes.length)}});
    };
    globalThis.ProgressEvent ??= class extends Event { constructor(type,props){super(type);Object.assign(this,props);} };
    const land=await makePillyRaider({low:true});
    const area=land.root.getObjectByName('pilly-raider-lite');
    assert.deepEqual(area.geometry.attributes.position.array,oldBake.geo.attributes.position.array);
    assert.deepEqual(area.geometry.index.array,oldBake.geo.index.array);
    assert.equal(land.tris,oldBake.tris);
    land.dispose();
  } finally {
    globalThis.document=prevDoc;
    globalThis.fetch=prevFetch;
    globalThis.ProgressEvent=prevProgress;
    oldBake.geo.dispose();
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from '../vendor/three-0.165.0/build/three.module.min.js';

register('./helpers/threeLoader.mjs', import.meta.url);
const { default: fort, FORT, fortRidgeRock } = await import('../js/island/areas/fort.js');
const { AREA_MODS, createAreas } = await import('../js/island/areas/index.js');
const { gfxFlags } = await import('../js/phoneMode.js');
const { distantFallsVeil } = await import('../js/island/areas/lagoonArt.js');
const { waterfallGeometry } = await import('../js/island/riverWater.js');

test('fort far LOD keeps the original one-draw budget and an open west gate and court', () => {
  const H = () => 20;
  fort.register({ H, addBox() {}, addCirc() {}, addDeck() {}, poi() {}, INTERACT: [] });
  const { far } = fort.build({ MATS: { toon: new THREE.MeshBasicMaterial() }, OUT: {}, low: true, H });
  const meshes = [];
  far.traverse(o => { if (o.isMesh) meshes.push(o); });
  assert.equal(meshes.length, 1);
  assert.ok(meshes[0].geometry.attributes.position.count / 3 <= 340);
  const { x, z, half, y } = FORT;
  const riverToGate = new THREE.Raycaster(new THREE.Vector3(x - half - 6, y + 1.7, z), new THREE.Vector3(1, 0, 0), 0, 10);
  assert.equal(riverToGate.intersectObjects(meshes).length, 0);
  const besideGate = new THREE.Raycaster(new THREE.Vector3(x - half - 6, y + 1.7, z + 3.5), new THREE.Vector3(1, 0, 0), 0, 10);
  assert.ok(besideGate.intersectObjects(meshes).length > 0);
  const court = new THREE.Raycaster(new THREE.Vector3(x - 7, y + 24, z), new THREE.Vector3(0, -1, 0), 0, 24);
  assert.equal(court.intersectObjects(meshes).length, 0);
});

test('distant waterfall preserves the sampled curtain and animation at 256 triangles in both tiers', () => {
  const LAKE = { x: -205, z: -130, r: 58, y: 20 };
  const time = { value: 2.5 };
  for (const low of [true, false]) {
    const g = waterfallGeometry({ H: (x, z) => 50 + Math.sin(x * 0.1 + z * 0.2), LAKE, low });
    const near = g.attributes.position, uv = g.attributes.uv;
    const veil = distantFallsVeil(g, time), pos = veil.geometry.attributes.position;
    assert.equal(veil.geometry.index.count / 3, 256);
    assert.equal(veil.material.uniforms.uTime, time);
    assert.equal(veil.material.fog, true);
    assert.equal(veil.material.depthWrite, false);
    for (const i of [0, 4, 8, 72, 148, 152]) {
      const width = low ? 17 : 33, height = low ? 33 : 65;
      const k = (i % 9) * (width - 1) / 8 + Math.floor(i / 9) * (height - 1) / 16 * width;
      assert.deepEqual([pos.getX(i), pos.getY(i), pos.getZ(i)], [near.getX(k), near.getY(k), near.getZ(k)]);
      assert.deepEqual([veil.geometry.attributes.uv.getX(i), veil.geometry.attributes.uv.getY(i)], [uv.getX(k), uv.getY(k)]);
    }
    let disposed = 0;
    veil.material.addEventListener('dispose', () => disposed++);
    veil.geometry.dispose();
    assert.equal(disposed, 1);
  }
});

test('Low preloads only an existing-budget fort silhouette for the Harbor, then reuses it', () => {
  const previous=AREA_MODS.splice(0,AREA_MODS.length,fort), oldBias=gfxFlags.lodBias;
  gfxFlags.lodBias=1.2;
  try {
    const root=new THREE.Group(), H=()=>20;
    fort.register({ H, addBox() {}, addCirc() {}, addDeck() {}, poi() {}, INTERACT: [] });
    const stream=createAreas({ root, MATS:{ toon:new THREE.MeshBasicMaterial() }, OUT:{}, low:true, H, uTime:{value:3} });
    const x0=fort.rect[0];
    stream.update({x:x0-278,z:FORT.z},0);
    const proxy=root.getObjectByName('area_fort_far');
    assert.ok(proxy?.visible);
    const mid=proxy.getObjectByName('fort_middle'),sky=proxy.getObjectByName('fort_horizon');
    assert.ok(mid?.visible&&!sky.visible);
    stream.update({x:x0-352,z:FORT.z},0);assert.ok(mid.visible);
    stream.update({x:x0-380,z:FORT.z},0);assert.ok(!mid.visible&&sky.visible);
    stream.update({x:x0-700,z:FORT.z},0);assert.ok(sky.visible&&proxy.visible);
    stream.update({x:x0-345,z:FORT.z},0);assert.ok(!mid.visible);
    stream.update({x:x0-310,z:FORT.z},0);assert.ok(mid.visible&&!sky.visible);
    assert.equal(proxy.getObjectByName('fort_middle'),mid);
    assert.deepEqual(stream.loaded,[]);
    assert.equal(root.getObjectByName('area_fort'),undefined);
    stream.update({x:x0-785,z:FORT.z},0);
    assert.equal(proxy.visible,false);
    for(let i=0;i<30&&!stream.loaded.length;i++){
      stream.update({x:x0-170,z:FORT.z},i/60);
      assert.equal(root.getObjectByName('area_fort_far'),proxy);
      assert.equal(proxy.visible,true);
      if(!stream.loaded.length)assert.equal(root.getObjectByName('area_fort'),undefined);
    }
    assert.deepEqual(stream.loaded,['hilltop_fort']);
    assert.equal(root.getObjectByName('area_fort_far'),proxy);
    assert.equal(root.children.filter(o=>o.name==='area_fort_far').length,1);
    stream.update({x:x0-92,z:FORT.z},0);
    assert.ok(root.getObjectByName('area_fort')?.visible);
    assert.equal(proxy.visible,false);assert.ok(stream.fortDetailed);
    stream.update({x:x0-810,z:FORT.z},0);
    assert.equal(root.getObjectByName('area_fort_far'),undefined);
  } finally {AREA_MODS.splice(0,AREA_MODS.length,...previous);gfxFlags.lodBias=oldBias;}
});

test('desktop approach keeps a single visible fort tier through both return bands', () => {
  const previous=AREA_MODS.splice(0,AREA_MODS.length,fort), oldBias=gfxFlags.lodBias;
  gfxFlags.lodBias=1;
  try {
    const root=new THREE.Group(), H=()=>20;
    fort.register({ H, addBox(){}, addCirc(){}, addDeck(){}, poi(){}, INTERACT:[] });
    const stream=createAreas({root,MATS:{toon:new THREE.MeshBasicMaterial()},OUT:{},low:false,H,uTime:{value:0}});
    function check(d,name) {
      stream.update({x:fort.rect[0]-d,z:FORT.z},0);
      const tiers=[];
      root.traverseVisible(o=>{
        if(['area_fort','fort_middle','fort_horizon'].includes(o.name))tiers.push(o.name);
      });
      assert.deepEqual(tiers,[name],String(d));
      assert.equal(stream.fortDetailed,name==='area_fort');
    }
    check(740,'fort_horizon');
    assert.equal(root.getObjectByName('fort_middle'),undefined);
    check(470,'fort_middle');
    const mid=root.getObjectByName('fort_middle');
    let calls=0,tris=0;
    mid.traverse(o=>{if(o.isMesh){calls++;tris+=(o.geometry.index||o.geometry.attributes.position).count/3;}});
    assert.ok(calls<=2 && tris<=3600);
    check(505,'fort_middle');check(515,'fort_horizon');check(492,'fort_horizon');
    check(430,'fort_middle');check(2,'area_fort');check(193,'area_fort');check(199,'fort_middle');
    assert.equal(root.getObjectByName('fort_middle'),mid);
    check(610,'fort_horizon');
  } finally {AREA_MODS.splice(0,AREA_MODS.length,...previous);gfxFlags.lodBias=oldBias;}
});

test('rock footing is a slope-only localized visual layer, not courtyard, street or coast paint', () => {
  assert.equal(fortRidgeRock(FORT.x,FORT.z,FORT.y,1),0);
  assert.equal(fortRidgeRock(FORT.x-20,FORT.z,28,0),0);
  assert.ok(fortRidgeRock(FORT.x-20,FORT.z,28,.7)>.7);
  assert.equal(fortRidgeRock(FORT.x-32,FORT.z,27,.9),0);
  assert.equal(fortRidgeRock(FORT.x-20,FORT.z+31,0,1),0);
});

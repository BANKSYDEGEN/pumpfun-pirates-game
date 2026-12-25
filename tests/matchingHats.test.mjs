import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { equip, unequip, skullTexture } from '../js/pirateItems.js';

// Read the shipped Meshopt GLBs. Only browser IO and bitmap decoding are stubbed.
const glbLoad = GLTFLoader.prototype.loadAsync, imageLoad = T.TextureLoader.prototype.load;
const oldSelf = globalThis.self, oldDoc = globalThis.document;
globalThis.self = globalThis;
globalThis.document = { baseURI: 'https://test.invalid/' };
GLTFLoader.prototype.loadAsync = async function(url) {
  const path = new URL(url).pathname;
  assert.match(path, /^\/assets\/pirates\/items\/(?:v7m_refit\/hat_(tricorn|bicorne|bandana)_male_hi|v9_shared_hats\/hat_(tricorn|bicorne|bandana)_shared_lo)\.glb$/);
  const data = await readFile(new URL('..' + path, import.meta.url));
  this.register(() => ({ name:'EXT_texture_webp', loadTexture() {
    const map = new T.Texture();
    map.name = path;
    return Promise.resolve(map);
  }}));
  return this.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset+data.byteLength), '');
};
T.TextureLoader.prototype.load = function(url, ready) {
  const map = new T.Texture();
  map.name = url;
  queueMicrotask(() => ready?.(map));
  return map;
};
after(() => {
  GLTFLoader.prototype.loadAsync = glbLoad;
  T.TextureLoader.prototype.load = imageLoad;
  globalThis.self = oldSelf;
  globalThis.document = oldDoc;
});

function wearer(female,lod,forCrew=false) {
  const g = new T.BufferGeometry();
  g.setIndex([0,1,2]);
  g.setAttribute('position', new T.Float32BufferAttribute([.26,1.3,.14, .11,1,.1, .02,.79,-.23],3));
  g.setAttribute('_tint', new T.Float32BufferAttribute([1,0,1],1));
  g.computeVertexNormals();
  const names = female ? ['hips','spine','neck','head'] : ['hips','head','neck','spine'];
  const bones = names.map(n => { const b = new T.Bone(); b.name=n; return b; });
  const head = names.indexOf('head');
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(Array(3).fill([head,0,0,0]).flat(),4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(Array(3).fill([1,0,0,0]).flat(),4));
  const body = new T.SkinnedMesh(g);
  const root = new T.Group();
  root.add(body,...bones);
  body.bind(new T.Skeleton(bones));
  body.userData.sourceLocked = !female;
  return {root,head,atlasMeshes:[body],v5:true,v7:true,v8:true,v9:true,female,lod,forCrew,items:{},ready:Promise.resolve()};
}

function rigid(p,m) {
  const { skinIndex:J, skinWeight:W, position:P } = m.geometry.attributes;
  for(let i=0;i<P.count;i++) {
    assert.equal(J.getX(i),p.head);
    assert.equal(W.getX(i),1);
  }
  const head = m.skeleton.bones[p.head];
  head.rotation.y=.73;
  p.root.updateMatrixWorld(true);
  const v = new T.Vector3().fromBufferAttribute(P,0);
  assert.ok(m.applyBoneTransform(0,v.clone()).distanceTo(v.applyMatrix4(head.matrixWorld)) < 1e-6);
  head.rotation.y=0;
  p.root.updateMatrixWorld(true);
}

for(const [lod,crew] of [['hi',false],['lo',false],['lo',true]]) {
  const mode = crew ? 'crew' : lod;
  for(const id of ['hat_tricorn','hat_bicorne','hat_bandana']) {
    test(mode+' '+id+' shares the original mesh, artwork and brim proportions', async () => {
      const f=wearer(true,lod,crew), m=wearer(false,lod,crew);
      const original=f.atlasMeshes[0].geometry.attributes.position.array.slice();
      const opts={colors:{hat:'#18181b',1:'#904125'}};
      const F=await equip(f,id,opts), M=await equip(m,id,opts);
      assert.ok(!f.items.head.decal && !m.items.head.decal);
      assert.ok(F.userData.sharedSkullHat && M.userData.sharedSkullHat);
      assert.notEqual(F.geometry,M.geometry);
      assert.ok(F.material.map && M.material.map);
      assert.equal(F.material.map.source,M.material.map.source);
      const a=F.geometry.attributes, b=M.geometry.attributes;
      assert.deepEqual(F.geometry.index.array,M.geometry.index.array);
      for(const key of ['uv','color']) assert.deepEqual(a[key].array,b[key].array);
      assert.equal(a.position.count,b.position.count);
      for(let i=0;i<a.position.count;i++) {
        assert.ok(Math.abs(a.position.getX(i)-.954*b.position.getX(i))<1e-6);
        assert.ok(Math.abs(a.position.getY(i)-1.196-.954*(b.position.getY(i)-1.157))<1e-6);
        assert.ok(Math.abs(a.position.getZ(i)-.003-.954*(b.position.getZ(i)+.018))<1e-6);
      }
      rigid(f,F);
      rigid(m,M);
      const worn=f.atlasMeshes[0].geometry.attributes.position.array;
      assert.ok(worn[1]<original[1]);
      assert.deepEqual(worn.slice(3),original.slice(3));
      unequip(f,'head');
      assert.equal(F.parent,null);
      assert.deepEqual(f.atlasMeshes[0].geometry.attributes.position.array,original);
      assert.ok(M.parent);
      unequip(m,'head');
    });
  }
}

for (const female of [true,false]) {
  test((female?'female':'male')+' crew skull tricorn uses the original texture once',async()=>{
    const p=wearer(female,'lo',true);
    await equip(p,'privateer_skull');
    const badge=p.items.head.decal;
    assert.ok(badge);
    assert.equal(badge.material.map,skullTexture());
    assert.equal(badge.material.map.name,'assets/pirates/skull_decal.png');
    assert.equal(badge.material.userData.deckLitCrest,true);
    assert.equal(badge.material.type,'MeshBasicMaterial','preview/crew templates retain existing material');
    rigid(p,badge);
    await equip(p,'hat_tricorn');
    assert.equal(badge.parent,null);
    assert.ok(!p.items.head.decal);
  });
}

for(const female of [true,false])for(const lod of ['hi','lo']){
  test((female?'female':'male')+' '+lod+' world Privateer skull crest follows ordinary wardrobe light and retires independently',async()=>{
    const p=wearer(female,lod);p.worldLitWardrobe=true;
    await equip(p,'privateer_skull');
    const badge=p.items.head.decal;
    assert.ok(badge);
    assert.equal(badge.material.map,skullTexture());
    assert.equal(badge.material.type,lod==='lo'?'MeshLambertMaterial':'MeshToonMaterial');
    assert.ok(badge.material.userData.worldWardrobeReadFloor);
    let gd=0,md=0,td=0;
    badge.geometry.addEventListener('dispose',()=>gd++);
    badge.material.addEventListener('dispose',()=>md++);
    const textureDisposed=()=>td++;
    badge.material.map.addEventListener('dispose',textureDisposed);
    unequip(p,'head');
    badge.material.map.removeEventListener('dispose',textureDisposed);
    assert.equal(gd,1);assert.equal(md,1);assert.equal(td,0);
    assert.equal(badge.parent,null);
  });
}

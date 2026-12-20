import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HARBOR_MODULES } from '../js/preloadList.js';

globalThis.Image = class { set src(v) { queueMicrotask(() => this.onerror?.()); } };
globalThis.location = new URL('http://127.0.0.1/');
globalThis.addEventListener = () => {};
globalThis.window = globalThis;
globalThis.fetch = async () => { throw new Error('offline'); };
const {buildInteriorRoom} = await import('../js/dock/houses.js');
const {gfxFlags} = await import('../js/phoneMode.js');

test('all cottage modules are in the harbor preload and service-worker manifests',()=>{
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for (const name of ['Finishes','Hall','Hearth','Study','Suite','View','Vista']) {
    const path='js/dock/cottage'+name+'.js';
    assert.ok(HARBOR_MODULES.includes(path),path);
    assert.ok(sw.includes('./'+path),path);
  }
});
test('the great room keeps its interactive anchors, moving fire, gallery and batched geometry in all room sizes',()=>{
  const prior=gfxFlags.ultra;
  try {
    gfxFlags.ultra=true;
    for(const tier of ['cozy','captain','manor']){
      const stats=[];
      for(const low of [false,true]){
        const room=buildInteriorRoom({tier,cottageId:'gabled',low});
        const {chest,door,fireLight,chLight,H,PEAK}=room.userData;
        assert.equal(room.getObjectByName('house_exit'),door);
        assert.equal(room.getObjectByName('house_chest'),chest);
        assert.ok(room.getObjectByName('hs_wardrobe') && fireLight.isLight && chLight.isLight);
        assert.ok(PEAK>H+2);
        const keys=new Set();
        let draws=0, triangles=0;
        room.traverse(o=>{
          if(!o.isMesh)return;
          draws++;
          const g=o.geometry;
          for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite),o.name);
          triangles+=(g.index?.count??g.attributes.position.count)/3;
          keys.add(o.material.userData.key);
          o.geometry.dispose();o.material.dispose();
        });
        for(const key of ['hs-gallery','hs-winsky','hs-flame','hs-ember','hs-chart','hs-parquet','hs-rug','hs-curtain'])assert.ok(keys.has(key),key);
        assert.ok(draws<100&&triangles<80000,JSON.stringify({draws,triangles}));
        stats.push(triangles);
        console.log(tier,low?'low':'ultra',draws,'meshes',triangles,'triangles before optional props');
      }
      assert.ok(stats[1]<stats[0]*.8);
    }
  }finally{gfxFlags.ultra=prior;}
});

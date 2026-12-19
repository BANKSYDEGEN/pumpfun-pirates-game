import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Kit,M} from '../js/island/kit.js';
import {readFileSync} from 'node:fs';

test('optional art buckets share the same editor keys and world position ranges',()=>{
  const mat=new THREE.MeshBasicMaterial();
  const build=(split)=> {
    const kit=new Kit(), add=(x)=>kit.add(new THREE.BoxGeometry(1,1,1),0xff0099,{m:M(x,0,0)});
    add(1);
    const front=()=>{add(2);kit.detail('trim',()=>add(3));add(4);};
    if(split)kit.visualSection('fishMarket',front);else front();
    add(5);
    return kit.build({toon:mat},{plain:mat});
  };
  const a=build(false),b=build(true);
  assert.deepEqual([...b.userData.kitItems.keys()], [...a.userData.kitItems.keys()]);
  const sections=b.children.filter(o=>o.userData.visualSection==='fishMarket');
  assert.equal(sections.length,2);
  assert.ok(sections.every(o=>o.userData.noMerge));
  assert.equal(a.userData.kitItems.size,5);
  for(const [key,item] of a.userData.kitItems){
    const it=b.userData.kitItems.get(key);
    assert.ok(it.box.equals(item.box));
    for(let j=0;j<item.ranges.length;j++){
      const [m,start,len]=item.ranges[j], [n,other,nlen]=it.ranges[j];
      assert.equal(nlen,len);
      assert.deepEqual(n.geometry.getAttribute('position').array.subarray(other*3,(other+len)*3),
        m.geometry.getAttribute('position').array.subarray(start*3,(start+len)*3));
    }
  }
});
test('Fish Market exterior is optional and no GLB is in the title or service worker',()=>{
  for(const name of ['index.html','sw.js'])
    assert.doesNotMatch(readFileSync(new URL('../'+name,import.meta.url),'utf8'),/fish_market_front_v1/);
  const s=readFileSync(new URL('../js/island/plazaShops.js',import.meta.url),'utf8');
  const ready=s.slice(s.indexOf('export function plazaShopsReady'));
  assert.doesNotMatch(ready,/fishModel|createFishMarketStream|fish_market_front_v1/);
});

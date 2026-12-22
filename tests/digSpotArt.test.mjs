import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {dressDigSpot,digMound} from '../js/island/digSpotArt.js';
import {activeDigs} from '../js/island/digSpots.js';
import {Kit,M} from '../js/island/kit.js';

test('dig spots have exactly four disturbed soil patches and no standing marker',()=>{
  for(const {x,z,n} of activeDigs()){
    const k=new Kit(),H=(u,v)=>6+(u-x)*.087-(v-z)*.041;
    dressDigSpot(k,H,new THREE.Color(0xc7b586),x,z,n);
    assert.equal(k.pn,4);
    assert.equal(k.b.size,1);
    assert.equal(k.out.length,0);
    const mat=k.b.get('toon');
    assert.equal(mat.length,4);
    for(const g of mat){
      const p=g.attributes.position;
      for(let j=0;j<p.count;j++){
        assert.ok(Math.hypot(p.getX(j)-x,p.getZ(j)-z)<3);
        assert.ok(Math.abs(p.getY(j)-H(p.getX(j),p.getZ(j))-.025)<.0001);
      }
    }
  }
});
test('recolored dig mound preserves contact height and removes the High dark shell',()=>{
  const k=new Kit();
  digMound(k,M(0,-.1,0,0,0,0,[1,.45,1]),{n:1},new THREE.Color(0xc7b586));
  const g=k.b.get('toon')[0];
  g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.max.y-.755)<.000001);
  assert.ok(Math.abs(g.boundingBox.max.x-1.9)<.000001);
  assert.equal(k.out.length,0);
});

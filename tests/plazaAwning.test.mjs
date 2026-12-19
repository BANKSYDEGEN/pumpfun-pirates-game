import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plazaAwningPanels } from '../js/island/plazaTown.js';
test('plaza canvas drapes within existing entrance bounds and remains physically above the player route',()=>{
  const panels=plazaAwningPanels({width:5.4,depth:2,wallHeight:4.99,fall:.47,panels:6,main:0xa77a12});
  assert.equal(panels.length,6);
  assert.equal(panels[0].color,panels[2].color);assert.notEqual(panels[0].color,panels[1].color);
  for(const {geometry:g} of panels){
    assert.ok(g.boundingBox.min.x>=-2.701 && g.boundingBox.max.x<=2.701);
    assert.ok(g.boundingBox.min.y>4.1 && g.boundingBox.max.z<2.04);
    assert.equal(g.index.count/3,64);assert.ok(g.attributes.normal.array.every(Number.isFinite));
    const n=g.attributes.normal.array;
    assert.ok(n.some((v,i)=>i%3===1&&v>.8) && n.some((v,i)=>i%3===1&&v<-.8));
  }
});
test('only Ultra replaces existing market awnings and no collision rule is part of the drape',()=>{
  const s=readFileSync(new URL('../js/island/plazaTown.js',import.meta.url),'utf8');
  assert.match(s,/sculptedCloth = !low && gfxFlags\.ultra/);
  const drape=s.slice(s.indexOf('const drape'),s.indexOf('// ---- stone building'));
  assert.match(drape,/W\(k, panel\.geometry, panel\.color, CLOTH/);
  assert.doesNotMatch(drape,/addBox|addCirc|addDeck|new THREE\.Mesh/);
  assert.equal((s.match(/if \(sculptedCloth\) drape/g)||[]).length,3);
});

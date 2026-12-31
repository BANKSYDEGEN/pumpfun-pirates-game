import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const THREE=await import('three');
const {finishFoundryFixture}=await import('../js/island/townkit.js');
function source(v,i){
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(v*3),3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(v*3),3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(v*2),2));
 g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(v*3),3,true));
 g.setIndex(new THREE.BufferAttribute(new Uint16Array(i),1)); return g;
}
test('High far fixtures match foundry height and stay below exact packed LOD1 budgets',()=>{
 for(const [kind,vertices,indices,minY,maxY] of [['lamp',264,420,0,4.33],['torch',174,282,-.04,2.95]]){
  const raw=source(vertices,indices), g=finishFoundryFixture(raw,kind,true);
  assert.notEqual(g,raw,kind);
  assert.ok(g.index.count<=indices&&g.attributes.position.count<=vertices);
  assert.equal(g.attributes.color.normalized,true);
  assert.ok(g.attributes.color.array instanceof Uint8Array);
  g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.min.y-minY)<.001&&Math.abs(g.boundingBox.max.y-maxY)<.001);
  const uv=g.attributes.uv; let glass=0;
  for(let i=0;i<uv.count;i++)if(uv.getX(i)>.895&&uv.getX(i)<.918&&uv.getY(i)>.91&&uv.getY(i)<.948)glass++;
  if(kind==='lamp')assert.ok(glass>=16,'amber pane uses existing emissive atlas tile');
 }
});
test('fallback budget and Low path unchanged',()=>{
 const g=source(10,12);assert.equal(finishFoundryFixture(g,'lamp',true),g);
 const src=readFileSync(new URL('../js/island/townkit.js',import.meta.url),'utf8');
 assert.match(src,/if\(!low&&\(nm==='torch'\|\|nm==='lamp'\)\)return finishFoundryFixture\(g,nm,lod===1\)/);
 assert.match(src,/if \(lod === 1\) geos1\[nm\] = geos1\[nm\] \|\| primary \|\| decode\(\)/);
});

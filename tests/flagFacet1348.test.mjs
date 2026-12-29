import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Diamond uses rounded facet buckets around planar normals',()=>{
 const src=read('assets/ships/pvp/diamond.js');
 assert.match(src,/floor\(fn \* \(uDiaFacet > 0\.9 \? 5\.0 : 3\.0\) \+ 5\.5\)/);
});
test('Flaming flag has matching front and back edge and no length-dependent noise',()=>{
 const src=read('assets/ships/pvp/flamingRedesign.js').split('const FLAG =')[1].split('const ')[0];
 assert.match(src,/#ifndef FLIP_SIDED\s+u\.x = 1\.0 - u\.x;/);
 assert.match(src,/fzN\(vec3\(uKT \* 0\.63, u\.y \* 5\.0 - uKT \* 1\.8, 2\.0\)\)/);
 assert.match(src,/smoothstep\(0\.55, 1\.06, u\.x \* 0\.88 \+ n \* 0\.36\)/);
});
test('four revised phone previews remain versioned and 540x300',()=>{
 const src=read('js/skinPreview.js');
 assert.match(src,/skin\.id === 'diamond' \|\| skin\.id === 'flaming' \?/);
 assert.ok(src.includes('${skin.id}_v1348.webp'));
 assert.match(src,/BAKED_ONLY = PHONE && !/);
 for(const mode of ['pvp','solo'])for(const skin of ['diamond','flaming']){
  const b=readFileSync(new URL('../assets/ships/thumbs/'+mode+'_'+skin+'_v1348.webp',import.meta.url));
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,16),'WEBPVP8X');
  assert.equal(b.readUIntLE(24,3)+1,540);assert.equal(b.readUIntLE(27,3)+1,300);
 }
});

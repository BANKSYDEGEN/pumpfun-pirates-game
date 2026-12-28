import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildDoubloon} from '../js/island/casinoArt.js';

for(const low of [true,false])test('exterior ashlar stays one shell and bounded geometry: '+(low?'Low':'High'),()=>{
  const shell=buildDoubloon(low,()=>false).getObjectByName('Doubloon shell');
  assert.ok(shell?.isMesh);
  assert.equal(Array.isArray(shell.material),false);
  assert.ok(shell.geometry.index.count/3 <= (low?37500:76000));
  assert.ok(shell.geometry.attributes.position.count <= (low?70000:125000));
});
test('outward-only original plaster selector retains packed GLB arch topology',()=>{
  const js=readFileSync(new URL('../js/island/casino.js',import.meta.url),'utf8');
  assert.match(js,/Math\.floor\(uv\.getX\(i\)\*16\)!==4/);
  assert.match(js,/if\(nn\.z>\.9\)selected\.push\(i\)/);
  assert.match(js,/if\(selected\.length===48\)/);
  assert.match(js,/geo\.index\.array\.fill\(0,cuts\[i\],cuts\[i\+1\]\)/);
});

test('exterior-only update retains exact v1312 indoor furnishings and shadows',()=>{
  for(const low of [false,true]){
    const parts={};
    buildDoubloon(low,null).traverse(o=>{
      if(!o.isMesh||o.name==='Doubloon shell')return;
      const h=createHash('sha256');h.update(o.name);const g=o.geometry;
      for(const a of Object.values(g.attributes))h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
      if(g.index)h.update(Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength));
      parts[o.name]=h.digest('hex');
    });
    assert.deepEqual(parts,{
      'Doubloon furnishings':low?'da5131836857edbc07e0ee9ae5a3fe7776be82fc0623c7eec686ec2cec92c8e3':'eef33e4e0dd6b11896789be98408bf50b91a4bb69c8141406363ffe466515005',
      'Doubloon contact shadows':'55c5013fbab7c0d3ec63e5143598ca8357d3052635c409cb61542de0ba1ca51e'
    });
  }
});

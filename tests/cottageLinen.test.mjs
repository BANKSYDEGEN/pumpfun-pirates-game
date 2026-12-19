import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.Image = class { set src(v) { queueMicrotask(() => this.onerror?.()); } };
globalThis.location = new URL('http://127.0.0.1/');
globalThis.addEventListener = () => {};
globalThis.window = globalThis;
const { buildInteriorRoom, cottageLinenGeometry } = await import('../js/dock/houses.js');
import { gfxFlags } from '../js/phoneMode.js';

test('rounded cottage linen has finite normals/UVs and stays inside the existing bed envelope', () => {
  for (const [w,h,d,profile] of [[2.35,.18,1.25,'sheet'],[1.35,.16,1.2,'quilt'],[1.3,.05,.12,'trim'],[.9,.08,.35,'fold'],[.55,.24,.45,'pillow'],[.45,.2,.38,'pillow']]) {
    const g = cottageLinenGeometry(w,h,d,profile);
    const {min,max} = g.boundingBox;
    for (const [axis,dim] of [['x',w],['y',h],['z',d]]) {
      assert.ok(min[axis] >= -dim/2-1e-6 && max[axis] <= dim/2+1e-6, profile+' '+axis);
    }
    for (const a of ['position','normal','uv']) assert.ok(g.attributes[a].array.every(Number.isFinite));
    assert.ok(g.index.count/3 <= 400, `linen per-mesh triangle budget: ${profile}`);
    assert.ok(g.attributes.normal.array.some((n,i) => i%3===1 && n>0.15 && n<0.85),'rounded edge normals');
    g.dispose();
  }
});

test('only Ultra cottages change their six linen meshes; interaction layout, phone geometry and draw count stay intact', () => {
  const prior = gfxFlags.ultra;
  function sample(tier, ultra, low) {
    gfxFlags.ultra=ultra;
    const g=buildInteriorRoom({tier, cottageId:'garden',low});
    const meshes=[];
    g.traverse(o => { if(o.isMesh) meshes.push([o.material.userData.key,o.geometry.attributes.position.count,o.position.toArray(),o.rotation.toArray()]); });
    const {W,D,H,PEAK,colliders,spots,rest} = g.userData;
    const outs={meshes,layout:{W,D,H,PEAK,colliders,spots,rest}};
    g.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});
    return outs;
  }
  function stable(s) { return s.meshes.map(x=>[x[0],x[2],x[3]]); }
  try {
    for(const tier of ['cozy','captain','manor']) {
      const hi=sample(tier,false,false), ultra=sample(tier,true,false);
      assert.deepEqual(hi.layout,ultra.layout);
      assert.deepEqual(stable(hi),stable(ultra));
      const delta=ultra.meshes.filter((o,i)=>o[1]!==hi.meshes[i][1]).map(o=>o[0]).sort();
      assert.deepEqual(delta,['hs-blanket','hs-blanket','hs-blanket-trim','hs-pillow','hs-pillow','hs-sheet']);
      assert.deepEqual(sample(tier,false,true),sample(tier,true,true));
    }
  } finally { gfxFlags.ultra=prior; }
});

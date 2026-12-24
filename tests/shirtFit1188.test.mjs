import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tailoredTop} from '../js/pirateTailoring.js';
const names=['root','spine','head','braid','tails','upperarmL','forearmL','upperarmR','forearmR','thighL','shinL','thighR','shinR'];
for(const female of [false,true])for(const low of [true,false])test(`${female?'female':'male'} ${low?'Low':'High'} tops cover waistband with stable shared skinning`,()=>{
  for(const id of ['shirt','cloth_tshirt','cloth_tank']){
    const g=tailoredTop(female,names,id,low,{v9:true}),other=tailoredTop(female,names,id,low,{v9:true,shirt:'#ff7722'});
    const p=g.attributes.position,w=g.attributes.skinWeight,j=g.attributes.skinIndex;
    const waist=female?.645:.570;
    let hem=Infinity,depth=0;
    for(let i=0;i<p.count;i++){
      assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));
      assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-5);
      if(Math.abs(p.getX(i))<.025){hem=Math.min(hem,p.getY(i));if(p.getY(i)<waist-.042)depth=Math.max(depth,Math.abs(p.getZ(i)));}
      for(let k=0;k<4;k++)assert.ok(j.getComponent(i,k)<names.length);
    }
    assert.ok(hem<=waist-.049,id+' extends past waistband');
    assert.ok(depth>.121,id+' hem retains room over base');
    assert.strictEqual(g.attributes.position,other.attributes.position);
    assert.strictEqual(g.attributes.skinWeight,other.attributes.skinWeight);
    assert.strictEqual(g.index,other.index);
    assert.notStrictEqual(g.attributes.color,other.attributes.color);
    assert.ok(g.index.array.every(i=>i<p.count));
    if(low&&id!=='cloth_tank'){
      const legacy=tailoredTop(female,names,id,low,{});
      assert.equal(g.index.count,legacy.index.count);
      assert.equal(p.count,legacy.attributes.position.count);
      assert.notDeepEqual(w.array,legacy.attributes.skinWeight.array,'compact V9 uses V9 arm seam weights');
    }
  }
});

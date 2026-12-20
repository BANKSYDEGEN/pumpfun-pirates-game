import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { fitFace } from '../js/faceFit.js';
import { eyeGeometry } from '../js/eyewearFit.js';

const body = { userData: {sourceLocked:true}, skeleton: {bones:[{name:'head'}]} };

for (const lod of ['lo','hi']) {
  test('female eyewear stays inside side locks on '+lod, () => {
    for (const id of ['eyes_sunglasses','eyes_vr']) {
      const g = eyeGeometry({female:true,lod},id,body);
      const p = g.attributes.position;
      let arms = 0;
      for (let i=0; i<p.count; i++) {
        if (p.getZ(i) > .14) continue;
        assert.ok(Math.abs(p.getX(i)) < .211);
        arms++;
      }
      assert.ok(arms>0);
      assert.ok(g.attributes.color.array.every(Number.isFinite));
    }
  });
}

for (const female of [false,true]) {
  test('the lip, enamel and metal keep distinct layers and tones, female='+female,()=>{
    const y = female ? .972 : .901;
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([0,y,.15, -.01,y,.16, .01,y,.16],3));
    const original = new T.Float32BufferAttribute([.04,.01,.01, .9,.85,.76, .9,.65,.1],3);
    g.setAttribute('color',original);
    fitFace({v7:true,female},'tooth_gold',{geometry:g,userData:{}},body);
    const {color,position} = g.attributes;
    assert.equal(color.getX(0),original.getX(0));
    assert.ok(color.getZ(1) > color.getZ(2));
    assert.ok(color.getX(2) > color.getX(1));
    assert.ok(position.getZ(1) > position.getZ(0));
    assert.ok(position.getZ(2) > position.getZ(0));
    assert.ok(original.getZ(1)>.75);
  });

  test('skull pendants face out from the cheeks and leave source attributes intact, female='+female,()=>{
    const p = {v7:true,female,lod:'hi'};
    const g = new T.BufferGeometry();
    const points=[],colors=[],normals=[];
    for (const s of [-1,1]) {
      for (const [x,y,z] of [[.21,.97,0],[.215,.92,-.01],[.23,.92,.01],[.223,.90,0]]) {
        points.push(s*x,y,z);
        normals.push(s,0,0);
        colors.push(.8,.7,.6);
      }
    }
    for(const [name,array] of Object.entries({position:points,color:colors,normal:normals})) {
      g.setAttribute(name,new T.Float32BufferAttribute(array,3));
    }
    const original = {...g.attributes};
    const item = {geometry:g,userData:{}};
    fitFace(p,'earring_skull',item,body);
    const a = g.attributes;
    for(const i of [0,4]) {
      assert.ok(Math.abs(a.position.getY(i)-(female ? (i===0 ? .981 : .983) : .967))<.0001);
      assert.ok(a.normal.getZ(i+1)>.85);
      assert.ok(a.color.getX(i+1)<.4);
      assert.equal(a.color.getX(i),original.color.getX(i));
      assert.ok(original.color.getX(i+1)>.7);
      assert.equal(original.normal.getZ(i+1),0);
    }
    const fitted = a.position;
    fitFace(p,'earring_skull',item,body);
    assert.equal(a.position,fitted);
  });
}

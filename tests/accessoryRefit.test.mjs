import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { fitLimbs } from '../js/limbFit.js';
import { fitCape } from '../js/capeFit.js';
import { eyeGeometry } from '../js/eyewearFit.js';
import { GEAR_RENDERS, gearToWire, gearFromWire, normalizeGear } from '../js/pirateGear.js';
import { ACCESSORIES_STORE_SLOTS } from '../js/shopCatalog.js';

// Independent append-only wire contract. Keep starter and event hats here
// too: they render and serialize even when the shop does not sell them.
const ACCESSORY_WIRE_IDS = {
  hat: ['bandana', 'tricorn', 'bicorne', 'crown', 'crown_imperial', 'helmet_hq', 'mask_luchador',
    'santa_hat', 'elf_hat', 'privateer_bicorne', 'privateer_cavalier', 'privateer_skull', 'privateer_headdress'],
  eyes: ['eyepatch', 'sunglasses', 'laser'],
  ears: ['earring_hoop', 'earring_double', 'earring_skull'],
  face: ['facepaint_retardio'],
  cape: ['cape_tattered', 'cape_captain', 'cape_royal'],
  teeth: ['tooth_gold', 'grill_gold', 'grill_diamond'],
  beard: ['beard_moustache', 'beard_forked', 'beard_black'],
  hook: ['hook_iron', 'hook_gold'],
  leg: ['peg', 'peg_gold', 'peg_kraken', 'peg_ghost'],
};

const names = ['root','spine','head','braid','tails','upperarmL','forearmL','upperarmR',
  'forearmR','thighL','shinL','thighR','shinR'];
const body = { skeleton: { bones: names.map(name => ({ name })) } };
const mesh = () => new THREE.Mesh(new THREE.BufferGeometry());
function validate(g) {
  const {position:P,skinIndex:J,skinWeight:W} = g.attributes;
  assert.ok(P.count > 0);
  for (const attr of Object.values(g.attributes)) {
    assert.equal(attr.count,P.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  assert.ok(g.index.array.every(i=>i<P.count));
  assert.ok(J.array.every(i=>i<names.length));
  for (let i=0;i<P.count;i++) {
    const sum=W.getX(i)+W.getY(i)+W.getZ(i)+W.getW(i);
    assert.ok(Math.abs(1-sum)<1e-4);
  }
}

test('accessory selections round-trip in the existing outfit format',()=>{
  for (const slot of ACCESSORIES_STORE_SLOTS) for (const id of GEAR_RENDERS[slot]) {
    for (const side of ['L','R']) {
      const g=normalizeGear({[slot]:id,hookSide:side,legSide:side});
      const saved=gearFromWire(gearToWire(g));
      assert.equal(saved[slot],id);
      if(slot==='hook'||slot==='leg') assert.equal(saved[slot+'Side'],side);
    }
  }
});

for (const female of [false,true]) for (const lod of ['lo','hi']) {
  const p={female,lod,v7:true,v8:lod==='hi',items:{}};
  const key=(female?'female ':'male ')+lod;
  test(key+' eyewear binds to the head and reuses patterns',()=>{
    for (const id of ['eyes_eyepatch','eyes_vr','eyes_sunglasses']) {
      const g=eyeGeometry(p,id,body);
      validate(g);
      assert.equal(eyeGeometry(p,id,body),g);
      for(let i=0;i<g.attributes.position.count;i++)assert.equal(g.attributes.skinIndex.getX(i),2);
      assert.notEqual(eyeGeometry({...p,female:!female},id,body),g);
    }
  });
  test(key+' peg cuffs stay on their side, overlap cuts and follow the correct leg',()=>{
    for(const id of ['peg','peg_ghost','peg_kraken','peg_gold'])for(const s of ['L','R']){
      const m=mesh(),g=m.geometry,sign=s==='L'?1:-1;
      const [cut]=fitLimbs(p,id+'_'+s.toLowerCase(),m,body);
      validate(g);
      assert.equal(cut.leg5,s);
      assert.ok(g.boundingBox.max.y > cut.y);
      assert.ok(Math.abs(g.boundingBox.min.y)<.015);
      const J=g.attributes.skinIndex,P=g.attributes.position;
      for(let i=0;i<P.count;i++){
        assert.ok(P.getX(i)*sign>0);
        assert.equal(names[J.getX(i)],'shin'+s);
        assert.equal(names[J.getY(i)],'thigh'+s);
      }
    }
    assert.equal(fitLimbs({...p,forCrew:true},'peg_l',mesh(),body),undefined);
  });
  test(key+' capes recut with the collar and never share personal dyes',()=>{
    for(const id of GEAR_RENDERS.cape){
      const m=mesh(),b=mesh(); m.userData.capePalette={recolor:'#ad1521'};
      b.userData.capePalette={recolor:'#124c22'};
      const rest=[];
      for(const [n,top] of [null,'shirt','cloth_coat',null].entries()) {
        p.items.outfit=top?{id:top}:null;
        for(const o of [m,b])fitCape(p,id,o,body);
        validate(m.geometry);
        const a=m.geometry.attributes,c=b.geometry.attributes;
        assert.equal(a.position,c.position);
        assert.notEqual(a.color,c.color);
        assert.ok(a.color.array.some((x,i)=>Math.abs(x-c.color.array[i])>.01));
        if(n===3)assert.equal(rest[0],a.position);
        else assert.ok(!rest.includes(a.position));
        rest.push(a.position);
      }
    }
  });
}

test('canonical accessory slots and wire order match all renderable definitions',()=> {
  assert.deepEqual([...ACCESSORIES_STORE_SLOTS].sort(), Object.keys(ACCESSORY_WIRE_IDS).sort());
  for (const [slot, ids] of Object.entries(ACCESSORY_WIRE_IDS)) {
    assert.deepEqual(GEAR_RENDERS[slot], ids, slot);
  }
});

test('every canonical accessory survives in a mixed wardrobe on both body rigs',()=> {
  const rows=Object.entries(ACCESSORY_WIRE_IDS);
  const coverage=new Set();
  for (const body of [0,1]) {
    for (let i=0; i<Math.max(...rows.map(([,ids])=>ids.length)); i++) {
      const outfit={body,hairColor:i+1,capeColor:7,hatColor:3,hookSide:i%2?'R':'L',legSide:i%2?'L':'R'};
      for (const [slot, ids] of rows) outfit[slot]=ids[i%ids.length];
      const wire=gearToWire(outfit);
      assert.match(wire,/^[0-9a-z]+$/);
      assert.equal(wire[0],(i+1).toString(36),'append-only hat code');
      const restored=gearFromWire(wire);
      for (const [key,value] of Object.entries(outfit)) assert.equal(restored[key],value,key);
      assert.equal(gearToWire(restored),wire);
      for (const [slot] of rows) coverage.add(body+':'+slot+':'+restored[slot]);
    }
  }
  const expected=[0,1].flatMap(body=>rows.flatMap(([slot,ids])=>ids.map(id=>body+':'+slot+':'+id)));
  assert.deepEqual([...coverage].sort(),expected.sort());
});

test('cape thread coordinates follow the panel, with a blank corner reserved for fasteners',()=>{
  const rig={skeleton:{bones:names.map(name=>({name:name.replace(/(thigh|shin)([LR])$/,'$1.$2')}))}};
  for(const female of [true,false])for(const lod of ['hi','lo'])for(const id of GEAR_RENDERS.cape){
    const m=mesh(),p={female,v7:true,lod,items:{}};
    fitCape(p,id,m,rig);
    const {uv,position}=m.geometry.attributes;
    assert.equal(uv.count,position.count);
    assert.ok(uv.array.every(v=>v>=0&&v<=1));
    const rows=lod==='hi'?17:10,cols=lod==='lo'?24:id==='cape_tattered'?48:36;
    assert.equal(uv.getX(cols),1);
    assert.equal(uv.getY((cols+1)*rows),1);
    assert.ok(uv.array.subarray(2*(cols+1)*(rows+1)).every(v=>v===0));
    const step=uv.getX(1);
    p.items.outfit={id:'suit'};
    fitCape(p,id,m,rig);
    assert.equal(m.geometry.attributes.uv.getX(1),step);
    assert.ok(m.geometry.boundingBox.max.y>.80);
  }
});

test('unsupported body and crew builds keep their original cape geometry',()=>{
  for(const [p,rig] of [[{v7:false},body],[{v7:true,forCrew:true},body],[{v7:true},{skeleton:{bones:[]}}]]){
    const m=mesh();fitCape(p,'cape_tattered',m,rig);
    assert.equal(m.geometry.getAttribute('position'),undefined);
  }
});

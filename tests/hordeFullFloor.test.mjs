import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
const {doc}=fakeDom();
const native=doc.createElement.bind(doc);
doc.createElement=(tag)=>tag==='canvas'?{getContext:()=>({clearRect(){},fillRect(){}})}:native(tag);
const {coastLayout} = await import('../js/dock/layout.js');
const {t2w} = await import('../js/island/coast.js');
const {inColiDirt} = await import('../js/island/safeZones.js');
const {createHordeArena} = await import('../js/island/moneyMakers/index.js');
const {createEnemies} = await import('../js/island/moneyMakers/enemies.js');
const {HORDE}=await import('../js/island/moneyMakers/config.js');
const layout=await coastLayout(), f=layout.FM, xy=(x,z)=>layout.footToHarbor(...t2w(x,z));
const water = {ground:(x,z)=>f.H(...layout.harborToFoot(x,z)),water:(x,z)=>f.waterAt(...layout.harborToFoot(x,z)),blocked:()=>false};
test('standard arena matches existing safe dirt outline and one soft mesh lies inside it',()=>{
  const h=createHordeArena(layout,water,true), m=h.boundary();
  assert.equal(m.isMesh,true);
  assert.equal(m.visible,false);
  assert.ok(m.geometry.attributes.position.count<=96*18);
  assert.deepEqual(h.start(),xy(61,-136));
  const p=m.geometry.attributes.position;
  for(let i=0;i<p.count;i++)assert.ok(inColiDirt(...layout.harborToFoot(p.getX(i),p.getZ(i))));
  for(const [x,z] of [[48,-165],[74,-165],[48,-107],[74,-107]])assert.ok(h.legal(...xy(x,z),9.2));
  for(const [x,z] of [[61,-70],[61,-194],[83,-145],[40,-110]])assert.ok(!h.legal(...xy(x,z),9.2));
  assert.ok(!h.legal(...xy(61,-136),12.8),'upper seats above projected arena do not join');
});
test('every configured wave keeps dry separated spawns on its host floor and can fight in every quadrant',()=>{
  const h=createHordeArena(layout,water,true);
  const m={x:h.centre[0],z:h.centre[1],y:9.2,alive:true};
  const pve=createEnemies({root:new THREE.Group(),ground:water.ground,me:()=>m,hordeFloor:h.legal,emitKills:false});
  for(const {n,cap,hp} of HORDE.waves) {
    const used=[];
    for(let i=0;i<n+Number(!!cap);i++){
      const p=h.spawn(i*2*Math.PI/(n+Number(!!cap)),used);
      assert.ok(p&&h.legal(...p,water.ground(...p))&&water.water(...p)===null);
      assert.ok(used.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])>2.1));used.push(p);
      pve.spawn(i===n?'captain':'gladiator',...p,{tag:'horde',hp:i===n?HORDE.captainHp:hp,home:h.centre,aggro:125,leash:67,pilly:false});
    }
    assert.equal(pve.alive('horde').length,n+Number(!!cap));
    for(const [x,z] of [[48,-165],[74,-165],[48,-107],[74,-107]]){
      [m.x,m.z]=xy(x,z);
      for(let j=0;j<1800;j++)pve.tick(.016,j*.016);
      const e=pve.alive('horde').sort((a,b)=>Math.hypot(m.x-a.x,m.z-a.z)-Math.hypot(m.x-b.x,m.z-b.z))[0];
      const dx=e.x-m.x,dz=e.z-m.z,d=Math.hypot(dx,dz);
      assert.ok(d<2.7);
      assert.equal(pve.sword(m,{x:dx/d,z:dz/d},{reach:2.2,dmg:.1}),true);
    }
    [m.x,m.z]=xy(61,-70);
    assert.equal(pve.sword(m,{x:1,z:0},{reach:200,dmg:80}),false);
    assert.equal(pve.shot(m.x,m.z,{x:1,z:0},200,80),null);
    pve.clear('horde');
  }
});

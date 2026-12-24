import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEnemies } from '../js/island/moneyMakers/enemies.js';

test('story, horde, camp: pending Pilly cosmetic swap does not swallow confirmed HP feedback', t=>{
  const original=globalThis.document;
  let written=0;
  globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){written++}})})};
  t.after(()=>{globalThis.document=original;});
  for(const [kind,tag] of [['raider','story'],['gladiator','horde'],['raider','']]){
    const reports=[], pve=createEnemies({root:new THREE.Group(),ground:()=>0,me:()=>null,emitKills:false});
    // Model a lazy Pilly asset which is not yet available; simulate no network.
    const enemy=pve.spawn(kind,0,0,{pilly:false,tag,hp:45});
    enemy.pilly={pending:true}; assert.equal(enemy.bar.visible,false);
    assert.equal(pve.damage(enemy,10,'sword',{report:x=>reports.push(x)}),true);
    assert.deepEqual(reports[0],{amount:10,hp:35,high:false,dead:false,from:'sword'});
    assert.equal(enemy.bar.visible,true); assert.equal(enemy.bar.material.depthTest,true);
    assert.equal(pve.damage(enemy,90,'sword',{report:x=>reports.push(x)}),true);
    assert.deepEqual(reports[1],{amount:35,hp:0,high:false,dead:true,from:'sword'});
    assert.equal(enemy.bar.visible,false);
    assert.equal(pve.damage(enemy,1,'sword',{report:x=>reports.push(x)}),false);
    assert.equal(reports.length,2);pve.clear();
  }
  // Explicit legacy bone mode stays generic, not mislabeled Pilly.
  const pve=createEnemies({root:new THREE.Group(),ground:()=>0,me:()=>null,emitKills:false});
  const old=pve.spawn('raider',0,0,{pilly:false});pve.damage(old,1,'sword',{report(){assert.fail('unexpected Pilly marker');}});pve.clear();
  assert.equal(written,0,'health strip contains no text');
});
test('fallback gait advances from actual distance and not a blocked movement command', t=>{
  const original=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
  t.after(()=>{globalThis.document=original;});
  let blocked=false;
  const pve=createEnemies({root:new THREE.Group(),ground:()=>0,blocked:()=>blocked,me:()=>({x:0,z:8,alive:true}),emitKills:false});
  t.after(()=>pve.clear());
  const e=pve.spawn('raider',0,0,{pilly:false});
  const first=e.walk; pve.tick(.1);
  assert.ok(e.z>0);
  assert.ok(Math.abs(e.walk-first-Math.hypot(e.x,e.z)*2.9)<1e-9);
  const gait=e.walk;blocked=true;pve.tick(.2);
  assert.equal(e.walk,gait);
});

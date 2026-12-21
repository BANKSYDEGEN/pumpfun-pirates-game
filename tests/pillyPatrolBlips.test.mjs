import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const THREE=await import('three');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const {createPillyPatrol,PATROL_SITE}=await import('../js/dock/pillyPatrol.js');
test('local Pilly blips only show active, nearby, visible patrols and disappear immediately on death/despawn',()=>{
  const restore=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
  try{
    const [hx,hz]=PATROL_SITE.home, p={x:hx+42,y:0,z:hz,alive:true};let core, cover=false;
    const world={root:new THREE.Group(),ground:()=>0,water:()=>null,blocked:()=>false,rayTrees:()=>cover?1:null};
    const patrol=createPillyPatrol({sites:[PATROL_SITE],world,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>p,low:true,
      enemies:ctx=>{core=createEnemies(ctx);const spawn=core.spawn;core.spawn=(k,x,z,o)=>spawn(k,x,z,{...o,pilly:false});return core;}});
    patrol.tick(.05,true);
    const e=core.list[0];assert.ok(e);
    p.x=e.x+10;p.z=e.z;
    assert.deepEqual(patrol.visibleMarkers(),[],'do not show the loading fallback as Pilly');
    e.pilly={root:new THREE.Group()};
    assert.deepEqual(patrol.visibleMarkers(),[{x:e.x,z:e.z}]);
    cover=true;assert.deepEqual(patrol.visibleMarkers(),[],'do not reveal Pilly through cover');
    cover=false;p.alive=false;assert.deepEqual(patrol.visibleMarkers(),[]);
    p.alive=true;patrol.hit({e},100);assert.deepEqual(patrol.visibleMarkers(),[]);
    patrol.clear();assert.deepEqual(patrol.visibleMarkers(),[]);
  }finally{globalThis.document=restore;}
});
test('Pilly marker owns a two-tone capsule and only the on-foot minimap supplies it',()=>{
  const src=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
  const map=src('js/islandMap.js'), dock=src('js/dock/index.js');
  assert.match(map,/for \(const p of st\.pillyBlips[\s\S]+?ctx\.rotate\(-\.62\)[\s\S]+?'#c34834'[\s\S]+?'#ffe6b3'/);
  assert.equal(dock.match(/pillyBlips:/g).length,1);
  assert.match(dock,/imap\.drawLocal\(ctx, W, \{ \.\.\.minimapState\(st\), pillyBlips: game\.state === 'playing'/);
});

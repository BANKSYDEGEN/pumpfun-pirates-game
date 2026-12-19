import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { makePublicCartography, riverFlowMarks } = await import('../js/mapCartography.js');
const { BATTERY_GUIDE, BATTERY } = await import('../js/island/battery.js');
const { MOLE, MOLE_RUN, MOLE_JOIN } = await import('../js/island/coast.js');
const { mapFreshWaterAt, WATER_KIND, waterAt, LAKE, MAP_PATHS } = await import('../js/island/foot.js');

test('public map transforms real town geometry and the installed lighthouse stairs, not a route guess',()=>{
  const world={lighthouse:{base:{x:4,z:7},point:i=>({x:i*9,z:i+2})}}, H=(x,z)=>[x+4,z+3], T=(x,z)=>[-z+5,x+7];
  const cart=makePublicCartography({townToWorld:T,CO:{COAST_ON:true},MAP_PATHS:()=>({roundabout:true})},world,H);
  const get=id=>cart.find(o=>o.id===id).points;
  assert.deepEqual(get('battery_approach'),BATTERY_GUIDE.map(p=>T(...p)));
  assert.deepEqual(get('battery_deck')[0],T(BATTERY.lx+BATTERY.paveR,BATTERY.lz));
  assert.deepEqual(get('mole'),[T(MOLE.lx,MOLE_JOIN.lz1),T(MOLE.lx,MOLE_RUN.lzEnd)]);
  assert.deepEqual(get('lighthouse_stairs')[0],H(4,7));
  assert.deepEqual(get('lighthouse_stairs').at(-1),H(9,3));
  assert.ok(get('hilltop_plaza'));
  assert.deepEqual(makePublicCartography({townToWorld:T,CO:{COAST_ON:false}},world,H),[]);
});
test('inland cartography agrees with the underlying water query without touching its gameplay result',()=>{
  const before={...WATER_KIND}, fm={MAP_PATHS,mapFreshWaterAt};
  assert.equal(mapFreshWaterAt(LAKE.x,LAKE.z),1);
  const marks=riverFlowMarks(fm);
  assert.ok(marks.length>=4&&marks.length<=7);
  for(const [a,b] of marks){ assert.equal(mapFreshWaterAt(...b),2);assert.ok(b[0]>a[0]); }
  assert.deepEqual(WATER_KIND,before);
  for(const [x,z] of [...MAP_PATHS().river,[LAKE.x+LAKE.r+15,LAKE.z-8]]){
    const result={};waterAt(x,z,result);assert.equal(mapFreshWaterAt(x,z),result.k==='lake'?1:result.k==='river'?2:0);
  }
});

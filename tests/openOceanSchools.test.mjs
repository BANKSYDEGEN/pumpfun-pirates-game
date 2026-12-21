import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:''};
const {openOceanSchools}=await import('../js/seaLife.js');
const waters=()=>({harborZone:null,isFree:()=>true});
const points=schools=>schools.map(({x,z})=>[x,z]);
for(const [tier,slots,perSchool] of [['low',5,8],['high',8,9],['ultra',10,10]]){
  test(tier+' streams bounded schools near open-ocean positions in all quadrants',()=>{
    const schools=openOceanSchools(waters(),tier);
    assert.equal(schools.members,perSchool);
    assert.equal(schools.capacity,slots*perSchool);
    for(const x of [-8000,-705,0,891,12000])for(const z of [-6400,-500,0,577,8000]){
      const nearby=schools.select(x,z);
      assert.ok(nearby.length>=slots-1&&nearby.length<=slots);
      assert.ok(nearby.every(c=>Math.hypot(c.x-x,c.z-z)<49));
      assert.equal(new Set(points(nearby).map(String)).size,nearby.length);
    }
  });
}
test('schools stay anchored through a tile crossing and return after a long voyage',()=>{
  const schools=openOceanSchools(waters(),'high');
  const a=points(schools.select(24.99,-42));
  const b=points(schools.select(25.01,-42));
  assert.deepEqual(a,b);
  schools.select(9000,14000);
  assert.deepEqual(points(schools.select(24.99,-42)),a);
});
test('routes exclude islands and the harbor shelf, and cached terrain checks reset on world change',()=>{
  let probes=0;
  const islands={harborZone:{land:x=>x<0},isFree(x,z,r){
    probes++;return Math.hypot(x-25,z)>12+r;
  }};
  const schools=openOceanSchools(islands,'high');
  const a=points(schools.select(14,0));
  assert.ok(a.length>=3);
  assert.ok(a.every(([x,z])=>x>=8&&Math.hypot(x-25,z)>20));
  const before=probes;
  assert.deepEqual(points(schools.select(14,0)),a);
  assert.equal(probes,before);
  assert.equal(schools.select(-135,0).length,0);
  islands.harborZone=null;
  assert.ok(schools.select(-135,0).length>=5);
});

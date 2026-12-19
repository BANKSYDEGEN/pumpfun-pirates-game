import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { hillDoorProfile, dressHillDoor } from '../js/island/hillDoorDress.js';
import { RENTABLE_SHOPS, MAIN_ST_SHOPS, SQUAD_HALL } from '../js/island/hillShops.js';

const { loadHill, HILL_PLACES, buildHill } = await import('../js/island/hillStreet.js');
globalThis.ProgressEvent ??= class extends Event { constructor(t,o={}) { super(t);Object.assign(this,o); } };
THREE.DefaultLoadingManager.setURLModifier(u=>/^assets\//.test(u)?'http://local.test/'+u:u);
globalThis.fetch = async r=> {
  const u=typeof r==='string'?r:r.url;
  assert.match(u,/^http:\/\/local\.test\/assets\/island\/hill_/);
  return new Response(await readFile(new URL('../'+u.slice(18),import.meta.url)));
};
const doors=[...RENTABLE_SHOPS,...MAIN_ST_SHOPS,SQUAD_HALL].filter(s=>s.lot!=='L4'&&s.lot!=='L5');

test('Grade-following sill and wall art stay outside the existing door envelope',async()=>{
  const kit=await loadHill(true);
  for(const {lot} of doors){
    const L=kit.lots[lot],profile=hillDoorProfile(lot,L.empty.position,L.colliders);
    const g=dressHillDoor(profile,{sample:(x,z)=>x*profile.slope+.007*z,small:true}), p=g.attributes.position, n=g.attributes.normal;
    assert.ok(g.index.count/3 < 360,lot+' threshold budget');
    let floor=0;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i)-x*profile.slope,z=p.getZ(i);
      assert.ok(z>=0 && z<=1.20,lot+' art remains street-side only');
      if(Math.abs(x)<profile.opening/2-.03) {
        assert.ok(y<.025,lot+' new art crosses the doorway above the pavement');
        assert.ok(n.getY(i)>.9,lot+' threshold faces up');
        floor++;
      }
    }
    assert.ok(floor>12,lot+' has its own visible threshold');
    g.dispose();
  }
});

for(const low of [true,false]) test((low?'Low':'High')+' uses every present door, keeps its GLB placement, and owns the trim in the same editor unit',async()=>{
  await loadHill(low);
  HILL_PLACES.length=0;
  for (const [i,{lot}] of doors.entries()) HILL_PLACES.push({key:lot,m:new THREE.Matrix4().makeTranslation(i*12,4,0)});
  const group=buildHill();
  assert.equal(group.userData.entries.length,doors.length);
  const trim=low?'hill_street_merged_solid':'hill_street_entry_trim';
  const merged=group.getObjectByName(trim);
  assert.ok(merged?.isMesh, trim);
  for(const [i,{lot,empty}] of doors.entries()) {
    const lotGroup=group.getObjectByName('hill_'+lot);
    assert.deepEqual(lotGroup.position.toArray(),[i*12,4,0]);
    assert.ok(lotGroup.getObjectByName(empty)?.isObject3D);
    assert.ok(group.userData.editRanges['hill_'+lot]?.some(([name,,count])=>name===trim&&count>30),lot);
  }
  assert.ok(group.userData.entries.reduce((n,e)=>n+e.triangles,0) < 6200);
  if(low) assert.equal(group.getObjectByName('hill_street_entry_trim'),undefined,'no separate mobile street trim draw');
});

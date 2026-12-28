import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { hillDoorProfile, dressHillDoor } from '../js/island/hillDoorDress.js';
import { RENTABLE_SHOPS, MAIN_ST_SHOPS, SQUAD_HALL } from '../js/island/hillShops.js';

// Restore both the original GLB corridor and Squad Hall R0 for this rollback test.
globalThis.location = new URL('http://localhost/?guilds=0&club=0');
const { loadHill, HILL_PLACES, buildHill, hillLot } = await import('../js/island/hillStreet.js');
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
  const K=await loadHill(low);
  checkHomes(K,low);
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

// The active rental IDs are still used by the trader, jobs and vendors.
// Use the original doorway transforms to probe both leaves in every LOD.
function checkHomes(K,low){
  const vacant=doors.filter(s=>/^[LR](?:[6-9]|1[0-2])$/.test(s.lot));
  assert.equal(vacant.length,14);
  const active=['L0','L1','L2','L3','R5','R0','R2','R3'];
  for(const key of active){
    const L=K.lots[key];
    assert(!L.home,'access removed at '+key);
    assert(L.empty && L.lods.length>0,key);
  }
  const boxes=[],map=[];
  HILL_PLACES.length=0;
  function blocked(x,z){
    return boxes.some(([a,b,w,d,yaw])=>{
      const u=(x-a)*Math.cos(yaw)-(z-b)*Math.sin(yaw);
      const v=(x-a)*Math.sin(yaw)+(z-b)*Math.cos(yaw);
      return Math.abs(u)<w/2+.45 && Math.abs(v)<d/2+.45;
    });
  }
  for(const lot of vacant){
    const key=lot.lot, L=K.lots[key],p=L.empty.position;
    assert.equal(L.sign,null,key+' hanging sign');
    assert.equal(L.lods.length,low?1:2);
    assert.equal(L.colliders.length,1,key+' filled footprint');
    const side=key[0]==='L'?-1:1,yaw=-Math.PI/2*side;
    assert(hillLot({side,n:+key.slice(1),z:lot.lz,w:lot.w,d:lot.d,lx:lot.lx,
      x:lot.lx,wz:lot.lz,y:lot.doorY-p.y,yaw,addBox:(...a)=>boxes.push(a),
      addCirc:()=>assert.fail('unneeded prop'),LOTS_MAP:map}));
    for(const lod of L.lods){
      assert.equal(lod.children.length,1);
      const mesh=lod.children[0],g=mesh.geometry;
      assert(g.index.count/3<(low||lod.name.endsWith('LOD1')?1650:4400),key+' triangle budget');
      for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
      lod.updateMatrixWorld(true);
      for(const frac of [-.46,-.21,0,.21,.46])for(const y of [.12,1.4,2.31]){
        const dx=lot.doorW*frac;
        const ray=new THREE.Raycaster(new THREE.Vector3(p.x+dx,p.y+y+dx*L.profile.slope,p.z+1),
          new THREE.Vector3(0,0,-1),0,1.04);
        assert(ray.intersectObject(mesh).length>0,key+' open on '+[frac,y]);
      }
    }
    const x=lot.lx-side*p.z,z=lot.lz+side*p.x;
    for(let i=-5;i<=5;i++){
      const lz=z+lot.doorW*i/10;
      assert(blocked(x,lz),key+' player enters');
      assert(!blocked(x-side*1.2,lz),key+' blocked approach');
    }
    assert(Math.abs(map.at(-1).z-boxes.at(-1)[1])<.002,key+' map and collider alignment');
  }
  assert.equal(boxes.length,14);
  for(let lz=-202;lz<=-129;lz+=.20){
    for(const x of [-1,0,6,12,13])assert(!blocked(x,lz),'Hill Street paving '+[x,lz]);
  }
}

for(const low of [true,false])test('both jambs clear a rising street without accumulating elevation, low='+low,async()=>{
  const K=await loadHill(low);
  HILL_PLACES.length=0;
  const homes=Object.entries(K.lots).filter(([k,l])=>l.home&&/^[LR](?:[6-9]|1[0-2])$/.test(k));
  assert.equal(homes.length,14);
  for(const [i,[key]] of homes.entries()){
    const yaw=key[0]==='L'?Math.PI/2:-Math.PI/2;
    HILL_PLACES.push({key,m:new THREE.Matrix4().makeRotationY(yaw).setPosition(i*16,4,0)});
  }
  const road=(x,z)=>5.186+.11*z+.019*Math.max(0,z)**2;
  for(let run=0;run<2;run++){
    const group=buildHill(road,()=>-3);
    for(const {key,m} of HILL_PLACES){
      const {empty,profile}=K.lots[key],p=empty.position;
      const fitted=group.getObjectByName('hill_'+key);
      assert.equal(m.elements[13],4,key+' source matrix changed');
      assert.equal(m.elements[12],fitted.position.x);
      let least=Infinity;
      for(const side of [-1,0,1]){
        const q=p.clone();q.x+=side*(profile.opening+.1)/2;q.z+=.34;q.applyMatrix4(m);
        least=Math.min(least,fitted.position.y+p.y-road(q.x,q.z));
      }
      assert.ok(Math.abs(least-.06)<1e-5,key+' lip '+least);
      // The new base reaches the underlying slope while the original
      // authored house geometry and every triangle remain reusable.
      const base=K.lots[key].lods[0].children[0],old=base.geometry.attributes.position;
      const expected=old.count;
      let floor=Infinity,count;
      if(low){
        const merged=group.getObjectByName('hill_street_merged_solid'),p=merged.geometry.attributes.position;
        const [,start,n]=group.userData.editRanges['hill_'+key].find(r=>r[0]===merged.name);
        count=n;for(let j=start;j<start+n;j++)floor=Math.min(floor,p.getY(j));
      }else{
        const mesh=fitted.getObjectByName('hill_'+key+'_LOD0_solid'),p=mesh.geometry.attributes.position;
        count=p.count;for(let j=0;j<count;j++)floor=Math.min(floor,p.getY(j)+fitted.position.y+mesh.position.y);
      }
      assert.equal(count,expected,key+' base uses same vertex count');
      assert.ok(floor<=-3.23,key+' foundation gap '+floor);
    }
  }
});

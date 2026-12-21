import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const F=await import('../js/island/foot.js');
const {WORKS_Y, GALLOWS_SPUR, gallowsGrade, gallowsSurface}=await import('../js/island/gallowsLookout.js');
const {RUM_WORKS}=await import('../js/island/moneyMakers/config.js');
const {GEO_LABELS}=await import('../js/islandGeography.js');
F.buildInland(new Proxy({}, {get:()=>[0,0,1,1]}),true,[]);

function walk(points,limit=.55) {
  assert.ok(points.length>1);
  for(let i=1;i<points.length;i++) {
    const [a,b]=points[i-1], [u,v]=points[i], len=Math.hypot(u-a,v-b);
    const n=Math.max(1,Math.ceil(len*5));
    let last=F.Htri(a,b);
    for(let j=0;j<=n;j++){
      const x=a+(u-a)*j/n,z=b+(v-b)*j/n,y=F.Htri(x,z);
      assert.equal(F.hitCollider(x,z,.45),false,'blocked at '+[x,z]);
      assert.equal(F.waterAt(x,z),null,'submerged at '+[x,z]);
      assert.ok(Math.abs(y-last)<limit*len/n+1e-5,'grade at '+[x,z]);
      last=y;
    }
  }
}
test('Gallows is the dry lowland floor including both sides of the still house',()=>{
  assert.equal(WORKS_Y,20);
  for(let x=82;x<=140;x+=1.5)for(let z=-344;z<=-296;z+=1.5){
    assert.equal(F.Htri(x,z),20); assert.equal(F.H(x,z),20);
    assert.equal(F.areaDeckAt(x,z),null); assert.equal(F.waterAt(x,z),null);
  }
  const anchor=F.FOOT_POIS.find(q=>q.id==='gallows');
  assert.deepEqual([anchor.x,anchor.z,anchor.y,anchor.label],[110,-320,20,'Gallows Rum Works']);
  for(const id of ['rum_works','mossbeard','sunken_ruins']) assert.ok(GEO_LABELS.some(p=>p.id===id));
  assert.ok(!GEO_LABELS.some(p=>p.name==='GALLOWS RIDGE'));
});
test('both approaches, still, shutter lamp, cargo aisle and page clear a walking capsule',()=>{
  const paths=F.MAP_PATHS();
  walk(paths.A.filter(([x,z])=>x>30&&x<190&&z< -278),.40);
  assert.deepEqual(paths.areas.find(p=>p.id==='gallows_signal_path').pts.at(-1),[RUM_WORKS.x,RUM_WORKS.z]);
  walk(GALLOWS_SPUR,0);walk([[110,-320],[107,-320]],0);
  walk([[119.2,-319],[119.2,-307]],0);
  walk([[110.5,-327],[110,-329],[120,-342]],0);
  assert.ok(gallowsSurface(110,-324)[0]>.82);
});
test('patrol basin, temple and surrounding lands keep their own heights',()=>{
  for(const p of [[206,-244],[198,-247],[211,-251],[216,-237],[203,-232],[12,-150],[105,-430],[45,-454]]){
    assert.equal(gallowsGrade(...p,39),39);
    assert.deepEqual(gallowsSurface(...p,1),[0,0]);
  }
  assert.equal(F.H(45,-454),30);
});
test('trailhead, captain, outpost shard, trap gates, high ledge and moss chest remain reachable',()=>{
  walk([[4.7,-395.9],[8,-391.6]]);
  for(const x of [5.88,6.05,6.2])walk([[4.7,-395.9],[x,-391.45],[x,-386.5],[4,-386.5]]);
  walk(F.MAP_PATHS().areas.find(p=>p.id==='jungle_trail').pts);
  walk([[45,-435],[45,-467]]);
  walk([[61,-441],[61.5,-468]]);
  walk([[52,-479],[44,-482]]);
  walk([[18,-435],[18,-436]]);
  walk([[70,-446],[70,-455]]);
});

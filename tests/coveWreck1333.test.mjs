import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
const low=process.env.TOP_HIGH!=='1';
const {walk,F,T,scene,floor}=fixture(low);
const at=(s,u=0)=>[298.5+(u-s)*Math.SQRT1_2,263.5+(s+u)*Math.SQRT1_2];
test('Smugglers wreck marker and original hull exclusion remain; pier has continuous authored support',()=>{
 const p=F.FOOT_POIS.find(p=>p.id==='cove');
 assert.deepEqual([p.x,p.z],[254,306]);
 const hull=F.MAP_BOXES().find(q=>q.x===254&&q.z===306);
 assert.ok(hull);assert.equal(hull.hx,4.5);assert.equal(hull.hz,13);
 for(const u of [-1.5,0,1.5]){
  for(let s=.1;s<=37.9;s+=.1)assert.equal(F.coveDeckAt(...at(s,u)),1.34);
  for(const s of [-.04])assert.ok(Math.abs(F.H(...at(s,u))-1.34)<F.FOOT_SWIM.step);
 }
 for(const [s,u] of [[38.1,0],[5,1.9],[5,-1.9],[-.2,0]])assert.equal(F.coveDeckAt(...at(s,u)),null);
});
test('Actual walker crosses dry beach to pier and returns along each lane',()=>{
 for(const u of [-1.1,0,1.1]){
  const r=walk([at(-1,u),at(3,u),at(18,u),at(37.6,u),at(18,u),at(3,u),at(-1,u)],60);
  console.log('walk',u,r.marks.map(q=>[q.n,Math.round(q.actual[2]*1000)/1000]),r.err);
  assert.ok(r.marks.every(m=>m.n<3600));
  assert.ok(r.marks.slice(0,-1).every(m=>Math.abs(m.actual[2]-1.34)<.07));
  assert.equal(r.count,0,JSON.stringify(r.err));
 }
});
test('Cove art geometry count, piece IDs and exact visible floor ray',()=>{
 const g=scene.getObjectByName('foot_pois');
 const items=g.userData.kitItems;
 const inside=q=>q.box.min.x<324&&q.box.max.x>230&&q.box.min.z<335&&q.box.max.z>240;
 const picked=[...items.values()].filter(inside);
 console.log('COVE items',picked.length,'triangles',picked.reduce((n,q)=>n+q.ranges.reduce((s,[m,a,k])=>s+k/3,0),0),'first keys',picked.slice(0,15).map(q=>q.key),'last',picked.slice(-8).map(q=>q.key));
 const ray=new T.Raycaster();ray.near=0;ray.far=.24;ray.ray.direction.set(0,-1,0);
 for(const s of [.25,3,10,18,28,37.7])for(const u of [-1.35,0,1.35]){
  const [x,z]=at(s,u);ray.ray.origin.set(x,1.55,z);
  const hits=ray.intersectObject(g,true);assert.ok(hits.some(h=>Math.abs(h.point.y-1.34)<.04),JSON.stringify({s,u,hits:hits.slice(0,3).map(h=>h.point.y)}));
 }
});
test('Existing Build Mode art and obstacle IDs persist; underwater contact remains seabed',()=>{
 const g=scene.getObjectByName('foot_pois'),items=g.userData.kitItems;
 for(let i=low?229:311;i<=(low?319:401);i++)assert.ok(items.has('p'+i),'prior Cove selection '+i);
 const ids=F.obstacleIds();
 for(const id of ['ob_c_28p_22q','ob_c_27k_253','ob_b_1yk_2d0'])assert.ok(ids.has(id),'saved collider '+id);
 assert.deepEqual(F.obstacleShape(ids.get('ob_c_28p_22q')),{s:'cyl',x:294.55,z:258.66,r:2.29});
 const p=at(30);floor.setLayer(-.4);
 try{
  assert.equal(F.coveDeckAt(...p),null);
  assert.ok(floor.groundAt(...p)<1.0);
 }finally{floor.setLayer(null);}
 F.applyAdminColliders({'!cdel_ob_c_28p_22q':{d:1}});
 try{assert.equal(ids.get('ob_c_28p_22q').sup,true);}finally{F.applyAdminColliders({});}
});

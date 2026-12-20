import {test} from 'node:test';
import assert from 'node:assert/strict';
// Match the island tests even on a fresh checkout with no npm dependencies.
await import('../tools/roundabout_blender/node/reg.mjs');
const THREE = await import('three');
const {Kit} = await import('../js/island/kit.js');
const {t2w} = await import('../js/island/coast.js');
const {crownPlan,buildCrownStair} = await import('../js/island/crownStair.js');

const plan=crownPlan({lx:40.07,lz:-185.40},{lx:12,lz:-206,y:20.1},9.2,2.4);
const [x,z]=t2w(...plan.path[0]), [tx,tz]=t2w(...plan.path[1]);
const dx=(tx-x)/plan.crest,dz=(tz-z)/plan.crest;
const at=(s,o)=>[x+dx*s-dz*o,z+dz*s+dx*o];

function room(low){
  const k=new Kit(),boxes=[],decks=[];
  buildCrownStair({k,T:t2w,H:()=>8,low,addBox:(...v)=>boxes.push(v),addDeck:d=>decks.push(d)},plan);
  assert.deepEqual([...k.b.keys()],['toon']);
  assert.equal(k.out.length,0);
  const meshes=k.b.get('toon').map(g=>new THREE.Mesh(g,new THREE.MeshBasicMaterial()));
  const triangles=meshes.reduce((n,o)=>n+o.geometry.attributes.position.count/3,0);
  for(const {geometry:g} of meshes){
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    const normal=g.attributes.normal;
    for(let i=0;i<normal.count;i+=3)assert.ok(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.95,'zero-area face');
  }
  return {meshes,boxes,decks,triangles};
}

test('the same playable geometry serves both levels of detail and joins the existing stone batches',()=>{
  const full=room(false),low=room(true);
  assert.deepEqual(low.boxes,full.boxes);
  assert.deepEqual(low.decks,full.decks);
  assert.ok(full.triangles<6800&&low.triangles<full.triangles*.8);
  assert.ok(full.meshes.length<=3 && full.boxes.length<10);
  console.log('triangles',full.triangles,'low',low.triangles,'collision boxes',full.boxes.length);
});

test('visible tread tops, both shoulders and level landings agree with the walk profile',()=>{
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for(const low of [false,true]){
    const {meshes}=room(low);
    function probe(s,o,expected,margin=.019){
      const [px,pz]=at(s,o);
      ray.ray.origin.set(px,42,pz);
      const hit=ray.intersectObjects(meshes,false)[0];
      assert.ok(hit,'missing face at '+JSON.stringify([s,o]));
      assert.ok(Math.abs(hit.point.y-expected)<margin,JSON.stringify({s,o,top:hit.point.y,expected}));
    }
    for(const o of [-2.18,-1.4,0,1.4,2.18]){
      for(const [i,[a,b]] of plan.flights.entries()){
        const last=i?plan.flights[i-1][1]:0;
        probe(last+(a-last)*.487,o,plan.yAt(a),.04);
        for(let j=0;j<plan.count;j++){
          const s=a+(j+.5)*(b-a)/plan.count;
          probe(s,o,plan.yAt(s));
        }
      }
      for(const fraction of [.1,.4,.85])probe(plan.crest+fraction*(plan.edge(o)-plan.crest),o,20.1,.03);
    }
  }
});

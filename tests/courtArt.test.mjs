import test from 'node:test';
import assert from 'node:assert/strict';
await import('../tools/roundabout_blender/node/reg.mjs');
const T=await import('three');
const { Kit }=await import('../js/island/kit.js');
const { default:hill, CLIMB:C, RB2 }=await import('../js/island/areas/hillRound.js');
const { buildCottageClimb }=await import('../js/island/cottageClimb.js');
const { buildCourtDetails }=await import('../js/island/compassCourt.js');
const noop=()=>{};
// Registration derives tread count, rise and final crossfall from the hillside.
hill.register({H:()=>6.333,AREA_DECKS:[],INTERACT:[],addDeck:noop,addBox:noop,addCirc:noop,poi:noop,addHighBridge:noop,collidersOff:()=>0});
const { pirateSkull }=await import('../js/island/crownStair.js');

test('silhouette retains negative eye and stitch detail on the correct face',()=>{
  let area=0;
  const faces=[];
  pirateSkull({tri(a,b,c){
    const f=new T.Triangle(...[a,b,c].map(p=>new T.Vector3(...p)));
    assert.ok(f.getNormal(new T.Vector3()).z>.99);
    area+=f.getArea();
    faces.push(f);
  }},(u,v)=>[u,v,0]);
  assert.ok(Math.abs(area-320815/(798*798))<.022);
  const at=(x,y)=>faces.some(f=>f.containsPoint(new T.Vector3((x-396)/798,(399-y)/798,0)));
  assert.ok(at(378,316)&&at(396,455)&&at(395,662));
  assert.ok(!at(277,313)&&!at(493,314)&&!at(385,685));
});

test('climb starts level and drops smoothly on the first half tread',()=>{
  assert.equal(C.walk(0),C.y0);
  for(let i=0;i<=16;i++){
    const s=C.d*i/32;
    assert.ok(Math.abs(C.walk(s)-(C.y0-C.rise*i/16))<1e-6);
  }
});

for(const low of [false,true])test('five ray lanes over every cottage stair, '+(low?'Low':'High'),()=>{
  const k=new Kit();
  buildCottageClimb({k,C,H:()=>4,low});
  const meshes=k.b.get('toon').map(g=>new T.Mesh(g,new T.MeshBasicMaterial()));
  const ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0),0,2);
  for(let i=0;i<C.n;i++)for(const o of [-1.96,-.75,0,.75,1.96]){
    const s=C.d*(i+.5), [x,z]=C.side(s,o), y=C.walkO(s,o);
    ray.ray.origin.set(x,y+1,z);
    const hit=ray.intersectObjects(meshes,false)[0];
    assert.ok(hit && Math.abs(hit.point.y-y)<.02,'tread '+i+' offset '+o);
  }
  const a=new Kit();
  buildCourtDetails(a,low,RB2,C,1.4,[[-437,-72.7],[-431,-72.7]]);
  const counts=[];
  for(const kit of [k,a]){
    assert.deepEqual([...kit.b.keys()],['toon']);
    let count=0;
    for(const g of kit.b.get('toon')){
      const {position:p,normal:n}=g.attributes;
      assert.ok(p.array.every(Number.isFinite));
      count+=p.count/3;
      for(let i=0;i<n.count;i+=3)assert.ok(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.95);
    }
    counts.push(count);
  }
  console.log({low,climb:counts[0],court:counts[1]});
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const THREE=await import('three');
const { Kit }=await import('../js/island/kit.js');
const { default:fort }=await import('../js/island/areas/fort.js');
const { buildCastleAscent, buildCastleApron }=await import('../js/island/castleAscent.js');
const H=()=>19;
const decks=[], noop=()=>{};
fort.register({H,addDeck:d=>decks.push(d),INTERACT:[],addBox:noop,addCirc:noop,poi:noop,addHighBridge:noop});
const approach=['fort_stair_1','fort_landing','fort_stair_2'].map(id=>decks.find(d=>d.id===id));
function surface(low) {
  const kit=new Kit();
  buildCastleAscent(kit,H,low,approach);
  buildCastleApron(kit,low,{x0:-436,x1:-431,z0:-72.1,z1:-63.6},20.1);
  assert.deepEqual([...kit.b.keys()],['toon']);
  assert.equal(kit.out.length,0);
  const mat=new THREE.MeshBasicMaterial({vertexColors:true});
  const meshes=kit.b.get('toon').map(g=>new THREE.Mesh(g,mat));
  const triangles=meshes.reduce((total,m)=>total+m.geometry.attributes.position.count/3,0);
  for(const {geometry:g} of meshes){
    for(const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
    const n=g.attributes.normal;
    for(let i=0;i<n.count;i+=3)
      assert.ok(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.95,'degenerate stair triangle');
  }
  return {meshes,triangles};
}

test('both versions share the environment material and the far castle stays in budget',()=>{
  const high=surface(false),low=surface(true);
  const mat=new THREE.MeshBasicMaterial();
  const distant=fort.buildFar({MATS:{toon:mat},OUT:{plain:mat}});
  const far=[];distant.traverse(m=>{if(m.isMesh)far.push(m)});
  assert.equal(far.length,1);
  const farCount=far[0].geometry.attributes.position.count/3;
  console.log('Upper route triangles',high.triangles,'low',low.triangles,'whole far fort',farCount);
  assert.ok(high.triangles<10500 && low.triangles<6000 && low.triangles<high.triangles*.7);
  assert.ok(farCount<=340);
});

for(const low of [false,true])test('visible tread centers, landing and apron follow the registered decks on '+(low?'Low':'High'),()=>{
  const {meshes}=surface(low);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  function check(x,z,y,max=.04){
    ray.ray.origin.set(x,50,z);
    const hit=ray.intersectObjects(meshes,false)[0];
    assert.ok(hit,'open floor '+x+' '+z);
    assert.ok(Math.abs(hit.point.y-y)<max,JSON.stringify({x,z,y,visible:hit.point.y}));
  }
  for(const offset of [-1.78,-1.2,0,1.2,1.78]){
    for(const d of [approach[0],approach[2]]){
      d.prof.forEach((y,i)=>{
        const s=d.hl*((i+.5)*2/d.prof.length-1);
        check(d.x+(d.yaw?s:offset),d.z+(d.yaw?offset:s),y);
      });
    }
    for(const dz of [-1.78,-.7,0,.7,1.78])check(-434+offset,-44+dz,31);
    for(const z of [-71.8,-68,-65.04,-63.67])check(-434+offset,z,20.1);
  }
});

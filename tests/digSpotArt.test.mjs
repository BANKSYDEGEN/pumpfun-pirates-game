import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const T=await import('three');
const {createDigSite,digRise,excavation}=await import('../js/island/digSpotArt.js');
const {activeDigs}=await import('../js/island/digSpots.js');
const material=new T.MeshStandardMaterial({vertexColors:true});
material.name='Island ground';
const grid={G:4,CH:8,X0:-16,Z0:-16};
function beach(h){
  const g=new T.BufferGeometry();
  const attr=(name,a,n)=>g.setAttribute(name,new T.Float32BufferAttribute(a,n));
  const corners=[[-6,-6],[-6,6],[6,-6],[6,6]];
  attr('position',corners.flatMap(([x,z])=>[x,h+x*.17+z*.06,z]),3);
  attr('color',corners.flatMap(([x,z])=>[.4+x*.02,.52+z*.03,.27]),3);
  attr('aW0',corners.flatMap(([x])=>[.5+x*.08,.5-x*.08,0,0]),4);
  attr('aW1',Array(16).fill(0),4);
  g.setIndex([0,1,2,1,3,2]);g.computeVertexNormals();
  return g;
}
const fail=()=>{throw Error('Unexpected fallback on a loaded beach')};
const site=(low,mesh)=>createDigSite({id:'dig4',x:0,z:0,y:3},material,low,[{ci:0,cj:0,mesh}],grid,fail,fail);
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b);
for(const low of [false,true]){
  test('deformation stays registered to the beach and follows terrain replacement, low='+low,()=>{
    const mesh=new T.Mesh(beach(3),material),d=site(low,mesh);
    const sand=d.sand,g=sand.mesh.geometry;
    assert.equal(d.grp.children.length,1);
    assert.equal(sand.mesh.material,mesh.material);
    assert.equal(sand.mesh.position.length(),0);
    const {position:p,color:c,aW0:w,normal:n}=g.attributes;
    const original=p.array.slice();
    const snapshot=mesh.geometry.attributes.position.array.slice();
    assert.ok(p.count<1600);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      close(c.getX(i),.4+x*.02);close(c.getY(i),.52+z*.03);
      close(w.getX(i),.5+x*.08);close(w.getY(i),.5-x*.08);
      assert.ok(n.getY(i)>0);
      if(x*x+z*z<3)close(p.getY(i),3+x*.17+z*.06+digRise(x,z,sand.seed,0)+.012);
      if(x*x+z*z>6.4)assert.ok(p.getY(i)<3+x*.17+z*.06);
    }
    d.show(.5,{x:0,z:2});
    for(let i=0;i<p.count;i++){
      close(original[3*i],p.getX(i));close(original[3*i+2],p.getZ(i));
    }
    assert.deepEqual(mesh.geometry.attributes.position.array,snapshot);
    d.show(-1);assert.deepEqual(original,p.array);
    const version=p.version;d.show(-1);assert.equal(p.version,version);
    mesh.geometry=beach(3.25);d.show(-1);
    close(sand.center,3.25);close(p.getY(0),original[1]+.25);
  });
  test('one shared model with independent lid, stable bearing and a complete rearm, low='+low,()=>{
    const d=site(low,new T.Mesh(beach(2),material)),d2=site(low,new T.Mesh(beach(2),material));
    d.show(.1,{x:-1.6,z:1.3});
    const chest=d.grp.getObjectByName('buried coffer'),lid=chest.getObjectByName('coffer hinge'),q=chest.quaternion.clone();
    assert.equal(chest.visible,false);
    assert.ok(chest.localToWorld(new T.Vector3(0,0,1)).sub(chest.position).normalize().dot(new T.Vector3(-1.6,0,1.3).normalize())>.97);
    let y=chest.position.y,angle=0;
    for(let i=7;i<=145;i++){
      d.show(i/60,{x:1,z:-2});
      assert.ok(chest.quaternion.angleTo(q)<.001);
      assert.ok(Math.abs(y-chest.position.y)<.055);
      assert.ok(Math.abs(angle-lid.rotation.x)<.10);
      if(i<=95)close(lid.rotation.x,0);
      if(i===90)assert.ok(chest.visible);
      y=chest.position.y;angle=lid.rotation.x;
    }
    assert.ok(angle< -1.75&&angle> -1.9);
    const v=d.sand.mesh.geometry.attributes.position.version;
    d.show(7);assert.equal(d.sand.mesh.geometry.attributes.position.version,v);
    d2.show(.4,{x:1,z:0});
    const other=d2.grp.getObjectByName('coffer hinge');
    assert.equal(other.children[0].geometry,lid.children[0].geometry);
    close(other.rotation.x,0);assert.notEqual(other,lid);
    d.show(-1);assert.ok(!chest.visible);close(d.sand.cut,0);
    d.show(1.56,{x:2,z:0});assert.ok(chest.visible);close(lid.rotation.x,0);
    assert.ok(q.angleTo(chest.quaternion)>1);
    let calls=0,tris=0;
    chest.traverse(o=>{
      if(!o.isMesh)return;
      calls++;const g=o.geometry;tris+=g.index.count/3;
      for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
      assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    });
    assert.ok(calls<=7);assert.ok(tris<(low?12500:26000));
  });
}
test('every registered mound fits inside its prompt and settles at shovel contacts',()=>{
  for(const s of activeDigs()){
    const seed=s.n*.813;
    assert.ok(digRise(0,0,seed,0)>.6);
    for(let a=0;a<6.28;a+=.13){
      const x=Math.cos(a),z=Math.sin(a);
      close(digRise(2.5*x,2.5*z,seed,0),0);close(digRise(2.5*x,2.5*z,seed,1),0);
    }
  }
  close(excavation(.4),0);close(excavation(.79),.38);close(excavation(1.03),.38);close(excavation(1.54),1);
});

import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
globalThis.location={search:'?coast=1'};
const { newBody, placeBody, stepBody } = await import('../js/onfoot/physics.js');
const F=await import('../js/island/foot.js');
const {SKULL_FOOTPATH}=await import('../js/island/skullApproach.js');
const {G,X0,Z0,NX,NZ,CH,IDX,base,cell}=F.TERRAIN;
const atlas=new Proxy({}, {get:()=>[0,0,1,1]});
const torches=[],flames=[];
F.buildStreet(atlas,true,flames);F.buildInland(atlas,true,flames,torches);F.buildCoast(atlas,true,flames,false);
const join=F.SKULL_FISH_LINK.findIndex(p=>p[0]===SKULL_FOOTPATH.pts[0][0]&&p[1]===SKULL_FOOTPATH.pts[0][1]);
const P=F.SKULL_FISH_LINK.slice(join);
function original(x,z){
  const i=Math.floor((x-X0)/G),j=Math.floor((z-Z0)/G),
    u=(x-X0)/G-i,v=(z-Z0)/G-j;
  return (base(IDX(i,j))*(1-u)+base(IDX(i+1,j))*u)*(1-v)+
    (base(IDX(i,j+1))*(1-u)+base(IDX(i+1,j+1))*u)*v;
}
function sample(path,off=0,spacing=.25){
  let pts=[];
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz),n=Math.ceil(L/spacing);
    for(let j=0;j<n;j++)pts.push([ax+dx*j/n+dz/L*off,az+dz*j/n-dx/L*off]);
  }
  pts.push(path.at(-1));return pts;
}
test('repaired Yellow tread keeps original route and smooths scarp and cross-slope',()=>{
  assert.ok(join>=0);assert.deepEqual(P.at(-1),[-120,-40]);
  let oldG=0,newG=0,oldCross=0,newCross=0;
  const pts=sample(P,0),width=2.5;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
    const [x,z]=b;
    oldG=Math.max(oldG,Math.abs(original(...a)-original(...b))/d);
    newG=Math.max(newG,Math.abs(F.H(...a)-F.H(...b))/d);
    for(const s of [-1,1]){
      const u=x+dz/d*width*s,v=z-dx/d*width*s;
      oldCross=Math.max(oldCross,Math.abs(original(u,v)-original(x,z))/width);
      newCross=Math.max(newCross,Math.abs(F.H(u,v)-F.H(x,z))/width);
    }
  }
  console.log('maximum center grades old/new',oldG,newG,'cross old/new',oldCross,newCross);
  assert.ok(newG<.70&&newG<oldG*.7);assert.ok(newCross<.25&&newCross<oldCross*.25);
  for(const [x,z] of [[90,180],[90,188],[90,250],[-205,-63],[-120,-40],[232,252]])assert.equal(F.H(x,z),original(x,z));
  const [a,b]=P[0];assert.ok(Math.abs(F.H(a,b)-original(a,b))<.40,'cave junction maintains original height');
});
test('actual walk physics remains dry and grounded along new tread both directions',()=>{
  const world={ground:(x,z)=>F.areaDeckAt(x,z)??F.H(x,z),water:F.waterAt,layer:F.setLayer};
  let n=0,max=0,blocked=[];
  for(const off of [-1.4,0,1.4]){
    const pts=sample(P,off,.085);
    for(const route of [pts,pts.toReversed()]){
      const body=newBody();placeBody(body,world,...route[0]);let prev=route[0];
      for(const p of route){
        const y=world.ground(...p),d=Math.hypot(p[0]-prev[0],p[1]-prev[1]);
        if(d>1e-4&&d<.13)max=Math.max(max,Math.abs(y-world.ground(...prev))/d);
        F.setLayer(y);if(F.hitCollider(...p))blocked.push(p);
        stepBody(body,world,...p,1/60,5.2);
        assert.ok(!body.air&&!body.swim,'footing lost at '+p);
        prev=p;n++;
      }
    }
  }
  F.setLayer(null);console.log('grounded walk samples',n,'max grade',max,'blocked',blocked.length,blocked.slice(0,3));
  assert.ok(max<F.WALK_RULES.slope);assert.equal(blocked.length,0);
});
test('High and compact terrain match path walking height at the tread and torch footprints',()=>{
  const ray=new T.Raycaster(),mat=new T.MeshBasicMaterial({side:T.DoubleSide}),up=new T.Vector3(0,-1,0);
  for(const step of [1,2]){
    const meshes=new Map();let max=0,n=0;
    for(const [x,z] of [-1.4,0,1.4].flatMap(off=>sample(P,off,1))){
      const ci=Math.floor((x-X0)/(G*CH)),cj=Math.floor((z-Z0)/(G*CH)),key=ci+','+cj;
      if(!meshes.has(key))meshes.set(key,new T.Mesh(F.chunkGeo(ci,cj,step),mat));
      ray.set(new T.Vector3(x,1000,z),up);
      const hit=ray.intersectObject(meshes.get(key))[0];
      assert.ok(hit,'missing terrain at '+[x,z]);max=Math.max(max,Math.abs(hit.point.y-F.H(x,z)));n++;
    }
    console.log('actual terrain/walk probes',step,n,max);
    assert.ok(max<.22,'geometry and walk height diverge');
    for(const q of torches){
      const {x,z}=q,ci=Math.floor((x-X0)/(G*CH)),cj=Math.floor((z-Z0)/(G*CH)),key=ci+','+cj;
      if(!meshes.has(key))meshes.set(key,new T.Mesh(F.chunkGeo(ci,cj,step),mat));
      ray.set(new T.Vector3(x,1000,z),up);
      assert.ok(ray.intersectObject(meshes.get(key))[0], 'torch '+[x,z]);
    }
    for(const m of meshes.values())m.geometry.dispose();
  }
  mat.dispose();
  assert.ok(torches.length>11,'all terrain-bound posts now follow their streamed support');
  assert.equal(new Set(torches.map(t=>t.flame)).size,torches.length);
  for(const [x,z] of [[13,475.4],[172,385.5]])assert.ok(torches.some(q=>q.x===x&&q.z===z),'original portal torch slot retained');
  assert.ok(torches.some(q=>q.pieces.some(key=>key.startsWith('thorn_lamp_'))),'Thornwatch posts tracked too');
});
test('owner height deltas are still measured from original terrain, reset returns repaired authored walk',()=>{
  let chosen;
  for(let z=0;z<60&&!chosen;z+=4)for(let x=-20;x<40;x+=4){
    const q=IDX(...cell(x,z));if(Math.abs(F.H(x,z)-base(q))>1){chosen=[x,z,q];break;}
  }
  assert.ok(chosen);const [x,z,q]=chosen,old=base(q),repaired=F.H(x,z);
  F.TERRAIN.set([[q,1.25]]);assert.ok(Math.abs(F.H(x,z)-(old+1.25))<.001);
  F.TERRAIN.set([[q,0]]);assert.ok(Math.abs(F.H(x,z)-repaired)<.001);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './helpers/threeRegister.mjs';
const T=await import('three');
const {TOWERS,RISE,towerHit,inWorld}=await import('../js/island/areas/roostSite.js');
const {buildTower,rooks}=await import('../js/island/areas/roost.js');
const {disposeGuildHall}=await import('../js/island/guildFinish.js');

for(const t of TOWERS){
 const shot=(x,y,z,dx,dy,dz,max=1)=>{
  const [a,b]=inWorld(t,x,z);
  return towerHit([a,t.y+RISE+y,b],[t.s*dz,dy,-t.s*dx],0,max);
 };
 test(t.name+' shields the defenders but leaves firing windows and ground passages open',()=>{
  // Follow a segment through an open port, a post, the sill and the lintel.
  assert.equal(shot(0,1.53,-12,0,0,5),null);
  assert.equal(shot(0,1.53,-7,0,0,-5),null);
  for(const [x,h] of [[1.69,1.53],[0,.54],[0,2.58]]){
   const n=shot(x,h,-12,0,0,5);
   assert.ok(n>.55&&n<.8,'missing cover at '+x+' '+h);
   assert.ok(Math.abs(shot(x,h,-12,0,0,1,5)-5*n)<1e-5);
  }
  assert.equal(shot(1.69,1.53,-12,0,0,5,.3),null);
  assert.equal(shot(6,1.6-RISE,-12,0,0,24),null);
  assert.ok(shot(0,1.5-RISE,-12,0,0,24)<.5);
  assert.ok(shot(6,3,0,0,-5,0)>.59);
  assert.equal(shot(0,1.6,6,0,0,5)===null,false,'flag staff is solid');
  assert.equal(shot(.7,1.6,6,0,0,5),null);
 });
 test(t.name+' keeps all 90 treads, landing and gallery in each level of detail',()=>{
  let last=Infinity;
  for(const [low,far] of [[false,false],[true,false],[true,true]]){
   const root=buildTower(t,low,far);
   root.position.set(0,0,0);root.rotation.y=0;root.updateMatrixWorld(true);
   const stairs=root.getObjectByName(t.id+'_spiral_masonry');
   let count=0;
   root.traverse(o=>{
    if(!o.geometry)return;
    const g=o.geometry;
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    count+=(g.index?.count??g.attributes.position.count)/3;
   });
   assert.ok(count>3000&&count<last);last=count;
   const ray=new T.Raycaster();ray.far=.65;
   for(let i=0;i<90;i++){
    const a=(i+.5)*Math.PI/15,y=(i+1)*RISE/90;
    ray.set(new T.Vector3(Math.sin(a)*3.34,y+.5,Math.cos(a)*3.34),new T.Vector3(0,-1,0));
    assert.ok(ray.intersectObject(stairs).some(r=>Math.abs(r.point.y-y)<.02),'tread '+i);
   }
   const cabin=root.getObjectByName(t.id+'_gallery_masonry');
   for(const [x,z] of [[.81,3.43],[2.79,5.83],[0,6.62],[0,-7.15]]){
    ray.set(new T.Vector3(x,RISE+.4,z),new T.Vector3(0,-1,0));
    assert.ok(ray.intersectObject(cabin).some(h=>Math.abs(h.point.y-RISE)<.05),'floor at '+x+','+z);
   }
   disposeGuildHall(root);
  }
 });
}

test('tower streaming reuses the preview, releases artwork and preserves offline modules',()=>{
 const a=rooks[0],far=a.buildFar();
 const gen=a.buildSteps({low:true,farPreview:far});
 let step;
 for(let i=0;i<5000;i++){step=gen.next();if(step.done)break;}
 assert.ok(step.done);
 const loaded=step.value;assert.equal(loaded.far,far);
 const scene=new T.Group();scene.add(loaded.near,far);loaded.tick(1.7);
 loaded.onDispose();assert.equal(scene.children.length,0);
 for(const path of ['js/preloadList.js','sw.js']){
  const source=readFileSync(new URL('../'+path,import.meta.url),'utf8');
  for(const suffix of ['','Site','Tree','House','Deck','Spiral']){
   assert.equal(source.split('js/island/areas/roost'+suffix+'.js').length,2);
  }
 }
});

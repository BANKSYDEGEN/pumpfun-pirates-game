import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
const {crabSites,visualCrabSites,atPatch}=await import('../js/island/crabSites.js');
const {wildCrabs}=await import('../js/island/wildCrabs.js');
const {spans}=await import('../js/island/shoreLifeV9.js');
globalThis.location={search:'?coast=1'};
const FM=await import('../js/island/foot.js');
const moved=visualCrabSites.filter((v,i)=>v!==crabSites[i]);
const ground=(x,z)=>FM.H(...FM.CO.fromHarbor(x,z));
const blocked=(x,z)=>{FM.setLayer(ground(x,z));try{return FM.hitCollider(...FM.CO.fromHarbor(x,z),.4)}finally{FM.setLayer(null)}};
const matrix=new T.Matrix4(),vec=new T.Vector3();
test('legacy positions, IDs and pickup validation are byte-exact; only six visual sites change',()=>{
 assert.equal(createHash('sha256').update(JSON.stringify(crabSites)).digest('hex'),'31c23602e23cd6818ec67906045cc1752e61209dae58caa102e2925fa34a9fa2');
 assert.deepEqual(visualCrabSites.map(({slot,id})=>({slot,id})),crabSites.map(({slot,id})=>({slot,id})));
 assert.deepEqual(moved.map(s=>s.slot),['tide_137','tide_139','tide_141','tide_145','tide_147','tide_149']);
 for(const s of moved){const old=crabSites.find(x=>x.slot===s.slot);assert.ok(ground(old.x,old.z)<-10);assert.equal(atPatch(old,s),false);assert.equal(atPatch(old,old),true);}
});
for(const low of [true,false])test('six relocated visual crabs fit actual native coast and remain visible while walking, low='+low,()=>{
 for(const site of moved){
  const root=new T.Group(),wild=wildCrabs(root,{ground,blocked},{low});
  const player={x:site.x+2,y:site.y,z:site.z};
  let observed=0;
  for(let t=0;t<240;t++){
   wild.tick(1/60,player,true);
   const mesh=root.getObjectByName('wild_'+site.id);
   assert.ok(mesh?.visible);
   assert.ok(wild.visibleCount<=(low?6:14));
   let atSite=false;
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);vec.setFromMatrixPosition(matrix);
    if(Math.hypot(vec.x-site.x,vec.z-site.z)>2)continue;
    atSite=true;observed++;
    assert.ok(Math.abs(vec.y-ground(vec.x,vec.z)-.008)<1e-4);
    assert.ok(Math.hypot(vec.x-player.x,vec.z-player.z)>=.285+spans[site.id]/2);
    for(const [dx,dz]of [[0,0],[spans[site.id]*.46,0],[-spans[site.id]*.46,0],[0,spans[site.id]*.46],[0,-spans[site.id]*.46]])assert.ok(ground(vec.x+dx,vec.z+dz)>=.18&&!blocked(vec.x+dx,vec.z+dz));
   }
   assert.ok(atSite,site.slot);
  }
  assert.equal(observed,240);
  wild.tick(0,player,false);assert.equal(wild.visibleCount,0);
  assert.equal(wild.pick,undefined);
 }
});

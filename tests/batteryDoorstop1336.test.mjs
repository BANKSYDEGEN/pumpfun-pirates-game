import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
fakeDom({search:'?coast=1&plaza=2'});
globalThis.ProgressEvent??=class extends Event{constructor(t,o){super(t);Object.assign(this,o)}};
const F=await import('../js/island/foot.js'),{loadBattery}=await import('../js/island/plazaShops.js');
const root=new URL('../',import.meta.url);
function doorID(x,z){return 'ob_c_'+Math.round(x*10).toString(36)+'_'+Math.round(z*10).toString(36)}
test('both real battery GLB tiers omit only the two stone stops, including moved saved blocker replay',async()=>{
 T.DefaultLoadingManager.setURLModifier(u=>u.startsWith('http')?u:'http://local/'+u);
 const orig=fetch;globalThis.fetch=async r=>{const u=typeof r==='string'?r:r.url;assert.ok(u.startsWith('http://local/'));return new Response(readFileSync(new URL(u.slice(13),root)))};
 try{
  for(const low of [true,false]){
   const k=await loadBattery(low);assert.ok(k);
   for(const g of k.lods)for(const z of [-4.6,4.6]){
    const mesh=new T.Mesh(g);
    for(let dx=-.46;dx<=.46;dx+=.092)for(let dz=-.46;dz<=.46;dz+=.092){
     if(dx*dx+dz*dz>.45*.45)continue;
     const ray=new T.Raycaster(new T.Vector3(110.5+dx-160,4,z+dz-42),new T.Vector3(0,-1,0),0,1.3);
     assert.equal(ray.intersectObject(mesh).length,0,'no raised stone at '+[dx,dz,z]);
    }
   }
  }
 }finally{globalThis.fetch=orig;T.DefaultLoadingManager.setURLModifier(undefined);}
 const atlas=new Proxy({},{get:()=>[0,0,1,1]});
 for(const f of [F.buildStreet,F.buildInland,F.buildCoast])f(atlas,true,[]);
 const moved={};
 for(const z of [-4.6,4.6]){
   const [x,wz]=F.CO.t2w(110.5,z),id=doorID(x,wz);
   assert.ok(!F.obstacleIds().has(id),id);
   moved['!cmod_'+id]={s:'cyl',x:x+15,z:wz+15,r:1.2};
   F.setLayer(2.6);
   try{assert.equal(F.hitCollider(x,wz),false,'walk at original stop');}finally{F.setLayer(null)}
 }
 assert.equal(F.applyAdminColliders(moved).cols.length,0,'old saved moved stops must stay retired');
 F.applyAdminColliders({});
});

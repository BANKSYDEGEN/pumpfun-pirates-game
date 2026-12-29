import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
fakeDom({search:'?coast=1&plaza=2'});
const F=await import('../js/island/foot.js');
const {createOcean}=await import('../js/ocean.js');
const C=F.CO.SWIM_COVE, {NX,NZ,G,X0,Z0}=F.TERRAIN,w=G*(NX+1),h=G*(NZ+1);
const uv=(fn)=>{const a=fn(0,0),b=fn(1,0),c=fn(0,1);return new T.Matrix3().set((b[0]-a[0])/w,(c[0]-a[0])/w,(a[0]-X0+G/2)/w,(b[1]-a[1])/h,(c[1]-a[1])/h,(a[1]-Z0+G/2)/h,0,0,1)};
for(const quality of ['low','high','ultra'])test(quality+' mask uses actual Harbor/world transform, scoped to attached visible coast',()=>{
 const o=createOcean(quality),root=new T.Group(),g=new T.Group(),pool=F.coveWater({value:1},quality==='low');root.add(g);g.add(pool);
 const matrix=uv(F.CO.fromHarbor),original=[...Object.keys(o.uniforms)];o.bindCoast(root,matrix,F);
 assert.deepEqual(Object.keys(o.uniforms),original);
 const define=o.mesh.material.defines.SWIM_BASIN;
 const [cx,cz,sx,sz]=define.slice(5,-1).split(',').map(Number);
 for(let a=0;a<96;a++)for(const r of [0,.5,1,1.02,1.06,1.5,2]){
  const coords=F.CO.t2w(C.lx+C.ax*r*Math.cos(a),C.lz+C.az*r*Math.sin(a)),p=F.CO.toHarbor(...coords);
  const u=new T.Vector3(...[...p,1]).applyMatrix3(matrix);
  const sq=((u.x-cx)*sx)**2+((u.y-cz)*sz)**2;
  assert.ok(Math.abs(sq-r*r)<1e-5);assert.equal(sq<1.06,r<=1.02);
 }
 root.visible=false;o.mesh.onBeforeRender();assert.equal(o.uniforms.uHarbor.value,false);
 root.visible=true;o.mesh.onBeforeRender();assert.equal(o.uniforms.uHarbor.value,true);
 const before=o.mesh.material.version;o.bindCoast(root,matrix,F);assert.equal(o.mesh.material.version,before,'same binding should not recompile');
 g.remove(pool);o.bindCoast(root,matrix,F);assert.equal(o.mesh.material.defines.SWIM_BASIN,undefined);
 o.mesh.geometry.dispose();o.mesh.material.dispose();pool.geometry.dispose();pool.material.dispose();
});

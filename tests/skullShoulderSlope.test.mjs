import test from 'node:test';import assert from 'node:assert/strict';import {fixture}from'./helpers/bridgeFootFixture.mjs';
for(const low of [true,false])test('rear crown limestone forms a gradual connected walking shoulder '+(low?'Low':'High'),()=>{
 const {F,scene,T,walk}=fixture(low),shelf=scene.getObjectByName('skull_hillside');shelf.updateWorldMatrix(true,false);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 for(const x of [88,90,92]){let previous;for(let z=192;z<=208;z+=.5){
   ray.ray.origin.set(x,190,z);const hit=ray.intersectObject(shelf,false)[0];assert.ok(hit,`connected rear shelf at ${x},${z}`);
   const h=hit.point.y;if(previous!==undefined)assert.ok(Math.abs(h-previous)/.5<.78,`sharp shoulder at ${x},${z}`);previous=h;
 }
 // On the real saved crown the native shoulder is around 139m; the
 // tapered geometry reaches that level, rather than ending as a cliff.
 assert.ok(previous<F.SKULL.y+31,`rear tail not rooted at x=${x}`);}
 const route=[[90,230],[90,218],[90,210],[90,200],[90,193],[90,190],[90,186],[90,183]];
 const result=walk([...route,...route.slice(0,-1).reverse()],low?30:60);assert.equal(result.marks.length,14);assert.equal(result.err.length,0);
});

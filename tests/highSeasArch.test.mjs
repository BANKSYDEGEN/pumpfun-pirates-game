import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildDoubloon, raiseShell } from '../js/island/casinoArt.js';
import { lazyCasinoTables, setCasinoFootProbe } from '../js/island/casinoLazy.js';

for(const low of [false,true]){
  const label=low?'low':'high';
  test(label+' tier has a continuous arch, a clear aisle and no invalid vertices',()=>{
    const hall=buildDoubloon(low,()=>false);
    hall.updateMatrixWorld(true);
    const trim=hall.getObjectByName('Doubloon shell');
    for(const attr of Object.values(trim.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    const ray=new T.Raycaster();
    ray.far=3;
    for(const direction of [-1,1]){
      const at=(x,y)=>{
        ray.set(new T.Vector3(x,y,-6.95-direction*1.5),new T.Vector3(0,0,direction));
        return ray.intersectObject(trim,false).length;
      };
      for(let i=-14;i<=14;i++){
        const x=i*.4, h=4.69-1.51*(x/6)**2-.22*(x/6)**8;
        assert.equal(at(x,.92),0);
        assert.equal(at(x,2.68),0);
        assert.equal(at(x,h-.12),0);
        assert.ok(at(x,h+.21));
        assert.ok(at(x,5.82));
      }
      for(const x of [-3,0,3])assert.ok(at(x,6.74));
    }
  });
  test(label+' GLB keeps the same index layout and retires only the separated arch trim',async()=>{
    const url=new URL('../assets/island/casino_hall'+(low?'_low':'')+'.glb',import.meta.url);
    const data=Uint8Array.from(readFileSync(url));
    const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,'');
    scene.updateMatrixWorld(true);
    const root=scene.getObjectByName('casino_hall'),inv=root.matrixWorld.clone().invert();
    let removed=0;
    root.traverse(m=>{
      if(!m.isMesh)return;
      const matrix=inv.clone().multiply(m.matrixWorld),g=m.geometry;
      const original=g.index.array.slice();
      raiseShell(g,matrix);
      const updated=g.index.array.slice();
      assert.equal(updated.length,original.length);
      for(let j=0;j<original.length;j+=3){
        if(original[j]===updated[j]&&original[j+1]===updated[j+1]&&original[j+2]===updated[j+2])continue;
        for(let i=j;i<j+3;i++){
          assert.equal(updated[i],0);
          const v=new T.Vector3().fromBufferAttribute(g.attributes.position,original[i]).applyMatrix4(matrix);
          assert.ok(Math.abs(v.x)<6.75 && Math.abs(v.z+7)<.81 && v.y>1.77 && v.y<8.56);
        }
        removed++;
      }
      const attr=g.attributes.position;
      raiseShell(g,matrix);
      assert.strictEqual(g.attributes.position,attr);
      assert.deepEqual(g.index.array,updated);
    });
    assert.ok(removed>0);
  });
}

test('a failed table download stays retryable, with no live activity on the porch',async()=>{
  let tries=0;
  const K={low:true},hall=new T.Group(),warn=console.warn;
  const S=lazyCasinoTables(K,hall,async()=>{tries++;throw Error('test transfer failed')});
  setCasinoFootProbe(()=>null);
  try{
    assert.equal(K.allowLiveTables(),false);
    console.warn=()=>{};
    for(let i=1;i<=2;i++){
      assert.equal(await S.ensure(),false);
      assert.equal(tries,i);
      assert.equal(S.built,false);
      assert.equal(S.building,false);
      assert.equal(S.builtCount,0);
    }
  }finally{console.warn=warn;setCasinoFootProbe(null)}
});

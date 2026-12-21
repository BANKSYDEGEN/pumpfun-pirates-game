import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:'?coast=1'};
const FM=await import('../js/island/foot.js');
const {SUMMIT}=await import('../js/island/summit.js');
const {coastLayout}=await import('../js/dock/layout.js');
const {seaLife,freshwaterFishMesh}=await import('../js/seaLife.js');
const {freshwaterShoals}=await import('../js/island/riverWater.js');
const {DEEP_TREASURE_SITES}=await import('../js/dock/deepTreasure.js');
const layout=await coastLayout();
const ground=(x,z)=>FM.H(...layout.harborToFoot(x,z));
const islands={harborZone:{land:(x,z)=>ground(x,z)>-6},isFree:(x,z,r)=>!layout.shipCircles.some(c=>Math.hypot(c.x-x,c.z-z)<c.r+r+4)};
const tmp=new T.Matrix4(),v=new T.Vector3(),W={};
const mscale=m=>m.getMaxScaleOnAxis();

for(const [tier,pop,base] of [['low',40,5],['high',72,12],['ultra',100,22]])test('larger offshore fish have shallow, middle and deep schools near all wrecks; single draw '+tier,()=>{
  const scene=new T.Scene(),update=seaLife(scene,islands,()=>0,tier);
  const fish=scene.getObjectByName('sea_fish');
  const sh={...T.ShaderLib.phong,uniforms:{}};fish.material.onBeforeCompile(sh);
  const {width,data}=sh.uniforms.swimBones.value.image;
  const a=fish.geometry.attributes;
  const counts=[0,0,0];let biggest=0,total=0,samples=0;
  for(const site of DEEP_TREASURE_SITES){
    const [x,z]=layout.footToHarbor(site.x,site.z);
    const local=[0,0,0];
    for(let t=0;t<24;t+=3.7){
      update(t,{x,z},true,{camera:{x,y:-8,z},submerged:true,shoreGround:ground});
      assert.equal(scene.children.filter(m=>m.name==='sea_fish').length,1);
      assert.ok(fish.count<=pop+base&&fish.count>=pop*.7,tier+' population near '+site.id);
      for(let j=0;j<fish.count;j++){
        fish.getMatrixAt(j,tmp);v.setFromMatrixPosition(tmp);
        const category=-v.y<4.5?0:-v.y<8?1:2;local[category]++;counts[category]++;
        biggest=Math.max(biggest,mscale(tmp));total+=mscale(tmp);samples++;
        assert.ok(v.y>ground(v.x,v.z)+.25&&v.y<-.15,'actual bed center '+site.id);
        if(j%5)continue;
        // Actual animated fin/tail/nose positions, not just fish centers.
        for(let k=0;k<a.position.count;k+=Math.ceil(a.position.count/17)){
          v.fromBufferAttribute(a.position,k);
          const bone=T.MathUtils.clamp((.16-v.z)/.085,0,6.99999),start=(j*width+Math.floor(bone))*4,w=bone%1;
          const c=(1-w)*data[start]+w*data[start+4],s=(1-w)*data[start+1]+w*data[start+5];
          const u=v.x,tip=(j*width+8)*4,sign=Math.sign(v.x);
          v.x=u*c+v.z*s+(1-w)*data[start+2]+w*data[start+6];
          v.z=v.z*c-u*s+(1-w)*data[start+3]+w*data[start+7];
          v.y+=a.fin.getX(k)*(data[tip]+sign*data[tip+1]);v.applyMatrix4(tmp);
          assert.ok(v.y>ground(v.x,v.z)&&v.y<0,'animated body clear of bed/surface at '+site.id);
        }
      }
    }
    assert.ok(local.every(n=>n>0),site.id+' has all three lanes '+local);
  }
  assert.ok(counts[2]>samples*.12,'deep population');
  assert.ok(total/samples>1.0&&biggest>1.25,'larger baitfish');
});
for(const low of [true,false])test('both actual lakes now have fuller schools at multiple depths, low='+low,()=>{
  const p=new T.Group(),update=freshwaterShoals({FM,RIVERP:FM.MAP_PATHS().river,low,parent:p,makeMesh:freshwaterFishMesh});
  for(const [upper,focus] of [[false,{x:FM.LAKE.x,y:FM.LAKE.y-1.2,z:FM.LAKE.z+5}], [true,{x:SUMMIT.x,y:SUMMIT.y-1,z:SUMMIT.z}]]){
    let n=0,frames=0,shallow=0,deep=0,deepest=0;
    for(let t=4;t<29;t+=.43){
      update(focus,t);let count=0;
      for(const mesh of p.children)if(mesh.visible&&mesh.isInstancedMesh){
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,tmp);v.setFromMatrixPosition(tmp);
          const level=FM.waterAt(v.x,v.z,W),depth=level-v.y;
          assert.equal(W.k,'lake');const size=mscale(tmp);
          assert.ok(v.y-size*.32>W.h&&v.y+size*.32<level);
          if(depth<1.6)shallow++;else deep++;
          deepest=Math.max(deepest,depth);count++;
        }
      }
      n+=count;frames++;assert.ok(count<=(low?25:64));
    }
    assert.ok(n/frames>=(low?23:upper?42:57),String(n/frames));
    assert.ok(shallow>0&&deep>0);
    assert.ok(deepest>(upper?2.4:3.5));
  }
});

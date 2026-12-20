import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:'?coast=1'};
const FM=await import('../js/island/foot.js');
const {createCoastalMarineLife}=await import('../js/seaLife.js');
const {waveHeight,stepSeaWeather,seaWildlifeEnvelope}=await import('../js/ocean.js');
const {waterSampler}=await import('../js/breachSpray.js');
const toHarbor=(x,z)=>[x-FM.CO.HC[0],z-FM.CO.HC[1]];
const flat={CO:FM.CO,TERRAIN:{rev:1},FOOT_SWIM:FM.FOOT_SWIM,
  waterAt(x,z,w){w.k='sea';w.h=-5;return .05;}};
function habitat(quality,land=flat,wave=()=>0){
  const root=new T.Group();
  const tick=createCoastalMarineLife({footRoot:root,FM:land,quality,footToHarbor:toHarbor,waveHeight:wave});
  return {root,tick,get meshes(){return ['coastal_stingrays','coastal_sea_turtles'].map(n=>root.getObjectByName(n));}};
}

test('routes survive anchor rescans and a trough without resetting to spawn',()=>{
  const a=habitat('high'),b=habitat('high',flat,(x,z,t)=>t>=4&&t<4.6?-8:0);
  const cam={x:0,y:4,z:0};
  for(let frame=0;frame<=300;frame++){
    const t=frame/30;cam.x=t*.85;
    a.tick(cam,t);b.tick(cam,t);
    for(let k=0;k<2;k++){
      const m=a.meshes[k],other=b.meshes[k];
      if(t>=4&&t<4.6){assert.equal(other.count,0);continue;}
      assert.ok(m.count>0);assert.equal(m.count,other.count);
      for(let i=0;i<m.count;i++)for(const j of [12,14]){
        const slot=i*16+j;
        assert.ok(Math.abs(m.instanceMatrix.array[slot]-other.instanceMatrix.array[slot])<.001);
      }
    }
  }
});

test('rays contour the bottom while turtles alternate propulsion, glide and ascent',()=>{
  const h=habitat('low'),{tick}=h;
  const cam={x:0,y:4,z:0},p=new T.Vector3(),prev=new T.Vector3();
  let shallow=-Infinity,deep=Infinity,fast=0,slow=Infinity;
  for(let i=0;i<=2400;i++){
    tick(cam,i/30);
    const [ray,turtle]=h.meshes;
    assert.ok(ray.count>0&&turtle.count===1);
    const y=ray.instanceMatrix.array[13];
    assert.ok(y>-4.6&&y<-3.8);
    p.fromArray(turtle.instanceMatrix.array,12);
    if(i){
      const speed=30*Math.hypot(p.x-prev.x,p.z-prev.z);
      fast=Math.max(fast,speed);slow=Math.min(slow,speed);
      assert.ok(speed<1.3,'holder changed location');
    }
    shallow=Math.max(shallow,p.y);deep=Math.min(deep,p.y);prev.copy(p);
  }
  assert.ok(fast>slow*1.5&&shallow-deep>1);
});

test('dry ground, non-ocean water, and a high camera remove all coastal swimmers',()=>{
  for(const k of [null,'lake','river','cove','sea']){
    const world={...flat,waterAt(x,z,w){w.k=k;w.h=-.45;return .05;}};
    const h=habitat('low',world);
    h.tick({x:0,y:3,z:0},0);
    assert.ok(h.meshes.every(m=>!m),'Never build a rig on dry or too shallow terrain');
  }
  const h=habitat('low'),{tick}=h;
  assert.ok(h.meshes.every(m=>!m),'Never build a rig until the first visible animal');
  tick({x:0,y:4,z:0},1);const meshes=h.meshes;assert.ok(meshes.every(m=>m.visible));
  tick({x:0,y:45,z:0},1.2);assert.ok(meshes.every(m=>!m.visible&&!m.count));
});

// Reproduce the actual weighted pose on a sample of vertices, including
// flippers, tail and shell. Check world-space positions on the harbor terrain.
function verify(m,t,img,sample){
  const a=m.geometry.attributes, matrix=new T.Matrix4(),v=new T.Vector3(),q=new T.Vector3(),w={};
  for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,matrix);
    for(let j=0;j<a.position.count;j+=37){
      v.fromBufferAttribute(a.position,j);q.set(0,0,0);
      for(let k=0;k<4;k++){
        const b=i*img.width*4+12*a.skinIndex.getComponent(j,k);
        const weight=a.skinWeight.getComponent(j,k),d=img.data;
        if(!weight)continue;
        const dot=n=>d[n]*v.x+d[n+1]*v.y+d[n+2]*v.z+d[n+3];
        q.x+=weight*dot(b);q.y+=weight*dot(b+4);q.z+=weight*dot(b+8);
      }
      q.applyMatrix4(matrix);
      const surface=FM.waterAt(q.x,q.z,w),[x,z]=toHarbor(q.x,q.z);
      assert.ok(w.k==='sea'&&q.y>w.h&&q.y<surface+sample(x,z,t),m.name+' at '+t);
    }
  }
}
for(const tier of ['low','high','ultra'])test('animated bodies clear the actual harbor floor and storm waves on '+tier,()=>{
  const h=habitat(tier,FM,waveHeight),{tick}=h,bounds={};
  const cam={x:-655,y:-1,z:-353};
  stepSeaWeather(.1,null);tick(cam,0);const meshes=h.meshes;
  seaWildlifeEnvelope(tier,bounds);
  const sample=waterSampler(waveHeight,bounds.cell);
  const palettes=meshes.map(m=>{
    const sh={...T.ShaderLib.phong,uniforms:{}};
    m.material.onBeforeCompile(sh);return sh.uniforms.coastBones.value.image;
  });
  try{
    for(let i=0;i<900;i++){
      const t=i/30;stepSeaWeather(1/30,i<270?0:1);
      tick(cam,t);
      for(const [k,m] of meshes.entries()){
        assert.ok(m.count>0&&m.count<=m.instanceMatrix.count);
        if(i%41===0)verify(m,t,palettes[k],sample);
      }
    }
  }finally{stepSeaWeather(.1,null);}
});

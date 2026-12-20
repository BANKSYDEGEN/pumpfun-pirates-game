import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const { coastalMesh } = await import('../js/coastalRig.js');

// Mirror the shader's four weighted affine matrices on actual model vertices.
function skinned(a,data,i) {
  const p=new T.Vector3().fromBufferAttribute(a.position,i), out=new T.Vector3();
  for(let j=0;j<4;j++){
    const w=a.skinWeight.getComponent(i,j), k=12*a.skinIndex.getComponent(i,j);
    const dot=b=>p.x*data[b]+p.y*data[b+1]+p.z*data[b+2]+data[b+3];
    out.x+=w*dot(k);out.y+=w*dot(k+4);out.z+=w*dot(k+8);
  }
  return out;
}

for(const kind of ['turtle','ray']) test(kind+' has valid weights, stable animal identity and a disposable GPU palette',()=>{
  let detail=Infinity;
  for(const [low,balanced] of [[false,false],[false,true],[true,false]]){
    const m=coastalMesh(kind,low,2,balanced), g=m.geometry, a=g.attributes;
    const s={...T.ShaderLib.phong,uniforms:{}};
    m.material.onBeforeCompile(s);
    const tex=s.uniforms.coastBones.value,{width,height,data}=tex.image;
    const count=a.position.count, joints=kind==='ray'?26:12;
    assert.equal(width,3*joints);assert.equal(height,2);
    assert.ok(g.index.count>0&&g.index.count%3===0&&g.index.count<detail);
    assert.ok(g.index.array.every(i=>i<count)); detail=g.index.count;
    assert.match(s.vertexShader,/texelFetch\(coastBones,ivec2\(k,gl_InstanceID\)/);
    assert.match(s.vertexShader,/vec4\(objectNormal,0\.\)\*joints/);
    assert.match(s.vertexShader,/vec4\(position,1\.\)\*joints/);
    for(const attr of Object.values(a)){
      assert.equal(attr.count,count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.equal(a.skinWeight.itemSize,4);assert.equal(a.skinIndex.itemSize,4);
    assert.ok(a.skinIndex.array.every(n=>Number.isInteger(n)&&n>=0&&n<joints));
    assert.ok(a.skinWeight.array.every(w=>w>=0&&w<=1));
    assert.ok(a.skinWeight.array.some(w=>w>.05&&w<.95));
    for(let i=0;i<count;i++){
      const w=new T.Vector4().fromBufferAttribute(a.skinWeight,i);
      assert.ok(Math.abs(w.x+w.y+w.z+w.w-1)<1e-6);
      assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(a.normal,i).length()-1)<1e-5);
    }
    const row=i=>data.slice(i*width*4,(i+1)*width*4);
    const untouched=row(1);
    m.userData.pose(0,1.25,3.7,-.55); m.userData.flush(1.25);
    assert.deepEqual(row(1),untouched);
    const ref=row(0);
    m.userData.pose(0,1.25,2.1,.55); m.userData.pose(1,1.25,3.7,-.55); m.userData.flush(1.25);
    assert.notDeepEqual(row(0),ref);assert.deepEqual(row(1),ref);
    assert.ok(data.every(Number.isFinite));
    let freed=false;tex.addEventListener('dispose',()=>{freed=true;});
    g.dispose();m.material.dispose();m.dispose();assert.ok(freed);
  }
});

for(const kind of ['turtle','ray']) test(kind+' deforms anatomically at all detail levels',()=>{
  for(const [low,balanced] of [[false,false],[false,true],[true,false]]){
    const m=coastalMesh(kind,low,1,balanced), a=m.geometry.attributes;
    const s={...T.ShaderLib.phong,uniforms:{}};m.material.onBeforeCompile(s);
    const data=s.uniforms.coastBones.value.image.data;
    function track(x,y,z,axis){
      const goal=new T.Vector3(x,y,z), p=new T.Vector3();
      let nearest=Infinity,index;
      for(let i=0;i<a.position.count;i++){
        const d=p.fromBufferAttribute(a.position,i).distanceToSquared(goal);
        if(d<nearest){nearest=d;index=i;}
      }
      assert.ok(nearest<.12**2,'no vertex near '+goal.toArray());
      const samples=Array.from({length:75},(_,j)=>{
        m.userData.pose(0,j/30,0,0,1);m.userData.flush(j/30);
        return skinned(a,data,index)[axis];
      });
      const peak=Math.max(...samples.slice(0,48));
      return {range:Math.max(...samples)-Math.min(...samples),peakFrame:samples.indexOf(peak)};
    }
    if(kind==='turtle'){
      assert.ok(track(0,.18,0,'y').range<1e-5,'rigid carapace');
      assert.ok(track(0,.04,.57,'x').range>.01,'independent head');
      for(const sign of [-1,1]){
        assert.ok(track(sign*.65,-.08,0,'y').range>.30,'front stroke');
        assert.ok(track(sign*.31,-.05,-.45,'y').range>.01,'rear steering');
      }
    }else{
      const [fore,mid,aft]=[.15,0,-.15].map(z=>track(.46,.01,z,'y'));
      assert.ok(fore.peakFrame<mid.peakFrame && mid.peakFrame<aft.peakFrame,'crest travels aft');
      assert.ok(track(-.68,0,-.06,'y').range>.15,'opposite wing');
      assert.ok(track(0,0,-1.12,'x').range>.03,'flexible tail');
      assert.ok(track(0,.09,.24,'y').range<1e-5,'stable cranium');
    }
    m.geometry.dispose();m.material.dispose();m.dispose();
  }
});

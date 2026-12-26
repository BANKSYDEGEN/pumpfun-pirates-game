import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const [swim,coastal]=await Promise.all([import('../js/swimRig.js'),import('../js/coastalRig.js')]);
const kinds=['shark','tiger','hammerhead','blacktip','whale','blueWhale','dolphin','orca','fish','bait','minnow','perch','pike','snapper','carp','koi','eel','leviathan','turtle','ray'];
const hash=a=>createHash('sha256').update(typeof a==='string'?a:Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const expected=JSON.parse(readFileSync(new URL('./fixtures/rayNativeBaseline-v1245.json',import.meta.url),'utf8'));
const seen={};
test('v1245 ray-only art preserves native allocation, all shaders, indices, rig pose and other species',()=>{
for(const [tier,low,balanced] of [['low',true,false],['high',false,true],['ultra',false,false]])for(const kind of kinds){
 const clock={value:0},coast=kind==='ray'||kind==='turtle',m=coast?coastal.coastalMesh(kind,low,2,balanced):swim.swimMesh(kind,low,2,clock,{balanced});
 const g=m.geometry,A=g.attributes,s={uniforms:{},vertexShader:T.ShaderLib.phong.vertexShader,fragmentShader:T.ShaderLib.phong.fragmentShader};m.material.onBeforeCompile(s);
 const ta=s.uniforms.swimBones?.value||s.uniforms.coastBones.value;const pose=createHash('sha256');
 for(let frame=0;frame<18;frame++){
  const t=frame/60;clock.value=t;
  for(let id=0;id<2;id++)m.userData.pose(...(coast?[id,t,.7+id,-.12,.8,.7]:[id,.7+id,undefined,.81,-.16,.14]));
  if(coast)m.userData.flush(t);else m.userData.flush();
  const a=ta.image.data;pose.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
 }
 const stats={attrs:Object.fromEntries(Object.keys(A).sort().filter(k=>!(kind==='ray'&&['position','normal','color'].includes(k))).map(k=>[k,hash(A[k].array)])),index:hash(g.index.array),shader:hash(s.vertexShader+'\n'+s.fragmentShader),pose:pose.digest('hex'),key:m.material.customProgramCacheKey(),triangles:g.index.count/3,verts:A.position.count,bytes:Object.values(A).reduce((v,b)=>v+b.array.byteLength,0)+g.index.array.byteLength};
 seen[tier+'_'+kind]=stats;
 if(kind==='ray'){
  const p=A.position,n=A.normal;g.computeBoundingBox();
  assert.equal(g.boundingBox.min.x,Math.fround(-.68));assert.equal(g.boundingBox.max.x,Math.fround(.68));
  assert.equal(g.boundingBox.min.z,Math.fround(-1.12));assert.equal(g.boundingBox.max.z,Math.fround(.445));
  const q=new T.Vector3,r=new T.Vector3,w=new T.Vector3;
  for(let i=0;i<n.count;i++)assert.ok(Math.abs(q.fromBufferAttribute(n,i).length()-1)<1e-4);
  for(let i=0;i<g.index.count;i+=3){
    q.fromBufferAttribute(p,g.index.getX(i));r.fromBufferAttribute(p,g.index.getX(i+1));w.fromBufferAttribute(p,g.index.getX(i+2));
    assert.ok(r.sub(q).cross(w.sub(q)).length()*.5>=1e-11);
  }
 }

 g.dispose();m.material.dispose();m.dispose();
}
assert.deepEqual(seen,expected);
});

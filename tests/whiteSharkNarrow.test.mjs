import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {whiteSharkForm}=await import('../js/whiteSharkForm.js');
const {marineForm}=await import('../js/marineForms.js');
const {swimMesh}=await import('../js/swimRig.js');
const {LENGTH}=await import('../js/marineV9.js');
const {SHARK_ENCOUNTER}=await import('../js/seaLife.js');
const tiers=[['low',true,false],['high',false,true],['ultra',false,false]];
for(const [tier,low,balanced] of tiers)test(tier+' white anatomy preserves game length and has real jaw/teeth/profile/gills',()=>{
 const g=whiteSharkForm(low,balanced),a=g.attributes,p=a.position,n=a.normal;
 assert.equal(LENGTH.shark,SHARK_ENCOUNTER.length);
 g.computeBoundingBox();assert.deepEqual([g.boundingBox.min.z,g.boundingBox.max.z],[-.5,.5]);
 for(const attr of Object.values(a)){assert.equal(attr.count,p.count);assert.ok(attr.array.every(Number.isFinite));}
 for(let i=0;i<n.count;i++)assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(n,i).length()-1)<1e-5);
 const q=new T.Vector3(),r=q.clone(),s=q.clone();
 for(let i=0;i<g.index.count;i+=3){q.fromBufferAttribute(p,g.index.getX(i));r.fromBufferAttribute(p,g.index.getX(i+1));s.fromBufferAttribute(p,g.index.getX(i+2));assert.ok(r.sub(q).cross(s.sub(q)).length()*.5>=1e-11);}
 const profiles=[.127,.377,.47,-.325].map(z=>{let max=0;for(let i=0;i<p.count;i++)if(a.flank.getX(i)<=1&&Math.abs(p.getZ(i)-z)<.0001)max=Math.max(max,Math.abs(p.getX(i)));return max;});
 assert.ok(profiles[0]>.095&&profiles[1]>.074&&profiles[2]>.041&&profiles[3]<.036);
 const dark=new T.Color(0x0b141c);
 for(let j=0;j<5;j++)for(const sign of [-1,1]){
  const z=.187+j*.018;let found=false;for(let i=0;i<p.count;i++)if(Math.sign(p.getX(i))===sign&&Math.abs(p.getZ(i)-z)<.01&&a.flank.getX(i)>2.5&&Math.abs(a.color.getX(i)-dark.r)<1e-6&&Math.abs(a.color.getY(i)-dark.g)<1e-6)found=true;
  assert.ok(found,'actual profile gill '+j+' side '+sign);
 }
 let upper=0,lower=0;for(let i=0;i<p.count;i++){const e=a.enamel.getX(i);if(Math.abs(e)<.003||Math.abs(e)>.04)continue;if(e>0){lower++;assert.equal(a.mandible.getX(i),1);}else{upper++;assert.equal(a.mandible.getX(i),0);}}
 assert.ok(upper>=14&&lower>=14);
 const legacy=marineForm('shark',low,balanced);
 assert.notEqual(legacy.attributes.position.count,p.count);legacy.dispose();g.dispose();
});
function shader(m){let s={uniforms:{},vertexShader:T.ShaderLib.phong.vertexShader,fragmentShader:T.ShaderLib.phong.fragmentShader};m.material.onBeforeCompile(s);return s;}
test('white-only shader keeps original fragment byte-identical, distinct compatible jaw and bone uniforms',()=>{
 for(const low of [true,false])for(const fresh of [false,true])for(const landed of [false,true]){
  const clock={value:0},options={eyeDepth:fresh?{value:0}:null,landed};
  const w=swimMesh('shark',low,1,clock,options),t=swimMesh('tiger',low,1,clock,options),ws=shader(w),ts=shader(t);
  assert.equal(ws.fragmentShader,ts.fragmentShader);assert.notEqual(ws.vertexShader,ts.vertexShader);assert.notEqual(w.material.customProgramCacheKey(),t.material.customProgramCacheKey());
  assert.match(ws.vertexShader,/smoothstep\(\.15,1\.,driveJaw\)/);assert.match(ws.vertexShader,/objectNormal\.yz=jawSwing/);assert.match(ts.vertexShader,/float opening=texelFetch/);
  assert.notEqual(ws.uniforms.swimBones.value,ts.uniforms.swimBones.value);
  for(const m of [w,t]){m.geometry.dispose();m.material.dispose();m.dispose();}
 }
});

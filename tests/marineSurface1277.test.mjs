import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const T=await import('three');
const {swimMesh}=await import('../js/swimRig.js');
const {marineEyeDepth,createCoastalMarineLife,createHarborGillShoals,seaLife}=await import('../js/seaLife.js');
const {waterSampler}=await import('../js/breachSpray.js');
function shader(mesh){const s={...T.ShaderLib.phong,uniforms:{}};mesh.material.onBeforeCompile(s);return s;}
function close(a,b,eps=1e-5){assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);}
const wave=(x,z,t)=>.44*Math.sin(x*.051+t*.1)+.38*Math.cos(z*.074-t*.2);
const toHarbor=(x,z)=>[z+14,-x+31];
const FM={TERRAIN:{rev:0},CO:{COAST_ON:true,t2w:(x,z)=>[x,z]},FOOT_SWIM:{seaY:0},
 waterAt(x,z,p){if(x>1000){p.k=null;return null;}p.k=x<-216&&z>-55&&z<-32?'cove':'sea';p.h=-5;return p.k==='cove'?1:0;}};
const mat=new T.Matrix4(),p=new T.Vector3();
function verify(mesh,fn,t){
 assert.ok(mesh?.isInstancedMesh&&mesh.count>0);
 const sh=shader(mesh),tex=sh.uniforms.swimBones.value;
 assert.equal(tex.image.width,9);assert.equal(tex.image.height,mesh.instanceMatrix.count);
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,mat);p.setFromMatrixPosition(mat);
  close(tex.image.data[i*36+35],fn(p.x,p.z,t));
 }
 return sh.uniforms.marineSurfaceEye;
}
test('signed eye depth uses triangle swell, local cove surface and dry exclusion',()=>{
 const sf=waterSampler(wave,900/168),t=41.2,cam={x:-150,z:66,y:2};
 const [wx,wz]=toHarbor(cam.x,cam.z);close(marineEyeDepth(cam,FM,toHarbor,sf,t),sf(wx,wz,t)-cam.y);
 cam.y=sf(wx,wz,t)-.2;close(marineEyeDepth(cam,FM,toHarbor,sf,t),.2);
 cam.y=sf(wx,wz,t)+.1;close(marineEyeDepth(cam,FM,toHarbor,sf,t),-.1);
 close(marineEyeDepth({x:-224,y:.8,z:-44},FM,toHarbor,sf,t),.2);
 assert.equal(marineEyeDepth({x:1001,y:-10,z:0},FM,toHarbor,sf,t),-1);
});
for(const low of [false,true])test('surface-only fish program reuses row 8, no new draw, exactly same joints/geometry, low='+low,()=>{
 const clock={value:14},surfaceEye={value:-.2};
 const legacy=swimMesh('fish',low,2,clock),opt=swimMesh('fish',low,2,clock,{surfaceEye});
 const s=shader(legacy),o=shader(opt);
 assert.equal(opt.geometry.index.count,legacy.geometry.index.count);
 for(const name of Object.keys(legacy.geometry.attributes))assert.deepEqual(opt.geometry.attributes[name].array,legacy.geometry.attributes[name].array);
 assert.equal(opt.material.transparent,false);assert.equal(opt.material.depthWrite,true);assert.equal(opt.material.forceSinglePass,true);
 assert.equal(o.uniforms.marineSurfaceEye,surfaceEye);assert.ok(!s.uniforms.marineSurfaceEye);
 assert.notEqual(legacy.material.customProgramCacheKey(),opt.material.customProgramCacheKey());
 assert.equal(o.vertexShader.match(/texelFetch\(swimBones,ivec2\(8,gl_InstanceID\),0\)/g).length,1);
 assert.match(o.vertexShader,/vMarineDepth=opticalStroke\.w-vSeaPoint\.y/);
 assert.match(o.fragmentShader,/if \(marineSurfaceEye<\.085 && vMarineDepth>0\.\)/);
 assert.match(o.fragmentShader,/if\(marineThrough>0\.\)/);
 for(let i=0;i<2;i++){
  legacy.userData.pose(i,i*1.8,7.1,.86,.14,.3,null);
  opt.userData.pose(i,i*1.8,7.1,.86,.14,.3,null,.6+i);
  const a=s.uniforms.swimBones.value.image.data,b=o.uniforms.swimBones.value.image.data;
  assert.deepEqual(a.slice(i*36,i*36+35),b.slice(i*36,i*36+35));close(b[i*36+35],.6+i);
 }
 // The optional flag cannot contaminate a freshwater, landed, shark, or
 // whale program or overwrite the jaw drive. Original cache keys retained.
 for(const [kind,opts] of [['fish',{eyeDepth:{value:.5}}],['snapper',{landed:true}],['shark',{}],['orca',{}],['eel',{}],['bait',{}]]){
  const a=swimMesh(kind,low,1,clock,opts),b=swimMesh(kind,low,1,clock,{...opts,surfaceEye}),sa=shader(a),sb=shader(b);
  assert.equal(a.material.customProgramCacheKey(),b.material.customProgramCacheKey());
  assert.equal(sa.vertexShader,sb.vertexShader);assert.equal(sa.fragmentShader,sb.fragmentShader);
  a.userData.pose(0,.7,7,.86,.14,.37,null,5);b.userData.pose(0,.7,7,.86,.14,.37,null,5);
  assert.deepEqual(sa.uniforms.swimBones.value.image.data,sb.uniforms.swimBones.value.image.data);
  assert.equal(sb.uniforms.marineSurfaceEye,undefined);
 }
});
for(const quality of ['low','high','ultra'])test('actual producer surface samples for tropical, snapper and open ocean: '+quality,()=>{
 const root=new T.Group(),low=quality==='low',timeU={value:10.3};
 const opts={FM,quality,low,footRoot:root,footToHarbor:toHarbor,waveHeight:wave,clock:timeU,timeU};
 const tick=createCoastalMarineLife(opts),cam={x:-150,y:1.6,z:66};
 tick(cam,10.3);
 const seaSample=(x,z,t)=>wave(...toHarbor(x,z),t);
 const tropical=root.getObjectByName('coastal_tropical_fish');
 const tropicalEye=verify(tropical,seaSample,timeU.value);
 const gill=root.getObjectByName('harbor_gill_shoals');
 const gillEye=verify(gill,seaSample,timeU.value);
 assert.equal(tropicalEye,gillEye);assert.ok(tropicalEye.value<0);
 timeU.value=10.4;cam.y=-2;tick(cam,10.4);assert.ok(tropicalEye.value>.085);
 const coveRoot=new T.Group(),cove=createHarborGillShoals({...opts,footRoot:coveRoot});
 cove({x:-224,y:1.8,z:-44},timeU.value,0);
 const coveMesh=coveRoot.getObjectByName('harbor_gill_shoals');
 close(verify(coveMesh,()=>1,timeU.value).value,-.8);
 const openRoot=new T.Group(),update=seaLife(openRoot,{isFree:()=>true},wave,quality);
 const oceanCam={x:5,y:3,z:2};
 update(3,{x:0,z:0},true,{camera:oceanCam,submerged:false});
 let open=openRoot.getObjectByName('sea_fish');let eye=verify(open,wave,3);
 close(eye.value,wave(oceanCam.x,oceanCam.z,3)-oceanCam.y);
 oceanCam.y=-2;update(3.1,{x:0,z:0},true,{camera:oceanCam,submerged:true});close(eye.value,1);
 const shark=openRoot.getObjectByName('sea_shark');if(shark)assert.ok(!shader(shark).uniforms.marineSurfaceEye);
});

test('low-light transmission follows actual sky illumination smoothly, with separate above-surface daylight correction',async()=>{
 const {evalSky}=await import('../js/skyCycle.js');
 const luma=c=>c.r*.2126+c.g*.7152+c.b*.0722;
 const smooth=(lo,hi,x)=>{const j=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return j*j*(3-2*j);};
 const lowLight=(phase,storm=0)=>{const s=evalSky(phase,storm,0);const lit=.45*luma(s.hemiSky)*s.hemiIntensity+.12*luma(s.keyColor)*s.keyIntensity;return 1-smooth(.18,.40,lit);};
 const o=shader(swimMesh('fish',false,1,{value:8},{surfaceEye:{value:-1}})).fragmentShader;
 assert.match(o,/float lowLight=1\.-smoothstep\(\.18,\.40,marineLight\)/);
 assert.match(o,/marineVisibility=dryView\*smoothstep\(\.015,\.17,vMarineDepth\)/);
 assert.match(o,/marineThrough=marineVisibility\*lowLight/);
 assert.match(o,/reflectedLight\.directSpecular\+reflectedLight\.indirectSpecular/);
 assert.match(o,/marineThrough\*\.62/);
 assert.equal(lowLight(.5),0);assert.equal(lowLight(.4),0);assert.equal(lowLight(.65),0);
 assert.ok(lowLight(.72)>.15&&lowLight(.72)<.65);assert.ok(lowLight(.78)>.98);
 const values=Array.from({length:201},(_,i)=>lowLight(.65+.18*i/200));
 assert.ok(values.slice(1).every((v,i)=>Math.abs(v-values[i])<.07));
 // Bright noon may be appreciably darker during storms, but only the
 // physically measured source luminance drives the optional correction.
 assert.ok(lowLight(.5,1)>lowLight(.5,0));
});

// The new bright-fragment correction uses the existing per-pixel wave and
// displayed-eye gate. The entire compact shader is byte-identical to v1313
// for both schooling species; no added Low shader workload.
test('above-surface brightness pass is desktop only; no new depth path, no changed Low shader',()=>{
 for(const kind of ['fish','snapper'])for(const balanced of [false,true]){
  const opts={surfaceEye:{value:-.25},balanced},clock={value:14};
  const high=shader(swimMesh(kind,false,1,clock,opts)).fragmentShader;
  const low=shader(swimMesh(kind,true,1,clock,opts)).fragmentShader;
  assert.equal(createHash('sha256').update(low).digest('hex'),'5a8ef10d4ff243919b0ba2debee453c74832909ae176f010a1cdf19ae044aea9');
  assert.match(high,/if \(marineSurfaceEye<\.085 && vMarineDepth>0\.\)/);
  assert.match(high,/marineVisibility=dryView\*smoothstep\(\.015,\.17,vMarineDepth\)/);
  assert.match(high,/if\(marineThrough>0\.\)\{\s*float down=/);
  assert.match(high,/if\(marineVisibility>0\.\)\{\s*float excess=smoothstep\(\.065,\.30,dot\(outgoingLight,vec3\(\.2126,\.7152,\.0722\)\)\)/);
  assert.match(high,/outgoingLight\*=1\.-\.48\*marineVisibility\*smoothstep\(\.09,1\.30,vMarineDepth\)\*excess/);
  assert.doesNotMatch(low,/marineVisibility|float excess=/);
  for(const other of [['fish',{eyeDepth:{value:1}}],['fish',{landed:true}],['shark',{}],['orca',{}],['eel',{}],['bait',{}]]){
   const s=shader(swimMesh(other[0],false,1,clock,{...other[1],surfaceEye:opts.surfaceEye})).fragmentShader;
   assert.doesNotMatch(s,/marineVisibility|float excess=/);
  }
 }
});

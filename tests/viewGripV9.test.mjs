import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {nativeViewArms} from '../js/nativeViewArm.js';
import {createViewHands} from '../js/viewHands.js';
import {createMotion} from '../js/viewMotion.js';
import {compactV9BodyProfile} from '../js/pirateGLB.js';
const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder)
  .register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new T.Texture())}));
globalThis.self??=globalThis;
async function fetchMesh(path){
  const bytes=await readFile(new URL('../assets/pirates/'+path,import.meta.url));
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  let first;scene.traverse(o=>{if(!first&&o.isSkinnedMesh)first=o;});return first;
}
function rig(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(78,1.8,.085,1000),hands=createViewHands(scene),motion=createMotion(),w={camYaw:0,eyeRay:{}};
  const view=scene.getObjectByName('Local view hands'),[left,right]=view.children;
  return {scene,camera,motion,hands,w,left,right};
}

for(const female of [false,true])test((female?'female':'male')+' V9 actual source, grip shapes and arm sockets',async()=>{
  const body=female?'female':'male';
  const mesh=await fetchMesh('pirate_'+body+'_v7_hi.glb');
  const profile=compactV9BodyProfile(mesh,female);
  assert.ok(profile?.bare?.position);
  mesh.geometry=profile.view;
  const original=profile.bare.position.array.slice();
  const other=mesh.clone();other.geometry=mesh.geometry.clone();
  const avatar={v9:true,lod:'hi',female,_v9Body:profile.bare.position,atlasMeshes:[other,mesh],items:{}};
  const app={v4:avatar,gear:{outfit:'shirtless',skinColor:4}};
  const {scene,camera,motion,hands,w,left,right}=rig();
  const put=(t,battle=null)=>hands.update(camera,battle,w,'foot',t,null,motion,app);
  w.body={swim:false};w.yaw=Math.PI;motion.tick(.03,.1,w,{},'foot');put(.1);
  for(const [i,h] of [left,right].entries()){
    const src=h.userData.style.native,base=nativeViewArms(mesh,i?1:-1,female);
    assert.equal(src.source,mesh);assert.ok(src.ultra);
    for(const name of ['bare','open','grasp','support','gun','rim','stride']){
      const geo=src[name];assert.equal(geo.index.count,4*base[name].index.count);
      assert.ok(geo.getAttribute('aNativeBind').count===geo.attributes.position.count);
      assert.ok(geo.attributes.normal.array.every(Number.isFinite));
      assert.ok(geo.attributes.position.array.every(Number.isFinite));
    }
    assert.notDeepEqual(src.grasp.attributes.position.array,src.support.attributes.position.array);
    assert.notDeepEqual(src.support.attributes.position.array,src.gun.attributes.position.array);
    assert.equal(src.open.attributes.position,src.grasp.morphAttributes.position[0]);
    assert.equal(h.children[1].geometry,src.bare);
  }
  motion.kind='wheel';
  motion.helmFrame=new T.Quaternion();motion.helmEye=new T.Vector3(0,.68,.56);
  motion.rimQ=[new T.Quaternion(),new T.Quaternion()];motion.rimLift=[0,0];motion.rimSize=1;
  motion.contacts.fill(true);motion.reach[0].set(-.3,.44,.03);motion.reach[1].set(.3,.44,.03);
  put(.3);
  for(const r of [left,right]){
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    r.children[1].material.onBeforeCompile(shader);
    for(const key of ['wheelWrist','elbowTurn'])assert.ok(shader.uniforms[key].value.determinant()>.99);
  }
  motion.tick(.03,.4,w,{},'foot');
  for(const side of ['L','R','none']){
    const id='hook_'+side.toLowerCase();
    if(side!=='none')avatar.items['hand'+side]={id,obj:await fetchMesh('items/v8_mariner_hook_r1/'+id+'_'+body+'_hi.glb')};
    Object.assign(app.gear,{hook:side==='none'?'none':'hook_iron',hookSide:side});
    for(const time of [.12,.40,.63,1.03,1.5]){
      motion.dig={time,hand:'R'};put(1+time,{zone:1,rig:{st:{}}});
      const shovel=scene.getObjectByName('View shovel');
      assert.ok(shovel?.visible);
      for(const [i,h] of [left,right].entries()){
        const [hand,sleeve,open,hook]=h.children;
        assert.equal(hook.visible,side===(i?'R':'L'));
        assert.equal(hand.visible,!hook.visible);assert.ok(!open.visible);
        const a=hook.visible?hook:hand;
        assert.ok(sleeve.position.equals(a.position));
        const palm=hook.visible?a.geometry.userData.hookFit.aperture.clone():new T.Vector3(0,-.036,-.077);
        const point=shovel.worldToLocal(a.localToWorld(palm));
        assert.ok(Math.hypot(point.x,point.z)<.00001);
        assert.ok(Math.abs(point.y-(i===(side==='R'?0:1)?1.049:.697))<.0001);
      }
    }
    w.ridePose='ladder';w.y=0;
    motion.tick(.05,3,w,{ladderStep:1.71},'foot');put(3);
    assert.equal(scene.getObjectByName('View shovel').visible,false);
    for(const [i,h] of [left,right].entries())assert.ok(h.position.equals(motion.reach[i]));
    w.ridePose=null;w.body.swim=true;
    motion.tick(.03,4,w,{},'foot');put(4);
    const free=side==='L'?right:left;
    assert.ok(free.children[2].visible);
    assert.equal(free.children[2].material.userData.armUniforms.armWet.value,1);
    w.body.swim=false;w.air=true;w.vy=3.1;
    for(let j=0;j<12;j++){motion.tick(1/60,5,w,{},'foot');put(5+j/60);}
    assert.ok(motion.flight>.9);assert.ok(free.children[0].morphTargetInfluences[0]>.4);
    w.air=false;motion.tick(.05,6,w,{},'foot');put(6);
    assert.ok(motion.knee>0);assert.ok(free.children[0].material.userData.armUniforms.armWet.value<1);
  }
  assert.deepEqual(profile.bare.position.array,original);
});

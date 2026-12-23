import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
import {createHeadset} from '../js/headset.js';
import {createViewHands} from '../js/viewHands.js';
import {createMotion,swimPose,swimSwordPose,groundPose,swimElbow,bladeIndex} from '../js/viewMotion.js';

const timing={dur:.42,hitAt:.2},V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
const pose=(x,y,z)=>({position:V(x,y,z),orientation:new T.Quaternion()});
const next=(m,kind,step)=>Object.assign(m,{kind,time:step,stride:step,stroke:step,run:.7,drive:.93,walk:.97,air:Math.sin(step),vertical:Math.cos(step)});

test('surface and dive wrist lines track the actual elbow through catch and recovery',()=>{
  const h=new T.Group(),m=createMotion(),end=V();
  for(const dive of [true,false])for(const i of [0,1])for(let j=0;j<=180;j++){
    m.dive=dive;next(m,'swim',j*Math.PI/90);
    swimPose(h,i,m);
    const z=V(0,0,1).applyQuaternion(h.quaternion);
    assert.ok(z.angleTo(swimElbow(end,h.position,i?1:-1,1).sub(h.position))<.105);
    assert.ok(Math.abs(h.position.x)>.165);
    m.kind='ground';m.flight=.83;
    groundPose(h,i,m);
    assert.ok(h.position.toArray().every(Number.isFinite));
  }
});
test('both shark cuts share the resolver contact frame, mirror sides and exit to the moving guard',()=>{
  const h=new T.Group(),l=new T.Group(),rest=new T.Group();
  const m=next(createMotion(),'swim',1.3);
  for(const width of [.47,1])for(const seq of [1,2]){
    swimSwordPose(rest,1,m,null,timing,width);
    let previous=null;
    for(let j=0;j<=420;j++){
      const act={t:j/1000,seq};
      swimSwordPose(h,1,m,act,timing,width);swimSwordPose(l,0,m,act,timing,width);
      near(h.position.x,-l.position.x);near(h.position.y,l.position.y);near(h.position.z,l.position.z);
      near(h.rotation.x,l.rotation.x);near(h.rotation.z,-l.rotation.z);near(h.rotation.y,-l.rotation.y);
      assert.ok(h.position.x>0&&h.position.z>=-.60);
      if(previous)assert.ok(h.position.distanceTo(previous)<.004);
      previous=h.position.clone();
      if(j===200){
        const crossing=h.position.clone().addScaledVector(V(0,1,0).applyQuaternion(h.quaternion),.62);
        assert.ok(Math.abs(crossing.y)<.02&&Math.abs(crossing.x)<.05);
      }
      if(j===0||j===420){near(h.position.distanceTo(rest.position),0);near(h.quaternion.angleTo(rest.quaternion),0)}
    }
  }
});
function rig(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(75,1.4,.04,100);
  const hands=createViewHands(scene),roots=scene.getObjectByName('Local view hands').children;
  const sword=new T.Mesh(new T.BoxGeometry(.01,.4,.01),new T.MeshStandardMaterial());
  sword.name='Test sword';
  const w={camYaw:0,body:{swim:true},eyeRay:{},joy:{}};
  const battle={rig:{sword,swordHand:'R',st:{}},swimSword:true,swordTiming:timing,zone:0};
  return {scene,camera,hands,roots,w,battle,m:createMotion()};
}
test('sword re-parents on a live hook swap and sheathing releases both hands',()=>{
  const {hands,camera,battle,roots,w,m}=rig();
  next(m,'swim',1.3);
  for(const side of ['L','R','L','R']){
    const gear={hook:'hook_iron',hookSide:side};
    battle.rig.swordHand=side;
    const armed=side==='R'?0:1;
    assert.equal(bladeIndex(gear,battle.rig),armed);
    hands.update(camera,battle,w,'foot',2,null,m,{gear});
    assert.equal(roots[armed].children[4].name,'Test sword');
    assert.equal(roots[1-armed].children.length,4);
  }
  battle.swimSword=false;
  hands.update(camera,battle,w,'foot',3,null,m,{gear:{hook:'none'}});
  for(const r of roots.slice(0,2)){assert.equal(r.children.length,4);assert.ok(r.children[2].visible)}
});
test('controller poses override desktop limb paths and tracking loss hides just the missing side',()=>{
  const {hands,camera,battle,roots,w,m}=rig();
  const controller=x=>({tracked:true,...pose(x,-.29,-.42),b:[false,true],palmQ:new T.Quaternion().setFromEuler(new T.Euler(.5,x,-.6))});
  const vr={left:controller(-.28),right:controller(.28)};
  for(const kind of ['ground','swim'])for(const side of ['R','L']){
    next(m,kind,2.3);m.flight=1;
    battle.zone=kind==='ground'?1:0;
    const gear={hook:'hook_gold',hookSide:side};
    const i=side==='R'?0:1,h=i?vr.right:vr.left;
    hands.update(camera,battle,w,'foot',4,vr,m,{gear});
    near(roots[i].position.distanceTo(h.position),0);near(roots[i].quaternion.angleTo(h.palmQ),0);
    assert.equal(roots[i].children[4].name,'Test sword');
    h.tracked=false;
    hands.update(camera,battle,w,'foot',4.02,vr,m,{gear});
    assert.ok(!roots[i].visible&&roots[1-i].visible);
    h.tracked=true;
  }
});
async function simulate(run){
  const {doc}=fakeDom(),make=doc.createElement;
  doc.createElement=tag=>{const e=make(tag);e.getContext=()=>new Proxy({},{get:()=>()=>{}});return e};
  const {scene,camera,w,battle}=rig(),ref=new EventTarget(),session=new EventTarget();
  const control=(hand,x)=>({handedness:hand,targetRaySpace:pose(x,-.15,-.5),gripSpace:pose(x,-.16,-.54),
    gamepad:{buttons:Array.from({length:6},()=>({pressed:false,value:0})),axes:[0,0,0,0]}});
  const left=control('left',-.2),right=control('right',.2);
  session.inputSources=[left,right];session.end=async()=>session.dispatchEvent(new Event('end'));
  const old=Object.getOwnPropertyDescriptor(navigator,'xr');
  Object.defineProperty(navigator,'xr',{value:{requestSession:async()=>session},configurable:true});
  const renderer={shadowMap:{enabled:true},xr:{getReferenceSpace:()=>ref,setReferenceSpaceType(){},setFramebufferScaleFactor(){},setFoveation(){},async setSession(){}}};
  let hits=0;const gear={hookSide:'R',hook:'hook_iron'};
  battle.attack=()=>{hits++;return true};
  const d={battle,walker:{w},pirate:{viewLook:{gear}},viewAction:()=>null};
  const vr=createHeadset({scene,camera,renderer,canvas:{ownerDocument:doc},releasePad(){},activity(){},player:()=>({yaw:0}),dock:()=>d},()=>{});
  const head=pose(0,0,0);
  const frame={getViewerPose:()=>({transform:head}),getPose:s=>({transform:s}),getJointPose:s=>({transform:s})};
  const tick=()=>{vr.input(frame,.016,'foot');vr.place(V(),camera,'foot')};
  const clock=Object.getOwnPropertyDescriptor(globalThis,'performance');let ms=1000;
  Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>ms}});
  try{
    w.camYaw=Math.PI;
    await vr.start();tick();
    await run({vr,w,frame,gear,battle,left,right,session,tick(){ms+=16;tick()},hits:()=>hits});
  }finally{
    await vr.stop();Object.defineProperty(globalThis,'performance',clock);
    if(old)Object.defineProperty(navigator,'xr',old);else delete navigator.xr;
  }
}
test('WebXR uses the sword-side trigger, rejects a hook swing and isolates swim propulsion',async()=>{
 await simulate(({vr,w,gear,left,right,battle,tick,hits,session})=>{
  const press=(h,k,b=true)=>h.gamepad.buttons[k].pressed=b;
  left.gripSpace.orientation.setFromAxisAngle(V(1,0,0),.68);
  press(right,0);tick();assert.equal(hits(),0);
  near(vr.left.palmQ.angleTo(left.gripSpace.orientation),0);
  near(vr.left.quaternion.angleTo(right.targetRaySpace.orientation),0);
  press(left,0);tick();tick();assert.equal(hits(),1);
  press(left,0,false);press(right,0,false);tick();
  press(left,1);press(right,1);tick();
  left.gripSpace.position.z+=.07;tick();near(vr.left.pull,0);assert.equal(w.joy.on,false);
  right.gripSpace.position.z+=.07;tick();assert.equal(w.joy.on,true);assert.equal(hits(),1);
  for(let j=0;j<30;j++)tick();
  left.gripSpace.position.x+=.055;tick();assert.equal(hits(),2);
  left.gripSpace.position.x+=.045;tick();assert.equal(hits(),2);
  gear.hookSide='L';tick();assert.equal(hits(),2);
  press(left,0);tick();assert.equal(hits(),2);
  press(right,0);tick();tick();assert.equal(hits(),3);
  press(right,0,false);press(left,0,false);tick();
  w.body.swim=false;battle.swimSword=false;battle.zone=1;gear.hookSide='R';tick();
  press(left,0);tick();assert.equal(hits(),4);
  session.inputSources=[right];tick();assert.ok(!vr.left.tracked);
  vr.input(null,.016,'foot');assert.ok(!vr.right.tracked);
 });
});
test('WebXR joint samples drive palm, finger curl and pinch, with a safe fallback for missing joints',async()=>{
 await simulate(({vr,left,tick,hits})=>{
  const joint=new Map(Object.entries({
    wrist:pose(-.25,-.3,-.39),'middle-finger-phalanx-proximal':pose(-.25,-.3,-.48),
    'index-finger-phalanx-proximal':pose(-.22,-.3,-.48),'pinky-finger-phalanx-proximal':pose(-.28,-.3,-.48),
    'middle-finger-tip':pose(-.25,-.3,-.58),'index-finger-tip':pose(-.22,-.3,-.56),'thumb-tip':pose(-.17,-.3,-.46)
  }));
  left.hand=joint;tick();assert.ok(vr.left.optical);near(vr.left.squeeze,0);near(vr.left.palmQ.w,1);
  joint.get('middle-finger-tip').position.z=-.45;
  joint.get('thumb-tip').position.copy(joint.get('index-finger-tip').position);
  tick();tick();near(vr.left.squeeze,1);assert.equal(hits(),1);
  joint.delete('wrist');tick();assert.ok(!vr.left.optical);assert.ok(!vr.left.pinch);
 });
});

test('the native V9 grip stays seated on the hilt and the optical wrist stays at its joint',async()=>{
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
  const {readFile}=await import('node:fs/promises');
  const {nodeDraco}=await import('./helpers/armDraco.mjs');
  const {compactV9BodyProfile}=await import('../js/pirateGLB.js');
  const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder)
    .register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new T.Texture())}));
  globalThis.self??=globalThis;
  for(const female of [false,true]){
    const name='pirate_'+(female?'female':'male')+'_v7_hi.glb';
    const bytes=await readFile(new URL('../assets/pirates/'+name,import.meta.url));
    const glb=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    let mesh;glb.scene.traverse(o=>{if(o.isSkinnedMesh&&!mesh)mesh=o});
    const profile=compactV9BodyProfile(mesh,female);mesh.geometry=profile.view;
    const v4={v9:true,lod:'hi',female,_v9Body:profile.bare.position,atlasMeshes:[mesh],items:{}};
    const {camera,battle,w,roots,hands,m}=rig();
    const control=x=>({tracked:true,...pose(x,-.22,-.37),optical:true,palmQ:new T.Quaternion().setFromEuler(new T.Euler(-.18,.2,x)),squeeze:.45,b:[false,false]});
    const vr={left:control(-.25),right:control(.25)};
    for(const side of ['R','L']){
      const gear={hook:'hook_iron',hookSide:side,outfit:'shirtless',body:+female};
      const i=side==='R'?0:1,r=roots[i],h=i?vr.right:vr.left;
      next(m,'swim',2.1);
      for(const t of [0,.079,.2,.32,.42]){
        battle.rig.st.act={kind:1,t,seq:1};
        hands.update(camera,battle,w,'foot',3+t,null,m,{gear,v4});
        const [palm,sleeve]=r.children;
        assert.equal(palm.geometry,r.userData.style.native.sabre);
        const contact=V(0,-.033,-.058).applyQuaternion(palm.quaternion).add(palm.position);
        near(contact.length(),0);near(sleeve.position.distanceTo(palm.position),0);
        assert.ok(V(0,0,1).applyQuaternion(sleeve.quaternion).angleTo(V(0,0,1).applyQuaternion(palm.quaternion))<.17);
      }
      hands.update(camera,battle,w,'foot',4,vr,m,{gear,v4});
      const palm=r.children[0];
      near(palm.getWorldPosition(V()).distanceTo(h.position),0);
      near(palm.getWorldQuaternion(new T.Quaternion()).angleTo(h.palmQ),0);
    }
  }
});

import './helpers/threeRegister.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { PIRATE_STANDING_HEIGHT, deckStature, deckInverseAxes, compensateDeckBasis, trackDeckFigure, refreshDeckFigure } from '../js/crewScale.js';
const context=new Proxy({}, {get:(_,k)=>{
  if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});
  if(k==='getImageData')return (_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)});
  return ()=>{};
}});
globalThis.Image=class {set src(v){queueMicrotask(()=>this.onerror?.());}};
globalThis.location={hostname:"localhost",href:"http://localhost/",search:""};
globalThis.addEventListener=()=>{};
globalThis.window={addEventListener(){}};
globalThis.fetch=()=>new Promise(()=>{});
globalThis.document={baseURI:location.href,createElement:()=>({width:64,height:64,style:{},getContext:()=>context})};
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {crewU,crewLodOf}=await import('../js/crew.js');
const {attachCaptain,registerCaptainBuilder}=await import('../js/captainSlot.js');
const {getSkin}=await import('../js/skins.js');
const {disposeShip,buildShip}=await import('../js/ships.js');
await import('../js/pvpSkins.js');
const metric=new T.Vector3(),base=new T.Matrix4(),scale=new T.Vector3(),q=new T.Quaternion();
const scene=new T.Scene(), camera=new T.PerspectiveCamera(62,1.4,.1,300), flagMap=new T.Texture();
const yAxis=new T.Vector3(0,1,0),feet=new T.Vector3(-.21,2.6,-3.75);
test('nonuniform ship dimensions cancel after yaw without moving the foot or biasing shoulder width',()=>{
  const hull=new T.Group(),pvpLift=new T.Group();pvpLift.scale.set(1.12,1.26,1.08);
  hull.scale.setScalar(1.301);hull.position.set(15,17,2);hull.rotation.set(.25,.6,.42);hull.add(pvpLift);hull.updateMatrixWorld(true);
  const idealFeet=pvpLift.localToWorld(feet.clone());
  deckInverseAxes(pvpLift.matrixWorld,metric);
  for(let yaw=-Math.PI;yaw<Math.PI;yaw+=.25){
    q.setFromAxisAngle(yAxis,yaw);scale.setScalar(PIRATE_STANDING_HEIGHT);
    compensateDeckBasis(base.compose(feet,q,scale),metric);
    base.premultiply(pvpLift.matrixWorld);
    assert.ok(new T.Vector3().setFromMatrixPosition(base).distanceTo(idealFeet)<1e-10);
    assert.ok(new T.Vector3().setFromMatrixScale(base).distanceTo(scale)<2e-5);
  }
  const figure=new T.Group();pvpLift.add(figure);figure.position.copy(feet);trackDeckFigure(figure,.7);
  const stable=figure.scale.y;
  hull.rotation.y=.2;refreshDeckFigure(figure);assert.equal(figure.scale.y,stable);
  hull.scale.setScalar(1.61);refreshDeckFigure(figure);
  assert.ok(Math.abs(figure.getWorldScale(new T.Vector3()).y-.7)<1e-5);
  assert.equal(deckStature(3,.788),1);
  assert.ok(deckStature(0,0)>=.975);assert.ok(deckStature(1,1)<=1.02501);
});
registerCaptainBuilder(()=>{
  const group=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(.5,2.1,.3));
  mesh.position.y=1.05;group.add(mesh);return group;
});
for(const [skin,hull,quality] of [['classic',0,'low'],['classic',6,'high'],['golden',3,'low'],
  ['diamond',4,'high'],['flaming',2,'high'],['ghost',0,'low'],['opal',6,'high'],
  ['poseidon',6,'high'],['leviathan',6,'low'],['celestial',6,'high'],['sunking',6,'low']]){
  test(skin+' uses world-height crew and a body-sized captain without shrinking the wheel or shifting the station',()=>{
    const ship=compilePreview({hull,cannons:5,sails:5,armor:3},{quality,pvp:true,flagMap,skin:getSkin(skin),shadows:false});
    scene.add(ship);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    const crew=crewLodOf(ship.userData.body).children[0], U=crewU(ship);
    const cap=ship.userData.anchors.find(a=>a.role==='captain');
    const capParent=cap.node?.parent||ship.userData.body;
    const wheelBefore=capParent.localToWorld(cap.wheel.clone()), deckAnchor=capParent.localToWorld(cap.pos.clone());
    const mounts=ship.userData.muzzles.port.map(m=>m.localToWorld(new T.Vector3()));
    const radius=U.uS.value*.419;
    const figure=attachCaptain(ship,{fake:true});
    scene.updateMatrixWorld(true);crew.onBeforeRender(null,scene,camera);
    assert.equal(U.uCapOff.value,1);
    assert.equal(U.uS.value*.419,radius);
    assert.ok(capParent.localToWorld(cap.wheel.clone()).distanceTo(wheelBefore)<1e-10);
    assert.ok(figure.getWorldPosition(new T.Vector3()).distanceTo(deckAnchor)<1e-10);
    assert.ok(Math.abs(new T.Box3().setFromObject(figure).getSize(new T.Vector3()).y-PIRATE_STANDING_HEIGHT)<2e-5);
    assert.ok(Math.abs(U.uHuman.value.y*crew.getWorldScale(new T.Vector3()).y-1)<1e-5);
    assert.ok(Math.abs(U.uBodyS.value*1.14-PIRATE_STANDING_HEIGHT)<1e-9);
    for(let i=0;i<mounts.length;i++)assert.ok(ship.userData.muzzles.port[i].localToWorld(new T.Vector3()).distanceTo(mounts[i])<1e-10);
    disposeShip(ship);ship.removeFromParent();
  });
}
test('the Commodore retains its larger wheel scale but not inherited body gigantism',()=>{
  const ship=buildShip({scheme:'boss',boss:true,len:39,beam:10,depth:5.3,cannonsPerSide:4,flagMap});
  ship.scale.setScalar(1.34);scene.add(ship);scene.updateMatrixWorld(true);
  const crew=crewLodOf(ship.userData.body).children[0],U=crewU(ship);
  crew.onBeforeRender(null,scene,camera);
  assert.equal(U.uS.value,1.6);assert.ok(Math.abs(U.uHuman.value.y*1.34-1)<1e-5);
  const fig=attachCaptain(ship,{fake:true});scene.updateMatrixWorld(true);
  assert.ok(Math.abs(new T.Box3().setFromObject(fig).getSize(new T.Vector3()).y-1.75)<2e-5);
  disposeShip(ship);ship.removeFromParent();
});

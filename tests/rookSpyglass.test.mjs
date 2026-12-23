import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './helpers/threeRegister.mjs';
import * as optics from '../js/lookoutRoute.js';

globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const F=await import('../js/island/foot.js');
const {TOWERS,inWorld,RISE,localBlock,rookScope}=await import('../js/island/areas/roostSite.js');
const {buildTower}=await import('../js/island/areas/roost.js');
const {disposeGuildHall}=await import('../js/island/guildFinish.js');
const {toHarbor}=await import('../js/island/coast.js');
const {createAreas,AREA_MODS}=await import('../js/island/areas/index.js');
F.buildInland(new Proxy({},{get:()=>[0,0,1,1]}),true,[]);
const read=name=>readFileSync(new URL('../js/dock/'+name+'.js',import.meta.url),'utf8');
const dock=read('index'),mapping=read('world').match(/const footInteract = FM\.INTERACT\.map\(.*?\}\);/)[0];
const prompts=new Function('FM','layout',mapping+'return footInteract;')(F,{footToHarbor:toHarbor});
const nearest=new Function(dock.slice(dock.indexOf('function nearestHarborPrompt('))+';return nearestHarborPrompt;')();
const actions=dock.slice(dock.indexOf('  function clearLandScopeInput('),dock.indexOf("  addEventListener('pointerdown',e=>{",dock.indexOf('  function useLandScope(')));
const harness=new Function('camera','W','areas','optics','TOWERS','toHarbor',`
  const {applyLookoutProjection,focusLookoutSpyglass,stepLookoutZoom,lookoutZoomState,lookoutScopeFov}=optics;
  const layout={footToHarbor:toHarbor},walker={w:W,clearPlanarMotion(){}},world={foot:{areas}},on=true,onFoot=true,game={state:'playing'},
   hidden=()=>false,anyModalOpen=hidden,deckScopeXR=hidden,deckWalk=null,houses=null,shipHull=null,battle={me:{hp:100}},
   ADM={},document={documentElement:{classList:{add(){},remove(){}}}},landScopeKeys=new Set();
  let landScope=null,actA=null;
  function setActs(a){actA=a;}
  ${actions}
  return {enter:useLandScope,exit:leaveLandScope,pan:panLandScope,zoom:zoomLandScope};
`);

for(const t of TOWERS){
 const scope=rookScope(t),[cx,cz]=inWorld(t,-6.751,6.751);
 test(t.id+' uses the gallery corner without taking over the flag or the winding below',()=>{
  assert.equal(scope.x,cx);assert.equal(scope.z,cz);
  const list=prompts.filter(q=>q.area===t.id&&q.kind==='spyglass');
  assert.equal(list.length,1);
  const q=list[0],find=(x,y,z)=>{const [a,b]=toHarbor(x,z);return nearest({x:a,y,z:b},[],list,[],false)};
  assert.equal(q.label,'USE SPYGLASS');
  assert.equal(find(t.flagHome.x,t.flagHome.y,t.flagHome.z),null);
  assert.equal(find(cx,t.y,cz),null);assert.equal(find(cx,t.y+RISE-1,cz),null);
  assert.ok(localBlock(-6.751,6.751,RISE)&&localBlock(6.76,-6.76,RISE));
  const dx=Math.sin(scope.scopeYaw),dz=Math.cos(scope.scopeYaw),y=t.y+RISE;
  F.setLayer(y);
  try{
    assert.ok(F.hitCollider(cx,cz,.45));
    for(const distance of [1.1,1.2,1.5,1.85]){
      const x=cx-distance*dx,z=cz-distance*dz;
      assert.equal(find(x,y,z),q);assert.equal(F.hitCollider(x,z,.45),false);
      assert.equal(F.areaDeckAt(x,z,{}),y);
    }
  }finally{F.setLayer(null)}
  const camera=new T.PerspectiveCamera(63,1.7,.17,9000);
  camera.position.set(2,4,-8);camera.rotation.set(.3,-.1,.2);
  const pose=camera.quaternion.clone(),calls=[];
  const W={x:q.x-1.2*dx,z:q.z-1.2*dz,y,active:true,keys:{},joy:{},drags:new Map()};
  const a=harness(camera,W,{focusLandmark:id=>calls.push(id)},optics,TOWERS,toHarbor);
  assert.ok(a.enter(q));assert.ok(W.spyglass);assert.equal(camera.fov,20);
  assert.equal(camera.position.y,y+q.scopeEye);assert.ok(a.zoom(1));assert.equal(camera.fov,16);
  a.pan(.2,.1);assert.ok(a.zoom(-1));assert.ok(a.exit());
  assert.deepEqual(calls,[q.scopeTarget,null]);assert.equal(W.spyglass,false);
  assert.equal(camera.near,.17);assert.equal(camera.fov,63);
  assert.deepEqual(camera.position.toArray(),[2,4,-8]);assert.ok(camera.quaternion.equals(pose));
  W.y=t.y;assert.equal(a.enter(q),false);
 });
 for(const low of [true,false])test(t.id+' sightline and lens alignment at six zoom stops, '+(low?'Low':'High'),()=>{
  const root=buildTower(t,low);
  root.updateMatrixWorld(true);
  try{
    const O=new T.Vector3(cx+scope.scopeX,scope.y+scope.scopeEye,cz+scope.scopeZ);
    const axis=new T.Vector3(Math.sin(scope.scopeYaw),-Math.tan(scope.scopePitch),Math.cos(scope.scopeYaw)).normalize();
    const hit=new T.Raycaster(O.clone().addScaledVector(axis,.5),axis.clone().negate(),0,.6).intersectObject(root,true)[0];
    assert.ok(hit&&Math.abs(hit.distance-.479)<.005,'camera at front glass');
    const cam=new T.PerspectiveCamera(65,1.77,.12,1500),q=optics.focusLookoutSpyglass(cam,1);
    cam.position.copy(O);cam.lookAt(O.clone().add(axis));cam.updateMatrixWorld(true);
    while(optics.stepLookoutZoom(q,-1)){}
    const ray=new T.Raycaster(),stops=[];
    do{
      const fov=optics.lookoutScopeFov(q);stops.push(fov);
      optics.applyLookoutProjection(cam,fov,q.near);
      for(const x of [-.92,0,.92])for(const y of [-.92,0,.92]){
        ray.setFromCamera(new T.Vector2(x,y),cam);ray.near=q.near;ray.far=55;
        assert.equal(ray.intersectObject(root,true).length,0,'clear at '+[fov,x,y]);
      }
    }while(optics.stepLookoutZoom(q,1));
    assert.deepEqual(stops,[32,26,20,16,12,9]);
    const target=scope.scopeTarget==='hilltop_fort'?[-408,-44]:[-484,-380];
    const range=Math.hypot(target[0]-cx,target[1]-cz);
    for(let d=0;d<range-4;d+=2){
      const v=O.clone().addScaledVector(axis,d);
      assert.ok(v.y>F.H(v.x,v.z),'terrain at '+d);
    }
  }finally{disposeGuildHall(root)}
 });
}
test('opening the optic streams one distant landmark and releases it on exit',()=>{
 const root=new T.Group(),backup=AREA_MODS.splice(0,AREA_MODS.length);
 try{
  for(const id of ['hilltop_fort','blue_rook'])AREA_MODS.push({id,rect:[910,920,0,10],
    buildFar(){const g=new T.Group();g.name=id;return g;},build(){throw Error('full district loaded')}});
  const areas=createAreas({root,low:true}),tick=()=>areas.update({x:0,y:0,z:0},0);
  tick();assert.equal(root.children.length,0);
  for(const q of TOWERS.map(rookScope)){
    areas.focusLandmark(q.scopeTarget);tick();tick();
    assert.deepEqual(root.children.filter(o=>o.visible).map(o=>o.name),[q.scopeTarget]);
    areas.focusLandmark(null);tick();assert.equal(root.children.length,0);
  }
 }finally{AREA_MODS.splice(0,AREA_MODS.length,...backup)}
});

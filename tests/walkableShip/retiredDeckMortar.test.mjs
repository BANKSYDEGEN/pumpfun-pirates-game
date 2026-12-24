import '../helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import * as T from 'three';
const gradient={addColorStop(){}},ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local fixture only.');};globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js'),{pvpSkin}=await import('../../js/pvpSkins.js'),{disposeShip}=await import('../../js/ships.js'),{mountDeckSurface}=await import('../../js/dock/deckWalk.js'),{gunList}=await import('../../js/upgrades.js');
import test from 'node:test';
test('Max Diamond hull keeps actual firing stations, clears obsolete deck mortar art and walking obstruction',()=>{
 const mesh=compilePreview({hull:6,cannons:8,sails:6,range:6,armor:6,reload:6},{quality:'high',pvp:true,skin:pvpSkin('diamond'),flagMap:new T.Texture()});
 try{
  const u=mesh.userData,w=u.walkInfo;
  const former=[-.6317876686091679,.6317876686091679,11.090712331390844,12.606187090581942];
  // Exact v1145 former obstacle footprint on the fully fitted elite hull.
  assert.ok(!u.playerDeckProps.some(q=>q.every((v,i)=>Math.abs(v-former[i])<1e-8)));
  const frame={x:0,y:0,z:0,scale:1,yaw:0},W={x:0,y:w.deckY(former[2]),z:former[2]};
  const surf=mountDeckSurface(u,frame,()=>W);
  for(let z=former[2]+.035;z<former[3]-.035;z+=.04){
   const y=w.deckY(z),[xx,,zz]=surf.global(0,y,z);
   assert.equal(surf.deck.at(0,z,y)?.stage,'deck');
   assert.equal(surf.blocked(xx,zz),false);
   W.x=xx;W.z=zz;W.y=surf.ground(xx,zz);surf.layer(W.y);
  }
  // Actual merged trait art has no centre weapon standing on the deck.
  mesh.updateMatrixWorld(true);
  const root=u.body.getObjectByName('pvpLift')||u.body,traits=mesh.getObjectByName('upg-traits');
  assert.ok(traits);
  const meshes=[];traits.traverseVisible(o=>{if(o.isMesh&&!o.userData.outline)meshes.push(o);});
  assert.ok(meshes.length);
  const ray=new T.Raycaster();
  for(const x of [-.22,0,.22])for(const z of [11.6,11.7,11.8,11.9,12.0]){
    const y=w.deckY(z),a=root.localToWorld(new T.Vector3(x,y+1.55,z)),b=root.localToWorld(new T.Vector3(x,y+.055,z));
    ray.set(a,b.clone().sub(a).normalize());ray.far=a.distanceTo(b);
    assert.equal(ray.intersectObjects(meshes,false).length,0,'former centre mortar no longer rendered at '+x+'/'+z);
  }
  assert.equal(u.fireGuns,12);
  assert.equal(u.gunSlots.length,18);
  for(const side of ['port','star'])assert.equal(gunList({cannons:u.fireGuns,mesh},side).length,12);
 }finally{disposeShip(mesh);}
});

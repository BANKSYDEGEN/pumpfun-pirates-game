import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createNftAura} from '../js/dock/nftAura.js';
import {newBody,poseBody,PHYS} from '../js/onfoot/physics.js';
import {auraPreference,auraProof,clearAuraProof,rememberSignedAura,setAuraPreference,canShowPersonalAura} from '../js/collectionAuthority.js';

const W='A'.repeat(32),OTHER='B'.repeat(32);
test('local palette preference cannot grant entitlement, links wallets separately, and allowlists colors',()=>{
 assert.equal(auraPreference(W).color,'gold');
 assert.equal(setAuraPreference(W,{color:'ember'}),false);
 assert.equal(setAuraPreference(W,{color:'not-allowed'},{verified:true}),true);
 assert.deepEqual(auraPreference(W),{on:true,color:'gold'});
 setAuraPreference(W,{color:'sapphire',on:false},{verified:true});
 assert.deepEqual(auraPreference(W),{on:false,color:'sapphire'});
 assert.deepEqual(auraPreference(OTHER),{on:true,color:'gold'});
 assert.equal(canShowPersonalAura('wardrobe',{source:'live'},true),true);
 assert.equal(canShowPersonalAura('crew',{source:'live',owner:true},true),false);
});
test('signed NFT checks distinguish no NFT, unavailable provider, and wallet switch',()=>{
 clearAuraProof();rememberSignedAura(W,{holder:true,nftChecked:true,nftHolder:false},5);
 assert.equal(auraProof(W,7),'none');
 rememberSignedAura(W,{nftChecked:true,nftHolder:true},10);
 assert.equal(auraProof(W,7),'held');
 assert.equal(auraProof(OTHER,7),'checking');
 assert.equal(auraProof(W,150010),'checking');
 clearAuraProof();
 assert.equal(auraProof(W,10),'checking');
});
test('authored captain nested world position, ashore switch, first-person and no nearby crew glow before presence',async()=>{
 const scene=new T.Scene(),ship=new T.Group(),helm=new T.Group(),walk=new T.Group(),crew=new T.Group();
 ship.position.set(15,2,0);helm.position.set(-4,1,0);ship.add(helm,crew);scene.add(ship,walk);
 const c=new T.PerspectiveCamera();c.position.set(9,4,3);
 let local=helm,t=0,w=W,proof='held',shown=true,color='ember';
 const a=createNftAura({scene,local:()=>local,peers:()=>new Map(),net:()=> 'owner0123',wallet:()=>w,room:()=>'',enabled:()=>true,
  signedProof:()=>proof,showSelf:()=>shown,selfColor:()=>color,now:()=>t,call:()=>assert.fail('no room network mutation')});
 await a.tick(true,c); a.presentSelf(c);
 const sprite=scene.getObjectByName('local-verified-pirate-aura');
 assert.ok(sprite.visible&&sprite.parent===scene);
 assert.equal(sprite.position.x,11);assert.equal(sprite.position.y,4.14);
 assert.equal(sprite.material.uniforms.uTint.value.getHex(),0xff7152);assert.equal(crew.children.length,0);
 c.position.set(80,6,3);a.presentSelf(c);assert.ok(sprite.visible,'the local helm is not culled by the peer radius');
 c.position.set(9,4,3);
 local=walk;walk.position.set(4,11,0);a.presentSelf(c);
 assert.equal(sprite.position.x,4);assert.equal(sprite.position.y,12.14);
 a.presentSelf(c,true);const fx=scene.getObjectByName('personal-nft-aura-periphery');
 assert.ok(fx.visible);assert.ok(!sprite.visible);assert.equal(fx.material.uniforms.uTint.value.getHex(),0xff7152);
 shown=false;a.presentSelf(c,true);assert.ok(!fx.visible&&!sprite.visible);
 shown=true;proof='none';a.presentSelf(c,true);assert.ok(!fx.visible&&!sprite.visible);
 proof='held';w='';a.tick(true,c);a.presentSelf(c,true);assert.ok(!fx.visible&&!sprite.visible);
 a.clear();assert.equal(scene.getObjectByName('local-verified-pirate-aura'),undefined);
});

test('radiance follows the posed full body through treading, crawl, descent, ascent and shore',async()=>{
 const scene=new T.Scene(),actor=new T.Group(),camera=new T.PerspectiveCamera();
 scene.add(actor);
 const a=createNftAura({scene,local:()=>actor,peers:()=>new Map(),net:()=>'',wallet:()=>W,room:()=>'',
  enabled:()=>true,signedProof:()=>'held'});
 await a.tick(true,camera);
 const b=newBody();
 function pose(swim,speed,depth,vy,yaw){
  Object.assign(b,{swim,y:-depth,dip:swim?-.09:0});
  Object.assign(actor.userData,{swimDrive:Math.min(1,speed/3.4),diveDepth:depth,diveVy:vy});
  poseBody(actor,b,1,3,yaw,speed,1.2);
  a.presentSelf(camera,false,100);
  const glow=scene.getObjectByName('local-verified-pirate-aura');
  const chest=actor.localToWorld(new T.Vector3(0,1.14,0));
  assert.ok(glow.visible && glow.position.distanceTo(chest)<1e-6,'glow must stay on the tilted body');
  scene.updateMatrixWorld(true);camera.updateMatrixWorld();glow.onBeforeRender(null,scene,camera);
  const points=glow.material.uniforms.uSource.value;
  const head=actor.localToWorld(new T.Vector3(0,1.78,0)),foot=actor.localToWorld(new T.Vector3(-.12,.11,.04));
  assert.ok(new T.Vector3().copy(points[0]).distanceTo(head)<1e-6,'head source follows the body in each swim pose');
  assert.ok(new T.Vector3().copy(points[16]).distanceTo(foot)<1e-6,'foot source follows pitch and yaw');
  for(const pt of points){const v=new T.Vector3().copy(pt).applyMatrix4(camera.matrixWorldInverse);assert.ok(glow.material.uniforms.uBack.value>=-v.z+pt.w);}
  return glow;
 }
 const glow=pose(true,5,PHYS.float,0,Math.PI/2);
 const sideHead=new T.Vector3().copy(glow.material.uniforms.uSource.value[0]);
 pose(true,5,PHYS.float,0,0);
 assert.ok(sideHead.distanceTo(glow.material.uniforms.uSource.value[0])>.1,'body radiation changes direction through crawl turns');
 pose(true,0,PHYS.float,0,-.8);
 pose(true,4,5,-2.45,-Math.PI/2);
 assert.ok(glow.material.uniforms.uSource.value[0].y<0,'head follows descent under water');
 pose(true,0,4,0,.5);
 pose(true,3,2,3.4,2.4);
 pose(false,0,0,0,0);
 assert.ok(glow.material.uniforms.uSource.value[0].y>glow.material.uniforms.uSource.value[16].y,'upright shore body restores the head above feet');
 assert.equal(scene.children.filter(o=>o.name==='local-verified-pirate-aura').length,1);
 a.clear();
});

test('two swimmers share radiance geometry but keep independent source and camera depth',async()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),left=new T.Group(),right=new T.Group();
 scene.add(left,right);
 const swimmers=new Map([['peer0001',{pirate:{object:left}}],['peer0002',{pirate:{object:right}}]]);
 const a=createNftAura({scene,local:()=>null,peers:()=>swimmers,net:()=>'local001',room:()=>'harbor',
  enabled:()=>true,wallet:()=>'',low:true,now:()=>100,
  call:async()=>({ok:true,peers:{peer0001:5000,peer0002:5000}})});
 const body=Object.assign(newBody(),{swim:true,y:-PHYS.float});
 poseBody(left,body,-1,0,Math.PI/2,5,0);
 poseBody(right,body,1,0,-Math.PI/2,5,0);
 await a.tick(true,camera);a.tick(true,camera);
 const l=left.children[0],r=right.children[0];
 assert.equal(l.geometry,r.geometry);assert.notEqual(l.material,r.material);
 scene.updateMatrixWorld(true);camera.updateMatrixWorld();l.onBeforeRender(null,scene,camera);r.onBeforeRender(null,scene,camera);
 const headL=l.material.uniforms.uSource.value[0].clone(),headR=r.material.uniforms.uSource.value[0].clone();
 assert.notEqual(headL.x,headR.x);
 const backL=l.material.uniforms.uBack.value;
 camera.rotation.y=Math.PI/2;a.tick(true,camera);camera.updateMatrixWorld();l.onBeforeRender(null,scene,camera);r.onBeforeRender(null,scene,camera);
 assert.ok(headL.equals(l.material.uniforms.uSource.value[0])&&headR.equals(r.material.uniforms.uSource.value[0]),'camera turns must not move world sources');
 assert.notEqual(backL,l.material.uniforms.uBack.value);
 let released=0;
 for(const item of [l.material,r.material,l.geometry])item.addEventListener('dispose',()=>released++);
 swimmers.delete('peer0001');a.tick(true,camera);
 assert.equal(released,1);assert.ok(!l.parent && r.visible);
 a.clear();assert.equal(released,3);
});

test('local chest follows actual scaled body while captain helm retains world height',async()=>{
 const scene=new T.Scene(),nested=new T.Group(),actor=new T.Group(),camera=new T.PerspectiveCamera();
 scene.add(nested);nested.add(actor);nested.position.set(4,2,-1);
 const a=createNftAura({scene,local:()=>actor,peers:()=>new Map(),net:()=>'',wallet:()=>W,room:()=>'',enabled:()=>true,signedProof:()=>'held'});
 actor.rotation.x=1.05;actor.scale.set(1.04,.92,1.04);nested.rotation.z=.1;
 await a.tick(true,camera);a.presentSelf(camera,false,100);
 const g=scene.getObjectByName('local-verified-pirate-aura');
 assert.ok(g.position.distanceTo(actor.localToWorld(new T.Vector3(0,1.14,0)))<1e-6);
 actor.userData.captain=true;a.presentSelf(camera,false,100);
 assert.ok(g.position.distanceTo(actor.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,1.14,0)))<1e-6);
 scene.updateMatrixWorld(true);camera.updateMatrixWorld();g.onBeforeRender(null,scene,camera);assert.ok(new T.Vector3().copy(g.material.uniforms.uSource.value[0]).distanceTo(actor.localToWorld(new T.Vector3(0,1.78,0)))<1e-6);a.clear();
});

test('near clipped 3P and adaptive cave eye suppress only own aura draw; peer status and manual FP recover',async()=>{
 const scene=new T.Scene(),local=new T.Group(),peer=new T.Group(),camera=new T.PerspectiveCamera();
 scene.add(local,peer);peer.position.x=2;camera.position.set(0,1.5,4);
 let calls=0;const a=createNftAura({scene,local:()=>local,peers:()=>new Map([['peer0001',{pirate:{object:peer}}]]),net:()=> 'local0001',wallet:()=>'',room:()=> 'harbor',enabled:()=>true,prestigeSelf:()=>true,
  call:async()=>{calls++;return {ok:true,prestigePeers:{peer0001:5000}}},now:()=>10});
 await a.tick(true,camera);await a.tick(true,camera);a.presentSelf(camera);
 const sprite=scene.getObjectByName('local-verified-prestige-silver-aura'),remote=peer.getObjectByName('verified-prestige-silver-aura');
 assert.ok(sprite?.visible&&remote?.visible);
 camera.position.set(0,1.5,.05);a.presentSelf(camera);assert.equal(sprite.visible,false);assert.equal(remote.visible,true);
 camera.position.set(0,1.5,4);a.presentSelf(camera,true,10,true);assert.equal(sprite.visible,false);assert.equal(remote.visible,true);
 a.presentSelf(camera,true);assert.ok(scene.getObjectByName('personal-nft-aura-periphery').visible);
 a.presentSelf(camera);assert.ok(sprite.visible);assert.equal(calls,1);a.clear();
});

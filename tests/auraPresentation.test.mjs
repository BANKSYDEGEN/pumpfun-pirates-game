import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createNftAura} from '../js/dock/nftAura.js';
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
  signedProof:()=>proof,showSelf:()=>shown,selfColor:()=>color,now:()=>t,makeMaterial:()=>new T.SpriteMaterial(),call:()=>assert.fail('no room network mutation')});
 await a.tick(true,c); a.presentSelf(c);
 const sprite=scene.getObjectByName('local-verified-pirate-aura');
 assert.ok(sprite.visible&&sprite.parent===scene);
 assert.equal(sprite.position.x,11);assert.equal(sprite.position.y,4.14);
 assert.equal(sprite.material.color.getHex(),0xff7152);assert.equal(crew.children.length,0);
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

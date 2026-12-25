import './helpers/threeRegister.mjs';import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {createPrestigeAuraProof,prestigeAuraEligible,PRESTIGE_SILVER} from '../js/dock/prestigeAura.js';
import {createNftAura} from '../js/dock/nftAura.js';
test('prestige reward uses only verified account response, legacy eligibility or old authoritative XP field, never local ship level',()=>{
 for(const p of [null,{prestige:10},{ok:true,enabled:false,prestige:3},{ok:true,enabled:true,prestige:0,shipPrestige:8},{ok:true,enabled:true,prestige:'1'}, {ok:true,enabled:true,prestige:101}])assert.equal(prestigeAuraEligible(p),false);
 for(const x of [1,2,100])assert.equal(prestigeAuraEligible({ok:true,enabled:true,prestige:x}),true);
 for(const p of [
  {ok:true,enabled:true,prestige:0,silverAuraEligible:true},
  {ok:true,enabled:true,prestige:1,silverAuraEligible:true}
 ])assert.equal(prestigeAuraEligible(p),true);
 for(const p of [
  {ok:false,enabled:true,prestige:0,silverAuraEligible:true},
  {ok:true,enabled:false,prestige:0,silverAuraEligible:true},
  {ok:true,enabled:true,prestige:0,silverAuraEligible:'true'},
  {ok:true,enabled:true,prestige:0,silverAuraEligible:1},
  {ok:true,enabled:true,prestige:1,silverAuraEligible:false},
  {ok:true,enabled:true,prestige:1,silverAuraEligible:null},
  {ok:true,enabled:true,prestige:0,silver_aura_eligible:true},
  {ok:true,enabled:true,prestige:0,shipPrestige:3}
 ])assert.equal(prestigeAuraEligible(p),false);
});
test('identity/generation check rejects stale asynchronous prestige, shares bounded poll, expires prior proof',async()=>{
 let now=0,id='a',resolve,calls=0;const p=createPrestigeAuraProof({now:()=>now,capture:()=>{const s=id;return()=>id===s;},read:()=>{calls++;return new Promise(r=>resolve=r)}});
 const first=p.tick(true);await Promise.resolve();p.tick(true);assert.equal(calls,1);
 id='b';p.invalidate();resolve({ok:true,enabled:true,prestige:1});await first;assert.equal(p.visible(),false);
 const next=p.tick(true);await Promise.resolve();resolve({ok:true,enabled:true,prestige:1});await next;assert.equal(p.visible(),true);
 now=59000;p.tick(true);assert.equal(calls,2);now=61000;const retry=p.tick(true);await Promise.resolve();resolve(null);await retry;assert.equal(p.visible(),true);
 now=120001;assert.equal(p.visible(),false);p.tick(false);assert.equal(p.visible(),false);
});
test('silver shares existing local sprite/texture and first-person effect; selected NFT tint retains priority',async()=>{
 const scene=new T.Scene(),actor=new T.Group(),cam=new T.PerspectiveCamera(),map=new T.Texture();scene.add(actor);cam.position.set(0,1.5,4);let silver=true,proof='none',w='',shown=true;
 const a=createNftAura({scene,local:()=>actor,peers:()=>new Map(),net:()=>'',room:()=>'',wallet:()=>w,enabled:()=>true,signedProof:()=>proof,showSelf:()=>shown,prestigeSelf:()=>silver,selfColor:()=> 'ember',makeMaterial:()=>new T.SpriteMaterial({map})});
 await a.tick(true,cam);a.presentSelf(cam);let sprite=scene.getObjectByName('local-verified-prestige-silver-aura');assert.ok(sprite?.visible);assert.equal(sprite.material.color.getHex(),PRESTIGE_SILVER);
 a.presentSelf(cam,true);assert.equal(scene.getObjectByName('personal-nft-aura-periphery').material.uniforms.uTint.value.getHex(),PRESTIGE_SILVER);assert.equal(sprite.visible,false);
 shown=false;a.presentSelf(cam);assert.equal(sprite.visible,false);shown=true;w='A'.repeat(32);proof='held';await a.tick(true,cam);a.presentSelf(cam);assert.equal(scene.getObjectByName('local-verified-pirate-aura'),sprite);assert.equal(sprite.material.color.getHex(),0xff7152);assert.equal(scene.children.filter(x=>x.isSprite).length,1);
 proof='none';silver=false;a.presentSelf(cam);assert.equal(sprite.visible,false);a.clear();
});
test('peer silver requires explicit response map and expires; peer-declared prestige cannot grant glow',async()=>{
 const peer=new T.Group(),other=new T.Group(),cam=new T.PerspectiveCamera();let t=0;
 const a=createNftAura({local:()=>null,peers:()=>new Map([['peer0001',{pirate:{object:peer}}],['peer0002',{pirate:{object:other},prestige:10}]]),net:()=> 'viewer001',room:()=> 'harbor',wallet:()=>'',enabled:()=>true,now:()=>t,makeMaterial:()=>new T.SpriteMaterial(),call:async()=>({ok:true,holder:false,peers:{},prestigePeers:{peer0001:1000}})});
 await a.tick(true,cam);await a.tick(true,cam);assert.equal(peer.children[0].name,'verified-prestige-silver-aura');assert.equal(peer.children[0].material.color.getHex(),PRESTIGE_SILVER);assert.equal(other.children.length,0);
 t=1001;a.tick(true,cam);assert.equal(peer.children[0].visible,false);a.clear();
});

test('legacy eligibility grants only current account proof; explicit server denial clears it',async()=>{
 let now=0,id='legacy',reply={ok:true,enabled:true,prestige:0,silverAuraEligible:true};
 const p=createPrestigeAuraProof({now:()=>now,capture:()=>{const s=id;return()=>s===id},read:async()=>reply});
 await p.tick(true);assert.equal(p.visible(),true);
 now=61000;reply={ok:true,enabled:true,prestige:0,silverAuraEligible:false};await p.tick(true);assert.equal(p.visible(),false);
 now=122000;reply={ok:true,enabled:true,prestige:0,silverAuraEligible:true};await p.tick(true);assert.equal(p.visible(),true);
 id='other';p.invalidate();assert.equal(p.visible(),false);reply={ok:true,enabled:true,prestige:0,shipPrestige:10};await p.tick(true);assert.equal(p.visible(),false);
});

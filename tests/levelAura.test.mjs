import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
 createLevelAuraProof,milestoneFromProgress,milestoneStyle,decodePeerMilestone
} from '../js/dock/levelAura.js';
const THREE=await import('three');
const {createNftAura}=await import('../js/dock/nftAura.js');
const {PRESTIGE_SILVER}=await import('../js/dock/prestigeAura.js');
const prog=level=>({ok:true,enabled:true,progressionMode:'continuous',level});
const pref=(through,selection=0)=>({ok:true,protocol:'level_aura_v1',progressionMode:'continuous',through,selection});

test('only verified continuous levels unlock all 50-level milestones with deterministic colors/styles',()=>{
 for(const x of [null,{level:100},{ok:true,enabled:false,level:100},{ok:true,enabled:true,level:100},{...prog(100),level:'100'}])assert.equal(milestoneFromProgress(x),null);
 assert.equal(milestoneFromProgress(prog(49)),0);assert.equal(milestoneFromProgress(prog(50)),50);assert.equal(milestoneFromProgress(prog(149)),100);assert.equal(milestoneFromProgress(prog(200)),200);
 assert.equal(milestoneFromProgress(prog(238163)),238150);
 for(const n of [50,100,150,200,400,450,1000,238150]){assert.deepEqual(milestoneStyle(n),milestoneStyle(n));assert.ok(/^#[\da-f]{6}$/.test(milestoneStyle(n).css));}
 assert.equal(new Set([50,100,150,200].map(n=>milestoneStyle(n).rgb)).size,4);
 for(const n of [0,49,51,50.5,238200,'50'])assert.equal(milestoneStyle(n),null);
});
test('signed progression + server preference intersect, choose previously earned tier and auto, expiry and identity guards',async()=>{
 let t=1000,id='a',p=prog(150),response=pref(150),calls=[];
 const a=createLevelAuraProof({now:()=>t,capture:()=>{const x=id;return()=>x===id;},read:async()=>p,
  call:async b=>{calls.push(b);return b.selection===undefined?response:pref(150,b.selection);}});
 await a.refresh();assert.deepEqual(a.current(),{ready:true,through:150,selection:0,milestone:150,explicit:false});
 assert.equal(await a.select(200),false);assert.equal(calls.length,1);
 assert.equal(await a.select(50),true);assert.equal(a.current().milestone,50);assert.equal(a.current().explicit,true);
 assert.equal(await a.select(0),true);assert.equal(a.current().milestone,150);assert.equal(a.current().explicit,false);
 p=prog(99);response=pref(150);await a.refresh(true);assert.equal(a.current().milestone,50);
 t+=120001;assert.equal(a.current().ready,false);
 p=prog(250);response=pref(250);await a.refresh(true);assert.equal(a.current().milestone,250);
 id='b';assert.equal(a.current().ready,false);
});
test('stale async reply / locked receipt never grants a local appearance',async()=>{
 let id='one',reply;
 const a=createLevelAuraProof({capture:()=>{const x=id;return()=>x===id;},read:async()=>prog(100),call:()=>new Promise(r=>{reply=r;})});
 const flight=a.refresh();await new Promise(r=>setImmediate(r));id='two';reply(pref(100,100));await flight;
 assert.equal(a.current().milestone,0);
 const b=createLevelAuraProof({capture:()=>()=>true,read:async()=>prog(100),call:async()=>pref(200,150)});
 await b.refresh();assert.equal(b.current().ready,false);
});
function fixture(opts={}){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),actor=new THREE.Group(),peer=new THREE.Group();
 camera.position.set(0,1.5,4);scene.add(actor,peer);const clock={t:1000};
 const peers=new Map([['peer0001',{pirate:{object:peer}}]]);
 const aura=createNftAura({scene,local:()=>actor,peers:()=>peers,net:()=> 'self0001',room:()=> 'Harbor #1',wallet:()=>'',enabled:()=>true,now:()=>clock.t,...opts});
 const show=()=>{aura.presentSelf(camera);return scene.children.find(o=>o.visible&&o.name.startsWith('local-'))};
 return {scene,aura,peer,camera,clock,show,peers};
}
const color=mesh=>mesh.material.uniforms.uTint.value.getHex();
test('existing owner preview and NFT/legacy auto priority retained, explicit earned milestone uses one glow and first-person tint',async()=>{
 let proof='none',legacy=true,shown=true,selected={milestone:100,explicit:false},owner=false;
 const a=fixture({wallet:()=> 'A'.repeat(32),signedProof:()=>proof,prestigeSelf:()=>legacy,showSelf:()=>shown,levelSelf:()=>selected,ownerPreview:()=>owner,linkedOwnerPreview:()=>true,call:async()=>({ok:true})});
 await a.aura.tick(true,a.camera);
 assert.equal(color(a.show()),PRESTIGE_SILVER);
 proof='held';assert.notEqual(a.show().name,'local-verified-level-aura');
 selected={milestone:50,explicit:true};const glow=a.show();assert.equal(glow.name,'local-verified-level-aura');assert.equal(color(glow),milestoneStyle(50).rgb);
 assert.equal(glow.material.uniforms.uLevelStyle.value,milestoneStyle(50).style);
 a.aura.presentSelf(a.camera,true);assert.equal(color(a.scene.getObjectByName('personal-nft-aura-periphery')),milestoneStyle(50).rgb);
 proof='none';owner=true;assert.equal(a.show().name,'local-owner-aura-preview');
 owner=false;shown=false;assert.equal(a.show(),undefined);a.aura.clear();
});
test('remote milestone only verified projection, old peers preserve NFT/silver behavior, expiry and malformed values fail closed',async()=>{
 let response={ok:true,holder:false,peers:{},prestigePeers:{peer0001:45000},levelAuraPeers:{peer0001:{milestone:50,explicit:true,ttl:45000}}};
 const a=fixture({call:async()=>response});
 await a.aura.tick(true,a.camera);await a.aura.tick(true,a.camera);
 assert.equal(a.peer.children[0].name,'verified-level-aura');assert.equal(color(a.peer.children[0]),milestoneStyle(50).rgb);
 response={ok:true,peers:{},prestigePeers:{peer0001:45000}};a.clock.t+=30001;await a.aura.tick(true,a.camera);await a.aura.tick(true,a.camera);assert.equal(a.peer.children[0].name,'verified-prestige-silver-aura');
 response={ok:true,peers:{},levelAuraPeers:{peer0001:{milestone:51,explicit:true,ttl:45000}}};a.peers.get('peer0001').level=9999;
 a.clock.t+=30001;await a.aura.tick(true,a.camera);await a.aura.tick(true,a.camera);assert.equal(a.peer.children[0].visible,false);
 assert.equal(decodePeerMilestone({milestone:50,explicit:true,ttl:0}),null);a.aura.clear();
});

import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fixture} from './helpers/bridgeFootFixture.mjs';
import {fakeDom} from './helpers/fakeDom.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
const low=process.env.PFP_TIER!=='high';
const baseline=process.env.PFP_BASE;
const root=baseline?pathToFileURL(baseline+'/'):new URL('../',import.meta.url);
const from=x=>import(new URL(x,root));
const {floor,path,pt,HB}=fixture(low);
const deck=process.env.PFP_ROUTE==='deck';
const {doc}=fakeDom();doc.baseURI='file:///';globalThis.self=globalThis;
const create=doc.createElement;doc.createElement=tag=>{const el=create(tag);if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});return el;};
globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
GLTFLoader.prototype.loadAsync=async url=>{const src=readFileSync(new URL(new URL(url,'file:///').pathname.slice(1),root));const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);loader.register(()=>({name:'geom',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));return loader.parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),'');};
T.TextureLoader.prototype.load=()=>new T.Texture();
const {createFollowers}=await from('js/onfoot/followers.js'),{createWalker}=await from('js/onfoot/walker.js'),{shoreCrewBlocks}=await from('js/dock/deckWalk.js'),{gfxFlags}=await from('js/phoneMode.js'),{setCrewLoadout}=await from('js/crewLoadout.js');
Object.assign(gfxFlags,{ultra:false,compact:low,phoneMode:low,nativeTex:!low});setCrewLoadout({crewhat:'none',crewoutfit:'shirtless',crewpants:'classic_pants',crewboots:'boots_classic'});
const scene=new T.Scene(),cam=new T.PerspectiveCamera(),raw={ground:floor.groundAt,stand:floor.groundAt,water:floor.waterAt,deckAt:floor.areaDeckAt,blocked:floor.blocked,layer:floor.setLayer};
let team,walker;
const world={...raw,blocked:(x,z,px,pz)=>raw.blocked(x,z,px,pz)||(team?.active&&shoreCrewBlocks(raw,walker.w,team.list,x,z,px,pz))};
walker=createWalker({camera:cam,canvas:doc.createElement('canvas'),world,pirate:{object:new T.Group(),update(){}},touch:low,low,canExplore:()=>true});
const W=walker.w;
walker.enter(...(deck?pt(8):[-620,-120]),deck?HB.yaw:0);W.look=Infinity;
team=createFollowers({scene,world:raw,walker,low,stageLocal:true,shoreRoster:{health:()=>100},lookSeedOf:i=>i});
for(let i=0;i<5;i++)team.prepareNext();
for(let i=0;i<200&&!team.list.every(c=>c.p.viewLook.v4?.gearKey);i++)await new Promise(r=>setImmediate(r));
assert.equal(team.list.length,3);assert.ok(team.list.every(c=>c.p.viewLook.v4?.gearKey&&c.p.viewLook.v4.v7),'real staged native rigs loaded');
const identities=team.list.map(c=>[c,c.p.object,c.p.viewLook.v4,c.p.viewLook.v4.gearTicket]);
team.enter(true);Math.random=()=>.375;
let min=Infinity,capMin=Infinity,overlap=0,compOverlap=0,maxStep=0,frames=0,wet=0,terrain=0;
const physical=createHash('sha256');
function step(dt=.05){
 const prev=team.list.map(c=>[c.x,c.z]);walker.update(dt);team.update(dt,cam);frames++;
 physical.update(JSON.stringify([W.x,W.y,W.z,...team.list.map(c=>[c.x,c.y,c.z,c.speed,c.body.air,c.body.swim])])+'\n');
 for(const [i,c]of team.list.entries()){
  assert.equal(c,identities[i][0]);assert.equal(c.p.object,identities[i][1]);assert.equal(c.p.viewLook.v4,identities[i][2]);assert.equal(c.p.viewLook.v4.gearTicket,identities[i][3]);
  const delta=Math.hypot(c.x-prev[i][0],c.z-prev[i][1]);maxStep=Math.max(maxStep,delta);
  if(c.body.air||c.body.swim)wet++;
  raw.layer(c.y);try{if(raw.blocked(c.x,c.z))terrain++;}finally{raw.layer(null);}
  const d=Math.hypot(c.x-W.x,c.z-W.z);capMin=Math.min(capMin,d);if(d<.54)overlap++;
  for(let j=0;j<i;j++){const d=Math.hypot(c.x-team.list[j].x,c.z-team.list[j].z);min=Math.min(min,d);if(d<.90)compOverlap++;}
 }
}
for(let i=0;i<20;i++)step();
const [x,z]=[W.x,W.z];
const route=deck?[pt(14),pt(6),pt(11),pt(8)]:[[x,z+5],[x+4,z+5],[x+4,z+1],[x,z+1],[x,z+5],[x,z-4],[x+4,z-4],[x,z]],marks=[];
for(const [xx,zz] of route){
 let n=0;
 while(Math.hypot(W.x-xx,W.z-zz)>.15&&n++<400){
  W.camYaw=Math.atan2(xx-W.x,zz-W.z);
  if(low)Object.assign(W.joy,{on:true,x:0,y:-.61});
  else W.keys.KeyW=true;
  step();
 }
 W.keys.KeyW=false;W.joy.on=false;W.joy.x=W.joy.y=0;for(let i=0;i<6;i++)step();
 marks.push(n);assert.ok(n<400,'captain reaches each waypoint naturally');
}
for(let i=0;i<100;i++)step();
const result={low,baseline:!!baseline,deck,min,capMin,overlap,compOverlap,maxStep,frames,wet,terrain,marks,physical:physical.digest('hex'),final:team.list.map(c=>[c.x,c.z])};console.log('actual crew shore yield',JSON.stringify(result));
assert.ok(maxStep<.50,'no new teleport in frame sequence');
if(!baseline&&!deck){assert.ok(compOverlap<20,'ordinary dry crowd separation');assert.ok(overlap<4,'captain overlap bounded');assert.equal(wet,0);}
team.dispose();

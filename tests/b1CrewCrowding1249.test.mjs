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
const {floor,F}=fixture(low);
const {coastLayout}=await from('js/dock/layout.js'),{createHarborDeckLookup}=await from('js/dock/world.js');
const layout=await coastLayout(),berth=layout.berths.find(b=>b.id==='B1'),toF=layout.harborToFoot;
let layerY=null;const deckAt=createHarborDeckLookup(layout.decks,()=>layerY);
const deck=process.env.PFP_ROUTE==='deck';
const {doc}=fakeDom();doc.baseURI='file:///';globalThis.self=globalThis;
const create=doc.createElement;doc.createElement=tag=>{const el=create(tag);if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});return el;};
globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
GLTFLoader.prototype.loadAsync=async url=>{const src=readFileSync(new URL(new URL(url,'file:///').pathname.slice(1),root));const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);loader.register(()=>({name:'geom',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));return loader.parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),'');};
T.TextureLoader.prototype.load=()=>new T.Texture();
const {createFollowers}=await from('js/onfoot/followers.js'),{createWalker}=await from('js/onfoot/walker.js'),{shoreCrewBlocks}=await from('js/dock/deckWalk.js'),{gfxFlags}=await from('js/phoneMode.js'),{setCrewLoadout}=await from('js/crewLoadout.js');
Object.assign(gfxFlags,{ultra:false,compact:low,phoneMode:low,nativeTex:!low});setCrewLoadout({crewhat:'none',crewoutfit:'shirtless',crewpants:'classic_pants',crewboots:'boots_classic'});
const scene=new T.Scene(),cam=new T.PerspectiveCamera();
const ground=(x,z)=>Math.max(deckAt(x,z)??-Infinity,floor.groundAt(...toF(x,z)));
const raw={ground,stand:ground,water:(x,z)=>deckAt(x,z)!=null?null:floor.waterAt(...toF(x,z)),deckAt,
 blocked:(x,z,px,pz)=>deckAt(x,z)!=null?(deckAt.railHit(x,z)||F.hitCollider(...toF(x,z),.45,...(px==null?[]:toF(px,pz)))):floor.blocked(...toF(x,z),...(px==null?[]:toF(px,pz))),layer:y=>{layerY=y;floor.setLayer(y);}};
let team,walker;
const world={...raw,blocked:(x,z,px,pz)=>raw.blocked(x,z,px,pz)||(team?.active&&shoreCrewBlocks(raw,walker.w,team.list,x,z,px,pz))};
walker=createWalker({camera:cam,canvas:doc.createElement('canvas'),world,pirate:{object:new T.Group(),update(){}},touch:low,low,canExplore:()=>true});
const W=walker.w;
walker.enter(berth.ashore.x,berth.ashore.z,-Math.PI/2);W.look=Infinity;
team=createFollowers({scene,world:raw,walker,low,stageLocal:true,shoreRoster:{health:()=>100},lookSeedOf:i=>i});
for(let i=0;i<5;i++)team.prepareNext();
for(let i=0;i<200&&!team.list.every(c=>c.p.viewLook.v4?.gearKey);i++)await new Promise(r=>setImmediate(r));
assert.equal(team.list.length,3);assert.ok(team.list.every(c=>c.p.viewLook.v4?.gearKey&&c.p.viewLook.v4.v7),'real staged native rigs loaded');
const identities=team.list.map(c=>[c,c.p.object,c.p.viewLook.v4,c.p.viewLook.v4.gearTicket]);
team.enter(true);Math.random=()=>.375;
let min=Infinity,capMin=Infinity,overlap=0,compOverlap=0,maxStep=0,frames=0,wet=0,terrain=0,wideCap=0,wideMates=0,contacts=[];
const physical=createHash('sha256');
function step(dt=.05){
 const prev=team.list.map(c=>[c.x,c.z]);walker.update(dt);team.update(dt,cam);frames++;
 physical.update(JSON.stringify([W.x,W.y,W.z,...team.list.map(c=>[c.x,c.y,c.z,c.speed,c.body.air,c.body.swim])])+'\n');
 for(const [i,c]of team.list.entries()){
  assert.equal(c,identities[i][0]);assert.equal(c.p.object,identities[i][1]);assert.equal(c.p.viewLook.v4,identities[i][2]);assert.equal(c.p.viewLook.v4.gearTicket,identities[i][3]);
  const delta=Math.hypot(c.x-prev[i][0],c.z-prev[i][1]);maxStep=Math.max(maxStep,delta);
  if(c.body.air||c.body.swim)wet++;
  raw.layer(c.y);try{if(raw.blocked(c.x,c.z))terrain++;}finally{raw.layer(null);}
  const wide=b=>{const d0=raw.deckAt(b.x,b.z);if(!Number.isFinite(d0)||Math.abs(d0-b.y)>.45)return false;for(let j=0;j<8;j++){const a=j*Math.PI/4,x=b.x+1.05*Math.cos(a),z=b.z+1.05*Math.sin(a),h=raw.deckAt(x,z);if(!Number.isFinite(h)||Math.abs(h-b.y)>.45||raw.blocked(x,z,b.x,b.z))return false;}return true;};
  const d=Math.hypot(c.x-W.x,c.z-W.z);capMin=Math.min(capMin,d);if(d<.54){overlap++;if(wide(c)&&wide(W)){wideCap++;contacts.push([frames,i,d,W.x,W.z,c.x,c.z]);}}
  for(let j=0;j<i;j++){const d=Math.hypot(c.x-team.list[j].x,c.z-team.list[j].z);min=Math.min(min,d);if(d<.90){compOverlap++;if(wide(c)&&wide(team.list[j]))wideMates++;}}
 }
}

function walk(x,z){let n=0;while(Math.hypot(W.x-x,W.z-z)>.16&&n++<400){W.camYaw=Math.atan2(x-W.x,z-W.z);W.keys.KeyW=true;step();}W.keys.KeyW=false;for(let i=0;i<12;i++)step();assert(n<400,'captain reaches real berth path');}

for(let i=0;i<40;i++)step();
for(const [x,z] of [[216,-93],[222,-92],[216,-93],[222,-92],[228,-92],[216,-92],[222,-92]])walk(x,z);
for(let i=0;i<80;i++)step();
assert.equal(wet,0);assert.equal(terrain,0);assert(maxStep<.50);
console.log('B1 CROWD',JSON.stringify({low,min,capMin,overlap,compOverlap,wideCap,wideMates,frames,wet,terrain,maxStep,contacts:contacts.slice(0,10),physical:physical.digest('hex')}));
if(!baseline){assert(min>=.9-1e-7,'ordinary pier companion separation');assert.equal(compOverlap,0);assert.equal(wideCap,0,'no captain body overlap in a supported open wharf pocket');assert(capMin>.45,'brief narrow egress cannot cross through the torso');}
team.dispose();

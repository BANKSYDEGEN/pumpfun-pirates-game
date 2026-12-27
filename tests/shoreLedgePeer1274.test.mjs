import {writeFileSync as requireWrite} from 'node:fs';
import './helpers/threeRegister.mjs';
const T=await import('three');
import assert from 'node:assert/strict';
import test from 'node:test';
import {fakeDom} from './helpers/fakeDom.mjs';
const dom=fakeDom({search:'?coast=1'});
const gradient={addColorStop(){}};
const ctx=new Proxy({measureText:s=>({width:s.length*8}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(k.includes('Gradient')?()=>gradient:()=>ctx)});
const make=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(make(t),{getContext:()=>ctx});
dom.doc.createElementNS=(_n,t)=>dom.doc.createElement(t);
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.());}};
globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
const F=await import('../js/island/foot.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const scene=new T.Scene(),m=new T.MeshLambertMaterial(),MATS=new Proxy({}, {get:()=>m});
const foot=F.createFoot({scene,MATS,OUT:MATS,low:process.env.TOP_HIGH!=="1",atlas:{R:new Proxy({}, {get:()=>[0,0,1,1]})},uTime:{value:0},uWaves:{value:0},decorHulls:false});
foot.addWharfCrates();
const boxes=F.MAP_BOXES().filter(o=>o.walkTop);
const uv=(o,x,z)=>[o.x+o.c*x+o.s*z,o.z-o.s*x+o.c*z];
const {coastLayout}=await import('../js/dock/layout.js');
const {createHarborDeckLookup}=await import('../js/dock/world.js');
const {ledgeMantle}=await import('../js/dock/ledgeMantle.js');
const layout=await coastLayout(),toF=layout.harborToFoot,toH=layout.footToHarbor;
let level=null;
const layer=y=>{level=y;foot.setLayer(y);};
const deck=createHarborDeckLookup(layout.decks,()=>level);
function ground(x,z){return Math.max(deck(x,z)??-Infinity,foot.groundAt(...toF(x,z)));}
function water(x,z){return deck(x,z)!=null?null:foot.waterAt(...toF(x,z));}
function blocked(x,z,px,pz){
  if(deck(x,z)!=null)return F.hitCollider(...toF(x,z),.45,...(px==null?[]:toF(px,pz)))||deck.railHit(x,z);
  return foot.blocked(...toF(x,z),...(px==null?[]:toF(px,pz)));
}
const jumpCeiling=(x,z,h)=>foot.jumpCeiling(...toF(x,z),h);
const world={layer,ground,water,blocked,jumpCeiling,mantleBuffer:.24,shoreMotionAllowed:()=>true};
world.mantle=ledgeMantle({at:F.climbTopAt,toF,ground,water,blocked,layer,getLayer:()=>level,
  clearance:(x,y,z)=>(jumpCeiling(x,z,y)??Infinity)>y+1.78});
function setup(pos,yaw,fps=60){
  const pirate={object:new T.Group(),update(){}};
  const walker=createWalker({camera:new T.PerspectiveCamera(),canvas:new EventTarget(),world,pirate,low:true});
  walker.enter(...toH(...pos),yaw);
  const w=walker.w;
  w.look=Infinity;
  const tick=(s=1/fps)=>{for(let i=0;i<Math.round(s*fps);i++)walker.update(1/fps);};
  return {walker,w,tick};
}
const pilly=boxes.find(o=>o.x===-507&&o.z===580);

const {createFootNet}=await import('../js/onfoot/net.js');
const {stanceCode,ladderWeight,shoreHangCode,shoreHang,legacyStanceCode}=await import('../js/onfoot/stanceMotion.js');
const oldStance={stanceCode:w=>w?.ride&&w.ridePose==='ladder'?3+Math.round(20*Math.max(0,Math.min(1,w.ladderOver||0))):w?.slide?2:w?.crouch?1:0,ladderWeight:(code,fy)=>Number.isInteger(code)&&code>=3&&code<=23&&Number.isFinite(fy)?(code-3)/20:null,readStance:(d,c)=>{d.slide=c===2;d.crouch=d.slide||c===1;}};
const {Batcher}=await import('../js/transport.js');
const OldBatcher=Batcher;
const {HARBOR_NET}=await import('../js/config.js');
const OLD_HARBOR=HARBOR_NET;
function withClock(fn){
 const original=globalThis.performance;let t=10000;
 Object.defineProperty(globalThis,'performance',{value:{now:()=>t},configurable:true});
 try{return fn(n=>t+=n,()=>t);}finally{Object.defineProperty(globalThis,'performance',{value:original,configurable:true});}
}
for(const boost of [0,10])for(const drop of [false,true])test('actual shore mantle and held ledge preserve exact old packet times at boost='+boost+' drop='+drop,()=>withClock((advance,now)=>{
 const txRows=[],oldRows=[];
 const tx=new Batcher('sender01',HARBOR_NET,m=>{txRows.push([now(),structuredClone(m)]);return true;});
 const oldTx=new OldBatcher('sender01',OLD_HARBOR,m=>{oldRows.push([now(),structuredClone(m)]);return true;});
 tx.stop();oldTx.stop();tx.boost=oldTx.boost=()=>boost;
 const rx=new Batcher('reader01',HARBOR_NET,()=>true),oldRx=new OldBatcher('reader01',OLD_HARBOR,()=>true);
 const got=[],oldGot=[];rx.stop();oldRx.stop();rx.on('s',s=>got.push(s));oldRx.on('s',s=>oldGot.push(s));
 const net=createFootNet({scene,low:true,world,docking:{mode:'none'},maxPeers:0});
 const {walker,w,tick}=setup(uv(pilly,0,-pilly.hz-.92),0);let state;
 tx.setState(()=>{state={...net.netState(walker),x:w.x,z:w.z,n:'TEST'};assert.equal(legacyStanceCode(state.fp),oldStance.stanceCode(w));return state;});oldTx.setState(()=>({...state,fp:legacyStanceCode(state.fp)}));
 const trace=[];function sample(n=1){for(let j=0;j<n;j++){tick();advance(1000/60);trace.push({t:now(),fp:shoreHangCode(w)??stanceCode(w),local:{x:w.x,y:w.y,z:w.z,yaw:w.yaw,hang:w.hanging,mantle:w.mantle}});
  tx.heardAt.set('reader01',now());oldTx.heardAt.set('reader01',now());
  tx.tick();oldTx.tick();}}
 sample(20);w.keys.KeyW=true;walker.jump();sample(6);walker.jump();
 for(let i=0;i<18&&!w.ride;i++)sample();assert.ok(w.ride?.grip);
 w.keys.KeyW=false;walker.toggleCrouch();sample(18);assert.ok(w.hanging);assert.equal(shoreHangCode(w),45);
 sample(200); // stationary hold spans at least one unchanged idle heartbeat
 w.keys.KeyA=true;sample(9);w.keys.KeyA=false;w.keys.KeyD=true;sample(9);w.keys.KeyD=false;if(drop)walker.toggleCrouch();else walker.jump();
 sample(200);assert.ok(!w.ride&&!w.hanging);assert.ok(Math.abs(w.y-(drop?6.5:9.2))<.02);assert.equal(stanceCode(w),0);assert.ok(!('fy' in state)||state.fy===0);
 txRows.forEach(([,m])=>{rx.receive(m);oldRx.receive(m);});
 assert.deepEqual(txRows.map(([t])=>t),oldRows.map(([t])=>t));
 assert.ok(got.some(s=>shoreHang(s.fp,s.fy)));
 assert.ok(got.every(s=>s.fp===0||s.fp===45));
 assert.equal(got.at(-1).fp,0);assert.equal(got.at(-1).fy,0);assert.equal(shoreHang(got.at(-1).fp,got.at(-1).fy),false);
 for(let k=0;k<oldGot.length;k++){assert.equal(oldStance.ladderWeight(oldGot[k].fp,oldGot[k].fy),null);const d={};oldStance.readStance(d,oldGot[k].fp);assert.deepEqual(d,{slide:false,crouch:false});}
 const bytes=x=>x.reduce((n,[,m])=>n+JSON.stringify(m).length,0);
 console.log('ACTUAL SHORE WIRE',JSON.stringify({boost,drop,packets:txRows.length,legacyBytes:bytes(oldRows),candidateBytes:bytes(txRows),codes:got.map(s=>s.fp)}));
 if(boost&&(drop?process.env.QA_DROP_TRACE:process.env.QA_TRACE)){requireWrite(drop?process.env.QA_DROP_TRACE:process.env.QA_TRACE,JSON.stringify({trace,wire:txRows,crate:pilly,crateHarbor:toH(pilly.x,pilly.z)}));}
}));
test('mixed versions: old ladder/zip/boarding and invalid code behavior',()=>{
 const zip=()=>{},normal=Object.assign(()=>{},{mantle:true}),shore=Object.assign(()=>{},{mantle:true,grip(){}});
 for(const w of [{},{crouch:true},{slide:true},{ride:zip,ridePose:'zip',y:3},{ride:zip,ridePose:'ladder',ladderOver:1,y:3},{ride:normal,ridePose:'climb',mantle:.5,y:3},{ride:shore,ridePose:'climb',mantle:.5,y:3,crouch:true}]){
   assert.equal(shoreHangCode(w),null);assert.equal(stanceCode(w),oldStance.stanceCode(w));
 }
 for(const code of [null,undefined,0,2,23,46,999,NaN,24.1,'45',...Array.from({length:21},(_,i)=>24+i)])assert.equal(shoreHang(code,31),false);
 for(const fy of [null,undefined,0,Infinity,NaN,2501,'30'])assert.equal(shoreHang(45,fy),false);
 for(let code=24;code<=45;code++){assert.equal(ladderWeight(code,31),null);assert.equal(oldStance.ladderWeight(code,31),null);assert.equal(legacyStanceCode(code),code===45?0:code);}
 for(let code=0;code<=23;code++){assert.equal(ladderWeight(code,31),oldStance.ladderWeight(code,31));assert.equal(legacyStanceCode(code),code);}
 assert.equal(shoreHangCode({ride:shore,ridePose:'climb',mantle:.5,y:3}),null);assert.equal(shoreHangCode({ride:shore,ridePose:'climb',hanging:true,mantle:.12,y:3}),45);
 assert.equal(shoreHangCode({ride:shore,ridePose:'climb',hanging:true,mantle:.12,y:0}),null);
});

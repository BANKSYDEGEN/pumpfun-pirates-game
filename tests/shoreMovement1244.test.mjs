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
const {ledgeMantle,edgeActions}=await import('../js/dock/ledgeMantle.js');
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
  const loc=()=>[...toF(w.x,w.z),w.y];
  function launch(t=.1,keep=false){
    w.keys.KeyW=true;
    walker.jump();tick(t);
    walker.jump();
    let got=false;
    for(let i=0;i<fps*1.5;i++){
      tick();
      if(w.ride?.mantle){got=true;w.keys.KeyW=keep;}
      if(!w.ride&&!w.body.air)break;
    }
    w.keys.KeyW=false;tick(.1);
    return got;
  }
  return {walker,w,tick,loc,launch};
}
const pilly=boxes.find(o=>o.x===-507&&o.z===580);
const hut=boxes.find(o=>o.grade&&o.x<-600);
const cargo=boxes.find(o=>!o.grade&&o.x<-620&&o.x>-631);
const garden=boxes.find(o=>o.shed&&o.x<-380);

const {TOWERS,RISE,inWorld}=await import('../js/island/areas/roostSite.js');
const near=(a,b,tol=.015)=>assert.ok(Math.abs(a-b)<tol,`${a} expected ${b}`);
function on(s,o){
  const [x,z,y]=s.loc();
  assert.equal(F.climbTopAt(x,z,y,true),o);
  near(y,F.topY(o,x,z));
  assert.equal(s.w.ride,null);
  assert.ok(!s.w.body.air&&!s.w.body.swim);
  assert.equal(level,null);
}
test('hold, shimmy both directions, then pull up or drop on a real island crate',()=>{
  for(const drop of [true,false]){
    const {walker,w,tick}=setup(uv(pilly,0,-pilly.hz-.92),0);
    w.keys.KeyW=true;walker.jump();tick(.1);walker.jump();
    for(let i=0;i<18&&!w.ride;i++)tick();
    assert.ok(w.ride?.grip);w.keys.KeyW=false;
    walker.toggleCrouch();tick(.30);console.log('GRIP TRACE',JSON.stringify({x:w.x,y:w.y,z:w.z,hang:w.hanging,ride:!!w.ride,pose:w.pose}));assert.ok(w.hanging);
    const x=w.x;w.keys.KeyA=true;tick(.15);assert.ok(w.x>x+.1);
    w.keys.KeyA=false;w.keys.KeyD=true;tick(.15);w.keys.KeyD=false;near(x,w.x);
    if(drop)walker.toggleCrouch();else walker.jump();
    tick(.9);assert.ok(!w.hanging&&!w.ride&&!w.body.air);near(w.y,drop?6.5:9.2);
    assert.equal(w.jumps,1);
  }
});
test('automatic sprint vault crosses a low bench and a fence and refuses a blocked exit',()=>{
  for(const id of ['bench','fence']){
    const a=-507,b=584.3;
    const placed=F.propBlock(id,a,6.5,b,0);
    const s=setup([a,b+2.4],Math.PI);
    try{
      world.vault=edgeActions(world.mantle,toF,F.climbTopAt).vault;
      s.w.keys.KeyW=s.w.keys.ShiftLeft=true;
      for(let i=0;i<30&&!s.w.ride;i++)s.tick();
      assert.ok(s.w.ride?.mantle,id);
      s.w.keys.KeyW=false;s.tick(.6);
      assert.ok(s.loc()[1]<b-.5,id);assert.equal(s.w.jumps,0);near(s.w.y,6.5);
      const [x,z]=toH(a,b+.73);
      const fail=ledgeMantle({at:F.climbTopAt,toF,ground,water,blocked:()=>true,layer,getLayer:()=>level,clearance:()=>true});
      assert.equal(fail(x,z,6.5,6.5,0,-1,'vault'),null);
    }finally{F.propUnblock(placed);delete world.vault;}
  }
});
test('crouching toward an edge lowers feet outside the same crate, then lets go',()=>{
  world.lower=edgeActions(world.mantle,toF,F.climbTopAt,(x,z,h)=>{
    const old=level;try{layer(h);return ground(x,z);}finally{layer(old);}
  }).lower;
  try{
    const s=setup(uv(pilly,0,-pilly.hz-1),0);
    assert.ok(s.launch(.1));s.w.camYaw=Math.PI;s.w.keys.KeyW=true;
    assert.ok(s.walker.toggleCrouch());s.tick(.72);
    assert.ok(s.w.hanging);assert.ok(Math.abs(s.w.y-(pilly.y1-.90))<.03);assert.ok(s.loc()[1]<pilly.z-pilly.hz);
    s.w.keys.KeyW=false;s.walker.toggleCrouch();s.tick(.74);
    near(s.w.y,6.5);assert.ok(!s.w.body.air);
  }finally{delete world.lower;}
});
function flat(floor=()=>0,block=()=>false,water=()=>null,allowed=()=>true){
  const pirate={object:new T.Group(),update(){}};
  const walker=createWalker({camera:new T.PerspectiveCamera(),canvas:new EventTarget(),world:{
    ground:floor,groundAtHeight:floor,blocked:block,water,waterAtHeight:water,shoreMotionAllowed:allowed},pirate,low:true});
  walker.enter(0,0,0);const {w}=walker;w.look=Infinity;
  return {walker,w,tick(n=1){for(let i=0;i<n;i++)walker.update(1/60);}};
}
test('double crouch retains ordinary stance everywhere; unverified roll cannot activate',()=>{
 for(const allow of [()=>true,()=>false]){
  const {walker,w,tick}=flat(()=>0,()=>false,()=>null,allow);
  walker.toggleCrouch();tick(5);assert.ok(w.crouch);
  walker.toggleCrouch();tick(4);assert.ok(!w.roll&&!w.crouch&&!w.body.air);assert.equal(w.camYaw,0);near(w.z,0);
 }
});
test('airborne crouch does not change ordinary landing, no new roll or damage',()=>{
 for(const input of [true,false]){
  const {w,walker,tick}=flat();walker.jump();tick(29);
  if(input)assert.equal(walker.toggleCrouch(),false);
  tick(43);assert.ok(!w.down&&!w.air&&!w.ride&&!w.roll);near(w.y,0);
 }
});
test('shore movement preserves original slide physics on flat and downhill surfaces',()=>{
 for(const slope of [0,.25]){
  const run=(allowed)=>{const {w,walker,tick}=flat((x,z)=>-z*slope,()=>false,()=>null,()=>allowed);
   w.keys.ShiftLeft=w.keys.KeyW=true;tick(42);walker.toggleCrouch();assert.ok(w.slide);const start=w.speed,frames=[];
   for(let i=0;i<12;i++){tick();frames.push([w.x,w.y,w.z,w.speed,w.slide]);}assert(w.speed<=start);return frames;};
  assert.deepEqual(run(true),run(false));
 }
});
test('a sprint off a high shore enters a deep swim only where immersion is safe',()=>{
  const {w,walker,tick}=flat((x,z)=>z<8?5:-7,()=>false,(x,z)=>z<8?null:0);
  w.keys.ShiftLeft=w.keys.KeyW=true;tick(31);walker.jump();tick(3);assert.ok(w.plunge);
  tick(64);assert.ok(w.swim);assert.ok(w.freeSwimming);assert.ok(!w.down);
});

test('unopted ship/ordinary walker keeps original crouch and slope behavior; new vault/dive probes stay dormant',()=>{
 const {walker,w,tick}=flat((x,z)=>-z*.25,()=>false,()=>null,()=>false);
 let calls=0;walker.world.vault=walker.world.lower=()=>{calls++;throw Error('ship boarding must not take new action');};
 walker.toggleCrouch();tick(4);walker.toggleCrouch();tick(4);
 assert(!w.roll&&!w.crouch);assert.equal(calls,0);
 w.keys.KeyW=w.keys.ShiftLeft=true;tick(42);
 walker.toggleCrouch();assert(w.slide);const old=w.speed;tick(12);assert(w.speed<=old);assert.equal(calls,0);
 assert(!w.plunge&&!w.hanging);
});
test('a vault-only fence is never a fabricated standing floor or mantle target',()=>{
 const x=-507,z=584.3,placed=F.propBlock('fence',x,6.5,z,0),[hx,hz]=toH(x,z);
 try{layer(7.91);assert.ok(F.climbTopAt(x,z,7.91,true)?.vaultOnly);assert.equal(F.climbTopAt(x,z,7.91,false),null);near(ground(hx,hz),6.5);
 const [a,b]=toH(x,z+.8);assert.equal(world.mantle(a,b,7.42,6.5,0,-1),null);
 }finally{F.propUnblock(placed);layer(null);}
});

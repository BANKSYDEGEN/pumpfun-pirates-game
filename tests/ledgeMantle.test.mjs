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
const world={layer,ground,water,blocked,jumpCeiling,mantleBuffer:.24};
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
for(const fps of [30,60,120]){
  test('second press on a 2.7m Pilly crate, '+fps+' fps',()=>{
    const s=setup(uv(pilly,0,-pilly.hz-1),0,fps);
    assert.ok(s.launch(.066));
    on(s,pilly);
    assert.equal(s.w.jumps,1);
    s.w.keys.KeyW=true;s.tick(1.7);
    near(s.w.y,6.5);
    assert.ok(s.loc()[1]>pilly.z+pilly.hz+.46);
  });
  test('climb cargo, catch the eave, walk to the ridge, '+fps+' fps',()=>{
    const s=setup(uv(cargo,0,-cargo.hz-1),Math.atan2(cargo.s,cargo.c),fps);
    assert.ok(s.launch(.12));on(s,cargo);
    s.w.camYaw=Math.atan2(hut.s,hut.c);
    s.w.keys.KeyW=true;s.tick(.21);
    assert.ok(s.launch(.1));on(s,hut);
    const y=s.w.y;
    s.w.keys.KeyW=true;s.tick(.65);
    on(s,hut);assert.ok(s.w.y>y+1.25);
    assert.equal(s.w.jumps,2);
  });
  test('garden cottage veranda to pitched roof, '+fps+' fps',()=>{
    const s=setup(uv(garden,0,garden.hz+1.42),Math.atan2(-garden.s,-garden.c),fps);
    assert.ok(s.launch(.12));on(s,garden);
    s.w.keys.KeyW=true;s.tick(.21);
    assert.ok(s.launch());on(s,boxes.find(o=>o.grade&&!o.shed&&o.x<-380&&o.x>-400));
  });
  test('Crimson Wharf stack catches the buffered press, '+fps+' fps',()=>{
    const s=setup([528.5,-173.72],-Math.PI/2,fps);
    assert.ok(s.launch(.12));near(s.w.y,2.95+1.36+.935);
    assert.equal(s.w.jumps,1);
  });
}
for(const tower of TOWERS){
  test(tower.id+' supports both sloped wings and keeps the covered walkway',()=>{
    for(const u of [-3,3]){
      const start=inWorld(tower,u,-3.96),s=setup(start,Math.atan2(-tower.s,0));
      const h=tower.y+RISE;
      s.w.y=s.w.body.y=s.w.body.last=h;
      assert.ok(s.launch(.10));
      assert.ok(s.w.y>h+3&&s.w.y<h+3.6);
      s.w.keys.KeyW=true;s.tick(.35);
      assert.ok(s.w.y>h+4&&!s.w.body.air);
      const [x,z]=toH(...inWorld(tower,u,-6.5));
      layer(h);
      near(ground(x,z),h);
      assert.equal(blocked(x,z),false);
      assert.ok(jumpCeiling(x,z,h)>h+2.92);
      layer(null);
    }
  });
}
test('a single jump can clear and land on a pier box, then walk off cleanly',()=>{
  const s=setup([548.43,-207.75],Math.PI/2);
  const {w,tick,walker}=s;
  w.keys.KeyW=true;tick(.25);
  assert.ok(s.loc()[0]<548.60);
  walker.jump();tick(.46);w.keys.KeyW=false;tick(.25);
  near(w.y,4.19);assert.equal(w.jumps,1);
  w.keys.KeyS=true;tick(.96);
  near(w.y,2.95);assert.ok(s.loc()[0]<548.4);
});
test('a blocked landing, insufficient reach and water reject a grab and restore the layer',()=>{
  const [x,z]=toH(-507,577.55);
  const launch=6.5;
  layer(3.3);
  assert.equal(world.mantle(x,z,launch+.15,launch,0,1),null);
  for(const opts of [{water:()=>9},{clearance:()=>false},{blocked:(a,b)=>toF(a,b)[1]>578.44}]){
    const grab=ledgeMantle({at:F.climbTopAt,toF,ground,water,blocked,layer,getLayer:()=>level,clearance:()=>true,...opts});
    assert.equal(grab(x,z,launch+1.1,launch,0,1),null);
    assert.equal(level,3.3);
  }
  layer(null);
});
test('owner crate removal invalidates a running pull-up and returns the player to gravity',()=>{
  const shape=F.propBlock('crate',-452,6.5,582,0);
  try{
    const s=setup([-452,580.5],0);
    s.w.keys.KeyW=true;s.walker.jump();s.tick(.12);s.walker.jump();s.tick();
    assert.ok(s.w.ride?.mantle);
    F.propUnblock(shape);
    s.w.keys.KeyW=false;s.tick(.05);
    assert.equal(s.w.ride,null);assert.ok(s.w.body.vy<0);
    s.tick(.7);near(s.w.y,6.5);
  }finally{F.propUnblock(shape);layer(null);}
});
test('one press, a turn away or a missed ledge never adds a jump impulse',()=>{
  for(const mode of ['one','turn','empty']){
    const s=setup(mode==='empty'?[-452,580]:[-507,577.5],0);
    const {w,walker,tick}=s;
    w.keys.KeyW=true;walker.jump();tick(.05);
    if(mode!=='one')walker.jump();
    tick();if(mode==='turn'){w.keys.KeyW=false;w.keys.KeyS=true;}
    for(let i=0;i<46;i++){
      tick();assert.ok(!w.ride);assert.ok(w.y<=6.5+1.431);
    }
    assert.equal(w.jumps,1);assert.ok(!w.body.air);
  }
});
test('keyboard and shared pad/touch input catch a running approach without repeat',()=>{
  for(const mode of ['keyboard','pad','touch']){
    const {walker,w,tick}=setup([-507,584.3],Math.PI);
    assert.equal(blocked(w.x,w.z),false);
    const key=()=>{walker.onKey({code:'Space',preventDefault(){}},true);walker.onKey({code:'Space'},false);};
    if(mode==='keyboard'){w.keys.KeyW=true;w.keys.ShiftLeft=true;}
    else Object.assign(w.joy,{on:true,x:0,y:-1});
    const tap=mode==='keyboard'?key:walker.jump;
    tap();tick(.10);tap();
    for(let i=0;i<26&&!w.ride;i++)tick();
    assert.ok(w.ride?.mantle,mode);
    w.joy.on=w.keys.KeyW=false;
    tick(.8);near(w.y,9.2);assert.equal(w.jumps,1);
  }
});
test('a head below the veranda stays under the tiles and never warps onto the roof',()=>{
  const pos=uv(garden,0,.56),s=setup(pos,Math.atan2(-garden.s,-garden.c));
  const ceiling=jumpCeiling(s.w.x,s.w.z,s.w.y);
  assert.ok(ceiling!=null);
  s.walker.jump();
  for(let i=0;i<48;i++){
    if(i===6){s.w.keys.KeyW=true;s.walker.jump();}
    s.tick();assert.ok(s.w.y+1.76<=ceiling+.005);assert.ok(!s.w.ride);
  }
  assert.ok(!s.w.body.air);
});

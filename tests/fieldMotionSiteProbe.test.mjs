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

test('locate native clear downhill and high-shore immersion paths',()=>{
 world.groundAtHeight=(x,z,y)=>{const old=level;try{layer(y);return ground(x,z);}finally{layer(old);}};
 world.waterAtHeight=(x,z,y)=>{const old=level;try{layer(y);return water(x,z);}finally{layer(old);}};
 const slopes=[],dives=[];
 function sample(x,z){const h=ground(x,z);return {h,w:water(x,z),b:blocked(x,z)};}
 for(let x=-680;x<680;x+=8)for(let z=-610;z<690;z+=8){
  const [hx,hz]=toH(x,z),p=sample(hx,hz);
  if(p.w!=null||p.b||p.h<2.5||p.h>50)continue;
  for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const dx=Math.sin(yaw),dz=Math.cos(yaw),q=sample(hx+dx*6,hz+dz*6);
   if(slopes.length<3&&q.w==null&&!q.b&&p.h-q.h>1.15&&p.h-q.h<2.6){
    const s=setup([x,z],yaw);s.w.keys.KeyW=s.w.keys.ShiftLeft=true;s.tick(.7);s.walker.toggleCrouch();
    if(s.w.slide){const v=s.w.speed;s.tick(.2);if(s.w.speed<=v&&!s.w.swim&&!s.w.air){slopes.push([x,z,yaw,v,s.w.speed,s.loc()]);console.log('SLOPE',JSON.stringify(slopes.at(-1)));}}
   }
   if(dives.length<3&&q.w!=null&&q.h<q.w-1.1&&p.h-q.w>2.4){
    const s=setup([x,z],yaw);s.w.keys.KeyW=s.w.keys.ShiftLeft=true;s.tick(.52);s.walker.jump();s.tick(.05);
    if(s.w.plunge){const launch=s.loc();s.tick(1.0);if(s.w.swim&&s.w.freeSwimming){dives.push([x,z,yaw,launch,s.loc()]);console.log('DIVE',JSON.stringify(dives.at(-1)));}}
   }
  }
  if(slopes.length>=3&&dives.length>=3)break;
 }
 console.log('ROUTES',JSON.stringify({slopes,dives}));assert(slopes.length>=1,'real dry downhill slope');assert(dives.length>=1,'real supported deep shore entry');
});

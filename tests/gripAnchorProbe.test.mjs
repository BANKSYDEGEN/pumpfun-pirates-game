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

test('probe physically legal grip anchor distance from true crate / hut / cargo / shed rim',()=>{
 for(const o of [pilly,hut,cargo,garden]){
   if(!o)continue;const pos=uv(o,0,-o.hz-.92),[x,z]=toH(...pos),[a,b]=toH(...uv(o,0,o.hz)),d=Math.hypot(a-x,b-z),dx=(a-x)/d,dz=(b-z)/d,g=ground(x,z);
   let q=null;for(let h=.14;h<=1.48;h+=.1){q=world.mantle(x,z,g+h,g,dx,dz);if(q)break;}
   if(!q){console.log('NO_PLAN',o.x,o.z);continue;}
   const list=[];for(let offset of [.36,.38,.42,.45,.47,.50,.52,.55,.60,.65,.7,.75]){let xx=q.lipX-dx*offset,zz=q.lipZ-dz*offset,yy=q.lip-1.04;let clear=q.clear(xx,yy,zz);let sweep=true;for(let i=0;i<=20;i++){let t=i/20;if(!q.clear(x+(xx-x)*t,q.origin.y+(yy-q.origin.y)*t,z+(zz-z)*t))sweep=false;}list.push([offset,clear,sweep]);}
   console.log('ANCHOR',o.x,o.z,'lip',q.lip,'original reach',Math.hypot(q.lipX-x,q.lipZ-z),list);
 }
});

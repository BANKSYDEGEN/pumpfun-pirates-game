import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
import {fakeDom} from './helpers/fakeDom.mjs';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const mode=process.env.FORT_EXACT_TREAD_FIXTURE;
if(!mode){
  for(const quality of ['low','high'])test(`${quality} live fort treads match all four authored stone flights in both directions`,()=>{
    const out=execFileSync(process.execPath,[fileURLToPath(import.meta.url)],{
      env:{...process.env,FORT_EXACT_TREAD_FIXTURE:quality},encoding:'utf8'
    });
    assert.match(out,/24 routes with exact fort contact/);
  });
}else await run(mode==='low');
async function run(low){
const dom=fakeDom({search:'?coast=1'});
const grd={addColorStop(){}};
const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(k.includes('Gradient')?()=>grd:()=>ctx)});
const make=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(make(t),{getContext:()=>ctx});dom.doc.createElementNS=(_n,t)=>dom.doc.createElement(t);
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
globalThis.fetch=async()=>{throw Error('offline CPU QA')};
const F=await import('../js/island/foot.js'), CO=await import('../js/island/coast.js');
const {AREA_LOG}=await import('../js/island/areas/index.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {default:fort}=await import('../js/island/areas/fort.js');
const mat=new T.MeshLambertMaterial(), MATS=new Proxy({}, {get:()=>mat});
const scene=new T.Scene(),R=new Proxy({}, {get:()=>[0,0,1,1]});
const f=F.createFoot({scene,MATS,OUT:MATS,low,atlas:{R},uTime:{value:0},uWaves:{value:0},decorHulls:false});
const built=fort.build({MATS,OUT:MATS,low,H:F.H}), pack=new T.Group();
pack.add(built.near);pack.updateMatrixWorld(true);
const camera=new T.PerspectiveCamera(),pirate={object:new T.Group(),update(){}};
const source=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
const groundContact=new Function('foot','toF','stacks','lighthouse','activeDeck','wrecks',
 'let lhLayer=null;'+source.slice(source.indexOf('  let beaconFloor='),source.indexOf('  // Use the same diminishing swell'))+
 'return {ground,stairContact,layer(y){lhLayer=y;foot.setLayer(y);}};');
const world={...groundContact(f,(x,z)=>[x,z],{height:()=>null},null,()=>null,null),blocked:f.blocked,water:f.waterAt};
const walker=createWalker({camera,canvas:{addEventListener(){}},world,pirate,low}),W=walker.w;
const IDs=['fort_stair_1','fort_stair_2','fort_rampart_stair','fort_grand_stair'];
let routes=0;
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1.35);
for(const id of IDs){
 const d=AREA_LOG.hilltop_fort.decks.find(q=>q.id===id);
 assert.ok(d,id);
 for(const dir of [1,-1])for(const lane of [0,-.35,.35]){
  const step=(l)=>[d.x+Math.sin(d.yaw)*l+Math.cos(d.yaw)*lane,d.z+Math.cos(d.yaw)*l-Math.sin(d.yaw)*lane];
  const [x,z]=step(dir*(-d.hl+.35)),[tx,tz]=step(dir*(d.hl-.30)),theta=Math.atan2(tx-x,tz-z);
  W.y=dir>0?d.ya:d.yb;walker.enter(x,z,theta);W.look=Infinity;W.camYaw=W.yaw=theta;
  walker.onKey({code:'KeyW'},true);
  const proj=()=>Math.hypot(tx-W.x,tz-W.z);
  let n=0,gap=0,matched=0,air=0,stepRise=0,prevY=W.y;
  while(n++<850&&proj()>.16){
   walker.update(low?1/30:1/60);air+=+W.air;
   stepRise=Math.max(stepRise,Math.abs(W.y-prevY));prevY=W.y;
   if(n%3!==0)continue;
   ray.ray.origin.set(W.x,W.y+.7,W.z);
   const floor=ray.intersectObject(pack,true).find(r=>Math.abs(r.point.y-(W.body.last??W.y))<.33);
   if(floor){matched++;gap=Math.max(gap,Math.abs(W.y-floor.point.y));}
  }
  walker.onKey({code:'KeyW'},false);
  const label=`${id} direction ${dir} lane ${lane}`;
  assert.ok(n<850&&proj()<.16,label);assert.equal(air,0,label);
  assert.ok(stepRise<.27,`${label}, a step must stay within its authored riser: ${stepRise}`);
  assert.ok(matched>=16&&gap<.015,`${label}, rays ${matched}, max foot gap ${gap}`);routes++;
 }
}
assert.equal(routes,24);
// Recreate the wall-side fall with both the actual walker and the mover
// and vertical solver shared by the captain's followers.
const {FORT}=await import('../js/island/areas/fort.js');
const {makeMover}=await import('../js/onfoot/followPath.js');
const {newBody,placeBody,stepBody,jumpBody}=await import('../js/onfoot/physics.js');
const move=makeMover(world.blocked,null),dt=low?1/30:1/60;
const {x:X,z:Z,y:Y,wallTop:top}=FORT;
world.jumpCeiling=f.jumpCeiling;
for(const sign of [-1,1]){
 const d=AREA_LOG.hilltop_fort.decks.find(q=>q.id===(sign<0?'fort_grand_stair':'fort_rampart_stair'));
 const z=offset=>Z+sign*offset;
 for(const [i,y] of d.prof.entries()){
  const x=d.x-d.hl+(i+.5)*2*d.hl/d.prof.length;
  world.layer(y);
  // This strip used to return the courtyard beneath the visible stair.
  for(const off of [8.813,8.86,8.895])assert.ok(Math.abs(world.ground(x,z(off))-y)<.01);
  ray.ray.origin.set(x,y+.7,z(8.86));
  assert.ok(ray.intersectObject(pack,true).some(h=>Math.abs(h.point.y-y)<.015),'visible gap at tread '+i);
  if(i===d.prof.length-1)continue; // open turn onto the wall walk
  assert.ok(world.blocked(x,z(8.64),x,z(8.39)));
  assert.equal(world.blocked(x,z(8.50),x,z(8.58)),false,'back out of wall margin');
  const yaw=sign>0?0:Math.PI;
  walker.enter(x,z(8.2),yaw);W.look=Infinity;
  walker.onKey({code:'KeyW'},true);
  const crew={x,z:z(8.2)},body=newBody();
  placeBody(body,world,x,crew.z,y);
  for(let k=0;k<.4/dt;k++){
   walker.update(dt);
   world.layer(body.y);move(crew,0,3.9*dt*sign);stepBody(body,world,crew.x,crew.z,dt,3.9);
   for(const actor of [W,body]){
    assert.equal(actor.air,false,'wall-side fall on '+d.id+' tread '+i);
    assert.ok(actor.y>=y-.21);
   }
   assert.ok(Math.abs(crew.z-Z)<8.46&&Math.abs(W.z-Z)<8.46);
  }
  walker.onKey({code:'KeyW'},false);
 }
 for(const dir of [-1,1])for(const bias of [0,.30]){
  const start=X+(dir>0?-7.78:8.28),end=X+(dir>0?7.45:-7.48);
  walker.enter(start,z(bias?7.6:8.44),Math.atan2(dir,sign*bias));W.look=Infinity;
  walker.onKey({code:'ShiftLeft'},true);walker.onKey({code:'KeyW'},true);
  for(let n=0;n<6/dt&&dir*(W.x-end)<0;n++){
   walker.update(dt);assert.equal(W.air,false,'diagonal stair run');
  }
  assert.ok(dir*(W.x-end)>=0,'stopped on landing');
  assert.ok(Math.abs(W.y-(dir>0?top:Y))<.025);
  walker.onKey({code:'KeyW'},false);walker.onKey({code:'ShiftLeft'},false);
 }
 // The middle of a low side wall must catch a jumping body from above.
 const railZ=z(6.36),railY=d.prof[19]+.8;
 const x=d.x-d.hl/d.prof.length,body=newBody();
 body.air=true;body.y=railY+.5;
 for(let i=0;i<1/dt;i++)stepBody(body,world,x,railZ,dt);
 assert.ok(Math.abs(body.y-railY)<.01,'sank into stair guard');
 world.layer(d.prof[19]);
 assert.ok(world.blocked(x,z(6.21),x,z(6.49)),'cannot cut through a thin wall');
 assert.equal(world.blocked(x,z(6.59),x,z(6.49)),false,'can step away from it');
}
for(const side of [-1,1])for(const y of [Y,Y+3,top-.25]){
 world.layer(y);
 assert.ok(F.hitCollider(X,Z+side*8.7));
 assert.ok(F.hitCollider(X+side*8.7,Z+side*7));
 assert.ok(F.hitCollider(X+side*15,Z+15));
 assert.ok(F.hitCollider(X+side*15,Z-15));
 assert.equal(F.hitCollider(X+7.6,Z+side*7.4),y<top-.41);
 assert.equal(world.ground(X+7.6,Z+side*7.4),top);
}
world.layer(Y);
for(const side of [-1,1]){
 assert.ok(F.hitCollider(X-13,Z+side*3.59),'guard room window');
 assert.ok(F.hitCollider(X-11,Z+side*2.26),'slot into gate');
 assert.equal(F.hitCollider(X-11,Z+side*3.7),false);
}
for(const [x,z,ceiling] of [[X-12.81,Z,Y+2.84],[X-11,Z+3.7,Y+3.24],[X-11,Z-3.7,Y+3.24]]){
 const b=newBody();placeBody(b,world,x,z,Y);assert.ok(jumpBody(b,2.1));
 for(let i=0;i<1.2/dt;i++){
  stepBody(b,world,x,z,dt);assert.ok(b.y+1.76<=ceiling+1e-6);
 }
 assert.equal(b.air,false);assert.ok(Math.abs(b.y-Y)<.04);
 assert.equal(world.jumpCeiling(x,z,top),null);
}
world.layer(null);
console.log('24 routes with exact fort contact');
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
import {fakeDom} from './helpers/fakeDom.mjs';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const mode=process.env.PILLY_FORT_WALK_FIXTURE;
if(!mode){
  for(const quality of ['low','high'])test(`${quality} Pilly Fort actual terrain stairs match authored treads in both directions`,()=>{
    const out=execFileSync(process.execPath,[fileURLToPath(import.meta.url)],{
      env:{...process.env,PILLY_FORT_WALK_FIXTURE:quality},encoding:'utf8'
    });
    assert.match(out,/24 routes with exact Pilly Fort contact and 8 successful gun visits/);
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
const {createWalker}=await import('../js/onfoot/walker.js');const {placeBody}=await import('../js/onfoot/physics.js');
const {pillyStronghold:fort,PILLY_BATTERY}=await import('../js/island/areas/pillyStronghold.js');
if(process.env.PILLY_FORT_SAVED_FIXTURE){const saved=JSON.parse(readFileSync(process.env.PILLY_FORT_SAVED_FIXTURE,'utf8'));F.TERRAIN.replace(saved.cells);}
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
const IDs=F.AREA_DECKS.filter(d=>d.id?.startsWith('pilly_fort_stair_')).map(d=>d.id);
let routes=0;
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1.35);
for(const id of IDs){
 const d=F.AREA_DECKS.find(q=>q.id===id);
 assert.ok(d,id);
 for(const dir of [1,-1])for(const lane of [0,-1.65,1.65]){
  const step=(l)=>[d.x+Math.sin(d.yaw)*l+Math.cos(d.yaw)*lane,d.z+Math.cos(d.yaw)*l-Math.sin(d.yaw)*lane];
  const [x,z]=step(dir*(-d.hl-.5)),[tx,tz]=step(dir*(d.hl+.5)),theta=Math.atan2(tx-x,tz-z);
  W.y=dir>0?6.5:13.7;world.layer(W.y);walker.enter(x,z,theta);placeBody(W.body,world,x,z,dir>0?6.5:13.7);W.y=W.body.y;W.look=Infinity;W.camYaw=W.yaw=theta;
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
const {createBattery}=await import('../js/dock/battery.js');
const layout={interact:[],footToHarbor:(x,z)=>[x,z]};
const battery=createBattery({scene,world:{...world,footGroup:f.root??f.group,foot:{battery:f.battery}},layout,camera,fx:{muzzle(){},showSight(){},hit(){},smoke(){}}});
let visits=0;
for(const s of PILLY_BATTERY){
 const g=f.battery.guns.find(g=>g.x===s.x&&g.z===s.z),dx=Math.sin(g.rest),dz=Math.cos(g.rest);
 const tx=g.sx,tz=g.sz,x=tx-2*dx,z=tz-2*dz,theta=g.rest;
 W.y=g.y;world.layer(W.y);walker.enter(x,z,theta);placeBody(W.body,world,x,z,g.y);W.y=W.body.y;W.look=Infinity;W.camYaw=W.yaw=theta;
 walker.onKey({code:'KeyW'},true);
 let n=0;
 while(n++<160&&Math.hypot(tx-W.x,tz-W.z)>.18)walker.update(low?1/30:1/60);
 walker.onKey({code:'KeyW'},false);
 assert.ok(n<160&&Math.hypot(tx-W.x,tz-W.z)<.18,'walk to real gun '+g.i);
 assert.ok(Math.abs(W.y-g.y)<.015,'gun floor '+g.i);
 for(let j=0;j<70;j++)battery.tick(1/35,walker,true);
 assert.equal(battery.manned,g.i);
 assert.ok(battery.fire(battery.points[g.i],W),'actual walker can fire '+g.i);
 assert.equal(battery.netState().bc[1],g.i);
 battery.clear();visits++;
}
assert.equal(visits,8);
console.log('24 routes with exact Pilly Fort contact and 8 successful gun visits');
}

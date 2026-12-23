import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
import assert from 'node:assert/strict';
import {fakeDom} from './helpers/fakeDom.mjs';
const mode=process.env.SUMMIT_SPILL_FIXTURE;
if(!mode){
 for(const quality of ['low','high'])test(`${quality}: actual Summit outlet sweeps a wet walker over the lip, with bank and upstream exits`,()=>{
  const result=execFileSync(process.execPath,[fileURLToPath(import.meta.url)],{
   env:{...process.env,SUMMIT_SPILL_FIXTURE:quality},encoding:'utf8'
  });
  assert.match(result,/ordinary river exactly unchanged/);
 });
}else await fixture(mode==='low');
async function fixture(low){
const dom=fakeDom({search:'?coast=1'});
const grd={addColorStop(){}};
const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(k.includes('Gradient')?()=>grd:()=>ctx)});
const make=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(make(t),{getContext:()=>ctx});dom.doc.createElementNS=(_n,t)=>dom.doc.createElement(t);
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
globalThis.fetch=async()=>{throw Error('offline CPU QA')};
const F=await import('../js/island/foot.js'), CO=await import('../js/island/coast.js');
const {AREA_LOG}=await import('../js/island/areas/index.js');
const {createWalker}=await import('../js/onfoot/walker.js');

const {SUMMIT,summitAxis,summitOutletCurrent}=await import('../js/island/summit.js'),{createRiverCurrent}=await import('../js/island/riverCurrent.js');
const mat=new T.MeshLambertMaterial(), MATS=new Proxy({},{get:()=>mat}),scene=new T.Scene();
const F0=F.createFoot({scene,MATS,OUT:MATS,low,atlas:{R:new Proxy({}, {get:()=>[0,0,1,1]})},uTime:{value:0},uWaves:{value:0},decorHulls:false});
const src=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
const riverCurrent=createRiverCurrent(F.MAP_PATHS().river,F.LAKE,F.FOOT_SWIM.depth);
const makeCurrent=new Function('foot','FM','deckAt','underRoof','lighthouse','toF','riverCurrent','summitOutletCurrent','SUMMIT','lhLayer','a','b','c',src.slice(src.indexOf('  function current('),src.indexOf('  function stand('))+';return {current,summitSpillEdge:typeof summitSpillEdge==="function"?summitSpillEdge:undefined};');
const routes=makeCurrent(F0,F,()=>null,()=>null,null,(x,z)=>[x,z],riverCurrent,summitOutletCurrent,SUMMIT,null,[0,0],[1,0],[0,1]);
const world={...routes,ground:F0.groundAt,layer:F0.setLayer,water:F0.waterAt,blocked:F0.blocked};
const camera=new T.PerspectiveCamera(),pirate={object:new T.Group(),update(){}};
const w=createWalker({camera,canvas:{addEventListener(){}},world,pirate,low});

const phase=(z,x=summitAxis(z),yaw=0)=>{w.enter(x,z,yaw);w.w.look=Infinity;};
const dt=low?1/30:1/60;
function run(s, observe){for(let n=0;n<Math.ceil(s/dt);n++){const p=[w.w.x,w.w.y,w.w.z];w.update(dt);observe?.(p,w.w);}}
phase(-237);run(3);assert.equal(w.w.z,-237);assert(w.w.swim);
phase(-203,-206);run(3);assert.equal(w.w.z,-203);assert(!w.w.swim);
phase(-213,summitAxis(-213)+8);run(3);assert.equal(w.w.z,-213);assert(!w.w.swim);
for(const side of [-1,1]){
 const z=-219,x=summitAxis(z)+side*4.7;
 assert.notEqual(F0.waterAt(x,z),null,'actual wet edge');
 phase(z,x);run(3);assert.equal(w.w.z,z);assert.equal(w.w.x,x);
}
phase(-221);
let air=0,crest=false,tail=false,maxPlanar=0,minRenderGap=Infinity;
run(15,(a,b)=>{
 maxPlanar=Math.max(maxPlanar,Math.hypot(a[0]-b.x,a[2]-b.z));
 if(b.z>=-207.4&&b.z<=-204.2&&b.wade>.15)tail=true;
 if(b.air){air+=dt;if(!crest){crest=true;assert(b.z>SUMMIT.lipZ&&b.z<SUMMIT.lipZ+.30);}}
 if(b.air){
   minRenderGap=Math.min(minRenderGap,b.y-F.Htri(b.x,b.z));
   if(b.y<36)assert(b.z>-187.1,'the arc clears the front of the vault');
 }else if(!crest)assert(Math.hypot(a[0]-b.x,a[2]-b.z)<.10,'smooth drift before the lip');
});
const landing=[w.w.x,w.w.y,w.w.z];assert(tail&&crest&&air>.8,'idle wet swimmer must drift through the tail and fall off the crest');
assert(maxPlanar<=15.21*dt,'bounded fall speed at both frame rates');
assert(minRenderGap>-.12,'no fall step below the rendered terrain');
assert(Math.abs(landing[2]+183)<.65&&landing[1]<20.1&&w.w.swim&&!w.w.air,'splash at the foot of the sheet');
w.onKey({code:'KeyW'},true);run(1.8);w.onKey({code:'KeyW'},false);
console.log("post",w.w.x,w.w.y,w.w.z,w.w.air,w.w.swim,F0.whyBlocked(w.w.x,w.w.z+.1,w.w.x,w.w.z));const dryBefore=[w.w.x,w.w.z];w.onKey({code:'KeyD'},true);run(1.5);w.onKey({code:'KeyD'},false);console.log('side dry exit',w.w.x,w.w.y,w.w.z,w.w.swim);assert(Math.hypot(w.w.x-dryBefore[0],w.w.z-dryBefore[1])>1);console.log('exit',low,{landing,air,maxPlanar,minRenderGap,recovery:[w.w.x,w.w.y,w.w.z]});
phase(-214);const ox=w.w.x;
w.onKey({code:'KeyD'},true);run(2.1);w.onKey({code:'KeyD'},false);
assert(w.w.x<ox-5);assert(w.w.z<-210);console.log('lateral recovery',[w.w.x,w.w.z]);
phase(-208);const z=w.w.z;w.onKey({code:'KeyS'},true);run(4);w.onKey({code:'KeyS'},false);console.log('opp raw',w.w.x,w.w.y,w.w.z,w.w.wade,w.w.swim);
assert(w.w.z<z-3);console.log('upstream recovery',[w.w.x,w.w.z]);

for(const [a,b] of [[SUMMIT.castle,SUMMIT.skull],[SUMMIT.skull,SUMMIT.castle]]){
 const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);phase(a[1],a[0],yaw);w.onKey({code:'KeyW'},true);
 let f=0;while(Math.hypot(w.w.x-b[0],w.w.z-b[1])>.15&&f++<600){
  w.update(dt);assert(w.w.y>68.2&&!w.w.air&&!w.w.swim);
 }
 w.onKey({code:'KeyW'},false);assert(f<600);
}
console.log('dry summit bridge intact both directions');
const riverPoint=F.MAP_PATHS().river.find(([x,z])=>{
 const h=F0.waterAt(x,z);return h!==null&&F.WATER_KIND.k==='river'&&!F.WATER_KIND.mouth&&h-F0.groundAt(x,z)>1.30;
});
assert(riverPoint);const [rx,rz]=riverPoint,R={x:0,z:0},expected={x:0,z:0};const surface=F0.waterAt(rx,rz),feet=surface-1.12;
F0.setLayer(feet);riverCurrent(rx,rz,surface-F0.groundAt(rx,rz),expected);F0.setLayer(null);
world.current(rx,rz,feet,R);assert.deepEqual([R.x,R.z],[expected.x,expected.z]);
world.current(rx,rz,feet,R,true);assert.deepEqual([R.x,R.z],[0,0]);assert(!R.spill);
console.log('ordinary river exactly unchanged; no river wade drift');
for(const side of [-1,1]){
 phase(-216,summitAxis(-216)+side*1.4);
 run(14);
 assert(Math.abs(w.w.z+183)<.85&&w.w.y<21&&!w.w.air,'near-center wet lanes reach the lagoon');
}
}

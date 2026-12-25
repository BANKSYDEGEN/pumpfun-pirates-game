import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {register} from 'node:module';
import {fakeDom} from './helpers/fakeDom.mjs';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const tier=process.env.PFP_BRIDGEBACK_TIER;
if(!tier){
 for(const quality of ['low','high'])test(quality+' real full terrain + native Pilly Bridgeback all four stable IDs spawn and walk',()=>{
  const out=execFileSync(process.execPath,[fileURLToPath(import.meta.url)],{env:{...process.env,PFP_BRIDGEBACK_TIER:quality},encoding:'utf8'});
  assert.match(out,/Bridgeback four native guards/);console.log(out.trim().split('\n').find(s=>s.includes('Bridgeback four native guards')));
 });
}else await run(tier==='low');
async function run(low){
 const dom=fakeDom({search:'?coast=1'});dom.doc.baseURI='https://offline.invalid/';const grd={addColorStop(){}};
 const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(k.includes('Gradient')?()=>grd:()=>ctx)});
 const make=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(make(t),{getContext:()=>ctx});dom.doc.createElementNS=(_n,t)=>dom.doc.createElement(t);
 globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
 globalThis.ProgressEvent??=class extends Event{constructor(n,p){super(n);Object.assign(this,p);}};
 globalThis.fetch=async req=>{const u=new URL(req.url||String(req));if(u.pathname!=='/assets/pirates/items/v7/pet_pilly.glb')throw Error('unrelated asset omitted in offline CPU QA');const bytes=await readFile(new URL('..'+u.pathname,import.meta.url));return new Response(bytes,{headers:{'content-length':String(bytes.length)}});};
 const F=await import('../js/island/foot.js'),SAFE=await import('../js/island/safeZones.js');
 const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
 const {createPillyPatrol,PATROL_SITES,patrolLane}=await import('../js/dock/pillyPatrol.js');
 const mat=new T.MeshLambertMaterial(),MATS=new Proxy({},{get:()=>mat}),scene=new T.Scene(),atlas={R:new Proxy({},{get:()=>[0,0,1,1]})};
 const floor=F.createFoot({scene,MATS,OUT:MATS,low,atlas,uTime:{value:0},uWaves:{value:0},decorHulls:false});
 const site=PATROL_SITES.find(s=>s.label==='Bridgeback Woods'),old=[-58,-262],anchor=site.stops[3];
 assert.deepEqual(site.home,[-50,-270]);assert.equal(site.firstId+3,23);assert.equal(site.leash,24);
 assert.equal(floor.blocked(...old),true,'actual old tree obstruction exists');
 assert.ok(Math.hypot(anchor[0]-old[0],anchor[1]-old[1])<=1.5);
 assert.equal(floor.blocked(...anchor),false,'slot 23 anchor strictly clear of live tree collision');
 const lane=patrolLane(site.home,anchor,site.leash);let laneSamples=0;
 for(const [i,a]of lane.entries()){
  const b=lane[(i+1)%lane.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25);let prev=a;
  for(let j=0;j<=n;j++){const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n;
   assert.ok(!SAFE.pointInPoly(x,z)&&floor.waterAt(x,z)==null&&floor.areaDeckAt(x,z)==null&&Math.hypot(x-site.home[0],z-site.home[1])<=24);
   assert.equal(F.hitCollider(x,z,.65),false,'native trunk clearance');assert.equal(floor.blocked(x,z,...prev),false,'native foot route');
   assert.ok(Math.abs(floor.groundAt(x,z)-floor.groundAt(...prev))<=.42);prev=[x,z];laneSamples++;
  }
 }
 // Real streamer uses the full world layout (all sites), original cap and
 // native lazy-spawned Pilly body. The player waits just outside this ring.
 const p={x:site.home[0]+38,z:site.home[1],y:floor.groundAt(site.home[0]+38,site.home[1]),alive:true};
 const world={root:new T.Group(),ground:floor.groundAt,water:floor.waterAt,deckAt:floor.areaDeckAt,blocked:floor.blocked};const cores=[];
 const patrol=createPillyPatrol({world,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>p,low,enemies:ctx=>{const core=createEnemies(ctx);cores.push(core);return core;}});
 const local=()=>cores.flatMap(c=>c.list).filter(e=>e.spawnId>=20&&e.spawnId<=23);
 for(let i=0;i<100;i++)patrol.tick(.05,true);
 assert.deepEqual(local().map(e=>e.spawnId).sort((a,b)=>a-b),[20,21,22,23]);
 const until=Date.now()+5000;while(local().some(e=>!e.pilly?.root)&&Date.now()<until)await new Promise(r=>setTimeout(r,10));
 assert.ok(local().every(e=>e.pilly?.root),'all four actual native GLTF-backed Pilly actors');
 const stats=new Map(local().map(e=>[e.spawnId,{x:e.x,z:e.z,travel:0,routeChanges:0,route:e.route,stuck:0,maxStuck:0}]));
 for(let i=0;i<1100;i++){
  patrol.tick(.05,true);
  assert.equal(local().length,4);
  assert.ok(cores.flatMap(c=>c.list).length<=(low?4:6));
  for(const e of local()){
   const a=stats.get(e.spawnId),d=Math.hypot(e.x-a.x,e.z-a.z);a.travel+=d;a.stuck=d<1e-6?a.stuck+1:0;a.maxStuck=Math.max(a.maxStuck,a.stuck);
   if(e.route!==a.route){a.route=e.route;a.routeChanges++;}
   assert.ok(!floor.blocked(e.x,e.z)&&floor.waterAt(e.x,e.z)==null&&floor.areaDeckAt(e.x,e.z)==null&&!SAFE.pointInPoly(e.x,e.z)&&Math.hypot(e.x-site.home[0],e.z-site.home[1])<=24);
   assert.ok(e.hp===e.max&&e.swing===0&&e.practice===false);
   Object.assign(a,{x:e.x,z:e.z});
  }
 }
 for(const a of stats.values()){assert.ok(a.travel>60);assert.ok(a.routeChanges>=12);assert.ok(a.maxStuck<20);}
 console.log('Bridgeback four native guards',low?'Low':'High','lane samples',laneSamples,JSON.stringify([...stats]));
 patrol.clear();
}

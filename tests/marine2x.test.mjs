import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {MARINE_SCALE,LARGE_MARINE_SCALE,LENGTH,ASPECT,ageScale}=await import('../js/marineV9.js');
const {seaLife,SHARK_ENCOUNTER,createCoastalMarineLife,createHarborGillShoals}=await import('../js/seaLife.js');
const {spans}=await import('../js/island/shoreLifeV9.js');
const {wildCrabs}=await import('../js/island/wildCrabs.js');
const {crabSites,visualCrabSites}=await import('../js/island/crabSites.js');
const {contactField}=await import('../js/wildlifeContact.js');
const matrix=new T.Matrix4();
const close=(a,b,key)=>assert.ok(Math.abs(a-b)<.0001,key+' '+a+' vs '+b);
function first(scene,name,scale){
 const mesh=scene.getObjectByName(name);assert.ok(mesh?.visible&&mesh.count>0,name);
 mesh.getMatrixAt(0,matrix);close(matrix.getMaxScaleOnAxis(),scale,name);
}
test('large cetaceans and sharks grow another 30%; blue whale retains the 50 m depth-safety cap',()=>{
 assert.equal(MARINE_SCALE,1.8);
 assert.equal(LARGE_MARINE_SCALE,2.34);
 const larger=new Set(["shark","tiger","hammerhead","blacktip","dolphin","whale","blueWhale","orca"]);
 const original={shark:6.8,tiger:5.9,hammerhead:5.1,blacktip:2.7,dolphin:3.8,whale:20.5,blueWhale:32,orca:9.2,turtle:1.85,ray:2.8,fish:1.24,bait:.245,minnow:.16,perch:.36,koi:.88,pike:1.12,eel:1.3,carp:.8,snapper:.55,leviathan:3.18};
 for(const [key,v] of Object.entries(original))close(LENGTH[key],Math.min(key==="blueWhale"||key==="whale"?50:Infinity,(larger.has(key)?2.34:1.8)*v),key);
 assert.equal(spans.pelican,3.18);assert.equal(spans.gull,1.74);
 close(SHARK_ENCOUNTER.length,15.912,'attacker');
 close(SHARK_ENCOUNTER.warn-.49*SHARK_ENCOUNTER.length,6.7-.49*6.8,'warning to nose spacing');
});
for(const quality of ['low','high','ultra']){
 test('actual world matrices for pods, shelf, Gill, turtles and rays on '+quality,()=>{
  const low=quality==='low',root=new T.Group();
  const update=seaLife(root,{isFree:()=>true},()=>0,quality);
  for(const [kind,phase,radius,cell,length] of [
    ['shark',3.42,31,0,15.912],['dolphin',1.71,26,0,8.892],['whale',5.13,52,0,47.97],
    ['blueWhale',5.13,52,1,50],['orca',6.84,35,0,21.528],['fish',0,11,0,1.872]
  ]){
    const stride=radius*2.6+60;
    update(1,{x:(phase+cell)*stride,z:-phase*stride},true,{hulls:[],hullCount:0});
    first(root,'sea_'+kind,length);
    const m=root.getObjectByName('sea_'+kind);
    if(kind==='dolphin'&&m.count>2){m.getMatrixAt(2,matrix);close(matrix.getMaxScaleOnAxis(),length*ageScale(kind,2),'calf')}
  }
  const view={camera:{x:0,y:-3,z:0},submerged:true,shoreGround:()=>-20,
    shoreFish:[{x:5,y:-2,z:0,w:.1}],shoreCount:1};
  update(2,{x:0,z:0},true,view);first(root,'sea_fish',1.494);
  const FM={TERRAIN:{rev:0},CO:{COAST_ON:true,t2w:(x,z)=>[x,z]},FOOT_SWIM:{seaY:0},
    waterAt(x,z,w){w.k='sea';w.h=-7;return 0;}};
  const opts={FM,quality,low,footRoot:root,footToHarbor:(x,z)=>[x,z],waveHeight:()=>0,timeU:{value:0}};
  const tick=createCoastalMarineLife(opts);tick({x:0,y:1,z:0},1);
  first(root,'coastal_sea_turtles',low?2.286:3.33*.85/ASPECT.turtle);
  first(root,'coastal_stingrays',low?1.926:5.04*.79/ASPECT.ray);
  first(root,'coastal_tropical_fish',1.242);
  createHarborGillShoals(opts)({x:-150,y:0,z:66},1,0);
  first(root,'harbor_gill_shoals',1.008);
 });
}
test('larger body contact and tail reach stop at the physical animal',()=>{
 const field=contactField();
 field.begin();field.record(0,-4,0,0,0,LENGTH.shark,'shark');
 assert.equal(field.blocked(1.35,-4.4,2.5),true);
 assert.equal(field.blocked(2.3,-4.4,2.5),false);
 assert.equal(field.blocked(.2,-4.4,-5.4),true);
 assert.equal(field.blocked(.2,-4.4,-7.5),true);
 assert.equal(field.blocked(.2,-4.4,-10),false);
 field.begin();assert.equal(field.blocked(1.35,-4.4,2.5),false);
});
test('each inventory-color crab scales its actual span and clears pirate boots',()=>{
 const world={ground:()=>1,blocked:()=>false};
 for(const [id,width] of Object.entries({shore_crab:.954,blue_claw_crab:1.152,spiny_king_crab:1.422,golden_emperor_crab:1.548})){
  const root=new T.Group(),site=crabSites.find(s=>s.id===id);
  const crab=wildCrabs(root,world);crab.tick(.016,site,true);
  first(root,'wild_'+id,width);
  const v=new T.Vector3().setFromMatrixPosition(matrix);
  assert.ok(Math.hypot(site.x-v.x,site.z-v.z)>=width/2+.28);
 }
});
test('scaled crab footprint fits all authored visual sand anchors',async()=>{
 globalThis.location={search:'?coast=1'};
 const FM=await import('../js/island/foot.js'),ground=(x,z)=>FM.H(...FM.CO.fromHarbor(x,z));
 for(const site of visualCrabSites){
   const y=ground(site.x,site.z),r=spans[site.id]*.46;
   for(const [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r]]){
     const v=ground(site.x+dx,site.z+dz);
     assert.ok(v>=.18&&Math.abs(v-y)<=.36,site.slot);
   }
 }
});
test('large golden crab cannot fall back into boots or pass large shell through blocked terrain',()=>{
 const s=crabSites.find(s=>s.id==='golden_emperor_crab'),root=new T.Group();
 let obstructed=false;
 const world={ground:()=>1,blocked:(x,z)=>obstructed&&Math.hypot(x-s.x,z-s.z)>.8};
 const crab=wildCrabs(root,world),w={...s};
 crab.tick(.016,w,true);
 const mesh=root.getObjectByName('wild_golden_emperor_crab');
 assert.ok(mesh?.count>0);
 obstructed=true;crab.tick(.016,w,true);
 assert.equal(mesh.count,0);
});

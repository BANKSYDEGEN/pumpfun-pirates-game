// New construction, including the reduced versions used on approach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './helpers/threeRegister.mjs';

const T=await import('three');
const { fisherySections,buildFishery }=await import('../js/island/areas/gillyLanding.js');
const { buildGuildHall,disposeGuildHall }=await import('../js/island/guildFinish.js');
const H=(x,z)=>z < -73 ? 17 : 22.57;
const modes=[[false,false],[true,false],[true,true]];
const ray=(obj,p,d)=>new T.Raycaster(new T.Vector3(...p),new T.Vector3(...d)).intersectObject(obj,true);

test('landing geometry stays finite, indexed and walkable at all three detail levels',()=>{
 const sections=fisherySections(H,{playableCanoe:false});
 assert.equal(sections.length,3);
 for(const site of sections){
  let previous=Infinity;
  for(const [low,far] of modes){
   const room=buildGuildHall(site,low,far);
   const g=room.children[0].geometry;
   const n=g.getAttribute('position').count;
   assert.ok(n>0 && g.index.count % 3===0);
   for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
   assert.ok(g.index.array.every(v=>v>=0&&v<n));
   const count=g.index.count/3;
   assert.ok(count<previous,site.id+' LOD progression');previous=count;
   if(site.id==='gilly_jetty'){
    for(const z of [-.25,-16,-32.8]){
     const hit=ray(room,[0,2,z],[0,-1,0])[0];
     assert.ok(hit&&Math.abs(hit.point.y)<.04,'missing floor at '+z);
    }
   }
   if(site.id==='gilly_supply'){
    const sight=ray(room,[1.5,1.65,5],[0,0,-1])[0];
    assert.ok(!sight||sight.distance>5,'blocked door');
    if(!far){
     assert.ok(room.userData.signs.includes('FISHING SUPPLY'));
     assert.ok(room.userData.signs.includes('RODS & SCUBA'));
     assert.ok(room.userData.crests>=2);
    }
   }
   disposeGuildHall(room);
  }
 }
});

test('streamed pier proxy exposes both solid wing boundaries and the real ladder without blocking the casting approach',()=>{
 const pier=fisherySections(H).find(s=>s.id==='gilly_jetty');
 const room=buildGuildHall(pier,true,true);
 try{
  const across=(position,direction,limit)=>ray(room,position,direction).some(hit=>hit.distance<limit);
  for(const x of [-3,3]) assert.ok(across([x,.797,-28.9],[0,0,1],.9),'missing wing rail');
  for(const z of [-30.92,-30.08])
   assert.ok(across([5.35,.8,z],[0,-1,0],.4),'missing ladder grip');
  assert.ok(across([5.61,-.85,-30.5],[-1,0,0],.2),'missing ladder rung');
  assert.equal(across([0,.797,-28.9],[0,0,1],.9),false,'casting approach is blocked');
  assert.ok(across([4.72,2,-30.5],[0,-1,0],2.04),'landing walk surface remains');
 } finally { disposeGuildHall(room); }
});

test('on approach the compact shell is replaced, only the skiff rocks and unloading releases both roots',()=>{
 const near=new T.Group(),far=new T.Group();
 const landing=buildFishery({near,far,low:true,H,playableCanoe:false});
 assert.equal(landing.proxy.children.length,3);
 const camera=new T.Vector3(0,0,0);
 landing.tick(0,camera);
 assert.equal(landing.detail.length,0);
 camera.set(-201,25,-63);
 for(let k=0;k<1500&&landing.detail.length<3;k++)landing.tick(0,camera);
 assert.equal(landing.detail.length,3);
 const [shop,pier,boat]=landing.detail;
 const y=boat.position.y;
 landing.tick(.8,camera);
 assert.notEqual(boat.position.y,y);
 assert.equal(shop.position.y,22.72);
 assert.equal(pier.position.y,22.72);
 const ropes=near.children.filter(o=>o.name==='gilly_mooring');
 assert.equal(ropes.length,2);
 for(const o of ropes)assert.ok(o.scale.y>0&&Number.isFinite(o.scale.y));
 landing.dispose();landing.dispose();landing.tick(1,camera);
 assert.equal(near.children.length+far.children.length,0);
});

test('all landing modules are present in both offline inventories',()=>{
 for(const dest of ['sw.js','js/preloadList.js']){
  const text=readFileSync(new URL('../'+dest,import.meta.url),'utf8').replace(/const RELEASE_INTEGRITY = [\s\S]*?;\n\/\/ END GENERATED RELEASE INTEGRITY/,'');
  for(const name of ['House','Landing','Pier','Site','Skiff','Tackle']){
   const path='js/island/areas/gilly'+name+'.js';
   assert.equal(text.split(path).length,2,dest+' should contain '+path+' once');
  }
 }
});

test('the playable supply canoe replaces the static dory and fixed mooring ropes',()=>{
 const near=new T.Group(),far=new T.Group();
 const landing=buildFishery({near,far,low:true,H,playableCanoe:true});
 assert.equal(landing.proxy.children.length,2);
 assert.equal(near.children.some(o=>o.name==='gilly_mooring'),false);
 landing.dispose();
});

// Verify that the chart edits work with the actual island grid, height layers,
// interaction registry, movement solver and cover, including the return trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const F=await import('../js/island/foot.js');
const {newBody,placeBody,stepBody}=await import('../js/onfoot/physics.js');
const {THORN,EMBER,BELL,STAR,CRIMSON}=await import('../js/island/areas/southSites.js');
const {buildLighthouse}=await import('../js/lighthouseKit.js');
const {southHit,reachesWatch}=await import('../js/island/areas/southCoast.js');
const {thornWalk}=await import('../js/island/areas/thornwatch.js');
const {canFightOnFoot}=await import('../js/island/safeZones.js');
const {activeDigs}=await import('../js/island/digSpots.js');

F.buildInland(new Proxy({}, {get:()=>[0,0,1,1]}),true,[]);
const world={ground:(x,z)=>F.areaDeckAt(x,z)??F.H(x,z),water:F.waterAt,layer:F.setLayer};
const near=(a,b,tol=.006)=>Number.isFinite(a)&&Math.abs(a-b)<tol;
function walk(s,path){
  for(const route of [path,[...path].reverse()]){
    const body=newBody(),[x0,z0,h0]=route[0];
    placeBody(body,world,s.x+x0,s.z+z0,s.y+h0);
    assert.ok(near(body.y,s.y+h0),'start elevation at '+s.id);
    try{
      for(let i=1;i<route.length;i++){
        const [x1,z1,h1]=route[i-1],[x2,z2,h2]=route[i];
        const n=Math.ceil(Math.hypot(x2-x1,z2-z1)/.08);
        for(let j=0;j<=n;j++){
          const a=j/n,x=s.x+x1+a*(x2-x1),z=s.z+z1+a*(z2-z1),y=s.y+h1+a*(h2-h1);
          const label=s.id+' at '+[x,z,y].map(v=>v.toFixed(2)).join(', ');
          F.setLayer(body.y);
          assert.equal(F.hitCollider(x,z,.45),false,'blocked '+label);
          assert.equal(F.waterAt(x,z),null,'wet '+label);
          assert.ok(near(world.ground(x,z),y),'wrong floor '+label);
          stepBody(body,world,x,z,1/60,4.8);
          assert.ok(!body.air&&!body.swim&&near(body.y,y),'lost footing '+label);
        }
      }
    }finally{ F.setLayer(null); }
  }
}

test('all five coastal landmarks register once in the correct foot frame',()=>{
  for(const s of [THORN,EMBER,BELL,STAR,CRIMSON]){
    const hits=F.FOOT_POIS.filter(p=>p.id===s.id);
    assert.equal(hits.length,1,s.id);
    assert.deepEqual([hits[0].x,hits[0].z],[s.x,s.z]);
    assert.equal(F.waterAt(s.x,s.z),null);
  }
  const lamp=F.LIGHTHOUSES.find(t=>t.id===STAR.id);
  assert.ok(lamp?.opts.sandWalk);
  assert.ok(near(lamp.y,F.H(STAR.x,STAR.z)-.15));
});

test('the magazine stair and upper deck are continuous, dry, open to combat and reversible',()=>{
  walk(THORN,thornWalk);
  for(let x=-8;x<=8;x+=2)for(let z=-9;z<=-1;z+=2){
    const u=THORN.x+x,v=THORN.z+z;
    assert.ok(near(F.areaDeckAt(u,v),THORN.y+6.4));
    assert.equal(canFightOnFoot({},u,v,60),true);
  }
  // The stair stringers protect both edges at the middle landing.
  F.setLayer(THORN.y+3.2);
  try{
    for(const sign of [-1,1])assert.ok(F.hitCollider(THORN.x+5.4+sign*1.75,THORN.z+5,.45));
  }finally{F.setLayer(null);}
});

for(const s of [EMBER,BELL])test(s.name+' has a distinct prompt and clear two-way access from the south',()=>{
  const [x,z]=s.entry;
  const requests=F.INTERACT.filter(q=>Math.hypot(q.x-s.x-x,q.z-s.z-z)<.03);
  assert.equal(requests.length,1);
  assert.ok(requests[0].r>.45);
  for(const dx of [-.5,0,.5])walk(s,[[x+dx,8,0],[x+dx,z,0]]);
});

test('all live dig sites retain their baked coordinates and interaction IDs',()=>{
  const digs=activeDigs();
  assert.ok(digs.length>0);
  assert.deepEqual(F.DIGS.map(({id,x,z})=>[id,x,z]),digs.map(({id,x,z})=>[id,x,z]));
  for(const d of digs){
    const q=F.INTERACT.find(v=>v.id===d.id);
    assert.deepEqual([q?.x,q?.z],[d.x,d.z]);
    for(const s of [THORN,EMBER,BELL,STAR,CRIMSON])assert.ok(Math.hypot(d.x-s.x,d.z-s.z)>s.clear+q.r);
  }
});

test('firing lanes are open at eye height while the sills, posts and high cover stop shots',()=>{
  const ray=(x,y,z,u,v,range=1)=>southHit([THORN.x+x,THORN.y+y,THORN.z+z],[u,0,v],0,range);
  for(const [x,z,u,v] of [[-6,-1.55,0,3],[-2,-1.55,0,3],[2,-1.55,0,3],
    ...[-1,1].flatMap(s=>[[s*6.8,-2,s*3,0],[s*6.8,-5,s*3,0]])]){
    assert.equal(ray(x,7.93,z,u,v),null,'window '+[x,z]);
    const hit=ray(x,6.91,z,u,v);
    assert.ok(hit>0&&hit<1,'sill '+[x,z]);
    assert.ok(near(ray(x,6.91,z,u/3,v/3,3),hit*3));
    assert.equal(ray(x,6.91,z,u,v,hit*.8),null);
  }
  for(const x of [-4,3.647,7.153]){
    const t=ray(x,7.93,-1.55,0,3);
    assert.ok(t>0&&t<1,'standing cover '+x);
  }
  assert.equal(ray(5.4,7.93,-1.55,0,3),null,'open stair gate');
});

test('lookout stamps require the actual upper deck or lighthouse gallery at the right elevation',()=>{
  const lamp=F.LIGHTHOUSES.find(t=>t.id===STAR.id);
  const {floor,topLand}=buildLighthouse({...lamp.opts,low:true}).userData.gallery;
  const [x,z,h]=thornWalk.at(-1);
  for(const [s,p,y,base] of [
    [THORN,[THORN.x+x,THORN.z+z],THORN.y+h,THORN.y],
    [STAR,[STAR.x+topLand,STAR.z],lamp.y+floor,lamp.y]
  ]){
    const me={grounded:true,y};
    assert.equal(reachesWatch(s,p,me,base),true);
    assert.equal(reachesWatch(s,p,{...me,grounded:false},base),false);
    assert.equal(reachesWatch(s,p,{...me,fishAllowed:false},base),false);
    assert.equal(reachesWatch(s,p,{...me,y:F.H(...p)},base),false);
    assert.equal(reachesWatch(s,[s.x+14,s.z],me,base),false);
  }
});

test('chart buildings match all five stations and both island entries',async ()=>{
  const {mapBuildings}=await import('../js/mapBuildings.js');
  const buildings=mapBuildings(F,F.INTERACT);
  for(const site of [THORN,EMBER,BELL,STAR,CRIMSON]){
    const matches=buildings.filter(b=>b.id===site.id);
    assert.equal(matches.length,1,site.id);
    const q=matches[0];
    assert.ok(q.name.startsWith(site.name.toUpperCase()));
    if(site.light){
      const onIsland=F.LIGHTHOUSES.find(t=>t.id===site.id);
      assert.equal(onIsland.opts.yaw,site.yaw);
      assert.ok(reachesWatch(site,[site.x+2.1,site.z],{grounded:true,y:onIsland.y+17.06},onIsland.y));
    }
  }
});

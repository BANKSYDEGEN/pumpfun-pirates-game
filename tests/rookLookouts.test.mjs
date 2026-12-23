// Check the shared gallery in actual island coordinates, with the Harbor
// climb gate, the spatial collision grid and the walker's normal gravity.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
globalThis.addEventListener=()=>{};
const T=await import('three');
const F=await import('../js/island/foot.js');
const {TOWERS,STEP,RISE,towerClimb,towerHit,towerFloor,inWorld,local}=await import('../js/island/areas/roostSite.js');
const {lookouts}=await import('../js/island/areas/roostSpiral.js');
const {roostTree}=await import('../js/island/areas/roostTree.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {placeBody}=await import('../js/onfoot/physics.js');
F.buildInland(new Proxy({},{get:()=>[0,0,1,1]}),true,[]);
const src=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
const gate=src.slice(src.indexOf('  function climb('),src.indexOf('  // Used only on a new airborne jump'));
const fixture=new Function('F','towerClimb',`
  const toF=(x,z)=>[x,z],layout={footToHarbor:toF},lighthouse=null,FM=F;
  let lhLayer=null;
  const layer=y=>{lhLayer=y;F.setLayer(y);};
  const ground=(x,z)=>F.areaDeckAt(x,z,{})??F.H(x,z);
  const blocked=(x,z)=>F.hitCollider(x,z,.45);
  ${gate}
  return {ground,layer,blocked,climb,water:F.waterAt};
`);
const world=fixture(F,towerClimb);
function actor(t,x,z,h,u,v){
 const walker=createWalker({world,camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},
   pirate:{object:new T.Group(),update(){}},low:true});
 const [X,Z]=inWorld(t,x,z);
 walker.enter(X,Z,Math.atan2(t.s*v,-t.s*u));
 const w=walker.w;w.eyeView=true;
 placeBody(w.body,world,X,Z,t.y+h);w.y=w.body.y;
 assert.ok(Math.abs(w.y-t.y-h)<.011,'wrong initial layer '+h+' / '+(w.y-t.y));
 return walker;
}
for(const t of TOWERS){
 const hit=(x,z,y,u,v,dy)=>{
   const [a,b]=inWorld(t,x,z);
   return towerHit([a,t.y+y,b],[t.s*v,dy,-t.s*u],0,1);
 };
 test(t.name+' has two walkable retreats with solid concealment and open firing angles',()=>{
  for(const p of lookouts){
   const s=p.sign,y=p.y;
   const walker=actor(t,s*3.34,0,y,s,0),w=walker.w;
   try{
    w.keys.KeyW=true;
    for(const d of [1,-1]){
     w.camYaw=Math.atan2(0,-t.s*s*d);
     for(let i=0;i<100;i++){
      walker.update(1/60);
      const [x,z]=local(t,w.x,w.z);
      assert.ok(!w.air&&Math.abs(z)<.1&&Math.abs(w.y-t.y-y)<.03);
      if(d===1?s*x>6.99:s*x<3.72)break;
      assert.ok(i<99,'blocked at '+x+' '+z);
     }
    }
    const [gx,gz]=inWorld(t,6.45*s,0);
    assert.equal(towerFloor(gx,gz,t.y),null);
    assert.equal(towerFloor(gx,gz,t.y+RISE),t.y+RISE);
    assert.ok(hit(10*s,.81*s,y+1.56,-3.3*s,0,0)!==null,'shield protects a standing player');
    assert.equal(hit(7.35*s,-.69*s,y+1.56,6*s,0,-3.1),null,'clear downward shot');
    assert.equal(hit(7.35*s,-.69*s,y+.44,6*s,0,0)!==null,true,'low breastwork is solid');
    assert.ok(hit(6.41*s,0,y+1,0,0,-2)!==null,'platform blocks a shot');
    assert.equal(world.climb(...inWorld(t,7.36*s,.79*s),t.y+y,0,-s*t.s),null);
   }finally{walker.exit();world.layer(null)}
  }
  for(const s of [-1,1]){
    assert.ok(hit(6.55*s,-1.16*s,RISE+1.57,-2*s,0,0)!==null);
    assert.equal(hit(6.55*s,-2.65*s,RISE+1.57,-2*s,0,0),null);
  }
 });
 test(t.name+' jump clears stairs, watch platforms and deck without losing the ground layer',()=>{
   const trials=lookouts.flatMap(p=>[[7.33*p.sign,-.76*p.sign,p.y,p.sign,0],[6.32*p.sign,.76*p.sign,p.y,0,p.sign]]);
   for(const i of [7,12,26,33,43,49,55,63,67]){
     const a=(i+.5)*Math.PI/15,u=Math.sin(a),v=Math.cos(a);
     trials.push([3.52*u,3.52*v,(i+1)*STEP,u,v]);
   }
   trials.push([2.62,8.04,RISE,0,1],[-8.05,2.65,RISE,-1,0]);
   for(const sample of trials){
    const walker=actor(t,...sample),w=walker.w;
    try{
      walker.jump();walker.update(1/60);
      assert.ok(w.ride?.mantle,'expected vault '+sample);
      let falling=false;
      for(let i=0;i<150;i++){
        walker.update(1/60);
        if(w.body.air&&w.body.vy<0)falling=true;
      }
      assert.ok(falling&&!w.body.air,'natural landing '+sample);
      // The 68th stair is directly over the east lookout. It is a drop
      // onto cover, while the other samples have unobstructed ground below.
      const ontoWatch=sample[2]===68*STEP;
      const expected=ontoWatch?t.y+38*STEP:F.H(w.x,w.z);
      assert.ok(Math.abs(w.y-expected)<.03,'land on first solid surface '+sample);
      world.layer(w.y);assert.ok(!world.blocked(w.x,w.z),'land in free space');
    }finally{walker.exit();world.layer(null)}
   }
 });
 test(t.name+' walks safely without a jump and never vaults through the overhead gallery',()=>{
  const walker=actor(t,3.36,0,68*STEP,1,0),w=walker.w;
  try{
   w.keys.KeyW=true;
   for(let i=0;i<70;i++)walker.update(1/60);
   assert.ok(local(t,w.x,w.z)[0]<4.25&&!w.air);
   const a=78.5*Math.PI/15,u=Math.sin(a),v=Math.cos(a);
   assert.equal(towerClimb(...inWorld(t,3.5*u,3.5*v),t.y+79*STEP,t.s*v,-t.s*u),null);
  }finally{walker.exit();world.layer(null)}
 });
 test(t.name+' can jump over the inner deck guard and land on the upper winding',()=>{
  const walker=actor(t,0,-5.93,RISE,0,1),w=walker.w;
  try{
    walker.jump();walker.update(1/60);assert.ok(w.ride?.mantle);
    for(let i=0;i<120;i++)walker.update(1/60);
    const [x,z]=local(t,w.x,w.z);
    assert.ok(!w.body.air&&Math.hypot(x,z)<4.12);
    assert.ok(w.y-t.y>14.3&&w.y-t.y<14.65);
    world.layer(w.y);assert.ok(!world.blocked(w.x,w.z));
  }finally{walker.exit();world.layer(null)}
 });
 test(t.name+' keeps wind, detailed bark and foliage in one draw at every quality',()=>{
  const tops=[];let prev=Infinity;
  for(const [low,far] of [[false,false],[true,false],[true,true]]){
    const build=roostTree(t,low,far,{value:0});
    let part;do{part=build.next()}while(!part.done);
    const m=part.value,g=m.geometry;
    for(const [k,a] of Object.entries(g.attributes)){
      assert.equal(a.count,g.attributes.position.count,k);
      assert.ok(a.array.every(Number.isFinite));
    }
    const count=g.index.count/3;
    assert.ok(count<prev&&count<(far?2000:low?6000:30000),'triangle count '+count);prev=count;
    assert.ok(g.attributes.aMat.array.some(x=>x>0)&&g.attributes.aSway.array.some(x=>x>.5));
    assert.ok(g.index.array.every(j=>j<g.attributes.position.count));
    g.computeBoundingBox();tops.push(g.boundingBox.max.y);
    assert.equal(!!m.customDepthMaterial,!low);
    g.dispose();
  }
  assert.ok(Math.max(...tops)-Math.min(...tops)<2.25);
 });
}

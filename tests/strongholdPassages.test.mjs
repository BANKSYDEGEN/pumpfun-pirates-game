import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
const low=process.env.TOP_HIGH!=='1';
const {walk,F,T,floor}=fixture(low);
const {pillyStronghold:fort,strongholdHit}=await import('../js/island/areas/pillyStronghold.js');
const f=(x,z)=>[-452+x,596+z],Y=6.5;
const doors=[],ring=[f(64,31),f(-64,31),f(-64,-31),f(64,-31),f(64,31)];
for(const a of [-1,1])for(const b of [-1,1]){
  for(const u of [9.35,19.05,38.45,48.15])doors.push([f(a*u,b*25),f(a*u,b*31)]);
  for(const u of [8.375,16.125])doors.push([f(a*58,b*u),f(a*64,b*u)]);
}
const routes=[...doors,...ring.slice(1).map((p,i)=>[ring[i],p])];
function traverse(path,hz){
  const r=walk(path,hz);
  assert.equal(r.marks.length,path.length-1,JSON.stringify(r.marks.at(-1)));
  for(const {n,actual,goal} of r.marks){
    assert.ok(n<3600,JSON.stringify({actual,goal}));
    assert.ok(Math.abs(actual[2]-Y)<.03);
  }
  assert.equal(r.count,0,JSON.stringify(r.err));
}
test('all courtyard thresholds work both ways, then a full circuit in each direction',()=>{
  assert.equal(doors.length,24);
  for(const [from,to] of doors){
    traverse([from,to,from],60);
    // Turn inside the threshold instead of pivoting on the centreline.
    const [x,z]=from,[u,v]=to,dx=(u-x)/6,dz=(v-z)/6;
    for(const sign of [-1,1]){
      const t=[x+dx*4.24,z+dz*4.24],side=[u+sign*dz*2.18,v-sign*dx*2.18];
      traverse([from,t,side,t,from],60);
    }
  }
  traverse(ring,30);traverse([...ring].reverse(),60);
});
test('ballistics, floor selection and head clearance use independent levels',()=>{
  floor.setLayer(Y);
  try{
    for(const [[x,z],[u,v]] of routes){
      const d=Math.hypot(u-x,v-z),dx=(u-x)/d,dz=(v-z)/d;
      assert.equal(strongholdHit([x,Y+1.4,z],[dx,0,dz],.01,d),null);
      for(let i=0;i<=d;i+=.25)for(const off of [-.74,0,.74]){
        const a=x+dx*i+dz*off,b=z+dz*i-dx*off;
        assert.equal(F.hitCollider(a,b,.47),false,[a,b]);
        assert.equal(F.areaDeckAt(a,b),null);
        assert.ok(Math.abs(floor.groundAt(a,b)-Y)<.026);
      }
      assert.ok(floor.jumpCeiling(u,v,Y)>Y+3.1);
      assert.equal(floor.jumpCeiling(u,v,Y+7.2),null);
    }
    for(const [[x,z],[u,v]] of doors){
      const dx=(u-x)/6,dz=(v-z)/6;
      assert.ok(floor.jumpCeiling(x+dx*3.4,z+dz*3.4,Y)<Y+5);
      assert.ok(strongholdHit([u,Y+1.55,v],[dx,0,dz],.01,4)>1.9);
      assert.equal(F.hitCollider(u+2.6*dx,v+2.6*dz,.45),true);
    }
    floor.setLayer(Y+7.2);
    for(const [,[u,v]] of doors)assert.ok(Math.abs(F.areaDeckAt(u,v)-(Y+7.2))<.01);
  }finally{floor.setLayer(null);}
});
for(const lite of [false,true])test('rendered jambs, alternate entrances and cross-passages clear player height, Low='+lite,()=>{
  const p=fort.build({low:lite}),ray=new T.Raycaster();
  p.near.updateMatrixWorld(true);
  try{
    const mesh=p.near.getObjectByName('pilly_stronghold_masonry');
    for(const [[x,z],[u,v]] of routes){
      const d=Math.hypot(u-x,v-z),dx=(u-x)/d,dz=(v-z)/d;
      ray.near=.01;ray.far=d;
      ray.ray.direction.set(dx,0,dz);
      for(const off of [-.94,.94,0])for(const h of [.13,1.81,2.49]){
        ray.ray.origin.set(x+off*dz,Y+h,z-off*dx);
        const hit=ray.intersectObject(mesh,false)[0];
        assert.ok(!hit,'art in route '+[x,z,u,v,h,hit?.point.toArray()]);
      }
    }
  }finally{p.onDispose();}
});
test('weather exclusion shares island origin and rotation with all four walls',async()=>{
  const {createCaveWeather}=await import('../js/weatherRoofs.js');
  for(const tx of [(x,z)=>[x,z],(x,z)=>[152-z,x-14]]){
    const {x,z,w,y}=createCaveWeather({},tx).uPillyRoof.value;
    assert.deepEqual(tx(x,y),f(0,0));
    assert.deepEqual(tx(x+z,y+w),f(1,0));
  }
});
test('lower gallery camera clips the exterior and ceiling, preserves each open door and upper orbit',async()=>{
 const {strongholdCameraFraction:clip}=await import('../js/island/areas/pillyStronghold.js');
 const hy=Y+1.5;
 for(const [[x,z],[u,v]] of doors){
   const dx=(u-x)/6,dz=(v-z)/6;
   assert.equal(clip(u,hy,v,x,hy,z),1,'door view remains open');
   assert.ok(clip(u,hy,v,u+6*dx,hy,v+6*dz)<.5,'exterior cannot be seen through stone');
   const roof=clip(u,hy,v,u,hy+7,v);
   assert.ok(roof>.3&&roof<.65,'camera clips before roof '+roof);
   assert.equal(clip(u,Y+7.2+1.5,v,u+6*dx,Y+9,v+6*dz),1,'upper rampart unchanged');
 }
});
test('the near gallery stone floor overlays the lawn without changing authored walk contact',()=>{
 for(const low of [true,false]){
  const p=fort.build({low}),mesh=p.near.getObjectByName('pilly_stronghold_masonry'),ray=new T.Raycaster();
  p.near.updateMatrixWorld(true);
  try{
   ray.near=0;ray.far=.12;ray.ray.direction.set(0,-1,0);
   const sites=doors.map(q=>q[1]);
   for(const a of [-1,1])for(const b of [-1,1])sites.push(f(a*64,b*31));
   for(const [x,z] of sites){
    ray.ray.origin.set(x,Y+.11,z);
    const h=ray.intersectObject(mesh,false)[0];
    assert.ok(h&&h.point.y>Y+.035&&h.point.y<Y+.07,'stone floor '+[low,x,z,h?.point.y]);
    floor.setLayer(Y);assert.ok(Math.abs(floor.groundAt(x,z)-Y)<.026);floor.setLayer(null);
   }
  }finally{p.onDispose();}
 }
});

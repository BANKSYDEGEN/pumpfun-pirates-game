import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:'?coast=1',href:'http://localhost/?coast=1'};
globalThis.addEventListener??=()=>{};
const T=await import('three'), F=await import('../js/island/foot.js');
const {createRiverCurrent,MAX_RIVER_CURRENT:peak}=await import('../js/island/riverCurrent.js');
const {riverGeometry,waterfallMaterial}=await import('../js/island/riverWater.js');
const {waterfallFX,spillTime}=await import('../js/island/areas/cascade.js');
const {SUMMIT}=await import('../js/island/summit.js');
const {createCanoe}=await import('../js/dock/canoe.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {PHYS}=await import('../js/onfoot/physics.js');
const river=F.MAP_PATHS().river;
const sample=createRiverCurrent(river,F.LAKE,F.FOOT_SWIM.depth);
const approx=(a,b,eps=.0001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const world={
  water:F.waterAt,ground:F.H,blocked:()=>false,
  current(x,z,y,o){
    const tag={},surface=F.waterAt(x,z,tag);
    o.x=o.z=0;
    return tag.k==='river'&&!tag.mouth?sample(x,z,surface-tag.h,o):o;
  },
  canoeHydro(x,z,probe){
    const y=F.waterAt(x,z);
    return probe&&y-F.H(x,z)<.68?null:y;
  }
};
const [x0,z0]=river[41], vel=world.current(x0,z0,0,{}),yaw=Math.atan2(vel.x,vel.z);
const along=(x,z)=>(x-x0)*Math.sin(yaw)+(z-z0)*Math.cos(yaw);

test('crest positions, flow coordinates, normals, lighting and shared material match',()=>{
  for(const low of [true,false]){
    const uTime={value:35};
    const {grp}=waterfallFX({H:F.waterfallHeight,LAKE:F.LAKE,low,uTime});
    const a=grp.getObjectByName('summit_lake'),b=grp.getObjectByName('lagoon_falls_veil');
    assert.equal(a.material.fragmentShader,b.material.fragmentShader);
    assert.equal(a.material.uniforms.uTime,uTime);
    for(const key of ['uTime','uFlight','uMap','uSun','uStorm'])assert.equal(a.material.uniforms[key].value,b.material.uniforms[key].value);
    function row(mesh){
      const {position:p,normal:n,uv}=mesh.geometry.attributes,out=[];
      for(let i=0;i<p.count;i++)if(p.getZ(i)===SUMMIT.lipZ){
        approx(n.getY(i),1);
        const cross=mesh===a?uv.getX(i):(uv.getX(i)-.5)*SUMMIT.lipWidth;
        approx(cross,p.getX(i)-SUMMIT.lipX);
        approx(mesh===a?uv.getY(i):1-uv.getY(i),0);
        out.push([p.getX(i),p.getY(i)]);
      }
      return out;
    }
    assert.deepEqual(row(a),row(b));
    const {uFlight}=a.material.uniforms, t=uFlight.value;
    approx(-spillTime(-.0001,F.LAKE.y)/.0001,t/24.35,.00001);
    approx(t*t*4.905,row(a)[0][1]-F.LAKE.y+.6);
    assert.ok(spillTime(-10,F.LAKE.y)<10*spillTime(-1,F.LAKE.y));
    assert.equal(waterfallMaterial({uTime,low}).uniforms.uTime,uTime);
  }
});
test('mesh velocity follows the physical channel, with no lake, dry bank or tidal drift',()=>{
  for(const low of [true,false]){
    const {position:p,aSpeed:v,aFlow:f}=riverGeometry({H:F.H,LAKE:F.LAKE,RIVERP:river,low}).attributes;
    let fast=0,maxError=0;
    for(let i=0;i<p.count;i++){
      const speed=v.getX(i);
      assert.ok(speed>=0&&speed<=peak+.00001);
      if(f.getZ(i)>.5||Math.abs(f.getY(i))>.98)assert.equal(speed,0);
      if(f.getZ(i)>.5||Math.abs(f.getY(i))>.01)continue;
      const c=world.current(p.getX(i),p.getZ(i),p.getY(i),{});
      maxError=Math.max(maxError,Math.abs(speed-Math.hypot(c.x,c.z)));
      if(speed>1.1)fast++;
    }
    assert.ok(fast>90);
    assert.ok(maxError<.03,'river centre error '+maxError);
  }
});
function canoe(w=world) {
  const boat=createCanoe({scene:new T.Scene(),layout:{FM:F,harborToFoot:(x,z)=>[x,z]},world:w});
  Object.assign(boat.state,{mode:'canoe',pierTrip:true,cx:x0,cz:z0,cyaw:yaw});
  return boat;
}
test('occupied canoe drifts at current speed without phantom paddling at 15, 30, 60 and 120 fps',()=>{
  for(const fps of [15,30,60,120]){
    const boat=canoe(),s=boat.state;
    for(let i=0;i<fps*3;i++)boat.tick(1/fps);
    approx(along(s.cx,s.cz),peak*3,.005);
    assert.equal(s.cspd,0);
    approx(s.cyaw,yaw);
    const stop=s.cx;
    s.mode='afloat';boat.tick(.1,{s:{alive:true}});approx(s.cx,stop);
    s.mode='canoe';s.script=true;boat.tick(.1);approx(s.cx,stop);
    s.script=false;s.cx=F.LAKE.x;s.cz=F.LAKE.z;boat.tick(.1);approx(s.cx,F.LAKE.x);
  }
});
test('paddling against current, with current and at sea preserves control',()=>{
  for(const sign of [-1,1]){
    const b=canoe(),s=b.state;s.cyaw=yaw+(sign<0?Math.PI:0);
    s.cspd=13;b.keys.KeyW=true;
    for(let i=0;i<60;i++)b.tick(1/60);
    approx(along(s.cx,s.cz),13*sign+peak,.01);
    assert.equal(s.cspd,13);
  }
  const b=canoe({current(){throw Error('no river call at sea')}});
  b.state.pierTrip=false;b.state.cx=500;b.state.cz=-62;b.tick(.04);
  assert.equal(b.state.cx,500);
});
test('five-point canoe sweep cannot skip a thin blocked section after a long frame',()=>{
  const b=canoe({...world,canoeHydro:(x,z,probe)=>probe&&x>x0+2.6&&x<x0+3.16?null:15});
  b.state.cyaw=Math.PI/2;b.state.cspd=16.5;b.keys.KeyW=b.keys.ShiftLeft=true;
  b.tick(.2);
  assert.ok(b.state.cx+2.1<=x0+2.6);
  assert.ok(b.state.cspd<4);
});
test('actual surface and dive controllers drift, swim faster downstream, and make headway upstream',()=>{
  for(const dive of [false,true])for(const sign of [0,-1,1]){
    const walker=createWalker({world,camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},
      pirate:{object:new T.Group(),update(){}},low:true});
    walker.enter(x0,z0,yaw+(sign<0?Math.PI:0));
    if(dive)assert.ok(walker.freeSwim.enter());
    const w=walker.w;
    if(sign){w.keys.KeyW=true;w.speed=PHYS.swim[0];}
    for(let i=0;i<60;i++)walker.update(1/60);
    approx(along(w.x,w.z),peak+PHYS.swim[0]*sign,.012);
    if(dive)assert.ok(walker.freeSwim.active);else assert.ok(w.swim);
  }
});

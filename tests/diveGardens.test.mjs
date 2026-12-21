// Local dive coordinates. Exercise the real swimmer and eligibility gate without a server connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {createFreeSwim} from '../js/onfoot/freeSwim.js';
import {buildDiveSite} from '../js/dive/gardens.js';
import {toHarbor} from '../js/island/coast.js';
import {DEEP_TREASURE_SITES,DEEP_TREASURE_VERSION,chestXZ,deepTreasureEligibility,diveTelemetry} from '../js/dock/deepTreasure.js';

const sea=17.45, instance='pfp-harbor-1';
const oxygen={entitled:true,submerged:true,airLeft:65,mode:'free_swim',divePosVerified:true,deepTreasureVersion:DEEP_TREASURE_VERSION};
function eligibility(q,p) {
  const [x,z]=toHarbor(...chestXZ(q)), c=Math.cos(q.yaw),s=Math.sin(q.yaw);
  const w={...p,x:x+c*p.x+s*p.z,y:p.y-17.4,z:z-s*p.x+c*p.z};
  return deepTreasureEligibility({active:true,w,site:{id:q.id,x,y:-16.85,z},water:.05,oxygen,instance,evidence:diveTelemetry(w,.05,instance)});
}

function swimmer(low,diveBlocked) {
  const world={water:()=>sea,ground:(x,z)=>x*x+z*z < .49 ? .6 : 0,blocked:()=>false,diveBlocked};
  const w={x:0,y:sea-2.5,z:13,speed:0,camYaw:Math.PI,yaw:Math.PI,pitch:.18,dist:7,keys:{},joy:{},body:{swim:true},active:true};
  const camera=new PerspectiveCamera();
  const swim=createFreeSwim({w,world,low,camera,swimSpeed:3});
  const fps=low?30:60;
  let frames=0;
  function step() {
    assert(swim.active,'unexpected exit from free swim');
    swim.swimStep(1/fps);
    frames++;
    assert(w.y>=world.ground(w.x,w.z)+.139 && w.y<sea,'bed or surface penetration');
    assert(!diveBlocked(w.x,w.y,w.z,false),'swimmer inside obstacle');
    if(!swim.active)return;
    swim.view();
    const {x,y,z}=camera.position;
    assert(Number.isFinite(x+y+z) && y>world.ground(x,z) && y<sea,'camera outside water');
    assert(!diveBlocked(x,y,z,true),'camera inside obstacle');
  }
  function advance(sign,goal) {
    // Real joystick on the compact path and keyboard on desktop.
    if(low)w.joy={on:true,x:0,y:-sign};
    else w.keys[sign===1?'KeyW':'KeyS']=true;
    for(let i=0;i<fps*9 && sign*(w.z-goal)>0;i++)step();
    w.keys={};w.joy={};
    assert(Math.abs(w.z-goal)<.14,'route stopped at '+w.z+' before '+goal);
  }
  function sink(n) {
    for(let j=0;j<n;j++){
      const act=swim.prompts().b;
      assert.equal(act.key,'Q');act.fn();
      for(let i=0;i<fps*.76;i++)step();
    }
  }
  assert(swim.enter());
  for(let i=0;i<fps*.3;i++)step();
  return {swim,w,camera,fps,sink,step,advance,get frames(){return frames}};
}

for(const low of [false,true]){
  const tier=low?'compact':'full';
  test(tier+' swimmer stops below a roof, next to a wall and before camera occlusion',()=>{
    const wall=(x,y,z,eye)=>z<=11 || z>=14 || (x<-.5 && (eye?y:y+1.1)>=4 && y<=5);
    const p=swimmer(low,wall);
    p.sink(8);
    assert(p.camera.position.z<14 && p.camera.position.z>=13);
    p.w.keys.KeyA=true;
    for(let i=0;i<p.fps*.75;i++)p.step();
    p.w.keys={};
    assert(p.w.x<-.5);
    p.swim.rise();
    for(let i=0;i<p.fps*5;i++)p.step();
    assert(p.swim.active && p.w.y<4);
    p.w.keys.KeyW=true;
    for(let i=0;i<p.fps*2;i++)p.step();
    assert(p.w.z>11 && p.w.z<11.3,'missing wall collision');
  });
  for(const q of DEEP_TREASURE_SITES)test(tier+' free dive, treasure reach and exit at '+q.id,()=>{
    const area=buildDiveSite(q,low);
    try{
      let vertices=0;
      const schools=[],eye=new Vector3(1,3,11);
      area.root.traverse(o=>{if(o.isInstancedMesh && o.geometry.attributes.cycle)schools.push(o)});
      const fish=schools.reduce((n,o)=>n+o.count,0);
      assert(schools.length>=3 && fish>=(low?20:40),'missing reef fish');
      const prev=new Map();
      for(const t of [0,.1,1.2,3.5,12,25]){
        area.update(t,eye);
        for(const school of schools){
          const m=school.instanceMatrix.array;
          assert(m.every(Number.isFinite));
          if(t)assert.notEqual(prev.get(school),m[12],'static school');
          prev.set(school,m[12]);
          for(let i=0;i<school.count;i++){
            const y=m[16*i+13];
            assert(y>0 && y<sea,'fish outside water');
          }
        }
      }
      area.root.updateMatrixWorld(true);
      area.root.traverse(o=>{
        assert(o.matrixWorld.elements.every(Number.isFinite));
        const pos=o.geometry?.attributes?.position;
        if(!pos)return;
        assert(pos.array.every(Number.isFinite),'non-finite vertex');
        vertices+=pos.count;
      });
      assert(vertices>200 && vertices<500000,'unexpected geometry count '+vertices);
      for(const box of area.solids){
        assert(box.length===6 && box.every(Number.isFinite));
        const [a,b,c,d,e,f]=box;
        assert(a<d && b<e && c<f);
        assert(area.blocked((a+d)/2,(b+e)/2,(c+f)/2,true),'solid center is passable');
      }
      const p=swimmer(low,(...args)=>area.blocked(...args));
      assert.equal(eligibility(q,p.w),null);
      p.sink(8);
      assert(Math.abs(p.swim.depth-15.85)<.03);
      p.advance(1,1.5);
      assert.equal(eligibility(q,p.w),'ready');
      if(area.mode==='cave'){
        p.advance(1,-3.8); // beneath the second arch, after clearing the chest
        p.swim.rise();
        for(let i=0;i<p.fps*3;i++)p.step();
        assert(p.w.y<6 && p.swim.active,'ascended through a cave roof');
        p.sink(4);
        p.advance(1,-15);
      }else p.advance(-1,13);
      assert.equal(eligibility(q,p.w),null);
      p.swim.prompts().a.fn();
      for(let i=0;i<p.fps*6 && p.swim.active;i++)p.step();
      assert(!p.swim.active,'unable to surface at exit');
      console.log(q.id,tier,area.mode,p.frames+' frames',vertices+' vertices',area.solids.length+' colliders',fish+' fish');
    }finally{area.dispose();}
  });
}

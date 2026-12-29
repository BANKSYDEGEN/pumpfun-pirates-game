import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const {createSharkEncounter,SHARK_ENCOUNTER,seaLife}=await import('../js/seaLife.js');
const E=SHARK_ENCOUNTER, target={x:0,y:-.25,z:0};
function habitat(){
  const step=createSharkEncounter(),hits=[],warnings=[];
  const view={target,safe:()=>false,clear:()=>true,surface:()=>0,hit:n=>hits.push(n),warn:w=>warnings.push(w)};
  return {step,view,hits,warnings};
}
test('natural-sized approaching shark telegraphs one bite against a swimmer then retreats and cools down',()=>{
  const {step,view,hits,warnings}=habitat();
  const phases=new Set(),start=[]; let bite=-1,retired=-1;
  for(let i=0;i<60*32;i++){
    const t=i/60,s=step(t,view);
    if(t<E.firstDelay)assert.equal(s.active,false);
    if(s.phase==='approach'&&!start.length)start.push(Math.hypot(s.x-target.x,s.z-target.z),t);
    phases.add(s.phase);
    if(hits.length&&bite===-1)bite=t;
    if(bite>=0&&!s.active&&retired<0)retired=t;
    assert.ok(hits.length<=1);
  }
  assert.ok(start[0]>=E.acquire-.0001&&start[0]<=E.acquire+3+.0001);
  assert.deepEqual(hits,[E.biteDamage]);
  assert.equal(warnings.length,2);
  assert.ok(phases.has('windup')&&phases.has('lunge')&&phases.has('retreat'));
  assert.ok(retired>bite);
});
test('larger shark offers a surface swimmer a real punch window without lifting the body',()=>{
  const {step,view,hits}=habitat();
  let punched=false;
  for(let i=0;i<60*32;i++){
    const t=i/60,s=step(t,view);
    if(!s.active)continue;
    assert.ok(s.y<=-2.99+1e-6);
    if(!punched&&step.canPunch(t,target,view.safe)){
      assert.ok(s.pitch<0,'visible head aims up toward the swimmer');
      const anchorY=s.y-Math.sin(s.pitch)*E.length*.49;
      assert.ok(Math.abs(anchorY-target.y)<=E.punchHeight);
      assert.ok(step.punch(t,target,view.safe));
      punched=true;
    }
  }
  assert.equal(punched,true);
  assert.deepEqual(hits,[]);
});
test('missing/unsafe/canoe/dry targets, rock terrain, and lost swimmer cancel the encounter without damage',()=>{
  for(const opts of [{target:null},{safe:()=>true},{clear:()=>false},{hit:null}]){
    const {step,view,hits,warnings}=habitat();
    for(let t=0;t<50;t+=.1)assert.equal(step(t,{...view,...opts}).active,false);
    assert.equal(hits.length,0);assert.equal(warnings.length,0);
  }
  for(const change of [{target:null},{safe:()=>true},{clear:()=>false}]){
    const {step,view,hits}=habitat();let wind=false;
    for(let t=0;t<45;t+=1/60){
      const s=step(t,wind?{...view,...change}:view);
      if(s.phase==='windup')wind=true;
    }
    assert.equal(hits.length,0);
  }
});
test('escaping target can outswim the shark, and no encounter runs in a disabled view',()=>{
  const {step,view,hits}=habitat();const moving={...target};view.target=moving;
  let start=false;
  for(let t=0;t<35;t+=1/60){
    const s=step(t,view);if(s.active)start=true;
    if(start)moving.z+=.22; // faster than sprint/approach, on a boat-free sea
  }
  assert.equal(hits.length,0);assert.ok(start);
  assert.equal(step(36).active,false);
});
for(const tier of ['low','high','ultra'])test('rendered encounter reuses one existing instanced shark, no extra population or premature hit '+tier,()=>{
  const scene=new T.Scene(),hits=[],warnings=[];
  const update=seaLife(scene,{isFree:()=>true,harborZone:{land:()=>false}},()=>0,tier);
  const view={submerged:true,camera:{x:0,y:-2,z:0},shoreGround:()=>-18,
    sharkTarget:{x:0,y:-1.8,z:0},sharkSafe:()=>false,sharkHit:n=>hits.push(n),sharkWarn:w=>warnings.push(w)};
  let seen=false;const mat=new T.Matrix4();
  for(let i=0;i<32*30;i++){
    const t=i/30;update(t,{x:0,z:0},true,view);
    const sharks=scene.children.filter(m=>m.name.startsWith('sea_shark'));
    assert.ok(sharks.reduce((n,m)=>n+m.count,0)<=(tier==='low'?1:2));
    if(warnings.length&&warnings.length<2){
      const m=scene.getObjectByName('sea_shark');assert.equal(m.count,1);
      m.getMatrixAt(0,mat);assert.ok(mat.getMaxScaleOnAxis()>6);
      assert.ok(mat.elements[13]>-16);seen=true;
    }
  }
  assert.ok(seen);assert.deepEqual(hits,[E.biteDamage]);
});
